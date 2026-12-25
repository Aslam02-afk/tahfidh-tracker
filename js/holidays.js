// js/holidays.js — Dedicated Full-Page Class Holidays Manager & Official Holiday Notice Composer
(function () {
  const isAr   = getLang() === 'ar';
  const locale = isAr ? 'ar-SA' : 'en-US';
  const fromParam = getQueryParam('from') || '';
  let activeClassId = getQueryParam('classId') || '';

  let _pendingSavedHoliday = null;
  let _noticeState = {
    lang: isAr ? 'ar' : 'en',
    previewMode: 'card',
    logoUrl: '',
    userEditedNote: false
  };

  function getActiveHalaqah() {
    if (!activeClassId) return null;
    return getHalaqahById(activeClassId);
  }

  function formatPrettyDate(ymd) {
    if (!ymd) return '';
    return new Date(ymd + 'T00:00:00').toLocaleDateString(locale, {
      month: 'short', day: 'numeric', year: 'numeric', calendar: 'gregory'
    });
  }

  // Back button routing: returns cleanly to source page (settings, class-settings, or class)
  const backBtn = qs('holidaysBackBtn');
  if (backBtn) {
    backBtn.onclick = function () {
      if (fromParam === 'settings') {
        location.href = 'settings.html';
      } else if (fromParam === 'class-settings' && activeClassId) {
        location.href = 'class-settings.html?classId=' + encodeURIComponent(activeClassId);
      } else if (activeClassId) {
        location.href = 'class.html?classId=' + encodeURIComponent(activeClassId);
      } else if (document.referrer && document.referrer.indexOf(location.origin) === 0) {
        history.back();
      } else {
        location.href = 'index.html';
      }
    };
  }

  function initClassSelector() {
    const data = dbLoad();
    const classes = Array.isArray(data.halaqah) ? data.halaqah : [];
    const sel = qs('hlClassSelect');
    const bar = qs('hlClassSelectBar');
    const grid = qs('hlWorkspaceGrid');
    const emptyCard = qs('hlNoClassesCard');

    if (!classes.length) {
      if (bar) bar.style.display = 'none';
      if (grid) grid.style.display = 'none';
      if (emptyCard) emptyCard.style.display = 'block';
      return false;
    }

    if (bar) bar.style.display = '';
    if (grid) grid.style.display = '';
    if (emptyCard) emptyCard.style.display = 'none';

    if (!activeClassId || !classes.some(c => c.id === activeClassId)) {
      activeClassId = classes[0].id;
    }

    if (sel) {
      sel.innerHTML = classes.map(c =>
        `<option value="${escapeHtml(c.id)}"${c.id === activeClassId ? ' selected' : ''}>${escapeHtml(c.name)}${c.teacher ? ' — ' + escapeHtml(c.teacher) : ''}</option>`
      ).join('');
      sel.onchange = function () {
        activeClassId = this.value;
        resetHolidayForm();
        updateHeaderSub();
        renderHolidaysList();
      };
    }
    updateHeaderSub();
    return true;
  }

  function updateHeaderSub() {
    const h = getActiveHalaqah();
    if (qs('hlClassSub')) {
      qs('hlClassSub').textContent = h ? (h.name + (h.teacher ? ' — ' + h.teacher : '')) : '';
    }
  }

  function syncFormResumeDate() {
    const endVal = qs('holidayEnd') ? qs('holidayEnd').value : '';
    const resEl = qs('holidayResumeDate');
    if (!endVal || !resEl) return;
    const h = getActiveHalaqah();
    if (window.TahfidhHolidayNotice && typeof window.TahfidhHolidayNotice.computeResumeDate === 'function') {
      resEl.value = window.TahfidhHolidayNotice.computeResumeDate(h, { endDate: endVal }) || '';
    }
  }

  function resetHolidayForm() {
    if (qs('editingHolidayId')) qs('editingHolidayId').value = '';
    if (qs('holidayStart')) qs('holidayStart').value = '';
    if (qs('holidayEnd')) qs('holidayEnd').value = '';
    if (qs('holidayResumeDate')) qs('holidayResumeDate').value = '';
    if (qs('holidayLabel')) qs('holidayLabel').value = '';
    if (qs('holidayFormalNote')) qs('holidayFormalNote').value = '';
    if (qs('saveHolidayBtn')) qs('saveHolidayBtn').textContent = t('addHolidayBtn');
    if (qs('cancelHolidayEditBtn')) qs('cancelHolidayEditBtn').style.display = 'none';
  }

  function renderHolidaysList() {
    const halaqah = getActiveHalaqah();
    const list = qs('holidaysList');
    const pill = qs('hlCountPill');
    if (!list || !halaqah) return;

    const holidays = getClassHolidays(halaqah);
    if (pill) pill.textContent = String(holidays.length);
    const todayStr = getNowInTimezone(halaqah.timezone).dateStr;

    if (!holidays.length) {
      list.innerHTML = `<div style="text-align:center; padding:18px; font-size:0.84rem; color:var(--text-muted);">${escapeHtml(t('noHolidaysYet'))}</div>`;
      return;
    }

    const sendSvg = typeof ttIcon === 'function' ? ttIcon('send', { size: 15 }) : '';
    const sendLabel = typeof t === 'function' ? t('sendHolidayNoticeBtn') : (isAr ? 'إرسال الإشعار' : 'Send Notice');

    list.innerHTML = holidays.map(h => {
      const isActive   = todayStr >= h.startDate && todayStr <= h.endDate;
      const isUpcoming = todayStr < h.startDate;
      const badgeCls   = isActive ? 'hl-badge-active' : isUpcoming ? 'hl-badge-upcoming' : 'hl-badge-past';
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
        <div class="hl-holiday-item" data-holiday-id="${safeId}">
          <div style="flex:1; min-width:170px;">
            <div style="font-weight:800; font-size:0.9rem;">
              ${escapeHtml(h.label || (isAr ? 'إجازة' : 'Holiday'))}
              <span class="hl-badge ${badgeCls}">${escapeHtml(badgeTxt)}</span>
            </div>
            <div style="font-size:0.78rem; color:var(--text-muted); margin-top:3px;">${escapeHtml(rangeTxt)}</div>
          </div>
          <div class="hl-holiday-actions">
            <button type="button" class="btn btn-primary hl-notice-btn" data-h-action="notice" data-h-id="${safeId}" aria-label="${escapeHtml(sendLabel)}">
              ${sendSvg}
              <span>${escapeHtml(sendLabel)}</span>
            </button>
            <button type="button" class="btn btn-secondary hl-icon-btn" data-h-action="edit" data-h-id="${safeId}" title="Edit" aria-label="${escapeHtml(isAr ? 'تعديل الإجازة' : 'Edit holiday')}">
              <img src="icons/edit icon.svg" style="width:16px; height:16px;" alt="">
            </button>
            <button type="button" class="btn btn-danger-soft hl-icon-btn" data-h-action="delete" data-h-id="${safeId}" title="Delete" aria-label="${escapeHtml(isAr ? 'حذف الإجازة' : 'Delete holiday')}">
              <img src="icons/delete icon.svg" style="width:16px; height:16px;" alt="">
            </button>
          </div>
        </div>
      `;
    }).join('');
  }

  // Date range auto-advance
  if (qs('holidayStart')) {
    qs('holidayStart').addEventListener('change', function () {
      const startVal = this.value;
      const endEl = qs('holidayEnd');
      if (startVal && endEl && (!endEl.value || endEl.value < startVal)) {
        endEl.value = startVal;
      }
      syncFormResumeDate();
    });
  }
  if (qs('holidayEnd')) {
    qs('holidayEnd').addEventListener('change', syncFormResumeDate);
  }

  if (qs('saveHolidayBtn')) {
    qs('saveHolidayBtn').onclick = function () {
      const halaqah = getActiveHalaqah();
      if (!halaqah) return;

      const startDate  = qs('holidayStart').value;
      const endDate    = qs('holidayEnd').value || startDate;
      const label      = qs('holidayLabel').value.trim();
      const resumeDate = qs('holidayResumeDate') ? qs('holidayResumeDate').value.trim() : '';
      const note       = qs('holidayFormalNote') ? qs('holidayFormalNote').value.trim() : '';

      if (!startDate || !endDate) {
        showToast(isAr ? 'يرجى تحديد تاريخ البداية والنهاية' : 'Please choose both start and end dates', 'warn');
        return;
      }
      if (startDate > endDate) {
        showToast(isAr ? 'تاريخ البداية يجب أن يكون قبل أو يساوي تاريخ النهاية' : 'Start date must be on or before end date', 'warn');
        return;
      }

      const holidays = Array.isArray(halaqah.holidays) ? halaqah.holidays.slice() : [];
      const editId = qs('editingHolidayId').value;
      let savedHoliday = null;

      if (editId) {
        const idx = holidays.findIndex(x => x.id === editId);
        savedHoliday = { id: idx >= 0 ? editId : uid(), startDate, endDate, label, resumeDate, note };
        if (idx >= 0) holidays[idx] = savedHoliday;
        else holidays.push(savedHoliday);
      } else {
        savedHoliday = { id: uid(), startDate, endDate, label, resumeDate, note };
        holidays.push(savedHoliday);
      }

      halaqah.holidays = holidays;
      if (!saveClass(halaqah)) return;

      resetHolidayForm();
      renderHolidaysList();
      openHolidaySavedModal(savedHoliday);
    };
  }

  if (qs('cancelHolidayEditBtn')) qs('cancelHolidayEditBtn').onclick = resetHolidayForm;

  if (qs('holidaysList')) {
    qs('holidaysList').addEventListener('click', async function (e) {
      const btn = e.target.closest('[data-h-action]');
      if (!btn) return;
      const action = btn.dataset.hAction;
      const id = btn.dataset.hId;
      const halaqah = getActiveHalaqah();
      if (!halaqah) return;
      const holidays = Array.isArray(halaqah.holidays) ? halaqah.holidays.slice() : [];

      if (action === 'notice') {
        const target = holidays.find(h => h.id === id);
        if (target) openHolidayNoticeComposer(target);
      } else if (action === 'edit') {
        const target = holidays.find(h => h.id === id);
        if (!target) return;
        qs('editingHolidayId').value = target.id;
        qs('holidayStart').value = target.startDate;
        qs('holidayEnd').value = target.endDate;
        qs('holidayLabel').value = target.label || '';
        if (qs('holidayResumeDate')) qs('holidayResumeDate').value = target.resumeDate || '';
        if (qs('holidayFormalNote')) qs('holidayFormalNote').value = target.note || '';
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
      }
    });
  }

  // ── Post-Save Confirmation Modal & Official Holiday Notice Composer ───────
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

  function persistComposerProfileEdits() {
    const halaqah = getActiveHalaqah();
    if (!halaqah) return;
    const madrasaVal = (qs('hnMadrasaName')?.value || '').trim();
    const classVal   = (qs('hnClassName')?.value || '').trim();
    const teacherVal = (qs('hnTeacherName')?.value || '').trim();
    if (typeof saveMadrasaProfile === 'function' && madrasaVal) {
      const curProf = typeof getMadrasaProfile === 'function' ? getMadrasaProfile() : { name: '', logo: '' };
      if (curProf.name !== madrasaVal) saveMadrasaProfile({ name: madrasaVal, logo: curProf.logo || '' });
    }
    let changed = false;
    if (classVal && classVal !== halaqah.name) { halaqah.name = classVal; changed = true; }
    if (teacherVal !== (halaqah.teacher || '')) { halaqah.teacher = teacherVal; changed = true; }
    if (madrasaVal && madrasaVal !== (halaqah.madrasaName || '')) { halaqah.madrasaName = madrasaVal; changed = true; }
    if (changed) {
      saveClass(halaqah);
      updateHeaderSub();
    }
  }

  function readComposerPayload() {
    const halaqah = getActiveHalaqah();
    const todayStr = halaqah ? getNowInTimezone(halaqah.timezone).dateStr : localDateStr();
    const tGender = _noticeState.teacherGender
      || (window.TahfidhGenderTerms ? window.TahfidhGenderTerms.resolveTeacherGender(null, halaqah) : (halaqah && halaqah.teacherGender) || 'male');
    const grpGender = window.TahfidhGenderTerms
      ? window.TahfidhGenderTerms.resolveClassGroupGender(halaqah)
      : (halaqah && halaqah.classStudentGender) || tGender;
    return {
      lang: _noticeState.lang,
      teacherGender: tGender,
      classStudentGender: grpGender,
      madrasaName: (qs('hnMadrasaName')?.value || '').trim(),
      className: (qs('hnClassName')?.value || '').trim(),
      teacherName: (qs('hnTeacherName')?.value || '').trim(),
      occasion: (qs('hnOccasion')?.value || '').trim(),
      startDate: (qs('hnStartDate')?.value || '').trim(),
      endDate: (qs('hnEndDate')?.value || '').trim(),
      resumeDate: (qs('hnResumeDate')?.value || '').trim(),
      issueDate: todayStr,
      includeHijri: qs('hnIncludeHijri') ? qs('hnIncludeHijri').checked : true,
      note: (qs('hnNote')?.value || '').trim(),
      logoUrl: _noticeState.logoUrl
    };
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
      textWrap.setAttribute('dir', payload.lang === 'en' ? 'ltr' : 'rtl');
      textWrap.style.display = _noticeState.previewMode === 'text' ? 'block' : 'none';
    }

    document.querySelectorAll('#hnLangGroup [data-hn-lang]').forEach(btn => {
      const active = btn.dataset.hnLang === _noticeState.lang;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    document.querySelectorAll('#hnTeacherGenderGroup [data-hn-tgender]').forEach(btn => {
      const active = btn.dataset.hnTgender === payload.teacherGender;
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
    const halaqah = getActiveHalaqah();
    if (!HN || !modal || !holiday || !halaqah) return;

    const prof = typeof getMadrasaProfile === 'function' ? getMadrasaProfile() : { name: '', logo: '' };
    _noticeState.lang = isAr ? 'ar' : 'en';
    _noticeState.teacherGender = window.TahfidhGenderTerms
      ? window.TahfidhGenderTerms.resolveTeacherGender(null, halaqah)
      : (halaqah.teacherGender || 'male');
    _noticeState.previewMode = 'card';
    _noticeState.userEditedNote = Boolean(holiday.note);
    _noticeState.logoUrl = await resolveNoticeLogoUrl(halaqah);

    const resumeYmd = holiday.resumeDate || HN.computeResumeDate(halaqah, holiday);

    if (qs('hnMadrasaName')) qs('hnMadrasaName').value = halaqah.madrasaName || prof.name || '';
    if (qs('hnClassName'))   qs('hnClassName').value   = halaqah.name || '';
    if (qs('hnTeacherName')) qs('hnTeacherName').value = halaqah.teacher || '';
    if (qs('hnOccasion'))    qs('hnOccasion').value    = holiday.label || '';
    if (qs('hnStartDate'))   qs('hnStartDate').value   = holiday.startDate || '';
    if (qs('hnEndDate'))     qs('hnEndDate').value     = holiday.endDate || holiday.startDate || '';
    if (qs('hnResumeDate'))  qs('hnResumeDate').value  = resumeYmd || '';
    if (qs('hnIncludeHijri')) qs('hnIncludeHijri').checked = true;
    if (qs('hnNote'))        qs('hnNote').value        = holiday.note || HN.getDefaultHolidayNote(_noticeState.lang);
    if (qs('hnCopyImgBtn'))  qs('hnCopyImgBtn').style.display = HN.supportsCopyImage() ? 'inline-flex' : 'none';

    renderNoticePreview();
    modal.classList.add('show');
    if (typeof hydrateIcons === 'function') hydrateIcons(modal);
  }

  (function bindHolidayNoticeEvents() {
    if (qs('sendHolidayNoticeNowBtn')) {
      qs('sendHolidayNoticeNowBtn').onclick = function () {
        const target = _pendingSavedHoliday;
        closeHolidaySavedModal();
        if (target) openHolidayNoticeComposer(target);
      };
    }
    if (qs('sendHolidayNoticeLaterBtn')) {
      qs('sendHolidayNoticeLaterBtn').onclick = function () {
        _pendingSavedHoliday = null;
        closeHolidaySavedModal();
      };
    }
    if (qs('holidayNoticeCloseBtn')) qs('holidayNoticeCloseBtn').onclick = closeHolidayNoticeModal;

    if (qs('hnLangGroup')) {
      qs('hnLangGroup').addEventListener('click', function (e) {
        const btn = e.target.closest('[data-hn-lang]');
        if (!btn || !window.TahfidhHolidayNotice) return;
        _noticeState.lang = btn.dataset.hnLang;
        if (!_noticeState.userEditedNote && qs('hnNote')) {
          qs('hnNote').value = window.TahfidhHolidayNotice.getDefaultHolidayNote(_noticeState.lang);
        }
        renderNoticePreview();
      });
    }
    if (qs('hnTeacherGenderGroup')) {
      qs('hnTeacherGenderGroup').addEventListener('click', function (e) {
        const btn = e.target.closest('[data-hn-tgender]');
        if (!btn) return;
        const g = btn.dataset.hnTgender === 'female' ? 'female' : 'male';
        _noticeState.teacherGender = g;
        if (typeof setTeacherGenderPreference === 'function') setTeacherGenderPreference(g, true);
        if (typeof applyLang === 'function') applyLang();
        renderNoticePreview();
      });
    }
    if (qs('hnPreviewModeGroup')) {
      qs('hnPreviewModeGroup').addEventListener('click', function (e) {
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
      el.addEventListener('change', function () { persistComposerProfileEdits(); renderNoticePreview(); });
    });

    ['hnOccasion', 'hnStartDate', 'hnEndDate', 'hnResumeDate', 'hnIncludeHijri'].forEach(id => {
      const el = qs(id);
      if (!el) return;
      el.addEventListener('input', function () {
        if (id === 'hnEndDate' && window.TahfidhHolidayNotice && qs('hnResumeDate')) {
          const autoRes = window.TahfidhHolidayNotice.computeResumeDate(getActiveHalaqah(), { endDate: el.value });
          if (autoRes) qs('hnResumeDate').value = autoRes;
        }
        renderNoticePreview();
      });
      el.addEventListener('change', renderNoticePreview);
    });

    if (qs('hnNote')) {
      qs('hnNote').addEventListener('input', function () { _noticeState.userEditedNote = true; renderNoticePreview(); });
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
      qs('hnSharePicBtn').onclick = function () {
        runWithBusy(this, async () => {
          const res = await window.TahfidhHolidayNotice.shareNoticePicture(readComposerPayload());
          if (res && res.method === 'download-fallback') showToast(isAr ? 'تم تحميل صورة الإشعار للمشاركة' : 'Notice picture downloaded for sharing', 'ok', 4000);
          else if (res && res.ok) showToast(isAr ? 'تمت مشاركة صورة الإشعار' : 'Notice picture shared', 'ok');
        });
      };
    }
    if (qs('hnDownloadPngBtn')) {
      qs('hnDownloadPngBtn').onclick = function () {
        runWithBusy(this, async () => {
          const res = await window.TahfidhHolidayNotice.downloadNoticePng(readComposerPayload());
          if (res && res.ok) showToast(isAr ? 'تم تحميل الإشعار بصيغة PNG' : 'PNG holiday notice downloaded', 'ok');
        });
      };
    }
    if (qs('hnCopyImgBtn')) {
      qs('hnCopyImgBtn').onclick = function () {
        runWithBusy(this, async () => {
          const res = await window.TahfidhHolidayNotice.copyNoticeImageToClipboard(readComposerPayload());
          if (res && res.ok) showToast(isAr ? 'تم نسخ صورة الإشعار' : 'Notice image copied', 'ok');
          else {
            await window.TahfidhHolidayNotice.downloadNoticePng(readComposerPayload());
            showToast(isAr ? 'تم تحميل صورة الإشعار كبديل' : 'Notice PNG downloaded as fallback', 'info');
          }
        });
      };
    }
    if (qs('hnShareTextBtn')) {
      qs('hnShareTextBtn').onclick = function () {
        runWithBusy(this, async () => {
          const res = await window.TahfidhHolidayNotice.shareNoticeText(readComposerPayload());
          if (res && res.method === 'clipboard' && res.ok) showToast(isAr ? 'تم نسخ رسالة الإشعار الرسمية للمشاركة' : 'Official notice message copied for sharing', 'ok');
          else if (res && res.ok) showToast(isAr ? 'تمت مشاركة نص الإشعار' : 'Notice message shared', 'ok');
        });
      };
    }
    if (qs('hnCopyTextBtn')) {
      qs('hnCopyTextBtn').onclick = function () {
        runWithBusy(this, async () => {
          const text = window.TahfidhHolidayNotice.buildOfficialNoticeText(readComposerPayload());
          const ok = await window.TahfidhHolidayNotice.copyTextToClipboard(text);
          showToast(ok ? (isAr ? 'تم نسخ نص الإشعار الرسمي' : 'Official notice message copied') : (isAr ? 'تعذّر النسخ' : 'Copy failed'), ok ? 'ok' : 'warn');
        });
      };
    }
  })();

  if (initClassSelector()) {
    renderHolidaysList();
  }
  if (typeof hydrateIcons === 'function') hydrateIcons(document);
})();
