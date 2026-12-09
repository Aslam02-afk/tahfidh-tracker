// api/push-subscribe.js — Register, update, or remove a Web Push class schedule subscription
const crypto = require('crypto');
const net    = require('net');
const { upsertSubscription, removeSubscription } = require('./_push-store');
const { enforceRateLimit } = require('./_ratelimit');

const VALID_DAYS = new Set(['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']);
const DEVICE_TOKEN_RE = /^[A-Za-z0-9_-]{16,128}$/;

function isValidPushEndpoint(rawUrl) {
  if (typeof rawUrl !== 'string' || rawUrl.length < 12 || rawUrl.length > 2048) {
    return false;
  }
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return false;
  }
  if (parsed.protocol !== 'https:') return false;
  if (parsed.username || parsed.password) return false;

  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!host || !host.includes('.')) return false;

  // Reject localhost, local/internal hostnames, and all raw IPv4/IPv6 literals (private/loopback/SSRF)
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.home.arpa')
  ) {
    return false;
  }
  if (net.isIP(host) !== 0) {
    return false;
  }
  return true;
}

function sanitizeHolidays(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(h => h && typeof h.startDate === 'string' && typeof h.endDate === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(h.startDate) && /^\d{4}-\d{2}-\d{2}$/.test(h.endDate) &&
      h.startDate <= h.endDate)
    .slice(0, 50)
    .map(h => ({
      id:        typeof h.id === 'string' ? h.id.slice(0, 40) : '',
      startDate: h.startDate,
      endDate:   h.endDate,
      label:     typeof h.label === 'string' ? h.label.trim().slice(0, 120) : ''
    }));
}

module.exports = async (req, res) => {
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST' && req.method !== 'DELETE') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const allowed = await enforceRateLimit(req, res, {
    bucket: 'push-subscribe',
    limit: 20,
    windowSeconds: 600
  });
  if (!allowed) return;

  if (req.method === 'DELETE') {
    const { endpoint, classId, deviceToken } = req.body || {};
    if (!isValidPushEndpoint(endpoint)) {
      return res.status(400).json({ ok: false, error: 'Valid https push endpoint is required' });
    }
    if (typeof deviceToken !== 'string' || !DEVICE_TOKEN_RE.test(deviceToken.trim())) {
      return res.status(400).json({ ok: false, error: 'Valid deviceToken is required to remove subscription' });
    }
    try {
      const result = await removeSubscription(
        endpoint,
        typeof classId === 'string' ? classId.trim().slice(0, 64) : '',
        deviceToken.trim()
      );
      if (result.forbidden) {
        return res.status(403).json({ ok: false, error: 'Unauthorized deviceToken for this subscription' });
      }
      return res.status(200).json({ ok: true, removed: result.removed });
    } catch (err) {
      console.error('[push-subscribe DELETE]', err.message);
      return res.status(503).json({ ok: false, error: 'Failed to remove subscription' });
    }
  }

  const body = req.body || {};
  const sub  = body.subscription;
  if (!sub || !isValidPushEndpoint(sub.endpoint)) {
    return res.status(400).json({ ok: false, error: 'Valid public https push subscription endpoint is required' });
  }
  if (!sub.keys || typeof sub.keys.p256dh !== 'string' || typeof sub.keys.auth !== 'string' ||
      !sub.keys.p256dh.trim() || !sub.keys.auth.trim()) {
    return res.status(400).json({ ok: false, error: 'Push subscription encryption keys missing' });
  }

  const classId   = typeof body.classId === 'string' ? body.classId.trim().slice(0, 64) : '';
  const className = typeof body.className === 'string' ? body.className.trim().slice(0, 120) : 'Tahfidh Class';
  const rawTime   = typeof body.reminderTime === 'string' ? body.reminderTime.trim() : '';
  const timeMatch = /^(\d{1,2}):(\d{2})$/.exec(rawTime);
  const reminderTime = (timeMatch && Number(timeMatch[1]) <= 23 && Number(timeMatch[2]) <= 59)
    ? `${String(Number(timeMatch[1])).padStart(2, '0')}:${timeMatch[2]}`
    : '16:00';
  const timezone    = (typeof body.timezone === 'string' && body.timezone.trim()) ? body.timezone.trim().slice(0, 80) : 'UTC';
  const weekendDays = Array.isArray(body.weekendDays) ? body.weekendDays.filter(d => VALID_DAYS.has(d)) : [];
  const holidays    = sanitizeHolidays(body.holidays);
  const lang        = body.lang === 'en' ? 'en' : 'ar';

  if (!classId) {
    return res.status(400).json({ ok: false, error: 'classId is required' });
  }

  const rawDeviceToken = typeof body.deviceToken === 'string' ? body.deviceToken.trim() : '';
  const deviceToken = DEVICE_TOKEN_RE.test(rawDeviceToken)
    ? rawDeviceToken
    : crypto.randomBytes(24).toString('hex');

  try {
    await upsertSubscription({
      endpoint: sub.endpoint,
      subscription: {
        endpoint: sub.endpoint,
        keys: { p256dh: sub.keys.p256dh.trim(), auth: sub.keys.auth.trim() }
      },
      deviceToken,
      classId,
      className,
      reminderTime,
      timezone,
      weekendDays,
      holidays,
      lang
    });
    return res.status(200).json({ ok: true, deviceToken });
  } catch (err) {
    console.error('[push-subscribe POST]', err.message);
    return res.status(503).json({ ok: false, error: 'Failed to save push subscription' });
  }
};
