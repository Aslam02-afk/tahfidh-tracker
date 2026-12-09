// api/push-subscribe.js — Register, update, or remove a Web Push class schedule subscription
const { upsertSubscription, removeSubscription } = require('./_push-store');

const VALID_DAYS = new Set(['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']);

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

  if (req.method === 'DELETE') {
    const { endpoint, classId } = req.body || {};
    if (typeof endpoint !== 'string' || !endpoint) {
      return res.status(400).json({ ok: false, error: 'endpoint is required' });
    }
    try {
      const removed = await removeSubscription(endpoint, typeof classId === 'string' ? classId : '');
      return res.status(200).json({ ok: true, removed });
    } catch (err) {
      console.error('[push-subscribe DELETE]', err.message);
      return res.status(500).json({ ok: false, error: 'Failed to remove subscription' });
    }
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const body = req.body || {};
  const sub  = body.subscription;
  if (!sub || typeof sub.endpoint !== 'string' || !sub.endpoint.startsWith('https://')) {
    return res.status(400).json({ ok: false, error: 'Valid push subscription with https endpoint is required' });
  }
  if (!sub.keys || typeof sub.keys.p256dh !== 'string' || typeof sub.keys.auth !== 'string') {
    return res.status(400).json({ ok: false, error: 'Push subscription encryption keys missing' });
  }

  const classId      = typeof body.classId === 'string' ? body.classId.trim().slice(0, 64) : '';
  const className    = typeof body.className === 'string' ? body.className.trim().slice(0, 120) : 'Tahfidh Class';
  const rawTime      = typeof body.reminderTime === 'string' ? body.reminderTime.trim() : '';
  const timeMatch    = /^(\d{1,2}):(\d{2})$/.exec(rawTime);
  const reminderTime = (timeMatch && Number(timeMatch[1]) <= 23 && Number(timeMatch[2]) <= 59)
    ? `${String(Number(timeMatch[1])).padStart(2, '0')}:${timeMatch[2]}`
    : '16:00';
  const timezone     = (typeof body.timezone === 'string' && body.timezone.trim()) ? body.timezone.trim().slice(0, 80) : 'UTC';
  const weekendDays  = Array.isArray(body.weekendDays) ? body.weekendDays.filter(d => VALID_DAYS.has(d)) : [];
  const holidays     = sanitizeHolidays(body.holidays);
  const lang         = body.lang === 'en' ? 'en' : 'ar';

  if (!classId) {
    return res.status(400).json({ ok: false, error: 'classId is required' });
  }

  try {
    await upsertSubscription({
      endpoint: sub.endpoint,
      subscription: {
        endpoint: sub.endpoint,
        keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth }
      },
      classId,
      className,
      reminderTime,
      timezone,
      weekendDays,
      holidays,
      lang
    });
    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error('[push-subscribe POST]', err.message);
    return res.status(500).json({ ok: false, error: 'Failed to save push subscription' });
  }
};
