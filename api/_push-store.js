// api/_push-store.js — Shared Web Push storage (Atomic Upstash Redis Hash) & strict timezone suppression engine
const crypto = require('crypto');
const fs     = require('fs');
const path   = require('path');

const DAY_KEYS   = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const HASH_KEY   = 'tahfidh_push_subs_hash_v2';
const LOCAL_FILE = path.join(process.env.TMPDIR || process.env.TEMP || '/tmp', 'tahfidh_push_subs_hash_v2.json');

// ── Storage backend: Upstash Redis / Vercel KV REST API (atomic Hash), local JSON map fallback otherwise ──
function getKvConfig() {
  const url   = process.env.KV_REST_API_URL   || process.env.UPSTASH_REDIS_REST_URL   || '';
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '';
  return (url && token) ? { url: url.replace(/\/+$/, ''), token } : null;
}

async function execRedisCommand(command, timeoutMs = 6000) {
  const kv = getKvConfig();
  if (!kv) {
    throw new Error('Upstash Redis / Vercel KV is not configured');
  }
  const res = await fetch(kv.url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${kv.token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(command),
    signal: AbortSignal.timeout(timeoutMs)
  });
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    const msg = (json && json.error) ? json.error : `Redis HTTP ${res.status}`;
    throw new Error(msg);
  }
  if (json && json.error) {
    throw new Error(String(json.error));
  }
  return json ? json.result : null;
}

function makeSubscriptionFieldKey(endpoint, classId) {
  const endpointHash = crypto
    .createHash('sha256')
    .update(String(endpoint || ''))
    .digest('hex');
  return `${endpointHash}:${String(classId || '')}`;
}

function safeTokenEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || !a || !b) return false;
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

// ── Local file map fallback (dev / persistent non-Redis hosts) ──────────────
function loadLocalMap() {
  if (!fs.existsSync(LOCAL_FILE)) return {};
  const raw = fs.readFileSync(LOCAL_FILE, 'utf8');
  const parsed = JSON.parse(raw);
  if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
    return parsed;
  }
  return {};
}

function saveLocalMap(map) {
  const clean = (map && typeof map === 'object' && !Array.isArray(map)) ? map : {};
  const tmpFile = `${LOCAL_FILE}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(clean, null, 2), 'utf8');
  fs.renameSync(tmpFile, LOCAL_FILE);
}

function parseEntryJson(rawVal, fieldKey) {
  if (typeof rawVal !== 'string' || !rawVal) return null;
  try {
    let parsed = JSON.parse(rawVal);
    if (typeof parsed === 'string') parsed = JSON.parse(parsed);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return Object.assign({}, parsed, { _fieldKey: fieldKey });
    }
  } catch (err) {
    console.warn('[push-store] Skipping corrupt entry for field', fieldKey, err.message);
  }
  return null;
}

/**
 * Loads all push subscriptions from the Redis Hash (or local map fallback).
 * IMPORTANT: Throws on Redis read failure so callers never treat a transient
 * timeout as an empty dataset and accidentally overwrite stored subscriptions.
 */
async function loadSubscriptions() {
  if (getKvConfig()) {
    const result = await execRedisCommand(['HGETALL', HASH_KEY]);
    const list = [];
    if (Array.isArray(result)) {
      for (let i = 0; i + 1 < result.length; i += 2) {
        const fieldKey = result[i];
        const parsed = parseEntryJson(result[i + 1], fieldKey);
        if (parsed) list.push(parsed);
      }
    } else if (result && typeof result === 'object') {
      for (const [fieldKey, val] of Object.entries(result)) {
        const parsed = parseEntryJson(val, fieldKey);
        if (parsed) list.push(parsed);
      }
    }
    return list;
  }

  const map = loadLocalMap();
  return Object.entries(map)
    .filter(([, v]) => v && typeof v === 'object')
    .map(([fieldKey, v]) => Object.assign({}, v, { _fieldKey: fieldKey }));
}

async function getSubscription(endpoint, classId) {
  const fieldKey = makeSubscriptionFieldKey(endpoint, classId);
  if (getKvConfig()) {
    const raw = await execRedisCommand(['HGET', HASH_KEY, fieldKey]);
    return raw ? parseEntryJson(raw, fieldKey) : null;
  }
  const map = loadLocalMap();
  const entry = map[fieldKey];
  return entry ? Object.assign({}, entry, { _fieldKey: fieldKey }) : null;
}

/**
 * Atomically inserts or updates a single subscription field in the Redis Hash.
 * Never reads or rewrites other users' subscriptions.
 */
async function upsertSubscription(entry) {
  const fieldKey = makeSubscriptionFieldKey(entry.endpoint, entry.classId);
  const existing = await getSubscription(entry.endpoint, entry.classId);
  const nowIso = new Date().toISOString();

  const scheduleChanged = existing
    ? (existing.reminderTime !== entry.reminderTime || existing.timezone !== entry.timezone)
    : false;

  const cleanExisting = existing ? Object.assign({}, existing) : {};
  delete cleanExisting._fieldKey;

  const nextRecord = Object.assign({}, cleanExisting, entry, {
    deviceToken: entry.deviceToken || cleanExisting.deviceToken || '',
    lastSentDate: scheduleChanged ? null : (cleanExisting.lastSentDate || null),
    lastSentTime: scheduleChanged ? null : (cleanExisting.lastSentTime || null),
    createdAt: cleanExisting.createdAt || nowIso,
    updatedAt: nowIso
  });
  delete nextRecord._fieldKey;

  if (getKvConfig()) {
    await execRedisCommand(['HSET', HASH_KEY, fieldKey, JSON.stringify(nextRecord)]);
    return fieldKey;
  }

  const map = loadLocalMap();
  map[fieldKey] = nextRecord;
  saveLocalMap(map);
  return fieldKey;
}

/**
 * Atomically marks a single subscription's lastSentDate without touching any other field.
 */
async function markSubscriptionSent(entry, sentDateStr) {
  return markSubscriptionsSentBatch([{ entry, sentDateStr }]);
}

/**
 * Atomically marks a batch of subscriptions' lastSentDate in a single Redis HSET command.
 */
async function markSubscriptionsSentBatch(items) {
  if (!Array.isArray(items) || !items.length) return 0;
  const nowIso = new Date().toISOString();
  const pairs = [];

  for (const item of items) {
    if (!item || !item.entry) continue;
    const entry = item.entry;
    const fieldKey = entry._fieldKey || makeSubscriptionFieldKey(entry.endpoint, entry.classId);
    const nextRecord = Object.assign({}, entry, {
      lastSentDate: item.sentDateStr,
      lastSentTime: entry.reminderTime || null,
      updatedAt: nowIso
    });
    delete nextRecord._fieldKey;
    pairs.push([fieldKey, nextRecord]);
  }
  if (!pairs.length) return 0;

  if (getKvConfig()) {
    const cmd = ['HSET', HASH_KEY];
    for (const [fieldKey, record] of pairs) {
      cmd.push(fieldKey, JSON.stringify(record));
    }
    await execRedisCommand(cmd);
    return pairs.length;
  }

  const map = loadLocalMap();
  for (const [fieldKey, record] of pairs) {
    map[fieldKey] = record;
  }
  saveLocalMap(map);
  return pairs.length;
}

/**
 * Removes a single expired/revoked subscription directly by field key (used by push-cron on 404/410).
 */
async function removeSubscriptionByFieldKey(fieldKey) {
  if (!fieldKey) return 0;
  return removeSubscriptionsByFieldKeys([fieldKey]);
}

/**
 * Atomically removes multiple expired/revoked subscriptions in a single Redis HDEL command.
 */
async function removeSubscriptionsByFieldKeys(fieldKeys) {
  const cleanKeys = Array.from(new Set(
    (Array.isArray(fieldKeys) ? fieldKeys : []).filter(k => typeof k === 'string' && k.length > 0)
  ));
  if (!cleanKeys.length) return 0;

  if (getKvConfig()) {
    const removed = await execRedisCommand(['HDEL', HASH_KEY, ...cleanKeys]);
    return Number(removed) || 0;
  }

  const map = loadLocalMap();
  let removed = 0;
  for (const fieldKey of cleanKeys) {
    if (fieldKey in map) {
      delete map[fieldKey];
      removed++;
    }
  }
  if (removed > 0) saveLocalMap(map);
  return removed;
}

/**
 * Removes a subscription only if the caller presents the matching per-device ownership token.
 */
async function removeSubscription(endpoint, classId, deviceToken) {
  if (!deviceToken || typeof deviceToken !== 'string') {
    return { ok: false, forbidden: true, removed: 0 };
  }

  if (classId) {
    const fieldKey = makeSubscriptionFieldKey(endpoint, classId);
    const existing = await getSubscription(endpoint, classId);
    if (!existing) {
      return { ok: true, forbidden: false, removed: 0 };
    }
    if (!existing.deviceToken || !safeTokenEqual(existing.deviceToken, deviceToken)) {
      return { ok: false, forbidden: true, removed: 0 };
    }
    const removed = await removeSubscriptionByFieldKey(fieldKey);
    return { ok: true, forbidden: false, removed };
  }

  // Fallback when classId is omitted: only remove fields belonging to BOTH endpoint AND deviceToken
  const all = await loadSubscriptions();
  const matchingEndpoint = all.filter(x => x.endpoint === endpoint);
  if (!matchingEndpoint.length) {
    return { ok: true, forbidden: false, removed: 0 };
  }
  const authorizedKeys = matchingEndpoint
    .filter(x => x.deviceToken && safeTokenEqual(x.deviceToken, deviceToken))
    .map(x => x._fieldKey || makeSubscriptionFieldKey(x.endpoint, x.classId));

  if (!authorizedKeys.length) {
    return { ok: false, forbidden: true, removed: 0 };
  }

  if (getKvConfig()) {
    const removed = await execRedisCommand(['HDEL', HASH_KEY, ...authorizedKeys]);
    return { ok: true, forbidden: false, removed: Number(removed) || 0 };
  }

  const map = loadLocalMap();
  let removed = 0;
  for (const k of authorizedKeys) {
    if (k in map) {
      delete map[k];
      removed++;
    }
  }
  if (removed > 0) saveLocalMap(map);
  return { ok: true, forbidden: false, removed };
}

// ── Timezone-aware suppression & schedule matcher ───────────────────────────
function getZonedNow(timezone, nowDate) {
  const d = nowDate ? new Date(nowDate) : new Date();
  let tz = timezone || 'UTC';
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz }).format(d);
  } catch {
    tz = 'UTC';
  }
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    year: 'numeric', month: '2-digit', day: '2-digit',
    weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false
  });
  const parts = {};
  fmt.formatToParts(d).forEach(p => { parts[p.type] = p.value; });
  const rawHour = parts.hour === '24' ? '00' : String(parts.hour || '00');
  const hh = rawHour.padStart(2, '0');
  const mm = String(parts.minute || '00').padStart(2, '0');
  const month = String(parts.month || '01').padStart(2, '0');
  const day = String(parts.day || '01').padStart(2, '0');
  const weekdayClean = String(parts.weekday || '').replace(/\.$/, '').slice(0, 3);
  const weekdayMap = { Sun: 'sun', Mon: 'mon', Tue: 'tue', Wed: 'wed', Thu: 'thu', Fri: 'fri', Sat: 'sat' };
  const dateStr = `${parts.year}-${month}-${day}`;
  const minutes = Number(hh) * 60 + Number(mm);
  return {
    dateStr,
    timeStr: `${hh}:${mm}`,
    minutes,
    dayKey: weekdayMap[weekdayClean] || DAY_KEYS[d.getUTCDay()]
  };
}

function parseHHMM(hhmm) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || '').trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return null;
  return h * 60 + min;
}

/**
 * Strictly decides whether a class-time notification should be sent right now.
 * Suppresses on configured Weekend Days and inside any active Holiday Range.
 */
function shouldSendClassReminder(entry, nowDate, windowMinutes = 60) {
  const zoned = getZonedNow(entry.timezone, nowDate);

  // 1. Suppress on configured Weekend Days
  const weekends = Array.isArray(entry.weekendDays) ? entry.weekendDays : [];
  if (weekends.includes(zoned.dayKey)) {
    return { send: false, reason: 'weekend', zoned };
  }

  // 2. Suppress inside any active Holiday Range
  const holidays = Array.isArray(entry.holidays) ? entry.holidays : [];
  for (const h of holidays) {
    if (h && h.startDate && h.endDate && zoned.dateStr >= h.startDate && zoned.dateStr <= h.endDate) {
      return { send: false, reason: 'holiday', holiday: h, zoned };
    }
  }

  // 3. Prevent duplicate sends on the same local date for the same scheduled reminder time
  if (entry.lastSentDate === zoned.dateStr && (!entry.lastSentTime || entry.lastSentTime === entry.reminderTime)) {
    return { send: false, reason: 'already_sent', zoned };
  }

  // 4. Match configured class reminder time (strictly >= scheduled time and within catch-up window)
  const targetMins = parseHHMM(entry.reminderTime);
  if (targetMins === null) {
    return { send: false, reason: 'invalid_time', zoned };
  }
  const diff = zoned.minutes - targetMins;
  if (diff < 0 || diff >= windowMinutes) {
    return { send: false, reason: 'time_mismatch', delayMinutes: diff, zoned };
  }

  return { send: true, reason: 'ok', delayMinutes: diff, zoned };
}

function getVapidConfig() {
  const publicKey  = (process.env.VAPID_PUBLIC_KEY  || '').trim();
  const privateKey = (process.env.VAPID_PRIVATE_KEY || '').trim();
  const subject    = (process.env.VAPID_SUBJECT     || 'mailto:markazalhudaa143@gmail.com').trim();
  return {
    configured: Boolean(publicKey && privateKey),
    publicKey,
    privateKey,
    subject
  };
}

module.exports = {
  HASH_KEY,
  getKvConfig,
  execRedisCommand,
  makeSubscriptionFieldKey,
  safeTokenEqual,
  loadSubscriptions,
  getSubscription,
  upsertSubscription,
  markSubscriptionSent,
  markSubscriptionsSentBatch,
  removeSubscriptionByFieldKey,
  removeSubscriptionsByFieldKeys,
  removeSubscription,
  getZonedNow,
  shouldSendClassReminder,
  getVapidConfig
};
