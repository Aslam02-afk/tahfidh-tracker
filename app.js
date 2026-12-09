// Tahfidh Tracker – Server (Static PWA + Backend API)
// Deploy to Render: https://render.com
// Start: node app.js | requires Node 18+

try { require('dotenv').config(); } catch (_) {}
const express = require('express');
const path    = require('path');

const app = express();
app.use(express.json());

// ── CORS — allow requests from any origin (dev / Railway / PWA) ──────────────
const ALLOWED_ORIGINS = [
  process.env.FRONTEND_URL || '*',
];

app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (!origin || ALLOWED_ORIGINS.includes('*') || ALLOWED_ORIGINS.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin || '*');
  }
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(200).end();
  next();
});

// ── Health check ───────────────────────────────────────────────────────────
app.get('/api/health', (req, res) => {
  res.json({ ok: true, service: 'Tahfidh Tracker API', version: '1.3.0' });
});

// ── Rate limiter (in-memory per-IP window for public Telegram endpoints) ───
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX_REQS  = 15;
const rateBuckets    = new Map();

function checkRateLimit(req, res, next) {
  const now = Date.now();
  const forwarded = req.headers['x-forwarded-for'];
  const ip = (typeof forwarded === 'string' && forwarded.split(',')[0].trim()) || req.ip || req.socket?.remoteAddress || 'unknown';
  if (rateBuckets.size > 1000) {
    for (const [k, entry] of rateBuckets) {
      if (now >= entry.resetAt) rateBuckets.delete(k);
    }
  }
  let entry = rateBuckets.get(ip);
  if (!entry || now >= entry.resetAt) {
    entry = { count: 0, resetAt: now + RATE_WINDOW_MS };
    rateBuckets.set(ip, entry);
  }
  entry.count += 1;
  if (entry.count > RATE_MAX_REQS) {
    return res.status(429).json({ ok: false, error: 'Too many requests, please try again later' });
  }
  next();
}

function cleanStr(val, maxLen) {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

async function sendTelegramMessage(botToken, chatId, text) {
  const tgRes = await fetch(
    `https://api.telegram.org/bot${botToken}/sendMessage`,
    {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ chat_id: chatId, text: text.slice(0, 4000) }),
      signal:  AbortSignal.timeout(8000),
    }
  );
  const data = await tgRes.json().catch(() => ({}));
  if (!tgRes.ok || !data.ok) {
    throw new Error(data.description || `Telegram HTTP ${tgRes.status}`);
  }
}

// ── /api/send-rating ───────────────────────────────────────────────────────
app.post('/api/send-rating', checkRateLimit, async (req, res) => {
  const { rating, comment, timestamp } = req.body || {};

  const num = Number(rating);
  if (!Number.isInteger(num) || num < 1 || num > 5) {
    return res.status(400).json({ ok: false, error: 'rating must be an integer 1–5' });
  }

  if (comment !== undefined && comment !== null && typeof comment !== 'string') {
    return res.status(400).json({ ok: false, error: 'comment must be a string' });
  }
  if (timestamp !== undefined && timestamp !== null && typeof timestamp !== 'string') {
    return res.status(400).json({ ok: false, error: 'timestamp must be a string' });
  }

  const BOT_TOKEN = process.env.BOT_TOKEN;
  const USER_ID   = process.env.USER_ID;

  if (!BOT_TOKEN || !USER_ID) {
    return res.status(500).json({ ok: false, error: 'Server not configured' });
  }

  const stars    = '⭐'.repeat(num);
  const feedback = cleanStr(comment, 1500) || 'No comment';
  const time     = cleanStr(timestamp, 100) || new Date().toISOString();

  const text = [
    '━━━━━━━━━━━━━━━━━━',
    '⭐ Tahfidh Tracker – New Rating',
    '━━━━━━━━━━━━━━━━━━',
    '',
    `📊 Rating: ${num} / 5  ${stars}`,
    `💬 Feedback:\n${feedback}`,
    '',
    `🕒 Time: ${time}`,
    '',
    '━━━━━━━━━━━━━━━━━━'
  ].join('\n');

  try {
    await sendTelegramMessage(BOT_TOKEN, USER_ID, text);
    res.json({ ok: true });
  } catch (err) {
    console.error('[send-rating]', err.message);
    res.status(502).json({ ok: false, error: 'Failed to deliver rating' });
  }
});

// ── /api/send-contact ──────────────────────────────────────────────────────
app.post('/api/send-contact', checkRateLimit, async (req, res) => {
  const { name, email, subject, message, timestamp } = req.body || {};

  if (typeof message !== 'string' || !message.trim()) {
    return res.status(400).json({ ok: false, error: 'Message is required' });
  }
  if (typeof email !== 'string') {
    return res.status(400).json({ ok: false, error: 'Valid email is required' });
  }
  if ((name !== undefined && name !== null && typeof name !== 'string') ||
      (subject !== undefined && subject !== null && typeof subject !== 'string') ||
      (timestamp !== undefined && timestamp !== null && typeof timestamp !== 'string')) {
    return res.status(400).json({ ok: false, error: 'Invalid input type' });
  }

  const trimmedEmail = cleanStr(email, 254);
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!trimmedEmail || !emailRegex.test(trimmedEmail)) {
    return res.status(400).json({ ok: false, error: 'Valid email is required' });
  }

  const cleanMessage = cleanStr(message, 2000);
  if (!cleanMessage) {
    return res.status(400).json({ ok: false, error: 'Message is required' });
  }

  const BOT_TOKEN = process.env.BOT_TOKEN;
  const USER_ID   = process.env.USER_ID;

  if (!BOT_TOKEN || !USER_ID) {
    return res.status(500).json({ ok: false, error: 'Server not configured' });
  }

  const senderName = cleanStr(name, 120) || 'غير مذكور / Anonymous';
  const topic      = cleanStr(subject, 120) || 'عام / General';
  const time       = cleanStr(timestamp, 100) || new Date().toLocaleString('ar-SA', { timeZone: 'Asia/Riyadh' });

  const text = [
    '━━━━━━━━━━━━━━━━━━',
    '📩 رسالة تواصل جديدة – Tahfidh Tracker',
    '━━━━━━━━━━━━━━━━━━',
    '',
    `👤 الاسم: ${senderName}`,
    `📧 البريد: ${trimmedEmail}`,
    `📌 الموضوع: ${topic}`,
    '',
    '💬 الرسالة:',
    cleanMessage,
    '',
    `🕒 التاريخ: ${time}`,
    '',
    '━━━━━━━━━━━━━━━━━━'
  ].join('\n');

  try {
    await sendTelegramMessage(BOT_TOKEN, USER_ID, text);
    res.json({ ok: true });
  } catch (err) {
    console.error('[send-contact]', err.message);
    res.status(502).json({ ok: false, error: 'Failed to deliver message' });
  }
});

// ── Web Push API routes (delegated to shared handlers) ─────────────────────
const pushConfigHandler    = require('./api/push-config');
const pushSubscribeHandler = require('./api/push-subscribe');
const pushCronHandler      = require('./api/push-cron');

app.get('/api/push-config', pushConfigHandler);
app.post('/api/push-subscribe', checkRateLimit, pushSubscribeHandler);
app.delete('/api/push-subscribe', checkRateLimit, pushSubscribeHandler);
app.all('/api/push-cron', pushCronHandler);

// ── Serve static PWA assets (explicit allowlist only — never serve root/server files) ──
const PUBLIC_ASSET_DIRS = [
  'css',
  'js',
  'icons',
  'assets_icons',
  'themes',
  'screenshots',
  'kfgqpc_hafs_smart_data',
  'kfgqpc_hafs_smart_font',
];

for (const dir of PUBLIC_ASSET_DIRS) {
  app.use(`/${dir}`, express.static(path.join(__dirname, dir), { dotfiles: 'deny' }));
}

app.get('/manifest.json', (req, res) => {
  res.sendFile('manifest.json', { root: __dirname });
});

app.get('/sw.js', (req, res) => {
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  res.sendFile('sw.js', { root: __dirname });
});

const ALLOWED_HTML_PAGES = new Set([
  'index.html',
  'class.html',
  'class-settings.html',
  'add-class.html',
  'add-student.html',
  'student-detail.html',
  'record.html',
  'quran.html',
  'fees.html',
  'settings.html',
  'contact.html',
]);

app.get('/', (req, res) => {
  res.sendFile('index.html', { root: __dirname });
});

app.get('/:page.html', (req, res, next) => {
  const filename = `${req.params.page}.html`;
  if (!ALLOWED_HTML_PAGES.has(filename)) {
    return next();
  }
  res.sendFile(filename, { root: __dirname }, err => {
    if (err) next();
  });
});

// Return 404 JSON for unknown API routes instead of index.html
app.use('/api', (req, res) => {
  res.status(404).json({ ok: false, error: 'Not found' });
});

// Fallback: serve index.html for any unknown page route
app.get('*', (req, res) => {
  res.sendFile('index.html', { root: __dirname });
});

// ── Start ──────────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`✅ Tahfidh Tracker running on port ${PORT}`);

  // Run periodic Web Push reminder sweeps automatically on persistent Node servers
  // (Render / Railway / local dev) when VAPID keys are configured.
  if (!process.env.VERCEL && typeof pushCronHandler.runPushCronSweep === 'function') {
    let sweepInFlight = false;
    const triggerSweep = () => {
      if (sweepInFlight) return;
      sweepInFlight = true;
      pushCronHandler
        .runPushCronSweep({ windowMinutes: 15, silentWhenUnconfigured: true })
        .catch(err => console.error('[push-cron] periodic sweep error:', err && err.message ? err.message : err))
        .finally(() => { sweepInFlight = false; });
    };
    const timer = setInterval(triggerSweep, 60 * 1000);
    if (typeof timer.unref === 'function') timer.unref();
    setTimeout(triggerSweep, 5000).unref?.();
  }
});
