// api/push-config.js — Returns public VAPID key (never exposes private key)
const { getVapidConfig } = require('./_push-store');

module.exports = (req, res) => {
  res.setHeader('Content-Type', 'application/json');
  if (req.method !== 'GET') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }
  const cfg = getVapidConfig();
  return res.status(200).json({
    ok: true,
    configured: cfg.configured,
    publicKey: cfg.configured ? cfg.publicKey : ''
  });
};
