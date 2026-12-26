const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');

test('push-cron sends high-urgency Web Push options (Urgency: high, TTL: 3600) and catches up 20-min delayed ticks', async () => {
  const pushCron = require('../api/push-cron');
  const store = require('../api/_push-store');

  assert.equal(pushCron.DEFAULT_WINDOW_MINUTES, 60);
  assert.equal(pushCron.PUSH_SEND_OPTIONS.urgency, 'high');
  assert.equal(pushCron.PUSH_SEND_OPTIONS.headers.Urgency, 'high');
  assert.equal(pushCron.PUSH_SEND_OPTIONS.TTL, 3600);

  const redisHash = new Map();
  const origFetch = global.fetch;
  global.fetch = async (url, init) => {
    if (String(url).startsWith('https://mock-upstash-urgency.test')) {
      const cmd = JSON.parse(init.body);
      const op = String(cmd[0]).toUpperCase();
      if (op === 'HSET') {
        for (let i = 2; i + 1 < cmd.length; i += 2) redisHash.set(cmd[i], cmd[i + 1]);
        return { ok: true, status: 200, json: async () => ({ result: 1 }) };
      }
      if (op === 'HGET') {
        return { ok: true, status: 200, json: async () => ({ result: redisHash.get(cmd[2]) || null }) };
      }
      if (op === 'HGETALL') {
        const flat = [];
        for (const [k, v] of redisHash.entries()) flat.push(k, v);
        return { ok: true, status: 200, json: async () => ({ result: flat }) };
      }
    }
    return origFetch(url, init);
  };

  const prevUrl = process.env.KV_REST_API_URL;
  const prevTok = process.env.KV_REST_API_TOKEN;
  const prevPub = process.env.VAPID_PUBLIC_KEY;
  const prevPriv = process.env.VAPID_PRIVATE_KEY;

  try {
    process.env.KV_REST_API_URL = 'https://mock-upstash-urgency.test';
    process.env.KV_REST_API_TOKEN = 'mock-token';
    process.env.VAPID_PUBLIC_KEY = 'mock-pub';
    process.env.VAPID_PRIVATE_KEY = 'mock-priv';

    const endpoint = 'https://fcm.googleapis.com/fcm/send/urgency-test-1';
    await store.upsertSubscription({
      endpoint,
      subscription: { endpoint, keys: { p256dh: 'p256dhkey123456', auth: 'authkey123456' } },
      deviceToken: 'devicetoken_urgency_001',
      classId: 'cls-urgency',
      className: 'Fajr Halaqah',
      reminderTime: '16:00',
      timezone: 'Asia/Riyadh',
      weekendDays: ['fri'],
      holidays: [],
      lang: 'ar'
    });

    const sentCalls = [];
    const mockWebPush = {
      setVapidDetails() {},
      async sendNotification(sub, payloadStr, options) {
        sentCalls.push({ sub, payload: JSON.parse(payloadStr), options });
      }
    };

    // Simulate a 22-minute delayed cron tick (16:22 Asia/Riyadh = 13:22 UTC on Wed 2026-12-09)
    const delayedTick = new Date('2026-12-09T13:22:00Z');
    const res1 = await pushCron.runPushCronSweep({
      nowDate: delayedTick,
      webpush: mockWebPush,
      suppressAlerts: true
    });

    assert.equal(res1.ok, true);
    assert.equal(res1.stats.sent, 1);
    assert.equal(sentCalls.length, 1);
    assert.equal(sentCalls[0].options.urgency, 'high');
    assert.equal(sentCalls[0].options.headers.Urgency, 'high');
    assert.equal(sentCalls[0].options.TTL, 3600);
    assert.equal(sentCalls[0].payload.renotify, true);
    assert.equal(typeof sentCalls[0].payload.sentAt, 'number');
    assert.equal(sentCalls[0].payload.tag, 'class-reminder-cls-urgency-2026-12-09');

    // Second tick 2 minutes later on the same date must deduplicate (already_sent)
    const res2 = await pushCron.runPushCronSweep({
      nowDate: new Date('2026-12-09T13:24:00Z'),
      webpush: mockWebPush,
      suppressAlerts: true
    });
    assert.equal(res2.stats.sent, 0);
    assert.equal(res2.stats.skippedAlreadySent, 1);
  } finally {
    global.fetch = origFetch;
    if (prevUrl === undefined) delete process.env.KV_REST_API_URL; else process.env.KV_REST_API_URL = prevUrl;
    if (prevTok === undefined) delete process.env.KV_REST_API_TOKEN; else process.env.KV_REST_API_TOKEN = prevTok;
    if (prevPub === undefined) delete process.env.VAPID_PUBLIC_KEY; else process.env.VAPID_PUBLIC_KEY = prevPub;
    if (prevPriv === undefined) delete process.env.VAPID_PRIVATE_KEY; else process.env.VAPID_PRIVATE_KEY = prevPriv;
  }
});

test('shouldSendClassReminder enforces exact timezone matching, deduplication, and weekend/holiday suppression', () => {
  const { shouldSendClassReminder } = require('../api/_push-store');

  const baseEntry = {
    classId: 'c1',
    reminderTime: '00:15',
    timezone: 'Asia/Riyadh', // UTC+3
    weekendDays: ['fri'],
    holidays: [{ startDate: '2026-12-20', endDate: '2026-12-25' }],
    lastSentDate: null,
    lastSentTime: null
  };

  // 2026-12-08T21:15:00Z is 2026-12-09 00:15 in Asia/Riyadh (different date than UTC!)
  const exactDue = shouldSendClassReminder(baseEntry, new Date('2026-12-08T21:15:00Z'));
  assert.equal(exactDue.send, true);
  assert.equal(exactDue.zoned.dateStr, '2026-12-09');
  assert.equal(exactDue.delayMinutes, 0);

  // 1 minute early -> must not fire
  const early = shouldSendClassReminder(baseEntry, new Date('2026-12-08T21:14:00Z'));
  assert.equal(early.send, false);
  assert.equal(early.reason, 'time_mismatch');

  // Same local date + same reminderTime already sent -> deduplicated
  const dup = shouldSendClassReminder(
    Object.assign({}, baseEntry, { lastSentDate: '2026-12-09', lastSentTime: '00:15' }),
    new Date('2026-12-08T21:20:00Z')
  );
  assert.equal(dup.send, false);
  assert.equal(dup.reason, 'already_sent');

  // Same local date but teacher updated reminderTime to 00:30 -> allowed to fire at 00:30
  const rescheduled = shouldSendClassReminder(
    Object.assign({}, baseEntry, { reminderTime: '00:30', lastSentDate: '2026-12-09', lastSentTime: '00:15' }),
    new Date('2026-12-08T21:30:00Z')
  );
  assert.equal(rescheduled.send, true);

  // Holiday suppression on 2026-12-21 in Asia/Riyadh
  const holiday = shouldSendClassReminder(baseEntry, new Date('2026-12-20T21:20:00Z'));
  assert.equal(holiday.send, false);
  assert.equal(holiday.reason, 'holiday');

  // Weekend suppression (Friday 2026-12-11 in Asia/Riyadh)
  const weekend = shouldSendClassReminder(baseEntry, new Date('2026-12-10T21:20:00Z'));
  assert.equal(weekend.send, false);
  assert.equal(weekend.reason, 'weekend');
});

test('Service Worker push handler shows notification immediately without extra fetches and keeps /api/ network-only', async () => {
  const swSrc = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');

  assert.match(swSrc, /const AUDIO_CACHE_NAME = 'tahfidh-quran-audio-v1';/);
  assert.match(swSrc, /'\/api\/'/);
  assert.match(swSrc, /'assets_icons\/appicon-192\.png'/);
  assert.match(swSrc, /'assets_icons\/appicon-64\.png'/);

  // Execute sw.js in a sandboxed ServiceWorkerGlobalScope and dispatch a push event
  const listeners = {};
  const shown = [];
  let fetchCalledDuringPush = false;
  let waitUntilPromise = null;

  const swCtx = {
    URL,
    Date,
    console,
    fetch() {
      fetchCalledDuringPush = true;
      throw new Error('push handler must not await network fetches before showNotification');
    },
    caches: { open: async () => ({ match: async () => null }) },
    clients: { matchAll: async () => [], claim: async () => {} },
    self: null
  };
  swCtx.self = {
    location: { origin: 'https://tahfidh.example.com' },
    registration: {
      async showNotification(title, opts) {
        shown.push({ title, opts });
      }
    },
    skipWaiting: async () => {},
    addEventListener(type, fn) { listeners[type] = fn; }
  };

  vm.runInNewContext(swSrc, swCtx);
  assert.equal(typeof listeners.push, 'function');

  const sentAt = Date.now() - 250;
  listeners.push({
    data: {
      json() {
        return {
          title: 'Class Reminder: Fajr',
          body: 'Class time has started',
          url: 'class.html?classId=c1',
          tag: 'class-reminder-c1-2026-12-09',
          renotify: true,
          sentAt
        };
      }
    },
    waitUntil(p) { waitUntilPromise = p; }
  });

  assert.ok(waitUntilPromise, 'push listener must call event.waitUntil(...)');
  await waitUntilPromise;
  assert.equal(fetchCalledDuringPush, false);
  assert.equal(shown.length, 1);
  assert.equal(shown[0].title, 'Class Reminder: Fajr');
  assert.equal(shown[0].opts.tag, 'class-reminder-c1-2026-12-09');
  assert.equal(shown[0].opts.renotify, true);
  assert.equal(shown[0].opts.timestamp, sentAt);
  assert.equal(shown[0].opts.icon, 'https://tahfidh.example.com/assets_icons/appicon-192.png');
  assert.equal(shown[0].opts.badge, 'https://tahfidh.example.com/assets_icons/appicon-64.png');
});

test('Client TahfidhNotify evaluates wall-clock due reminders accurately and measures test notification timing', async () => {
  const dbSrc = fs.readFileSync(path.join(ROOT, 'js/db.js'), 'utf8');
  const uiSrc = fs.readFileSync(path.join(ROOT, 'js/ui.js'), 'utf8');
  const htmlSrc = fs.readFileSync(path.join(ROOT, 'class-settings.html'), 'utf8');

  // Verify Timing Verification Helper UI exists in class-settings.html (zero emojis, >=44px button)
  assert.ok(htmlSrc.includes('id="testNotificationBtn"'));
  assert.ok(htmlSrc.includes('id="testNotificationTimingBox"'));
  assert.ok(htmlSrc.includes('id="notifTimingTriggered"'));
  assert.ok(htmlSrc.includes('id="notifTimingDisplayed"'));
  assert.ok(htmlSrc.includes('id="notifTimingDelay"'));
  const styleCss = fs.readFileSync(path.join(ROOT, 'css/style.css'), 'utf8');
  assert.match(styleCss, /\.cs-test-notif-btn[\s\S]*?min-height:\s*44px/);

  // Boot js/db.js + js/ui.js in a minimal DOM/SW sandbox
  const store = new Map([
    ['tahfidh_terms_accepted_v1', JSON.stringify({ accepted: true, timestamp: '2026-12-01T00:00:00.000Z' })]
  ]);
  const shownLocal = [];
  const docListeners = {};
  const winListeners = {};

  const fakeReg = {
    active: { state: 'activated' },
    async showNotification(title, opts) {
      shownLocal.push({ title, opts });
    }
  };

  const sandbox = {
    console,
    Date,
    Math,
    JSON,
    Intl,
    URL,
    URLSearchParams,
    Set,
    Map,
    Array,
    Object,
    String,
    Number,
    Boolean,
    RegExp,
    Promise,
    Error,
    setTimeout: () => 1,
    clearTimeout: () => {},
    setInterval: () => 1,
    clearInterval: () => {},
    localStorage: {
      getItem: k => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => { store.set(k, String(v)); },
      removeItem: k => { store.delete(k); }
    },
    navigator: {
      onLine: true,
      serviceWorker: {
        controller: {},
        addEventListener: () => {},
        register: async () => fakeReg,
        getRegistration: async () => fakeReg,
        ready: Promise.resolve(fakeReg)
      }
    },
    Notification: { permission: 'granted' },
    document: {
      readyState: 'complete',
      visibilityState: 'visible',
      documentElement: { classList: { add: () => {}, toggle: () => false, contains: () => false } },
      body: { style: {}, appendChild: () => {}, querySelectorAll: () => [] },
      getElementById: () => null,
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener: (ev, fn) => { docListeners[ev] = fn; }
    },
    window: null,
    getLang: () => 'en'
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  sandbox.location = { origin: 'https://tahfidh.example.com', hostname: 'tahfidh.example.com', pathname: '/class-settings.html', search: '' };
  sandbox.addEventListener = (ev, fn) => { winListeners[ev] = fn; };

  vm.runInNewContext(dbSrc, sandbox);
  vm.runInNewContext(uiSrc, sandbox);

  assert.ok(sandbox.window.TahfidhNotify);
  assert.equal(typeof winListeners.pageshow, 'function', 'Must re-check overdue reminders on pageshow resume');
  assert.equal(typeof docListeners.visibilitychange, 'function', 'Must re-check overdue reminders on visibilitychange');
  assert.equal(typeof winListeners.focus, 'function', 'Must re-check overdue reminders on window focus');

  const cls = {
    id: 'c-due',
    name: 'Maghrib Class',
    remindersEnabled: true,
    reminderTime: '18:00',
    timezone: 'Asia/Riyadh',
    weekendDays: ['fri'],
    holidays: []
  };

  // Due 20 minutes after scheduled time (catch-up when tab wakes up)
  const dueRes = sandbox.window.TahfidhNotify.evaluateClassReminderDue(
    cls,
    new Date('2026-12-09T15:20:00Z'), // 18:20 Asia/Riyadh
    {}
  );
  assert.equal(dueRes.due, true);
  assert.equal(dueRes.diff, 20);

  // Already sent for that date & time -> skipped
  const sentRes = sandbox.window.TahfidhNotify.evaluateClassReminderDue(
    cls,
    new Date('2026-12-09T15:20:00Z'),
    { 'c-due': { date: '2026-12-09', time: '18:00' } }
  );
  assert.equal(sentRes.due, false);
  assert.equal(sentRes.reason, 'already_sent');

  // Test notification returns timing telemetry (triggeredAt, displayedAt, delayMs, delaySec)
  const testRes = await sandbox.window.TahfidhNotify.sendTestNotification(cls);
  assert.equal(testRes.ok, true);
  assert.equal(testRes.method, 'sw-registration');
  assert.equal(typeof testRes.triggeredAt, 'number');
  assert.equal(typeof testRes.displayedAt, 'number');
  assert.ok(testRes.displayedAt >= testRes.triggeredAt);
  assert.equal(typeof testRes.delaySec, 'number');
  assert.equal(shownLocal.length, 1);
});
