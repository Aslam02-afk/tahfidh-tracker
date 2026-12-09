// api/_validate.js — Shared strict request payload validation & size-limit helpers
const net = require('net');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE_YMD_RE = /^\d{4}-\d{2}-\d{2}$/;
const DEVICE_TOKEN_RE = /^[A-Za-z0-9_-]{16,128}$/;
const VALID_DAYS = new Set(['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']);

function isPlainObject(val) {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
}

/**
 * Enforces an explicit max request body size limit (returns HTTP 413 if exceeded).
 */
function enforcePayloadSize(req, res, maxBytes = 16384) {
  const headers = (req && req.headers) || {};
  const rawLen = headers['content-length'];
  if (rawLen !== undefined) {
    const declared = Number(rawLen);
    if (Number.isFinite(declared) && declared > maxBytes) {
      res.status(413).json({ ok: false, error: `Payload too large (max ${maxBytes} bytes)` });
      return false;
    }
  }

  if (req && req.body !== undefined && req.body !== null) {
    try {
      const serialized = typeof req.body === 'string' ? req.body : JSON.stringify(req.body);
      if (Buffer.byteLength(serialized, 'utf8') > maxBytes) {
        res.status(413).json({ ok: false, error: `Payload too large (max ${maxBytes} bytes)` });
        return false;
      }
    } catch {
      res.status(400).json({ ok: false, error: 'Malformed request body' });
      return false;
    }
  }
  return true;
}

/**
 * Validates request body size, plain-object shape, and strict allowed-keys allowlist.
 * Sends HTTP 413 or 400 and returns null on failure.
 */
function parseAndValidateBody(req, res, options) {
  const opts = options || {};
  const maxBytes = Number(opts.maxBytes) > 0 ? Number(opts.maxBytes) : 16384;
  if (!enforcePayloadSize(req, res, maxBytes)) return null;

  const body = req && req.body;
  if (!isPlainObject(body)) {
    res.status(400).json({ ok: false, error: 'Request body must be a JSON object' });
    return null;
  }

  if (Array.isArray(opts.allowedKeys)) {
    const allowed = new Set(opts.allowedKeys);
    const unknown = Object.keys(body).filter(k => !allowed.has(k));
    if (unknown.length > 0) {
      res.status(400).json({ ok: false, error: `Unexpected field(s): ${unknown.slice(0, 5).join(', ')}` });
      return null;
    }
  }

  return body;
}

function validateRequiredString(val, fieldName, options) {
  const opts = options || {};
  const minLen = typeof opts.minLen === 'number' ? opts.minLen : 1;
  const maxLen = typeof opts.maxLen === 'number' ? opts.maxLen : 2000;
  if (typeof val !== 'string') {
    return { ok: false, error: `${fieldName} is required and must be a string` };
  }
  const trimmed = val.trim();
  if (trimmed.length < minLen) {
    return { ok: false, error: `${fieldName} is required` };
  }
  if (trimmed.length > maxLen) {
    return { ok: false, error: `${fieldName} exceeds maximum length of ${maxLen}` };
  }
  return { ok: true, value: trimmed };
}

function validateOptionalString(val, fieldName, maxLen = 500) {
  if (val === undefined || val === null) {
    return { ok: true, value: '' };
  }
  if (typeof val !== 'string') {
    return { ok: false, error: `${fieldName} must be a string` };
  }
  const trimmed = val.trim();
  if (trimmed.length > maxLen) {
    return { ok: false, error: `${fieldName} exceeds maximum length of ${maxLen}` };
  }
  return { ok: true, value: trimmed };
}

function validateEmail(val) {
  const str = validateRequiredString(val, 'email', { minLen: 3, maxLen: 254 });
  if (!str.ok) return { ok: false, error: 'Valid email is required' };
  if (!EMAIL_RE.test(str.value)) {
    return { ok: false, error: 'Valid email is required' };
  }
  return { ok: true, value: str.value };
}

function validateInteger(val, fieldName, { min, max }) {
  if (typeof val === 'boolean' || val === null || val === undefined || val === '') {
    return { ok: false, error: `${fieldName} must be an integer between ${min} and ${max}` };
  }
  const num = Number(val);
  if (!Number.isInteger(num) || num < min || num > max) {
    return { ok: false, error: `${fieldName} must be an integer between ${min} and ${max}` };
  }
  return { ok: true, value: num };
}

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

function validatePushSubscription(sub) {
  if (!isPlainObject(sub)) {
    return { ok: false, error: 'subscription must be a valid object' };
  }
  const allowedSubKeys = new Set(['endpoint', 'keys', 'expirationTime']);
  const unknownSubKeys = Object.keys(sub).filter(k => !allowedSubKeys.has(k));
  if (unknownSubKeys.length > 0) {
    return { ok: false, error: `Unexpected subscription field(s): ${unknownSubKeys.join(', ')}` };
  }
  if (!isValidPushEndpoint(sub.endpoint)) {
    return { ok: false, error: 'Valid public https push subscription endpoint is required' };
  }
  if (!isPlainObject(sub.keys)) {
    return { ok: false, error: 'Push subscription encryption keys missing' };
  }
  const p256dh = validateRequiredString(sub.keys.p256dh, 'subscription.keys.p256dh', { minLen: 8, maxLen: 512 });
  if (!p256dh.ok) return { ok: false, error: 'Push subscription encryption keys missing' };
  const auth = validateRequiredString(sub.keys.auth, 'subscription.keys.auth', { minLen: 8, maxLen: 512 });
  if (!auth.ok) return { ok: false, error: 'Push subscription encryption keys missing' };

  return {
    ok: true,
    value: {
      endpoint: sub.endpoint,
      keys: { p256dh: p256dh.value, auth: auth.value }
    }
  };
}

function validateHolidays(raw) {
  if (raw === undefined || raw === null) return { ok: true, value: [] };
  if (!Array.isArray(raw)) return { ok: false, error: 'holidays must be an array' };
  if (raw.length > 50) return { ok: false, error: 'holidays cannot exceed 50 items' };

  const clean = [];
  for (const h of raw) {
    if (!isPlainObject(h)) return { ok: false, error: 'Each holiday must be an object' };
    if (typeof h.startDate !== 'string' || typeof h.endDate !== 'string' ||
        !DATE_YMD_RE.test(h.startDate) || !DATE_YMD_RE.test(h.endDate) ||
        h.startDate > h.endDate) {
      return { ok: false, error: 'Invalid holiday date range' };
    }
    const id = validateOptionalString(h.id, 'holiday.id', 40);
    if (!id.ok) return id;
    const label = validateOptionalString(h.label, 'holiday.label', 120);
    if (!label.ok) return label;
    clean.push({
      id: id.value,
      startDate: h.startDate,
      endDate: h.endDate,
      label: label.value
    });
  }
  return { ok: true, value: clean };
}

function validateWeekendDays(raw) {
  if (raw === undefined || raw === null) return { ok: true, value: [] };
  if (!Array.isArray(raw)) return { ok: false, error: 'weekendDays must be an array' };
  if (raw.length > 7) return { ok: false, error: 'weekendDays cannot exceed 7 days' };
  const unique = [];
  for (const d of raw) {
    if (typeof d !== 'string' || !VALID_DAYS.has(d)) {
      return { ok: false, error: `Invalid weekend day: ${String(d)}` };
    }
    if (!unique.includes(d)) unique.push(d);
  }
  return { ok: true, value: unique };
}

module.exports = {
  DEVICE_TOKEN_RE,
  isPlainObject,
  enforcePayloadSize,
  parseAndValidateBody,
  validateRequiredString,
  validateOptionalString,
  validateEmail,
  validateInteger,
  isValidPushEndpoint,
  validatePushSubscription,
  validateHolidays,
  validateWeekendDays
};
