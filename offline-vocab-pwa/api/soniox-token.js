/**
 * Vercel Serverless Function: POST /api/soniox-token
 *
 * Mints a short-lived, single-use Soniox temporary WebSocket key capped at 1 hour (3600s)
 * using process.env.SONIOX_API_KEY so the master key is never exposed to browsers.
 */
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const masterApiKey = process.env.SONIOX_API_KEY;
  if (!masterApiKey) {
    return res.status(503).json({
      error: 'SONIOX_API_KEY is not configured on the server.',
      code: 'NOT_CONFIGURED'
    });
  }

  try {
    const response = await fetch('https://api.soniox.com/v1/auth/temporary-api-key', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${masterApiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        usage_type: 'transcribe_websocket',
        expires_in_seconds: 60,
        single_use: true,
        max_session_duration_seconds: 3600
      })
    });

    if (!response.ok) {
      const errBody = await response.text().catch(() => '');
      return res.status(response.status).json({
        error: `Soniox auth failed (HTTP ${response.status})`,
        details: errBody
      });
    }

    const data = await response.json();
    return res.status(200).json({
      apiKey: data.api_key,
      expiresAt: data.expires_at,
      maxDurationSeconds: 3600
    });
  } catch (err) {
    return res.status(500).json({
      error: err?.message || 'Failed to mint temporary Soniox key.'
    });
  }
}
