const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');

function createMockRes() {
  const headers = {};
  let statusCode = 200;
  let body = null;
  return {
    headers,
    get statusCode() { return statusCode; },
    get body() { return body; },
    setHeader(k, v) { headers[k.toLowerCase()] = v; },
    status(code) { statusCode = code; return this; },
    json(data) { body = data; return this; }
  };
}

test('vercel.json is valid JSON and excludes unused Quran data/font bloat', () => {
  const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'));
  const inc = cfg.functions['app.js'].includeFiles;
  assert.ok(inc.includes('kfgqpc_hafs_smart_data/hafs_smart_v8.json'));
  assert.ok(inc.includes('kfgqpc_hafs_smart_font/HafsSmart_08.ttf'));
  assert.ok(!inc.includes('kfgqpc_hafs_smart_data/**'));
  assert.ok(!inc.includes('kfgqpc_hafs_smart_font/**'));
});

test('payload validation rejects unknown fields (400) and oversized bodies (413)', async () => {
  const sendContact = require('../api/send-contact');
  const sendRating = require('../api/send-rating');
  const pushSubscribe = require('../api/push-subscribe');

  // Unexpected field -> 400
  const rUnknown = createMockRes();
  await sendContact({
    method: 'POST',
    headers: { 'x-vercel-forwarded-for': '198.51.100.1' },
    body: { email: 'teacher@example.com', message: 'Hello', extraInjected: true }
  }, rUnknown);
  assert.equal(rUnknown.statusCode, 400);
  assert.match(rUnknown.body.error, /Unexpected field/i);

  // Oversized payload via content-length -> 413
  const rOversizedHeader = createMockRes();
  await sendRating({
    method: 'POST',
    headers: { 'x-vercel-forwarded-for': '198.51.100.2', 'content-length': '999999' },
    body: { rating: 5 }
  }, rOversizedHeader);
  assert.equal(rOversizedHeader.statusCode, 413);

  // Oversized body serialization -> 413
  const rOversizedBody = createMockRes();
  await sendRating({
    method: 'POST',
    headers: { 'x-vercel-forwarded-for': '198.51.100.3' },
    body: { rating: 5, comment: 'x'.repeat(5000) }
  }, rOversizedBody);
  assert.equal(rOversizedBody.statusCode, 413);

  // Boolean rating rejected -> 400
  const rBadInt = createMockRes();
  await sendRating({
    method: 'POST',
    headers: { 'x-vercel-forwarded-for': '198.51.100.4' },
    body: { rating: true }
  }, rBadInt);
  assert.equal(rBadInt.statusCode, 400);

  // Push subscribe rejects unknown keys & bad endpoint -> 400
  const rBadSub = createMockRes();
  await pushSubscribe({
    method: 'POST',
    headers: { 'x-vercel-forwarded-for': '198.51.100.5' },
    body: {
      subscription: { endpoint: 'https://127.0.0.1/push', keys: { p256dh: 'abcdefgh1234', auth: 'abcdefgh1234' } },
      classId: 'c1'
    }
  }, rBadSub);
  assert.equal(rBadSub.statusCode, 400);
});

test('push-cron dispatches in bounded concurrent batches, persists lastSentDate per batch, and HDELs 404/410', async () => {
  // Intercept Upstash REST calls with an in-memory Redis Hash mock
  const redisHash = new Map();
  const redisOps = [];
  const origFetch = global.fetch;

  global.fetch = async (url, init) => {
    if (String(url).startsWith('https://mock-upstash-batch.test')) {
      const cmd = JSON.parse(init.body);
      const op = String(cmd[0]).toUpperCase();
      redisOps.push(cmd);
      if (op === 'HSET') {
        for (let i = 2; i + 1 < cmd.length; i += 2) {
          redisHash.set(cmd[i], cmd[i + 1]);
        }
        return { ok: true, status: 200, json: async () => ({ result: 1 }) };
      }
      if (op === 'HGET') {
        const val = redisHash.has(cmd[2]) ? redisHash.get(cmd[2]) : null;
        return { ok: true, status: 200, json: async () => ({ result: val }) };
      }
      if (op === 'HGETALL') {
        const flat = [];
        for (const [k, v] of redisHash.entries()) flat.push(k, v);
        return { ok: true, status: 200, json: async () => ({ result: flat }) };
      }
      if (op === 'HDEL') {
        let count = 0;
        for (let i = 2; i < cmd.length; i++) if (redisHash.delete(cmd[i])) count++;
        return { ok: true, status: 200, json: async () => ({ result: count }) };
      }
    }
    return origFetch(url, init);
  };

  const prevUrl = process.env.KV_REST_API_URL;
  const prevTok = process.env.KV_REST_API_TOKEN;
  const prevPub = process.env.VAPID_PUBLIC_KEY;
  const prevPriv = process.env.VAPID_PRIVATE_KEY;

  try {
    process.env.KV_REST_API_URL = 'https://mock-upstash-batch.test';
    process.env.KV_REST_API_TOKEN = 'mock-token';
    process.env.VAPID_PUBLIC_KEY = 'mock-pub';
    process.env.VAPID_PRIVATE_KEY = 'mock-priv';

    const store = require('../api/_push-store');
    const pushCron = require('../api/push-cron');

    // Seed 35 due subscriptions: 30 succeed, 3 expire (410), 2 fail transiently (500)
    const nowWed = new Date('2026-12-09T13:05:00Z'); // 16:05 Asia/Riyadh
    for (let i = 0; i < 35; i++) {
      const endpoint = `https://fcm.googleapis.com/fcm/send/sub-${i}`;
      await store.upsertSubscription({
        endpoint,
        subscription: { endpoint, keys: { p256dh: 'p256dhkey123456', auth: 'authkey123456' } },
        deviceToken: `devicetoken_${String(i).padStart(10, '0')}`,
        classId: `cls-${i}`,
        className: `Class ${i}`,
        reminderTime: '16:00',
        timezone: 'Asia/Riyadh',
        weekendDays: ['fri'],
        holidays: [],
        lang: 'en'
      });
    }
    redisOps.length = 0;

    let inFlight = 0;
    let peakConcurrency = 0;
    const mockWebPush = {
      setVapidDetails() {},
      async sendNotification(sub) {
        inFlight++;
        if (inFlight > peakConcurrency) peakConcurrency = inFlight;
        await new Promise(r => setTimeout(r, 15));
        inFlight--;

        const idx = Number(sub.endpoint.split('sub-')[1]);
        if (idx === 5 || idx === 17 || idx === 33) {
          const err = new Error('Gone');
          err.statusCode = 410;
          throw err;
        }
        if (idx === 10 || idx === 25) {
          const err = new Error('Upstream 500');
          err.statusCode = 500;
          throw err;
        }
      }
    };

    const res = await pushCron.runPushCronSweep({
      nowDate: nowWed,
      windowMinutes: 15,
      batchConcurrency: 16,
      webpush: mockWebPush,
      suppressAlerts: true
    });

    assert.equal(res.ok, true);
    assert.equal(res.stats.checked, 35);
    assert.equal(res.stats.due, 35);
    assert.equal(res.stats.batches, 3); // 16 + 16 + 3
    assert.equal(res.stats.sent, 30);
    assert.equal(res.stats.expiredRemoved, 3);
    assert.equal(res.stats.errors, 2);
    assert.ok(peakConcurrency > 1 && peakConcurrency <= 16, `Peak concurrency ${peakConcurrency} must be bounded to <=16`);

    // Verify expired subscriptions were HDEL'd and remaining 32 stay in hash
    assert.equal(redisHash.size, 32);

    // Verify HSET batching happened once per batch (3 HSET commands, not 30)
    const hsetOps = redisOps.filter(c => c[0] === 'HSET');
    assert.equal(hsetOps.length, 3);

    // Verify succeeded items have lastSentDate = 2026-12-09 and failed items still have lastSentDate = null
    const afterList = await store.loadSubscriptions();
    const sent0 = afterList.find(x => x.classId === 'cls-0');
    const failed10 = afterList.find(x => x.classId === 'cls-10');
    assert.equal(sent0.lastSentDate, '2026-12-09');
    assert.equal(failed10.lastSentDate, null);
  } finally {
    global.fetch = origFetch;
    if (prevUrl === undefined) delete process.env.KV_REST_API_URL; else process.env.KV_REST_API_URL = prevUrl;
    if (prevTok === undefined) delete process.env.KV_REST_API_TOKEN; else process.env.KV_REST_API_TOKEN = prevTok;
    if (prevPub === undefined) delete process.env.VAPID_PUBLIC_KEY; else process.env.VAPID_PUBLIC_KEY = prevPub;
    if (prevPriv === undefined) delete process.env.VAPID_PRIVATE_KEY; else process.env.VAPID_PRIVATE_KEY = prevPriv;
  }
});

test('health endpoint returns readiness flags and supports ?deep=1 Redis ping (200 & 503)', async () => {
  const health = require('../api/health');
  const origFetch = global.fetch;
  const prevUrl = process.env.KV_REST_API_URL;
  const prevTok = process.env.KV_REST_API_TOKEN;
  let pingShouldFail = false;

  global.fetch = async (url, init) => {
    if (String(url).startsWith('https://mock-upstash-health.test')) {
      if (pingShouldFail) {
        return { ok: false, status: 500, json: async () => ({ error: 'Redis down' }) };
      }
      const cmd = JSON.parse(init.body);
      if (cmd[0] === 'PING') {
        return { ok: true, status: 200, json: async () => ({ result: 'PONG' }) };
      }
    }
    return origFetch(url, init);
  };

  try {
    process.env.KV_REST_API_URL = 'https://mock-upstash-health.test';
    process.env.KV_REST_API_TOKEN = 'mock-token';

    const rBasic = createMockRes();
    await health({ method: 'GET', query: {} }, rBasic);
    assert.equal(rBasic.statusCode, 200);
    assert.equal(rBasic.body.ok, true);
    assert.equal(rBasic.body.checks.kvConfigured, true);

    const rDeepOk = createMockRes();
    await health({ method: 'GET', query: { deep: '1' } }, rDeepOk);
    assert.equal(rDeepOk.statusCode, 200);
    assert.equal(rDeepOk.body.checks.redis, 'ok');

    pingShouldFail = true;
    const rDeepFail = createMockRes();
    await health({ method: 'GET', query: { deep: '1' } }, rDeepFail);
    assert.equal(rDeepFail.statusCode, 503);
    assert.equal(rDeepFail.body.ok, false);
    assert.equal(rDeepFail.body.checks.redis, 'error');
  } finally {
    global.fetch = origFetch;
    if (prevUrl === undefined) delete process.env.KV_REST_API_URL; else process.env.KV_REST_API_URL = prevUrl;
    if (prevTok === undefined) delete process.env.KV_REST_API_TOKEN; else process.env.KV_REST_API_TOKEN = prevTok;
  }
});

test('structured logger emits JSON and notifyServerAlert forwards to Telegram when configured', async () => {
  const logger = require('../api/_logger');
  const origFetch = global.fetch;
  const prevBot = process.env.BOT_TOKEN;
  const prevUser = process.env.USER_ID;
  const sentCalls = [];

  global.fetch = async (url, init) => {
    if (String(url).startsWith('https://api.telegram.org/bot')) {
      sentCalls.push({ url, body: JSON.parse(init.body) });
      return { ok: true, status: 200, json: async () => ({ ok: true }) };
    }
    return origFetch(url, init);
  };

  try {
    const entry = logger.logEvent('info', '/api/test', 'structured test', { status: 200 });
    assert.equal(entry.route, '/api/test');
    assert.equal(entry.status, 200);
    assert.ok(entry.ts);

    process.env.BOT_TOKEN = '123:testbot';
    process.env.USER_ID = '99999';
    const alerted = await logger.notifyServerAlert('Test Cron Alert', { errors: 2 });
    assert.equal(alerted, true);
    assert.equal(sentCalls.length, 1);
    assert.equal(sentCalls[0].body.chat_id, '99999');
    assert.match(sentCalls[0].body.text, /Test Cron Alert/);
  } finally {
    global.fetch = origFetch;
    if (prevBot === undefined) delete process.env.BOT_TOKEN; else process.env.BOT_TOKEN = prevBot;
    if (prevUser === undefined) delete process.env.USER_ID; else process.env.USER_ID = prevUser;
  }
});
