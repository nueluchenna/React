import {
  acquireHeartbeatCooldown,
  checkQuotaStatus,
  getOrCreateGuestIdentity,
  recordKpiCloudSeconds,
  recordKpiEvent,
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

  try {
    const { guestId, ipHash } = getOrCreateGuestIdentity(req, res);
    const signedInUser = await verifySignedInUser(req);
    const identity = {
      guestId,
      ipHash,
      userId: signedInUser?.userId || null,
      email: signedInUser?.email || ''
    };

    const isFinal = Boolean(req.body?.final);
    const requestedSeconds = Math.max(1, Math.min(90, Math.round(Number(req.body?.seconds) || 60)));

    const acquired = await acquireHeartbeatCooldown(identity, isFinal);
    if (!acquired) {
      const current = await checkQuotaStatus(identity);
      return res.status(current.allowed ? 200 : 429).json(current);
    }

    const [status] = await Promise.all([
      recordUsageChunk(identity, requestedSeconds),
      recordKpiCloudSeconds(identity, requestedSeconds)
    ]);

    if (!status.allowed) {
      await recordKpiEvent('limit_hit', identity);
    }

    return res.status(status.allowed ? 200 : 429).json(status);
  } catch (err) {
    console.error('[soniox-heartbeat] Error:', err?.message);
    return res.status(200).json({
      allowed: true,
      enforced: false
    });
  }
}
