import { getOrCreateGuestIdentity, recordUsageChunk } from './_quota.js';

/**
 * Vercel Serverless Function: POST /api/soniox-heartbeat
 *
 * Called every 60 seconds while a user is actively streaming cloud audio.
 * Deducts 60 seconds from the guest & global daily counters in Upstash Redis
 * and returns whether cloud streaming may continue or must switch to Local Mode.
 */
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { guestId, ipHash } = getOrCreateGuestIdentity(req, res);
    const seconds = Number(req.body?.seconds) || 60;
    const status = await recordUsageChunk(guestId, ipHash, seconds);

    return res.status(status.allowed ? 200 : 429).json(status);
  } catch (err) {
    // Fail open on transient Redis error so a lecture isn't interrupted
    return res.status(200).json({
      allowed: true,
      enforced: false,
      error: err?.message || 'Heartbeat check skipped'
    });
  }
}
