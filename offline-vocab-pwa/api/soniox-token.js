import {
  checkQuotaStatus,
  getOrCreateGuestIdentity,
  verifySignedInUser
} from './_quota.js';

/**
 * Vercel Serverless Function: POST /api/soniox-token
 *
 * - Signed-in users (verified via Supabase JWT): 180 mins/day + 100% global pool priority
 * - Guests (HttpOnly cookie + IP hash): 60 mins/day + first 70% of global pool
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
    const { guestId, ipHash } = getOrCreateGuestIdentity(req, res);
    const signedInUser = await verifySignedInUser(req);
    const identity = { guestId, ipHash, userId: signedInUser?.userId || null };

    const quota = await checkQuotaStatus(identity);

    if (!quota.allowed) {
      return res.status(429).json({
        code: quota.code,
        tier: quota.tier,
        error: quota.message,
        remainingSeconds: 0,
        dailyLimitSeconds: quota.dailyLimitSeconds,
        mode: 'local'
      });
    }

    const sessionCapSeconds = Math.min(3600, Math.max(60, quota.remainingSeconds));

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
        max_session_duration_seconds: sessionCapSeconds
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
      tier: quota.tier,
      remainingSeconds: quota.remainingSeconds,
      dailyLimitSeconds: quota.dailyLimitSeconds,
      quotaEnforced: quota.enforced,
      mode: 'cloud'
    });
  } catch (err) {
    return res.status(500).json({
      error: err?.message || 'Failed to mint temporary Soniox key.'
    });
  }
}
