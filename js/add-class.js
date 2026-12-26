// js/add-class.js
(function () {
  const classId = getQueryParam("classId");
  const isEdit  = !!classId;

  var teacherPhotoBase64 = '';

  // ── Gender ────────────────────────────────────────────────────────────────
  window.selectGender = function(val) {
    qs('teacherGender').value = val;
    var maleBtn = qs('genderMale');
    var femaleBtn = qs('genderFemale');
    if (maleBtn) {
      maleBtn.className = 'btn ' + (val === 'male' ? 'btn-primary' : 'btn-secondary');
      maleBtn.style.background = '';
      maleBtn.style.color = '';
      maleBtn.style.borderColor = '';
    }
    if (femaleBtn) {
      femaleBtn.className = 'btn ' + (val === 'female' ? 'btn-female' : 'btn-secondary');
      femaleBtn.style.background = '';
      femaleBtn.style.color = '';
      femaleBtn.style.borderColor = '';
    }
  };

  // ── Card theme (Solid accent bars; maps legacy green/pink/purple/puple & paths) ──
  window.selectCardTheme = function(theme) {
    var normalized = typeof normalizeThemeId === 'function' ? normalizeThemeId(theme) : (theme || 'none');
    qs('cardTheme').value = normalized;
    ['none','navy','sage','slate','rose'].forEach(function(k) {
      var btn = document.getElementById('cardTheme-' + k);
      if (btn) {
        var isActive = k === normalized;
        btn.className = 'btn ' + (isActive ? 'btn-primary is-active' : 'btn-secondary') + ' card-theme-swatch-btn';
        btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
      }
    });
    var preview = document.getElementById('cardThemeLivePreview');
    if (preview) {
      preview.classList.remove('card-accent--navy', 'card-accent--sage', 'card-accent--slate', 'card-accent--rose');
      if (normalized !== 'none') preview.classList.add('card-accent--' + normalized);
    }
    var badge = document.getElementById('cardThemeLiveBadge');
    if (badge && typeof t === 'function') {
      var keyMap = { none: 'themeNone', navy: 'themeNavy', sage: 'themeSage', slate: 'themeSlate', rose: 'themeRose' };
      badge.textContent = t(keyMap[normalized] || 'themeNone');
    }
  };

  // ── Time mode ─────────────────────────────────────────────────────────────
  window.selectTimeMode = function(mode) {
    qs('modeSalah').className  = 'btn ' + (mode === 'salah'  ? 'btn-primary' : 'btn-secondary');
    qs('modeCustom').className = 'btn ' + (mode === 'custom' ? 'btn-primary' : 'btn-secondary');
    qs('salahButtons').style.display   = mode === 'salah'  ? 'flex' : 'none';
    qs('customTimeWrap').style.display = mode === 'custom' ? 'block' : 'none';
    if (mode === 'custom') {
      qs('classTime').value = 'custom';
    } else {
      var cur = qs('classTime').value;
      if (!['fajr','dhuhr','asr','maghrib','isha'].includes(cur)) cur = 'dhuhr';
      selectSalahTime(cur);
    }
  };

  window.selectSalahTime = function(time) {
    qs('classTime').value = time;
    ['fajr','dhuhr','asr','maghrib','isha'].forEach(function(s) {
      var btn = document.getElementById('salah' + s.charAt(0).toUpperCase() + s.slice(1));
      if (btn) btn.className = 'btn ' + (s === time ? 'btn-primary' : 'btn-secondary');
    });
  };

  // ── Photo ─────────────────────────────────────────────────────────────────
  function syncTeacherPhotoPreview(src) {
    var img = qs('teacherPhotoPreview');
    var ph = qs('teacherPhotoPlaceholder');
    if (src) {
      if (img) { img.src = src; img.style.display = 'block'; }
      if (ph) ph.style.display = 'none';
    } else {
      if (img) { img.src = ''; img.style.display = 'none'; }
      if (ph) ph.style.display = 'inline-flex';
    }
  }

  window.handleTeacherPhoto = function(input) {
    const file = input.files[0];
    if (!file) return;
    compressImageFile(file, 256, 0.75)
      .then(function(dataUrl) {
        teacherPhotoBase64 = dataUrl;
        syncTeacherPhotoPreview(teacherPhotoBase64);
        qs('teacherPhotoClearBtn').style.display = 'block';
      })
      .catch(function() {
        showToast(getLang() === 'ar' ? 'تعذّر قراءة الصورة. يرجى اختيار صورة صالحة.' : 'Could not read image. Please choose a valid image file.', 'error');
        input.value = '';
      });
  };

  window.clearTeacherPhoto = function() {
    teacherPhotoBase64 = '';
    syncTeacherPhotoPreview('');
    qs('teacherPhotoClearBtn').style.display = 'none';
    qs('teacherPhotoInput').value = '';
  };

  // ── Class days ────────────────────────────────────────────────────────────
  const ALL_DAYS = ['sat','sun','mon','tue','wed','thu','fri'];

  function getSelectedDays() {
    try { return JSON.parse(qs('classDays').value || '[]'); }
    catch { return []; }
  }

  function setSelectedDays(days) {
    qs('classDays').value = JSON.stringify(days);
    ALL_DAYS.forEach(function(d) {
      var btn = document.getElementById('day-' + d);
      if (!btn) return;
      btn.className = 'btn ' + (days.includes(d) ? 'btn-primary' : 'btn-secondary');
    });
  }

  window.toggleDay = function(day) {
    var days = getSelectedDays();
    var idx  = days.indexOf(day);
    if (idx >= 0) days.splice(idx, 1);
    else days.push(day);
    setSelectedDays(days);
  };

  // ── Fee system ────────────────────────────────────────────────────────────
  window.toggleFeeSection = function(enabled) {
    qs('feeSectionWrap').style.display = enabled ? 'block' : 'none';
  };

  window.selectFeePeriod = function(period) {
    qs('feePeriod').value = period;
    ['monthly','weekly','term','custom'].forEach(function(p) {
      var btn = document.getElementById('feePeriod-' + p);
      if (btn) btn.className = 'btn ' + (p === period ? 'btn-primary' : 'btn-secondary');
    });
  };

  // ── Track Scope & Juz Numbering Order ────────────────────────────────────
  function syncClassJuzOrderVisibility() {
    var scopeEl = qs('classTrackScope');
    var wrapEl  = qs('classJuzOrderWrap');
    if (!wrapEl) return;
    var scope = scopeEl ? scopeEl.value : 'mixed';
    var show = typeof shouldShowClassJuzOrder === 'function'
      ? shouldShowClassJuzOrder({ trackScope: scope })
      : (scope !== 'qaida');
    wrapEl.style.display = show ? 'block' : 'none';
  }

  if (qs('classTrackScope')) {
    qs('classTrackScope').onchange = syncClassJuzOrderVisibility;
  }

  // ── Load existing class for edit ──────────────────────────────────────────
  if (isEdit) {
    const h = getHalaqahById(classId);
    if (h) {
      qs("pageTitle").textContent   = t('editClassTitle');
      qs("className").value         = h.name;
      qs("teacherName").value       = h.teacher || "";
      if (qs("notes")) qs("notes").value = h.notes || "";
      if (qs("classTrackScope")) qs("classTrackScope").value = (typeof isClassQaidaOnly === 'function' && isClassQaidaOnly(h)) ? 'qaida' : 'mixed';
      if (qs("classJuzOrder")) qs("classJuzOrder").value = typeof normalizeClassJuzOrder === 'function' ? normalizeClassJuzOrder(h.juzOrder) : (h.juzOrder || 'standard');
      syncClassJuzOrderVisibility();
      qs("btnDelete").style.display = "block";
      if (h.cardTheme)     selectCardTheme(h.cardTheme);
      if (h.teacherGender) selectGender(h.teacherGender);

      var rawTime = h.classTime || 'dhuhr';
      if (rawTime === 'morning') rawTime = 'dhuhr';
      if (rawTime === 'evening') rawTime = 'maghrib';
      if (rawTime === 'custom') {
        selectTimeMode('custom');
        if (h.classTimeCustom) qs('classTimeCustom').value = h.classTimeCustom;
      } else {
        selectTimeMode('salah');
        selectSalahTime(rawTime);
      }

      if (safePhotoUrl(h.teacherPhoto)) {
        teacherPhotoBase64 = safePhotoUrl(h.teacherPhoto);
        syncTeacherPhotoPreview(teacherPhotoBase64);
        qs('teacherPhotoClearBtn').style.display = 'block';
      } else if (typeof TahfidhPhotoStore !== 'undefined' && TahfidhPhotoStore && TahfidhPhotoStore.isIdbRef(h.teacherPhoto)) {
        TahfidhPhotoStore.getPhoto(h.teacherPhoto).then(function(url) {
          if (url && !teacherPhotoBase64) {
            teacherPhotoBase64 = url;
            syncTeacherPhotoPreview(url);
            qs('teacherPhotoClearBtn').style.display = 'block';
          }
        });
      }

      // Load class days
      if (h.classDays && h.classDays.length) {
        setSelectedDays(h.classDays);
      }

      // Load fee settings
      if (h.feesEnabled) {
        qs('feesEnabled').checked = true;
        toggleFeeSection(true);
        if (h.feePeriod)      selectFeePeriod(h.feePeriod);
        if (h.feeCurrency)    qs('feeCurrency').value    = h.feeCurrency;
        if (h.feeBankName)    qs('feeBankName').value    = h.feeBankName;
        if (h.feeBankAccount) qs('feeBankAccount').value = h.feeBankAccount;
        if (h.feeStcNumber)   qs('feeStcNumber').value   = h.feeStcNumber;
      }
    }
  }

  // ── Save ──────────────────────────────────────────────────────────────────
  qs("btnSave").onclick = function() {
    const name = qs("className").value.trim();
    if (!name) { showToast(t('enterClassName'), 'warn'); qs("className").focus(); return; }

    const feesEnabled = qs('feesEnabled').checked;

    const existingClass = isEdit ? getHalaqahById(classId) : null;
    const selectedClassDays = getSelectedDays();
    const syncedWeekendDays = selectedClassDays.length
      ? SCHEDULE_DAY_KEYS.filter(d => !selectedClassDays.includes(d))
      : (existingClass && Array.isArray(existingClass.weekendDays) ? existingClass.weekendDays : []);

    const trackScope = qs("classTrackScope") ? qs("classTrackScope").value : (existingClass?.trackScope || 'mixed');
    const juzOrder = qs("classJuzOrder")
      ? (typeof normalizeClassJuzOrder === 'function' ? normalizeClassJuzOrder(qs("classJuzOrder").value) : qs("classJuzOrder").value)
      : (typeof normalizeClassJuzOrder === 'function' ? normalizeClassJuzOrder(existingClass?.juzOrder) : 'standard');

    const halaqah = Object.assign({}, existingClass || {}, {
      id:              isEdit ? classId : uid(),
      name:            name,
      teacher:         qs("teacherName").value.trim(),
      teacherGender:   qs("teacherGender").value,
      classTime:       qs("classTime").value,
      classTimeCustom: qs("classTime").value === 'custom' ? (qs("classTimeCustom").value || '') : '',
      cardTheme:       qs("cardTheme").value || 'none',
      teacherPhoto:    safePhotoUrl(teacherPhotoBase64) || '',
      notes:           qs("notes") ? qs("notes").value.trim() : (existingClass?.notes || ''),
      trackScope:      trackScope === 'qaida' ? 'qaida' : 'mixed',
      juzOrder:        juzOrder,
      classDays:       selectedClassDays,
      weekendDays:     syncedWeekendDays,
      feesEnabled:     feesEnabled,
      feePeriod:       feesEnabled ? qs("feePeriod").value          : '',
      feeCurrency:     feesEnabled ? qs("feeCurrency").value.trim() : '',
      feeBankName:     feesEnabled ? qs("feeBankName").value.trim() : '',
      feeBankAccount:  feesEnabled ? qs("feeBankAccount").value.trim() : '',
      feeStcNumber:    feesEnabled ? qs("feeStcNumber").value.trim() : '',
    });

    if (!saveClass(halaqah)) return;
    location.href = isEdit ? 'class.html?classId=' + encodeURIComponent(halaqah.id) : 'index.html';
  };

  qs("btnDelete").onclick = async function() {
    const h = getHalaqahById(classId);
    const isAr = getLang() !== 'en';
    const confirmed = await showConfirm(t('confirmDeleteClassFull').replace('$1', h ? h.name : ''), {
      title: isAr ? 'حذف الحلقة' : 'Delete Class',
      confirmText: isAr ? 'حذف' : 'Delete',
      cancelText: isAr ? 'إلغاء' : 'Cancel',
      danger: true
    });
    if (confirmed) {
      deleteClass(classId);
      location.href = 'index.html';
    }
  };

  // ── Init ──────────────────────────────────────────────────────────────────
  if (!isEdit) {
    selectSalahTime('dhuhr');
    selectFeePeriod('monthly');
    syncClassJuzOrderVisibility();
  }
})();