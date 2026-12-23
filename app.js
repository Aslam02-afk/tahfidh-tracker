// Tahfidh Tracker – Server (Static PWA + Backend API)
// Deploy to Render / Railway / Vercel: https://render.com
// Start: node app.js | requires Node 18+

try { require('dotenv').config(); } catch (_) {}
const express = require('express');
const path    = require('path');

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '100kb' }));

// ── Security Headers (aligned with vercel.json) ────────────────────────────
const CSP_HEADER = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://static.cloudflareinsights.com https://cdn.jsdelivr.net https://cdnjs.cloudflare.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob:",
  "media-src 'self' blob: https://everyayah.com https://download.quranicaudio.com https://verses.quran.com https://audio.qurancdn.com",
  "connect-src 'self' https://everyayah.com https://api.quran.com https://download.quranicaudio.com https://verses.quran.com https://audio.qurancdn.com https://cloudflareinsights.com https://static.cloudflareinsights.com",
  "worker-src 'self'",
  "manifest-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "object-src 'none'"
].join('; ');

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
  res.setHeader('Strict-Transport-Security', 'max-age=63072000; includeSubDomains; preload');
  res.setHeader('Content-Security-Policy', CSP_HEADER);
  next();
});

// ── CORS — allow configured frontend origin (or dev *) ──────────────────────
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

// Never cache API responses
app.use('/api', (req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});

// ── Shared API routes (delegated to api/*.js so Express & Vercel stay identical) ──
const healthHandler        = require('./api/health');
const sendRatingHandler    = require('./api/send-rating');
const sendContactHandler   = require('./api/send-contact');
const pushConfigHandler    = require('./api/push-config');
const pushSubscribeHandler = require('./api/push-subscribe');
const pushCronHandler      = require('./api/push-cron');

app.get('/api/health', healthHandler);
app.post('/api/send-rating', sendRatingHandler);
app.post('/api/send-contact', sendContactHandler);
app.get('/api/push-config', pushConfigHandler);
app.post('/api/push-subscribe', pushSubscribeHandler);
app.delete('/api/push-subscribe', pushSubscribeHandler);
app.all('/api/push-cron', pushCronHandler);

// ── Serve static PWA assets (explicit allowlist only — never serve root/server files) ──
const LONG_CACHE_DIRS = new Set([
  'icons',
  'assets',
  'assets_icons',
  'themes',
]);

const PUBLIC_ASSET_DIRS = [
  'css',
  'js',
  'icons',
  'assets',
  'assets_icons',
  'themes',
  'screenshots',
];

for (const dir of PUBLIC_ASSET_DIRS) {
  const staticOpts = { dotfiles: 'deny' };
  if (LONG_CACHE_DIRS.has(dir)) {
    staticOpts.setHeaders = (res) => {
      res.setHeader('Cache-Control', 'public, max-age=2592000, stale-while-revalidate=86400');
    };
  }
  app.use(`/${dir}`, express.static(path.join(__dirname, dir), staticOpts));
}

// Serve only the two runtime Quran data & font files (never expose unused .pdf/.docx/.sql/.csv/.xml files)
app.get('/kfgqpc_hafs_smart_data/hafs_smart_v8.json', (req, res) => {
  res.setHeader('Cache-Control', 'public, max-age=2592000, stale-while-revalidate=86400');
  res.sendFile('kfgqpc_hafs_smart_data/hafs_smart_v8.json', { root: __dirname });
});

app.get('/kfgqpc_hafs_smart_font/HafsSmart_08.ttf', (req, res) => {
  res.setHeader('Cache-Control', 'public, max-age=2592000, stale-while-revalidate=86400');
  res.sendFile('kfgqpc_hafs_smart_font/HafsSmart_08.ttf', { root: __dirname });
});

app.get('/manifest.json', (req, res) => {
  res.sendFile('manifest.json', { root: __dirname });
});

app.get('/.well-known/assetlinks.json', (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=300');
  res.sendFile('.well-known/assetlinks.json', { root: __dirname });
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
  'holidays.html',
  'teacher-absence.html',
  'add-class.html',
  'add-student.html',
  'student-detail.html',
  'record.html',
  'live-exam.html',
  'quran.html',
  'fees.html',
  'settings.html',
  'contact.html',
  'privacy.html',
]);

app.get('/', (req, res) => {
  res.sendFile('index.html', { root: __dirname });
});

app.get('/holidays', (req, res) => {
  res.sendFile('holidays.html', { root: __dirname });
});

app.get('/teacher-absence', (req, res) => {
  res.sendFile('teacher-absence.html', { root: __dirname });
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
        .runPushCronSweep({
          windowMinutes: pushCronHandler.DEFAULT_WINDOW_MINUTES || 60,
          silentWhenUnconfigured: true
        })
        .catch(err => console.error('[push-cron] periodic sweep error:', err && err.message ? err.message : err))
        .finally(() => { sweepInFlight = false; });
    };
    const timer = setInterval(triggerSweep, 30 * 1000);
    if (typeof timer.unref === 'function') timer.unref();
    setTimeout(triggerSweep, 3000).unref?.();
  }
});
