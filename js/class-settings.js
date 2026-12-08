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
            <button type="button" class="btn btn-secondary" style="padding:0.4rem 0.6rem;" data-h-action="edit" data-h-id="${safeId}" title="Edit">
              <img src="icons/edit icon.svg" style="width:15px; height:15px;" alt="">
            </button>
            <button type="button" class="btn btn-danger-soft" style="padding:0.4rem 0.6rem;" data-h-action="delete" data-h-id="${safeId}" title="Delete">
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
      alert(isAr ? 'يرجى تحديد تاريخ البداية والنهاية' : 'Please choose both start and end dates');
      return;
    }
    if (startDate > endDate) {
      alert(isAr ? 'تاريخ البداية يجب أن يكون قبل أو يساوي تاريخ النهاية' : 'Start date must be on or before end date');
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

  qs('holidaysList').addEventListener('click', function(e) {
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
      if (!confirm(isAr ? 'حذف هذه الإجازة؟' : 'Delete this holiday?')) return;
      halaqah.holidays = holidays.filter(h => h.id !== id);
      saveClass(halaqah);
      if (qs('editingHolidayId').value === id) resetHolidayForm();
      renderHolidaysList();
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
    const timeVal   = qs('reminderTime').value || '16:00';
    const tzVal     = (qs('classTimezone').value || '').trim() || detectedTz;
    const cutoffVal = qs('autoAbsentCutoff').value || '23:59';

    halaqah.reminderTime     = timeVal;
    halaqah.timezone         = tzVal;
    halaqah.autoAbsentCutoff = cutoffVal;
    halaqah.weekendDays      = selectedWeekends.slice();
    // Keep classDays in sync (every day not in weekendDays)
    halaqah.classDays        = SCHEDULE_DAY_KEYS.filter(d => !selectedWeekends.includes(d));
    return saveClass(halaqah);
  }

  qs('saveScheduleBtn').onclick = async function() {
    if (!saveScheduleFields()) return;
    showPushStatus(isAr ? '✅ تم حفظ جدول الحلقة بنجاح' : '✅ Class schedule saved', 'ok');
    await syncPushScheduleIfEnabled();
  };

  // ── 3. Web Push Subscription Management ──────────────────────────────────
  function showPushStatus(msg, tone) {
    const el = qs('pushStatusPill');
    if (!el) return;
    el.textContent = msg;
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

  function urlBase64ToUint8Array(base64String) {
    const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
    const base64  = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
    const rawData = atob(base64);
    const output  = new Uint8Array(rawData.length);
    for (let i = 0; i < rawData.length; ++i) output[i] = rawData.charCodeAt(i);
    return output;
  }

  async function syncPushScheduleToServer(subscription) {
    halaqah = getHalaqahById(classId) || halaqah;
    const res = await fetch('/api/push-subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        subscription: subscription.toJSON ? subscription.toJSON() : subscription,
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
    return data;
  }

  async function syncPushScheduleIfEnabled() {
    halaqah = getHalaqahById(classId) || halaqah;
    if (!halaqah.remindersEnabled) return;
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) return;
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await syncPushScheduleToServer(sub);
      }
    } catch (_) {}
  }

  qs('remindersToggle').onchange = async function() {
    const enabled = this.checked;
    saveScheduleFields();

    if (!enabled) {
      halaqah = getHalaqahById(classId) || halaqah;
      halaqah.remindersEnabled = false;
      saveClass(halaqah);
      try {
        if ('serviceWorker' in navigator && 'PushManager' in window) {
          const reg = await navigator.serviceWorker.ready;
          const sub = await reg.pushManager.getSubscription();
          if (sub) {
            await fetch('/api/push-subscribe', {
              method: 'DELETE',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ endpoint: sub.endpoint, classId })
            }).catch(() => {});
          }
        }
      } catch (_) {}
      showPushStatus(isAr ? 'تم إيقاف تنبيهات الحلقة' : 'Class reminders disabled', 'warn');
      return;
    }

    // Request browser notification permission
    if (!('Notification' in window) || !('serviceWorker' in navigator)) {
      this.checked = false;
      showPushStatus(
        isAr ? 'متصفحك لا يدعم إشعارات الويب (على iPhone ثبّت التطبيق على الشاشة الرئيسية أولاً)' : 'Web Push is not supported in this browser (on iOS, add to Home Screen first)',
        'error'
      );
      return;
    }

    const perm = await Notification.requestPermission();
    if (perm !== 'granted') {
      this.checked = false;
      showPushStatus(
        isAr ? 'تم رفض إذن الإشعارات. فعّله من إعدادات المتصفح.' : 'Notification permission denied. Please enable it in browser settings.',
        'error'
      );
      return;
    }

    // Check VAPID configuration from backend
    try {
      const cfgRes  = await fetch('/api/push-config');
      const cfgData = await cfgRes.json().catch(() => ({}));
      if (!cfgRes.ok || !cfgData.configured || !cfgData.publicKey) {
        halaqah = getHalaqahById(classId) || halaqah;
        halaqah.remindersEnabled = true;
        saveClass(halaqah);
        showPushStatus(
          isAr
            ? 'تم حفظ تفضيل التنبيهات محلياً. لتفعيل الإشعارات في الخلفية أضف مفاتيح VAPID على الخادم.'
            : 'Reminder schedule saved. Configure VAPID_PUBLIC_KEY & VAPID_PRIVATE_KEY on the server to deliver background Web Push.',
          'warn'
        );
        return;
      }

      if (!('PushManager' in window)) {
        throw new Error('PushManager unavailable');
      }

      const reg = await navigator.serviceWorker.ready;
      let sub   = await reg.pushManager.getSubscription();
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly:      true,
          applicationServerKey: urlBase64ToUint8Array(cfgData.publicKey)
        });
      }

      await syncPushScheduleToServer(sub);

      halaqah = getHalaqahById(classId) || halaqah;
      halaqah.remindersEnabled = true;
      saveClass(halaqah);

      showPushStatus(
        isAr
          ? `✅ تم تفعيل تنبيهات الحلقة بنجاح (${halaqah.reminderTime})`
          : `✅ Class reminders active (${halaqah.reminderTime})`,
        'ok'
      );
    } catch (err) {
      console.error('[push]', err);
      this.checked = false;
      showPushStatus(
        isAr ? 'تعذّر تسجيل إشعارات الخلفية: ' + err.message : 'Could not register push subscription: ' + err.message,
        'error'
      );
    }
  };

  // Init
  renderHolidaysList();
  renderWeekendDays();
})();
