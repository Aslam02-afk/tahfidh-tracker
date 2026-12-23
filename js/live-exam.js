// js/live-exam.js — Dedicated Full-Screen Live Quran Exam Page
// Half-page (~7-8 Mushaf lines) passages, deductionHistory[] Undo stack,
// Prev/Next question navigation & Post-Save "Send Result to Parent?" popup.
(function () {
  const ex = window.TahfidhExam;
  if (!ex) return;

  const studentId = getQueryParam('studentId');
  let classId     = getQueryParam('classId');
  const student   = getStudentById(studentId);
  if (!classId && student) classId = student.classId;
  const halaqah   = getHalaqahById(classId);
  const paramDate = getQueryParam('date');
  const today     = halaqah ? getNowInTimezone(halaqah.timezone).dateStr : localDateStr();
  const examDate  = (paramDate && /^\d{4}-\d{2}-\d{2}$/.test(paramDate)) ? paramDate : today;
  const paramExamId = getQueryParam('examId') || '';

  // Graceful fallback when studentId is missing or deleted
  if (!student) {
    const isArMissing = typeof getLang === 'function' ? getLang() !== 'en' : true;
    const mainEl = document.querySelector('.live-exam-main');
    const backHref = classId ? `class.html?classId=${encodeURIComponent(classId)}` : 'index.html';
    if (qs('liveStudentName')) qs('liveStudentName').textContent = isArMissing ? 'اختبار مباشر' : 'Live Exam';
    if (qs('liveExamBackBtn')) qs('liveExamBackBtn').onclick = () => { location.href = backHref; };
    if (mainEl) {
      mainEl.innerHTML =
        '<section class="card" style="text-align:center; padding:2rem; margin-top:12px;">' +
          '<div style="font-size:1.1rem; font-weight:900; margin-bottom:8px;">' + escapeHtml(isArMissing ? 'الطالب غير موجود' : 'Student Not Found') + '</div>' +
          '<div style="font-size:0.85rem; color:var(--text-muted); margin-bottom:14px;">' + escapeHtml(isArMissing ? 'يرجى اختيار طالب من الحلقة لبدء الاختبار المباشر.' : 'Please select a student from a class to start a live exam.') + '</div>' +
          '<button type="button" class="btn btn-primary" onclick="location.href=\'' + backHref + '\'">' + escapeHtml(isArMissing ? 'العودة' : 'Go Back') + '</button>' +
        '</section>';
    }
    return;
  }

  // Parse scope parameters from query string
  const scopeParam = getQueryParam('scope') || 'single';
  const scopeMode  = (scopeParam === 'multi' || scopeParam === 'custom') ? scopeParam : 'single';
  const juzParam   = getQueryParam('juz') || '30';
  const juzList    = juzParam
    .split(',')
    .map(n => parseInt(n, 10))
    .filter(n => n >= 1 && n <= 30);
  if (scopeMode !== 'custom' && !juzList.length) juzList.push(30);

  const initCount = Math.max(1, Math.min(10, parseInt(getQueryParam('count') || '5', 10) || 5));

  const state = {
    examId:          paramExamId,
    scopeMode:       scopeMode,
    juzList:         juzList,
    customTitle:     getQueryParam('customTitle') || '',
    customSurahFrom: getQueryParam('surahFrom') || '',
    customAyahFrom:  getQueryParam('ayahFrom') || '',
    customSurahTo:   getQueryParam('surahTo') || '',
    customAyahTo:    getQueryParam('ayahTo') || '',
    passageCount:    initCount,
    allVerses:       null,
    passages:        [],
    activeIndex:     0,
    loading:         true,
    loadError:       '',
    mistakes:        ex.createEmptyMistakes(),
    deductionHistory: [],
    note:            getQueryParam('note') || '',
    savedExam:       null
  };

  // Pre-fill existing exam mistakes/note if editing an existing exam
  if (paramExamId && typeof getStudentExams === 'function') {
    const existing = getStudentExams(studentId).find(x => x.id === paramExamId);
    if (existing) {
      if (existing.mistakes) state.mistakes = Object.assign(ex.createEmptyMistakes(), existing.mistakes);
      if (existing.note && !state.note) state.note = existing.note;
    }
  }

  function isArLang() {
    return typeof getLang === 'function' ? getLang() !== 'en' : true;
  }

  function getActiveJuzOrder() {
    return typeof getEffectiveJuzOrder === 'function' ? getEffectiveJuzOrder(student, halaqah) : 'standard';
  }

  function returnUrl() {
    const encC = encodeURIComponent(classId || '');
    const encS = encodeURIComponent(studentId || '');
    if (studentId) {
      return `record.html?classId=${encC}&studentId=${encS}&date=${encodeURIComponent(examDate)}&mode=exam`;
    }
    if (classId) return `class.html?classId=${encC}`;
    return 'index.html';
  }

  // ── Header Rendering ──────────────────────────────────────────────────────
  function renderHeader() {
    const isAr = isArLang();
    const nameEl  = qs('liveStudentName');
    const scopeEl = qs('liveScopeBadge');
    const progEl  = qs('liveQuestionProgress');

    if (nameEl) nameEl.textContent = student ? student.name : (isAr ? 'اختبار مباشر' : 'Live Exam');
    if (scopeEl) scopeEl.textContent = ex.formatScopeLabel(state, isAr, getActiveJuzOrder());
    if (progEl) {
      const total = state.passages.length || state.passageCount;
      const cur   = Math.min(total, state.activeIndex + 1);
      progEl.textContent = isAr ? `سؤال ${cur} / ${total}` : `Question ${cur} / ${total}`;
    }
  }

  // ── Passage Rendering (~7-8 Mushaf Lines + Show More Lines) ───────────────
  function renderPassages() {
    const isAr = isArLang();
    const tabsEl   = qs('liveQuestionTabs');
    const viewEl   = qs('livePassageViewer');
    const prevBtn  = qs('livePrevQuestionBtn');
    const nextBtn  = qs('liveNextQuestionBtn');
    const moreBtn  = qs('liveShowMoreLinesBtn');

    renderHeader();

    if (state.loading) {
      if (tabsEl) tabsEl.innerHTML = '';
      if (viewEl) {
        viewEl.innerHTML = '<div class="live-passage-loading">' +
          escapeHtml(isAr ? 'جاري تحميل آيات المصحف (يعمل دون إنترنت)...' : 'Loading offline Mushaf passages...') +
        '</div>';
      }
      if (prevBtn) prevBtn.disabled = true;
      if (nextBtn) nextBtn.disabled = true;
      if (moreBtn) moreBtn.disabled = true;
      return;
    }

    if (state.loadError || !state.passages.length) {
      if (tabsEl) tabsEl.innerHTML = '';
      if (viewEl) {
        viewEl.innerHTML = '<div style="text-align:center; padding:22px; color:#DC2626; font-weight:700;">' +
          escapeHtml(state.loadError || (isAr ? 'لا توجد آيات مطابقة للنطاق المحدد' : 'No verses matched the selected scope')) +
        '</div>';
      }
      if (prevBtn) prevBtn.disabled = true;
      if (nextBtn) nextBtn.disabled = true;
      if (moreBtn) moreBtn.disabled = true;
      return;
    }

    if (tabsEl) {
      tabsEl.innerHTML = state.passages.map((p, idx) => {
        const qCount = state.deductionHistory.filter(h => !h.isAdj && h.questionIndex === idx).length;
        const badge = qCount ? ` <span class="live-tab-dot">${qCount}</span>` : '';
        return '<button type="button" class="live-passage-tab' + (idx === state.activeIndex ? ' active' : '') + '" data-q-idx="' + idx + '">' +
          escapeHtml((isAr ? 'سؤال ' : 'Q') + (idx + 1)) + badge +
        '</button>';
      }).join('');
    }

    const cur = state.passages[state.activeIndex] || state.passages[0];
    const surahTitle = isAr
      ? ('سورة ' + cur.startSurahAr)
      : ('Surah ' + (cur.startSurahEn || cur.startSurahAr) + (cur.startSurahAr ? ' (' + cur.startSurahAr + ')' : ''));
    const displayJuz = ex.toDisplayJuz(cur.juz);
    const juzNameAr  = ex.getJuzName(cur.juz).ar;
    const metaStart  = isAr
      ? `${surahTitle} — آية ${cur.startAyahNo}`
      : `${surahTitle} — Ayah ${cur.startAyahNo}`;
    const metaDetails = isAr
      ? `الجزء ${displayJuz}${juzNameAr ? ' (' + juzNameAr + ')' : ''} · ص ${cur.page} · ~${cur.lineCount} أسطر`
      : `Juz ${displayJuz}${juzNameAr ? ' (' + juzNameAr + ')' : ''} · p.${cur.page} · ~${cur.lineCount} lines`;

    const versesHtml = cur.verses.map((v, i) =>
      '<span class="' + (i === 0 ? 'live-ayah-start' : 'live-ayah-follow') + '">' +
        escapeHtml(v.aya_text) + ' ' +
      '</span>'
    ).join('');

    if (viewEl) {
      viewEl.innerHTML =
        '<div class="live-passage-meta">' +
          '<span class="live-start-badge">' + escapeHtml(metaStart) + '</span>' +
          '<span class="live-sub-meta">' + escapeHtml(metaDetails) + '</span>' +
        '</div>' +
        '<div class="live-mushaf-text live-mushaf-halfpage quran-text" dir="rtl" lang="ar">' + versesHtml + '</div>';
    }

    if (prevBtn) prevBtn.disabled = state.activeIndex <= 0;
    if (nextBtn) nextBtn.disabled = state.activeIndex >= state.passages.length - 1;
    if (moreBtn) moreBtn.disabled = !cur.hasMore;
  }

  // ── Live Scorecard, Deduction Buttons & Undo Bar ──────────────────────────
  function renderScorecard() {
    const isAr = isArLang();
    const calc = ex.calculateRubricScore(state.mistakes);
    const gradeTxt = ex.formatGradeBadgeText(calc.grade, isAr);

    const hdr = qs('liveScoreHeader');
    if (hdr) {
      hdr.innerHTML =
        '<div style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap;">' +
          '<div style="display:flex; align-items:center; gap:8px;">' +
            '<span style="font-size:1.6rem; font-weight:900; color:var(--primary);">' + calc.percentage + '%</span>' +
            '<span class="exam-grade-pill" style="background:' + calc.grade.bg + '; color:' + calc.grade.color + ';">' + escapeHtml(gradeTxt) + '</span>' +
          '</div>' +
          '<div style="display:flex; gap:5px; font-size:0.76rem; font-weight:800; flex-wrap:wrap;">' +
            '<span class="exam-mini-chip">' + escapeHtml(isAr ? 'الحفظ' : 'Hifdh') + ': ' + calc.hifdhScore + '/70</span>' +
            '<span class="exam-mini-chip">' + escapeHtml(isAr ? 'التجويد' : 'Tajweed') + ': ' + calc.tajweedScore + '/20</span>' +
            '<span class="exam-mini-chip">' + escapeHtml(isAr ? 'الطلاقة' : 'Fluency') + ': ' + calc.fluencyScore + '/10</span>' +
          '</div>' +
        '</div>';
    }

    // Update prominent Undo Last button
    const undoBtn  = qs('liveUndoBtn');
    const undoText = qs('liveUndoBtnText');
    const lastAct  = state.deductionHistory.length ? state.deductionHistory[state.deductionHistory.length - 1] : null;
    if (undoBtn) undoBtn.disabled = !lastAct;
    if (undoText) {
      if (!lastAct) {
        undoText.textContent = isAr ? 'تراجع (لا توجد خصومات)' : 'Undo Last';
      } else {
        const lbl = isAr ? lastAct.labelAr : lastAct.labelEn;
        const restoreSign = lastAct.delta < 0 ? ('+' + lastAct.points) : ('−' + lastAct.points);
        undoText.textContent = isAr
          ? `تراجع: ${lbl} (${restoreSign})`
          : `Undo: ${lbl} (${restoreSign})`;
      }
    }

    const m = state.mistakes;
    const rubricWrap = qs('liveRubricContainer');
    if (rubricWrap) {
      rubricWrap.innerHTML =
        // Hifdh (70)
        '<div class="live-rubric-group">' +
          '<div class="live-rubric-hdr">' +
            '<span>' + escapeHtml(isAr ? 'الحفظ (70 درجة)' : 'Hifdh (70 pts)') + '</span>' +
            '<span class="live-rubric-stepper">' +
              '<button type="button" class="live-step-btn" data-adj="hifdhAdj" data-cat="hifdh" data-delta="-1" aria-label="Decrease Hifdh">−</button>' +
              '<b>' + calc.hifdhScore + '/70</b>' +
              '<button type="button" class="live-step-btn" data-adj="hifdhAdj" data-cat="hifdh" data-delta="1" aria-label="Increase Hifdh">+</button>' +
            '</span>' +
          '</div>' +
          '<div class="live-deduct-row">' +
            '<button type="button" class="live-deduct-btn" data-mistake="forgotAyah">' +
              escapeHtml(isAr ? 'نسيان آية' : 'Forgot Ayah') + ' <b>−5</b>' +
              (m.forgotAyah ? ' <span class="live-deduct-cnt">' + m.forgotAyah + '</span>' : '') +
            '</button>' +
            '<button type="button" class="live-deduct-btn" data-mistake="promptNeeded">' +
              escapeHtml(isAr ? 'فتح / تلقين' : 'Prompt Needed') + ' <b>−2</b>' +
              (m.promptNeeded ? ' <span class="live-deduct-cnt">' + m.promptNeeded + '</span>' : '') +
            '</button>' +
            '<button type="button" class="live-deduct-btn" data-mistake="wordMistake">' +
              escapeHtml(isAr ? 'خطأ كلمة' : 'Word Mistake') + ' <b>−1</b>' +
              (m.wordMistake ? ' <span class="live-deduct-cnt">' + m.wordMistake + '</span>' : '') +
            '</button>' +
          '</div>' +
        '</div>' +

        // Tajweed (20)
        '<div class="live-rubric-group">' +
          '<div class="live-rubric-hdr">' +
            '<span>' + escapeHtml(isAr ? 'التجويد (20 درجة)' : 'Tajweed (20 pts)') + '</span>' +
            '<span class="live-rubric-stepper">' +
              '<button type="button" class="live-step-btn" data-adj="tajweedAdj" data-cat="tajweed" data-delta="-1" aria-label="Decrease Tajweed">−</button>' +
              '<b>' + calc.tajweedScore + '/20</b>' +
              '<button type="button" class="live-step-btn" data-adj="tajweedAdj" data-cat="tajweed" data-delta="1" aria-label="Increase Tajweed">+</button>' +
            '</span>' +
          '</div>' +
          '<div class="live-deduct-row">' +
            '<button type="button" class="live-deduct-btn" data-mistake="tajweedMajor">' +
              escapeHtml(isAr ? 'تجويد جلي' : 'Tajweed −2') + ' <b>−2</b>' +
              (m.tajweedMajor ? ' <span class="live-deduct-cnt">' + m.tajweedMajor + '</span>' : '') +
            '</button>' +
            '<button type="button" class="live-deduct-btn" data-mistake="tajweedMinor">' +
              escapeHtml(isAr ? 'تجويد خفي' : 'Tajweed −1') + ' <b>−1</b>' +
              (m.tajweedMinor ? ' <span class="live-deduct-cnt">' + m.tajweedMinor + '</span>' : '') +
            '</button>' +
          '</div>' +
        '</div>' +

        // Fluency & Recitation (10)
        '<div class="live-rubric-group">' +
          '<div class="live-rubric-hdr">' +
            '<span>' + escapeHtml(isAr ? 'الطلاقة والتلاوة (10 درجات)' : 'Fluency & Recitation (10 pts)') + '</span>' +
            '<span class="live-rubric-stepper">' +
              '<button type="button" class="live-step-btn" data-adj="fluencyAdj" data-cat="fluency" data-delta="-0.5" aria-label="Decrease Fluency">−</button>' +
              '<b>' + calc.fluencyScore + '/10</b>' +
              '<button type="button" class="live-step-btn" data-adj="fluencyAdj" data-cat="fluency" data-delta="0.5" aria-label="Increase Fluency">+</button>' +
            '</span>' +
          '</div>' +
          '<div class="live-deduct-row">' +
            '<button type="button" class="live-deduct-btn" data-mistake="fluencyMajor">' +
              escapeHtml(isAr ? 'تردد كبير' : 'Hesitation') + ' <b>−1</b>' +
              (m.fluencyMajor ? ' <span class="live-deduct-cnt">' + m.fluencyMajor + '</span>' : '') +
            '</button>' +
            '<button type="button" class="live-deduct-btn" data-mistake="fluencyMinor">' +
              escapeHtml(isAr ? 'تردد خفيف' : 'Slight Pause') + ' <b>−0.5</b>' +
              (m.fluencyMinor ? ' <span class="live-deduct-cnt">' + m.fluencyMinor + '</span>' : '') +
            '</button>' +
          '</div>' +
        '</div>';
    }
  }

  // ── Passage Generation ────────────────────────────────────────────────────
  async function generatePassages() {
    state.loading = true;
    state.loadError = '';
    renderPassages();
    try {
      const allVerses = await ex.loadOfflineQuran();
      state.allVerses = allVerses;
      state.passages = ex.pickExamPassages(allVerses, state, state.passageCount, 8);
      state.activeIndex = 0;
      state.loading = false;
      renderPassages();
    } catch (err) {
      state.loading = false;
      state.loadError = (isArLang() ? 'تعذّر تحميل بيانات المصحف: ' : 'Could not load Quran data: ') + (err && err.message ? err.message : err);
      renderPassages();
    }
  }

  function swapCurrentQuestion() {
    if (!state.allVerses || !state.passages.length) return;
    const replacement = ex.pickExamPassages(state.allVerses, state, 1, 8)[0];
    if (replacement) {
      replacement.number = state.activeIndex + 1;
      state.passages[state.activeIndex] = replacement;
      renderPassages();
    }
  }

  function showMoreLinesForCurrent() {
    if (!state.allVerses || !state.passages.length) return;
    const cur = state.passages[state.activeIndex];
    if (!cur || !cur.hasMore) return;
    ex.extendPassageLines(state.allVerses, cur, 4);
    renderPassages();
  }

  // ── Save Exam & Open Post-Exam Parent Sharing Popup ───────────────────────
  let _isSavingExam = false;
  function saveExamAndPromptShare() {
    if (_isSavingExam) return;
    const isAr = isArLang();
    if (!studentId || !student) {
      showToast(isAr ? 'لم يتم العثور على الطالب' : 'Student not found', 'error');
      return;
    }
    _isSavingExam = true;
    const finishBtn = qs('liveFinishSaveBtn');
    if (finishBtn) finishBtn.disabled = true;

    const noteVal = qs('liveExamNote') ? qs('liveExamNote').value.trim() : '';
    const calc = ex.calculateRubricScore(state.mistakes);
    const scopeLabel = ex.formatScopeLabel(state, isAr, getActiveJuzOrder());
    const passageSummaries = state.passages.map(p => ({
      surahAr: p.startSurahAr,
      surahEn: p.startSurahEn,
      ayah: p.startAyahNo,
      juz: p.juz,
      page: p.page,
      lineCount: p.lineCount
    }));

    const savedExam = upsertStudentExam(studentId, {
      id:              state.examId || undefined,
      classId:         classId,
      date:            examDate,
      scopeMode:       state.scopeMode,
      juzList:         state.scopeMode === 'custom' ? [] : state.juzList.slice(),
      scopeLabel:      scopeLabel,
      customTitle:     state.customTitle,
      customSurahFrom: state.customSurahFrom,
      customAyahFrom:  state.customAyahFrom,
      customSurahTo:   state.customSurahTo,
      customAyahTo:    state.customAyahTo,
      mode:            'rubric',
      hifdhScore:      calc.hifdhScore,
      tajweedScore:    calc.tajweedScore,
      fluencyScore:    calc.fluencyScore,
      percentage:      calc.percentage,
      gradeKey:        calc.grade.key,
      gradeLetter:     calc.grade.letter,
      gradeEn:         calc.grade.en,
      gradeAr:         calc.grade.ar,
      mistakes:        Object.assign({}, state.mistakes),
      passages:        passageSummaries,
      note:            noteVal
    });

    if (!savedExam) {
      _isSavingExam = false;
      if (finishBtn) finishBtn.disabled = false;
      showToast(isAr ? 'تعذّر حفظ نتيجة الاختبار' : 'Could not save exam result', 'error');
      return;
    }

    // Sync the daily record so class.html & student-detail.html timeline reflect the exam
    const existingRec = getDailyRecord(studentId, examDate);
    const attendance = (existingRec && existingRec.attendance && !existingRec.autoAbsent)
      ? existingRec.attendance
      : 'present';
    upsertDailyRecord({
      studentId:       studentId,
      classId:         classId,
      date:            examDate,
      attendance:      attendance,
      autoAbsent:      false,
      sessionType:     'exam',
      examId:          savedExam.id,
      examSummary: {
        scopeMode:   savedExam.scopeMode,
        juzList:     Array.isArray(savedExam.juzList) ? savedExam.juzList.slice() : [],
        scopeLabel:  savedExam.scopeLabel,
        percentage:  savedExam.percentage,
        gradeAr:     savedExam.gradeAr,
        gradeEn:     savedExam.gradeEn,
        gradeLetter: savedExam.gradeLetter
      },
      teacherComments: savedExam.note || '',
      noHifdh:         true,
      tahfidhEnabled:  false,
      murajaahEnabled: false
    });

    state.examId = savedExam.id;
    state.savedExam = savedExam;
    _isSavingExam = false;
    if (finishBtn) finishBtn.disabled = false;
    showPostExamShareModal(savedExam);
  }

  function showPostExamShareModal(savedExam) {
    const isAr = isArLang();
    const modal = qs('postExamShareModal');
    const summaryBox = qs('postExamSummaryBox');
    if (!modal || !summaryBox) {
      location.href = returnUrl();
      return;
    }

    const grade = ex.getExamGrade(savedExam.percentage);
    const gradeTxt = ex.formatGradeBadgeText(grade, isAr);
    const displayScope = ex.getExamDisplayScope(savedExam, isAr, getActiveJuzOrder());

    const trophySvg = typeof ttIcon === 'function' ? ttIcon('trophy', { size: 14 }) : '';
    summaryBox.innerHTML =
      '<div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">' +
        '<div>' +
          '<div style="font-weight:900; font-size:1rem;">' + escapeHtml(student ? student.name : '') + '</div>' +
          '<div style="font-size:0.82rem; color:var(--text-muted); margin-top:2px; display:inline-flex; align-items:center; gap:5px;">' + trophySvg + '<span>' + escapeHtml(displayScope) + '</span></div>' +
        '</div>' +
        '<div style="text-align:end;">' +
          '<div style="font-size:1.45rem; font-weight:900; color:var(--primary);">' + escapeHtml(savedExam.percentage) + '%</div>' +
          '<span class="exam-grade-pill" style="background:' + grade.bg + '; color:' + grade.color + ';">' + escapeHtml(gradeTxt) + '</span>' +
        '</div>' +
      '</div>' +
      '<div style="display:flex; gap:6px; flex-wrap:wrap; margin-top:10px; font-size:0.76rem; font-weight:800;">' +
        '<span class="exam-mini-chip">' + escapeHtml(isAr ? 'الحفظ' : 'Hifdh') + ': ' + escapeHtml(savedExam.hifdhScore) + '/70</span>' +
        '<span class="exam-mini-chip">' + escapeHtml(isAr ? 'التجويد' : 'Tajweed') + ': ' + escapeHtml(savedExam.tajweedScore) + '/20</span>' +
        '<span class="exam-mini-chip">' + escapeHtml(isAr ? 'الطلاقة' : 'Fluency') + ': ' + escapeHtml(savedExam.fluencyScore) + '/10</span>' +
      '</div>';

    modal.classList.add('show');
    if (typeof applyLang === 'function') applyLang();
  }

  async function runPostExamShare(format, btnEl) {
    const isAr = isArLang();
    const errBox = qs('postExamErrorMsg');
    if (errBox) { errBox.style.display = 'none'; errBox.textContent = ''; }

    if (!state.savedExam || !state.savedExam.id) {
      const msg = isAr
        ? 'تعذّر تحديد معرف هذا الاختبار. يرجى حفظ الاختبار أولاً (لن يتم إرسال اختبارات أخرى).'
        : 'Missing exam ID for this exam. Please save the exam first (other exams will not be sent).';
      if (errBox) { errBox.textContent = msg; errBox.style.display = 'flex'; }
      showToast(msg, 'error');
      return;
    }
    if (!window.TahfidhReportExport) return;
    if (btnEl) { btnEl.disabled = true; btnEl.classList.add('is-loading'); }
    try {
      const res = await window.TahfidhReportExport.exportSingleExam(studentId, classId, state.savedExam.id, format, isAr);
      if (res && !res.ok) {
        const msg = res.message || (isAr ? 'لم يتم العثور على نتيجة هذا الاختبار.' : 'Could not find this exam result.');
        if (errBox) { errBox.textContent = msg; errBox.style.display = 'flex'; }
        showToast(msg, 'error');
      } else if (res && res.ok && res.mode !== 'cancelled') {
        if (format === 'whatsapp') showToast(isAr ? 'تم فتح واتساب بنتيجة هذا الاختبار' : 'Opened WhatsApp with this exam result', 'ok');
        else if (format === 'copy') showToast(isAr ? 'تم نسخ نتيجة هذا الاختبار' : 'This exam result copied', 'ok');
        else if (format === 'picture') showToast(isAr ? 'تم تصدير صورة نتيجة هذا الاختبار' : 'Single exam picture exported', 'ok');
        else if (format === 'pdf') showToast(isAr ? 'تم تصدير ملف PDF لهذا الاختبار' : 'Single exam PDF exported', 'ok');
      }
    } catch (err) {
      const msg = (isAr ? 'تعذّر التصدير: ' : 'Export failed: ') + (err && err.message ? err.message : err);
      if (errBox) { errBox.textContent = msg; errBox.style.display = 'flex'; }
      showToast(msg, 'error');
    } finally {
      if (btnEl) { btnEl.disabled = false; btnEl.classList.remove('is-loading'); }
    }
  }

  // ── Event Wiring ──────────────────────────────────────────────────────────
  if (qs('livePassageCountSel')) {
    qs('livePassageCountSel').value = String(state.passageCount);
    qs('livePassageCountSel').onchange = function () {
      state.passageCount = Number(this.value) || 5;
      generatePassages();
    };
  }
  if (qs('liveExamNote')) qs('liveExamNote').value = state.note;
  if (qs('liveRegenAllBtn')) qs('liveRegenAllBtn').onclick = generatePassages;
  if (qs('liveSwapOneBtn')) qs('liveSwapOneBtn').onclick = swapCurrentQuestion;
  if (qs('liveShowMoreLinesBtn')) qs('liveShowMoreLinesBtn').onclick = showMoreLinesForCurrent;

  if (qs('livePrevQuestionBtn')) {
    qs('livePrevQuestionBtn').onclick = function () {
      if (state.activeIndex > 0) {
        state.activeIndex--;
        renderPassages();
      }
    };
  }
  if (qs('liveNextQuestionBtn')) {
    qs('liveNextQuestionBtn').onclick = function () {
      if (state.activeIndex < state.passages.length - 1) {
        state.activeIndex++;
        renderPassages();
      }
    };
  }

  if (qs('liveQuestionTabs')) {
    qs('liveQuestionTabs').addEventListener('click', function (e) {
      const tab = e.target.closest('[data-q-idx]');
      if (!tab) return;
      state.activeIndex = Number(tab.dataset.qIdx) || 0;
      renderPassages();
    });
  }

  if (qs('liveRubricContainer')) {
    qs('liveRubricContainer').addEventListener('click', function (e) {
      const mBtn = e.target.closest('[data-mistake]');
      if (mBtn) {
        ex.applyDeductionAction(state.mistakes, state.deductionHistory, {
          key: mBtn.dataset.mistake,
          questionIndex: state.activeIndex
        });
        renderScorecard();
        renderPassages();
        return;
      }
      const aBtn = e.target.closest('[data-adj]');
      if (aBtn) {
        const delta = Number(aBtn.dataset.delta) || 0;
        const cat = aBtn.dataset.cat || '';
        const catEn = cat === 'hifdh' ? 'Hifdh' : cat === 'tajweed' ? 'Tajweed' : 'Fluency';
        const catAr = cat === 'hifdh' ? 'الحفظ' : cat === 'tajweed' ? 'التجويد' : 'الطلاقة';
        ex.applyDeductionAction(state.mistakes, state.deductionHistory, {
          isAdj: true,
          key: aBtn.dataset.adj,
          category: cat,
          delta: delta,
          labelEn: catEn + ' ' + (delta > 0 ? '+' + delta : delta),
          labelAr: catAr + ' ' + (delta > 0 ? '+' + delta : delta),
          questionIndex: state.activeIndex
        });
        renderScorecard();
      }
    });
  }

  if (qs('liveUndoBtn')) {
    qs('liveUndoBtn').onclick = function () {
      const undone = ex.undoLastDeduction(state.mistakes, state.deductionHistory);
      if (!undone) return;
      const isAr = isArLang();
      const lbl = isAr ? undone.labelAr : undone.labelEn;
      const sign = undone.delta < 0 ? ('+' + undone.points) : ('−' + undone.points);
      renderScorecard();
      renderPassages();
      showToast(isAr ? `↩ تم التراجع عن: ${lbl} (${sign})` : `↩ Undid: ${lbl} (${sign})`, 'ok', 1600);
    };
  }

  if (qs('liveResetAllBtn')) {
    qs('liveResetAllBtn').onclick = async function () {
      const isAr = isArLang();
      const ok = await showConfirm(
        isAr ? 'هل تريد تصفير جميع الخصومات والعودة إلى 100%؟' : 'Reset all deductions back to 100%?',
        {
          title: isAr ? 'تصفير الدرجات' : 'Reset Score',
          confirmText: isAr ? 'تصفير' : 'Reset',
          cancelText: isAr ? 'إلغاء' : 'Cancel',
          danger: true
        }
      );
      if (!ok) return;
      state.mistakes = ex.createEmptyMistakes();
      state.deductionHistory = [];
      renderScorecard();
      renderPassages();
    };
  }

  if (qs('liveFinishSaveBtn')) qs('liveFinishSaveBtn').onclick = saveExamAndPromptShare;

  if (qs('liveExamBackBtn')) {
    qs('liveExamBackBtn').onclick = async function () {
      if (state.deductionHistory.length && !state.savedExam) {
        const isAr = isArLang();
        const leave = await showConfirm(
          isAr ? 'لم يتم حفظ نتيجة الاختبار بعد. هل تريد المغادرة؟' : 'Exam result has not been saved yet. Leave anyway?',
          {
            title: isAr ? 'مغادرة الاختبار' : 'Leave Exam',
            confirmText: isAr ? 'مغادرة' : 'Leave',
            cancelText: isAr ? 'متابعة الاختبار' : 'Stay',
            danger: true
          }
        );
        if (!leave) return;
      }
      location.href = returnUrl();
    };
  }

  // Post-save modal buttons
  if (qs('postExamWhatsappBtn')) qs('postExamWhatsappBtn').onclick = function () { runPostExamShare('whatsapp', this); };
  if (qs('postExamCopyBtn'))     qs('postExamCopyBtn').onclick     = function () { runPostExamShare('copy', this); };
  if (qs('postExamPictureBtn'))  qs('postExamPictureBtn').onclick  = function () { runPostExamShare('picture', this); };
  if (qs('postExamPdfBtn'))      qs('postExamPdfBtn').onclick      = function () { runPostExamShare('pdf', this); };
  if (qs('postExamDoneBtn'))     qs('postExamDoneBtn').onclick     = function () { location.href = returnUrl(); };

  // ── Init ──────────────────────────────────────────────────────────────────
  renderHeader();
  renderScorecard();
  if (typeof applyLang === 'function') applyLang();
  generatePassages();
})();
