// js/class-settings.js — Class Settings, Holiday Manager & Smart Class-Time Web Push
(function () {
  const classId = getQueryParam('classId');
  const isAr    = getLang() === 'ar';
  const locale  = isAr ? 'ar-SA' : 'en-US';

  if (!classId) {
    location.href = 'index.html';
    return;
  }

  let halaqah = getHalaqahById(classId);
  if (!halaqah) {
    location.href = 'index.html';
    return;
  }

  const DAY_LABELS = [
    { key: 'sat', ar: 'السبت',    en: 'Sat' },
    { key: 'sun', ar: 'الأحد',    en: 'Sun' },
    { key: 'mon', ar: 'الإثنين',  en: 'Mon' },
    { key: 'tue', ar: 'الثلاثاء', en: 'Tue' },
    { key: 'wed', ar: 'الأربعاء', en: 'Wed' },
    { key: 'thu', ar: 'الخميس',   en: 'Thu' },
    { key: 'fri', ar: 'الجمعة',   en: 'Fri' },
  ];

  // Ensure default fields exist cleanly without mutating unconfigured classes aggressively
  let selectedWeekends = Array.isArray(halaqah.weekendDays)
    ? halaqah.weekendDays.slice()
    : getClassWeekendDays(halaqah);

  const detectedTz = (function() {
    try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Riyadh'; }
    catch { return 'Asia/Riyadh'; }
  })();

  // Header & links
  if (qs('csClassSub')) {
    qs('csClassSub').textContent = halaqah.name + (halaqah.teacher ? ' — ' + halaqah.teacher : '');
  }
  if (qs('backToClassBtn')) {
    qs('backToClassBtn').onclick = function() {
      location.href = 'class.html?classId=' + encodeURIComponent(classId);
    };
  }
  if (qs('editClassInfoBtn')) {
    qs('editClassInfoBtn').onclick = function() {
      location.href = 'add-class.html?classId=' + encodeURIComponent(classId);
    };
  }

  // ── 0. Class Juz Numbering Order ─────────────────────────────────────────
  (function initClassJuzOrderSetting() {
    const card = qs('csJuzOrderCard');
    const sel  = qs('csJuzOrderSelect');
    if (!card || !sel) return;
    const show = typeof shouldShowClassJuzOrder === 'function' ? shouldShowClassJuzOrder(halaqah) : true;
    card.style.display = show ? '' : 'none';
    if (!show) return;
    sel.value = typeof normalizeClassJuzOrder === 'function' ? normalizeClassJuzOrder(halaqah.juzOrder) : (halaqah.juzOrder || 'standard');
    sel.onchange = function() {
      const nextVal = typeof normalizeClassJuzOrder === 'function' ? normalizeClassJuzOrder(sel.value) : sel.value;
      halaqah = getHalaqahById(classId) || halaqah;
      const updated = Object.assign({}, halaqah, { juzOrder: nextVal });
      if (saveClass(updated)) {
        halaqah = updated;
        showToast(t('classUpdatedMsg'), 'ok');
      }
    };
  })();

  // ── Helper: format human date ────────────────────────────────────────────
  function formatPrettyDate(ymd) {
    if (!ymd) return '';
    return new Date(ymd + 'T00:00:00').toLocaleDateString(locale, {
      month: 'short', day: 'numeric', year: 'numeric'
    });
  }

  // ── 1. Holiday Manager ───────────────────────────────────────────────────
  function renderHolidaysList() {
    halaqah = getHalaqahById(classId) || halaqah;
    const list = qs('holidaysList');
    if (!list) return;

    const holidays = getClassHolidays(halaqah);
    const todayStr = getNowInTimezone(halaqah.timezone).dateStr;

    if (!holidays.length) {
      list.innerHTML = `<div style="text-align:center; padding:14px; font-size:0.82rem; color:var(--text-muted);">${escapeHtml(t('noHolidaysYet'))}</div>`;
      return;
    }

    list.innerHTML = holidays.map(h => {
      const isActive   = todayStr >= h.startDate && todayStr <= h.endDate;
      const isUpcoming = todayStr < h.startDate;
      const badgeCls   = isActive ? 'cs-badge-active' : isUpcoming ? 'cs-badge-upcoming' : 'cs-badge-past';
      const badgeTxt   = isActive
        ? (isAr ? 'نشطة الآن' : 'Active')
        : isUpcoming
          ? (isAr ? 'قادمة' : 'Upcoming')
          : (isAr ? 'منتهية' : 'Past');
      const rangeTxt   = h.startDate === h.endDate
        ? formatPrettyDate(h.startDate)
        : `${formatPrettyDate(h.startDate)} – ${formatPrettyDate(h.endDate)}`;
      const safeId     = escapeHtml(h.id);

      return `
        <div class="cs-holiday-item" data-holiday-id="${safeId}">
          <div style="flex:1; min-width:0;">
            <div style="font-weight:800; font-size:0.9rem;">
              ${escapeHtml(h.label || (isAr ? 'إجازة' : 'Holiday'))}
              <span class="cs-holiday-badge ${badgeCls}">${escapeHtml(badgeTxt)}</span>
            </div>
            <div style="font-size:0.78rem; color:var(--text-muted); margin-top:3px;">${escapeHtml(rangeTxt)}</div>
          </div>
          <div style="display:flex; gap:6px; flex-shrink:0;">
            <button type="button" class="btn btn-secondary" style="padding:0.4rem 0.6rem;" data-h-action="edit" data-h-id="${safeId}" title="Edit" aria-label="${escapeHtml(isAr ? 'تعديل الإجازة' : 'Edit holiday')}">
              <img src="icons/edit icon.svg" style="width:15px; height:15px;" alt="">
            </button>
            <button type="button" class="btn btn-danger-soft" style="padding:0.4rem 0.6rem;" data-h-action="delete" data-h-id="${safeId}" title="Delete" aria-label="${escapeHtml(isAr ? 'حذف الإجازة' : 'Delete holiday')}">
              <img src="icons/delete icon.svg" style="width:15px; height:15px;" alt="">
            </button>
          </div>
        </div>
      `;
    }).join('');
  }

  function resetHolidayForm() {
    qs('editingHolidayId').value = '';
    qs('holidayStart').value     = '';
    qs('holidayEnd').value       = '';
    qs('holidayLabel').value     = '';
    qs('saveHolidayBtn').textContent = t('addHolidayBtn');
    qs('cancelHolidayEditBtn').style.display = 'none';
  }

  qs('saveHolidayBtn').onclick = function() {
    const startDate = qs('holidayStart').value;
    const endDate   = qs('holidayEnd').value;
    const label     = qs('holidayLabel').value.trim();

    if (!startDate || !endDate) {
      showToast(isAr ? 'يرجى تحديد تاريخ البداية والنهاية' : 'Please choose both start and end dates', 'warn');
      return;
    }
    if (startDate > endDate) {
      showToast(isAr ? 'تاريخ البداية يجب أن يكون قبل أو يساوي تاريخ النهاية' : 'Start date must be on or before end date', 'warn');
      return;
    }

    halaqah = getHalaqahById(classId) || halaqah;
    const holidays = Array.isArray(halaqah.holidays) ? halaqah.holidays.slice() : [];
    const editId = qs('editingHolidayId').value;

    if (editId) {
      const idx = holidays.findIndex(x => x.id === editId);
      if (idx >= 0) {
        holidays[idx] = { id: editId, startDate, endDate, label };
      } else {
        holidays.push({ id: uid(), startDate, endDate, label });
      }
    } else {
      holidays.push({ id: uid(), startDate, endDate, label });
    }

    halaqah.holidays = holidays;
    if (!saveClass(halaqah)) return;

    resetHolidayForm();
    renderHolidaysList();
    syncPushScheduleIfEnabled();
  };

  qs('cancelHolidayEditBtn').onclick = resetHolidayForm;

  qs('holidaysList').addEventListener('click', async function(e) {
    const btn = e.target.closest('[data-h-action]');
    if (!btn) return;
    const action = btn.dataset.hAction;
    const id     = btn.dataset.hId;
    halaqah = getHalaqahById(classId) || halaqah;
    const holidays = Array.isArray(halaqah.holidays) ? halaqah.holidays.slice() : [];

    if (action === 'edit') {
      const target = holidays.find(h => h.id === id);
      if (!target) return;
      qs('editingHolidayId').value = target.id;
      qs('holidayStart').value     = target.startDate;
      qs('holidayEnd').value       = target.endDate;
      qs('holidayLabel').value     = target.label || '';
      qs('saveHolidayBtn').textContent = isAr ? 'تحديث الإجازة' : 'Update Holiday';
      qs('cancelHolidayEditBtn').style.display = 'inline-block';
      qs('holidayStart').focus();
    } else if (action === 'delete') {
      const confirmed = await showConfirm(isAr ? 'هل تريد حذف هذه الإجازة؟' : 'Delete this holiday?', {
        title: isAr ? 'حذف الإجازة' : 'Delete Holiday',
        confirmText: isAr ? 'حذف' : 'Delete',
        cancelText: isAr ? 'إلغاء' : 'Cancel',
        danger: true
      });
      if (!confirmed) return;
      halaqah.holidays = holidays.filter(h => h.id !== id);
      saveClass(halaqah);
      if (qs('editingHolidayId').value === id) resetHolidayForm();
      renderHolidaysList();
      showToast(isAr ? 'تم حذف الإجازة' : 'Holiday deleted', 'ok');
      syncPushScheduleIfEnabled();
    }
  });

  // ── 2. Weekend Days & Schedule ───────────────────────────────────────────
  function renderWeekendDays() {
    const grid = qs('weekendDaysGrid');
    if (!grid) return;
    grid.innerHTML = DAY_LABELS.map(d => {
      const active = selectedWeekends.includes(d.key);
      return `<button type="button" class="btn cs-day-btn ${active ? 'btn-primary' : 'btn-secondary'}" data-day="${d.key}">${escapeHtml(isAr ? d.ar : d.en)}</button>`;
    }).join('');
  }

  qs('weekendDaysGrid').addEventListener('click', function(e) {
    const btn = e.target.closest('[data-day]');
    if (!btn) return;
    const key = btn.dataset.day;
    const idx = selectedWeekends.indexOf(key);
    if (idx >= 0) selectedWeekends.splice(idx, 1);
    else selectedWeekends.push(key);
    renderWeekendDays();
  });

  qs('reminderTime').value     = halaqah.reminderTime     || '16:00';
  qs('classTimezone').value    = halaqah.timezone         || detectedTz;
  qs('autoAbsentCutoff').value = halaqah.autoAbsentCutoff || '23:59';
  qs('remindersToggle').checked = Boolean(halaqah.remindersEnabled);

  function saveScheduleFields() {
    halaqah = getHalaqahById(classId) || halaqah;
    const prevTime  = halaqah.reminderTime || '16:00';
    const prevTz    = halaqah.timezone || detectedTz;
    const timeVal   = qs('reminderTime').value || '16:00';
    const tzVal     = (qs('classTimezone').value || '').trim() || detectedTz;
    const cutoffVal = qs('autoAbsentCutoff').value || '23:59';

    halaqah.reminderTime     = timeVal;
    halaqah.timezone         = tzVal;
    halaqah.autoAbsentCutoff = cutoffVal;
    halaqah.weekendDays      = selectedWeekends.slice();
    // Keep classDays in sync (every day not in weekendDays)
    halaqah.classDays        = SCHEDULE_DAY_KEYS.filter(d => !selectedWeekends.includes(d));
    const saved = saveClass(halaqah);
    if (saved && (prevTime !== timeVal || prevTz !== tzVal) && window.TahfidhNotify) {
      window.TahfidhNotify.resetClassReminderSent(classId);
    }
    return saved;
  }

  qs('saveScheduleBtn').onclick = async function() {
    const saveBtn = this;
    if (!saveScheduleFields()) return;
    if (window.TahfidhNotify) {
      window.TahfidhNotify.resetClassReminderSent(classId);
    }
    const origText = saveBtn.textContent;
    saveBtn.disabled = true;
    saveBtn.classList.add('is-loading');
    saveBtn.setAttribute('aria-busy', 'true');
    saveBtn.textContent = isAr ? 'جارٍ الحفظ...' : 'Saving...';
    try {
      await syncPushScheduleIfEnabled();
      showPushStatus(isAr ? 'تم حفظ جدول الحلقة بنجاح' : 'Class schedule saved', 'ok');
      showToast(isAr ? 'تم حفظ جدول الحلقة بنجاح' : 'Class schedule saved', 'ok');
      if (window.TahfidhNotify && halaqah.remindersEnabled) {
        window.TahfidhNotify.checkDueClassReminders({ source: 'schedule-save' });
      }
    } finally {
      saveBtn.disabled = false;
      saveBtn.classList.remove('is-loading');
      saveBtn.removeAttribute('aria-busy');
      saveBtn.textContent = origText;
    }
  };

  // ── 3. Web Push & Service Worker Notification Management ─────────────────
  function showPushStatus(msg, tone) {
    const el = qs('pushStatusPill');
    if (!el) return;
    const iconName = tone === 'error' ? 'x-circle' : (tone === 'warn' ? 'alert-triangle' : 'check-circle');
    const svg = typeof ttIcon === 'function' ? ttIcon(iconName, { size: 15 }) : '';
    el.innerHTML = `<span style="display:inline-flex; align-items:center; gap:6px;">${svg}<span>${escapeHtml(msg)}</span></span>`;
    el.className = 'cs-status-pill show';
    if (tone === 'error') {
      el.style.background = '#FEE2E2';
      el.style.color = '#B91C1C';
    } else if (tone === 'warn') {
      el.style.background = '#FEF3C7';
      el.style.color = '#92400E';
    } else {
      el.style.background = '#DCFCE7';
      el.style.color = '#166534';
    }
  }

  function formatNotifyFailure(res) {
    if (!res) {
      return isAr ? 'تعذّر عرض الإشعار.' : 'Could not display notification.';
    }
    if (res.reason === 'unsupported') {
      return isAr
        ? 'متصفحك لا يدعم إشعارات الويب (على iPhone ثبّت التطبيق على الشاشة الرئيسية أولاً).'
        : 'Notifications are not supported in this browser (on iOS, Add to Home Screen first).';
    }
    if (res.reason === 'permission_denied' || res.reason === 'permission_default') {
      return isAr
        ? 'إذن الإشعارات غير مفعّل. فعّله من إعدادات المتصفح.'
        : 'Notification permission is not granted. Enable it in browser settings.';
    }
    if (res.reason === 'sw_not_ready' || res.reason === 'sw_unsupported' || res.reason === 'sw_error') {
      return isAr
        ? 'خدمة الخلفية (Service Worker) غير مسجلة أو غير جاهزة بعد. أعد تحميل الصفحة وحاول مجدداً.'
        : 'Service Worker registration is missing or not ready yet. Reload the page and try again.';
    }
    return isAr
      ? 'تعذّر عرض الإشعار: ' + (res.error || res.reason || 'خطأ غير معروف')
      : 'Failed to display notification: ' + (res.error || res.reason || 'unknown error');
  }

  function urlBase64ToUint8Array(base64String) {
    const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
    const base64  = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
    const rawData = atob(base64);
    const output  = new Uint8Array(rawData.length);
    for (let i = 0; i < rawData.length; ++i) output[i] = rawData.charCodeAt(i);
    return output;
  }

  async function ensurePushSubscription(reg) {
    const cfgRes  = await fetch('/api/push-config');
    const cfgData = await cfgRes.json().catch(() => ({}));
    if (!cfgRes.ok || !cfgData.configured || !cfgData.publicKey) {
      return { configured: false, subscription: null };
    }
    if (!('PushManager' in window) || !reg || !reg.pushManager) {
      console.warn('[TahfidhNotify] PushManager is unavailable in this browser/registration.');
      return { configured: true, subscription: null, error: 'PushManager unavailable' };
    }
    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      sub = await reg.pushManager.subscribe({
        userVisibleOnly:      true,
        applicationServerKey: urlBase64ToUint8Array(cfgData.publicKey)
      });
    }
    return { configured: true, subscription: sub };
  }

  const PUSH_DEVICE_TOKEN_KEY = 'tahfidh_push_device_token_v1';

  function getOrCreatePushDeviceToken() {
    try {
      const existing = localStorage.getItem(PUSH_DEVICE_TOKEN_KEY);
      if (existing && /^[A-Za-z0-9_-]{16,128}$/.test(existing)) {
        return existing;
      }
      let token = '';
      if (window.crypto && typeof window.crypto.getRandomValues === 'function') {
        const bytes = new Uint8Array(24);
        window.crypto.getRandomValues(bytes);
        token = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
      } else {
        token = (Date.now().toString(36) + Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2)).slice(0, 40);
      }
      localStorage.setItem(PUSH_DEVICE_TOKEN_KEY, token);
      return token;
    } catch (_) {
      return '';
    }
  }

  async function syncPushScheduleToServer(subscription) {
    halaqah = getHalaqahById(classId) || halaqah;
    const deviceToken = getOrCreatePushDeviceToken();
    const res = await fetch('/api/push-subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        subscription: subscription.toJSON ? subscription.toJSON() : subscription,
        deviceToken:  deviceToken,
        classId:      halaqah.id,
        className:    halaqah.name,
        reminderTime: halaqah.reminderTime || '16:00',
        timezone:     halaqah.timezone || detectedTz,
        weekendDays:  getClassWeekendDays(halaqah),
        holidays:     getClassHolidays(halaqah),
        lang:         getLang()
      })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) {
      throw new Error(data.error || 'Failed to register push subscription');
    }
    if (data.deviceToken && /^[A-Za-z0-9_-]{16,128}$/.test(data.deviceToken)) {
      try { localStorage.setItem(PUSH_DEVICE_TOKEN_KEY, data.deviceToken); } catch (_) {}
    }
    return data;
  }

  async function syncPushScheduleIfEnabled() {
    halaqah = getHalaqahById(classId) || halaqah;
    if (!halaqah.remindersEnabled) return;
    if (!('Notification' in window) || Notification.permission !== 'granted') {
      console.warn('[TahfidhNotify] Skipping push sync: Notification.permission is "' +
        (('Notification' in window) ? Notification.permission : 'unsupported') + '".');
      return;
    }
    if (!('serviceWorker' in navigator)) {
      console.warn('[TahfidhNotify] Skipping push sync: serviceWorker API unavailable.');
      return;
    }
    try {
      const sw = window.TahfidhNotify
        ? await window.TahfidhNotify.getReadyServiceWorker(5000)
        : { reg: await navigator.serviceWorker.ready };
      if (!sw.reg) {
        console.warn('[TahfidhNotify] Skipping push sync: Service Worker registration missing (' + (sw.reason || 'not_ready') + ').');
        return;
      }
      if (!('PushManager' in window) || !sw.reg.pushManager) {
        console.warn('[TahfidhNotify] Skipping background push sync: PushManager unavailable (local PWA reminders remain active).');
        return;
      }
      let sub = await sw.reg.pushManager.getSubscription();
      if (!sub) {
        // Re-subscribe automatically if VAPID is configured on the server
        const ensured = await ensurePushSubscription(sw.reg);
        if (!ensured.configured) return;
        sub = ensured.subscription;
      }
      if (sub) {
        await syncPushScheduleToServer(sub);
      } else {
        console.warn('[TahfidhNotify] Push subscription is still missing after sync attempt.');
      }
    } catch (err) {
      console.warn('[TahfidhNotify] Background push schedule sync failed:', err && err.message ? err.message : err);
    }
  }

  qs('remindersToggle').onchange = async function() {
    const toggleEl = this;
    const enabled = toggleEl.checked;
    toggleEl.disabled = true;
    try {
      await handleRemindersToggleChange(toggleEl, enabled);
    } finally {
      toggleEl.disabled = false;
    }
  };

  async function handleRemindersToggleChange(toggleEl, enabled) {
    saveScheduleFields();

    if (!enabled) {
      halaqah = getHalaqahById(classId) || halaqah;
      halaqah.remindersEnabled = false;
      saveClass(halaqah);
      if (window.TahfidhNotify) {
        window.TahfidhNotify.resetClassReminderSent(classId);
      }
      try {
        if ('serviceWorker' in navigator && 'PushManager' in window) {
          const sw = window.TahfidhNotify
            ? await window.TahfidhNotify.getReadyServiceWorker(3000)
            : { reg: await navigator.serviceWorker.ready };
          const sub = sw.reg && sw.reg.pushManager ? await sw.reg.pushManager.getSubscription() : null;
          if (sub) {
            await fetch('/api/push-subscribe', {
              method: 'DELETE',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                endpoint: sub.endpoint,
                classId,
                deviceToken: getOrCreatePushDeviceToken()
              })
            }).catch(err => console.warn('[TahfidhNotify] Failed to delete push subscription:', err));
          }
        }
      } catch (err) {
        console.warn('[TahfidhNotify] Error while disabling push subscription:', err && err.message ? err.message : err);
      }
      showPushStatus(isAr ? 'تم إيقاف تنبيهات الحلقة' : 'Class reminders disabled', 'warn');
      return;
    }

    // Request browser notification permission
    if (!('Notification' in window) || !('serviceWorker' in navigator)) {
      console.warn('[TahfidhNotify] Cannot enable reminders: Notification or serviceWorker API missing.');
      toggleEl.checked = false;
      showPushStatus(
        isAr ? 'متصفحك لا يدعم إشعارات الويب (على iPhone ثبّت التطبيق على الشاشة الرئيسية أولاً)' : 'Web Push is not supported in this browser (on iOS, add to Home Screen first)',
        'error'
      );
      return;
    }

    let perm = Notification.permission;
    if (perm !== 'granted') {
      try {
        perm = await Notification.requestPermission();
      } catch (err) {
        console.error('[TahfidhNotify] Notification.requestPermission() failed:', err);
        perm = Notification.permission;
      }
    }
    if (perm !== 'granted') {
      console.warn('[TahfidhNotify] Notification permission not granted:', perm);
      toggleEl.checked = false;
      showPushStatus(
        isAr ? 'تم رفض إذن الإشعارات. فعّله من إعدادات المتصفح.' : 'Notification permission denied. Please enable it in browser settings.',
        'error'
      );
      return;
    }

    // Ensure Service Worker is registered & ready before subscribing or showing notifications
    const sw = window.TahfidhNotify
      ? await window.TahfidhNotify.getReadyServiceWorker(5000)
      : { reg: await navigator.serviceWorker.ready };

    if (!sw.reg) {
      console.error('[TahfidhNotify] Service worker registration missing while enabling reminders:', sw);
      toggleEl.checked = false;
      showPushStatus(formatNotifyFailure(sw), 'error');
      return;
    }

    // Save local enabled preference immediately and reset today's sent lock
    halaqah = getHalaqahById(classId) || halaqah;
    halaqah.remindersEnabled = true;
    saveClass(halaqah);
    if (window.TahfidhNotify) {
      window.TahfidhNotify.resetClassReminderSent(classId);
    }

    // Try registering server-side background Web Push (falls back cleanly to SW local reminders if VAPID is unconfigured)
    let backgroundPushActive = false;
    let pushWarnMsg = '';
    try {
      const ensured = await ensurePushSubscription(sw.reg);
      if (ensured.configured && ensured.subscription) {
        await syncPushScheduleToServer(ensured.subscription);
        backgroundPushActive = true;
      } else if (!ensured.configured) {
        console.warn('[TahfidhNotify] Server VAPID keys are not configured; using Service Worker local reminders when app is open.');
        pushWarnMsg = isAr
          ? `تم تفعيل التنبيهات المحلية (${halaqah.reminderTime}). لتفعيل إشعارات الخلفية عند إغلاق التطبيق أضف مفاتيح VAPID على الخادم.`
          : `Local reminders active (${halaqah.reminderTime}). Configure VAPID keys on the server for closed-app background Web Push.`;
      } else if (ensured.error) {
        pushWarnMsg = isAr
          ? `تم تفعيل التنبيهات المحلية (${halaqah.reminderTime}) — تعذّر ربط الخلفية: ${ensured.error}`
          : `Local reminders active (${halaqah.reminderTime}) — background push unavailable: ${ensured.error}`;
      }
    } catch (err) {
      console.error('[TahfidhNotify] Background Web Push registration failed (falling back to local SW reminders):', err);
      pushWarnMsg = isAr
        ? `تم تفعيل التنبيهات المحلية (${halaqah.reminderTime}) — تعذّر ربط الخادم: ${err.message}`
        : `Local reminders active (${halaqah.reminderTime}) — server push sync failed: ${err.message}`;
    }

    // Deliver immediate confirmation notification via ServiceWorkerRegistration.showNotification()
    if (window.TahfidhNotify) {
      const confirmTitle = isAr
        ? `تم تفعيل تنبيهات حلقة ${halaqah.name}`
        : `Reminders Active: ${halaqah.name}`;
      const confirmBody = isAr
        ? `سيصلك تذكير يومي الساعة ${halaqah.reminderTime} في أيام الدراسة.`
        : `Daily reminder scheduled for ${halaqah.reminderTime} on regular class days.`;

      const notifyRes = await window.TahfidhNotify.show(confirmTitle, {
        body: confirmBody,
        tag:  'class-reminder-enabled-' + halaqah.id,
        renotify: true,
        data: { url: 'class-settings.html?classId=' + encodeURIComponent(halaqah.id) }
      });

      if (!notifyRes.ok) {
        showPushStatus(formatNotifyFailure(notifyRes), 'error');
        return;
      }
    }

    if (backgroundPushActive) {
      showPushStatus(
        isAr
          ? `تم تفعيل تنبيهات الحلقة بنجاح (${halaqah.reminderTime})`
          : `Class reminders active (${halaqah.reminderTime})`,
        'ok'
      );
    } else {
      showPushStatus(pushWarnMsg || (isAr ? `تم تفعيل تنبيهات الحلقة (${halaqah.reminderTime})` : `Class reminders active (${halaqah.reminderTime})`), 'warn');
    }
  }

  // ── 4. One-Time Test Notification Confirmation (per device) ──────────────
  const TEST_NOTIF_CONFIRMED_KEY = 'tahfidh_test_notification_confirmed';
  const testBtn = qs('testNotificationBtn');
  const verifiedBadge = qs('testNotificationVerifiedBadge');

  function isNotificationPermissionGranted() {
    return ('Notification' in window) && Notification.permission === 'granted';
  }

  function readTestNotificationConfirmed() {
    try {
      const raw = localStorage.getItem(TEST_NOTIF_CONFIRMED_KEY);
      if (raw === null) {
        localStorage.setItem(TEST_NOTIF_CONFIRMED_KEY, 'false');
        return false;
      }
      if (!isNotificationPermissionGranted()) {
        if (raw === 'true') {
          localStorage.setItem(TEST_NOTIF_CONFIRMED_KEY, 'false');
        }
        return false;
      }
      return raw === 'true';
    } catch (_) {
      return false;
    }
  }

  function writeTestNotificationConfirmed(confirmed) {
    try {
      localStorage.setItem(TEST_NOTIF_CONFIRMED_KEY, confirmed ? 'true' : 'false');
    } catch (_) {}
  }

  function syncTestNotificationUI() {
    const confirmed = readTestNotificationConfirmed();
    if (testBtn) {
      testBtn.style.display = confirmed ? 'none' : 'flex';
    }
    if (verifiedBadge) {
      verifiedBadge.style.display = confirmed ? 'inline-flex' : 'none';
    }
  }

  if (testBtn) {
    testBtn.onclick = async function() {
      if (!('Notification' in window)) {
        console.warn('[TahfidhNotify] Test failed: Notification API unsupported.');
        writeTestNotificationConfirmed(false);
        syncTestNotificationUI();
        showPushStatus(formatNotifyFailure({ reason: 'unsupported' }), 'error');
        return;
      }

      let perm = Notification.permission;
      if (perm === 'default') {
        try {
          perm = await Notification.requestPermission();
        } catch (err) {
          console.error('[TahfidhNotify] Test permission request failed:', err);
        }
      }

      if (perm !== 'granted') {
        console.warn('[TahfidhNotify] Test blocked: Notification.permission is "' + perm + '".');
        writeTestNotificationConfirmed(false);
        syncTestNotificationUI();
        showPushStatus(formatNotifyFailure({ reason: 'permission_' + perm }), 'error');
        return;
      }

      if (!window.TahfidhNotify) {
        console.error('[TahfidhNotify] Notification helper missing.');
        return;
      }

      testBtn.disabled = true;
      try {
        halaqah = getHalaqahById(classId) || halaqah;
        const res = await window.TahfidhNotify.sendTestNotification(halaqah);
        if (res && res.ok && isNotificationPermissionGranted()) {
          writeTestNotificationConfirmed(true);
          syncTestNotificationUI();
          showPushStatus(
            isAr
              ? 'تم التحقق من الإشعارات بنجاح على هذا الجهاز'
              : 'Notifications verified on this device',
            'ok'
          );
        } else {
          writeTestNotificationConfirmed(false);
          syncTestNotificationUI();
          showPushStatus(formatNotifyFailure(res), 'error');
        }
      } finally {
        testBtn.disabled = false;
      }
    };
  }

  // Re-evaluate confirmation state if user revokes or grants permission while away
  document.addEventListener('visibilitychange', function() {
    if (document.visibilityState === 'visible') syncTestNotificationUI();
  });
  window.addEventListener('focus', syncTestNotificationUI);

  async function initNotificationDiagnostics() {
    syncTestNotificationUI();
    halaqah = getHalaqahById(classId) || halaqah;
    if (!halaqah.remindersEnabled) return;
    if (!('Notification' in window)) {
      showPushStatus(formatNotifyFailure({ reason: 'unsupported' }), 'warn');
      return;
    }
    if (Notification.permission !== 'granted') {
      console.warn('[TahfidhNotify] Reminders are toggled ON for "' + halaqah.name + '" but Notification.permission is "' + Notification.permission + '".');
      showPushStatus(formatNotifyFailure({ reason: 'permission_' + Notification.permission }), 'warn');
      return;
    }
    if (window.TahfidhNotify) {
      const diag = await window.TahfidhNotify.getDiagnostics();
      if (!diag.swRegistered) {
        console.warn('[TahfidhNotify] Reminders enabled but Service Worker is not registered yet:', diag);
      }
    }
  }

  // Init
  renderHolidaysList();
  renderWeekendDays();
  initNotificationDiagnostics();
})();
