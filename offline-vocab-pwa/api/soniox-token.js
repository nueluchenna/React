import {
  checkMintRateLimit,
  checkQuotaStatus,
  getOrCreateGuestIdentity,
  recordKpiCloudSeconds,
  recordKpiEvent,
  recordKpiSessionStart,
  recordUsageChunk,
  verifySameOrigin,
  verifySignedInUser
} from './_quota.js';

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
    const identity = {
      guestId,
      ipHash,
      userId: signedInUser?.userId || null,
      email: signedInUser?.email || ''
    };

    const withinMintRate = await checkMintRateLimit(identity);
    if (!withinMintRate) {
      await recordKpiEvent('limit_hit', identity);
      return res.status(429).json({
        code: 'RATE_LIMITED',
        error: 'Too many sessions started recently — switched to local mode for a few minutes.',
        remainingSeconds: 0,
        mode: 'local'
      });
    }

    const quota = await checkQuotaStatus(identity);
    if (!quota.allowed) {
      await recordKpiEvent('limit_hit', identity);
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

    // Deduct first 60s upfront + log KPI session start & DAU
    const [afterMintQuota] = await Promise.all([
      recordUsageChunk(identity, 60),
      recordKpiSessionStart(identity),
      recordKpiCloudSeconds(identity, 60)
    ]);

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
