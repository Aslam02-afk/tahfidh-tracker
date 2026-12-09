// api/push-config.js — Returns public VAPID key (never exposes private key)
const { getVapidConfig } = require('./_push-store');
const { enforceRateLimit } = require('./_ratelimit');

module.exports = async (req, res) => {
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'GET') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const allowed = await enforceRateLimit(req, res, {
    bucket: 'push-config',
    limit: 60,
    windowSeconds: 600
  });
  if (!allowed) return;

  const cfg = getVapidConfig();
  return res.status(200).json({
    ok: true,
    configured: cfg.configured,
    publicKey: cfg.configured ? cfg.publicKey : ''
  });
};
