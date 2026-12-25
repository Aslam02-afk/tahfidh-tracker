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

function buildStarSvg(filled, size) {
  const s = size || 24;
  const fill = filled ? '#C59B27' : 'none';
  const stroke = filled ? '#C59B27' : 'currentColor';
  return (
    '<svg width="' + s + '" height="' + s + '" viewBox="0 0 24 24" ' +
    'fill="' + fill + '" stroke="' + stroke + '" stroke-width="1.9" ' +
    'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>' +
    '</svg>'
  );
}

function toggleContactSection(forceOpen) {
  const card = qs('contactCard');
  const trigger = qs('contactRowTrigger');
  const body = qs('contactExpandBody');
  if (!card || !trigger || !body) return;
  const currentlyOpen = card.classList.contains('is-expanded');
  const nextOpen = typeof forceOpen === 'boolean' ? forceOpen : !currentlyOpen;
  card.classList.toggle('is-expanded', nextOpen);
  trigger.setAttribute('aria-expanded', nextOpen ? 'true' : 'false');
  body.style.display = nextOpen ? 'block' : 'none';
  if (nextOpen) body.removeAttribute('hidden');
  else body.setAttribute('hidden', '');
}
window.toggleContactSection = toggleContactSection;

function openRateModal()      { syncRateUIText(); updateStarsUI(); qs('rateModal')?.classList.add('show'); }
function closeRateModal()     { qs('rateModal')?.classList.remove('show'); }
function closeThankYouModal() { qs('thankYouModal')?.classList.remove('show'); }

function openThankYouModal(stars) {
  syncThankYouText();
  const el = qs('thankYouStars');
  if (el) {
    const count = Math.min(5, Math.max(1, stars || 5));
    const starSvg = buildStarSvg(true, 22);
    el.innerHTML = `<span style="display:inline-flex; align-items:center; gap:4px; color:#C59B27;">${starSvg.repeat(count)}</span>`;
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
    btn.setAttribute("aria-pressed", active ? "true" : "false");
    btn.innerHTML = buildStarSvg(active, 24);
    btn.style.color = active ? '#C59B27' : 'var(--text-muted)';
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
  if (typeof hydrateIcons === 'function') hydrateIcons(document.getElementById('tab-settings') || document);
  syncRateUIText();
  syncThankYouText();
  updateStarsUI();
  if (typeof syncAppLockUI === 'function') syncAppLockUI();
  if (hash) handleSettingsHash(hash);
};

/* =========================
   Device-Passcode-Only App Lock (Phone Screen Lock / Biometrics)
   ========================= */
function syncAppLockUI() {
  const toggle = qs('appLockToggle');
  const status = qs('appLockStatus');
  const enabled = Boolean(window.TahfidhAppLock && window.TahfidhAppLock.isEnabled());
  if (toggle) toggle.checked = enabled;
  if (status) {
    status.textContent = enabled ? t('appLockActiveDesc') : t('appLockToggleDesc');
  }
}

// ── Madrasa / Center Profile & Teacher Gender Settings ─────────────────────
let _settingsMadrasaLogoData = '';

function syncSettingsTeacherGenderUI() {
  const maleBtn   = qs('settingsTeacherGenderMale');
  const femaleBtn = qs('settingsTeacherGenderFemale');
  const promptEl  = qs('settingsTeacherGenderPrompt');
  if (!maleBtn || !femaleBtn) return;

  const savedRaw = typeof getTeacherGenderPreference === 'function' ? getTeacherGenderPreference() : '';
  const active = savedRaw === 'female' ? 'female' : 'male';
  maleBtn.className   = active === 'male'   ? 'btn btn-primary' : 'btn btn-secondary';
  femaleBtn.className = active === 'female' ? 'btn btn-primary' : 'btn btn-secondary';
  maleBtn.setAttribute('aria-pressed', active === 'male' ? 'true' : 'false');
  femaleBtn.setAttribute('aria-pressed', active === 'female' ? 'true' : 'false');
  if (promptEl) {
    promptEl.style.display = (savedRaw === 'male' || savedRaw === 'female') ? 'none' : 'block';
  }
}

function selectSettingsTeacherGender(val) {
  const clean = val === 'female' ? 'female' : 'male';
  if (typeof setTeacherGenderPreference === 'function') {
    setTeacherGenderPreference(clean, true);
  }
  syncSettingsTeacherGenderUI();
  if (typeof applyLang === 'function') applyLang();
  showToast(t('teacherGenderSavedMsg'), 'ok');
}
window.selectSettingsTeacherGender = selectSettingsTeacherGender;

async function initMadrasaProfileSettings() {
  syncSettingsTeacherGenderUI();
  const nameInput = qs('settingsMadrasaName');
  const imgEl = qs('settingsMadrasaLogoPreview');
  const phEl = qs('settingsMadrasaLogoPlaceholder');
  const clearBtn = qs('settingsMadrasaLogoClearBtn');
  if (!nameInput) return;

  const prof = typeof getMadrasaProfile === 'function' ? getMadrasaProfile() : { name: '', logo: '' };
  nameInput.value = prof.name || '';
  _settingsMadrasaLogoData = prof.logo || '';

  let resolvedLogo = '';
  if (prof.logo) {
    if (typeof TahfidhPhotoStore !== 'undefined' && TahfidhPhotoStore && TahfidhPhotoStore.isIdbRef(prof.logo)) {
      resolvedLogo = await TahfidhPhotoStore.getPhoto(prof.logo).catch(() => '');
    } else if (typeof safePhotoUrl === 'function') {
      resolvedLogo = safePhotoUrl(prof.logo);
    }
  }
  _renderSettingsMadrasaLogo(resolvedLogo);
}

function _renderSettingsMadrasaLogo(url) {
  const imgEl = qs('settingsMadrasaLogoPreview');
  const phEl = qs('settingsMadrasaLogoPlaceholder');
  const clearBtn = qs('settingsMadrasaLogoClearBtn');
  if (!imgEl) return;
  if (url) {
    imgEl.src = url;
    imgEl.style.display = 'block';
    if (phEl) phEl.style.display = 'none';
    if (clearBtn) clearBtn.style.display = 'inline-flex';
  } else {
    imgEl.removeAttribute('src');
    imgEl.style.display = 'none';
    if (phEl) phEl.style.display = 'inline-flex';
    if (clearBtn) clearBtn.style.display = 'none';
  }
}

async function handleSettingsMadrasaLogo(input) {
  const file = input && input.files && input.files[0];
  if (!file) return;
  try {
    const dataUrl = typeof compressImageFile === 'function'
      ? await compressImageFile(file, 640, 0.95, 'image/png')
      : '';
    if (!dataUrl) return;
    _settingsMadrasaLogoData = dataUrl;
    _renderSettingsMadrasaLogo(dataUrl);
  } catch (_) {
    const isAr = getLang() !== 'en';
    showToast(isAr ? 'تعذّر قراءة الصورة. اختر صورة صالحة.' : 'Could not read image. Please pick a valid image file.', 'warn');
  } finally {
    try { input.value = ''; } catch (_) {}
  }
}
window.handleSettingsMadrasaLogo = handleSettingsMadrasaLogo;

function clearSettingsMadrasaLogo() {
  _settingsMadrasaLogoData = '';
  _renderSettingsMadrasaLogo('');
}
window.clearSettingsMadrasaLogo = clearSettingsMadrasaLogo;

function saveSettingsMadrasaProfile() {
  const name = (qs('settingsMadrasaName')?.value || '').trim();
  if (typeof saveMadrasaProfile === 'function') {
    saveMadrasaProfile({ name, logo: _settingsMadrasaLogoData });
  }
  showToast(t('madrasaProfileSavedMsg'), 'ok');
}
window.saveSettingsMadrasaProfile = saveSettingsMadrasaProfile;

(function initDeviceAppLockSettings() {
  updateStarsUI();
  syncAppLockUI();
  initMadrasaProfileSettings();

  const toggle = qs('appLockToggle');
  if (!toggle) return;
  let busy = false;

  toggle.addEventListener('change', async function() {
    if (busy) return;
    const desired = Boolean(this.checked);
    if (!window.TahfidhAppLock) {
      this.checked = false;
      showToast(t('appLockUnavailableMsg'), 'warn');
      return;
    }

    busy = true;
    this.disabled = true;
    try {
      if (desired) {
        const res = await window.TahfidhAppLock.enableAppLock();
        if (!res || !res.ok) {
          this.checked = false;
          if (res && res.reason === 'unavailable') {
            showToast(window.TahfidhAppLock.getUnavailableMessage(), 'warn', 4200);
          } else {
            showToast(t('appLockVerifyRetry'), 'info', 3000);
          }
        } else {
          showToast(t('appLockEnabledToast'), 'ok');
        }
      } else {
        const res = await window.TahfidhAppLock.disableAppLock();
        if (!res || !res.ok) {
          this.checked = true;
          if (res && res.reason === 'unavailable') {
            showToast(window.TahfidhAppLock.getUnavailableMessage(), 'warn', 4200);
          } else {
            showToast(t('appLockVerifyRetry'), 'info', 3000);
          }
        } else {
          showToast(t('appLockDisabledToast'), 'ok');
        }
      }
    } finally {
      busy = false;
      this.disabled = false;
      syncAppLockUI();
    }
  });
})();

// Handle direct navigation to settings.html#rate
handleSettingsHash(window.location.hash);