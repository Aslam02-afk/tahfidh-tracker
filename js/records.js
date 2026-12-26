// js/records.js — Daily Attendance, Track-Default Session Modes (Tahfidh/Muraja'ah/Qaida/Tilawah/Talqin) & Exam/Lecture Overrides
(function () {
  var studentId    = getQueryParam("studentId");
  var classId      = getQueryParam("classId");
  var paramMode    = getQueryParam("mode");
  var paramExamId  = getQueryParam("examId");
  var paramDate    = getQueryParam("date");
  var student      = getStudentById(studentId);
  if (!classId && student) classId = student.classId;
  var halaqah      = getHalaqahById(classId);
  var today        = halaqah ? getNowInTimezone(halaqah.timezone).dateStr : localDateStr();
  var rawCourse    = student ? String(student.course || 'hifdh').trim().toLowerCase() : 'hifdh';
  var studentTrack = typeof normalizeStudentTrack === 'function'
    ? normalizeStudentTrack(rawCourse)
    : (rawCourse === 'qaida' ? 'qaida' : rawCourse === 'talqin' ? 'talqin' : rawCourse === 'tilawah' ? 'tilawah' : (rawCourse === 'murajaah' || rawCourse === 'murajaa') ? 'murajaa' : 'tahfidh');

  function toRecordMode(val) {
    return typeof normalizeRecordMode === 'function'
      ? normalizeRecordMode(val, studentTrack)
      : (val || studentTrack);
  }

  function getTrackDefaultExamMode() {
    if (window.TahfidhExam && typeof window.TahfidhExam.getDefaultExamModeForTrack === 'function') {
      return window.TahfidhExam.getDefaultExamModeForTrack(studentTrack);
    }
    return studentTrack === 'qaida' ? 'topic' : 'quran';
  }

  // Finalize any ended past regular class days before loading records
  if (classId && typeof finalizeAutoAbsences === 'function') {
    finalizeAutoAbsences(classId);
  }

  if (student && qs("studentNameDisplay")) {
    qs("studentNameDisplay").textContent = student.name;
  }

  // Graceful fallback when studentId is missing or refers to a deleted student
  if (!student) {
    var isArMissing = getLang() !== 'en';
    ['attendanceCard', 'saveCard', 'offDayCard'].forEach(function (id) {
      var el = qs(id);
      if (el) el.style.display = 'none';
    });
    var backHref = classId ? ('class.html?classId=' + encodeURIComponent(classId)) : 'index.html';
    if (qs('courseSection')) {
      qs('courseSection').innerHTML =
        '<section class="card" style="text-align:center; padding:2rem;">' +
          '<div style="font-size:1.05rem; font-weight:900; margin-bottom:8px;">' + escapeHtml(isArMissing ? 'الطالب غير موجود' : 'Student Not Found') + '</div>' +
          '<div style="font-size:0.84rem; color:var(--text-muted); margin-bottom:14px;">' + escapeHtml(isArMissing ? 'ربما تم حذف الطالب أو أن الرابط غير صالح.' : 'This student may have been deleted or the link is invalid.') + '</div>' +
          '<button type="button" class="btn btn-primary" onclick="location.href=\'' + backHref + '\'">' + escapeHtml(isArMissing ? 'العودة' : 'Go Back') + '</button>' +
        '</section>';
    }
    return;
  }

  // ── Page State ────────────────────────────────────────────────────────────
  var currentDate     = (paramDate && /^\d{4}-\d{2}-\d{2}$/.test(paramDate)) ? paramDate : today;
  var currentAtt      = 'present';
  var sessionType     = typeof resolveRecordSessionMode === 'function'
    ? resolveRecordSessionMode({
        classSession: getClassSessionDefault(classId, currentDate),
        studentTrack: studentTrack,
        urlMode: paramMode || (paramExamId ? 'exam' : '')
      })
    : studentTrack;
  var tahfidhOn       = true;
  var murajaahOn      = true;
  var lastHifdhRef    = null;
  var lastMurajaahRef = null;

  // Lecture Form State
  var lectureState = {
    id:    '',
    topic: '',
    note:  ''
  };

  // Exam Form State
  var examState = {
    id:              paramExamId || '',
    examMode:        getTrackDefaultExamMode(), // 'topic' (Qaida default) | 'quran' (Tahfidh/Tilawah/Talqin default)
    topics:          '',
    topicPercent:    '',
    scopeMode:       'single', // 'single' | 'multi' | 'custom'
    singleJuz:       30,
    multiJuz:        [30],
    customTitle:     '',
    customSurahFrom: '',
    customAyahFrom:  '',
    customSurahTo:   '',
    customAyahTo:    '',
    scoringMode:     'rubric', // 'rubric' | 'manual'
    manualPercent:   100,
    mistakes:        window.TahfidhExam ? window.TahfidhExam.createEmptyMistakes() : {},
    passages:        [],
    note:            ''
  };

  // --- Grade calculation (daily Tahfidh/Murajaah) ---
  function calcGrade(errors) {
    var score = Math.max(0, 100 - errors * 5);
    var rating;
    if (score >= 95)      rating = t('excellent');
    else if (score >= 85) rating = t('veryGood');
    else if (score >= 75) rating = t('good');
    else if (score >= 60) rating = t('acceptable');
    else                  rating = t('needsImprovement');
    return { score: score, rating: rating };
  }

  function formatShortDate(ymd) {
    if (!ymd) return '';
    var isAr = getLang() === 'ar';
    return new Date(ymd + 'T00:00:00').toLocaleDateString(isAr ? 'ar-SA' : 'en-US', {
      month: 'short', day: 'numeric'
    });
  }

  // --- Query student's most recent saved Hifdh / Murajaah before currentDate ---
  function findLatestSectionRecord(secType, beforeDate) {
    var data = dbLoad();
    var recs = data.records
      .filter(function(r) {
        if (r.studentId !== studentId) return false;
        if (beforeDate && r.date >= beforeDate) return false;
        if (r.attendance === 'absent' || r.attendance === 'excused' || r.attendance === 'teacher_absent' || r.status === 'teacher_absent') return false;
        if (r.sessionType === 'exam' || r.sessionType === 'dars') return false;
        if (secType === 'tahfidh') {
          return r.tahfidhEnabled !== false && !r.noHifdh && r.tahfidh && (r.tahfidh.surahTo || r.tahfidh.surahFrom);
        }
        return r.murajaahEnabled !== false && r.murajaah && (r.murajaah.surahTo || r.murajaah.surahFrom);
      })
      .sort(function(a, b) { return b.date.localeCompare(a.date); });

    return recs.length ? recs[0] : null;
  }

  function renderLastReadBanners() {
    if (sessionType !== 'tahfidh' && sessionType !== 'murajaa') return;
    var isAr = getLang() === 'ar';

    var tWrap = qs('tahfidhLastBannerWrap');
    if (tWrap) {
      var lastT = findLatestSectionRecord('tahfidh', currentDate);
      lastHifdhRef = lastT;
      if (lastT && lastT.tahfidh) {
        var tf = lastT.tahfidh;
        var endSurah = tf.surahTo || tf.surahFrom;
        var surahTxt = (tf.surahFrom && tf.surahTo && tf.surahFrom !== tf.surahTo)
          ? (tf.surahFrom + ' → ' + tf.surahTo)
          : (endSurah || '');
        var ayahRange = (tf.ayahFrom || tf.ayahTo)
          ? (' ' + toLocaleDigits(tf.ayahFrom || '1', isAr) + '–' + toLocaleDigits(tf.ayahTo || tf.ayahFrom || '', isAr))
          : '';
        var dateTxt = formatShortDate(lastT.date);
        var label = isAr
          ? ('آخر حفظ: ' + surahTxt + ayahRange + (dateTxt ? ' (' + dateTxt + ')' : ''))
          : ('Last Hifdh: ' + surahTxt + ayahRange + (dateTxt ? ' (' + dateTxt + ')' : ''));
        var btnTxt = isAr ? 'متابعة من الآية التالية' : 'Continue from next ayah';

        tWrap.innerHTML = `
          <div class="last-read-banner" id="tahfidhLastBanner">
            <div style="flex:1; min-width:160px; font-weight:700; color:var(--text-main);">${escapeHtml(label)}</div>
            <button type="button" class="last-read-btn" id="tContinueBtn" onclick="continueFromLast('tahfidh')">${escapeHtml(btnTxt)}</button>
          </div>`;
      } else {
        tWrap.innerHTML = '';
      }
    }

    var mWrap = qs('murajaahLastBannerWrap');
    if (mWrap) {
      var lastM = findLatestSectionRecord('murajaah', currentDate);
      lastMurajaahRef = lastM;
      if (lastM && lastM.murajaah) {
        var mf = lastM.murajaah;
        var mEndSurah = mf.surahTo || mf.surahFrom;
        var mSurahTxt = (mf.surahFrom && mf.surahTo && mf.surahFrom !== mf.surahTo)
          ? (mf.surahFrom + ' → ' + mf.surahTo)
          : (mEndSurah || '');
        var mAyahRange = (mf.ayahFrom || mf.ayahTo)
          ? (' ' + toLocaleDigits(mf.ayahFrom || '1', isAr) + '–' + toLocaleDigits(mf.ayahTo || mf.ayahFrom || '', isAr))
          : '';
        var mDateTxt = formatShortDate(lastM.date);
        var mLabel = isAr
          ? ('آخر مراجعة: ' + mSurahTxt + mAyahRange + (mDateTxt ? ' (' + mDateTxt + ')' : ''))
          : ('Last Murajaa: ' + mSurahTxt + mAyahRange + (mDateTxt ? ' (' + mDateTxt + ')' : ''));
        var mBtnTxt = isAr ? 'متابعة من الآية التالية' : 'Continue from next ayah';

        mWrap.innerHTML = `
          <div class="last-read-banner" id="murajaahLastBanner">
            <div style="flex:1; min-width:160px; font-weight:700; color:var(--text-main);">${escapeHtml(mLabel)}</div>
            <button type="button" class="last-read-btn" id="mContinueBtn" onclick="continueFromLast('murajaah')">${escapeHtml(mBtnTxt)}</button>
          </div>`;
      } else {
        mWrap.innerHTML = '';
      }
    }
  }

  window.continueFromLast = function(sec) {
    var rec = sec === 'tahfidh' ? lastHifdhRef : lastMurajaahRef;
    if (!rec) return;
    var dataObj = sec === 'tahfidh' ? rec.tahfidh : rec.murajaah;
    if (!dataObj) return;

    var endSurah = dataObj.surahTo || dataObj.surahFrom;
    var endAyah  = dataObj.ayahTo  || dataObj.ayahFrom || '';
    var nextPos  = getNextAyahPosition(endSurah, endAyah);
    if (!nextPos) return;

    if (sec === 'tahfidh') {
      if (!tahfidhOn) window.toggleSection('tahfidh');
      if (qs('tSurahFrom')) qs('tSurahFrom').value = nextPos.surah;
      if (qs('tSurahTo') && !qs('tSurahTo').value) qs('tSurahTo').value = nextPos.surah;
      if (qs('tAyahFrom'))  qs('tAyahFrom').value  = nextPos.ayah;
      if (qs('tAyahTo'))    qs('tAyahTo').focus();
    } else {
      if (!murajaahOn) window.toggleSection('murajaah');
      if (qs('mSurahFrom')) qs('mSurahFrom').value = nextPos.surah;
      if (qs('mSurahTo') && !qs('mSurahTo').value) qs('mSurahTo').value = nextPos.surah;
      if (qs('mAyahFrom'))  qs('mAyahFrom').value  = nextPos.ayah;
      if (qs('mAyahTo'))    qs('mAyahTo').focus();
    }
  };

  // --- Attendance buttons ---
  window.setAtt = function(status, isAutoTag) {
    currentAtt = status;
    ['present','absent','late','excused'].forEach(function(s) {
      var btn = document.getElementById('att' + s.charAt(0).toUpperCase() + s.slice(1));
      if (!btn) return;
      btn.className = 'btn ' + (s === status ? ('btn-att-' + s) : 'btn-secondary');
      btn.style.background = '';
      btn.style.color = '';
      btn.style.borderColor = '';
    });
    var autoTag = qs('autoAbsentTag');
    if (autoTag) {
      if (isAutoTag && status === 'absent') {
        autoTag.textContent = getLang() === 'ar' ? 'تلقائي' : 'Auto';
        autoTag.style.display = 'inline-block';
      } else {
        autoTag.style.display = 'none';
      }
    }
    var isAway = (status === 'absent' || status === 'excused');
    var courseSection = document.getElementById('courseSection');
    if (courseSection) courseSection.style.display = isAway ? 'none' : '';
  };

  // --- Reusable Accessible Per-Student Track / Session Override Heading Dropdown ---
  function renderSessionHeadingDropdown(activeMode) {
    var safeMode = toRecordMode(activeMode);
    var ariaLbl = escapeHtml(t('sessionTypeLabel'));
    return '<div class="session-heading-dropdown">' +
      '<select id="studentSessionType" class="session-heading-select" aria-label="' + ariaLbl + '">' +
        '<optgroup label="' + escapeHtml(t('regularTracksGroup')) + '">' +
          '<option value="tahfidh"' + (safeMode === 'tahfidh' ? ' selected' : '') + '>' + escapeHtml(t('trackOptionTahfidh')) + '</option>' +
          '<option value="murajaa"' + (safeMode === 'murajaa' ? ' selected' : '') + '>' + escapeHtml(t('trackOptionMurajaa')) + '</option>' +
          '<option value="qaida"'   + (safeMode === 'qaida'   ? ' selected' : '') + '>' + escapeHtml(t('trackOptionQaida'))   + '</option>' +
          '<option value="tilawah"' + (safeMode === 'tilawah' ? ' selected' : '') + '>' + escapeHtml(t('trackOptionTilawah')) + '</option>' +
          '<option value="talqin"'  + (safeMode === 'talqin'  ? ' selected' : '') + '>' + escapeHtml(t('trackOptionTalqin'))  + '</option>' +
        '</optgroup>' +
        '<optgroup label="' + escapeHtml(t('sessionOverridesGroup')) + '">' +
          '<option value="exam"'    + (safeMode === 'exam'    ? ' selected' : '') + '>' + escapeHtml(t('sessionExam'))        + '</option>' +
          '<option value="lecture"' + (safeMode === 'lecture' ? ' selected' : '') + '>' + escapeHtml(t('sessionLecture'))     + '</option>' +
        '</optgroup>' +
      '</select>' +
      '<span class="session-heading-chevron" aria-hidden="true">▾</span>' +
    '</div>';
  }

  function bindSessionHeadingDropdown() {
    var sel = qs('studentSessionType');
    if (!sel) return;
    sel.onchange = function() {
      sessionType = toRecordMode(this.value);
      renderCourseSection();
      renderLastReadBanners();
    };
  }

  // --- Toggle tahfidh / murajaah section ---
  window.toggleSection = function(sec) {
    if (sec === 'tahfidh') {
      tahfidhOn = !tahfidhOn;
      qs('tahfidhFields').style.display  = tahfidhOn ? '' : 'none';
      qs('tahfidhOffMsg').style.display  = tahfidhOn ? 'none' : 'block';
      var btn = qs('tahfidhToggleBtn');
      btn.className   = 'btn ' + (tahfidhOn ? 'btn-primary' : 'btn-secondary');
      btn.textContent = tahfidhOn ? t('tahfidhToggle') : 'OFF';
    } else {
      murajaahOn = !murajaahOn;
      qs('murajaahFields').style.display = murajaahOn ? '' : 'none';
      qs('murajaahOffMsg').style.display = murajaahOn ? 'none' : 'block';
      var btn2 = qs('murajaahToggleBtn');
      btn2.className   = 'btn ' + (murajaahOn ? 'btn-primary' : 'btn-secondary');
      btn2.textContent = murajaahOn ? t('murajaahToggle') : 'OFF';
    }
  };

  // --- Mistakes counter (Tahfidh / Murajaah / Tilawah) ---
  window.changeErr = function(sec, delta) {
    var id = sec === 'tahfidh' ? 'tErrors' : (sec === 'tilawah' ? 'tiErrors' : 'mErrors');
    var next = Math.max(0, (parseInt(qs(id).textContent, 10) || 0) + delta);
    qs(id).textContent = next;
    updateGrade(sec, next);
  };

  function updateGrade(sec, errors) {
    var g = calcGrade(errors);
    var scoreEl = qs(sec === 'tahfidh' ? 'tScore' : (sec === 'tilawah' ? 'tiScore' : 'mScore'));
    var gradeEl = qs(sec === 'tahfidh' ? 'tGrade' : (sec === 'tilawah' ? 'tiGrade' : 'mGrade'));
    if (scoreEl) scoreEl.textContent = g.score;
    if (gradeEl) {
      var starIco = typeof ttIcon === 'function' ? ttIcon('star-filled', { size: 13 }) : '';
      gradeEl.innerHTML = g.rating
        ? '<span style="display:inline-flex; align-items:center; gap:4px; color:var(--brand-gold-text);">' + starIco + '<span style="color:var(--text-muted);">' + escapeHtml(g.rating) + '</span></span>'
        : '';
    }
  }

  // ── Exam Form Helpers ────────────────────────────────────────────────────
  function syncExamInputsToState() {
    if (qs('examTopicsInput')) examState.topics          = qs('examTopicsInput').value;
    if (qs('examTopicPct'))    examState.topicPercent    = qs('examTopicPct').value;
    if (qs('examSingleJuz'))   examState.singleJuz       = Number(qs('examSingleJuz').value) || 30;
    if (qs('examCustomTitle')) examState.customTitle     = qs('examCustomTitle').value.trim();
    if (qs('examSurahFrom'))   examState.customSurahFrom = qs('examSurahFrom').value.trim();
    if (qs('examAyahFrom'))    examState.customAyahFrom  = qs('examAyahFrom').value.trim();
    if (qs('examSurahTo'))     examState.customSurahTo   = qs('examSurahTo').value.trim();
    if (qs('examAyahTo'))      examState.customAyahTo    = qs('examAyahTo').value.trim();
    if (qs('examManualPct'))   examState.manualPercent   = Number(qs('examManualPct').value);
    if (qs('examNote'))        examState.note            = qs('examNote').value;
  }

  function refreshTopicExamScorePreview() {
    var previewEl = qs('examTopicGradePreview');
    if (!previewEl) return;
    var isAr = getLang() !== 'en';
    var raw = String(examState.topicPercent != null ? examState.topicPercent : '').trim();
    if (raw === '' || Number.isNaN(Number(raw))) {
      previewEl.style.display = 'none';
      return;
    }
    var pct = Math.max(0, Math.min(100, Math.round(Number(raw) * 10) / 10));
    var ex = window.TahfidhExam;
    var g = ex ? ex.getExamGrade(pct) : { key: pct >= 60 ? 'pass' : 'fail', letter: '', ar: '', en: '', color: '#047857', bg: '#D1FAE5' };
    var gTxt = ex ? ex.formatGradeBadgeText(g, isAr) : (isAr ? g.ar : g.en);
    var passed = pct >= 60;
    var statusIcon = typeof ttIcon === 'function' ? ttIcon(passed ? 'check-circle' : 'x-circle', { size: 15 }) : '';
    var statusTxt = passed ? t('examPassStatus') : t('examFailStatus');
    previewEl.style.display = 'flex';
    previewEl.innerHTML =
      '<div style="display:flex; align-items:center; gap:8px;">' +
        '<span style="font-size:1.35rem; font-weight:900; color:var(--primary);">' + escapeHtml(pct) + '%</span>' +
        '<span class="exam-grade-pill" style="background:' + g.bg + '; color:' + g.color + ';">' + escapeHtml(gTxt) + '</span>' +
      '</div>' +
      '<span style="display:inline-flex; align-items:center; gap:5px; font-size:0.8rem; font-weight:800; color:' + (passed ? '#15803D' : '#B91C1C') + ';">' +
        statusIcon + '<span>' + escapeHtml(statusTxt) + '</span>' +
      '</span>';
  }

  function getEffectiveExamResult() {
    var ex = window.TahfidhExam;
    if (!ex) return { hifdhScore: 70, tajweedScore: 20, fluencyScore: 10, percentage: 100, grade: { key: 'exceptional', letter: 'A+', en: 'Exceptional', ar: 'ممتاز مرتفع', color: '#047857', bg: '#D1FAE5' } };
    if (examState.scoringMode === 'manual') {
      var pct = Math.max(0, Math.min(100, Math.round((Number(examState.manualPercent) || 0) * 10) / 10));
      return {
        hifdhScore:   null,
        tajweedScore: null,
        fluencyScore: null,
        percentage:   pct,
        grade:        ex.getExamGrade(pct)
      };
    }
    return ex.calculateRubricScore(examState.mistakes);
  }

  function refreshExamScorePreview() {
    var isAr = getLang() !== 'en';
    var calc = getEffectiveExamResult();
    var ex = window.TahfidhExam;
    var pctEl = qs('examLivePct');
    var grdEl = qs('examLiveGrade');
    var brkEl = qs('examLiveBreakdown');
    if (pctEl) pctEl.textContent = calc.percentage + '%';
    if (grdEl && ex) {
      grdEl.textContent = ex.formatGradeBadgeText(calc.grade, isAr);
      grdEl.style.background = calc.grade.bg;
      grdEl.style.color = calc.grade.color;
    }
    if (brkEl) {
      if (examState.scoringMode === 'manual') {
        brkEl.innerHTML = '<span class="exam-mini-chip">' + escapeHtml(isAr ? 'إدخال يدوي مباشر' : 'Direct Manual Percentage') + '</span>';
      } else {
        brkEl.innerHTML =
          '<span class="exam-mini-chip">' + escapeHtml(isAr ? 'الحفظ' : 'Hifdh') + ': ' + calc.hifdhScore + '/70</span> ' +
          '<span class="exam-mini-chip">' + escapeHtml(isAr ? 'التجويد' : 'Tajweed') + ': ' + calc.tajweedScore + '/20</span> ' +
          '<span class="exam-mini-chip">' + escapeHtml(isAr ? 'الطلاقة' : 'Fluency') + ': ' + calc.fluencyScore + '/10</span>';
      }
    }
    var rH = qs('rubricHifdhVal');
    var rT = qs('rubricTajweedVal');
    var rF = qs('rubricFluencyVal');
    if (rH && calc.hifdhScore != null)   rH.textContent = calc.hifdhScore + '/70';
    if (rT && calc.tajweedScore != null) rT.textContent = calc.tajweedScore + '/20';
    if (rF && calc.fluencyScore != null) rF.textContent = calc.fluencyScore + '/10';

    // Update mistake badge counts
    ['forgotAyah','promptNeeded','wordMistake','tajweedMajor','tajweedMinor','fluencyMajor','fluencyMinor'].forEach(function(k) {
      var badge = qs('cnt_' + k);
      if (badge) {
        var n = Number(examState.mistakes[k]) || 0;
        badge.textContent = n;
        badge.style.display = n > 0 ? 'inline-block' : 'none';
      }
    });
  }

  function renderExamSection() {
    var isAr = getLang() !== 'en';
    var ex = window.TahfidhExam;
    var isTopicMode = examState.examMode === 'topic';
    var showLiveExamBtn = ex && typeof ex.isLiveExamEnabledForMode === 'function'
      ? ex.isLiveExamEnabledForMode(examState.examMode)
      : !isTopicMode;
    var noteIco = typeof ttIcon === 'function' ? ttIcon('file-text', { size: 15 }) : '';
    var bookIco = typeof ttIcon === 'function' ? ttIcon('book-open', { size: 15 }) : '';

    var switcherHtml = `
      <div class="exam-mode-switcher" role="tablist" aria-label="${escapeHtml(t('sessionExam'))}">
        <button type="button" role="tab" aria-selected="${isTopicMode ? 'true' : 'false'}"
          class="exam-mode-pill-btn${isTopicMode ? ' active' : ''}" data-exam-mode="topic">
          ${noteIco}<span>${escapeHtml(t('examModeTopic'))}</span>
        </button>
        <button type="button" role="tab" aria-selected="${!isTopicMode ? 'true' : 'false'}"
          class="exam-mode-pill-btn${!isTopicMode ? ' active' : ''}" data-exam-mode="quran">
          ${bookIco}<span>${escapeHtml(t('examModeQuran'))}</span>
        </button>
      </div>`;

    if (isTopicMode) {
      var topicHtml = `
        <section class="card">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:10px;">
            ${renderSessionHeadingDropdown('exam')}
            <span class="session-badge-exam">${typeof ttIcon === 'function' ? ttIcon('trophy', { size: 13 }) : ''}<span>${escapeHtml(t('topicExamTitle'))}</span></span>
          </div>

          ${switcherHtml}

          <div class="form-group">
            <label class="form-label" for="examTopicsInput">${escapeHtml(t('examinedTopicsLabel'))}</label>
            <textarea id="examTopicsInput" class="form-input" rows="2" placeholder="${escapeHtml(t('examinedTopicsPh'))}">${escapeHtml(examState.topics || '')}</textarea>
          </div>

          <div class="form-group">
            <label class="form-label" for="examTopicPct">${escapeHtml(t('examPercentageLabel'))}</label>
            <input id="examTopicPct" type="number" min="0" max="100" step="0.5" class="form-input" value="${escapeHtml(examState.topicPercent !== '' && examState.topicPercent != null ? examState.topicPercent : '')}" placeholder="0 – 100" />
            <div id="examTopicGradePreview" class="topic-exam-score-preview" style="display:none;"></div>
          </div>

          <div class="form-group" style="margin-bottom:0;">
            <label class="form-label" for="examNote" data-i18n="sessionNoteLabel">${escapeHtml(t('sessionNoteLabel'))}</label>
            <textarea id="examNote" class="form-input" rows="3" placeholder="${escapeHtml(isAr ? 'ملاحظات حول أداء الطالب في الاختبار...' : 'Notes on student exam performance...')}">${escapeHtml(examState.note)}</textarea>
          </div>
        </section>`;

      qs('courseSection').innerHTML = topicHtml;
      var topicSecEl = qs('courseSection');
      topicSecEl.onclick = function(e) {
        var switchBtn = e.target.closest('[data-exam-mode]');
        if (switchBtn) {
          syncExamInputsToState();
          examState.examMode = switchBtn.dataset.examMode === 'topic' ? 'topic' : 'quran';
          renderExamSection();
        }
      };
      if (qs('examTopicPct')) {
        qs('examTopicPct').oninput = function() {
          examState.topicPercent = this.value;
          refreshTopicExamScorePreview();
        };
      }
      if (qs('examTopicsInput')) {
        qs('examTopicsInput').oninput = function() {
          examState.topics = this.value;
        };
      }
      bindSessionHeadingDropdown();
      refreshTopicExamScorePreview();
      if (typeof applyLang === 'function') applyLang();
      return;
    }

    var activeOrder = (typeof getEffectiveJuzOrder === 'function')
      ? getEffectiveJuzOrder(student, halaqah)
      : 'standard';
    var orderHint = activeOrder === 'reverse'
      ? (isAr ? 'الترتيب العكسي للحفظ: الجزء 1 = عمّ ← الجزء 30 = الم' : "Reverse Order: Juz 1 = 'Amma (عمّ) → Juz 30 = Al-Baqarah (الم)")
      : (isAr ? 'الترتيب العادي للمصحف: الجزء 1 = الم ← الجزء 30 = عمّ' : "Standard Order: Juz 1 = Al-Baqarah (الم) → Juz 30 = 'Amma (عمّ)");

    var juzOptions = '';
    for (var d = 1; d <= 30; d++) {
      var mJuz = ex ? ex.toMushafJuz(d, activeOrder) : d;
      var lbl = ex
        ? ex.formatJuzLabel(mJuz, { isAr: isAr, order: activeOrder })
        : (isAr ? ('الجزء ' + d) : ('Juz ' + d));
      juzOptions += '<option value="' + mJuz + '"' + (mJuz === examState.singleJuz ? ' selected' : '') + '>' +
        escapeHtml(lbl) + '</option>';
    }
    var multiChips = '';
    for (var md = 1; md <= 30; md++) {
      var mmJuz = ex ? ex.toMushafJuz(md, activeOrder) : md;
      var isSel = examState.multiJuz.indexOf(mmJuz) >= 0;
      var jNameAr = ex ? ex.getJuzName(mmJuz).ar : '';
      var chipTitle = ex ? ex.formatJuzLabel(mmJuz, { isAr: isAr, order: activeOrder }) : String(md);
      multiChips += '<button type="button" class="juz-chip' + (isSel ? ' active' : '') + '" data-multi-juz="' + mmJuz + '" title="' + escapeHtml(chipTitle) + '">' +
        '<div>' + md + '</div>' +
        (jNameAr ? '<div style="font-size:0.58rem;font-weight:600;opacity:0.8;line-height:1.1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + escapeHtml(jNameAr) + '</div>' : '') +
        '</button>';
    }

    var liveBtnHtml = showLiveExamBtn
      ? `<button type="button" id="startLiveExamBtn" class="btn btn-primary tt-icon-inline" style="font-size:0.82rem; padding:0.45rem 0.85rem;">
            ${bookIco}
            <span>${escapeHtml(t('startLiveExam'))}</span>
          </button>`
      : '';

    var html = `
      <section class="card">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:10px;">
          ${renderSessionHeadingDropdown('exam')}
          ${liveBtnHtml}
        </div>

        ${switcherHtml}

        <!-- Juz / Scope Mode Tabs -->
        <div style="display:flex; gap:6px; margin-bottom:12px;">
          <button type="button" class="btn ${examState.scopeMode === 'single' ? 'btn-primary' : 'btn-secondary'}" style="flex:1; padding:0.45rem 0.3rem; font-size:0.78rem;" data-exam-scope="single">${escapeHtml(isAr ? 'جزء واحد' : 'Single Juz')}</button>
          <button type="button" class="btn ${examState.scopeMode === 'multi' ? 'btn-primary' : 'btn-secondary'}" style="flex:1; padding:0.45rem 0.3rem; font-size:0.78rem;" data-exam-scope="multi">${escapeHtml(isAr ? 'أجزاء متعددة' : 'Multiple Juz')}</button>
          <button type="button" class="btn ${examState.scopeMode === 'custom' ? 'btn-primary' : 'btn-secondary'}" style="flex:1; padding:0.45rem 0.3rem; font-size:0.78rem;" data-exam-scope="custom">${escapeHtml(isAr ? 'نطاق مخصص' : 'Custom Range')}</button>
        </div>

        <div id="examScopeSingle" style="display:${examState.scopeMode === 'single' ? 'block' : 'none'}; margin-bottom:12px;">
          <label class="form-label" for="examSingleJuz">${escapeHtml(isAr ? 'اختر الجزء (1–30)' : 'Select Juz (1–30)')}</label>
          <select id="examSingleJuz" class="form-input form-select">${juzOptions}</select>
          <div style="font-size:0.72rem; color:var(--text-muted); margin-top:4px;">${escapeHtml(orderHint)}</div>
        </div>

        <div id="examScopeMulti" style="display:${examState.scopeMode === 'multi' ? 'block' : 'none'}; margin-bottom:12px;">
          <label class="form-label">${escapeHtml(isAr ? 'اختر الأجزاء (اضغط للتحديد)' : 'Select Multiple Juz (tap to toggle)')}</label>
          <div class="juz-chip-grid" id="examMultiJuzGrid">${multiChips}</div>
          <div style="font-size:0.72rem; color:var(--text-muted); margin-top:6px;">${escapeHtml(orderHint)}</div>
        </div>

        <div id="examScopeCustom" style="display:${examState.scopeMode === 'custom' ? 'block' : 'none'}; margin-bottom:12px;">
          <div class="form-group">
            <label class="form-label" for="examCustomTitle">${escapeHtml(isAr ? 'عنوان الاختبار (اختياري)' : 'Custom Exam Title (optional)')}</label>
            <input id="examCustomTitle" class="form-input" value="${escapeHtml(examState.customTitle)}" placeholder="${escapeHtml(isAr ? 'مثال: اختبار نصف سورة البقرة' : 'e.g., Half Surah Al-Baqarah')}" />
          </div>
          <div class="grid-2">
            <div class="form-group">
              <label class="form-label">${escapeHtml(t('fromSurah'))}</label>
              <div id="examSurahFromWrap"></div>
            </div>
            <div class="form-group">
              <label class="form-label" for="examAyahFrom">${escapeHtml(t('fromAyah'))}</label>
              <input id="examAyahFrom" type="number" min="1" class="form-input" value="${escapeHtml(examState.customAyahFrom)}" placeholder="1" />
            </div>
            <div class="form-group">
              <label class="form-label">${escapeHtml(t('toSurah'))}</label>
              <div id="examSurahToWrap"></div>
            </div>
            <div class="form-group">
              <label class="form-label" for="examAyahTo">${escapeHtml(t('toAyah'))}</label>
              <input id="examAyahTo" type="number" min="1" class="form-input" value="${escapeHtml(examState.customAyahTo)}" placeholder="50" />
            </div>
          </div>
        </div>

        <!-- Live Score & Grade Summary -->
        <div class="live-exam-scorebar">
          <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap;">
            <div style="display:flex; align-items:center; gap:8px;">
              <span id="examLivePct" style="font-size:1.55rem; font-weight:900; color:var(--primary);">100%</span>
              <span id="examLiveGrade" class="exam-grade-pill"></span>
            </div>
            <div id="examLiveBreakdown" style="display:flex; gap:4px; font-size:0.74rem; font-weight:800; flex-wrap:wrap;"></div>
          </div>
        </div>

        <!-- Rubric vs Manual Percentage Toggle -->
        <div style="display:flex; gap:6px; margin-bottom:12px;">
          <button type="button" class="btn ${examState.scoringMode === 'rubric' ? 'btn-primary' : 'btn-secondary'}" style="flex:1; font-size:0.78rem; padding:0.45rem;" data-score-mode="rubric">
            ${escapeHtml(isAr ? 'تقييم تفصيلي (70 / 20 / 10)' : 'Weighted Rubric (70 / 20 / 10)')}
          </button>
          <button type="button" class="btn ${examState.scoringMode === 'manual' ? 'btn-primary' : 'btn-secondary'}" style="flex:1; font-size:0.78rem; padding:0.45rem;" data-score-mode="manual">
            ${escapeHtml(isAr ? 'إدخال النسبة يدوياً (%)' : 'Direct Manual (%)')}
          </button>
        </div>

        <!-- Weighted Rubric 70/20/10 -->
        <div id="examRubricFields" style="display:${examState.scoringMode === 'rubric' ? 'flex' : 'none'}; flex-direction:column; gap:8px; margin-bottom:12px;">
          <div class="live-rubric-group">
            <div class="live-rubric-hdr">
              <span>${escapeHtml(isAr ? 'الحفظ (70%)' : 'Hifdh (70%)')}</span>
              <span class="live-rubric-stepper">
                <button type="button" class="live-step-btn" data-f-adj="hifdhAdj" data-delta="-1" aria-label="Decrease Hifdh">−</button>
                <b id="rubricHifdhVal">70/70</b>
                <button type="button" class="live-step-btn" data-f-adj="hifdhAdj" data-delta="1" aria-label="Increase Hifdh">+</button>
              </span>
            </div>
            <div class="live-deduct-row">
              <button type="button" class="live-deduct-btn" data-f-mistake="forgotAyah">${escapeHtml(isAr ? 'نسيان آية' : 'Forgot Ayah')} <b>−5</b> <span id="cnt_forgotAyah" class="live-deduct-cnt" style="display:none;">0</span></button>
              <button type="button" class="live-deduct-btn" data-f-mistake="promptNeeded">${escapeHtml(isAr ? 'فتح / تلقين' : 'Prompt')} <b>−2</b> <span id="cnt_promptNeeded" class="live-deduct-cnt" style="display:none;">0</span></button>
              <button type="button" class="live-deduct-btn" data-f-mistake="wordMistake">${escapeHtml(isAr ? 'خطأ كلمة' : 'Word')} <b>−1</b> <span id="cnt_wordMistake" class="live-deduct-cnt" style="display:none;">0</span></button>
            </div>
          </div>

          <div class="live-rubric-group">
            <div class="live-rubric-hdr">
              <span>${escapeHtml(isAr ? 'التجويد (20%)' : 'Tajweed (20%)')}</span>
              <span class="live-rubric-stepper">
                <button type="button" class="live-step-btn" data-f-adj="tajweedAdj" data-delta="-1" aria-label="Decrease Tajweed">−</button>
                <b id="rubricTajweedVal">20/20</b>
                <button type="button" class="live-step-btn" data-f-adj="tajweedAdj" data-delta="1" aria-label="Increase Tajweed">+</button>
              </span>
            </div>
            <div class="live-deduct-row">
              <button type="button" class="live-deduct-btn" data-f-mistake="tajweedMajor">${escapeHtml(isAr ? 'تجويد جلي' : 'Tajweed −2')} <b>−2</b> <span id="cnt_tajweedMajor" class="live-deduct-cnt" style="display:none;">0</span></button>
              <button type="button" class="live-deduct-btn" data-f-mistake="tajweedMinor">${escapeHtml(isAr ? 'تجويد خفي' : 'Tajweed −1')} <b>−1</b> <span id="cnt_tajweedMinor" class="live-deduct-cnt" style="display:none;">0</span></button>
            </div>
          </div>

          <div class="live-rubric-group">
            <div class="live-rubric-hdr">
              <span>${escapeHtml(isAr ? 'الطلاقة والتلاوة (10%)' : 'Fluency & Recitation (10%)')}</span>
              <span class="live-rubric-stepper">
                <button type="button" class="live-step-btn" data-f-adj="fluencyAdj" data-delta="-0.5" aria-label="Decrease Fluency">−</button>
                <b id="rubricFluencyVal">10/10</b>
                <button type="button" class="live-step-btn" data-f-adj="fluencyAdj" data-delta="0.5" aria-label="Increase Fluency">+</button>
              </span>
            </div>
            <div class="live-deduct-row">
              <button type="button" class="live-deduct-btn" data-f-mistake="fluencyMajor">${escapeHtml(isAr ? 'تردد كبير' : 'Hesitation')} <b>−1</b> <span id="cnt_fluencyMajor" class="live-deduct-cnt" style="display:none;">0</span></button>
              <button type="button" class="live-deduct-btn" data-f-mistake="fluencyMinor">${escapeHtml(isAr ? 'تردد خفيف' : 'Slight Pause')} <b>−0.5</b> <span id="cnt_fluencyMinor" class="live-deduct-cnt" style="display:none;">0</span></button>
              <button type="button" class="live-deduct-btn live-reset-btn" id="examResetRubricBtn">↺ ${escapeHtml(isAr ? 'تصفير' : 'Reset')}</button>
            </div>
          </div>
        </div>

        <!-- Direct Manual Percentage -->
        <div id="examManualFields" style="display:${examState.scoringMode === 'manual' ? 'block' : 'none'}; margin-bottom:12px;">
          <label class="form-label" for="examManualPct">${escapeHtml(isAr ? 'النسبة المئوية (0–100)' : 'Percentage Score (0–100)')}</label>
          <input id="examManualPct" type="number" min="0" max="100" step="0.5" class="form-input" value="${escapeHtml(examState.manualPercent)}" />
        </div>

        <!-- Exam Note (always visible & saved) -->
        <div class="form-group" style="margin-bottom:0;">
          <label class="form-label" for="examNote" data-i18n="sessionNoteLabel">${escapeHtml(t('sessionNoteLabel'))}</label>
          <textarea id="examNote" class="form-input" rows="3" placeholder="${escapeHtml(isAr ? 'ملاحظات حول أداء الطالب في الاختبار...' : 'Notes on student exam performance...')}">${escapeHtml(examState.note)}</textarea>
        </div>
      </section>`;

    qs('courseSection').innerHTML = html;
    if (qs('examSurahFromWrap')) qs('examSurahFromWrap').innerHTML = surahSearchInput('examSurahFrom', examState.customSurahFrom);
    if (qs('examSurahToWrap'))   qs('examSurahToWrap').innerHTML   = surahSearchInput('examSurahTo',   examState.customSurahTo);

    // Wire Exam Form interactions
    var secEl = qs('courseSection');
    secEl.onclick = function(e) {
      var switchBtn = e.target.closest('[data-exam-mode]');
      if (switchBtn) {
        syncExamInputsToState();
        examState.examMode = switchBtn.dataset.examMode === 'topic' ? 'topic' : 'quran';
        renderExamSection();
        return;
      }
      var scopeBtn = e.target.closest('[data-exam-scope]');
      if (scopeBtn) {
        syncExamInputsToState();
        examState.scopeMode = scopeBtn.dataset.examScope;
        renderExamSection();
        return;
      }
      var multiBtn = e.target.closest('[data-multi-juz]');
      if (multiBtn) {
        var jNum = Number(multiBtn.dataset.multiJuz);
        var idx = examState.multiJuz.indexOf(jNum);
        if (idx >= 0) {
          if (examState.multiJuz.length > 1) examState.multiJuz.splice(idx, 1);
        } else {
          examState.multiJuz.push(jNum);
          examState.multiJuz.sort(function(a, b) { return a - b; });
        }
        multiBtn.classList.toggle('active', examState.multiJuz.indexOf(jNum) >= 0);
        return;
      }
      var modeBtn = e.target.closest('[data-score-mode]');
      if (modeBtn) {
        syncExamInputsToState();
        examState.scoringMode = modeBtn.dataset.scoreMode;
        renderExamSection();
        return;
      }
      var mBtn = e.target.closest('[data-f-mistake]');
      if (mBtn) {
        var k = mBtn.dataset.fMistake;
        examState.mistakes[k] = (Number(examState.mistakes[k]) || 0) + 1;
        refreshExamScorePreview();
        return;
      }
      var aBtn = e.target.closest('[data-f-adj]');
      if (aBtn) {
        var ak = aBtn.dataset.fAdj;
        var delta = Number(aBtn.dataset.delta) || 0;
        examState.mistakes[ak] = Math.round(((Number(examState.mistakes[ak]) || 0) + delta) * 10) / 10;
        refreshExamScorePreview();
        return;
      }
      if (e.target.closest('#examResetRubricBtn')) {
        examState.mistakes = window.TahfidhExam.createEmptyMistakes();
        refreshExamScorePreview();
        return;
      }
      if (e.target.closest('#startLiveExamBtn')) {
        syncExamInputsToState();
        var params = new URLSearchParams();
        if (studentId) params.set('studentId', studentId);
        if (classId)   params.set('classId', classId);
        if (currentDate) params.set('date', currentDate);
        if (examState.id) params.set('examId', examState.id);
        params.set('scope', examState.scopeMode || 'single');
        if (examState.scopeMode === 'multi') {
          params.set('juz', (examState.multiJuz && examState.multiJuz.length ? examState.multiJuz : [30]).join(','));
        } else if (examState.scopeMode === 'single') {
          params.set('juz', String(examState.singleJuz || 30));
        } else {
          if (examState.customTitle)     params.set('customTitle', examState.customTitle);
          if (examState.customSurahFrom) params.set('surahFrom', examState.customSurahFrom);
          if (examState.customAyahFrom)  params.set('ayahFrom', examState.customAyahFrom);
          if (examState.customSurahTo)   params.set('surahTo', examState.customSurahTo);
          if (examState.customAyahTo)    params.set('ayahTo', examState.customAyahTo);
        }
        if (examState.note && examState.note.trim()) {
          params.set('note', examState.note.trim());
        }
        location.href = 'live-exam.html?' + params.toString();
      }
    };

    if (qs('examManualPct')) {
      qs('examManualPct').oninput = function() {
        examState.manualPercent = Number(this.value);
        refreshExamScorePreview();
      };
    }

    bindSessionHeadingDropdown();
    refreshExamScorePreview();
    if (typeof applyLang === 'function') applyLang();
  }

  function renderLectureSection() {
    var isAr = getLang() !== 'en';
    var bookIco = typeof ttIcon === 'function' ? ttIcon('book-open', { size: 14 }) : '';
    qs('courseSection').onclick = null;
    qs('courseSection').innerHTML = `
      <section class="card">
        <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap; margin-bottom:12px;">
          ${renderSessionHeadingDropdown('lecture')}
          <span class="session-badge-dars">${bookIco}<span>${escapeHtml(t('sessionLecture'))}</span></span>
        </div>
        <div class="form-group">
          <label class="form-label" for="lectureTopic">${escapeHtml(t('lectureTopicLabel'))}</label>
          <input id="lectureTopic" type="text" class="form-input" value="${escapeHtml(lectureState.topic || '')}" placeholder="${escapeHtml(t('lectureTopicPh'))}" />
        </div>
        <div class="form-group" style="margin-bottom:0;">
          <label class="form-label" for="lectureNote" data-i18n="sessionNoteLabel">${escapeHtml(t('sessionNoteLabel'))}</label>
          <textarea id="lectureNote" class="form-input" rows="3" placeholder="${escapeHtml(isAr ? 'ملاحظات حول الدرس ومشاركة الطالب...' : 'Notes about the lecture and student participation...')}">${escapeHtml(lectureState.note || '')}</textarea>
        </div>
      </section>`;
    bindSessionHeadingDropdown();
    if (typeof applyLang === 'function') applyLang();
  }

  // --- Render Active Track Form (Tahfidh / Muraja'ah / Qaida / Tilawah / Talqin) or Override (Exam / Lecture) ---
  function renderCourseSection() {
    var mode = toRecordMode(sessionType);
    if (mode === 'exam') {
      renderExamSection();
      return;
    }
    if (mode === 'lecture') {
      renderLectureSection();
      return;
    }

    qs('courseSection').onclick = null;
    var html = '';

    if (mode === 'tahfidh') {
      html += `
      <section class="card">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:10px;">
          ${renderSessionHeadingDropdown('tahfidh')}
          <button id="tahfidhToggleBtn" class="btn btn-primary" style="font-size:0.82rem; padding:0.45rem 0.9rem; flex-shrink:0;" onclick="toggleSection('tahfidh')">${t('tahfidhToggle')}</button>
        </div>
        <div id="tahfidhLastBannerWrap"></div>
        <div id="tahfidhFields">
          <div class="grid-2">
            <div class="form-group">
              <label class="form-label" data-i18n="fromSurah">من سورة</label>
              <div id="tSurahFromWrap"></div>
            </div>
            <div class="form-group">
              <label class="form-label" data-i18n="fromAyah">من آية</label>
              <input id="tAyahFrom" type="number" class="form-input" placeholder="1" min="1" />
            </div>
            <div class="form-group">
              <label class="form-label" data-i18n="toSurah">إلى سورة</label>
              <div id="tSurahToWrap"></div>
            </div>
            <div class="form-group">
              <label class="form-label" data-i18n="toAyah">إلى آية</label>
              <input id="tAyahTo" type="number" class="form-input" placeholder="10" min="1" />
            </div>
          </div>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-top:8px;">
            <div class="sub-stat-box">
              <div style="font-weight:700; margin-bottom:8px;" data-i18n="mistakes">الأخطاء</div>
              <div style="display:flex; align-items:center; gap:10px;">
                <button onclick="changeErr('tahfidh',-1)" class="btn btn-secondary err-step-btn" aria-label="Decrease mistakes">−</button>
                <div id="tErrors" style="font-size:1.3rem; font-weight:900; min-width:24px; text-align:center;">0</div>
                <button onclick="changeErr('tahfidh',1)" class="btn btn-secondary err-step-btn" aria-label="Increase mistakes">+</button>
              </div>
            </div>
            <div class="sub-stat-box">
              <div style="font-weight:700; margin-bottom:4px;" data-i18n="score">الدرجة</div>
              <div id="tScore" style="font-size:1.4rem; font-weight:900; color:var(--primary);">100</div>
              <div id="tGrade" style="font-size:0.8rem; color:var(--text-muted); margin-top:2px;"><span style="display:inline-flex; align-items:center; gap:4px; color:var(--brand-gold-text);">${typeof ttIcon === 'function' ? ttIcon('star-filled', { size: 13 }) : ''}<span style="color:var(--text-muted);">${t('excellent')}</span></span></div>
            </div>
          </div>
        </div>
        <div id="tahfidhOffMsg" style="display:none; text-align:center; padding:0.75rem; color:var(--text-muted); font-weight:700;">OFF</div>
        <div class="form-group" style="margin-top:12px; margin-bottom:0;">
          <label class="form-label" data-i18n="hifdhNotes">ملاحظات الحفظ</label>
          <textarea id="tNotes" class="form-input" rows="2" data-i18n-ph="notesPh" placeholder="${escapeHtml(t('notesPh'))}"></textarea>
        </div>
      </section>`;
    }

    if (mode === 'tahfidh' || mode === 'murajaa') {
      html += `
      <section class="card">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:10px;">
          ${mode === 'murajaa' ? renderSessionHeadingDropdown('murajaa') : '<div style="font-size:1.05rem; font-weight:900;" data-i18n="murajaah">المراجعة</div>'}
          <button id="murajaahToggleBtn" class="btn btn-primary" style="font-size:0.82rem; padding:0.45rem 0.9rem; flex-shrink:0;" onclick="toggleSection('murajaah')">${t('murajaahToggle')}</button>
        </div>
        <div id="murajaahLastBannerWrap"></div>
        <div id="murajaahFields">
          <div class="grid-2">
            <div class="form-group">
              <label class="form-label" data-i18n="fromSurah">من سورة</label>
              <div id="mSurahFromWrap"></div>
            </div>
            <div class="form-group">
              <label class="form-label" data-i18n="fromAyah">من آية</label>
              <input id="mAyahFrom" type="number" class="form-input" placeholder="1" min="1" />
            </div>
            <div class="form-group">
              <label class="form-label" data-i18n="toSurah">إلى سورة</label>
              <div id="mSurahToWrap"></div>
            </div>
            <div class="form-group">
              <label class="form-label" data-i18n="toAyah">إلى آية</label>
              <input id="mAyahTo" type="number" class="form-input" placeholder="10" min="1" />
            </div>
          </div>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-top:8px;">
            <div class="sub-stat-box">
              <div style="font-weight:700; margin-bottom:8px;" data-i18n="mistakes">الأخطاء</div>
              <div style="display:flex; align-items:center; gap:10px;">
                <button onclick="changeErr('murajaah',-1)" class="btn btn-secondary err-step-btn" aria-label="Decrease mistakes">−</button>
                <div id="mErrors" style="font-size:1.3rem; font-weight:900; min-width:24px; text-align:center;">0</div>
                <button onclick="changeErr('murajaah',1)" class="btn btn-secondary err-step-btn" aria-label="Increase mistakes">+</button>
              </div>
            </div>
            <div class="sub-stat-box">
              <div style="font-weight:700; margin-bottom:4px;" data-i18n="score">الدرجة</div>
              <div id="mScore" style="font-size:1.4rem; font-weight:900; color:var(--primary);">100</div>
              <div id="mGrade" style="font-size:0.8rem; color:var(--text-muted); margin-top:2px;"><span style="display:inline-flex; align-items:center; gap:4px; color:var(--brand-gold-text);">${typeof ttIcon === 'function' ? ttIcon('star-filled', { size: 13 }) : ''}<span style="color:var(--text-muted);">${t('excellent')}</span></span></div>
            </div>
          </div>
        </div>
        <div id="murajaahOffMsg" style="display:none; text-align:center; padding:0.75rem; color:var(--text-muted); font-weight:700;">OFF</div>
        <div class="form-group" style="margin-top:12px; margin-bottom:0;">
          <label class="form-label" data-i18n="murajaahNotes">ملاحظات المراجعة</label>
          <textarea id="mNotes" class="form-input" rows="2" data-i18n-ph="notesPh" placeholder="${escapeHtml(t('notesPh'))}"></textarea>
        </div>
      </section>`;
    }

    if (mode === 'tilawah') {
      html += `
      <section class="card">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:12px;">
          ${renderSessionHeadingDropdown('tilawah')}
          <span class="badge" style="font-size:0.75rem;" data-i18n="courseTilawah">تلاوة</span>
        </div>
        <div class="grid-2">
          <div class="form-group">
            <label class="form-label" data-i18n="fromSurah">من سورة</label>
            <div id="tiSurahFromWrap"></div>
          </div>
          <div class="form-group">
            <label class="form-label" data-i18n="fromAyah">من آية</label>
            <input id="tiAyahFrom" type="number" class="form-input" placeholder="1" min="1" />
          </div>
          <div class="form-group">
            <label class="form-label" data-i18n="toSurah">إلى سورة</label>
            <div id="tiSurahToWrap"></div>
          </div>
          <div class="form-group">
            <label class="form-label" data-i18n="toAyah">إلى آية</label>
            <input id="tiAyahTo" type="number" class="form-input" placeholder="10" min="1" />
          </div>
        </div>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-top:8px;">
          <div class="sub-stat-box">
            <div style="font-weight:700; margin-bottom:8px;" data-i18n="mistakes">الأخطاء</div>
            <div style="display:flex; align-items:center; gap:10px;">
              <button onclick="changeErr('tilawah',-1)" class="btn btn-secondary err-step-btn" aria-label="Decrease mistakes">−</button>
              <div id="tiErrors" style="font-size:1.3rem; font-weight:900; min-width:24px; text-align:center;">0</div>
              <button onclick="changeErr('tilawah',1)" class="btn btn-secondary err-step-btn" aria-label="Increase mistakes">+</button>
            </div>
          </div>
          <div class="sub-stat-box">
            <div style="font-weight:700; margin-bottom:4px;" data-i18n="score">الدرجة</div>
            <div id="tiScore" style="font-size:1.4rem; font-weight:900; color:var(--primary);">100</div>
            <div id="tiGrade" style="font-size:0.8rem; color:var(--text-muted); margin-top:2px;"><span style="display:inline-flex; align-items:center; gap:4px; color:var(--brand-gold-text);">${typeof ttIcon === 'function' ? ttIcon('star-filled', { size: 13 }) : ''}<span style="color:var(--text-muted);">${t('excellent')}</span></span></div>
          </div>
        </div>
        <div class="form-group" style="margin-top:12px; margin-bottom:0;">
          <label class="form-label" data-i18n="tilawahNotes">ملاحظات التلاوة</label>
          <textarea id="tiNotes" class="form-input" rows="2" data-i18n-ph="notesPh" placeholder="${escapeHtml(t('notesPh'))}"></textarea>
        </div>
      </section>`;
    }

    if (mode === 'talqin') {
      html += `
      <section class="card">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:12px;">
          ${renderSessionHeadingDropdown('talqin')}
          <span class="badge" style="font-size:0.75rem;" data-i18n="courseTalqin">تلقين</span>
        </div>
        <div class="form-group">
          <label class="form-label" data-i18n="startedFrom">بدأ من</label>
          <input id="talqinFrom" class="form-input" />
        </div>
        <div class="form-group">
          <label class="form-label" data-i18n="endedAt">انتهى إلى</label>
          <input id="talqinTo" class="form-input" />
        </div>
        <div class="form-group" style="margin-bottom:0;">
          <label class="form-label" data-i18n="notes">ملاحظات</label>
          <textarea id="talqinNotes" class="form-input" rows="3"></textarea>
        </div>
      </section>`;
    }

    if (mode === 'qaida') {
      html += `
      <section class="card">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:12px;">
          ${renderSessionHeadingDropdown('qaida')}
          <span class="badge" style="font-size:0.75rem;" data-i18n="courseQaida">القاعدة</span>
        </div>
        <div class="form-group">
          <label class="form-label" data-i18n="bookName">اسم الكتاب</label>
          <input id="qaidaBook" class="form-input" />
        </div>
        <div class="grid-2">
          <div class="form-group">
            <label class="form-label" data-i18n="fromPage">من صفحة</label>
            <input id="qaidaFrom" type="number" class="form-input" min="1" />
          </div>
          <div class="form-group">
            <label class="form-label" data-i18n="toPage">إلى صفحة</label>
            <input id="qaidaTo" type="number" class="form-input" min="1" />
          </div>
        </div>
        <div class="form-group" style="margin-bottom:0;">
          <label class="form-label" data-i18n="sessionNoteLabel">ملاحظات</label>
          <textarea id="qaidaNotes" class="form-input" rows="2"></textarea>
        </div>
      </section>`;
    }

    qs('courseSection').innerHTML = html;

    if (mode === 'tahfidh') {
      qs('tSurahFromWrap').innerHTML = surahSearchInput('tSurahFrom', '');
      qs('tSurahToWrap').innerHTML   = surahSearchInput('tSurahTo',   '');
    }
    if (mode === 'tahfidh' || mode === 'murajaa') {
      qs('mSurahFromWrap').innerHTML = surahSearchInput('mSurahFrom', '');
      qs('mSurahToWrap').innerHTML   = surahSearchInput('mSurahTo',   '');
    }
    if (mode === 'tilawah') {
      qs('tiSurahFromWrap').innerHTML = surahSearchInput('tiSurahFrom', '');
      qs('tiSurahToWrap').innerHTML   = surahSearchInput('tiSurahTo',   '');
    }
    bindSessionHeadingDropdown();
    if (typeof applyLang === 'function') applyLang();
  }

  // --- Holiday / Weekend / Teacher's Absence Switch-Off UI ---
  var overrideOffDates = new Set();

  function applyOffDayState(dateStr, existingRec) {
    halaqah = getHalaqahById(classId) || halaqah;
    var off = halaqah ? getOffDayInfo(halaqah, dateStr) : { isOff: false };
    var taNotice = (halaqah && typeof getTeacherAbsenceForDate === 'function')
      ? getTeacherAbsenceForDate(halaqah, dateStr)
      : null;
    var isTaProtected = Boolean(taNotice && taNotice.protectAttendance);
    var isRealExisting = Boolean(
      existingRec &&
      !existingRec.autoAbsent &&
      !(typeof isTeacherAbsentRecord === 'function' ? isTeacherAbsentRecord(existingRec) : (existingRec.attendance === 'teacher_absent' || existingRec.status === 'teacher_absent'))
    );
    var offCard     = qs('offDayCard');
    var attCard     = qs('attendanceCard');
    var courseSec   = qs('courseSection');
    var saveCard    = qs('saveCard');
    var dateInput   = qs('recordDate');

    // Always keep date picker visible, interactive, and unlocked
    if (dateInput) {
      dateInput.disabled = false;
      dateInput.readOnly = false;
    }

    // 1. Protected Teacher's Absence Notice date (distinct from Class Holiday / Weekend)
    if (isTaProtected && !overrideOffDates.has(dateStr) && !paramExamId && !isRealExisting) {
      if (attCard)   attCard.style.display   = 'none';
      if (courseSec) courseSec.style.display = 'none';
      if (saveCard)  saveCard.style.display  = 'none';

      var isArTa = getLang() !== 'en';
      var taShieldIcon = typeof ttIcon === 'function' ? ttIcon('shield', { size: 34 }) : '';
      var taSendIcon   = typeof ttIcon === 'function' ? ttIcon('send', { size: 16 }) : '';
      var taNoteText = taNotice.note
        ? '<div class="tan-daily-note">' + escapeHtml(taNotice.note) + '</div>'
        : '';
      var formalLine = (window.TahfidhTeacherAbsence && typeof window.TahfidhTeacherAbsence.formatWeeklyAbsenceNote === 'function')
        ? window.TahfidhTeacherAbsence.formatWeeklyAbsenceNote(taNotice || dateStr, isArTa)
        : t('teacherAbsenceDailyDesc');

      if (offCard) {
        offCard.innerHTML =
          '<div class="tan-daily-card">' +
            '<div class="tan-daily-icon" aria-hidden="true">' + taShieldIcon + '</div>' +
            '<div class="tan-daily-title">' + escapeHtml(t('teacherAbsenceDailyTitle')) + '</div>' +
            '<div class="tan-daily-desc">' + escapeHtml(formalLine) + '</div>' +
            taNoteText +
            '<div class="tan-daily-actions">' +
              '<button type="button" id="taViewResendBtn" class="btn btn-primary" style="flex:1; min-height:44px; display:inline-flex; align-items:center; justify-content:center; gap:6px;">' +
                taSendIcon + '<span>' + escapeHtml(t('viewResendNoticeBtn')) + '</span>' +
              '</button>' +
              '<button type="button" id="taOverrideOpenBtn" class="btn btn-secondary" style="flex:1; min-height:44px;">' +
                escapeHtml(t('teacherAbsenceOverrideBtn')) +
              '</button>' +
            '</div>' +
          '</div>';
        offCard.style.display = 'block';

        var viewBtn = qs('taViewResendBtn');
        if (viewBtn) {
          viewBtn.onclick = function () {
            location.href = 'class-settings.html?classId=' + encodeURIComponent(classId || '') + '&openAbsenceNoticeId=' + encodeURIComponent(taNotice.id || '');
          };
        }
        var ovBtn = qs('taOverrideOpenBtn');
        if (ovBtn) {
          ovBtn.onclick = function () {
            overrideOffDates.add(dateStr);
            loadRecord(getDailyRecord(studentId, dateStr));
          };
        }
      }
      return true;
    }

    var isBlocked = typeof shouldBlockRecordDate === 'function'
      ? shouldBlockRecordDate(halaqah, dateStr, {
          allowOverride: overrideOffDates.has(dateStr),
          hasExistingExam: Boolean(paramExamId),
          hasExistingRecord: isRealExisting
        })
      : Boolean(off.isOff && !paramExamId && !overrideOffDates.has(dateStr) && isRealExisting === false);

    if (isBlocked) {
      if (attCard)     attCard.style.display     = 'none';
      if (courseSec)   courseSec.style.display   = 'none';
      if (saveCard)    saveCard.style.display    = 'none';

      var isAr   = getLang() === 'ar';
      var locale = isAr ? 'ar-SA' : 'en-US';
      var isHol  = off.type === 'holiday' && off.holiday;
      var resumeFrom = isHol ? off.holiday.endDate : dateStr;
      var nextYmd    = getNextClassDate(halaqah, resumeFrom);
      var prevYmd    = typeof getPrevClassDate === 'function' ? getPrevClassDate(halaqah, dateStr) : addDaysYmd(dateStr, -1);
      var nextFmt    = nextYmd
        ? new Date(nextYmd + 'T00:00:00').toLocaleDateString(locale, { weekday: 'long', month: 'short', day: 'numeric', calendar: 'gregory' })
        : '';

      var title = isHol ? t('holidayClassOffTitle') : t('weekendClassOffTitle');

      var sub = '';
      if (isHol) {
        var h = off.holiday;
        var sFmt = new Date(h.startDate + 'T00:00:00').toLocaleDateString(locale, { month: 'short', day: 'numeric', calendar: 'gregory' });
        var eFmt = new Date(h.endDate   + 'T00:00:00').toLocaleDateString(locale, { month: 'short', day: 'numeric', calendar: 'gregory' });
        var rangeTxt = h.startDate === h.endDate ? sFmt : (sFmt + ' – ' + eFmt);
        sub = (h.label ? '<div style="font-weight:800; color:var(--primary); margin-top:6px;">' + escapeHtml(h.label) + '</div>' : '')
            + '<div style="font-size:0.86rem; color:var(--text-muted); margin-top:4px;">' + escapeHtml(rangeTxt) + '</div>';
      }

      var resumeHtml = nextFmt
        ? '<div style="margin-top:14px; display:inline-block; background:rgba(183,144,46,0.16); border:1px solid rgba(183,144,46,0.35); color:var(--text-main); font-weight:800; font-size:0.86rem; padding:8px 14px; border-radius:12px;">'
            + escapeHtml(t('classesResumeOn').replace('$1', nextFmt))
          + '</div>'
        : '';

      var hint = t('offDayPastDateHint');

      if (offCard) {
        var offIcon = typeof ttIcon === 'function' ? ttIcon(isHol ? 'moon' : 'calendar', { size: 38 }) : '';
        var prevBtnHtml = prevYmd
          ? `<button type="button" id="offDayPrevClassBtn" class="btn btn-primary" style="flex:1; font-size:0.84rem; padding:0.65rem 0.9rem;">${escapeHtml(t('goToLastClassDay'))}</button>`
          : '';
        offCard.innerHTML = `
          <div style="color:var(--color-secondary); margin-bottom:10px; display:flex; justify-content:center;">${offIcon}</div>
          <div style="font-size:1.1rem; font-weight:900; color:var(--text-main);">${escapeHtml(title)}</div>
          ${sub}
          ${resumeHtml}
          <div style="font-size:0.78rem; color:var(--text-muted); margin-top:14px; line-height:1.6;">${escapeHtml(hint)}</div>
          <div style="display:flex; gap:8px; flex-wrap:wrap; justify-content:center; margin-top:16px;">
            ${prevBtnHtml}
            <button type="button" id="recordAnywayBtn" class="btn btn-secondary" style="flex:1; font-size:0.84rem; padding:0.65rem 0.9rem;">${escapeHtml(t('recordAnyway'))}</button>
          </div>
        `;
        offCard.style.display = 'block';

        var prevBtn = qs('offDayPrevClassBtn');
        if (prevBtn && prevYmd) {
          prevBtn.onclick = function () {
            switchRecordDate(prevYmd);
          };
        }
        var anywayBtn = qs('recordAnywayBtn');
        if (anywayBtn) {
          anywayBtn.onclick = function () {
            overrideOffDates.add(dateStr);
            loadRecord(getDailyRecord(studentId, dateStr));
          };
        }
      }
      return true;
    }

    if (offCard)     offCard.style.display     = 'none';
    if (attCard)     attCard.style.display     = '';
    if (courseSec)   courseSec.style.display   = '';
    if (saveCard)    saveCard.style.display    = '';
    return false;
  }

  function populateExamStateFromObject(exObj) {
    var defaultMode = getTrackDefaultExamMode();
    if (!exObj) {
      examState = {
        id: '',
        examMode: defaultMode,
        topics: '',
        topicPercent: '',
        scopeMode: 'single',
        singleJuz: 30,
        multiJuz: [30],
        customTitle: '',
        customSurahFrom: '',
        customAyahFrom: '',
        customSurahTo: '',
        customAyahTo: '',
        scoringMode: 'rubric',
        manualPercent: 100,
        mistakes: window.TahfidhExam ? window.TahfidhExam.createEmptyMistakes() : {},
        passages: [],
        note: ''
      };
      return;
    }
    var resolvedMode = (exObj.examMode === 'topic' || exObj.scopeMode === 'topic' || exObj.mode === 'topic')
      ? 'topic'
      : (exObj.examMode === 'quran' ? 'quran' : 'quran');
    examState = {
      id:              exObj.id || '',
      examMode:        resolvedMode,
      topics:          exObj.topics || (resolvedMode === 'topic' ? (exObj.scopeLabel || '') : ''),
      topicPercent:    resolvedMode === 'topic' && typeof exObj.percentage === 'number' ? exObj.percentage : '',
      scopeMode:       exObj.scopeMode && exObj.scopeMode !== 'topic' ? exObj.scopeMode : 'single',
      singleJuz:       (Array.isArray(exObj.juzList) && exObj.juzList[0]) ? Number(exObj.juzList[0]) : 30,
      multiJuz:        (Array.isArray(exObj.juzList) && exObj.juzList.length) ? exObj.juzList.slice() : [30],
      customTitle:     exObj.customTitle || '',
      customSurahFrom: exObj.customSurahFrom || '',
      customAyahFrom:  exObj.customAyahFrom || '',
      customSurahTo:   exObj.customSurahTo || '',
      customAyahTo:    exObj.customAyahTo || '',
      scoringMode:     exObj.mode === 'manual' ? 'manual' : 'rubric',
      manualPercent:   typeof exObj.percentage === 'number' ? exObj.percentage : 100,
      mistakes:        Object.assign(window.TahfidhExam ? window.TahfidhExam.createEmptyMistakes() : {}, exObj.mistakes || {}),
      passages:        Array.isArray(exObj.passages) ? exObj.passages.slice() : [],
      note:            exObj.note || exObj.notes || ''
    };
  }

  // --- Load record values into fields ---
  function loadRecord(rec, forcedMode) {
    tahfidhOn  = true;
    murajaahOn = true;

    if (applyOffDayState(currentDate, rec)) {
      return;
    }

    // Resolve mode: explicit URL override > existing saved record > class session ('exam'/'lecture') > student's assigned track
    var classDefault = getClassSessionDefault(classId, currentDate);
    sessionType = typeof resolveRecordSessionMode === 'function'
      ? resolveRecordSessionMode({
          classSession: classDefault,
          studentTrack: studentTrack,
          record: rec,
          urlMode: forcedMode || ''
        })
      : toRecordMode(forcedMode || studentTrack);

    // Load associated exam for this date if any
    var examsForDate = typeof getStudentExams === 'function' ? getStudentExams(studentId, currentDate, currentDate) : [];
    var targetExam = paramExamId
      ? (typeof getStudentExams === 'function' ? getStudentExams(studentId).find(function(x) { return x.id === paramExamId; }) : null)
      : ((rec && rec.examId && examsForDate.find(function(x) { return x.id === rec.examId; })) || examsForDate[0] || null);
    populateExamStateFromObject(targetExam);

    // Load associated lecture for this date if any
    var lessonsForDate = typeof getStudentLessons === 'function' ? getStudentLessons(studentId, currentDate, currentDate) : [];
    var targetLesson = (rec && rec.lessonId && lessonsForDate.find(function(x) { return x.id === rec.lessonId; })) || lessonsForDate[0] || null;
    lectureState = {
      id:    targetLesson ? targetLesson.id : '',
      topic: (rec && ((rec.lecture && rec.lecture.topic) || (rec.dars && rec.dars.topic))) || (targetLesson && targetLesson.topic) || '',
      note:  (rec && ((rec.lecture && rec.lecture.note)  || (rec.dars && rec.dars.note)))  || (targetLesson && targetLesson.note)  || (rec && rec.teacherComments) || ''
    };

    renderCourseSection();
    renderLastReadBanners();

    if (!rec) {
      setAtt('present', false);
      if (sessionType === 'tahfidh') {
        if (qs('tSurahFrom')) qs('tSurahFrom').value = '';
        if (qs('tSurahTo'))   qs('tSurahTo').value   = '';
        if (qs('tAyahFrom'))  qs('tAyahFrom').value  = '';
        if (qs('tAyahTo'))    qs('tAyahTo').value    = '';
        if (qs('tNotes'))     qs('tNotes').value     = '';
        if (qs('tErrors'))    { qs('tErrors').textContent = '0'; updateGrade('tahfidh', 0); }
      }
      if (sessionType === 'tahfidh' || sessionType === 'murajaa') {
        if (qs('mSurahFrom')) qs('mSurahFrom').value = '';
        if (qs('mSurahTo'))   qs('mSurahTo').value   = '';
        if (qs('mAyahFrom'))  qs('mAyahFrom').value  = '';
        if (qs('mAyahTo'))    qs('mAyahTo').value    = '';
        if (qs('mNotes'))     qs('mNotes').value     = '';
        if (qs('mErrors'))    { qs('mErrors').textContent = '0'; updateGrade('murajaah', 0); }
      }
      if (sessionType === 'tilawah') {
        if (qs('tiSurahFrom')) qs('tiSurahFrom').value = '';
        if (qs('tiSurahTo'))   qs('tiSurahTo').value   = '';
        if (qs('tiAyahFrom'))  qs('tiAyahFrom').value  = '';
        if (qs('tiAyahTo'))    qs('tiAyahTo').value    = '';
        if (qs('tiNotes'))     qs('tiNotes').value     = '';
        if (qs('tiErrors'))    { qs('tiErrors').textContent = '0'; updateGrade('tilawah', 0); }
      }
      return;
    }

    setAtt(rec.attendance || 'present', Boolean(rec.autoAbsent));

    if (sessionType === 'exam' || sessionType === 'lecture') return;

    if (sessionType === 'tahfidh') {
      tahfidhOn = rec.tahfidhEnabled !== false && !rec.noHifdh;
      var tb2 = qs('tahfidhToggleBtn');
      if (tb2) {
        qs('tahfidhFields').style.display = tahfidhOn ? '' : 'none';
        qs('tahfidhOffMsg').style.display = tahfidhOn ? 'none' : 'block';
        tb2.className   = 'btn ' + (tahfidhOn ? 'btn-primary' : 'btn-secondary');
        tb2.textContent = tahfidhOn ? t('tahfidhToggle') : 'OFF';
      }
      if (rec.tahfidh) {
        if (qs('tSurahFrom')) qs('tSurahFrom').value  = rec.tahfidh.surahFrom || '';
        if (qs('tSurahTo'))   qs('tSurahTo').value    = rec.tahfidh.surahTo   || '';
        if (qs('tAyahFrom'))  qs('tAyahFrom').value   = rec.tahfidh.ayahFrom  || '';
        if (qs('tAyahTo'))    qs('tAyahTo').value     = rec.tahfidh.ayahTo    || '';
        var tErr = rec.tahfidh.errors || 0;
        if (qs('tErrors')) { qs('tErrors').textContent = tErr; updateGrade('tahfidh', tErr); }
        if (qs('tNotes'))  qs('tNotes').value = rec.tahfidh.notes || '';
      }
    }

    if (sessionType === 'tahfidh' || sessionType === 'murajaa') {
      murajaahOn = rec.murajaahEnabled !== false;
      var mb2 = qs('murajaahToggleBtn');
      if (mb2) {
        qs('murajaahFields').style.display = murajaahOn ? '' : 'none';
        qs('murajaahOffMsg').style.display = murajaahOn ? 'none' : 'block';
        mb2.className   = 'btn ' + (murajaahOn ? 'btn-primary' : 'btn-secondary');
        mb2.textContent = murajaahOn ? t('murajaahToggle') : 'OFF';
      }
      if (rec.murajaah) {
        if (qs('mSurahFrom')) qs('mSurahFrom').value  = rec.murajaah.surahFrom || '';
        if (qs('mSurahTo'))   qs('mSurahTo').value    = rec.murajaah.surahTo   || '';
        if (qs('mAyahFrom'))  qs('mAyahFrom').value   = rec.murajaah.ayahFrom  || '';
        if (qs('mAyahTo'))    qs('mAyahTo').value     = rec.murajaah.ayahTo    || '';
        var mErr = rec.murajaah.errors || 0;
        if (qs('mErrors')) { qs('mErrors').textContent = mErr; updateGrade('murajaah', mErr); }
        if (qs('mNotes'))  qs('mNotes').value = rec.murajaah.notes || '';
      }
    }

    if (sessionType === 'tilawah' && rec.tilawah) {
      if (qs('tiSurahFrom')) qs('tiSurahFrom').value = rec.tilawah.surahFrom || '';
      if (qs('tiSurahTo'))   qs('tiSurahTo').value   = rec.tilawah.surahTo   || '';
      if (qs('tiAyahFrom'))  qs('tiAyahFrom').value  = rec.tilawah.ayahFrom  || '';
      if (qs('tiAyahTo'))    qs('tiAyahTo').value    = rec.tilawah.ayahTo    || '';
      var tiErr = rec.tilawah.errors || 0;
      if (qs('tiErrors')) { qs('tiErrors').textContent = tiErr; updateGrade('tilawah', tiErr); }
      if (qs('tiNotes'))  qs('tiNotes').value = rec.tilawah.notes || rec.teacherComments || '';
    }

    if (sessionType === 'talqin' && rec.talqin) {
      if (qs('talqinFrom'))  qs('talqinFrom').value  = rec.talqin.startedFrom || '';
      if (qs('talqinTo'))    qs('talqinTo').value    = rec.talqin.endedAt     || '';
      if (qs('talqinNotes')) qs('talqinNotes').value = rec.talqin.notes       || '';
    }

    if (sessionType === 'qaida' && rec.qaida) {
      if (qs('qaidaBook'))  qs('qaidaBook').value  = rec.qaida.bookName  || '';
      if (qs('qaidaFrom'))  qs('qaidaFrom').value  = rec.qaida.fromPage  || '';
      if (qs('qaidaTo'))    qs('qaidaTo').value    = rec.qaida.toPage    || '';
      if (qs('qaidaNotes')) qs('qaidaNotes').value = rec.teacherComments || '';
    }
  }

  // --- Save Session (Regular Track / Exam / Lecture) ---
  var _isSavingRecord = false;
  function saveCurrentSession() {
    if (_isSavingRecord) return;
    var existingRec = getDailyRecord(studentId, currentDate);
    var isAway      = (currentAtt === 'absent' || currentAtt === 'excused');
    var isAr        = getLang() !== 'en';
    var effectiveMode = isAway ? studentTrack : toRecordMode(sessionType);

    var record = {
      studentId:       studentId,
      classId:         classId,
      date:            currentDate,
      attendance:      currentAtt,
      autoAbsent:      false,
      sessionType:     effectiveMode,
      recordMode:      effectiveMode,
      teacherComments: (existingRec && existingRec.teacherComments) ? existingRec.teacherComments : '',
      noHifdh:         true,
      tahfidhEnabled:  false,
      murajaahEnabled: false
    };

    if (!isAway && effectiveMode === 'exam') {
      syncExamInputsToState();
      var ex = window.TahfidhExam;

      if (examState.examMode === 'topic') {
        var cleanTopics = String(examState.topics || '').trim();
        if (!cleanTopics) {
          showToast(t('examTopicRequired'), 'warn');
          if (qs('examTopicsInput')) qs('examTopicsInput').focus();
          return;
        }
        var rawPctStr = String(examState.topicPercent != null ? examState.topicPercent : '').trim();
        var rawPctNum = rawPctStr === '' ? NaN : Number(rawPctStr);
        if (!Number.isFinite(rawPctNum) || rawPctNum < 0 || rawPctNum > 100) {
          showToast(t('examPercentInvalid'), 'warn');
          if (qs('examTopicPct')) qs('examTopicPct').focus();
          return;
        }
        var topicPct = Math.max(0, Math.min(100, Math.round(rawPctNum * 10) / 10));
        var topicGrade = ex
          ? ex.getExamGrade(topicPct)
          : { key: topicPct >= 60 ? 'pass' : 'fail', letter: '', en: topicPct >= 60 ? 'Pass' : 'Fail', ar: topicPct >= 60 ? 'مقبول' : 'راسب', color: '#047857', bg: '#D1FAE5' };
        var cleanNote = String(examState.note || '').trim();

        var savedTopicExam = upsertStudentExam(studentId, {
          id:           examState.id || undefined,
          classId:      classId,
          date:         currentDate,
          examMode:     'topic',
          scopeMode:    'topic',
          juzList:      [],
          topics:       cleanTopics,
          scopeLabel:   cleanTopics,
          mode:         'topic',
          hifdhScore:   null,
          tajweedScore: null,
          fluencyScore: null,
          percentage:   topicPct,
          grade:        topicGrade,
          gradeKey:     topicGrade.key,
          gradeLetter:  topicGrade.letter,
          gradeEn:      topicGrade.en,
          gradeAr:      topicGrade.ar,
          note:         cleanNote,
          notes:        cleanNote
        });
        if (!savedTopicExam) return;

        record.examId = savedTopicExam.id;
        record.examMode = 'topic';
        record.topics = cleanTopics;
        record.percentage = topicPct;
        record.grade = topicGrade;
        record.notes = cleanNote;
        record.examSummary = {
          examMode:    'topic',
          scopeMode:   'topic',
          juzList:     [],
          topics:      cleanTopics,
          scopeLabel:  cleanTopics,
          percentage:  topicPct,
          gradeAr:     topicGrade.ar,
          gradeEn:     topicGrade.en,
          gradeLetter: topicGrade.letter
        };
        record.teacherComments = cleanNote;
      } else {
        var calc = getEffectiveExamResult();
        var juzList = examState.scopeMode === 'multi'
          ? examState.multiJuz.slice()
          : (examState.scopeMode === 'single' ? [examState.singleJuz] : []);
        var effectiveOrder = typeof getEffectiveJuzOrder === 'function' ? getEffectiveJuzOrder(student, halaqah) : 'standard';
        var scopeLabel = ex ? ex.formatScopeLabel({
          scopeMode:       examState.scopeMode,
          juzList:         juzList,
          singleJuz:       examState.singleJuz,
          customTitle:     examState.customTitle,
          customSurahFrom: examState.customSurahFrom,
          customAyahFrom:  examState.customAyahFrom,
          customSurahTo:   examState.customSurahTo,
          customAyahTo:    examState.customAyahTo
        }, isAr, effectiveOrder) : ('Juz ' + examState.singleJuz);

        var savedExam = upsertStudentExam(studentId, {
          id:              examState.id || undefined,
          classId:         classId,
          date:            currentDate,
          examMode:        'quran',
          scopeMode:       examState.scopeMode,
          juzList:         juzList,
          scopeLabel:      scopeLabel,
          customTitle:     examState.customTitle,
          customSurahFrom: examState.customSurahFrom,
          customAyahFrom:  examState.customAyahFrom,
          customSurahTo:   examState.customSurahTo,
          customAyahTo:    examState.customAyahTo,
          mode:            examState.scoringMode,
          hifdhScore:      calc.hifdhScore,
          tajweedScore:    calc.tajweedScore,
          fluencyScore:    calc.fluencyScore,
          percentage:      calc.percentage,
          grade:           calc.grade,
          gradeKey:        calc.grade.key,
          gradeLetter:     calc.grade.letter,
          gradeEn:         calc.grade.en,
          gradeAr:         calc.grade.ar,
          mistakes:        Object.assign({}, examState.mistakes),
          passages:        examState.passages || [],
          note:            String(examState.note || '').trim()
        });
        if (!savedExam) return;

        record.examId = savedExam.id;
        record.examMode = 'quran';
        record.percentage = savedExam.percentage;
        record.grade = calc.grade;
        record.examSummary = {
          examMode:    'quran',
          scopeMode:   savedExam.scopeMode,
          juzList:     Array.isArray(savedExam.juzList) ? savedExam.juzList.slice() : [],
          scopeLabel:  savedExam.scopeLabel,
          percentage:  savedExam.percentage,
          gradeAr:     savedExam.gradeAr,
          gradeEn:     savedExam.gradeEn,
          gradeLetter: savedExam.gradeLetter
        };
        record.teacherComments = savedExam.note || '';
      }
    } else if (!isAway && effectiveMode === 'lecture') {
      var topicVal = qs('lectureTopic') ? qs('lectureTopic').value.trim() : '';
      var noteVal  = qs('lectureNote')  ? qs('lectureNote').value.trim()  : '';
      if (!topicVal) {
        showToast(t('lectureTopicRequired'), 'warn');
        if (qs('lectureTopic')) qs('lectureTopic').focus();
        return;
      }
      var savedLesson = upsertStudentLesson(studentId, {
        id:      lectureState.id || undefined,
        classId: classId,
        date:    currentDate,
        topic:   topicVal,
        note:    noteVal
      });
      if (!savedLesson) return;

      record.lessonId = savedLesson.id;
      record.lecture = { topic: topicVal, note: noteVal };
      record.dars = { topic: topicVal, note: noteVal };
      record.teacherComments = noteVal;
    } else {
      var effectiveTahfidh  = !isAway && effectiveMode === 'tahfidh' && tahfidhOn;
      var effectiveMurajaah = !isAway && (effectiveMode === 'tahfidh' || effectiveMode === 'murajaa') && murajaahOn;

      var tErr = (effectiveTahfidh && qs('tErrors')) ? (parseInt(qs('tErrors').textContent, 10) || 0) : 0;
      var mErr = (effectiveMurajaah && qs('mErrors')) ? (parseInt(qs('mErrors').textContent, 10) || 0) : 0;

      var g_t = effectiveTahfidh  ? calcGrade(tErr) : { score: null, rating: '' };
      var g_m = effectiveMurajaah ? calcGrade(mErr) : { score: null, rating: '' };

      record.noHifdh         = !effectiveTahfidh;
      record.tahfidhEnabled  = effectiveTahfidh;
      record.murajaahEnabled = effectiveMurajaah;

      if (effectiveMode === 'tahfidh') {
        record.tahfidh = {
          surahFrom: effectiveTahfidh && qs('tSurahFrom') ? qs('tSurahFrom').value : '',
          ayahFrom:  effectiveTahfidh && qs('tAyahFrom')  ? qs('tAyahFrom').value  : '',
          surahTo:   effectiveTahfidh && qs('tSurahTo')   ? qs('tSurahTo').value   : '',
          ayahTo:    effectiveTahfidh && qs('tAyahTo')    ? qs('tAyahTo').value    : '',
          errors:    effectiveTahfidh ? tErr : 0,
          score:     g_t.score,
          rating:    g_t.rating,
          notes:     effectiveTahfidh && qs('tNotes') ? qs('tNotes').value : ''
        };
      }

      if (effectiveMode === 'tahfidh' || effectiveMode === 'murajaa') {
        record.murajaah = {
          surahFrom: effectiveMurajaah && qs('mSurahFrom') ? qs('mSurahFrom').value : '',
          ayahFrom:  effectiveMurajaah && qs('mAyahFrom')  ? qs('mAyahFrom').value  : '',
          surahTo:   effectiveMurajaah && qs('mSurahTo')   ? qs('mSurahTo').value   : '',
          ayahTo:    effectiveMurajaah && qs('mAyahTo')    ? qs('mAyahTo').value    : '',
          errors:    effectiveMurajaah ? mErr : 0,
          score:     g_m.score,
          rating:    g_m.rating,
          notes:     effectiveMurajaah && qs('mNotes') ? qs('mNotes').value : ''
        };
      }

      if (effectiveMode === 'tilawah') {
        var tiErr = (!isAway && qs('tiErrors')) ? (parseInt(qs('tiErrors').textContent, 10) || 0) : 0;
        var g_ti = !isAway ? calcGrade(tiErr) : { score: null, rating: '' };
        var tiNoteVal = !isAway && qs('tiNotes') ? qs('tiNotes').value : '';
        record.tilawah = {
          surahFrom: !isAway && qs('tiSurahFrom') ? qs('tiSurahFrom').value : '',
          ayahFrom:  !isAway && qs('tiAyahFrom')  ? qs('tiAyahFrom').value  : '',
          surahTo:   !isAway && qs('tiSurahTo')   ? qs('tiSurahTo').value   : '',
          ayahTo:    !isAway && qs('tiAyahTo')    ? qs('tiAyahTo').value    : '',
          errors:    tiErr,
          score:     g_ti.score,
          rating:    g_ti.rating,
          notes:     tiNoteVal
        };
        record.teacherComments = tiNoteVal.trim();
      }

      if (effectiveMode === 'talqin') {
        record.talqin = {
          startedFrom: !isAway && qs('talqinFrom')  ? qs('talqinFrom').value  : '',
          endedAt:     !isAway && qs('talqinTo')    ? qs('talqinTo').value    : '',
          notes:       !isAway && qs('talqinNotes') ? qs('talqinNotes').value : ''
        };
      }

      if (effectiveMode === 'qaida') {
        record.qaida = {
          bookName: !isAway && qs('qaidaBook')  ? qs('qaidaBook').value          : '',
          fromPage: !isAway && qs('qaidaFrom')  ? (Number(qs('qaidaFrom').value) || 0) : 0,
          toPage:   !isAway && qs('qaidaTo')    ? (Number(qs('qaidaTo').value)   || 0) : 0
        };
        if (qs('qaidaNotes')) record.teacherComments = qs('qaidaNotes').value.trim();
      }
    }

    if (!upsertDailyRecord(record)) return;
    _isSavingRecord = true;
    if (qs('btnSave')) qs('btnSave').disabled = true;
    showToast(t('savedAlert'), 'ok', 1500);
    setTimeout(function () { history.back(); }, 600);
  }

  function syncRecordHijriLabel(ymd) {
    var el = qs('recordHijriDate');
    if (el && typeof formatHijriDate === 'function') {
      el.textContent = formatHijriDate(ymd, { includeWeekday: true });
    }
  }

  function switchRecordDate(nextYmd) {
    if (!nextYmd) return;
    currentDate = nextYmd;
    paramExamId = '';
    if (qs('recordDate') && qs('recordDate').value !== currentDate) {
      qs('recordDate').value = currentDate;
    }
    syncRecordHijriLabel(currentDate);
    if (classId && typeof finalizeAutoAbsences === 'function') {
      finalizeAutoAbsences(classId, currentDate, currentDate);
    }
    loadRecord(getDailyRecord(studentId, currentDate));
  }

  // --- Wire Dropdowns & Date Picker ---
  if (qs('recordDate')) {
    qs('recordDate').value = currentDate;
    syncRecordHijriLabel(currentDate);
    qs('recordDate').onchange = function() {
      switchRecordDate(this.value);
    };
    qs('recordDate').oninput = function() {
      if (this.value && this.value !== currentDate) {
        switchRecordDate(this.value);
      }
    };
  }

  // --- Init ---
  if (paramExamId && typeof getStudentExams === 'function') {
    var foundEx = getStudentExams(studentId).find(function(x) { return x.id === paramExamId; });
    if (foundEx && foundEx.date) {
      currentDate = foundEx.date;
      if (qs('recordDate')) qs('recordDate').value = currentDate;
      syncRecordHijriLabel(currentDate);
    }
  }
  loadRecord(getDailyRecord(studentId, currentDate), paramMode || (paramExamId ? 'exam' : null));

  qs('btnSave').onclick = saveCurrentSession;
})();
