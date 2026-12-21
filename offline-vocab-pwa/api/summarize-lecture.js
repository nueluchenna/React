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

  const groqKey = (process.env.GROQ_API_KEY || process.env.VITE_GROQ_API_KEY || '').trim();
  if (!groqKey) {
    return res.status(503).json({
      error: 'GROQ_API_KEY is not set on Vercel yet.',
      code: 'NOT_CONFIGURED'
    });
  }

  const transcript = String(req.body?.transcript || '').trim();
  const dateLabel = String(req.body?.dateLabel || '').trim();

  if (!transcript || transcript.length < 3) {
    return res.status(400).json({ error: 'Transcript is too short to summarize.' });
  }

  // Cap payload length to stay fast and within model context limits
  const clippedTranscript = transcript.slice(0, 24000);

  const systemPrompt =
    'You are an expert university lecture note-taker (like Google Meet "Take notes for me" + Notion AI). ' +
    'You receive a timestamped German/Bavarian & English lecture transcript. Synthesize clear, structured, high-signal study notes in English (keeping original German/Bavarian technical terms where helpful). ' +
    'Return ONLY valid JSON with these exact keys:\n' +
    '- "title": crisp, specific inferred lecture topic/title in English (3-7 words, e.g. "PID Controllers & Transfer Functions"). Never use generic titles like "Lecture Notes".\n' +
    '- "overview": 2-4 sentence executive summary explaining the main theme, context, and conclusion of the lecture.\n' +
    '- "keyPoints": array of 3-7 clear, well-written bullet points that explain the core concepts taught (do NOT just copy raw broken transcript lines—synthesize them cleanly).\n' +
    '- "actionItems": array of concrete to-dos, homework, exercises, readings, or exam dates mentioned, including [HH:MM] timestamp if present (return [] if none were mentioned).\n' +
    '- "keyTerms": array of up to 8 objects { "term": "German or Bavarian term", "meaning": "concise English meaning in this lecture context" }.';

  const modelsToTry = ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant'];
  let lastErrorText = 'Upstream Groq request failed';

  try {
    let parsed = null;

    for (const model of modelsToTry) {
      const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${groqKey}`
        },
        body: JSON.stringify({
          model,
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
        lastErrorText = `Groq HTTP ${response.status}${errBody ? `: ${errBody.slice(0, 140)}` : ''}`;
        console.error(`[summarize-lecture] ${model} failed:`, lastErrorText);
        continue;
      }

      const data = await response.json();
      const rawJson = data.choices?.[0]?.message?.content || '{}';
      try {
        parsed = JSON.parse(rawJson);
        break;
      } catch {
        lastErrorText = 'Groq returned malformed JSON';
      }
    }

    if (!parsed) {
      return res.status(502).json({ error: lastErrorText, code: 'UPSTREAM_ERROR' });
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
