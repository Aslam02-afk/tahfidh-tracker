// js/settings.js

// ── Backend API URL (same-origin for Vercel, Render, & localhost)
const API_BASE = '';

function doImport() {
  const file = qs('importFile').files[0];
  if (!file) { alert(t('selectFile')); return; }
  const reader = new FileReader();
  reader.onload = e => {
    if (importDB(e.target.result)) {
      alert(t('importSuccess'));
      location.reload();
    } else {
      alert(t('importFail'));
    }
  };
  reader.readAsText(file);
}

function clearAllData() {
  if (confirm(t('clearConfirm'))) {
    dbClearAll();
    alert(t('clearDone'));
    location.href = 'index.html';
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
      .then(() => alert(t('shareCopied')))
      .catch(() => prompt(t('shareBtn'), url));
  } else {
    prompt(t('shareBtn'), url);
  }
}

async function sendContactMessage() {
  const name    = qs('contactTeacherName')?.value?.trim() || t('notMentioned');
  const email   = qs('contactEmail')?.value?.trim() || '';
  const subject = qs('contactSubject')?.value || 'عام / General';
  const message = qs('contactMessage')?.value?.trim() || '';

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!email || !emailRegex.test(email)) {
    alert(t('invalidEmail'));
    qs('contactEmail')?.focus();
    return;
  }

  if (!message) {
    alert(t('pleaseWriteMessage'));
    qs('contactMessage')?.focus();
    return;
  }

  const btn = qs('contactSubmitBtn');
  const btnLabel = btn ? btn.querySelector('span') : null;
  const originalText = btnLabel ? btnLabel.textContent : (btn ? btn.textContent : '');
  if (btn) {
    btn.disabled = true;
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

    alert(t('contactSentSuccess'));
    if (qs('contactMessage')) qs('contactMessage').value = '';
  } catch (err) {
    console.error('[send-contact]', err);
    const shouldFallback = confirm(
      t('contactSendError') + '\n\n' +
      (getLang() === 'ar' ? 'هل تود فتح تطبيق البريد لإرسالها كبديل؟' : 'Would you like to open your email client as fallback?')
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
  if (el) el.textContent = '⭐'.repeat(Math.min(5, Math.max(1, stars || 5)));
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
    btn.textContent = active ? "★" : "☆";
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
  if (!selectedStars) { alert(t("selectRating")); return; }
  const name    = qs("rateName")?.value?.trim()    || "";
  const message = qs("rateMessage")?.value?.trim() || "";
  const payload = {
    rating:    selectedStars,
    comment:   [name, message].filter(Boolean).join("\n") || "",
    timestamp: new Date().toLocaleString('en-GB', { timeZone: 'Asia/Riyadh', hour12: false }),
    createdAt: new Date().toISOString()
  };
  enqueueFeedback(payload);
  closeRateModal();
  openThankYouModal(selectedStars);
  resetRateForm();
  flushFeedbackQueue().catch(() => {});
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
  if (hash) handleSettingsHash(hash);
};

// Handle direct navigation to settings.html#rate
handleSettingsHash(window.location.hash);