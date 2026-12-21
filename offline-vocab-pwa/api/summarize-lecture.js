import { verifySameOrigin } from './_quota.js';

/**
 * Vercel Serverless Function: POST /api/summarize-lecture
 *
 * Generates a Google Meet-style structured lecture summary (inferred lecture title,
 * overview, key takeaways, to-dos/deadlines, and key technical/Bavarian terms)
 * using process.env.GROQ_API_KEY (Llama-3.3-70B).
 */
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  if (!verifySameOrigin(req)) {
    return res.status(403).json({ error: 'Forbidden origin' });
  }

  const openRouterKey = (
    process.env.OPENROUTER_API_KEY ||
    process.env.VITE_OPENROUTER_API_KEY ||
    ''
  ).trim();
  const groqKey = (process.env.GROQ_API_KEY || process.env.VITE_GROQ_API_KEY || '').trim();

  if (!openRouterKey && !groqKey) {
    return res.status(503).json({
      error: 'OPENROUTER_API_KEY (or GROQ_API_KEY) is not set on Vercel yet.',
      code: 'NOT_CONFIGURED'
    });
  }

  const transcript = String(req.body?.transcript || '').trim();
  const dateLabel = String(req.body?.dateLabel || '').trim();

  if (!transcript || transcript.length < 3) {
    return res.status(400).json({ error: 'Transcript is too short to summarize.' });
  }

  const systemPrompt =
    'You are an expert university lecture note-taker (like Google Meet "Take notes for me" + Notion AI). ' +
    'You receive a timestamped German/Bavarian & English lecture transcript. Synthesize clear, structured, high-signal study notes in English (keeping original German/Bavarian technical terms where helpful). ' +
    'Return ONLY valid JSON (no markdown fences, no extra commentary) with these exact keys:\n' +
    '- "title": crisp, specific inferred lecture topic/title in English (3-7 words, e.g. "PID Controllers & Transfer Functions"). Never use generic titles like "Lecture Notes".\n' +
    '- "overview": 2-4 sentence executive summary explaining the main theme, context, and conclusion of the lecture.\n' +
    '- "keyPoints": array of 4-8 clear, well-written bullet points that explain the core concepts taught across the ENTIRE lecture (do NOT just copy raw broken transcript lines—synthesize them cleanly).\n' +
    '- "actionItems": array of concrete to-dos, homework, exercises, readings, or exam dates mentioned anywhere in the lecture, including [HH:MM] timestamp if present (return [] if none were mentioned).\n' +
    '- "keyTerms": array of up to 10 objects { "term": "German or Bavarian term", "meaning": "concise English meaning in this lecture context" }.';

  const errors = [];

  function parseJsonResponse(rawText) {
    const cleaned = String(rawText || '')
      .trim()
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    const jsonSlice =
      firstBrace !== -1 && lastBrace > firstBrace
        ? cleaned.slice(firstBrace, lastBrace + 1)
        : cleaned;
    return JSON.parse(jsonSlice);
  }

  // ── 1. OpenRouter (Free Tier & Paid): Reads 100% of all lines (up to 160k chars) ──
  async function tryOpenRouter(fullTranscript) {
    if (!openRouterKey) return null;

    // Supports a custom override via OPENROUTER_MODEL, otherwise tries large-context free models + auto-router
    const customModel = (process.env.OPENROUTER_MODEL || '').trim();
    const openRouterModels = [
      ...(customModel ? [customModel] : []),
      'google/gemini-2.0-flash-exp:free',
      'meta-llama/llama-3.3-70b-instruct:free',
      'qwen/qwen3-235b-a22b:free',
      'openrouter/free'
    ];

    const fullPayload = fullTranscript.slice(0, 160000);
    const referer =
      String(req.headers?.origin || req.headers?.referer || 'https://offline-vocab-pwa.vercel.app');

    for (const modelId of openRouterModels) {
      try {
        const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${openRouterKey}`,
            'HTTP-Referer': referer,
            'X-Title': 'klar'
          },
          body: JSON.stringify({
            model: modelId,
            temperature: 0.25,
            max_tokens: 1800,
            messages: [
              { role: 'system', content: systemPrompt },
              {
                role: 'user',
                content: `Lecture Date: ${dateLabel || 'Today'}\n\nFull Transcript:\n${fullPayload}`
              }
            ]
          })
        });

        if (!response.ok) {
          const errBody = await response.text().catch(() => '');
          const msg = `OpenRouter ${modelId} HTTP ${response.status}${
            errBody ? `: ${errBody.slice(0, 140)}` : ''
          }`;
          errors.push(msg);
          console.error('[summarize-lecture]', msg);
          continue;
        }

        const data = await response.json();
        const rawContent = data.choices?.[0]?.message?.content || '';
        if (!rawContent) {
          errors.push(`OpenRouter ${modelId}: empty response`);
          continue;
        }

        return parseJsonResponse(rawContent);
      } catch (err) {
        errors.push(`OpenRouter ${modelId}: ${err?.message || 'parse error'}`);
      }
    }
    return null;
  }

  // ── 2. Groq Backup: Condensed transcript for Groq free-tier TPM limits ──
  async function tryGroq(fullTranscript) {
    if (!groqKey) return null;

    let clippedTranscript = fullTranscript;
    const MAX_CHARS = 12000;
    if (fullTranscript.length > MAX_CHARS) {
      const partSize = Math.floor(MAX_CHARS / 3);
      const midStart = Math.floor(fullTranscript.length / 2 - partSize / 2);
      clippedTranscript =
        fullTranscript.slice(0, partSize) +
        '\n...[middle of lecture]...\n' +
        fullTranscript.slice(midStart, midStart + partSize) +
        '\n...[end of lecture]...\n' +
        fullTranscript.slice(-partSize);
    }

    const preferredModels = [
      'llama-3.3-70b-versatile',
      'meta-llama/llama-4-scout-17b-16e-instruct',
      'qwen/qwen3-32b',
      'openai/gpt-oss-20b',
      'llama-3.1-8b-instant'
    ];

    async function callGroqModel(modelId) {
      const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${groqKey}`
        },
        body: JSON.stringify({
          model: modelId,
          temperature: 0.25,
          max_tokens: 1400,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: systemPrompt },
            {
              role: 'user',
              content: `Lecture Date: ${dateLabel || 'Today'}\n\nTranscript:\n${clippedTranscript}`
            }
          ]
        })
      });

      if (!response.ok) {
        const errBody = await response.text().catch(() => '');
        const msg = `Groq ${modelId} HTTP ${response.status}${
          errBody ? `: ${errBody.slice(0, 120)}` : ''
        }`;
        errors.push(msg);
        console.error('[summarize-lecture]', msg);
        return null;
      }

      const data = await response.json();
      const rawJson = data.choices?.[0]?.message?.content || '{}';
      try {
        return parseJsonResponse(rawJson);
      } catch {
        errors.push(`Groq ${modelId}: malformed JSON`);
        return null;
      }
    }

    for (const model of preferredModels) {
      const res = await callGroqModel(model);
      if (res) return res;
    }

    try {
      const modelsRes = await fetch('https://api.groq.com/openai/v1/models', {
        headers: { Authorization: `Bearer ${groqKey}` }
      });
      if (modelsRes.ok) {
        const modelsJson = await modelsRes.json();
        const available = (modelsJson?.data || [])
          .map((m) => String(m.id || ''))
          .filter(
            (id) =>
              id &&
              !preferredModels.includes(id) &&
              !/whisper|tts|playai|guard|distil|compound|audio|embed/i.test(id)
          );
        for (const dynamicModel of available.slice(0, 3)) {
          const res = await callGroqModel(dynamicModel);
          if (res) return res;
        }
      }
    } catch {
      // ignore discovery error
    }
    return null;
  }

  try {
    let parsed = await tryOpenRouter(transcript);
    if (!parsed) {
      parsed = await tryGroq(transcript);
    }

    if (!parsed) {
      return res.status(502).json({
        error: errors[0] || 'Upstream AI summary request failed',
        code: 'UPSTREAM_ERROR'
      });
    }

    return res.status(200).json({
      title: String(parsed.title || 'Lecture Notes').trim(),
      overview: String(parsed.overview || '').trim(),
      keyPoints: Array.isArray(parsed.keyPoints)
        ? parsed.keyPoints.map((p) => String(p).trim()).filter(Boolean)
        : [],
      actionItems: Array.isArray(parsed.actionItems)
        ? parsed.actionItems.map((a) => String(a).trim()).filter(Boolean)
        : [],
      keyTerms: Array.isArray(parsed.keyTerms)
        ? parsed.keyTerms
            .filter((k) => k && k.term)
            .map((k) => ({
              term: String(k.term).trim(),
              meaning: String(k.meaning || '').trim()
            }))
        : [],
      source: 'ai'
    });
  } catch (err) {
    console.error('[summarize-lecture] Error:', err?.message);
    return res.status(500).json({ error: 'Could not generate AI summary right now.' });
  }
}
