import {
  getOrCreateGuestIdentity,
  recordUsageChunk,
  verifySignedInUser
} from './_quota.js';

/**
 * Vercel Serverless Function: POST /api/soniox-heartbeat
 *
 * Deducts 60 seconds from the user/guest & global daily counters in Redis.
 */
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { guestId, ipHash } = getOrCreateGuestIdentity(req, res);
    const signedInUser = await verifySignedInUser(req);
    const identity = { guestId, ipHash, userId: signedInUser?.userId || null };

    const seconds = Number(req.body?.seconds) || 60;
    const status = await recordUsageChunk(identity, seconds);

    return res.status(status.allowed ? 200 : 429).json(status);
  } catch (err) {
    return res.status(200).json({
      allowed: true,
      enforced: false,
      error: err?.message || 'Heartbeat check skipped'
    });
  }
}
