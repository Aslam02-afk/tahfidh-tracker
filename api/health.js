// api/health.js — Liveness & optional deep readiness check (?deep=1 pings Upstash Redis)
const { getKvConfig, getVapidConfig, execRedisCommand } = require('./_push-store');
const { logEvent } = require('./_logger');

module.exports = async (req, res) => {
  const startedAt = Date.now();
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const kvConfigured = Boolean(getKvConfig());
  const vapidConfigured = getVapidConfig().configured;
  const telegramConfigured = Boolean((process.env.BOT_TOKEN || '').trim() && (process.env.USER_ID || '').trim());
  const cronSecretConfigured = Boolean((process.env.CRON_SECRET || '').trim());

  const checks = {
    vapidConfigured,
    kvConfigured,
    telegramConfigured,
    cronSecretConfigured
  };

  const isDeep = Boolean(req.query && (req.query.deep === '1' || req.query.deep === 'true'));
  if (isDeep && kvConfigured) {
    try {
      const pong = await execRedisCommand(['PING'], 3000);
      checks.redis = pong === 'PONG' ? 'ok' : String(pong || 'unknown');
    } catch (err) {
      checks.redis = 'error';
      logEvent('error', '/api/health', 'Deep health check failed: Redis unreachable', {
        error: err && err.message ? err.message : String(err),
        durationMs: Date.now() - startedAt
      });
      return res.status(503).json({
        ok: false,
        service: 'Tahfidh Tracker API',
        version: '1.3.0',
        platform: process.env.VERCEL ? 'Vercel' : 'Node',
        checks,
        durationMs: Date.now() - startedAt
      });
    }
  }

  return res.status(200).json({
    ok: true,
    service: 'Tahfidh Tracker API',
    version: '1.3.0',
    platform: process.env.VERCEL ? 'Vercel' : 'Node',
    checks,
    durationMs: Date.now() - startedAt
  });
};
