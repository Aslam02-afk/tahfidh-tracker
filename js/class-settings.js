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

      const sendSvg = typeof ttIcon === 'function' ? ttIcon('send', { size: 15 }) : '';
      const sendLabel = typeof t === 'function' ? t('sendHolidayNoticeBtn') : (isAr ? 'إرسال الإشعار' : 'Send Notice');

      return `
        <div class="cs-holiday-item" data-holiday-id="${safeId}">
          <div style="flex:1; min-width:170px;">
            <div style="font-weight:800; font-size:0.9rem;">
              ${escapeHtml(h.label || (isAr ? 'إجازة' : 'Holiday'))}
              <span class="cs-holiday-badge ${badgeCls}">${escapeHtml(badgeTxt)}</span>
            </div>
            <div style="font-size:0.78rem; color:var(--text-muted); margin-top:3px;">${escapeHtml(rangeTxt)}</div>
          </div>
          <div class="cs-holiday-actions">
            <button type="button" class="btn btn-primary cs-holiday-notice-btn" data-h-action="notice" data-h-id="${safeId}" aria-label="${escapeHtml(sendLabel)}">
              ${sendSvg}
              <span>${escapeHtml(sendLabel)}</span>
            </button>
            <button type="button" class="btn btn-secondary cs-holiday-icon-btn" data-h-action="edit" data-h-id="${safeId}" title="Edit" aria-label="${escapeHtml(isAr ? 'تعديل الإجازة' : 'Edit holiday')}">
              <img src="icons/edit icon.svg" style="width:16px; height:16px;" alt="">
            </button>
            <button type="button" class="btn btn-danger-soft cs-holiday-icon-btn" data-h-action="delete" data-h-id="${safeId}" title="Delete" aria-label="${escapeHtml(isAr ? 'حذف الإجازة' : 'Delete holiday')}">
              <img src="icons/delete icon.svg" style="width:16px; height:16px;" alt="">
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

    let savedHoliday = null;
    if (editId) {
      const idx = holidays.findIndex(x => x.id === editId);
      savedHoliday = { id: idx >= 0 ? editId : uid(), startDate, endDate, label };
      if (idx >= 0) {
        holidays[idx] = savedHoliday;
      } else {
        holidays.push(savedHoliday);
      }
    } else {
      savedHoliday = { id: uid(), startDate, endDate, label };
      holidays.push(savedHoliday);
    }

    halaqah.holidays = holidays;
    if (!saveClass(halaqah)) return;

    resetHolidayForm();
    renderHolidaysList();
    syncPushScheduleIfEnabled();
    openHolidaySavedModal(savedHoliday);
  };

  qs('cancelHolidayEditBtn').onclick = resetHolidayForm;

  qs('holidaysList').addEventListener('click', async function(e) {
    const btn = e.target.closest('[data-h-action]');
    if (!btn) return;
    const action = btn.dataset.hAction;
    const id     = btn.dataset.hId;
    halaqah = getHalaqahById(classId) || halaqah;
    const holidays = Array.isArray(halaqah.holidays) ? halaqah.holidays.slice() : [];

    if (action === 'notice') {
      const target = holidays.find(h => h.id === id);
      if (!target) return;
      openHolidayNoticeComposer(target);
      return;
    }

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

  // ── 4. Test Notification & Timing Verification Helper ───────────────────
  const TEST_NOTIF_CONFIRMED_KEY = 'tahfidh_test_notification_confirmed';
  const testBtn = qs('testNotificationBtn');
  const verifiedBadge = qs('testNotificationVerifiedBadge');
  const timingBox = qs('testNotificationTimingBox');
  const timingTriggeredEl = qs('notifTimingTriggered');
  const timingDisplayedEl = qs('notifTimingDisplayed');
  const timingDelayEl = qs('notifTimingDelay');

  function formatExactClock(tsMs) {
    if (!Number.isFinite(tsMs)) return '--';
    const d = new Date(tsMs);
    const pad2 = n => String(n).padStart(2, '0');
    const pad3 = n => String(n).padStart(3, '0');
    return `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}.${pad3(d.getMilliseconds())}`;
  }

  function renderTimingVerification(res) {
    if (!timingBox || !res || !Number.isFinite(res.triggeredAt)) return;
    if (timingTriggeredEl) timingTriggeredEl.textContent = formatExactClock(res.triggeredAt);
    if (timingDisplayedEl) timingDisplayedEl.textContent = formatExactClock(res.displayedAt);
    if (timingDelayEl) {
      const sec = Number.isFinite(res.delaySec) ? res.delaySec : 0;
      const unit = isAr ? 'ث' : 's';
      timingDelayEl.textContent = `${sec.toFixed(2)}${unit}`;
      timingDelayEl.className = 'cs-timing-val ' + (sec <= 2 ? 'cs-timing-delay-ok' : 'cs-timing-delay-warn');
    }
    timingBox.classList.add('show');
  }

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
      testBtn.style.display = 'flex';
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
          renderTimingVerification(res);
          const delayLabel = Number.isFinite(res.delaySec) ? res.delaySec.toFixed(2) : '0.00';
          showPushStatus(
            isAr
              ? `تم عرض الإشعار التجريبي خلال ${delayLabel} ثانية`
              : `Test notification displayed in ${delayLabel}s`,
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

  // ── 4. Official Holiday Notice Post-Save Popup & Composer Controller ─────
  let _pendingSavedHoliday = null;
  let _noticeState = {
    lang: isAr ? 'ar' : 'en',
    previewMode: 'card',
    logoUrl: '',
    userEditedNote: false
  };

  function closeHolidaySavedModal() {
    const m = qs('holidaySavedModal');
    if (m) m.classList.remove('show');
  }
  window.closeHolidaySavedModal = closeHolidaySavedModal;

  function openHolidaySavedModal(holiday) {
    _pendingSavedHoliday = holiday || null;
    const modal = qs('holidaySavedModal');
    const summaryEl = qs('holidaySavedSummary');
    if (!modal || !holiday) {
      showToast(isAr ? 'تم حفظ الإجازة' : 'Holiday saved', 'ok');
      return;
    }
    const rangeTxt = holiday.startDate === holiday.endDate
      ? formatPrettyDate(holiday.startDate)
      : `${formatPrettyDate(holiday.startDate)} – ${formatPrettyDate(holiday.endDate)}`;
    if (summaryEl) {
      summaryEl.innerHTML =
        `<div style="font-weight:800; color:var(--text-main);">${escapeHtml(holiday.label || (isAr ? 'إجازة رسمية' : 'Class Holiday'))}</div>` +
        `<div style="font-size:0.8rem; color:var(--text-muted); margin-top:2px;">${escapeHtml(rangeTxt)}</div>`;
    }
    modal.classList.add('show');
    if (typeof hydrateIcons === 'function') hydrateIcons(modal);
  }

  function closeHolidayNoticeModal() {
    const m = qs('holidayNoticeModal');
    if (m) m.classList.remove('show');
  }
  window.closeHolidayNoticeModal = closeHolidayNoticeModal;

  async function resolveNoticeLogoUrl(clsObj) {
    const prof = typeof getMadrasaProfile === 'function' ? getMadrasaProfile() : { name: '', logo: '' };
    const candidates = [prof.logo, clsObj && clsObj.teacherPhoto].filter(Boolean);
    for (let i = 0; i < candidates.length; i++) {
      const src = candidates[i];
      if (typeof TahfidhPhotoStore !== 'undefined' && TahfidhPhotoStore && TahfidhPhotoStore.isIdbRef(src)) {
        const resolved = await TahfidhPhotoStore.getPhoto(src).catch(() => '');
        if (resolved) return resolved;
      } else if (typeof safePhotoUrl === 'function') {
        const safe = safePhotoUrl(src);
        if (safe) return safe;
      }
    }
    return '';
  }

  function readComposerPayload() {
    const HN = window.TahfidhHolidayNotice;
    return HN.normalizeNoticePayload({
      lang: _noticeState.lang,
      madrasaName: qs('hnMadrasaName')?.value || '',
      className: qs('hnClassName')?.value || '',
      teacherName: qs('hnTeacherName')?.value || '',
      occasion: qs('hnOccasion')?.value || '',
      startDate: qs('hnStartDate')?.value || '',
      endDate: qs('hnEndDate')?.value || '',
      resumeDate: qs('hnResumeDate')?.value || '',
      includeHijri: Boolean(qs('hnIncludeHijri')?.checked),
      note: qs('hnNote')?.value || '',
      logoUrl: _noticeState.logoUrl || ''
    });
  }

  function persistComposerProfileEdits() {
    const madrasaVal = (qs('hnMadrasaName')?.value || '').trim();
    const classVal   = (qs('hnClassName')?.value || '').trim();
    const teacherVal = (qs('hnTeacherName')?.value || '').trim();

    if (typeof saveMadrasaProfile === 'function') {
      const curProf = typeof getMadrasaProfile === 'function' ? getMadrasaProfile() : { name: '', logo: '' };
      if (madrasaVal !== curProf.name) {
        saveMadrasaProfile({ name: madrasaVal });
      }
    }

    halaqah = getHalaqahById(classId) || halaqah;
    let classChanged = false;
    if (classVal && classVal !== halaqah.name) {
      halaqah.name = classVal;
      classChanged = true;
    }
    if (teacherVal !== (halaqah.teacher || '')) {
      halaqah.teacher = teacherVal;
      classChanged = true;
    }
    if (madrasaVal !== (halaqah.madrasaName || '')) {
      halaqah.madrasaName = madrasaVal;
      classChanged = true;
    }
    if (classChanged) {
      saveClass(halaqah);
      if (qs('csClassSub')) {
        qs('csClassSub').textContent = halaqah.name + (halaqah.teacher ? ' — ' + halaqah.teacher : '');
      }
    }
  }

  function renderNoticePreview() {
    const HN = window.TahfidhHolidayNotice;
    if (!HN) return;
    const payload = readComposerPayload();
    const cardWrap = qs('hnCardPreviewWrap');
    const textWrap = qs('hnTextPreviewWrap');

    if (cardWrap) {
      cardWrap.innerHTML = HN.renderOfficialNoticeCardHtml(payload);
      cardWrap.style.display = _noticeState.previewMode === 'card' ? 'block' : 'none';
    }
    if (textWrap) {
      textWrap.textContent = HN.buildOfficialNoticeText(payload);
      textWrap.dir = payload.lang === 'en' ? 'ltr' : 'rtl';
      textWrap.style.display = _noticeState.previewMode === 'text' ? 'block' : 'none';
    }

    document.querySelectorAll('#hnLangGroup [data-hn-lang]').forEach(btn => {
      const active = btn.dataset.hnLang === _noticeState.lang;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    document.querySelectorAll('#hnPreviewModeGroup [data-hn-preview]').forEach(btn => {
      const active = btn.dataset.hnPreview === _noticeState.previewMode;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });
  }

  async function openHolidayNoticeComposer(holiday) {
    const HN = window.TahfidhHolidayNotice;
    const modal = qs('holidayNoticeModal');
    if (!HN || !modal || !holiday) return;

    halaqah = getHalaqahById(classId) || halaqah;
    const prof = typeof getMadrasaProfile === 'function' ? getMadrasaProfile() : { name: '', logo: '' };
    _noticeState.lang = isAr ? 'ar' : 'en';
    _noticeState.previewMode = 'card';
    _noticeState.userEditedNote = false;
    _noticeState.logoUrl = await resolveNoticeLogoUrl(halaqah);

    const resumeYmd = HN.computeResumeDate(halaqah, holiday);

    if (qs('hnMadrasaName')) qs('hnMadrasaName').value = halaqah.madrasaName || prof.name || '';
    if (qs('hnClassName'))   qs('hnClassName').value   = halaqah.name || '';
    if (qs('hnTeacherName')) qs('hnTeacherName').value = halaqah.teacher || '';
    if (qs('hnOccasion'))    qs('hnOccasion').value    = holiday.label || '';
    if (qs('hnStartDate'))   qs('hnStartDate').value   = holiday.startDate || '';
    if (qs('hnEndDate'))     qs('hnEndDate').value     = holiday.endDate || holiday.startDate || '';
    if (qs('hnResumeDate'))  qs('hnResumeDate').value  = resumeYmd || '';
    if (qs('hnIncludeHijri')) qs('hnIncludeHijri').checked = true;
    if (qs('hnNote'))        qs('hnNote').value        = HN.getDefaultHolidayNote(_noticeState.lang);

    const copyImgBtn = qs('hnCopyImgBtn');
    if (copyImgBtn) {
      copyImgBtn.style.display = HN.supportsCopyImage() ? 'inline-flex' : 'none';
    }

    renderNoticePreview();
    modal.classList.add('show');
    if (typeof hydrateIcons === 'function') hydrateIcons(modal);
  }

  (function bindHolidayNoticeEvents() {
    const nowBtn   = qs('sendHolidayNoticeNowBtn');
    const laterBtn = qs('sendHolidayNoticeLaterBtn');
    const closeBtn = qs('holidayNoticeCloseBtn');

    if (nowBtn) {
      nowBtn.onclick = function() {
        const target = _pendingSavedHoliday;
        closeHolidaySavedModal();
        if (target) openHolidayNoticeComposer(target);
      };
    }
    if (laterBtn) {
      laterBtn.onclick = function() {
        _pendingSavedHoliday = null;
        closeHolidaySavedModal();
      };
    }
    if (closeBtn) {
      closeBtn.onclick = closeHolidayNoticeModal;
    }

    const langGroup = qs('hnLangGroup');
    if (langGroup) {
      langGroup.addEventListener('click', function(e) {
        const btn = e.target.closest('[data-hn-lang]');
        if (!btn || !window.TahfidhHolidayNotice) return;
        const nextLang = btn.dataset.hnLang;
        _noticeState.lang = nextLang;
        if (!_noticeState.userEditedNote && qs('hnNote')) {
          qs('hnNote').value = window.TahfidhHolidayNotice.getDefaultHolidayNote(nextLang);
        }
        renderNoticePreview();
      });
    }

    const previewGroup = qs('hnPreviewModeGroup');
    if (previewGroup) {
      previewGroup.addEventListener('click', function(e) {
        const btn = e.target.closest('[data-hn-preview]');
        if (!btn) return;
        _noticeState.previewMode = btn.dataset.hnPreview;
        renderNoticePreview();
      });
    }

    ['hnMadrasaName', 'hnClassName', 'hnTeacherName'].forEach(id => {
      const el = qs(id);
      if (!el) return;
      el.addEventListener('input', renderNoticePreview);
      el.addEventListener('change', function() {
        persistComposerProfileEdits();
        renderNoticePreview();
      });
    });

    ['hnOccasion', 'hnStartDate', 'hnEndDate', 'hnResumeDate', 'hnIncludeHijri'].forEach(id => {
      const el = qs(id);
      if (!el) return;
      el.addEventListener('input', function() {
        if (id === 'hnEndDate' && window.TahfidhHolidayNotice && qs('hnResumeDate')) {
          const autoRes = window.TahfidhHolidayNotice.computeResumeDate(halaqah, { endDate: el.value });
          if (autoRes) qs('hnResumeDate').value = autoRes;
        }
        renderNoticePreview();
      });
      el.addEventListener('change', renderNoticePreview);
    });

    const noteEl = qs('hnNote');
    if (noteEl) {
      noteEl.addEventListener('input', function() {
        _noticeState.userEditedNote = true;
        renderNoticePreview();
      });
    }

    async function runWithBusy(btn, fn) {
      if (!btn || btn.disabled) return;
      btn.disabled = true;
      btn.setAttribute('aria-busy', 'true');
      try {
        persistComposerProfileEdits();
        await fn();
      } catch (err) {
        console.error('[HolidayNotice] action failed:', err);
        showToast(isAr ? 'تعذّر إتمام الإجراء. حاول مجدداً.' : 'Action could not be completed. Please try again.', 'error');
      } finally {
        btn.disabled = false;
        btn.removeAttribute('aria-busy');
      }
    }

    if (qs('hnSharePicBtn')) {
      qs('hnSharePicBtn').onclick = function() {
        runWithBusy(this, async () => {
          const res = await window.TahfidhHolidayNotice.shareNoticePicture(readComposerPayload());
          if (res && res.method === 'download-fallback') {
            showToast(
              isAr
                ? 'تم تحميل صورة الإشعار — يمكنك إرفاقها مباشرة في واتساب أو تيليجرام'
                : 'Notice picture downloaded — attach it directly in WhatsApp or Telegram',
              'ok',
              4200
            );
          } else if (res && res.ok) {
            showToast(isAr ? 'تمت مشاركة صورة الإشعار' : 'Notice picture shared', 'ok');
          }
        });
      };
    }

    if (qs('hnDownloadPngBtn')) {
      qs('hnDownloadPngBtn').onclick = function() {
        runWithBusy(this, async () => {
          const res = await window.TahfidhHolidayNotice.downloadNoticePng(readComposerPayload());
          if (res && res.ok) {
            showToast(isAr ? 'تم تحميل الإشعار بصيغة PNG' : 'PNG holiday notice downloaded', 'ok');
          }
        });
      };
    }

    if (qs('hnCopyImgBtn')) {
      qs('hnCopyImgBtn').onclick = function() {
        runWithBusy(this, async () => {
          const res = await window.TahfidhHolidayNotice.copyNoticeImageToClipboard(readComposerPayload());
          if (res && res.ok) {
            showToast(isAr ? 'تم نسخ صورة الإشعار — الصقها في واتساب مباشرة' : 'Notice image copied — paste directly into WhatsApp', 'ok');
          } else {
            await window.TahfidhHolidayNotice.downloadNoticePng(readComposerPayload());
            showToast(isAr ? 'تم تحميل صورة الإشعار كبديل للنسخ' : 'Notice PNG downloaded as fallback', 'info');
          }
        });
      };
    }

    if (qs('hnShareTextBtn')) {
      qs('hnShareTextBtn').onclick = function() {
        runWithBusy(this, async () => {
          const res = await window.TahfidhHolidayNotice.shareNoticeText(readComposerPayload());
          if (res && res.method === 'clipboard' && res.ok) {
            showToast(isAr ? 'تم نسخ رسالة الإشعار الرسمية للمشاركة' : 'Official notice message copied for sharing', 'ok');
          } else if (res && res.ok) {
            showToast(isAr ? 'تمت مشاركة نص الإشعار' : 'Notice message shared', 'ok');
          }
        });
      };
    }

    if (qs('hnCopyTextBtn')) {
      qs('hnCopyTextBtn').onclick = function() {
        runWithBusy(this, async () => {
          const text = window.TahfidhHolidayNotice.buildOfficialNoticeText(readComposerPayload());
          const ok = await window.TahfidhHolidayNotice.copyTextToClipboard(text);
          showToast(
            ok
              ? (isAr ? 'تم نسخ نص الإشعار الرسمي' : 'Official notice message copied')
              : (isAr ? 'تعذّر النسخ للحافظة' : 'Could not copy to clipboard'),
            ok ? 'ok' : 'warn'
          );
        });
      };
    }
  })();

  // ── 5. Teacher's Absence Notice Manager & Attendance Protection Composer ─
  let _tanState = {
    lang: isAr ? 'ar' : 'en',
    previewMode: 'card',
    logoUrl: '',
    userEditedNote: false
  };

  function closeTeacherAbsenceModal() {
    const m = qs('teacherAbsenceModal');
    if (m) m.classList.remove('show');
  }
  window.closeTeacherAbsenceModal = closeTeacherAbsenceModal;

  function renderTeacherAbsenceList() {
    halaqah = getHalaqahById(classId) || halaqah;
    const listEl = qs('teacherAbsenceList');
    if (!listEl || typeof getClassTeacherAbsences !== 'function') return;

    const notices = getClassTeacherAbsences(halaqah);
    if (!notices.length) {
      listEl.innerHTML = `<div style="text-align:center; padding:12px; font-size:0.82rem; color:var(--text-muted);">${escapeHtml(t('noTeacherAbsencesYet'))}</div>`;
      return;
    }

    const TA = window.TahfidhTeacherAbsence;
    const sendSvg = typeof ttIcon === 'function' ? ttIcon('send', { size: 15 }) : '';
    const trashSvg = typeof ttIcon === 'function' ? ttIcon('trash', { size: 15 }) : '';

    listEl.innerHTML = notices.map(n => {
      const safeId = escapeHtml(n.id);
      const modeTxt = TA ? TA.getModeLabel(n.mode, isAr ? 'ar' : 'en') : n.mode;
      const protBadge = n.protectAttendance
        ? `<span class="cs-holiday-badge cs-badge-active">${escapeHtml(isAr ? 'الطلاب معذورون' : 'Excused')}</span>`
        : `<span class="cs-holiday-badge cs-badge-past">${escapeHtml(isAr ? 'حضور اعتيادي' : 'Normal Roll Call')}</span>`;

      return `
        <div class="cs-holiday-item" data-tan-id="${safeId}">
          <div style="flex:1; min-width:170px;">
            <div style="font-weight:800; font-size:0.9rem;">
              ${escapeHtml(formatPrettyDate(n.date))}
              ${protBadge}
            </div>
            <div style="font-size:0.78rem; color:var(--text-muted); margin-top:3px;">
              ${escapeHtml(modeTxt)}${n.substituteName ? ' — ' + escapeHtml(n.substituteName) : ''}
            </div>
          </div>
          <div class="cs-holiday-actions">
            <button type="button" class="btn btn-primary cs-holiday-notice-btn" data-tan-action="open" data-tan-id="${safeId}">
              ${sendSvg}
              <span>${escapeHtml(t('viewResendNoticeBtn'))}</span>
            </button>
            <button type="button" class="btn btn-danger-soft cs-holiday-icon-btn" data-tan-action="delete" data-tan-id="${safeId}" aria-label="${escapeHtml(t('undoTeacherAbsenceBtn'))}">
              ${trashSvg}
            </button>
          </div>
        </div>
      `;
    }).join('');
  }

  function readTanComposerPayload() {
    halaqah = getHalaqahById(classId) || halaqah;
    const prof = typeof getMadrasaProfile === 'function' ? getMadrasaProfile() : { name: '' };
    const mode = qs('tanMode') ? qs('tanMode').value : 'cancelled';
    const protectAttendance = mode === 'substitute'
      ? false
      : Boolean(qs('tanProtectToggle') ? qs('tanProtectToggle').checked : true);
    return {
      id: (qs('tanEditingId')?.value || '').trim(),
      lang: _tanState.lang,
      mode: mode,
      protectAttendance: protectAttendance,
      madrasaName: (halaqah && halaqah.madrasaName) || prof.name || '',
      className: (halaqah && halaqah.name) || '',
      teacherName: (halaqah && halaqah.teacher) || '',
      substituteName: (qs('tanSubstituteName')?.value || '').trim(),
      date: (qs('tanDate')?.value || '').trim(),
      includeHijri: qs('tanIncludeHijri') ? qs('tanIncludeHijri').checked : true,
      note: (qs('tanNote')?.value || '').trim(),
      logoUrl: _tanState.logoUrl
    };
  }

  function syncTanModeAndWarnings() {
    const mode = qs('tanMode') ? qs('tanMode').value : 'cancelled';
    const subWrap = qs('tanSubstituteWrap');
    const protBox = qs('tanProtectBox');
    const subHint = qs('tanSubstituteHintBox');
    const protToggle = qs('tanProtectToggle');

    if (mode === 'substitute') {
      if (subWrap) subWrap.style.display = '';
      if (protBox) protBox.style.display = 'none';
      if (subHint) subHint.style.display = 'flex';
      if (protToggle) protToggle.checked = false;
    } else {
      if (subWrap) subWrap.style.display = 'none';
      if (protBox) protBox.style.display = '';
      if (subHint) subHint.style.display = 'none';
    }

    // Inline warning if real student records already exist on selected date
    const warnBox = qs('tanExistingWarnBox');
    const warnTxt = qs('tanExistingWarnText');
    const dateVal = qs('tanDate') ? qs('tanDate').value : '';
    const editId  = qs('tanEditingId') ? qs('tanEditingId').value : '';
    const protectOn = mode !== 'substitute' && Boolean(protToggle && protToggle.checked);

    if (warnBox && warnTxt) {
      if (protectOn && dateVal && typeof getExistingRecordsForDate === 'function') {
        const existing = getExistingRecordsForDate(classId, dateVal, editId);
        if (existing.length > 0) {
          warnTxt.textContent = isAr
            ? `تنبيه: يوجد حالياً ${existing.length} سجل حضور/تلاوة محفوظ لهذا التاريخ. سيتم الحفاظ على السجلات الموجودة وعدم استبدالها تلقائياً عند الحفظ.`
            : `Note: ${existing.length} student record(s) already exist for this date. Existing records will be safely preserved unless you explicitly confirm otherwise.`;
          warnBox.style.display = 'flex';
        } else {
          warnBox.style.display = 'none';
        }
      } else {
        warnBox.style.display = 'none';
      }
    }
  }

  function renderTanPreview() {
    const TA = window.TahfidhTeacherAbsence;
    if (!TA) return;
    syncTanModeAndWarnings();
    const payload = readTanComposerPayload();
    const cardWrap = qs('tanCardPreviewWrap');
    const textWrap = qs('tanTextPreviewWrap');

    if (cardWrap) {
      cardWrap.innerHTML = TA.renderOfficialAbsenceCardHtml(payload);
      cardWrap.style.display = _tanState.previewMode === 'card' ? 'block' : 'none';
    }
    if (textWrap) {
      textWrap.textContent = TA.buildOfficialAbsenceText(payload);
      textWrap.setAttribute('dir', payload.lang === 'en' ? 'ltr' : 'rtl');
      textWrap.style.display = _tanState.previewMode === 'text' ? 'block' : 'none';
    }

    document.querySelectorAll('#tanLangGroup [data-tan-lang]').forEach(btn => {
      const active = btn.dataset.tanLang === _tanState.lang;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    document.querySelectorAll('#tanPreviewModeGroup [data-tan-preview]').forEach(btn => {
      const active = btn.dataset.tanPreview === _tanState.previewMode;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });
  }

  async function openTeacherAbsenceComposer(existingNotice, prefillDate) {
    const TA = window.TahfidhTeacherAbsence;
    const modal = qs('teacherAbsenceModal');
    if (!TA || !modal) return;

    halaqah = getHalaqahById(classId) || halaqah;
    _tanState.logoUrl = await resolveNoticeLogoUrl(halaqah);
    _tanState.previewMode = 'card';

    const todayStr = getNowInTimezone(halaqah.timezone).dateStr;
    const notice = existingNotice || null;

    _tanState.lang = (notice && notice.lang) || (isAr ? 'ar' : 'en');
    _tanState.userEditedNote = Boolean(notice && notice.note);

    if (qs('tanEditingId')) qs('tanEditingId').value = notice ? notice.id : '';
    if (qs('tanDate')) qs('tanDate').value = (notice && notice.date) || prefillDate || todayStr;
    if (qs('tanMode')) qs('tanMode').value = (notice && notice.mode) || 'cancelled';
    if (qs('tanSubstituteName')) qs('tanSubstituteName').value = (notice && notice.substituteName) || '';
    if (qs('tanProtectToggle')) qs('tanProtectToggle').checked = notice ? Boolean(notice.protectAttendance) : true;
    if (qs('tanIncludeHijri')) qs('tanIncludeHijri').checked = true;
    if (qs('tanNote')) qs('tanNote').value = (notice && notice.note) || TA.getDefaultAbsenceNote(_tanState.lang, (notice && notice.mode) || 'cancelled');
    if (qs('tanDeleteBtn')) qs('tanDeleteBtn').style.display = notice ? 'inline-flex' : 'none';
    if (qs('tanCopyImgBtn')) qs('tanCopyImgBtn').style.display = TA.supportsCopyImage() ? 'inline-flex' : 'none';

    renderTanPreview();
    modal.classList.add('show');
    if (typeof hydrateIcons === 'function') hydrateIcons(modal);
  }

  async function persistTeacherAbsenceFromComposer(showSuccessToast) {
    const payload = readTanComposerPayload();
    if (!payload.date) {
      showToast(isAr ? 'يرجى اختيار تاريخ الجلسة' : 'Please select the session date', 'warn');
      return null;
    }

    let existingStrategy = 'skip';
    if (payload.protectAttendance && typeof getExistingRecordsForDate === 'function') {
      const existing = getExistingRecordsForDate(classId, payload.date, payload.id);
      if (existing.length > 0) {
        const keepConfirmed = await showConfirm(
          isAr
            ? `يوجد ${existing.length} طالب لديهم سجلات محفوظة في هذا التاريخ. سيتم الاحتفاظ بسجلاتهم وعدم تعديلها، وعذر بقية الطلاب فقط. هل تريد المتابعة؟`
            : `${existing.length} student(s) already have saved records on this date. Their existing records will be preserved untouched, and only remaining students will be marked excused. Continue?`,
          {
            title: isAr ? 'حماية السجلات الموجودة' : 'Existing Records Found',
            confirmText: isAr ? 'حفظ مع الإبقاء على السجلات' : 'Save & Keep Existing',
            cancelText: isAr ? 'إلغاء' : 'Cancel'
          }
        );
        if (!keepConfirmed) return null;
        existingStrategy = 'skip';
      }
    }

    const res = saveTeacherAbsenceNotice(classId, payload, { existingStrategy });
    if (!res || !res.ok) {
      showToast(isAr ? 'تعذّر حفظ إشعار الاعتذار' : 'Could not save absence notice', 'error');
      return null;
    }

    if (qs('tanEditingId')) qs('tanEditingId').value = res.notice.id;
    if (qs('tanDeleteBtn')) qs('tanDeleteBtn').style.display = 'inline-flex';
    renderTeacherAbsenceList();
    renderTanPreview();

    if (showSuccessToast) {
      let msg;
      if (res.notice.protectAttendance) {
        msg = res.skippedCount > 0
          ? (isAr
              ? `تم حفظ الإشعار وحماية ${res.protectedCount} طالب (مع الإبقاء على ${res.skippedCount} سجل سابق)`
              : `Notice saved: ${res.protectedCount} student(s) excused (${res.skippedCount} existing record(s) kept)`)
          : (isAr
              ? `تم حفظ إشعار الاعتذار وعذر ${res.protectedCount} طالب دون غياب`
              : `Absence notice saved: ${res.protectedCount} student(s) excused (0 absences)`);
      } else {
        msg = isAr ? 'تم حفظ الإشعار مع إبقاء تسجيل الحضور المعتاد' : 'Notice saved with normal attendance taking';
      }
      showToast(msg, 'ok', 4200);
    }
    return res;
  }

  (function bindTeacherAbsenceEvents() {
    const newBtn = qs('openNewTeacherAbsenceBtn');
    if (newBtn) newBtn.onclick = () => openTeacherAbsenceComposer(null);

    const closeBtn = qs('teacherAbsenceCloseBtn');
    if (closeBtn) closeBtn.onclick = closeTeacherAbsenceModal;

    const listEl = qs('teacherAbsenceList');
    if (listEl) {
      listEl.addEventListener('click', async function(e) {
        const btn = e.target.closest('[data-tan-action]');
        if (!btn) return;
        const action = btn.dataset.tanAction;
        const id = btn.dataset.tanId;
        halaqah = getHalaqahById(classId) || halaqah;
        const notices = typeof getClassTeacherAbsences === 'function' ? getClassTeacherAbsences(halaqah) : [];
        const target = notices.find(x => x.id === id);
        if (!target) return;

        if (action === 'open') {
          openTeacherAbsenceComposer(target);
        } else if (action === 'delete') {
          const ok = await showConfirm(
            isAr
              ? 'سيتم حذف إشعار الاعتذار وإزالة علامة اعتذار المعلم التلقائية لهذا التاريخ دون المساس بأي سجلات أخرى. هل تريد المتابعة؟'
              : 'This will remove the absence notice and undo only the auto-created Teacher Absence markers for this date without touching unrelated records. Continue?',
            {
              title: isAr ? 'حذف إشعار الاعتذار' : 'Delete Absence Notice',
              confirmText: isAr ? 'حذف وإلغاء الحماية' : 'Delete & Undo',
              cancelText: isAr ? 'إلغاء' : 'Cancel',
              danger: true
            }
          );
          if (!ok) return;
          deleteTeacherAbsenceNotice(classId, id);
          renderTeacherAbsenceList();
          showToast(isAr ? 'تم حذف الإشعار واستعادة التاريخ للتعديل' : 'Notice removed and date restored', 'ok');
        }
      });
    }

    const langGroup = qs('tanLangGroup');
    if (langGroup) {
      langGroup.addEventListener('click', function(e) {
        const btn = e.target.closest('[data-tan-lang]');
        if (!btn || !window.TahfidhTeacherAbsence) return;
        _tanState.lang = btn.dataset.tanLang;
        if (!_tanState.userEditedNote && qs('tanNote')) {
          qs('tanNote').value = window.TahfidhTeacherAbsence.getDefaultAbsenceNote(_tanState.lang, qs('tanMode')?.value || 'cancelled');
        }
        renderTanPreview();
      });
    }

    const previewGroup = qs('tanPreviewModeGroup');
    if (previewGroup) {
      previewGroup.addEventListener('click', function(e) {
        const btn = e.target.closest('[data-tan-preview]');
        if (!btn) return;
        _tanState.previewMode = btn.dataset.tanPreview;
        renderTanPreview();
      });
    }

    if (qs('tanMode')) {
      qs('tanMode').onchange = function() {
        const nextMode = this.value;
        if (qs('tanProtectToggle')) {
          qs('tanProtectToggle').checked = (nextMode === 'cancelled' || nextMode === 'self_study');
        }
        if (!_tanState.userEditedNote && qs('tanNote') && window.TahfidhTeacherAbsence) {
          qs('tanNote').value = window.TahfidhTeacherAbsence.getDefaultAbsenceNote(_tanState.lang, nextMode);
        }
        renderTanPreview();
      };
    }

    ['tanDate', 'tanSubstituteName', 'tanProtectToggle', 'tanIncludeHijri'].forEach(id => {
      const el = qs(id);
      if (!el) return;
      el.addEventListener('input', renderTanPreview);
      el.addEventListener('change', renderTanPreview);
    });

    if (qs('tanNote')) {
      qs('tanNote').addEventListener('input', function() {
        _tanState.userEditedNote = true;
        renderTanPreview();
      });
    }

    if (qs('tanSaveBtn')) {
      qs('tanSaveBtn').onclick = () => persistTeacherAbsenceFromComposer(true);
    }

    if (qs('tanDeleteBtn')) {
      qs('tanDeleteBtn').onclick = async function() {
        const editId = (qs('tanEditingId')?.value || '').trim();
        if (!editId) return;
        const ok = await showConfirm(
          isAr
            ? 'هل تريد حذف إشعار الاعتذار وإزالة علامة اعتذار المعلم لهذا التاريخ؟'
            : 'Delete this absence notice and remove its auto-created Teacher Absence markers?',
          {
            title: isAr ? 'حذف إشعار الاعتذار' : 'Delete Absence Notice',
            confirmText: isAr ? 'حذف وإلغاء الحماية' : 'Delete & Undo',
            cancelText: isAr ? 'إلغاء' : 'Cancel',
            danger: true
          }
        );
        if (!ok) return;
        deleteTeacherAbsenceNotice(classId, editId);
        closeTeacherAbsenceModal();
        renderTeacherAbsenceList();
        showToast(isAr ? 'تم حذف الإشعار واستعادة التاريخ' : 'Notice removed and date restored', 'ok');
      };
    }

    async function runTanBusy(btn, fn) {
      if (!btn || btn.disabled) return;
      btn.disabled = true;
      btn.setAttribute('aria-busy', 'true');
      try {
        // Auto-save notice if not saved yet before sharing/downloading
        const saved = await persistTeacherAbsenceFromComposer(false);
        if (!saved) return;
        await fn(readTanComposerPayload());
      } catch (err) {
        console.error('[TeacherAbsence] action failed:', err);
        showToast(isAr ? 'تعذّر إتمام الإجراء' : 'Action failed', 'error');
      } finally {
        btn.disabled = false;
        btn.removeAttribute('aria-busy');
      }
    }

    if (qs('tanSharePicBtn')) {
      qs('tanSharePicBtn').onclick = function() {
        runTanBusy(this, async payload => {
          const res = await window.TahfidhTeacherAbsence.shareAbsencePicture(payload);
          if (res && res.method === 'download-fallback') {
            showToast(isAr ? 'تم تحميل صورة الإشعار للمشاركة' : 'Notice picture downloaded for sharing', 'ok', 4000);
          } else if (res && res.ok) {
            showToast(isAr ? 'تمت مشاركة صورة الإشعار' : 'Notice picture shared', 'ok');
          }
        });
      };
    }
    if (qs('tanDownloadPngBtn')) {
      qs('tanDownloadPngBtn').onclick = function() {
        runTanBusy(this, async payload => {
          const res = await window.TahfidhTeacherAbsence.downloadAbsencePng(payload);
          if (res && res.ok) showToast(isAr ? 'تم تحميل الإشعار بصيغة PNG' : 'PNG absence notice downloaded', 'ok');
        });
      };
    }
    if (qs('tanCopyImgBtn')) {
      qs('tanCopyImgBtn').onclick = function() {
        runTanBusy(this, async payload => {
          const res = await window.TahfidhTeacherAbsence.copyAbsenceImageToClipboard(payload);
          if (res && res.ok) showToast(isAr ? 'تم نسخ صورة الإشعار' : 'Notice image copied', 'ok');
          else {
            await window.TahfidhTeacherAbsence.downloadAbsencePng(payload);
            showToast(isAr ? 'تم تحميل صورة الإشعار كبديل' : 'Notice PNG downloaded as fallback', 'info');
          }
        });
      };
    }
    if (qs('tanShareTextBtn')) {
      qs('tanShareTextBtn').onclick = function() {
        runTanBusy(this, async payload => {
          const res = await window.TahfidhTeacherAbsence.shareAbsenceText(payload);
          if (res && res.method === 'clipboard' && res.ok) showToast(isAr ? 'تم نسخ نص الإشعار للمشاركة' : 'Notice text copied for sharing', 'ok');
          else if (res && res.ok) showToast(isAr ? 'تمت مشاركة نص الإشعار' : 'Notice text shared', 'ok');
        });
      };
    }
    if (qs('tanCopyTextBtn')) {
      qs('tanCopyTextBtn').onclick = function() {
        runTanBusy(this, async payload => {
          const text = window.TahfidhTeacherAbsence.buildOfficialAbsenceText(payload);
          if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(text);
            showToast(isAr ? 'تم نسخ نص إشعار الاعتذار الرسمي' : 'Official absence notice text copied', 'ok');
          }
        });
      };
    }
  })();

  // Init
  renderHolidaysList();
  renderTeacherAbsenceList();
  renderWeekendDays();
  initNotificationDiagnostics();

  // Deep-link from Daily Record / Class banner: ?openAbsenceNoticeId=... or ?openAbsenceDate=...
  const deepNoticeId = getQueryParam('openAbsenceNoticeId');
  const deepNoticeDate = getQueryParam('openAbsenceDate');
  if (deepNoticeId || deepNoticeDate) {
    const notices = typeof getClassTeacherAbsences === 'function' ? getClassTeacherAbsences(halaqah) : [];
    const matched = deepNoticeId
      ? notices.find(n => n.id === deepNoticeId)
      : notices.find(n => n.date === deepNoticeDate);
    setTimeout(() => openTeacherAbsenceComposer(matched || null, deepNoticeDate || ''), 120);
  }
})();
