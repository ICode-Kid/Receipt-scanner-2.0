export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed.' });
  // Intentionally disabled in this release. Do not collect card numbers,
  // CVV, PINs, bank passwords, or credentials in the app.
  // A production integration requires a reviewed provider agreement,
  // server-side token vault, authenticated users, consent, guardian review
  // where applicable, webhook verification, and a security/privacy audit.
  return res.status(503).json({
    enabled: false,
    mode: 'read-only-planned',
    error: 'Bank connections are not enabled in this release.'
  });
}
