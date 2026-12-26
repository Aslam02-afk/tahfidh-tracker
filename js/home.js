// js/home.js

// Display Hijri and Gregorian dates
function initDates() {
  const now = new Date();
  const lang = getLang();
  const locale = lang === 'ar' ? 'ar-SA' : 'en-US';

  const gregorian = new Intl.DateTimeFormat(locale, {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', calendar: 'gregory'
  }).format(now);

  const hijri = typeof formatHijriDate === 'function'
    ? formatHijriDate(now, { lang, includeWeekday: true })
    : '';

  const hijriEl = document.getElementById('hijriDate');
  const gregEl  = document.getElementById('gregorianDate');
  if (hijriEl) hijriEl.textContent = hijri;
  if (gregEl)  gregEl.textContent  = gregorian;

  const wm = document.getElementById('watermark');
  if (wm) {
    wm.textContent = lang === 'en' ? 'Al Hudaa Islamic Program' : 'برنامج الهدى الإسلامي';
  }
}
initDates();

function goToAddClass() {
  location.href = 'add-class.html';
}

function renderClasses() {
  const container = qs('classesContainer');
  if (!container) return;
  const data = dbLoad();
  const today = localDateStr();
  const isAr = getLang() !== 'en';

  if (data.halaqah.length === 0) {
    const emptyQuranSvg = typeof ttIcon === 'function' ? ttIcon('quran', { size: 42 }) : '';
    container.innerHTML = `
      <div class="card" style="text-align:center; padding:2rem; color:var(--text-muted);">
        <div style="margin-bottom:10px; color:var(--text-brand); display:flex; justify-content:center;">${emptyQuranSvg}</div>
        <div style="font-weight:700;">${t('noClassesYet')}</div>
        <div style="font-size:0.85rem; margin-top:6px;">${t('noClassesHint')}</div>
      </div>`;
    return;
  }

  const trashSvg = typeof ttIcon === 'function' ? ttIcon('trash', { size: 22 }) : '';
  const settingsSvg = typeof ttIcon === 'function' ? ttIcon('settings', { size: 22 }) : '';
  const userSvg = typeof ttIcon === 'function' ? ttIcon('user', { size: 24 }) : '';
  const deleteLabel = isAr ? 'حذف' : 'Delete';
  const settingsLabel = t('classSettingsEditSwipe');

  container.innerHTML = data.halaqah.map(h => {
    const students = data.students.filter(s => s.classId === h.id);
    const doneToday = data.records.filter(r => r.classId === h.id && r.date === today).length;
    const pct = students.length ? Math.round(doneToday / students.length * 100) : 0;
    const normalizedCardTheme = typeof normalizeThemeId === 'function' ? normalizeThemeId(h.cardTheme) : 'none';
    const cardAccentCls = normalizedCardTheme !== 'none' ? ` card-accent--${normalizedCardTheme}` : '';
    const nightTimes = { evening: 1, fajr: 1, maghrib: 1, isha: 1 };
    const timeSvg = typeof ttIcon === 'function' ? ttIcon(nightTimes[h.classTime] ? 'moon' : 'sun', { size: 16 }) : '';
    const salahLabel = h.classTime === 'custom' && h.classTimeCustom
      ? h.classTimeCustom
      : (t(h.classTime) !== h.classTime ? t(h.classTime) : '');
    const isTeacherFemale = h.teacherGender === 'female';
    const teacherBorder = isTeacherFemale ? 'var(--female)' : 'var(--brand-gold)';
    const validPhoto = safePhotoUrl(h.teacherPhoto);
    const isIdbPhoto = typeof TahfidhPhotoStore !== 'undefined' && TahfidhPhotoStore && TahfidhPhotoStore.isIdbRef(h.teacherPhoto);
    const loadedTeacherStyle = 'width:100%; height:100%; object-fit:cover; display:block;';
    const photoRefAttr = isIdbPhoto && !validPhoto
      ? ` data-photo-ref="${escapeHtml(h.teacherPhoto)}" data-photo-style-loaded="${escapeHtml(loadedTeacherStyle)}"`
      : '';
    const teacherImgHtml = `
      <div style="width:52px; height:52px; border-radius:50%; border:2px solid ${teacherBorder}; background:var(--bg-subtle); color:${isTeacherFemale ? 'var(--female)' : 'var(--text-brand)'}; display:inline-flex; align-items:center; justify-content:center; flex-shrink:0; overflow:hidden;">
        ${validPhoto
          ? `<img src="${validPhoto}" alt="" style="${loadedTeacherStyle}">`
          : `<span data-photo-placeholder style="display:inline-flex;">${userSvg}</span>${isIdbPhoto ? `<img src="" alt="" style="display:none;"${photoRefAttr}>` : ''}`}
      </div>`;
    const safeId = escapeHtml(h.id);

    return `
      <div class="swipe-class-row" data-class-id="${safeId}">
        <div class="swipe-details-bg" aria-hidden="true">
          <div class="swipe-details-indicator">
            ${settingsSvg}
            <span>${escapeHtml(settingsLabel)}</span>
          </div>
        </div>
        <div class="swipe-delete-bg" aria-hidden="true">
          <div class="swipe-delete-indicator">
            ${trashSvg}
            <span>${escapeHtml(deleteLabel)}</span>
          </div>
        </div>
        <article class="card home-class-card swipe-class-card${cardAccentCls}" style="cursor:pointer; position:relative;" data-action="open-class" data-class-id="${safeId}">
          <div style="display:flex; align-items:flex-start; gap:12px;">
            ${teacherImgHtml}
            <div style="flex:1; min-width:0;">
              <div style="font-size:1.1rem; font-weight:900; overflow-wrap:anywhere;">${escapeHtml(h.name)}</div>
              <div style="margin-top:4px; color:var(--text-muted); font-size:0.9rem;">${escapeHtml(t('teacher'))}: ${escapeHtml(h.teacher || '—')}</div>
              <div style="display:flex; gap:6px; margin-top:6px; align-items:center; color:var(--text-muted);">
                <span style="display:inline-flex;">${timeSvg}</span>
                ${salahLabel ? `<span style="font-size:0.8rem; color:var(--text-muted);">${escapeHtml(salahLabel)}</span>` : ''}
              </div>
            </div>
          </div>
          <div class="home-class-progress">
            <div class="home-class-progress-row">
              <span>${escapeHtml(t('progressToday'))}</span>
              <span class="home-class-progress-count">${doneToday} / ${students.length}</span>
            </div>
            <div style="background:var(--border); border-radius:6px; height:6px; overflow:hidden;">
              <div class="progress-fill" style="width:${pct}%;"></div>
            </div>
          </div>
        </article>
      </div>`;
  }).join('');
  if (typeof TahfidhPhotoStore !== 'undefined' && TahfidhPhotoStore) {
    TahfidhPhotoStore.hydrateDomImages(container);
  }
}

async function confirmDeleteClass(id, name) {
  const h = getHalaqahById(id);
  const label = name !== undefined ? name : (h ? h.name : '');
  const isAr = getLang() !== 'en';
  const confirmed = await showConfirm(t('confirmDeleteClass').replace('$1', label), {
    title: t('confirmDeleteClassTitle'),
    confirmText: isAr ? 'حذف' : 'Delete',
    cancelText: isAr ? 'إلغاء' : 'Cancel',
    danger: true
  });
  if (confirmed) {
    deleteClass(id);
    renderClasses();
    showToast(isAr ? 'تم حذف الحلقة' : 'Class deleted', 'ok');
  }
}

// ── Class Settings & Edit Modal (triggered via swipe-right on class card) ──
let _homeEditPhotoValue = '';
let _homeEditClassId = null;

function closeClassSettingsModal() {
  const modal = document.getElementById('classSettingsEditModal');
  if (modal) modal.classList.remove('show');
  _homeEditClassId = null;
}

function openClassSettingsModal(classId) {
  const h = getHalaqahById(classId);
  if (!h) return;

  _homeEditClassId = h.id;
  const isAr = getLang() !== 'en';
  const encId = encodeURIComponent(h.id);

  let rawTime = h.classTime || 'dhuhr';
  if (rawTime === 'morning') rawTime = 'dhuhr';
  if (rawTime === 'evening') rawTime = 'maghrib';
  const isCustomTime = rawTime === 'custom';

  const validPhoto = safePhotoUrl(h.teacherPhoto);
  const isIdbPhoto = typeof TahfidhPhotoStore !== 'undefined' && TahfidhPhotoStore && TahfidhPhotoStore.isIdbRef(h.teacherPhoto);
  _homeEditPhotoValue = validPhoto || (isIdbPhoto ? h.teacherPhoto : '');

  const settingsSvg = typeof ttIcon === 'function' ? ttIcon('settings', { size: 19 }) : '';
  const closeSvg    = typeof ttIcon === 'function' ? ttIcon('x', { size: 18 }) : '';
  const cameraSvg   = typeof ttIcon === 'function' ? ttIcon('camera', { size: 16 }) : '';
  const trashSvg    = typeof ttIcon === 'function' ? ttIcon('trash', { size: 15 }) : '';
  const saveSvg     = typeof ttIcon === 'function' ? ttIcon('save', { size: 17 }) : '';
  const calSvg      = typeof ttIcon === 'function' ? ttIcon('calendar', { size: 17 }) : '';
  const editSvg     = typeof ttIcon === 'function' ? ttIcon('edit', { size: 17 }) : '';
  const chevSvg     = typeof ttIcon === 'function' ? ttIcon('chevron-right', { size: 16 }) : '';

  let modal = document.getElementById('classSettingsEditModal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'classSettingsEditModal';
    modal.className = 'tt-modal';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.addEventListener('click', function (e) {
      if (e.target === modal) closeClassSettingsModal();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && modal.classList.contains('show')) {
        closeClassSettingsModal();
      }
    });
    document.body.appendChild(modal);
  }

  modal.setAttribute('aria-label', t('classSettingsEditModalTitle'));
  modal.innerHTML = `
    <div class="tt-modal-box home-class-modal-box">
      <div class="home-class-modal-head">
        <div class="home-class-modal-title">
          ${settingsSvg}
          <span>${escapeHtml(t('classSettingsEditModalTitle'))}</span>
        </div>
        <button type="button" class="home-class-modal-close" id="homeEditCloseBtn" aria-label="${escapeHtml(t('cancel'))}">
          ${closeSvg}
        </button>
      </div>

      <div class="form-group">
        <label class="form-label" for="homeEditClassName">${escapeHtml(t('className'))}</label>
        <input id="homeEditClassName" class="form-input" type="text" value="${escapeHtml(h.name || '')}" />
      </div>

      <div class="form-group">
        <label class="form-label" for="homeEditTeacherName">${escapeHtml(t('teacherNameLabel'))}</label>
        <input id="homeEditTeacherName" class="form-input" type="text" value="${escapeHtml(h.teacher || '')}" placeholder="${escapeHtml(t('teacherNamePh'))}" />
      </div>

      <div class="form-group">
        <label class="form-label" for="homeEditClassTime">${escapeHtml(t('classTime'))}</label>
        <select id="homeEditClassTime" class="form-select">
          <option value="fajr"${rawTime === 'fajr' ? ' selected' : ''}>${escapeHtml(t('fajr'))}</option>
          <option value="dhuhr"${rawTime === 'dhuhr' ? ' selected' : ''}>${escapeHtml(t('dhuhr'))}</option>
          <option value="asr"${rawTime === 'asr' ? ' selected' : ''}>${escapeHtml(t('asr'))}</option>
          <option value="maghrib"${rawTime === 'maghrib' ? ' selected' : ''}>${escapeHtml(t('maghrib'))}</option>
          <option value="isha"${rawTime === 'isha' ? ' selected' : ''}>${escapeHtml(t('isha'))}</option>
          <option value="custom"${isCustomTime ? ' selected' : ''}>${escapeHtml(t('customTime'))}</option>
        </select>
        <div id="homeEditCustomTimeWrap" style="margin-top:8px; display:${isCustomTime ? 'block' : 'none'};">
          <input id="homeEditClassTimeCustom" class="form-input" type="time" value="${escapeHtml(h.classTimeCustom || '')}" />
        </div>
      </div>

      <div class="form-group">
        <label class="form-label" for="homeEditTrackScope">${escapeHtml(t('classTrackScopeLabel'))}</label>
        <select id="homeEditTrackScope" class="form-select">
          <option value="mixed"${!(typeof isClassQaidaOnly === 'function' && isClassQaidaOnly(h)) ? ' selected' : ''}>${escapeHtml(t('classTrackScopeMixed'))}</option>
          <option value="qaida"${(typeof isClassQaidaOnly === 'function' && isClassQaidaOnly(h)) ? ' selected' : ''}>${escapeHtml(t('classTrackScopeQaida'))}</option>
        </select>
      </div>

      <div class="form-group" id="homeEditJuzOrderWrap" style="display:${(typeof shouldShowClassJuzOrder === 'function' ? shouldShowClassJuzOrder(h) : true) ? 'block' : 'none'};">
        <label class="form-label" for="homeEditJuzOrder">${escapeHtml(t('classJuzOrderLabel'))}</label>
        <select id="homeEditJuzOrder" class="form-select">
          <option value="standard"${(typeof normalizeClassJuzOrder === 'function' ? normalizeClassJuzOrder(h.juzOrder) : (h.juzOrder || 'standard')) === 'standard' ? ' selected' : ''}>${escapeHtml(t('juzOrderOptStandard'))}</option>
          <option value="reverse"${(typeof normalizeClassJuzOrder === 'function' ? normalizeClassJuzOrder(h.juzOrder) : (h.juzOrder || 'standard')) === 'reverse' ? ' selected' : ''}>${escapeHtml(t('juzOrderOptReverse'))}</option>
          <option value="both"${(typeof normalizeClassJuzOrder === 'function' ? normalizeClassJuzOrder(h.juzOrder) : (h.juzOrder || 'standard')) === 'both' ? ' selected' : ''}>${escapeHtml(t('juzOrderOptBoth'))}</option>
        </select>
      </div>

      <div class="form-group">
        <label class="form-label">${escapeHtml(t('cardThemeLabel'))}</label>
        <div class="card-theme-picker-grid" id="homeEditCardThemeGrid">
          ${['none', 'navy', 'sage', 'slate', 'rose'].map(tk => {
            const curTheme = typeof normalizeThemeId === 'function' ? normalizeThemeId(h.cardTheme) : (h.cardTheme || 'none');
            const isAct = curTheme === tk;
            const lblKey = { none: 'themeNone', navy: 'themeNavy', sage: 'themeSage', slate: 'themeSlate', rose: 'themeRose' }[tk];
            return `<button type="button" class="btn ${isAct ? 'btn-primary is-active' : 'btn-secondary'} card-theme-swatch-btn" data-home-card-theme="${tk}" aria-pressed="${isAct ? 'true' : 'false'}">
              <span class="card-theme-dot card-theme-dot--${tk}" aria-hidden="true"></span>
              <span>${escapeHtml(t(lblKey))}</span>
            </button>`;
          }).join('')}
        </div>
        <input type="hidden" id="homeEditCardTheme" value="${escapeHtml(typeof normalizeThemeId === 'function' ? normalizeThemeId(h.cardTheme) : (h.cardTheme || 'none'))}" />
      </div>

      <div class="form-group">
        <label class="form-label">${escapeHtml(t('teacherPhotoLabel'))}</label>
        <div class="home-class-logo-row">
          <div class="home-class-logo-preview" style="display:inline-flex; align-items:center; justify-content:center; overflow:hidden; color:var(--text-brand);">
            <img id="homeEditLogoPreview" src="${validPhoto || ''}" alt="" style="${validPhoto ? 'width:100%; height:100%; object-fit:cover; display:block;' : 'display:none; width:100%; height:100%; object-fit:cover;'}" />
            <span id="homeEditLogoPlaceholder" style="${validPhoto ? 'display:none;' : 'display:inline-flex;'}">${typeof ttIcon === 'function' ? ttIcon('quran', { size: 32 }) : ''}</span>
          </div>
          <div style="display:flex; gap:8px; flex:1; flex-wrap:wrap;">
            <label class="btn btn-secondary" style="flex:1; padding:0.5rem 0.7rem; font-size:0.82rem; display:inline-flex; align-items:center; justify-content:center; gap:6px; cursor:pointer;">
              ${cameraSvg}
              <span>${escapeHtml(t('uploadPhoto'))}</span>
              <input id="homeEditLogoInput" type="file" accept="image/*" style="display:none;" />
            </label>
            <button type="button" id="homeEditLogoClearBtn" class="btn btn-danger-soft" style="padding:0.5rem 0.7rem; font-size:0.82rem; display:${_homeEditPhotoValue ? 'inline-flex' : 'none'}; align-items:center; justify-content:center; gap:4px;" aria-label="${escapeHtml(t('removePhoto'))}">
              ${trashSvg}
            </button>
          </div>
        </div>
      </div>

      <div style="display:flex; gap:8px; margin-top:12px;">
        <button type="button" id="homeEditCancelBtn" class="btn btn-secondary" style="flex:1;">${escapeHtml(t('cancel'))}</button>
        <button type="button" id="homeEditSaveBtn" class="btn btn-primary" style="flex:1; display:inline-flex; align-items:center; justify-content:center; gap:6px;">
          ${saveSvg}
          <span>${escapeHtml(t('save'))}</span>
        </button>
      </div>

      <div class="home-class-modal-links">
        <a class="home-class-modal-link" href="class-settings.html?classId=${encId}">
          <span style="display:inline-flex; align-items:center; gap:8px;">${calSvg}<span>${escapeHtml(t('openScheduleHolidaysBtn'))}</span></span>
          ${chevSvg}
        </a>
        <a class="home-class-modal-link" href="add-class.html?classId=${encId}">
          <span style="display:inline-flex; align-items:center; gap:8px;">${editSvg}<span>${escapeHtml(t('openFullClassSettingsBtn'))}</span></span>
          ${chevSvg}
        </a>
      </div>
    </div>`;

  // Hydrate preview from IndexedDB if stored as idb:// ref
  if (!validPhoto && isIdbPhoto && typeof TahfidhPhotoStore !== 'undefined' && TahfidhPhotoStore) {
    TahfidhPhotoStore.getPhoto(h.teacherPhoto).then(function (url) {
      const preview = document.getElementById('homeEditLogoPreview');
      const ph = document.getElementById('homeEditLogoPlaceholder');
      if (url && preview && _homeEditClassId === h.id && _homeEditPhotoValue === h.teacherPhoto) {
        preview.src = url;
        preview.style.display = 'block';
        if (ph) ph.style.display = 'none';
      }
    }).catch(() => {});
  }

  const closeBtn = document.getElementById('homeEditCloseBtn');
  const cancelBtn = document.getElementById('homeEditCancelBtn');
  const saveBtn = document.getElementById('homeEditSaveBtn');
  const timeSelect = document.getElementById('homeEditClassTime');
  const customWrap = document.getElementById('homeEditCustomTimeWrap');
  const scopeSelect = document.getElementById('homeEditTrackScope');
  const juzOrderWrap = document.getElementById('homeEditJuzOrderWrap');
  const juzOrderSelect = document.getElementById('homeEditJuzOrder');
  const logoInput = document.getElementById('homeEditLogoInput');
  const logoClear = document.getElementById('homeEditLogoClearBtn');
  const cardThemeGrid = document.getElementById('homeEditCardThemeGrid');
  const cardThemeHidden = document.getElementById('homeEditCardTheme');

  if (cardThemeGrid && cardThemeHidden) {
    cardThemeGrid.addEventListener('click', function (ev) {
      const btn = ev.target.closest('[data-home-card-theme]');
      if (!btn) return;
      const val = btn.getAttribute('data-home-card-theme') || 'none';
      cardThemeHidden.value = val;
      cardThemeGrid.querySelectorAll('[data-home-card-theme]').forEach(function (b) {
        const act = b.getAttribute('data-home-card-theme') === val;
        b.className = 'btn ' + (act ? 'btn-primary is-active' : 'btn-secondary') + ' card-theme-swatch-btn';
        b.setAttribute('aria-pressed', act ? 'true' : 'false');
      });
    });
  }

  if (closeBtn) closeBtn.onclick = closeClassSettingsModal;
  if (cancelBtn) cancelBtn.onclick = closeClassSettingsModal;

  if (scopeSelect && juzOrderWrap) {
    scopeSelect.onchange = function () {
      const show = typeof shouldShowClassJuzOrder === 'function'
        ? shouldShowClassJuzOrder({ trackScope: scopeSelect.value })
        : (scopeSelect.value !== 'qaida');
      juzOrderWrap.style.display = show ? 'block' : 'none';
    };
  }

  if (timeSelect && customWrap) {
    timeSelect.onchange = function () {
      customWrap.style.display = timeSelect.value === 'custom' ? 'block' : 'none';
    };
  }

  if (logoInput) {
    logoInput.onchange = function () {
      const file = logoInput.files && logoInput.files[0];
      if (!file) return;
      compressImageFile(file, 256, 0.75)
        .then(function (dataUrl) {
          _homeEditPhotoValue = dataUrl;
          const preview = document.getElementById('homeEditLogoPreview');
          const ph = document.getElementById('homeEditLogoPlaceholder');
          if (preview) { preview.src = dataUrl; preview.style.display = 'block'; }
          if (ph) ph.style.display = 'none';
          if (logoClear) logoClear.style.display = 'inline-flex';
        })
        .catch(function () {
          showToast(isAr ? 'تعذّر قراءة الصورة. يرجى اختيار صورة صالحة.' : 'Could not read image. Please choose a valid image file.', 'error');
          logoInput.value = '';
        });
    };
  }

  if (logoClear) {
    logoClear.onclick = function () {
      _homeEditPhotoValue = '';
      const preview = document.getElementById('homeEditLogoPreview');
      const ph = document.getElementById('homeEditLogoPlaceholder');
      if (preview) { preview.src = ''; preview.style.display = 'none'; }
      if (ph) ph.style.display = 'inline-flex';
      if (logoInput) logoInput.value = '';
      logoClear.style.display = 'none';
    };
  }

  if (saveBtn) {
    saveBtn.onclick = function () {
      const nameInput = document.getElementById('homeEditClassName');
      const teacherInput = document.getElementById('homeEditTeacherName');
      const customTimeInput = document.getElementById('homeEditClassTimeCustom');
      const name = nameInput ? nameInput.value.trim() : '';
      if (!name) {
        showToast(t('enterClassName'), 'warn');
        if (nameInput) nameInput.focus();
        return;
      }
      const existing = getHalaqahById(h.id);
      if (!existing) {
        closeClassSettingsModal();
        return;
      }
      const chosenTime = timeSelect ? timeSelect.value : (existing.classTime || 'dhuhr');
      const chosenScope = scopeSelect && scopeSelect.value === 'qaida' ? 'qaida' : 'mixed';
      const chosenJuzOrder = juzOrderSelect
        ? (typeof normalizeClassJuzOrder === 'function' ? normalizeClassJuzOrder(juzOrderSelect.value) : juzOrderSelect.value)
        : (typeof normalizeClassJuzOrder === 'function' ? normalizeClassJuzOrder(existing.juzOrder) : 'standard');
      const updated = Object.assign({}, existing, {
        name: name,
        teacher: teacherInput ? teacherInput.value.trim() : (existing.teacher || ''),
        classTime: chosenTime,
        classTimeCustom: chosenTime === 'custom' ? (customTimeInput ? customTimeInput.value : '') : '',
        trackScope: chosenScope,
        juzOrder: chosenJuzOrder,
        cardTheme: cardThemeHidden ? (typeof normalizeThemeId === 'function' ? normalizeThemeId(cardThemeHidden.value) : cardThemeHidden.value) : (existing.cardTheme || 'none'),
        teacherPhoto: _homeEditPhotoValue
      });
      if (!saveClass(updated)) return;
      closeClassSettingsModal();
      renderClasses();
      showToast(t('classUpdatedMsg'), 'ok');
    };
  }

  modal.classList.add('show');
  const nameField = document.getElementById('homeEditClassName');
  if (nameField) setTimeout(() => nameField.focus(), 50);
}

// ── Physical Swipe-Left (Delete) & Swipe-Right (Class Settings & Edit) ──
let _lastClassSwipeEndAt = 0;

function attachClassCardGestures(containerEl) {
  if (!containerEl || containerEl._swipeBound) return;
  containerEl._swipeBound = true;

  const MOVE_SLOP_PX = 8;
  let mode = 'idle'; // 'idle' | 'pending' | 'scroll' | 'swipe'
  let swipeDir = null; // 'left' | 'right'
  let activeCard = null;
  let activeDeleteBg = null;
  let activeDetailsBg = null;
  let activeClassId = null;

  let startX = 0;
  let startY = 0;
  let lastAbsDx = 0;
  let deleteThreshold = 110;
  let settingsThreshold = 95;

  let rafId = null;
  let pendingOffset = 0;
  let pendingDir = null;
  let isMouseDown = false;

  function applySwipeVisual(offset, absDx, dir) {
    if (!activeCard) return;
    activeCard.style.transform = `translate3d(${offset.toFixed(1)}px, 0, 0)`;
    if (dir === 'left') {
      if (activeDetailsBg) {
        activeDetailsBg.style.opacity = '0';
        activeDetailsBg.classList.remove('threshold-reached');
      }
      if (activeDeleteBg) {
        activeDeleteBg.style.opacity = String(Math.min(1, absDx / 36));
        activeDeleteBg.classList.toggle('threshold-reached', absDx >= deleteThreshold);
      }
    } else if (dir === 'right') {
      if (activeDeleteBg) {
        activeDeleteBg.style.opacity = '0';
        activeDeleteBg.classList.remove('threshold-reached');
      }
      if (activeDetailsBg) {
        activeDetailsBg.style.opacity = String(Math.min(1, absDx / 36));
        activeDetailsBg.classList.toggle('threshold-reached', absDx >= settingsThreshold);
      }
    }
  }

  function scheduleSwipeVisual(offset, absDx, dir) {
    pendingOffset = offset;
    lastAbsDx = absDx;
    pendingDir = dir;
    if (rafId != null) return;
    rafId = requestAnimationFrame(() => {
      rafId = null;
      if (mode === 'swipe') {
        applySwipeVisual(pendingOffset, lastAbsDx, pendingDir);
      }
    });
  }

  function startGesture(clientX, clientY, target) {
    const row = target && target.closest ? target.closest('.swipe-class-row') : null;
    if (!row) return false;
    const card = row.querySelector('.swipe-class-card');
    if (!card) return false;

    activeCard = card;
    activeDeleteBg = row.querySelector('.swipe-delete-bg');
    activeDetailsBg = row.querySelector('.swipe-details-bg');
    activeClassId = row.dataset.classId || null;

    startX = clientX;
    startY = clientY;
    lastAbsDx = 0;
    swipeDir = null;
    mode = 'pending';

    const w = card.offsetWidth || 320;
    deleteThreshold = Math.min(132, Math.max(92, Math.round(w * 0.34)));
    settingsThreshold = Math.min(115, Math.max(90, Math.round(w * 0.30)));
    card.classList.remove('spring-back');
    return true;
  }

  function moveGesture(clientX, clientY, rawEvent) {
    if (!activeCard || mode === 'idle' || mode === 'scroll') return;

    const dx = clientX - startX;
    const dy = clientY - startY;

    if (mode === 'pending') {
      if (Math.hypot(dx, dy) < MOVE_SLOP_PX) return;
      if (Math.abs(dy) > Math.abs(dx)) {
        mode = 'scroll';
        return;
      }
      mode = 'swipe';
      activeCard.classList.add('swiping');
    }

    if (mode === 'swipe') {
      if (rawEvent && rawEvent.cancelable) {
        rawEvent.preventDefault();
      }
      const dir = dx < 0 ? 'left' : 'right';
      swipeDir = dir;
      const absDx = Math.abs(dx);
      const w = activeCard.offsetWidth || 320;
      const thresh = dir === 'left' ? deleteThreshold : settingsThreshold;
      const maxTravel = Math.min(w * 0.55, thresh + 54);
      const mag = absDx <= thresh
        ? absDx
        : Math.min(maxTravel, thresh + (absDx - thresh) * 0.28);
      const offset = dir === 'left' ? -mag : mag;
      scheduleSwipeVisual(offset, absDx, dir);
    }
  }

  function endGesture(cancelled) {
    if (rafId != null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (!activeCard) {
      mode = 'idle';
      return;
    }

    const prevMode = mode;
    const card = activeCard;
    const delBg = activeDeleteBg;
    const detBg = activeDetailsBg;
    const cid = activeClassId;
    const dir = swipeDir;
    const absDx = lastAbsDx;

    mode = 'idle';
    swipeDir = null;
    activeCard = null;
    activeDeleteBg = null;
    activeDetailsBg = null;
    activeClassId = null;

    if (prevMode === 'swipe') {
      if (absDx > 10) {
        _lastClassSwipeEndAt = Date.now();
      }
      const triggeredDelete   = !cancelled && dir === 'left'  && absDx >= deleteThreshold   && cid;
      const triggeredSettings = !cancelled && dir === 'right' && absDx >= settingsThreshold && cid;

      card.classList.remove('swiping');
      card.classList.add('spring-back');
      card.style.transform = 'translate3d(0, 0, 0)';
      if (delBg) {
        delBg.style.opacity = '0';
        delBg.classList.remove('threshold-reached');
      }
      if (detBg) {
        detBg.style.opacity = '0';
        detBg.classList.remove('threshold-reached');
      }
      setTimeout(() => {
        card.classList.remove('spring-back');
      }, 260);

      if (triggeredDelete) {
        confirmDeleteClass(cid);
      } else if (triggeredSettings) {
        openClassSettingsModal(cid);
      }
    }
  }

  // Touch events (mobile primary path)
  containerEl.addEventListener('touchstart', function (e) {
    if (!e.touches || e.touches.length !== 1) return;
    const t0 = e.touches[0];
    startGesture(t0.clientX, t0.clientY, e.target);
  }, { passive: true });

  containerEl.addEventListener('touchmove', function (e) {
    if (!activeCard || !e.touches || e.touches.length !== 1) return;
    const t0 = e.touches[0];
    moveGesture(t0.clientX, t0.clientY, e);
  }, { passive: false });

  containerEl.addEventListener('touchend', function () {
    endGesture(false);
  }, { passive: true });

  containerEl.addEventListener('touchcancel', function () {
    endGesture(true);
  }, { passive: true });

  // Mouse drag fallback for desktop / trackpad
  containerEl.addEventListener('mousedown', function (e) {
    if (e.button !== 0) return;
    if (e.target && e.target.closest && e.target.closest('button, a, input, select, textarea')) return;
    if (startGesture(e.clientX, e.clientY, e.target)) {
      isMouseDown = true;
    }
  });

  window.addEventListener('mousemove', function (e) {
    if (!isMouseDown || !activeCard) return;
    moveGesture(e.clientX, e.clientY, e);
  });

  window.addEventListener('mouseup', function () {
    if (!isMouseDown) return;
    isMouseDown = false;
    endGesture(false);
  });
}

(function bindClassesDelegation() {
  const container = qs('classesContainer');
  if (!container || container._delegated) return;
  container._delegated = true;
  attachClassCardGestures(container);
  container.addEventListener('click', function(e) {
    if (Date.now() - _lastClassSwipeEndAt < 320) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    const actionEl = e.target.closest('[data-action]');
    if (!actionEl) return;
    const action = actionEl.dataset.action;
    const id = actionEl.dataset.classId;
    if (!id) return;
    if (action === 'open-class') {
      location.href = 'class.html?classId=' + encodeURIComponent(id);
    }
  });
})();

window.onHomeTabActive = function() {
  initDates();
  renderClasses();
};

renderClasses();

// Run home-only prompts once when Home initializes
(function initHomePromptsOnce() {
  if (window._homePromptsRan) return;
  window._homePromptsRan = true;
  if (typeof checkBackupReminder === 'function') checkBackupReminder();
  if (typeof checkRatePrompt === 'function') checkRatePrompt();
})();
