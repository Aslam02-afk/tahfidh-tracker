// api/push-subscribe.js — Register, update, or remove a Web Push class schedule subscription
const crypto = require('crypto');
const { upsertSubscription, removeSubscription } = require('./_push-store');
const { enforceRateLimit } = require('./_ratelimit');
const { getRequestId, logEvent } = require('./_logger');
const {
  DEVICE_TOKEN_RE,
  parseAndValidateBody,
  validateRequiredString,
  validateOptionalString,
  isValidPushEndpoint,
  validatePushSubscription,
  validateHolidays,
  validateWeekendDays
} = require('./_validate');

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
    const body = parseAndValidateBody(req, res, {
      allowedKeys: ['endpoint', 'classId', 'deviceToken'],
      maxBytes: 4096
    });
    if (!body) return;

    if (!isValidPushEndpoint(body.endpoint)) {
      return res.status(400).json({ ok: false, error: 'Valid https push endpoint is required' });
    }
    if (typeof body.deviceToken !== 'string' || !DEVICE_TOKEN_RE.test(body.deviceToken.trim())) {
      return res.status(400).json({ ok: false, error: 'Valid deviceToken is required to remove subscription' });
    }
    const classIdCheck = validateOptionalString(body.classId, 'classId', 64);
    if (!classIdCheck.ok) {
      return res.status(400).json({ ok: false, error: classIdCheck.error });
    }

    try {
      const result = await removeSubscription(body.endpoint, classIdCheck.value, body.deviceToken.trim());
      if (result.forbidden) {
        return res.status(403).json({ ok: false, error: 'Unauthorized deviceToken for this subscription' });
      }
      return res.status(200).json({ ok: true, removed: result.removed });
    } catch (err) {
      logEvent('error', '/api/push-subscribe', 'Failed to remove push subscription', {
        requestId: getRequestId(req),
        method: 'DELETE',
        status: 503,
        error: err && err.message ? err.message : String(err)
      });
      return res.status(503).json({ ok: false, error: 'Failed to remove subscription' });
    }
  }

  const body = parseAndValidateBody(req, res, {
    allowedKeys: ['subscription', 'deviceToken', 'classId', 'className', 'reminderTime', 'timezone', 'weekendDays', 'holidays', 'lang'],
    maxBytes: 16384
  });
  if (!body) return;

  const subCheck = validatePushSubscription(body.subscription);
  if (!subCheck.ok) return res.status(400).json({ ok: false, error: subCheck.error });

  const classIdCheck = validateRequiredString(body.classId, 'classId', { minLen: 1, maxLen: 64 });
  if (!classIdCheck.ok) return res.status(400).json({ ok: false, error: classIdCheck.error });

  const classNameCheck = validateOptionalString(body.className, 'className', 120);
  if (!classNameCheck.ok) return res.status(400).json({ ok: false, error: classNameCheck.error });

  const tzCheck = validateOptionalString(body.timezone, 'timezone', 80);
  if (!tzCheck.ok) return res.status(400).json({ ok: false, error: tzCheck.error });

  const weekendCheck = validateWeekendDays(body.weekendDays);
  if (!weekendCheck.ok) return res.status(400).json({ ok: false, error: weekendCheck.error });

  const holidaysCheck = validateHolidays(body.holidays);
  if (!holidaysCheck.ok) return res.status(400).json({ ok: false, error: holidaysCheck.error });

  const rawTime = typeof body.reminderTime === 'string' ? body.reminderTime.trim() : '';
  const timeMatch = /^(\d{1,2}):(\d{2})$/.exec(rawTime);
  if (body.reminderTime !== undefined && (!timeMatch || Number(timeMatch[1]) > 23 || Number(timeMatch[2]) > 59)) {
    return res.status(400).json({ ok: false, error: 'reminderTime must be in HH:MM format' });
  }
  const reminderTime = timeMatch
    ? `${String(Number(timeMatch[1])).padStart(2, '0')}:${timeMatch[2]}`
    : '16:00';

  if (body.lang !== undefined && body.lang !== 'ar' && body.lang !== 'en') {
    return res.status(400).json({ ok: false, error: 'lang must be "ar" or "en"' });
  }
  const lang = body.lang === 'en' ? 'en' : 'ar';

  if (body.deviceToken !== undefined && body.deviceToken !== '' &&
      (typeof body.deviceToken !== 'string' || !DEVICE_TOKEN_RE.test(body.deviceToken.trim()))) {
    return res.status(400).json({ ok: false, error: 'Invalid deviceToken format' });
  }
  const deviceToken = (typeof body.deviceToken === 'string' && DEVICE_TOKEN_RE.test(body.deviceToken.trim()))
    ? body.deviceToken.trim()
    : crypto.randomBytes(24).toString('hex');

  try {
    await upsertSubscription({
      endpoint: subCheck.value.endpoint,
      subscription: subCheck.value,
      deviceToken,
      classId: classIdCheck.value,
      className: classNameCheck.value || 'Tahfidh Class',
      reminderTime,
      timezone: tzCheck.value || 'UTC',
      weekendDays: weekendCheck.value,
      holidays: holidaysCheck.value,
      lang
    });
    return res.status(200).json({ ok: true, deviceToken });
  } catch (err) {
    logEvent('error', '/api/push-subscribe', 'Failed to save push subscription', {
      requestId: getRequestId(req),
      method: 'POST',
      status: 503,
      error: err && err.message ? err.message : String(err)
    });
    return res.status(503).json({ ok: false, error: 'Failed to save push subscription' });
  }
};
