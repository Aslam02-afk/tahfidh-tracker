// Service Worker – Tahfidh Tracker v144
const CACHE = 'tahfidh-v144';
const AUDIO_CACHE_NAME = 'tahfidh-quran-audio-v1';

// ── ESSENTIAL files only — must exist on server ───────────────────────────
const PRECACHE = [
  'index.html',
  'class.html',
  'class-settings.html',
  'holidays.html',
  'teacher-absence.html',
  'record.html',
  'live-exam.html',
  'add-class.html',
  'add-student.html',
  'student-detail.html',
  'fees.html',
  'settings.html',
  'quran.html',
  'contact.html',
  'privacy.html',
  'css/style.css',
  'css/doc-print.css',
  'css/quran.css',
  'assets/fonts/Amiri-Regular.woff2',
  'assets/fonts/Amiri-Bold.woff2',
  'assets/fonts/Amiri-Latin-Regular.woff2',
  'assets/fonts/Amiri-Latin-Bold.woff2',
  'js/icons.js',
  'js/photo-store.js',
  'js/db.js',
  'js/gender-terms.js',
  'js/i18n.js',
  'js/ui.js',
  'js/canvas-export.js',
  'js/app-lock.js',
  'js/nav.js',
  'js/home.js',
  'js/class.js',
  'js/holiday-notice.js',
  'js/holidays.js',
  'js/teacher-absence.js',
  'js/teacher-absence-page.js',
  'js/class-settings.js',
  'js/add-class.js',
  'js/add-student.js',
  'js/student-detail.js',
  'js/fees.js',
  'js/settings.js',
  'js/quran.js',
  'js/records.js',
  'js/exam.js',
  'js/live-exam.js',
  'js/vendor/offline-pdf.js',
  'js/report-export.js',
  'js/reports.js',
  'js/export.js',
  'assets_icons/appicon-192.png',
  'assets_icons/appicon-64.png',
];

// ── OPTIONAL files — cached if they exist, ignored if not ─────────────────
const OPTIONAL = [
  'manifest.json',
  'assets_icons/appicon.svg',
  'assets_icons/appicon-maskable-192.png',
  'assets_icons/appicon-512.png',
  'assets_icons/appicon-maskable-512.png',
  'icons/home icon.svg',
  'icons/students icon.svg',
  'icons/Quran icon.svg',
  'icons/setting icon.svg',
  'icons/edit icon.svg',
  'icons/male teacher icon.svg',
  'icons/female teacher icon.svg',
  'icons/day time icon.svg',
  'icons/night time icon.svg',
  'icons/add icon.svg',
  'icons/delete icon.svg',
  'icons/file icon.svg',
  'icons/share icon.svg',
  'icons/fee icon.svg',
  'icons/surah-frame.svg',
  'icons/surah-label.svg',
  // Individual surah frames surah-001.svg to surah-114.svg cached on first access
  'icons/star icon.svg',
  'icons/comments icon.svg',
  'icons/printer icon.svg',
  'icons/image icon.svg',
  'icons/whatsapp icon.svg',
  'icons/back icon.svg',
  'icons/globe icon.svg',
  'icons/search icon.svg',
  'icons/close icon.svg',
  'icons/chevron-right icon.svg',
  'icons/chevron-left icon.svg',
  'icons/check-circle icon.svg',
  'icons/x-circle icon.svg',
  'icons/clock icon.svg',
  'icons/shield-check icon.svg',
  'icons/excel icon.svg',
  'icons/calendar icon.svg',
  'icons/crescent icon.svg',
  'icons/star-gold icon.svg',
  'icons/star-outline icon.svg',
  'icons/bookmark icon.svg',
  'icons/menu icon.svg',
  'icons/bank icon.svg',
  'icons/wallet icon.svg',
  'icons/cash icon.svg',
  'icons/receipt icon.svg',
  'icons/bell icon.svg',
  'icons/download icon.svg',
  'icons/upload icon.svg',
  'icons/send icon.svg',
  'icons/user icon.svg',
  'icons/history icon.svg',
  'icons/chart icon.svg',
  'icons/salah-fajr.svg',
  'icons/salah-dhuhr.svg',
  'icons/salah-asr.svg',
  'icons/salah-maghrib.svg',
  'icons/salah-isha.svg',
  'icons/save icon.svg',
  'icons/certificate icon.svg',
  'themes/Pink_theme.png',
  'themes/green_theme.png',
  'themes/puple_theme.png',
  'kfgqpc_hafs_smart_data/hafs_smart_v8.json',
  'kfgqpc_hafs_smart_font/HafsSmart_08.ttf',
];

// ── Never cache these (including Android TWA Digital Asset Links) ─────────
const NETWORK_ONLY = [
  '/.well-known/',
  '/api/',
  'api.telegram.org',
  'wa.me',
  'cloudflareinsights.com',
];

// ── INSTALL ────────────────────────────────────────────────────────────────
self.addEventListener('install', e => {
  console.log('[SW] Installing', CACHE);
  e.waitUntil(
    caches.open(CACHE).then(async cache => {
      // Essential files must all succeed so a broken install never replaces a working cache
      for (const url of PRECACHE) {
        await cache.add(new Request(url, { cache: 'reload' }));
      }
      // Cache optional files — skip silently if missing
      for (const url of OPTIONAL) {
        try {
          await cache.add(new Request(url, { cache: 'reload' }));
        } catch (err) {
          console.warn('[SW] Optional file not cached:', url);
        }
      }
      console.log('[SW] Install complete');
    }).then(() => self.skipWaiting())
  );
});

// ── ACTIVATE ───────────────────────────────────────────────────────────────
self.addEventListener('activate', e => {
  console.log('[SW] Activating', CACHE);
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(k => k !== CACHE && k !== AUDIO_CACHE_NAME).map(k => {
          console.log('[SW] Deleting old cache:', k);
          return caches.delete(k);
        })
      ))
      .then(() => self.clients.claim())
  );
});

// ── FETCH ──────────────────────────────────────────────────────────────────
// App shell (HTML / JS / CSS / manifest) → NETWORK-FIRST so updates show up
// immediately; falls back to cache when offline.
// Heavy static assets (icons, fonts, Quran data, themes) → CACHE-FIRST.
function isAppShell(url, req) {
  if (req.mode === 'navigate') return true;
  return /\.(html|js|css|json)$/i.test(url.pathname) &&
         !url.pathname.includes('kfgqpc_hafs_smart_data');
}

function offlineFallback(req) {
  if (req.mode === 'navigate') {
    return caches.match('index.html', { ignoreSearch: true }).then(
      cached => cached || new Response('Offline', { status: 503, statusText: 'Service Unavailable' })
    );
  }
  return new Response('Offline', { status: 503, statusText: 'Service Unavailable' });
}

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;

  const url = new URL(e.request.url);

  // Skip network-only requests
  const isNetworkOnly = NETWORK_ONLY.some(p =>
    url.pathname.startsWith(p) || url.hostname.includes(p)
  );
  if (isNetworkOnly) return;

  // Serve downloaded Quran recitation audio & timestamps cache-first from dedicated AUDIO_CACHE_NAME
  const isQuranAudioHost = (
    url.hostname === 'everyayah.com' || url.hostname.endsWith('.everyayah.com') ||
    url.hostname === 'download.quranicaudio.com' ||
    (url.hostname === 'api.quran.com' && url.pathname.includes('/chapter_recitations/'))
  );
  if (isQuranAudioHost) {
    e.respondWith(
      caches.open(AUDIO_CACHE_NAME).then(cache =>
        cache.match(e.request, { ignoreSearch: false }).then(cached =>
          cached || cache.match(e.request, { ignoreSearch: true }).then(c2 => c2 || fetch(e.request))
        )
      )
    );
    return;
  }

  // Skip other cross-origin requests
  if (url.origin !== self.location.origin) return;

  if (isAppShell(url, e.request)) {
    // Network-first
    e.respondWith(
      fetch(e.request, { cache: 'no-cache' }).then(res => {
        if (res && res.status === 200) {
          const clone = res.clone();
          caches.open(CACHE).then(cache => cache.put(e.request, clone));
        }
        return res;
      }).catch(() =>
        caches.match(e.request, { ignoreSearch: true }).then(cached => cached || offlineFallback(e.request))
      )
    );
    return;
  }

  // Cache-first for static assets
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then(cached => {
      if (cached) return cached;
      return fetch(e.request).then(res => {
        if (res && res.status === 200) {
          const clone = res.clone();
          caches.open(CACHE).then(cache => cache.put(e.request, clone));
        }
        return res;
      }).catch(() => offlineFallback(e.request));
    })
  );
});

// ── WEB PUSH & LOCAL SW NOTIFICATIONS (Merged into existing PWA Service Worker) ──
function buildNotificationOptions(payload) {
  const iconUrl  = new URL((payload && payload.icon)  || 'assets_icons/appicon-192.png', self.location.origin).href;
  const badgeUrl = new URL((payload && payload.badge) || 'assets_icons/appicon-64.png',  self.location.origin).href;
  const targetUrl = (payload && payload.data && payload.data.url) || (payload && payload.url) || 'index.html';
  const sentAt = (payload && typeof payload.sentAt === 'number') ? payload.sentAt : Date.now();

  const opts = {
    body:      (payload && payload.body) || 'حان وقت الحلقة',
    icon:      iconUrl,
    badge:     badgeUrl,
    tag:       (payload && payload.tag)  || 'tahfidh-class-reminder',
    renotify:  payload && typeof payload.renotify === 'boolean' ? payload.renotify : true,
    silent:    Boolean(payload && payload.silent),
    timestamp: sentAt,
    data:      Object.assign({}, (payload && payload.data) || {}, { url: targetUrl, sentAt: sentAt })
  };

  if (payload && payload.requireInteraction) {
    opts.requireInteraction = true;
  }
  return opts;
}

self.addEventListener('push', e => {
  let payload = {
    title: 'Tahfidh Tracker',
    body:  'حان وقت الحلقة',
    url:   'index.html',
    tag:   'tahfidh-class-reminder',
    renotify: true
  };
  if (e.data) {
    try {
      const parsed = e.data.json();
      payload = Object.assign(payload, parsed);
    } catch {
      payload.body = e.data.text() || payload.body;
    }
  }

  // Call showNotification immediately inside waitUntil without extra network/cache awaits
  e.waitUntil(
    self.registration.showNotification(payload.title, buildNotificationOptions(payload))
      .catch(err => {
        console.error('[SW][Notify] push showNotification failed:', err && err.message ? err.message : err);
      })
  );
});

self.addEventListener('message', e => {
  const msg = e.data;
  if (!msg || typeof msg !== 'object') return;

  if (msg.type === 'SHOW_NOTIFICATION') {
    const title = msg.title || 'Tahfidh Tracker';
    const opts  = buildNotificationOptions(Object.assign({}, msg.options || {}, {
      url: (msg.options && msg.options.data && msg.options.data.url) || msg.url || 'index.html'
    }));
    const replyPort = e.ports && e.ports[0];

    e.waitUntil(
      self.registration.showNotification(title, opts)
        .then(() => {
          if (replyPort) replyPort.postMessage({ ok: true, method: 'sw-message', displayedAt: Date.now() });
        })
        .catch(err => {
          const errMsg = err && err.message ? err.message : String(err);
          console.error('[SW][Notify] message showNotification failed:', errMsg);
          if (replyPort) replyPort.postMessage({ ok: false, method: 'sw-message', error: errMsg });
        })
    );
  }
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const targetRel = (e.notification.data && e.notification.data.url) || 'index.html';
  const targetUrl = new URL(targetRel, self.location.origin).href;

  e.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(windowClients => {
      for (const client of windowClients) {
        if (client.url === targetUrl && 'focus' in client) {
          return client.focus();
        }
      }
      if (windowClients.length && 'navigate' in windowClients[0]) {
        return windowClients[0].navigate(targetUrl).then(c => c && c.focus ? c.focus() : undefined);
      }
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    }).catch(err => {
      console.error('[SW][Notify] notificationclick failed:', err && err.message ? err.message : err);
    })
  );
});