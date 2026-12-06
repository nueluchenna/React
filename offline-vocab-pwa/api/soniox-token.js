import {
  checkMintRateLimit,
  checkQuotaStatus,
  getOrCreateGuestIdentity,
  recordUsageChunk,
  verifySameOrigin,
  verifySignedInUser
} from './_quota.js';

/**
 * Vercel Serverless Function: POST /api/soniox-token
 *
 * Security protections:
 * - Same-origin enforcement (blocks cross-origin & automated external calls)
 * - Per-identity mint rate limit (max 10/15m)
 * - Upfront 60s debit on mint so clients cannot bypass heartbeat metering
 * - Single-use 60s-expiry temporary key capped at remaining daily allowance (max 60m)
 * - Never leaks upstream API error details to client
 */
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  if (!verifySameOrigin(req)) {
    return res.status(403).json({ error: 'Forbidden origin' });
  }

  const masterApiKey = process.env.SONIOX_API_KEY;
  if (!masterApiKey) {
    return res.status(503).json({
      error: 'Cloud transcription is temporarily unavailable.',
      code: 'NOT_CONFIGURED'
    });
  }

  try {
    const { guestId, ipHash } = getOrCreateGuestIdentity(req, res);
    const signedInUser = await verifySignedInUser(req);
    const identity = { guestId, ipHash, userId: signedInUser?.userId || null };

    const withinMintRate = await checkMintRateLimit(identity);
    if (!withinMintRate) {
      return res.status(429).json({
        code: 'RATE_LIMITED',
        error: 'Too many sessions started recently — switched to local mode for a few minutes.',
        remainingSeconds: 0,
        mode: 'local'
      });
    }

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
      console.error(`[soniox-token] Upstream auth failed with HTTP ${response.status}`);
      return res.status(502).json({
        error: 'Could not start cloud session right now.'
      });
    }

    // Deduct the first 60s upfront so skipping heartbeats can never yield free un-metered tokens
    const afterMintQuota = await recordUsageChunk(identity, 60);

    const data = await response.json();
    return res.status(200).json({
      apiKey: data.api_key,
      expiresAt: data.expires_at,
      tier: afterMintQuota.tier,
      remainingSeconds: afterMintQuota.remainingSeconds,
      dailyLimitSeconds: afterMintQuota.dailyLimitSeconds,
      quotaEnforced: afterMintQuota.enforced,
      mode: 'cloud'
    });
  } catch (err) {
    console.error('[soniox-token] Unexpected error:', err?.message);
    return res.status(500).json({
      error: 'Could not start cloud session right now.'
    });
  }
}
