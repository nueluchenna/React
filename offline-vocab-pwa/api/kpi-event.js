import {
  getOrCreateGuestIdentity,
  recordKpiEvent,
  verifySameOrigin,
  verifySignedInUser
} from './_quota.js';

/**
 * Vercel Serverless Function: POST /api/kpi-event
 * Records allowlisted product KPI events (card_saved, card_reviewed, room_hosted, room_joined, silence_pause, local_session).
 */
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  if (!verifySameOrigin(req)) {
    return res.status(403).json({ error: 'Forbidden origin' });
  }

  try {
    const eventName = String(req.body?.event || '').trim();
    const { guestId, ipHash } = getOrCreateGuestIdentity(req, res);
    const signedInUser = await verifySignedInUser(req);
    const identity = {
      guestId,
      ipHash,
      userId: signedInUser?.userId || null,
      email: signedInUser?.email || ''
    };

    const recorded = await recordKpiEvent(eventName, identity);
    return res.status(200).json({ ok: recorded });
  } catch {
    return res.status(200).json({ ok: false });
  }
}
