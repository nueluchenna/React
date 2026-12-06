import {
  acquireHeartbeatCooldown,
  checkQuotaStatus,
  getOrCreateGuestIdentity,
  recordUsageChunk,
  verifySameOrigin,
  verifySignedInUser
} from './_quota.js';

/**
 * Vercel Serverless Function: POST /api/soniox-heartbeat
 *
 * Security protections:
 * - Same-origin enforcement
 * - Server-controlled 60s increment (ignores client-supplied seconds)
 * - 45-second per-identity Redis cooldown lock (prevents flood-DoS against global pool)
 */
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
    const identity = { guestId, ipHash, userId: signedInUser?.userId || null };

    // Prevent heartbeat flood attacks from draining the global daily pool
    const acquired = await acquireHeartbeatCooldown(identity);
    if (!acquired) {
      const current = await checkQuotaStatus(identity);
      return res.status(current.allowed ? 200 : 429).json(current);
    }

    const status = await recordUsageChunk(identity, 60);
    return res.status(status.allowed ? 200 : 429).json(status);
  } catch (err) {
    console.error('[soniox-heartbeat] Error:', err?.message);
    return res.status(200).json({
      allowed: true,
      enforced: false
    });
  }
}
