// js/settings.js

// ── Backend API URL (same-origin for Vercel, Render, & localhost)
const API_BASE = '';

function doImport() {
  const file = qs('importFile').files[0];
  if (!file) { showToast(t('selectFile'), 'warn'); return; }
  const reader = new FileReader();
  reader.onload = e => {
    if (importDB(e.target.result)) {
      showToast(t('importSuccess'), 'ok', 1800);
      setTimeout(() => location.reload(), 900);
    } else {
      showToast(t('importFail'), 'error');
    }
  };
  reader.readAsText(file);
}

async function clearAllData() {
  const isAr = getLang() !== 'en';
  const confirmed = await showConfirm(t('clearConfirm'), {
    title: isAr ? 'مسح جميع البيانات' : 'Clear All Data',
    confirmText: isAr ? 'مسح نهائي' : 'Delete All',
    cancelText: isAr ? 'إلغاء' : 'Cancel',
    danger: true
  });
  if (confirmed) {
    dbClearAll();
    showToast(t('clearDone'), 'ok', 1600);
    setTimeout(() => { location.href = 'index.html'; }, 800);
  }
}

async function shareApp() {
  const url  = window.location.origin + window.location.pathname.replace(/\/[^/]*$/, '/');
  const data = {
    title: 'Tahfidh Tracker | تتبع التحفيظ',
    text:  'تطبيق إدارة حلقات التحفيظ – Tahfidh Tracker',
    url
  };
  if (navigator.share) {
    try { await navigator.share(data); } catch (_) {}
  } else if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(url)
      .then(() => showToast(t('shareCopied'), 'ok'))
      .catch(() => showToast(url, 'info', 6000));
  } else {
    showToast(url, 'info', 6000);
  }
}

async function sendContactMessage() {
  const name    = qs('contactTeacherName')?.value?.trim() || t('notMentioned');
  const email   = qs('contactEmail')?.value?.trim() || '';
  const subject = qs('contactSubject')?.value || 'عام / General';
  const message = qs('contactMessage')?.value?.trim() || '';

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!email || !emailRegex.test(email)) {
    showToast(t('invalidEmail'), 'warn');
    qs('contactEmail')?.focus();
    return;
  }

  if (!message) {
    showToast(t('pleaseWriteMessage'), 'warn');
    qs('contactMessage')?.focus();
    return;
  }

  const btn = qs('contactSubmitBtn');
  const btnLabel = btn ? btn.querySelector('span') : null;
  const originalText = btnLabel ? btnLabel.textContent : (btn ? btn.textContent : '');
  if (btn) {
    btn.disabled = true;
    btn.classList.add('is-loading');
    btn.setAttribute('aria-busy', 'true');
    if (btnLabel) btnLabel.textContent = t('contactSending');
    else btn.textContent = t('contactSending');
  }

  try {
    const res = await fetch(`${API_BASE}/api/send-contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name,
        email,
        subject,
        message,
        timestamp: new Date().toLocaleString(getLang() === 'ar' ? 'ar-SA' : 'en-GB', { timeZone: 'Asia/Riyadh' })
      })
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) {
      throw new Error(data.error || 'Failed to send');
    }

    showToast(t('contactSentSuccess'), 'ok');
    if (qs('contactMessage')) qs('contactMessage').value = '';
  } catch (err) {
    console.error('[send-contact]', err);
    const isAr = getLang() !== 'en';
    const shouldFallback = await showConfirm(
      t('contactSendError') + '\n\n' +
      (isAr ? 'هل تود فتح تطبيق البريد لإرسالها كبديل؟' : 'Would you like to open your email client as fallback?'),
      {
        title: isAr ? 'تعذّر الإرسال المباشر' : 'Direct Send Failed',
        confirmText: isAr ? 'فتح البريد' : 'Open Email',
        cancelText: isAr ? 'إلغاء' : 'Cancel'
      }
    );
    if (shouldFallback) {
      const mailSubject = encodeURIComponent("Tahfidh Tracker – " + subject);
      const body = encodeURIComponent(
        t('teacherNameEmail') + ": " + name + "\n" +
        "Email: " + email + "\n\n" +
        t('messageEmail') + ":\n" + message + "\n\n" +
        "— " + t('sentFromApp')
      );
      window.location.href = "mailto:markazalhudaa143@gmail.com?subject=" + mailSubject + "&body=" + body;
    }
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.classList.remove('is-loading');
      btn.removeAttribute('aria-busy');
      if (btnLabel) btnLabel.textContent = originalText;
      else btn.textContent = originalText;
    }
  }
}

/* =========================
   Rate Us
   ========================= */
const FEEDBACK_QUEUE_KEY = "tt_feedback_queue_v1";
var selectedStars    = 0;

function setTextSafe(id, text) {
  const el = qs(id);
  if (el) el.textContent = text;
}

function openRateModal()      { syncRateUIText(); qs('rateModal')?.classList.add('show'); }
function closeRateModal()     { qs('rateModal')?.classList.remove('show'); }
function closeThankYouModal() { qs('thankYouModal')?.classList.remove('show'); }

function openThankYouModal(stars) {
  syncThankYouText();
  const el = qs('thankYouStars');
  if (el) {
    const count = Math.min(5, Math.max(1, stars || 5));
    const starSvg = typeof ttIcon === 'function' ? ttIcon('star-filled', { size: 22 }) : '';
    el.innerHTML = `<span style="display:inline-flex; align-items:center; gap:4px; color:var(--color-secondary);">${starSvg.repeat(count)}</span>`;
  }
  qs('thankYouModal')?.classList.add('show');
}

function resetRateForm() {
  selectedStars = 0;
  updateStarsUI();
  if (qs('rateName'))    qs('rateName').value    = "";
  if (qs('rateMessage')) qs('rateMessage').value = "";
}

function updateStarsUI() {
  document.querySelectorAll("#starContainer .tt-star").forEach(btn => {
    const active = Number(btn.dataset.value) <= selectedStars;
    btn.classList.toggle("active", active);
    if (typeof ttIcon === 'function') {
      btn.innerHTML = ttIcon(active ? 'star-filled' : 'star', { size: 22 });
      btn.style.color = active ? 'var(--color-secondary)' : 'var(--text-muted)';
    }
  });
}

function loadFeedbackQueue() {
  try { return JSON.parse(localStorage.getItem(FEEDBACK_QUEUE_KEY) || '[]'); }
  catch { return []; }
}
function saveFeedbackQueue(items) { localStorage.setItem(FEEDBACK_QUEUE_KEY, JSON.stringify(items)); }
function enqueueFeedback(item) { const q = loadFeedbackQueue(); q.push(item); saveFeedbackQueue(q); }

async function sendFeedbackToBackend(payload) {
  const res = await fetch(`${API_BASE}/api/send-rating`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      rating: payload.rating,
      comment: payload.comment,
      timestamp: payload.timestamp
    })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) {
    throw new Error(data.error || "feedback_failed");
  }
}

async function flushFeedbackQueue() {
  if (!navigator.onLine) return;
  const q = loadFeedbackQueue();
  if (!q.length) return;
  const remaining = [];
  for (const item of q) {
    try { await sendFeedbackToBackend(item); }
    catch { remaining.push(item); }
  }
  saveFeedbackQueue(remaining);
}

window.addEventListener("online", () => flushFeedbackQueue().catch(() => {}));

function syncRateUIText() {
  setTextSafe("rateCardTitle",    t("rateCardTitle"));
  setTextSafe("rateCardSubtitle", t("rateCardSubtitle"));
  setTextSafe("rateModalTitle",   t("rateModalTitle"));
  const nameInput = qs("rateName");
  const msgInput  = qs("rateMessage");
  if (nameInput) nameInput.placeholder = t("rateNamePh");
  if (msgInput)  msgInput.placeholder  = t("rateMsgPh");
  setTextSafe("rateCancelBtn",  t("cancel"));
  setTextSafe("rateSubmitBtn",  t("send"));
}

function syncThankYouText() {
  setTextSafe("thankYouTitle",    t("thankTitle"));
  setTextSafe("thankYouMessage",  t("thankMsg"));
  setTextSafe("thankYouCloseBtn", t("ok"));
}

async function submitRating() {
  if (!selectedStars) { showToast(t("selectRating"), 'warn'); return; }
  const submitBtn = qs("rateSubmitBtn");
  const originalLabel = submitBtn ? submitBtn.textContent : '';
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.classList.add('is-loading');
    submitBtn.setAttribute('aria-busy', 'true');
    submitBtn.textContent = t('contactSending');
  }

  const starsToShow = selectedStars;
  const name    = qs("rateName")?.value?.trim()    || "";
  const message = qs("rateMessage")?.value?.trim() || "";
  const payload = {
    rating:    starsToShow,
    comment:   [name, message].filter(Boolean).join("\n") || "",
    timestamp: new Date().toLocaleString('en-GB', { timeZone: 'Asia/Riyadh', hour12: false }),
    createdAt: new Date().toISOString()
  };

  try {
    enqueueFeedback(payload);
    await flushFeedbackQueue().catch(() => {});
    closeRateModal();
    openThankYouModal(starsToShow);
    resetRateForm();
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.classList.remove('is-loading');
      submitBtn.removeAttribute('aria-busy');
      submitBtn.textContent = originalLabel || t("send");
    }
  }
}

(function initRateUs() {
  syncRateUIText();
  flushFeedbackQueue().catch(() => {});

  qs("rateModal")?.addEventListener("click", e => {
    if (e.target === qs("rateModal")) closeRateModal();
  });
  qs("rateCloseBtn")?.addEventListener("click", closeRateModal);
  qs("rateCancelBtn")?.addEventListener("click", closeRateModal);

  document.querySelectorAll("#starContainer .tt-star").forEach(btn => {
    btn.addEventListener("click", () => {
      selectedStars = Number(btn.dataset.value);
      updateStarsUI();
    });
  });

  qs("rateSubmitBtn")?.addEventListener("click", submitRating);
  qs("thankYouCloseBtn")?.addEventListener("click", closeThankYouModal);
  qs("thankYouModal")?.addEventListener("click", e => {
    if (e.target === qs("thankYouModal")) closeThankYouModal();
  });
})();

function handleSettingsHash(hash) {
  const h = hash || window.location.hash;
  if (h === '#rate') {
    setTimeout(function() {
      const el = document.getElementById('rate');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setTimeout(openRateModal, 500);
    }, 220);
  }
}

window.handleSettingsHash = handleSettingsHash;
window.onSettingsTabActive = function(hash) {
  if (typeof initTheme === 'function') initTheme();
  syncRateUIText();
  syncThankYouText();
  if (typeof syncPinLockUI === 'function') syncPinLockUI();
  if (typeof syncJuzOrderUI === 'function') syncJuzOrderUI();
  if (hash) handleSettingsHash(hash);
};

/* =========================
   Optional 4-Digit App PIN Lock
   ========================= */
var _pinModalMode = 'enable'; // 'enable' | 'change' | 'disable'

function syncPinLockUI() {
  if (!window.TahfidhPinLock) return;
  const enabled = window.TahfidhPinLock.isEnabled();
  const toggle  = qs('pinLockToggle');
  const actions = qs('pinLockActions');
  const status  = qs('pinLockStatus');
  if (toggle)  toggle.checked = enabled;
  if (actions) actions.style.display = enabled ? 'flex' : 'none';
  if (status) {
    status.textContent = enabled ? t('pinLockEnabledStatus') : t('pinLockDisabledStatus');
  }
}

function openPinSetupModal(mode) {
  _pinModalMode = mode || 'enable';
  const isAr = getLang() !== 'en';
  const modal = qs('pinSetupModal');
  if (!modal) return;

  const titleEl = qs('pinModalTitle');
  const curWrap = qs('pinCurrentWrap');
  const newWrap = qs('pinNewWrap');
  const cfmWrap = qs('pinConfirmWrap');

  if (qs('pinCurrentInput')) qs('pinCurrentInput').value = '';
  if (qs('pinNewInput'))     qs('pinNewInput').value = '';
  if (qs('pinConfirmInput')) qs('pinConfirmInput').value = '';

  if (qs('pinCurrentLabel')) qs('pinCurrentLabel').textContent = isAr ? 'الرمز الحالي (4 أرقام)' : 'Current PIN (4 digits)';
  if (qs('pinNewLabel'))     qs('pinNewLabel').textContent     = isAr ? 'رمز PIN الجديد (4 أرقام)' : 'New PIN (4 digits)';
  if (qs('pinConfirmLabel')) qs('pinConfirmLabel').textContent = isAr ? 'تأكيد رمز PIN' : 'Confirm PIN';

  if (_pinModalMode === 'disable') {
    if (titleEl) titleEl.textContent = isAr ? 'إيقاف قفل التطبيق' : 'Disable App Lock';
    if (curWrap) curWrap.style.display = 'block';
    if (newWrap) newWrap.style.display = 'none';
    if (cfmWrap) cfmWrap.style.display = 'none';
  } else if (_pinModalMode === 'change') {
    if (titleEl) titleEl.textContent = isAr ? 'تغيير رمز PIN' : 'Change PIN';
    if (curWrap) curWrap.style.display = 'block';
    if (newWrap) newWrap.style.display = 'block';
    if (cfmWrap) cfmWrap.style.display = 'block';
  } else {
    if (titleEl) titleEl.textContent = isAr ? 'إعداد رمز PIN (4 أرقام)' : 'Set 4-Digit PIN';
    if (curWrap) curWrap.style.display = 'none';
    if (newWrap) newWrap.style.display = 'block';
    if (cfmWrap) cfmWrap.style.display = 'block';
  }

  modal.classList.add('show');
  setTimeout(function() {
    const firstInput = (_pinModalMode === 'enable') ? qs('pinNewInput') : qs('pinCurrentInput');
    if (firstInput) firstInput.focus();
  }, 40);
}

function closePinSetupModal() {
  qs('pinSetupModal')?.classList.remove('show');
  syncPinLockUI();
}

async function submitPinModal() {
  if (!window.TahfidhPinLock) return;
  const isAr = getLang() !== 'en';
  const curPin = (qs('pinCurrentInput')?.value || '').trim();
  const newPin = (qs('pinNewInput')?.value || '').trim();
  const cfmPin = (qs('pinConfirmInput')?.value || '').trim();

  if (_pinModalMode === 'disable') {
    const res = await window.TahfidhPinLock.disablePin(curPin);
    if (!res.ok) {
      showToast(isAr ? 'رمز PIN الحالي غير صحيح' : 'Current PIN is incorrect', 'error');
      return;
    }
    closePinSetupModal();
    showToast(isAr ? 'تم إيقاف قفل التطبيق' : 'App lock disabled', 'ok');
    return;
  }

  if (_pinModalMode === 'change') {
    const validCur = await window.TahfidhPinLock.verifyPin(curPin);
    if (!validCur) {
      showToast(isAr ? 'رمز PIN الحالي غير صحيح' : 'Current PIN is incorrect', 'error');
      return;
    }
  }

  if (!window.TahfidhPinLock.isValidPinFormat(newPin)) {
    showToast(isAr ? 'يرجى إدخال 4 أرقام فقط' : 'Please enter exactly 4 digits', 'warn');
    return;
  }
  if (newPin !== cfmPin) {
    showToast(isAr ? 'الرمزان غير متطابقين' : 'PINs do not match', 'warn');
    return;
  }

  const saveRes = await window.TahfidhPinLock.setPin(newPin);
  if (!saveRes.ok) {
    showToast(saveRes.error || (isAr ? 'تعذّر حفظ رمز PIN' : 'Could not save PIN'), 'error');
    return;
  }
  closePinSetupModal();
  showToast(
    _pinModalMode === 'change'
      ? (isAr ? 'تم تحديث رمز PIN بنجاح' : 'PIN updated successfully')
      : (isAr ? 'تم تفعيل قفل التطبيق بنجاح' : 'App PIN lock enabled'),
    'ok'
  );
}

(function initPinLockSettings() {
  syncPinLockUI();

  qs('pinLockToggle')?.addEventListener('change', function() {
    if (!window.TahfidhPinLock) return;
    if (this.checked) {
      openPinSetupModal('enable');
    } else {
      openPinSetupModal('disable');
    }
  });

  qs('changePinBtn')?.addEventListener('click', function() {
    openPinSetupModal('change');
  });

  qs('lockNowBtn')?.addEventListener('click', function() {
    if (window.TahfidhPinLock) window.TahfidhPinLock.lockNow();
  });

  qs('pinModalCloseBtn')?.addEventListener('click', closePinSetupModal);
  qs('pinModalCancelBtn')?.addEventListener('click', closePinSetupModal);
  qs('pinModalSaveBtn')?.addEventListener('click', submitPinModal);
  qs('pinSetupModal')?.addEventListener('click', function(e) {
    if (e.target === qs('pinSetupModal')) closePinSetupModal();
  });
})();

/* =========================
   Juz Numbering Order Setting
   ========================= */
function syncJuzOrderUI() {
  const cur = typeof getEffectiveJuzNumberingOrder === 'function' ? getEffectiveJuzNumberingOrder() : 'standard';
  document.querySelectorAll('[data-juz-order]').forEach(function(btn) {
    const active = btn.dataset.juzOrder === cur;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
}

(function initJuzOrderSettings() {
  syncJuzOrderUI();
  document.querySelectorAll('[data-juz-order]').forEach(function(btn) {
    btn.addEventListener('click', function() {
      const order = btn.dataset.juzOrder;
      if (typeof setJuzNumberingOrder === 'function' && setJuzNumberingOrder(order)) {
        syncJuzOrderUI();
        const isAr = getLang() !== 'en';
        showToast(
          order === 'reverse'
            ? (isAr ? 'تم اختيار الترتيب العكسي (الجزء 1 = عمّ)' : "Set to Reverse Order (Juz 1 = 'Amma)")
            : (isAr ? 'تم اختيار الترتيب العادي (الجزء 1 = الم)' : 'Set to Standard Order (Juz 1 = Al-Baqarah)'),
          'ok'
        );
      }
    });
  });
})();

// Handle direct navigation to settings.html#rate
handleSettingsHash(window.location.hash);