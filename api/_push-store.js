// api/_push-store.js — Shared Web Push storage & strict timezone suppression engine
const fs   = require('fs');
const path = require('path');

const DAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const STORE_KEY = 'tahfidh_push_subscriptions_v1';
const LOCAL_FILE = path.join(process.env.TMPDIR || process.env.TEMP || '/tmp', 'tahfidh_push_subscriptions.json');

// ── Storage backend: Upstash Redis / Vercel KV when configured, local JSON fallback otherwise ──
function getKvConfig() {
  const url   = process.env.KV_REST_API_URL   || process.env.UPSTASH_REDIS_REST_URL   || '';
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '';
  return (url && token) ? { url: url.replace(/\/+$/, ''), token } : null;
}

async function loadSubscriptions() {
  const kv = getKvConfig();
  if (kv) {
    try {
      const res = await fetch(`${kv.url}/get/${encodeURIComponent(STORE_KEY)}`, {
        headers: { Authorization: `Bearer ${kv.token}` },
        signal: AbortSignal.timeout(6000)
      });
      const json = await res.json();
      if (json && typeof json.result === 'string') {
        let parsed = JSON.parse(json.result);
        // Handle legacy double-JSON-encoded values cleanly
        if (typeof parsed === 'string') {
          parsed = JSON.parse(parsed);
        }
        return Array.isArray(parsed) ? parsed : [];
      }
      return [];
    } catch (err) {
      console.error('[push-store] KV load error:', err.message);
      return [];
    }
  }
  try {
    if (!fs.existsSync(LOCAL_FILE)) return [];
    const parsed = JSON.parse(fs.readFileSync(LOCAL_FILE, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function saveSubscriptions(list) {
  const clean = Array.isArray(list) ? list : [];
  const kv = getKvConfig();
  if (kv) {
    const res = await fetch(`${kv.url}/set/${encodeURIComponent(STORE_KEY)}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${kv.token}`,
        'Content-Type': 'text/plain; charset=utf-8'
      },
      body: JSON.stringify(clean),
      signal: AbortSignal.timeout(6000)
    });
    if (!res.ok) throw new Error(`KV save HTTP ${res.status}`);
    return;
  }
  fs.writeFileSync(LOCAL_FILE, JSON.stringify(clean, null, 2), 'utf8');
}

async function upsertSubscription(entry) {
  const list = await loadSubscriptions();
  const idx = list.findIndex(x => x.endpoint === entry.endpoint && x.classId === entry.classId);
  if (idx >= 0) {
    const existing = list[idx];
    const scheduleChanged =
      existing.reminderTime !== entry.reminderTime ||
      existing.timezone !== entry.timezone;
    list[idx] = Object.assign({}, existing, entry, {
      lastSentDate: scheduleChanged ? null : (existing.lastSentDate || null),
      updatedAt: new Date().toISOString()
    });
  } else {
    list.push(Object.assign({}, entry, {
      lastSentDate: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    }));
  }
  await saveSubscriptions(list);
  return list.length;
}

async function removeSubscription(endpoint, classId) {
  const list = await loadSubscriptions();
  const next = list.filter(x => {
    if (x.endpoint !== endpoint) return true;
    if (classId && x.classId !== classId) return true;
    return false;
  });
  if (next.length !== list.length) {
    await saveSubscriptions(next);
  }
  return list.length - next.length;
}

// ── Timezone-aware suppression & schedule matcher ───────────────────────────
function getZonedNow(timezone, nowDate) {
  const d = nowDate ? new Date(nowDate) : new Date();
  let tz = timezone || 'UTC';
  try {
    // Validate timezone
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
function shouldSendClassReminder(entry, nowDate, windowMinutes = 15) {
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

  // 3. Prevent duplicate sends on the same local date
  if (entry.lastSentDate === zoned.dateStr) {
    return { send: false, reason: 'already_sent', zoned };
  }

  // 4. Match configured class reminder time (within cron window)
  const targetMins = parseHHMM(entry.reminderTime);
  if (targetMins === null) {
    return { send: false, reason: 'invalid_time', zoned };
  }
  const diff = zoned.minutes - targetMins;
  if (diff < 0 || diff >= windowMinutes) {
    return { send: false, reason: 'time_mismatch', zoned };
  }

  return { send: true, reason: 'ok', zoned };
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
  loadSubscriptions,
  saveSubscriptions,
  upsertSubscription,
  removeSubscription,
  getZonedNow,
  shouldSendClassReminder,
  getVapidConfig
};
