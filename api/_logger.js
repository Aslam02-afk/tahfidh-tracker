// api/_logger.js — Structured JSON server logging & optional Telegram alert forwarding
const crypto = require('crypto');

function getRequestId(req) {
  const headers = (req && req.headers) || {};
  const existing = headers['x-vercel-id'] || headers['x-request-id'];
  if (typeof existing === 'string' && existing.trim()) {
    return existing.trim().slice(0, 64);
  }
  return crypto.randomBytes(6).toString('hex');
}

function logEvent(level, route, msg, meta) {
  const entry = Object.assign(
    {
      ts: new Date().toISOString(),
      level: level || 'info',
      route: route || 'api',
      msg: String(msg || '')
    },
    meta && typeof meta === 'object' ? meta : {}
  );
  const line = JSON.stringify(entry);
  if (level === 'error') console.error(line);
  else if (level === 'warn') console.warn(line);
  else console.log(line);
  return entry;
}

/**
 * Forwards critical server/cron alerts to the configured Telegram bot (if BOT_TOKEN & USER_ID exist).
 * Never throws so alerting issues never break primary API responses.
 */
async function notifyServerAlert(title, details) {
  const botToken = (process.env.BOT_TOKEN || '').trim();
  const userId   = (process.env.USER_ID   || '').trim();
  if (!botToken || !userId) return false;

  const text = [
    '🚨 Tahfidh Tracker — Server Alert',
    `📌 ${String(title || 'Runtime Error').slice(0, 200)}`,
    '',
    typeof details === 'string'
      ? details.slice(0, 2500)
      : JSON.stringify(details || {}, null, 2).slice(0, 2500),
    '',
    `🕒 ${new Date().toISOString()}`
  ].join('\n').slice(0, 4000);

  try {
    const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: userId, text }),
      signal: AbortSignal.timeout(5000)
    });
    return res.ok;
  } catch (err) {
    logEvent('warn', 'alert', 'Failed to send Telegram server alert', {
      error: err && err.message ? err.message : String(err)
    });
    return false;
  }
}

module.exports = {
  getRequestId,
  logEvent,
  notifyServerAlert
};
