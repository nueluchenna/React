import {
  getAdminKpiSnapshot,
  isAdminEmail,
  verifySameOrigin,
  verifySignedInUser
} from './_quota.js';

/**
 * Vercel Serverless Function: GET /api/admin-kpi
 * Strictly protected: requires valid Supabase JWT whose email matches process.env.ADMIN_EMAIL.
 */
export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  if (!verifySameOrigin(req)) {
    return res.status(403).json({ error: 'Forbidden origin' });
  }

  const isQuickCheck = String(req.query?.check || '') === '1';

  if (!process.env.ADMIN_EMAIL) {
    if (isQuickCheck) return res.status(200).json({ isAdmin: false });
    return res.status(403).json({
      error: 'ADMIN_EMAIL is not configured in Vercel Environment Variables yet.'
    });
  }

  try {
    const user = await verifySignedInUser(req);
    if (!user) {
      if (isQuickCheck) return res.status(200).json({ isAdmin: false });
      return res.status(401).json({ error: 'Please sign in to view the admin dashboard.' });
    }

    if (!isAdminEmail(user.email)) {
      if (isQuickCheck) return res.status(200).json({ isAdmin: false });
      return res.status(403).json({ error: 'Admin access required.' });
    }

    if (isQuickCheck) {
      return res.status(200).json({ isAdmin: true });
    }

    const snapshot = await getAdminKpiSnapshot();
    return res.status(200).json({
      adminEmail: user.email,
      ...snapshot
    });
  } catch (err) {
    console.error('[admin-kpi] Error:', err?.message);
    return res.status(500).json({ error: 'Failed to load KPI data.' });
  }
}
