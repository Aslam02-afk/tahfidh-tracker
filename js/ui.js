// js/ui.js

function qs(id) { return document.getElementById(id); }
function getQueryParam(name) { return new URLSearchParams(window.location.search).get(name); }
function uid() { return Math.random().toString(36).substring(2, 10); }

function escapeHtml(val) {
  return String(val == null ? '' : val)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safePhotoUrl(url) {
  if (typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    return trimmed;
  }
  if (typeof TahfidhPhotoStore !== 'undefined' && TahfidhPhotoStore && TahfidhPhotoStore.isIdbRef(trimmed)) {
    return TahfidhPhotoStore.getPhotoSync(trimmed) || '';
  }
  return '';
}

function compressImageFile(file, maxSize, quality) {
  const limit = maxSize || 256;
  const q = quality || 0.75;
  return new Promise((resolve, reject) => {
    if (!file || !file.type || !file.type.startsWith('image/')) {
      reject(new Error('invalid_image'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('read_failed'));
    reader.onload = function(e) {
      const img = new Image();
      img.onerror = () => reject(new Error('decode_failed'));
      img.onload = function() {
        let w = img.naturalWidth || img.width;
        let h = img.naturalHeight || img.height;
        if (!w || !h) { reject(new Error('invalid_dimensions')); return; }
        if (w > limit || h > limit) {
          if (w >= h) {
            h = Math.round((h * limit) / w);
            w = limit;
          } else {
            w = Math.round((w * limit) / h);
            h = limit;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        try {
          resolve(canvas.toDataURL('image/jpeg', q));
        } catch (err) {
          reject(err);
        }
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}

// ===== Dark Mode =====
function initDarkMode() {
  if (localStorage.getItem('darkMode') === '1') {
    document.documentElement.classList.add('dark');
  }
}

function toggleDarkMode() {
  const isDark = document.documentElement.classList.toggle('dark');
  localStorage.setItem('darkMode', isDark ? '1' : '0');
  updateDarkIcon();
}

function updateDarkIcon() {
  const btns = document.querySelectorAll('[data-dark-toggle], #darkToggle');
  if (!btns.length) return;
  const isDark = document.documentElement.classList.contains('dark');
  btns.forEach(btn => {
    const size = btn.dataset.iconSize || '20';
    btn.innerHTML = `<img src="icons/${isDark ? 'night time icon' : 'day time icon'}.svg" style="width:${size}px; height:${size}px; filter:brightness(0) invert(1);" alt="">`;
  });
}

initDarkMode();
updateDarkIcon();

// ===== Theme System =====
const THEME_FILES = {
  'green':  'themes/green_theme.png',
  'pink':   'themes/Pink_theme.png',
  'purple': 'themes/puple_theme.png'
};

function applyTheme(theme) {
  if (!theme || theme === 'none') {
    document.body.style.backgroundImage      = '';
    document.body.style.backgroundSize       = '';
    document.body.style.backgroundRepeat     = '';
    document.body.style.backgroundAttachment = '';
    document.body.style.backgroundPosition   = '';
  } else {
    const file = THEME_FILES[theme];
    if (!file) return;
    document.body.style.backgroundImage      = `url('${file}')`;
    document.body.style.backgroundSize       = 'cover';
    document.body.style.backgroundRepeat     = 'no-repeat';
    document.body.style.backgroundAttachment = 'fixed';
    document.body.style.backgroundPosition   = 'center center';
  }
}

function initTheme() {
  const saved = localStorage.getItem('appTheme') || 'none';
  applyTheme(saved);
  document.querySelectorAll('[data-theme]').forEach(btn => {
    btn.classList.toggle('theme-active', btn.dataset.theme === saved);
  });
}

function setTheme(theme) {
  localStorage.setItem('appTheme', theme);
  applyTheme(theme);
  document.querySelectorAll('[data-theme]').forEach(btn => {
    btn.classList.toggle('theme-active', btn.dataset.theme === theme);
  });
}

initTheme();

// Bottom navigation is now managed by the unified js/nav.js component.

// ===== Surah List & Exact Madani Ayah Counts (114 Surahs) =====
const SURAHS = [
  "الفاتحة","البقرة","آل عمران","النساء","المائدة","الأنعام","الأعراف","الأنفال",
  "التوبة","يونس","هود","يوسف","الرعد","إبراهيم","الحجر","النحل","الإسراء",
  "الكهف","مريم","طه","الأنبياء","الحج","المؤمنون","النور","الفرقان","الشعراء",
  "النمل","القصص","العنكبوت","الروم","لقمان","السجدة","الأحزاب","سبأ","فاطر",
  "يس","الصافات","ص","الزمر","غافر","فصلت","الشورى","الزخرف","الدخان",
  "الجاثية","الأحقاف","محمد","الفتح","الحجرات","ق","الذاريات","الطور","النجم",
  "القمر","الرحمن","الواقعة","الحديد","المجادلة","الحشر","الممتحنة","الصف",
  "الجمعة","المنافقون","التغابن","الطلاق","التحريم","الملك","القلم","الحاقة",
  "المعارج","نوح","الجن","المزمل","المدثر","القيامة","الإنسان","المرسلات",
  "النبأ","النازعات","عبس","التكوير","الانفطار","المطففين","الانشقاق","البروج",
  "الطارق","الأعلى","الغاشية","الفجر","البلد","الشمس","الليل","الضحى",
  "الشرح","التين","العلق","القدر","البينة","الزلزلة","العاديات","القارعة",
  "التكاثر","العصر","الهمزة","الفيل","قريش","الماعون","الكوثر","الكافرون",
  "النصر","المسد","الإخلاص","الفلق","الناس"
];

const SURAH_AYAH_COUNTS = [
  7,286,200,176,120,165,206,75,129,109,
  123,111,43,52,99,128,111,110,98,135,
  112,78,118,64,77,227,93,88,69,60,
  34,30,73,54,45,83,182,88,75,85,
  54,53,89,59,37,35,38,29,18,45,
  60,49,62,55,78,96,29,22,24,13,
  14,11,11,18,12,12,30,52,52,44,
  28,28,20,56,40,31,50,40,46,42,
  29,19,36,25,22,17,19,26,30,20,
  15,21,11,8,8,19,5,8,8,11,
  11,8,3,9,5,4,7,3,6,3,
  5,4,5,6
];

function getNextAyahPosition(surahName, ayahNum) {
  const cleanName = String(surahName || '').trim();
  const idx = SURAHS.indexOf(cleanName);
  if (idx < 0) return null;
  const maxAyah = SURAH_AYAH_COUNTS[idx];
  const curAyah = parseInt(ayahNum, 10);
  if (Number.isFinite(curAyah) && curAyah > 0 && curAyah < maxAyah) {
    return { surah: SURAHS[idx], ayah: curAyah + 1, rolledOver: false };
  }
  // End-of-Surah rollover (or Surah-only record with no ayah): advance to Ayah 1 of the next Surah
  const nextIdx = (idx + 1) < SURAHS.length ? (idx + 1) : 0;
  return { surah: SURAHS[nextIdx], ayah: 1, rolledOver: true };
}

function surahOptions(selected) {
  return SURAHS.map((s, i) =>
    `<option value="${escapeHtml(s)}" ${s === selected ? 'selected' : ''}>${i+1}. ${escapeHtml(s)}</option>`
  ).join('');
}

function surahSelect(id, selected) {
  return `<select id="${escapeHtml(id)}" class="form-input form-select"><option value="">${escapeHtml(t('chooseSurah'))}</option>${surahOptions(selected)}</select>`;
}

function surahSearchInput(id, selected) {
  const safeId = escapeHtml(id);
  const listId = safeId + '_list';
  return `<div style="position:relative;">
    <input id="${safeId}" class="form-input" list="${listId}"
      placeholder="${escapeHtml(t('chooseSurah'))}"
      value="${escapeHtml(selected || '')}" autocomplete="off"
      style="padding-inline-end:2.4rem;" />
    <img src="icons/search icon.svg" style="position:absolute;inset-inline-end:10px;top:50%;transform:translateY(-50%);width:16px;height:16px;opacity:0.35;pointer-events:none;" alt="">
  </div>
  <datalist id="${listId}">
    ${SURAHS.map((s, i) => `<option value="${escapeHtml(s)}">${i + 1}. ${escapeHtml(s)}</option>`).join('')}
  </datalist>`;
}

// ===== Auto-update: reload once when a new service worker takes control =====
(function setupAutoUpdate() {
  if (!('serviceWorker' in navigator)) {
    console.warn('[SW] Service workers are not supported in this browser/context.');
    return;
  }
  const hadController = !!navigator.serviceWorker.controller;
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', function () {
    if (!hadController || reloaded) return; // skip first-ever install
    reloaded = true;
    location.reload();
  });
  window.__swRegistrationPromise = navigator.serviceWorker
    .register('sw.js', { updateViaCache: 'none' })
    .then(function (reg) {
      reg.update().catch(function () {});
      document.addEventListener('visibilitychange', function () {
        if (document.visibilityState === 'visible') reg.update().catch(function () {});
      });
      return reg;
    })
    .catch(function (err) {
      console.warn('[SW] Service worker registration failed:', err && err.message ? err.message : err);
      return null;
    });
})();

// ===== Unified Notification Delivery & Daily Class Reminder Scheduler =====
(function setupNotifications() {
  const LOCAL_SENT_KEY = 'tahfidh_local_notif_sent_v1';
  const REMINDER_WINDOW_MINUTES = 60;
  let checkInFlight = false;
  let loggedPermissionWarning = false;

  function isDebugLoggingEnabled() {
    try {
      if (window.__TAHFIDH_NOTIFY_DEBUG__) return true;
      if (localStorage.getItem('tahfidh_notify_debug') === '1') return true;
      const host = window.location && window.location.hostname;
      return host === 'localhost' || host === '127.0.0.1' || host === '::1';
    } catch (_) {
      return false;
    }
  }

  function diagLog(level, message, details) {
    const prefix = '[TahfidhNotify] ' + message;
    if (level === 'error') {
      if (details !== undefined) console.error(prefix, details);
      else console.error(prefix);
    } else if (level === 'warn') {
      if (details !== undefined) console.warn(prefix, details);
      else console.warn(prefix);
    } else if (isDebugLoggingEnabled()) {
      if (details !== undefined) console.info(prefix, details);
      else console.info(prefix);
    }
  }

  function parseReminderMinutes(hhmm) {
    const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || '').trim());
    if (!m) return null;
    const h = Number(m[1]);
    const min = Number(m[2]);
    if (h < 0 || h > 23 || min < 0 || min > 59) return null;
    return h * 60 + min;
  }

  function loadSentMap() {
    try {
      const parsed = JSON.parse(localStorage.getItem(LOCAL_SENT_KEY) || '{}');
      return (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) ? parsed : {};
    } catch (_) {
      return {};
    }
  }

  function saveSentMap(map) {
    try {
      localStorage.setItem(LOCAL_SENT_KEY, JSON.stringify(map || {}));
    } catch (_) {}
  }

  function resetClassReminderSent(classId) {
    if (!classId) return;
    const map = loadSentMap();
    if (map[classId]) {
      delete map[classId];
      saveSentMap(map);
      diagLog('info', 'Reset local reminder sent state for class:', classId);
    }
  }

  function buildOptions(options) {
    const src = options || {};
    const origin = (window.location && window.location.origin) || '';
    const iconUrl  = src.icon  || (origin ? new URL('assets_icons/appicon-192.png', origin).href : 'assets_icons/appicon-192.png');
    const badgeUrl = src.badge || (origin ? new URL('assets_icons/appicon-64.png',  origin).href : 'assets_icons/appicon-64.png');
    const targetUrl = (src.data && src.data.url) || src.url || 'index.html';

    const merged = {
      body:     src.body || '',
      icon:     iconUrl,
      badge:    badgeUrl,
      tag:      src.tag || 'tahfidh-notification',
      renotify: typeof src.renotify === 'boolean' ? src.renotify : true,
      silent:   Boolean(src.silent),
      data:     Object.assign({}, src.data || {}, { url: targetUrl })
    };
    if (src.requireInteraction) merged.requireInteraction = true;
    return merged;
  }

  async function getReadyServiceWorker(timeoutMs) {
    const limit = typeof timeoutMs === 'number' ? timeoutMs : 4000;
    if (!('serviceWorker' in navigator)) {
      diagLog('warn', 'Service Worker API is unavailable (requires HTTPS or localhost).');
      return { reg: null, reason: 'sw_unsupported' };
    }

    try {
      let existing = await navigator.serviceWorker.getRegistration();
      if (existing && existing.active && typeof existing.showNotification === 'function') {
        return { reg: existing, reason: 'existing_active' };
      }

      // Ensure registration has been initiated if missing
      if (!existing) {
        if (window.__swRegistrationPromise) {
          await window.__swRegistrationPromise;
          existing = await navigator.serviceWorker.getRegistration();
        }
        if (!existing) {
          existing = await navigator.serviceWorker
            .register('sw.js', { updateViaCache: 'none' })
            .catch(function (err) {
              diagLog('warn', 'On-demand sw.js registration failed:', err && err.message ? err.message : err);
              return null;
            });
        }
      }

      if (existing && existing.active && typeof existing.showNotification === 'function') {
        return { reg: existing, reason: 'registered_active' };
      }

      // Await navigator.serviceWorker.ready with a timeout so we never hang silently
      let timerId = null;
      const readyReg = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise(function (resolve) {
          timerId = setTimeout(function () { resolve(null); }, limit);
        })
      ]);
      if (timerId) clearTimeout(timerId);

      if (readyReg && typeof readyReg.showNotification === 'function') {
        return { reg: readyReg, reason: 'ready' };
      }

      // Final check in case registration exists even though ready timed out
      const fallbackReg = await navigator.serviceWorker.getRegistration();
      if (fallbackReg && typeof fallbackReg.showNotification === 'function') {
        return { reg: fallbackReg, reason: 'registration_fallback' };
      }

      diagLog('warn', 'Service worker registration is missing or did not become ready within ' + limit + 'ms.');
      return { reg: null, reason: 'sw_not_ready' };
    } catch (err) {
      diagLog('error', 'Failed to obtain service worker registration:', err && err.message ? err.message : err);
      return { reg: null, reason: 'sw_error', error: err && err.message ? err.message : String(err) };
    }
  }

  function showViaSwMessage(reg, title, options, timeoutMs) {
    return new Promise(function (resolve) {
      const targetWorker = (reg && (reg.active || reg.waiting || reg.installing)) || navigator.serviceWorker.controller;
      if (!targetWorker || typeof targetWorker.postMessage !== 'function') {
        resolve({ ok: false, method: 'sw-message', reason: 'no_active_worker' });
        return;
      }

      let settled = false;
      const finish = function (res) {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(res);
      };

      const timer = setTimeout(function () {
        finish({ ok: false, method: 'sw-message', reason: 'sw_message_timeout' });
      }, timeoutMs || 3000);

      try {
        if (typeof MessageChannel !== 'undefined') {
          const channel = new MessageChannel();
          channel.port1.onmessage = function (ev) {
            const payload = ev.data || {};
            if (payload.ok) {
              finish({ ok: true, method: 'sw-message', reason: 'ok' });
            } else {
              finish({ ok: false, method: 'sw-message', reason: 'sw_message_error', error: payload.error || 'Unknown SW error' });
            }
          };
          targetWorker.postMessage({ type: 'SHOW_NOTIFICATION', title: title, options: options }, [channel.port2]);
        } else {
          targetWorker.postMessage({ type: 'SHOW_NOTIFICATION', title: title, options: options });
          finish({ ok: true, method: 'sw-message', reason: 'ok_no_ack' });
        }
      } catch (err) {
        finish({ ok: false, method: 'sw-message', reason: 'sw_post_failed', error: err && err.message ? err.message : String(err) });
      }
    });
  }

  /**
   * Canonical notification delivery helper.
   * Uses ServiceWorkerRegistration.showNotification() first (required on mobile/PWA),
   * falls back to SW message dispatch, and only falls back to new Notification()
   * when no SW registration is available (wrapped safely so mobile never crashes).
   */
  async function show(title, options) {
    if (!('Notification' in window)) {
      diagLog('warn', 'Notifications API is not supported in this browser.');
      return { ok: false, method: 'none', reason: 'unsupported' };
    }

    const perm = Notification.permission;
    if (perm !== 'granted') {
      diagLog('warn', 'Cannot display notification: Notification.permission is "' + perm + '" (must be "granted").');
      return { ok: false, method: 'none', reason: 'permission_' + perm };
    }

    const cleanTitle = String(title || 'Tahfidh Tracker');
    const mergedOptions = buildOptions(options);

    // 1. Primary path: ServiceWorkerRegistration.showNotification()
    const swLookup = await getReadyServiceWorker(4000);
    if (swLookup.reg) {
      try {
        await swLookup.reg.showNotification(cleanTitle, mergedOptions);
        diagLog('info', 'Notification displayed via ServiceWorkerRegistration.showNotification()', {
          title: cleanTitle,
          tag: mergedOptions.tag
        });
        return { ok: true, method: 'sw-registration', reason: 'ok' };
      } catch (err) {
        const errMsg = err && err.message ? err.message : String(err);
        diagLog('error', 'ServiceWorkerRegistration.showNotification() threw an error:', errMsg);

        // 2. Secondary path: ask the active Service Worker to call self.registration.showNotification()
        const msgRes = await showViaSwMessage(swLookup.reg, cleanTitle, mergedOptions, 3000);
        if (msgRes.ok) {
          diagLog('info', 'Notification displayed via SW message fallback.', { title: cleanTitle });
          return msgRes;
        }
        diagLog('warn', 'SW message notification fallback also failed:', msgRes);
      }
    }

    // 3. Last-resort desktop fallback when SW registration is missing/unavailable
    diagLog('warn', 'Service worker registration unavailable (' + swLookup.reason + '); attempting new Notification() fallback.');
    try {
      const n = new Notification(cleanTitle, mergedOptions);
      if (n && mergedOptions.data && mergedOptions.data.url) {
        n.onclick = function () {
          try {
            window.focus();
            window.location.href = mergedOptions.data.url;
          } catch (_) {}
          n.close();
        };
      }
      diagLog('info', 'Notification displayed via window Notification fallback.', { title: cleanTitle });
      return { ok: true, method: 'window-notification', reason: 'sw_fallback' };
    } catch (err) {
      const errMsg = err && err.message ? err.message : String(err);
      diagLog(
        'error',
        'Fallback new Notification() failed (expected on mobile/PWA when SW is missing): ' + errMsg,
        { swReason: swLookup.reason }
      );
      return {
        ok: false,
        method: 'none',
        reason: swLookup.reg ? 'show_failed' : swLookup.reason,
        error: errMsg
      };
    }
  }

  async function sendTestNotification(halaqah) {
    const isAr = typeof getLang === 'function' ? getLang() === 'ar' : true;
    const className = (halaqah && halaqah.name) ? halaqah.name : (isAr ? 'الحلقة' : 'Class');
    const classUrl  = (halaqah && halaqah.id)
      ? 'class.html?classId=' + encodeURIComponent(halaqah.id)
      : 'index.html';

    const title = isAr
      ? 'إشعار تجريبي — ' + className
      : 'Test Notification — ' + className;
    const body = isAr
      ? 'الإشعارات تعمل بنجاح على هذا الجهاز.'
      : 'Notifications are working properly on this device.';

    return show(title, {
      body: body,
      tag:  'tahfidh-test-' + Date.now(),
      renotify: true,
      data: { url: classUrl, test: true }
    });
  }

  async function checkDueClassReminders(opts) {
    if (checkInFlight) return { skipped: true, reason: 'in_flight' };
    if (typeof dbLoad !== 'function' || typeof getNowInTimezone !== 'function' || typeof getOffDayInfo !== 'function') {
      return { skipped: true, reason: 'db_unavailable' };
    }

    checkInFlight = true;
    const summary = { checked: 0, sent: 0, skipped: [] };

    try {
      const data = dbLoad();
      const enabledClasses = (data && Array.isArray(data.halaqah) ? data.halaqah : [])
        .filter(function (h) { return Boolean(h && h.remindersEnabled); });

      if (!enabledClasses.length) {
        return summary;
      }

      if (!('Notification' in window)) {
        if (!loggedPermissionWarning) {
          loggedPermissionWarning = true;
          diagLog('warn', 'Reminders enabled for ' + enabledClasses.length + ' class(es), but Notification API is unsupported.');
        }
        return summary;
      }

      if (Notification.permission !== 'granted') {
        if (!loggedPermissionWarning) {
          loggedPermissionWarning = true;
          diagLog(
            'warn',
            'Reminders enabled for ' + enabledClasses.length + ' class(es), but Notification.permission is "' + Notification.permission + '".'
          );
        }
        return summary;
      }
      loggedPermissionWarning = false;

      const sentMap = loadSentMap();
      let sentMapDirty = false;
      const isAr = typeof getLang === 'function' ? getLang() === 'ar' : true;

      for (let i = 0; i < enabledClasses.length; i++) {
        const h = enabledClasses[i];
        summary.checked++;

        const tzNow = getNowInTimezone(h.timezone);
        const off = getOffDayInfo(h, tzNow.dateStr);
        if (off.isOff) {
          summary.skipped.push({ classId: h.id, reason: off.type || 'off_day' });
          diagLog('info', 'Skipping reminder for "' + h.name + '" (' + (off.type || 'off_day') + ' on ' + tzNow.dateStr + ').');
          continue;
        }

        const reminderTime = h.reminderTime || '16:00';
        const targetMins = parseReminderMinutes(reminderTime);
        if (targetMins === null) {
          summary.skipped.push({ classId: h.id, reason: 'invalid_time' });
          diagLog('warn', 'Skipping reminder for "' + h.name + '": invalid reminderTime "' + reminderTime + '".');
          continue;
        }

        const nowMins = typeof tzNow.minutes === 'number' ? tzNow.minutes : parseReminderMinutes(tzNow.timeStr);
        const diff = nowMins - targetMins;
        if (diff < 0 || diff >= REMINDER_WINDOW_MINUTES) {
          summary.skipped.push({ classId: h.id, reason: diff < 0 ? 'before_time' : 'window_passed', now: tzNow.timeStr, target: reminderTime });
          diagLog('info', 'Reminder not due yet/window passed for "' + h.name + '"', { now: tzNow.timeStr, target: reminderTime, diff: diff });
          continue;
        }

        const prevSent = sentMap[h.id];
        if (prevSent && prevSent.date === tzNow.dateStr && prevSent.time === reminderTime) {
          summary.skipped.push({ classId: h.id, reason: 'already_sent' });
          continue;
        }

        const title = isAr
          ? 'موعد حلقة ' + h.name
          : 'Class Reminder: ' + h.name;
        const body = isAr
          ? 'حان وقت الحلقة — اضغط لفتح قائمة الطلاب وتسجيل الحضور.'
          : 'Class time has started — tap to open your student list.';

        const result = await show(title, {
          body: body,
          tag:  'class-reminder-' + h.id + '-' + tzNow.dateStr,
          renotify: true,
          data: { url: 'class.html?classId=' + encodeURIComponent(h.id) }
        });

        if (result.ok) {
          sentMap[h.id] = { date: tzNow.dateStr, time: reminderTime, sentAt: Date.now() };
          sentMapDirty = true;
          summary.sent++;
        } else {
          summary.skipped.push({ classId: h.id, reason: result.reason || 'show_failed', error: result.error });
        }
      }

      if (sentMapDirty) saveSentMap(sentMap);
      return summary;
    } catch (err) {
      diagLog('error', 'Unexpected error in checkDueClassReminders:', err && err.message ? err.message : err);
      return summary;
    } finally {
      checkInFlight = false;
    }
  }

  async function getDiagnostics() {
    const info = {
      notificationSupported: 'Notification' in window,
      permission: ('Notification' in window) ? Notification.permission : 'unsupported',
      serviceWorkerSupported: 'serviceWorker' in navigator,
      pushManagerSupported: 'PushManager' in window,
      isSecureContext: Boolean(window.isSecureContext),
      swRegistered: false,
      swState: 'none',
      swScope: '',
      hasPushSubscription: false
    };

    if (info.serviceWorkerSupported) {
      try {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg) {
          info.swRegistered = true;
          info.swScope = reg.scope || '';
          const worker = reg.active || reg.waiting || reg.installing;
          info.swState = worker ? worker.state : 'registered_no_worker';
          if (info.pushManagerSupported && reg.pushManager) {
            const sub = await reg.pushManager.getSubscription();
            info.hasPushSubscription = Boolean(sub);
          }
        }
      } catch (err) {
        info.swError = err && err.message ? err.message : String(err);
      }
    }
    return info;
  }

  window.TahfidhNotify = {
    show: show,
    sendTestNotification: sendTestNotification,
    checkDueClassReminders: checkDueClassReminders,
    resetClassReminderSent: resetClassReminderSent,
    getReadyServiceWorker: getReadyServiceWorker,
    getDiagnostics: getDiagnostics
  };

  // Run foreground/PWA local reminder checks on startup, visibility resume, and every 30s
  setTimeout(function () {
    checkDueClassReminders({ source: 'startup' });
  }, 1500);

  setInterval(function () {
    checkDueClassReminders({ source: 'interval' });
  }, 30000);

  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') {
      checkDueClassReminders({ source: 'visibility' });
    }
  });

  window.addEventListener('focus', function () {
    checkDueClassReminders({ source: 'focus' });
  });
})();

// ===== Client Global Runtime Error Capture (local diagnostic ring buffer) =====
(function setupClientErrorCapture() {
  const ERROR_LOG_KEY = 'tahfidh_client_errors_v1';
  const MAX_ERRORS = 20;

  function loadErrors() {
    try {
      const parsed = JSON.parse(localStorage.getItem(ERROR_LOG_KEY) || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function recordError(kind, message, meta) {
    try {
      const list = loadErrors();
      list.unshift({
        ts: new Date().toISOString(),
        kind: kind,
        page: (window.location && window.location.pathname) || '',
        message: String(message || 'Unknown error').slice(0, 400),
        source: meta && meta.source ? String(meta.source).slice(0, 200) : '',
        line: meta && typeof meta.line === 'number' ? meta.line : null
      });
      if (list.length > MAX_ERRORS) list.length = MAX_ERRORS;
      localStorage.setItem(ERROR_LOG_KEY, JSON.stringify(list));
    } catch (_) {}
  }

  window.addEventListener('error', function (ev) {
    const msg = (ev && ev.message) || (ev && ev.error && ev.error.message) || 'Script error';
    recordError('error', msg, {
      source: ev && ev.filename,
      line: ev && ev.lineno
    });
    console.error('[TahfidhError]', msg);
  });

  window.addEventListener('unhandledrejection', function (ev) {
    const reason = ev && ev.reason;
    const msg = (reason && reason.message) ? reason.message : String(reason || 'Unhandled promise rejection');
    recordError('unhandledrejection', msg, {});
    console.error('[TahfidhUnhandledRejection]', msg);
  });

  window.TahfidhDiagnostics = {
    getRecentErrors: loadErrors,
    clearRecentErrors: function () {
      try { localStorage.removeItem(ERROR_LOG_KEY); } catch (_) {}
    }
  };
})();

// ===== Shared Non-Blocking Toasts, Accessible Confirm Modal & Offline Banner =====
(function setupSharedFeedbackUI() {
  const FOCUSABLE_SELECTOR = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

  function isArabicUI() {
    return typeof getLang === 'function' ? getLang() !== 'en' : true;
  }

  // ── 1. Non-Blocking Toast Notifications ──────────────────────────────────
  function getToastHost() {
    let host = document.getElementById('ttToastHost');
    if (!host && document.body) {
      host = document.createElement('div');
      host.id = 'ttToastHost';
      host.className = 'tt-toast-host';
      host.setAttribute('role', 'status');
      host.setAttribute('aria-live', 'polite');
      host.setAttribute('aria-atomic', 'true');
      document.body.appendChild(host);
    }
    return host;
  }

  function showToast(message, tone, durationMs, options) {
    const text = String(message == null ? '' : message).trim();
    if (!text) return;
    const host = getToastHost();
    if (!host) {
      console.log('[Toast]', text);
      return;
    }

    const opts = options || {};
    const replaceKey = opts.replaceKey ? String(opts.replaceKey) : '';
    if (replaceKey) {
      Array.from(host.querySelectorAll('[data-toast-key]')).forEach(function (el) {
        if (el.getAttribute('data-toast-key') === replaceKey && el.parentNode) {
          el.parentNode.removeChild(el);
        }
      });
    }

    const normalizedTone = tone === 'success' ? 'ok' : (tone || 'info');
    const toast = document.createElement('div');
    const toneClass = normalizedTone === 'offline' ? ' tt-toast-warn' : (normalizedTone !== 'info' ? ' tt-toast-' + normalizedTone : '');
    toast.className = 'tt-toast' + toneClass;
    if (replaceKey) toast.setAttribute('data-toast-key', replaceKey);
    toast.setAttribute('role', normalizedTone === 'error' ? 'alert' : 'status');
    const cleanText = text.replace(/^[\u2705\u26A0\uFE0F\u274C\u{1F4BE}\u{1F4E1}\s]+/u, '').trim() || text;
    const toneIconName = opts.icon || (
      normalizedTone === 'offline'
        ? 'wifi-off'
        : (normalizedTone === 'ok'
          ? 'check-circle'
          : (normalizedTone === 'error' ? 'x-circle' : (normalizedTone === 'warn' ? 'alert-triangle' : 'info')))
    );
    if (typeof ttIcon === 'function') {
      const iconWrap = document.createElement('span');
      iconWrap.style.display = 'inline-flex';
      iconWrap.style.flexShrink = '0';
      iconWrap.innerHTML = ttIcon(toneIconName, { size: 17 });
      toast.appendChild(iconWrap);
    }
    const textSpan = document.createElement('span');
    textSpan.style.flex = '1';
    textSpan.textContent = cleanText;
    toast.appendChild(textSpan);

    let closed = false;
    const dismiss = function () {
      if (closed) return;
      closed = true;
      toast.classList.add('tt-toast-out');
      setTimeout(function () {
        if (toast.parentNode) toast.parentNode.removeChild(toast);
      }, 220);
    };

    if (opts.actionLabel && typeof opts.onAction === 'function') {
      const actionBtn = document.createElement('button');
      actionBtn.type = 'button';
      actionBtn.className = 'tt-toast-action';
      actionBtn.textContent = String(opts.actionLabel);
      actionBtn.addEventListener('click', function (ev) {
        ev.stopPropagation();
        try { opts.onAction(); } catch (_) {}
        dismiss();
      });
      toast.appendChild(actionBtn);
    }

    toast.addEventListener('click', dismiss);

    // Keep stack tidy (max 3 visible toasts)
    while (host.children.length >= 3) {
      host.removeChild(host.firstChild);
    }
    host.appendChild(toast);

    const ttl = typeof durationMs === 'number'
      ? durationMs
      : (normalizedTone === 'error' ? 5000 : 3500);
    if (ttl > 0) setTimeout(dismiss, ttl);
  }

  // ── 2. Accessible Confirmation Modal (RTL/LTR, Escape, Focus Trap) ───────
  let activeConfirmResolver = null;
  let previousFocusEl = null;

  function ensureConfirmModal() {
    let modal = document.getElementById('ttConfirmModal');
    if (modal) return modal;
    if (!document.body) return null;

    modal = document.createElement('div');
    modal.id = 'ttConfirmModal';
    modal.className = 'tt-modal';
    modal.setAttribute('role', 'alertdialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'ttConfirmTitle');
    modal.setAttribute('aria-describedby', 'ttConfirmMessage');

    const closeIcon = typeof ttIcon === 'function' ? ttIcon('x', { size: 16 }) : '&times;';
    modal.innerHTML =
      '<div class="tt-modal-box" style="max-width:380px;">' +
        '<div class="tt-modal-header">' +
          '<div class="tt-modal-title" id="ttConfirmTitle"></div>' +
          '<button type="button" class="tt-icon-btn" id="ttConfirmCloseBtn" aria-label="Close">' + closeIcon + '</button>' +
        '</div>' +
        '<div class="tt-confirm-msg" id="ttConfirmMessage"></div>' +
        '<div class="tt-confirm-actions">' +
          '<button type="button" class="btn btn-secondary" id="ttConfirmCancelBtn"></button>' +
          '<button type="button" class="btn btn-primary" id="ttConfirmOkBtn"></button>' +
        '</div>' +
      '</div>';

    document.body.appendChild(modal);

    const closeWith = function (accepted) {
      modal.classList.remove('show');
      const resolve = activeConfirmResolver;
      activeConfirmResolver = null;
      if (previousFocusEl && typeof previousFocusEl.focus === 'function') {
        try { previousFocusEl.focus(); } catch (_) {}
      }
      previousFocusEl = null;
      if (resolve) resolve(Boolean(accepted));
    };

    modal.addEventListener('click', function (e) {
      if (e.target === modal) closeWith(false);
    });
    modal.querySelector('#ttConfirmCloseBtn').addEventListener('click', function () { closeWith(false); });
    modal.querySelector('#ttConfirmCancelBtn').addEventListener('click', function () { closeWith(false); });
    modal.querySelector('#ttConfirmOkBtn').addEventListener('click', function () { closeWith(true); });
    modal._closeWith = closeWith;
    return modal;
  }

  function showConfirm(message, options) {
    const opts = options || {};
    const modal = ensureConfirmModal();
    if (!modal) {
      return Promise.resolve(false);
    }

    // Cancel any existing open confirmation before opening a new one
    if (activeConfirmResolver && typeof modal._closeWith === 'function') {
      modal._closeWith(false);
    }

    const isAr = isArabicUI();
    const titleEl  = modal.querySelector('#ttConfirmTitle');
    const msgEl    = modal.querySelector('#ttConfirmMessage');
    const cancelEl = modal.querySelector('#ttConfirmCancelBtn');
    const okEl     = modal.querySelector('#ttConfirmOkBtn');
    const closeEl  = modal.querySelector('#ttConfirmCloseBtn');

    titleEl.textContent  = opts.title || (opts.danger ? (isAr ? 'تأكيد الحذف' : 'Confirm Action') : (isAr ? 'تأكيد' : 'Confirm'));
    msgEl.textContent    = String(message || '');
    cancelEl.textContent = opts.cancelText || (isAr ? 'إلغاء' : 'Cancel');
    okEl.textContent     = opts.confirmText || (isAr ? 'تأكيد' : 'Confirm');
    okEl.className       = 'btn ' + (opts.danger ? 'btn-danger' : 'btn-primary');
    closeEl.setAttribute('aria-label', isAr ? 'إغلاق' : 'Close');

    previousFocusEl = document.activeElement;
    modal.classList.add('show');

    setTimeout(function () {
      try { (opts.danger ? cancelEl : okEl).focus(); } catch (_) {}
    }, 20);

    return new Promise(function (resolve) {
      activeConfirmResolver = resolve;
    });
  }

  // ── 3. Global Modal Escape-to-Close & Focus Trap ─────────────────────────
  function getTopOpenModal() {
    const modals = document.querySelectorAll('.tt-modal.show, .surah-modal.show, .bk-modal.show');
    return modals.length ? modals[modals.length - 1] : null;
  }

  document.addEventListener('keydown', function (e) {
    const topModal = getTopOpenModal();
    if (!topModal) return;

    if (e.key === 'Escape') {
      if (topModal.id === 'ttPinLockOverlay' || topModal.id === 'ttTermsGateOverlay') return;
      e.preventDefault();
      if (topModal.id === 'ttConfirmModal' && typeof topModal._closeWith === 'function') {
        topModal._closeWith(false);
      } else {
        topModal.classList.remove('show');
      }
      return;
    }

    if (e.key === 'Tab') {
      const focusables = Array.from(topModal.querySelectorAll(FOCUSABLE_SELECTOR))
        .filter(function (el) { return el.offsetParent !== null; });
      if (!focusables.length) return;
      const first = focusables[0];
      const last  = focusables[focusables.length - 1];
      if (e.shiftKey) {
        if (document.activeElement === first || !topModal.contains(document.activeElement)) {
          e.preventDefault();
          last.focus();
        }
      } else {
        if (document.activeElement === last || !topModal.contains(document.activeElement)) {
          e.preventDefault();
          first.focus();
        }
      }
    }
  });

  // ── 4. Auto-Dismissing Offline Connectivity Toast (~3s, tap-to-dismiss) ──
  let lastKnownOnline = !(typeof navigator !== 'undefined' && navigator.onLine === false);

  function notifyConnectivityChange(isNowOnline) {
    const isAr = isArabicUI();
    if (!isNowOnline) {
      if (lastKnownOnline) {
        lastKnownOnline = false;
        const offlineMsg = isAr
          ? 'أنت غير متصل — يتم حفظ التعديلات محلياً'
          : 'You are offline — changes are saved locally';
        showToast(offlineMsg, 'offline', 3000, { replaceKey: 'connectivity', icon: 'wifi-off' });
      }
    } else {
      if (!lastKnownOnline) {
        lastKnownOnline = true;
        showToast(isAr ? 'عاد الاتصال بالإنترنت' : 'Back online', 'ok', 2500, { replaceKey: 'connectivity' });
      }
    }
  }

  window.addEventListener('offline', function () { notifyConnectivityChange(false); });
  window.addEventListener('online', function () { notifyConnectivityChange(true); });

  window.showToast = showToast;
  window.showConfirm = showConfirm;
})();

// ===== Optional 4-Digit App PIN Lock (Salted SHA-256 via Web Crypto) =====
(function setupAppPinLock(globalScope) {
  const PIN_STORAGE_KEY  = 'tahfidh_app_pin_v1';
  const PIN_SESSION_KEY  = 'tahfidh_app_pin_unlocked_v1';
  const PIN_LOCKOUT_KEY  = 'tahfidh_app_pin_lockout_v1';
  const MAX_FAILED_TRIES = 5;
  const LOCKOUT_MS       = 30 * 1000;

  function isValidPinFormat(pin) {
    return typeof pin === 'string' && /^\d{4}$/.test(pin);
  }

  function bytesToHex(bytes) {
    return Array.from(bytes, function (b) {
      return b.toString(16).padStart(2, '0');
    }).join('');
  }

  function constantTimeEqual(a, b) {
    if (typeof a !== 'string' || typeof b !== 'string' || !a || !b || a.length !== b.length) {
      return false;
    }
    let diff = 0;
    for (let i = 0; i < a.length; i++) {
      diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    }
    return diff === 0;
  }

  function generateSalt() {
    const bytes = new Uint8Array(16);
    if (globalScope.crypto && typeof globalScope.crypto.getRandomValues === 'function') {
      globalScope.crypto.getRandomValues(bytes);
      return bytesToHex(bytes);
    }
    throw new Error('Secure random generator unavailable');
  }

  async function hashPin(pin, salt) {
    if (!isValidPinFormat(pin)) {
      throw new Error('PIN must be exactly 4 digits');
    }
    if (typeof salt !== 'string' || salt.length < 16) {
      throw new Error('Valid salt is required');
    }
    const subtle = globalScope.crypto && globalScope.crypto.subtle;
    if (!subtle || typeof subtle.digest !== 'function') {
      throw new Error('Web Crypto SHA-256 is unavailable in this context (requires HTTPS or localhost)');
    }
    const encoded = new TextEncoder().encode(salt + ':' + pin);
    const digestBuf = await subtle.digest('SHA-256', encoded);
    return bytesToHex(new Uint8Array(digestBuf));
  }

  function loadStoredPinRecord() {
    try {
      const raw = localStorage.getItem(PIN_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && parsed.enabled === true && typeof parsed.salt === 'string' && typeof parsed.hash === 'string') {
        return parsed;
      }
      return null;
    } catch (_) {
      return null;
    }
  }

  function isEnabled() {
    return Boolean(loadStoredPinRecord());
  }

  function isSessionUnlocked() {
    try {
      return sessionStorage.getItem(PIN_SESSION_KEY) === '1';
    } catch (_) {
      return false;
    }
  }

  function markSessionUnlocked() {
    try { sessionStorage.setItem(PIN_SESSION_KEY, '1'); } catch (_) {}
  }

  function clearSessionUnlocked() {
    try { sessionStorage.removeItem(PIN_SESSION_KEY); } catch (_) {}
  }

  async function setPin(pin) {
    if (!isValidPinFormat(pin)) {
      return { ok: false, reason: 'invalid_format' };
    }
    try {
      const salt = generateSalt();
      const hash = await hashPin(pin, salt);
      // Store ONLY salted SHA-256 hash — never plaintext PIN
      localStorage.setItem(PIN_STORAGE_KEY, JSON.stringify({
        enabled: true,
        salt: salt,
        hash: hash,
        updatedAt: new Date().toISOString()
      }));
      markSessionUnlocked();
      return { ok: true };
    } catch (err) {
      return { ok: false, reason: 'crypto_error', error: err && err.message ? err.message : String(err) };
    }
  }

  async function verifyPin(pin) {
    const rec = loadStoredPinRecord();
    if (!rec) return true;
    if (!isValidPinFormat(pin)) return false;
    try {
      const candidate = await hashPin(pin, rec.salt);
      return constantTimeEqual(candidate, rec.hash);
    } catch (_) {
      return false;
    }
  }

  async function disablePin(currentPin) {
    if (!isEnabled()) return { ok: true };
    const valid = await verifyPin(currentPin);
    if (!valid) return { ok: false, reason: 'wrong_pin' };
    try {
      localStorage.removeItem(PIN_STORAGE_KEY);
      clearSessionUnlocked();
      sessionStorage.removeItem(PIN_LOCKOUT_KEY);
    } catch (_) {}
    return { ok: true };
  }

  function getLockoutState() {
    try {
      const parsed = JSON.parse(sessionStorage.getItem(PIN_LOCKOUT_KEY) || '{}');
      return {
        fails: Number(parsed.fails) || 0,
        until: Number(parsed.until) || 0
      };
    } catch (_) {
      return { fails: 0, until: 0 };
    }
  }

  function saveLockoutState(st) {
    try { sessionStorage.setItem(PIN_LOCKOUT_KEY, JSON.stringify(st)); } catch (_) {}
  }

  function showLockOverlay() {
    if (typeof document === 'undefined' || !document.body) return;
    if (!isEnabled()) return;

    let overlay = document.getElementById('ttPinLockOverlay');
    if (overlay) {
      overlay.classList.add('show');
      return;
    }

    const isAr = typeof getLang === 'function' ? getLang() !== 'en' : true;
    overlay = document.createElement('div');
    overlay.id = 'ttPinLockOverlay';
    overlay.className = 'tt-pin-overlay show';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-labelledby', 'ttPinLockTitle');
    overlay.setAttribute('aria-describedby', 'ttPinLockHint');

    overlay.innerHTML =
      '<div class="tt-pin-card">' +
        '<img src="assets_icons/appicon.svg" alt="" style="width:52px;height:52px;border-radius:14px;margin-bottom:10px;box-shadow:0 6px 18px rgba(0,0,0,0.28);">' +
        '<h2 id="ttPinLockTitle" style="font-size:1.15rem;font-weight:900;margin-bottom:4px;">' +
          (isAr ? 'قفل التطبيق' : 'App Locked') +
        '</h2>' +
        '<p id="ttPinLockHint" style="font-size:0.82rem;opacity:0.85;">' +
          (isAr ? 'أدخل رمز PIN المكون من 4 أرقام للمتابعة' : 'Enter your 4-digit PIN to unlock') +
        '</p>' +
        '<div class="tt-pin-dots" id="ttPinDots" aria-live="polite">' +
          '<span class="tt-pin-dot"></span><span class="tt-pin-dot"></span><span class="tt-pin-dot"></span><span class="tt-pin-dot"></span>' +
        '</div>' +
        '<div class="tt-pin-error" id="ttPinError" role="alert"></div>' +
        '<div class="tt-pin-keypad" id="ttPinKeypad">' +
          ['1','2','3','4','5','6','7','8','9'].map(function (d) {
            return '<button type="button" class="tt-pin-key" data-pin-digit="' + d + '" aria-label="' + d + '">' + d + '</button>';
          }).join('') +
          '<button type="button" class="tt-pin-key tt-pin-key-muted" data-pin-action="clear" aria-label="' + (isAr ? 'مسح' : 'Clear') + '">' + (isAr ? 'مسح' : 'C') + '</button>' +
          '<button type="button" class="tt-pin-key" data-pin-digit="0" aria-label="0">0</button>' +
          '<button type="button" class="tt-pin-key tt-pin-key-muted" data-pin-action="back" aria-label="' + (isAr ? 'حذف رقم' : 'Backspace') + '">⌫</button>' +
        '</div>' +
      '</div>';

    document.body.appendChild(overlay);
    document.body.style.overflow = 'hidden';

    let buffer = '';
    let verifying = false;
    const dots = overlay.querySelectorAll('.tt-pin-dot');
    const errEl = overlay.querySelector('#ttPinError');

    function renderDots() {
      dots.forEach(function (dot, idx) {
        dot.classList.toggle('filled', idx < buffer.length);
      });
    }

    async function handleDigit(digit) {
      if (verifying) return;
      const st = getLockoutState();
      if (st.until && Date.now() < st.until) {
        const secs = Math.ceil((st.until - Date.now()) / 1000);
        errEl.textContent = isAr
          ? 'حاول مرة أخرى بعد ' + secs + ' ثانية'
          : 'Too many attempts. Try again in ' + secs + 's';
        return;
      }

      if (buffer.length >= 4) return;
      buffer += digit;
      errEl.textContent = '';
      renderDots();

      if (buffer.length === 4) {
        verifying = true;
        const ok = await verifyPin(buffer);
        verifying = false;
        if (ok) {
          saveLockoutState({ fails: 0, until: 0 });
          markSessionUnlocked();
          document.body.style.overflow = '';
          overlay.removeEventListener('click', onPadClick);
          document.removeEventListener('keydown', onKeyDown);
          if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
        } else {
          const nextFails = (getLockoutState().fails || 0) + 1;
          const until = nextFails >= MAX_FAILED_TRIES ? Date.now() + LOCKOUT_MS : 0;
          saveLockoutState({ fails: nextFails >= MAX_FAILED_TRIES ? 0 : nextFails, until: until });
          buffer = '';
          renderDots();
          errEl.textContent = until
            ? (isAr ? 'محاولات خاطئة متعددة — انتظر 30 ثانية' : 'Too many wrong attempts — wait 30s')
            : (isAr ? 'رمز PIN غير صحيح، حاول مجدداً' : 'Incorrect PIN, please try again');
        }
      }
    }

    function onPadClick(e) {
      const btn = e.target.closest('button');
      if (!btn) return;
      if (btn.dataset.pinDigit) {
        handleDigit(btn.dataset.pinDigit);
      } else if (btn.dataset.pinAction === 'back') {
        buffer = buffer.slice(0, -1);
        renderDots();
      } else if (btn.dataset.pinAction === 'clear') {
        buffer = '';
        errEl.textContent = '';
        renderDots();
      }
    }

    function onKeyDown(e) {
      if (!document.getElementById('ttPinLockOverlay')) return;
      if (/^\d$/.test(e.key)) {
        e.preventDefault();
        handleDigit(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        buffer = buffer.slice(0, -1);
        renderDots();
      }
    }

    overlay.addEventListener('click', onPadClick);
    document.addEventListener('keydown', onKeyDown);
  }

  function lockNow() {
    if (!isEnabled()) return;
    clearSessionUnlocked();
    showLockOverlay();
  }

  function checkAndLockOnOpen() {
    if (isEnabled() && !isSessionUnlocked()) {
      showLockOverlay();
    }
  }

  globalScope.TahfidhPinLock = {
    PIN_STORAGE_KEY: PIN_STORAGE_KEY,
    isValidPinFormat: isValidPinFormat,
    generateSalt: generateSalt,
    hashPin: hashPin,
    isEnabled: isEnabled,
    isSessionUnlocked: isSessionUnlocked,
    setPin: setPin,
    verifyPin: verifyPin,
    disablePin: disablePin,
    lockNow: lockNow,
    checkAndLockOnOpen: checkAndLockOnOpen
  };

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', checkAndLockOnOpen);
    } else {
      checkAndLockOnOpen();
    }
  }
})(typeof window !== 'undefined' ? window : globalThis);

// ===== First-Launch Local-Storage Terms Gate & Smart Backup Reminder Banner =====
(function setupOwnershipTermsAndBackupBanner(globalScope) {
  const TERMS_STORAGE_KEY = 'tahfidh_terms_accepted_v1';

  function getTermsState() {
    try {
      const raw = globalScope.localStorage && globalScope.localStorage.getItem(TERMS_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && parsed.accepted === true && typeof parsed.timestamp === 'string' && parsed.timestamp) {
        return parsed;
      }
      return null;
    } catch (_) {
      return null;
    }
  }

  function hasAcceptedTerms() {
    return Boolean(getTermsState());
  }

  function acceptTerms(nowIso) {
    const payload = {
      accepted: true,
      timestamp: typeof nowIso === 'string' && nowIso ? nowIso : new Date().toISOString()
    };
    try {
      if (globalScope.localStorage) {
        globalScope.localStorage.setItem(TERMS_STORAGE_KEY, JSON.stringify(payload));
      }
    } catch (_) {}
    return payload;
  }

  function isPrivacyPage() {
    try {
      const file = (globalScope.location && globalScope.location.pathname ? globalScope.location.pathname : '')
        .split('/').pop().toLowerCase();
      return file === 'privacy.html';
    } catch (_) {
      return false;
    }
  }

  function iconSvg(name, size) {
    return typeof ttIcon === 'function' ? ttIcon(name, { size: size || 18 }) : '';
  }

  function renderTermsGateOverlay() {
    if (typeof document === 'undefined' || !document.body) return null;
    if (hasAcceptedTerms() || isPrivacyPage()) return null;
    const existing = document.getElementById('ttTermsGateOverlay');
    if (existing) return existing;

    const overlay = document.createElement('div');
    overlay.id = 'ttTermsGateOverlay';
    overlay.className = 'tt-modal show tt-terms-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-labelledby', 'ttTermsGateTitle');

    function paint(lang) {
      const isEn = lang === 'en';
      overlay.setAttribute('dir', isEn ? 'ltr' : 'rtl');
      overlay.innerHTML =
        '<div class="tt-modal-box tt-terms-card">' +
          '<div class="tt-terms-top">' +
            '<img src="assets_icons/appicon.svg" alt="Tahfidh Tracker" class="tt-terms-logo" />' +
            '<div class="tt-terms-brand">' +
              '<div class="tt-terms-title" id="ttTermsGateTitle">' +
                (isEn ? 'Welcome to Tahfidh Tracker' : 'أهلاً بك في متتبع التحفيظ') +
              '</div>' +
              '<div class="tt-terms-owner">' +
                (isEn ? 'Owned &amp; Designed for Alhudaa Program (برنامج الهدى)' : 'مملوك لبرنامج الهدى (Alhudaa Program)') +
              '</div>' +
            '</div>' +
            '<button type="button" class="tt-terms-lang-btn" id="ttTermsLangBtn" aria-label="Switch language">' +
              (isEn ? 'العربية' : 'EN') +
            '</button>' +
          '</div>' +

          '<div class="tt-terms-points">' +
            '<div class="tt-terms-point">' +
              '<span class="tt-terms-point-ico">' + iconSvg('shield', 18) + '</span>' +
              '<div>' +
                '<strong>' + (isEn ? 'Alhudaa Program Ownership' : 'ملكية برنامج الهدى') + '</strong>' +
                '<p>' + (isEn
                  ? 'Tahfidh Tracker is designed and owned by Alhudaa Program (برنامج الهدى).'
                  : 'تطبيق متتبع التحفيظ صُمم وهو مملوك بالكامل لصالح برنامج الهدى (Alhudaa Program).') + '</p>' +
              '</div>' +
            '</div>' +

            '<div class="tt-terms-point">' +
              '<span class="tt-terms-point-ico">' + iconSvg('hard-drive', 18) + '</span>' +
              '<div>' +
                '<strong>' + (isEn ? 'Local-Only Device Storage' : 'تخزين محلي على جهازك فقط') + '</strong>' +
                '<p>' + (isEn
                  ? 'All student records, attendance, exams, fee logs, and photos are stored strictly on your device (localStorage / IndexedDB) for privacy and offline speed — no cloud server holds a copy.'
                  : 'جميع سجلات الطلاب والحضور والاختبارات والرسوم والصور تُحفظ محلياً على جهازك فقط (localStorage / IndexedDB) للخصوصية والعمل دون إنترنت — ولا توجد نسخة على أي خادم سحابي.') + '</p>' +
              '</div>' +
            '</div>' +

            '<div class="tt-terms-point">' +
              '<span class="tt-terms-point-ico tt-terms-point-warn">' + iconSvg('alert-triangle', 18) + '</span>' +
              '<div>' +
                '<strong>' + (isEn ? 'Backup &amp; Data Responsibility' : 'مسؤولية النسخ الاحتياطي') + '</strong>' +
                '<p>' + (isEn
                  ? 'Uninstalling the app, clearing browser/app storage, or losing/resetting your device permanently erases your data unless you export backups. You are responsible for safeguarding your backups; Alhudaa Program cannot recover lost local data.'
                  : 'إلغاء تثبيت التطبيق أو مسح بيانات التخزين أو فقدان/إعادة ضبط الجهاز يؤدي إلى حذف بياناتك نهائياً ما لم تصدّر نسخاً احتياطية. أنت مسؤول عن حفظ نسخك الاحتياطية؛ ولا يمكن لبرنامج الهدى استعادة البيانات المحلية المفقودة.') + '</p>' +
              '</div>' +
            '</div>' +
          '</div>' +

          '<div class="tt-terms-link-row">' +
            '<a href="privacy.html?lang=' + (isEn ? 'en' : 'ar') + '" class="tt-terms-policy-link">' +
              iconSvg('file-text', 15) +
              '<span>' + (isEn ? 'Read Full Terms &amp; Privacy Policy' : 'قراءة الشروط الكاملة وسياسة الخصوصية') + '</span>' +
            '</a>' +
          '</div>' +

          '<button type="button" id="ttTermsAcceptBtn" class="btn btn-primary btn-full tt-terms-accept-btn">' +
            iconSvg('check-circle', 18) +
            '<span>' + (isEn ? 'I Understand &amp; Agree — أفهم وأوافق' : 'أفهم وأوافق — I Understand &amp; Agree') + '</span>' +
          '</button>' +
        '</div>';

      const langBtn = overlay.querySelector('#ttTermsLangBtn');
      if (langBtn) {
        langBtn.onclick = function () {
          const next = isEn ? 'ar' : 'en';
          try { localStorage.setItem('appLang', next); } catch (_) {}
          if (typeof applyLang === 'function') applyLang();
          paint(next);
        };
      }

      const acceptBtn = overlay.querySelector('#ttTermsAcceptBtn');
      if (acceptBtn) {
        acceptBtn.onclick = function () {
          acceptTerms();
          document.body.style.overflow = '';
          if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
        };
      }
    }

    const currentLang = typeof getLang === 'function' ? getLang() : (localStorage.getItem('appLang') || 'ar');
    paint(currentLang);
    document.body.style.overflow = 'hidden';
    document.body.appendChild(overlay);
    return overlay;
  }

  function ensureTermsGate() {
    if (!hasAcceptedTerms() && !isPrivacyPage()) {
      return renderTermsGateOverlay();
    }
    return null;
  }

  function renderBackupReminderBanner() {
    if (typeof document === 'undefined' || !document.body) return null;
    const file = (globalScope.location && globalScope.location.pathname ? globalScope.location.pathname : '')
      .split('/').pop().toLowerCase();
    const isHomeOrClass = file === '' || file === 'index.html' || file === 'class.html';
    if (!isHomeOrClass) return null;

    const existing = document.getElementById('ttBackupReminderBanner');
    if (typeof shouldShowBackupReminder !== 'function') return null;

    const check = shouldShowBackupReminder();
    if (!check || !check.show) {
      if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
      return null;
    }
    if (existing) return existing;

    const main = document.querySelector('#tab-home .main-content') || document.querySelector('main.main-content');
    if (!main) return null;

    const isAr = typeof getLang === 'function' ? getLang() !== 'en' : true;
    const banner = document.createElement('div');
    banner.id = 'ttBackupReminderBanner';
    banner.className = 'tt-backup-banner';
    banner.setAttribute('role', 'region');
    banner.setAttribute('aria-label', isAr ? 'تذكير بالنسخ الاحتياطي' : 'Backup Reminder');

    const titleTxt = typeof t === 'function' ? t('backupBannerTitle') : (isAr ? 'تذكير بالنسخ الاحتياطي' : 'Backup Reminder');
    const descTxt = typeof t === 'function' ? t('backupBannerDesc') : (isAr
      ? 'بياناتك محفوظة على جهازك فقط. احفظ نسخة احتياطية الآن لحمايتها.'
      : 'Your records are stored locally on this device. Export a backup to keep them safe.');
    const nowTxt = typeof t === 'function' ? t('backupNowBtn') : (isAr ? 'نسخ احتياطي الآن' : 'Export Backup');
    const laterTxt = typeof t === 'function' ? t('backupLaterBtn') : (isAr ? 'لاحقاً' : 'Later');

    banner.innerHTML =
      '<div class="tt-backup-banner-body">' +
        '<span class="tt-backup-banner-ico">' + iconSvg('hard-drive', 19) + '</span>' +
        '<div style="flex:1; min-width:0;">' +
          '<div class="tt-backup-banner-title">' + escapeHtml(titleTxt) + '</div>' +
          '<div class="tt-backup-banner-desc">' + escapeHtml(descTxt) + '</div>' +
        '</div>' +
      '</div>' +
      '<div class="tt-backup-banner-actions">' +
        '<button type="button" id="ttBackupNowBtn" class="btn btn-primary tt-backup-btn">' +
          iconSvg('download', 15) + '<span>' + escapeHtml(nowTxt) + '</span>' +
        '</button>' +
        '<button type="button" id="ttBackupLaterBtn" class="btn btn-secondary tt-backup-btn">' +
          '<span>' + escapeHtml(laterTxt) + '</span>' +
        '</button>' +
      '</div>';

    main.insertBefore(banner, main.firstChild);

    const nowBtn = banner.querySelector('#ttBackupNowBtn');
    const laterBtn = banner.querySelector('#ttBackupLaterBtn');

    if (nowBtn) {
      nowBtn.onclick = async function () {
        nowBtn.disabled = true;
        try {
          if (typeof exportDB === 'function') {
            await exportDB();
          } else if (typeof recordBackupCompleted === 'function') {
            recordBackupCompleted();
          }
          if (banner.parentNode) banner.parentNode.removeChild(banner);
          if (typeof showToast === 'function') {
            showToast(isAr ? 'تم تصدير النسخة الاحتياطية بنجاح' : 'Backup exported successfully', 'ok');
          }
        } catch (_) {
          nowBtn.disabled = false;
        }
      };
    }

    if (laterBtn) {
      laterBtn.onclick = function () {
        if (typeof snoozeBackupReminder === 'function') {
          snoozeBackupReminder();
        }
        if (banner.parentNode) banner.parentNode.removeChild(banner);
      };
    }

    return banner;
  }

  globalScope.TahfidhTermsGate = {
    TERMS_STORAGE_KEY: TERMS_STORAGE_KEY,
    getTermsState: getTermsState,
    hasAcceptedTerms: hasAcceptedTerms,
    acceptTerms: acceptTerms,
    ensureTermsGate: ensureTermsGate
  };
  globalScope.renderBackupReminderBanner = renderBackupReminderBanner;

  if (typeof document !== 'undefined') {
    const boot = function () {
      ensureTermsGate();
      renderBackupReminderBanner();
    };
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', boot);
    } else {
      boot();
    }
  }
})(typeof window !== 'undefined' ? window : globalThis);
