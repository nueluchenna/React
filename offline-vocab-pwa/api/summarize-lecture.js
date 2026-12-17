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

  const groqKey = process.env.GROQ_API_KEY;
  if (!groqKey) {
    return res.status(503).json({
      error: 'Server summary key not configured.',
      code: 'NOT_CONFIGURED'
    });
  }

  const transcript = String(req.body?.transcript || '').trim();
  const dateLabel = String(req.body?.dateLabel || '').trim();

  if (!transcript || transcript.length < 20) {
    return res.status(400).json({ error: 'Transcript is too short to summarize.' });
  }

  // Cap payload length to stay fast and within model context limits
  const clippedTranscript = transcript.slice(0, 18000);

  try {
    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${groqKey}`
      },
      body: JSON.stringify({
        model: 'llama-3.3-70b-versatile',
        temperature: 0.2,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content:
              'You are a university lecture note-taker (like Google Meet "Take notes for me"). Analyze the German/Bavarian & English lecture transcript and return valid JSON with these exact keys:\n' +
              '- "title": short, clear inferred lecture topic/title in English (4-8 words, e.g. "PID Controllers & Transfer Functions")\n' +
              '- "overview": 2-3 sentence concise executive summary of what was taught\n' +
              '- "keyPoints": array of 3-6 concise bullet points capturing the core concepts explained\n' +
              '- "actionItems": array of to-dos, homework, readings, exam dates, or exercises mentioned (empty array [] if none were explicitly mentioned)\n' +
              '- "keyTerms": array of up to 6 objects { "term": "German or Bavarian term", "meaning": "concise English technical meaning" }'
          },
          {
            role: 'user',
            content: `Lecture Date: ${dateLabel || 'Today'}\n\nTranscript:\n${clippedTranscript}`
          }
        ]
      })
    });

    if (!response.ok) {
      console.error(`[summarize-lecture] Upstream error HTTP ${response.status}`);
      return res.status(502).json({ error: 'Could not generate AI summary right now.' });
    }

    const data = await response.json();
    const rawJson = data.choices?.[0]?.message?.content || '{}';
    const parsed = JSON.parse(rawJson);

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
