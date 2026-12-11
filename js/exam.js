// js/exam.js — Weighted 70/20/10 Exam Rubric, Exact Grading Scale & Interactive Offline Quran Exam Assistant
(function initTahfidhExam(globalScope) {
  const MAX_HIFDH   = 70;
  const MAX_TAJWEED = 20;
  const MAX_FLUENCY = 10;

  // Traditional opening names indexed by canonical Mushaf jozz (1 = Al-Baqarah/الم ... 30 = 'Amma/عمّ)
  const JUZ_NAMES = [
    null,
    { ar: 'الم',            en: 'Alif Lam Meem' },
    { ar: 'سيقول',          en: 'Sayaqool' },
    { ar: 'تلك الرسل',      en: 'Tilkal Rusul' },
    { ar: 'لن تنالوا',      en: 'Lan Tanaloo' },
    { ar: 'والمحصنات',      en: 'Wal Muhsanat' },
    { ar: 'لا يحب الله',    en: 'La Yuhibbullah' },
    { ar: 'وإذا سمعوا',     en: 'Wa Iza Samiu' },
    { ar: 'ولو أننا',       en: 'Wa Lau Annana' },
    { ar: 'قال الملأ',      en: 'Qalal Malao' },
    { ar: 'واعلموا',        en: 'Wa A\'lamu' },
    { ar: 'يعتذرون',        en: 'Yatazeroon' },
    { ar: 'وما من دابة',    en: 'Wa Mamin Da\'bbah' },
    { ar: 'وما أبرئ',       en: 'Wa Ma Ubarri\'u' },
    { ar: 'ربما',           en: 'Rubama' },
    { ar: 'سبحان الذي',     en: 'Subhanallazi' },
    { ar: 'قال ألم',        en: 'Qal Alam' },
    { ar: 'اقترب للناس',    en: 'Aqtaraba' },
    { ar: 'قد أفلح',        en: 'Qad Aflaha' },
    { ar: 'وقال الذين',     en: 'Wa Qalallazina' },
    { ar: 'أمن خلق',        en: 'A\'man Khalaq' },
    { ar: 'اتل ما أوحي',    en: 'Utlu Ma Oohi' },
    { ar: 'ومن يقنت',       en: 'Wa Manyaqnut' },
    { ar: 'وما لي',         en: 'Wa Mali' },
    { ar: 'فمن أظلم',       en: 'Faman Azlam' },
    { ar: 'إليه يرد',       en: 'Elahe Yuruddo' },
    { ar: 'حم',             en: 'Ha\'a Meem' },
    { ar: 'قال فما خطبكم',  en: 'Qala Fama Khatbukum' },
    { ar: 'قد سمع الله',    en: 'Qad Sami Allah' },
    { ar: 'تبارك',          en: 'Tabarak' },
    { ar: 'عمّ',            en: 'Amma' }
  ];

  function resolveJuzOrder(orderOverride) {
    if (orderOverride === 'standard' || orderOverride === 'reverse') return orderOverride;
    if (typeof getEffectiveJuzNumberingOrder === 'function') return getEffectiveJuzNumberingOrder();
    return 'standard';
  }

  /**
   * Converts a user-facing display Juz number (1-30) to canonical Mushaf jozz (1=الم .. 30=عمّ).
   * In "reverse" mode: display 1 -> Mushaf 30 (عمّ), display 30 -> Mushaf 1 (الم).
   */
  function toMushafJuz(displayJuz, orderOverride) {
    const d = Math.max(1, Math.min(30, Math.round(Number(displayJuz) || 1)));
    return resolveJuzOrder(orderOverride) === 'reverse' ? (31 - d) : d;
  }

  /**
   * Converts a canonical Mushaf jozz (1=الم .. 30=عمّ) to the user's display Juz number (1-30).
   */
  function toDisplayJuz(mushafJuz, orderOverride) {
    const m = Math.max(1, Math.min(30, Math.round(Number(mushafJuz) || 30)));
    return resolveJuzOrder(orderOverride) === 'reverse' ? (31 - m) : m;
  }

  function getJuzName(mushafJuz) {
    const m = Math.max(1, Math.min(30, Math.round(Number(mushafJuz) || 30)));
    return JUZ_NAMES[m] || { ar: '', en: '' };
  }

  /**
   * Formats a canonical Mushaf jozz (1-30) for UI display with its traditional opening word.
   * Example (standard, mushafJuz=1):  "الجزء 1 — الم"  / "Juz 1 — الم"
   * Example (reverse,  mushafJuz=30): "الجزء 1 — عمّ"  / "Juz 1 — عمّ"
   */
  function formatJuzLabel(mushafJuz, options) {
    const opts = options || {};
    const isAr = typeof opts.isAr === 'boolean'
      ? opts.isAr
      : (typeof getLang === 'function' ? getLang() !== 'en' : true);
    const includeName = opts.includeName !== false;
    const displayNum = toDisplayJuz(mushafJuz, opts.order);
    const nameObj = getJuzName(mushafJuz);
    const base = isAr ? ('الجزء ' + displayNum) : ('Juz ' + displayNum);
    if (!includeName || !nameObj.ar) return base;
    return base + ' — ' + nameObj.ar;
  }

  const DEDUCTIONS = {
    forgotAyah:   5,
    promptNeeded: 2,
    wordMistake:  1,
    tajweedMajor: 2,
    tajweedMinor: 1,
    fluencyMajor: 1,
    fluencyMinor: 0.5
  };

  function clamp(val, min, max) {
    const n = Number(val);
    if (!Number.isFinite(n)) return min;
    return Math.max(min, Math.min(max, n));
  }

  function roundHalf(val) {
    return Math.round(Number(val) * 10) / 10;
  }

  /**
   * Exact Tahfidh Tracker Grading Scale:
   * 95-100: Exceptional (A+) / ممتاز مرتفع
   * 90-94:  Very Excellent (A) / ممتاز
   * 85-89:  Superior Good (B+) / جيد جداً مرتفع
   * 80-84:  Very Good (B) / جيد جداً
   * 75-79:  Above Average (C) / جيد مرتفع
   * 70-74:  Good (C) / جيد
   * 60-69:  Pass / مقبول
   * 0-59:   Fail / راسب
   */
  function getExamGrade(percentage) {
    const score = clamp(percentage, 0, 100);
    if (score >= 95) {
      return { key: 'exceptional',    letter: 'A+', en: 'Exceptional',    ar: 'ممتاز مرتفع',    color: '#047857', bg: '#D1FAE5' };
    }
    if (score >= 90) {
      return { key: 'very_excellent', letter: 'A',  en: 'Very Excellent', ar: 'ممتاز',           color: '#15803D', bg: '#DCFCE7' };
    }
    if (score >= 85) {
      return { key: 'superior_good',  letter: 'B+', en: 'Superior Good',  ar: 'جيد جداً مرتفع', color: '#0369A1', bg: '#E0F2FE' };
    }
    if (score >= 80) {
      return { key: 'very_good',      letter: 'B',  en: 'Very Good',      ar: 'جيد جداً',        color: '#1D4ED8', bg: '#DBEAFE' };
    }
    if (score >= 75) {
      return { key: 'above_average',  letter: 'C',  en: 'Above Average',  ar: 'جيد مرتفع',       color: '#6D28D9', bg: '#EDE9FE' };
    }
    if (score >= 70) {
      return { key: 'good',           letter: 'C',  en: 'Good',           ar: 'جيد',             color: '#B45309', bg: '#FEF3C7' };
    }
    if (score >= 60) {
      return { key: 'pass',           letter: 'D',  en: 'Pass',           ar: 'مقبول',           color: '#C2410C', bg: '#FFEDD5' };
    }
    return   { key: 'fail',           letter: 'F',  en: 'Fail',           ar: 'راسب',            color: '#B91C1C', bg: '#FEE2E2' };
  }

  function formatGradeBadgeText(grade, isAr) {
    if (!grade) return '';
    if (isAr) return grade.ar + (grade.letter && grade.letter !== 'D' && grade.letter !== 'F' ? ' (' + grade.letter + ')' : '');
    return grade.en + (grade.letter && grade.letter !== 'D' && grade.letter !== 'F' ? ' (' + grade.letter + ')' : '');
  }

  function createEmptyMistakes() {
    return {
      forgotAyah:   0,
      promptNeeded: 0,
      wordMistake:  0,
      tajweedMajor: 0,
      tajweedMinor: 0,
      fluencyMajor: 0,
      fluencyMinor: 0,
      hifdhAdj:     0,
      tajweedAdj:   0,
      fluencyAdj:   0
    };
  }

  /**
   * Pure 70 / 20 / 10 weighted deduction calculator.
   * Each category is clamped independently to [0, MAX] so mistakes in one
   * category never spill over into another category.
   */
  function calculateRubricScore(mistakesInput) {
    const m = Object.assign(createEmptyMistakes(), mistakesInput || {});
    const hifdhDeduct =
      (Math.max(0, Number(m.forgotAyah)   || 0) * DEDUCTIONS.forgotAyah) +
      (Math.max(0, Number(m.promptNeeded) || 0) * DEDUCTIONS.promptNeeded) +
      (Math.max(0, Number(m.wordMistake)  || 0) * DEDUCTIONS.wordMistake);
    const tajweedDeduct =
      (Math.max(0, Number(m.tajweedMajor) || 0) * DEDUCTIONS.tajweedMajor) +
      (Math.max(0, Number(m.tajweedMinor) || 0) * DEDUCTIONS.tajweedMinor);
    const fluencyDeduct =
      (Math.max(0, Number(m.fluencyMajor) || 0) * DEDUCTIONS.fluencyMajor) +
      (Math.max(0, Number(m.fluencyMinor) || 0) * DEDUCTIONS.fluencyMinor);

    const hifdhScore   = roundHalf(clamp(MAX_HIFDH   - hifdhDeduct   + (Number(m.hifdhAdj)   || 0), 0, MAX_HIFDH));
    const tajweedScore = roundHalf(clamp(MAX_TAJWEED - tajweedDeduct + (Number(m.tajweedAdj) || 0), 0, MAX_TAJWEED));
    const fluencyScore = roundHalf(clamp(MAX_FLUENCY - fluencyDeduct + (Number(m.fluencyAdj) || 0), 0, MAX_FLUENCY));
    const percentage   = roundHalf(clamp(hifdhScore + tajweedScore + fluencyScore, 0, 100));
    const grade        = getExamGrade(percentage);

    return {
      hifdhScore:   hifdhScore,
      tajweedScore: tajweedScore,
      fluencyScore: fluencyScore,
      percentage:   percentage,
      grade:        grade
    };
  }

  function formatScopeLabel(opts, isAr, orderOverride) {
    const o = opts || {};
    const mode = o.scopeMode || 'single';
    const order = resolveJuzOrder(orderOverride);
    const juzList = Array.isArray(o.juzList)
      ? o.juzList.map(Number).filter(n => n >= 1 && n <= 30)
      : [];

    if (mode === 'single') {
      const mJuz = juzList[0] || Number(o.singleJuz) || 30;
      return formatJuzLabel(mJuz, { isAr: isAr, order: order, includeName: true });
    }
    if (mode === 'multi') {
      if (!juzList.length) return isAr ? 'أجزاء متعددة' : 'Multiple Juz';
      const displayNums = juzList
        .map(m => toDisplayJuz(m, order))
        .sort((a, b) => a - b);
      if (displayNums.length === 1) {
        return formatJuzLabel(juzList[0], { isAr: isAr, order: order, includeName: true });
      }
      return isAr ? ('الأجزاء ' + displayNums.join('، ')) : ('Juz ' + displayNums.join(', '));
    }
    // Custom
    const customTitle = String(o.customTitle || '').trim();
    const sFrom = String(o.customSurahFrom || '').trim();
    const sTo   = String(o.customSurahTo   || '').trim();
    const aFrom = o.customAyahFrom ? String(o.customAyahFrom).trim() : '';
    const aTo   = o.customAyahTo   ? String(o.customAyahTo).trim()   : '';
    if (customTitle) return customTitle;
    if (sFrom) {
      if (sTo && sTo !== sFrom) {
        return sFrom + (aFrom ? ' (' + aFrom + ')' : '') + ' → ' + sTo + (aTo ? ' (' + aTo + ')' : '');
      }
      return sFrom + ((aFrom || aTo) ? (' (' + (aFrom || '1') + '–' + (aTo || aFrom || '') + ')') : '');
    }
    if (o.scopeLabel) return String(o.scopeLabel);
    return isAr ? 'اختبار مخصص' : 'Custom Exam';
  }

  /**
   * Routes default Exam UI mode by student track:
   * - 'qaida' -> 'topic' (Flexible Topic Exam: free-text Topics + Percentage, Live Exam hidden)
   * - 'tahfidh', 'hifdh', 'tilawah', 'murajaah', 'talqin' (and default) -> 'quran' (Quran Exam + Live Exam enabled)
   */
  function getDefaultExamModeForTrack(track) {
    const clean = String(track || '').trim().toLowerCase();
    return clean === 'qaida' ? 'topic' : 'quran';
  }

  function isLiveExamEnabledForMode(examMode) {
    return examMode !== 'topic';
  }

  /**
   * Formats any stored exam object dynamically according to the active juzNumberingOrder.
   */
  function getExamDisplayScope(examObj, isAr, orderOverride) {
    if (!examObj) return '—';
    if (examObj.examMode === 'topic' || examObj.scopeMode === 'topic' || examObj.mode === 'topic') {
      const topicTxt = String(examObj.topics || examObj.scopeLabel || '').trim();
      return topicTxt || (isAr ? 'اختبار موضوعي' : 'Topic Exam');
    }
    if ((examObj.scopeMode === 'single' || examObj.scopeMode === 'multi') && Array.isArray(examObj.juzList) && examObj.juzList.length) {
      return formatScopeLabel(examObj, isAr, orderOverride);
    }
    return examObj.scopeLabel || formatScopeLabel(examObj, isAr, orderOverride);
  }

  /**
   * Non-blocking first-time modal asking which Juz numbering order the teacher follows
   * when juzNumberingOrder has not yet been saved.
   */
  function promptJuzOrderIfUnset(onChosen) {
    if (typeof document === 'undefined' || !document.body) return false;
    if (typeof getJuzNumberingOrder === 'function' && getJuzNumberingOrder() !== null) {
      return false;
    }
    if (document.getElementById('juzOrderPromptModal')) return true;

    const isAr = typeof getLang === 'function' ? getLang() !== 'en' : true;
    const modal = document.createElement('div');
    modal.id = 'juzOrderPromptModal';
    modal.className = 'tt-modal show';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'juzOrderPromptTitle');

    const bookSvg = typeof ttIcon === 'function' ? ttIcon('book-open', { size: 18 }) : '';
    const closeSvg = typeof ttIcon === 'function' ? ttIcon('x', { size: 16 }) : '&times;';
    modal.innerHTML =
      '<div class="tt-modal-box" style="max-width:400px;">' +
        '<div class="tt-modal-header">' +
          '<div class="tt-modal-title tt-icon-inline" id="juzOrderPromptTitle">' + bookSvg + '<span>' + escapeHtml(isAr ? 'اختر ترتيب ترقيم الأجزاء' : 'Choose Juz Numbering Order') + '</span></div>' +
          '<button type="button" class="tt-icon-btn" id="juzPromptCloseBtn" aria-label="' + (isAr ? 'إغلاق' : 'Close') + '">' + closeSvg + '</button>' +
        '</div>' +
        '<p style="font-size:0.84rem; color:var(--text-muted); line-height:1.6; margin:4px 0 12px;">' +
          escapeHtml(isAr
            ? 'كيف يتم ترقيم الأجزاء في حلقتك؟ يمكنك تغيير هذا الخيار لاحقاً من الإعدادات.'
            : 'How does your class number Juz for exams? You can change this anytime in Settings.') +
        '</p>' +
        '<div style="display:flex; flex-direction:column; gap:10px;">' +
          '<button type="button" class="juz-order-option" data-pick-juz-order="standard">' +
            '<div style="font-weight:800; font-size:0.92rem;">' + escapeHtml(isAr ? 'الترتيب العادي للمصحف' : 'Standard Mushaf Order') + '</div>' +
            '<div style="font-size:0.78rem; color:var(--text-muted); margin-top:3px;">' + escapeHtml(isAr ? 'الجزء 1 = الم (البقرة) ← الجزء 30 = عمّ' : "Juz 1 = Al-Baqarah (الم) → Juz 30 = Juz 'Amma (عمّ)") + '</div>' +
          '</button>' +
          '<button type="button" class="juz-order-option" data-pick-juz-order="reverse">' +
            '<div style="font-weight:800; font-size:0.92rem;">' + escapeHtml(isAr ? 'الترتيب العكسي للحفظ' : 'Reverse / Memorization Order') + '</div>' +
            '<div style="font-size:0.78rem; color:var(--text-muted); margin-top:3px;">' + escapeHtml(isAr ? 'الجزء 1 = عمّ ← الجزء 30 = الم (البقرة)' : "Juz 1 = Juz 'Amma (عمّ) → Juz 30 = Al-Baqarah (الم)") + '</div>' +
          '</button>' +
        '</div>' +
      '</div>';

    document.body.appendChild(modal);

    function finish(choice) {
      if (choice && typeof setJuzNumberingOrder === 'function') {
        setJuzNumberingOrder(choice);
        if (typeof showToast === 'function') {
          showToast(
            choice === 'reverse'
              ? (isAr ? 'تم حفظ الترتيب العكسي (الجزء 1 = عمّ)' : "Saved Reverse Order (Juz 1 = 'Amma)")
              : (isAr ? 'تم حفظ الترتيب العادي (الجزء 1 = الم)' : 'Saved Standard Order (Juz 1 = Al-Baqarah)'),
            'ok'
          );
        }
      }
      modal.remove();
      if (choice && typeof onChosen === 'function') onChosen(choice);
    }

    modal.addEventListener('click', function (e) {
      if (e.target === modal) { finish(null); return; }
      const pick = e.target.closest('[data-pick-juz-order]');
      if (pick) finish(pick.dataset.pickJuzOrder);
    });
    modal.querySelector('#juzPromptCloseBtn').onclick = function () { finish(null); };
    return true;
  }

  // ── Offline Quran Loader (kfgqpc_hafs_smart_data/hafs_smart_v8.json) ──────
  let cachedVerses = null;
  let loadingPromise = null;

  async function loadOfflineQuran() {
    if (cachedVerses) return cachedVerses;
    if (loadingPromise) return loadingPromise;

    loadingPromise = (async function () {
      const res = await fetch('kfgqpc_hafs_smart_data/hafs_smart_v8.json');
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const json = await res.json();
      const raw = Array.isArray(json) ? json : (json.verses || json.data || Object.values(json));
      cachedVerses = raw
        .filter(v => v && v.sura_no && v.aya_no && v.aya_text)
        .map((v, idx) => ({
          idx: idx,
          sura_no: Number(v.sura_no),
          aya_no: Number(v.aya_no),
          jozz: Number(v.jozz) || 1,
          page: Number(v.page) || 1,
          line_start: v.line_start != null ? Number(v.line_start) : null,
          line_end: v.line_end != null ? Number(v.line_end) : null,
          sura_name_ar: v.sura_name_ar || '',
          sura_name_en: v.sura_name_en || '',
          aya_text: v.aya_text
        }));
      return cachedVerses;
    })();

    try {
      return await loadingPromise;
    } catch (err) {
      loadingPromise = null;
      throw err;
    }
  }

  function findSurahNumber(surahName) {
    const clean = String(surahName || '').trim();
    if (!clean) return null;
    if (typeof SURAHS !== 'undefined' && Array.isArray(SURAHS)) {
      const idx = SURAHS.indexOf(clean);
      if (idx >= 0) return idx + 1;
    }
    return null;
  }

  function filterVersesByScope(verses, scopeOpts) {
    if (!Array.isArray(verses) || !verses.length) return [];
    const o = scopeOpts || {};
    const mode = o.scopeMode || 'single';

    if (mode === 'single') {
      const j = (Array.isArray(o.juzList) && o.juzList[0]) ? Number(o.juzList[0]) : (Number(o.singleJuz) || 30);
      return verses.filter(v => v.jozz === j);
    }

    if (mode === 'multi') {
      const set = new Set((Array.isArray(o.juzList) ? o.juzList : []).map(Number).filter(n => n >= 1 && n <= 30));
      if (!set.size) return verses;
      return verses.filter(v => set.has(v.jozz));
    }

    // Custom Surah / Ayah range
    const sFromNo = findSurahNumber(o.customSurahFrom);
    const sToNo   = findSurahNumber(o.customSurahTo) || sFromNo;
    if (!sFromNo) return verses;
    const minS = Math.min(sFromNo, sToNo);
    const maxS = Math.max(sFromNo, sToNo);
    const aFrom = Number(o.customAyahFrom) || 1;
    const aTo   = Number(o.customAyahTo)   || 999;

    return verses.filter(v => {
      if (v.sura_no < minS || v.sura_no > maxS) return false;
      if (v.sura_no === minS && v.aya_no < aFrom) return false;
      if (v.sura_no === maxS && v.aya_no > aTo) return false;
      return true;
    });
  }

  const MISTAKE_META = {
    forgotAyah:   { category: 'hifdh',   points: DEDUCTIONS.forgotAyah,   en: 'Forgot Ayah',   ar: 'نسيان آية' },
    promptNeeded: { category: 'hifdh',   points: DEDUCTIONS.promptNeeded, en: 'Prompt Needed', ar: 'فتح / تلقين' },
    wordMistake:  { category: 'hifdh',   points: DEDUCTIONS.wordMistake,  en: 'Word Mistake',  ar: 'خطأ كلمة' },
    tajweedMajor: { category: 'tajweed', points: DEDUCTIONS.tajweedMajor, en: 'Tajweed -2',    ar: 'تجويد جلي' },
    tajweedMinor: { category: 'tajweed', points: DEDUCTIONS.tajweedMinor, en: 'Tajweed -1',    ar: 'تجويد خفي' },
    fluencyMajor: { category: 'fluency', points: DEDUCTIONS.fluencyMajor, en: 'Hesitation',    ar: 'تردد كبير' },
    fluencyMinor: { category: 'fluency', points: DEDUCTIONS.fluencyMinor, en: 'Slight Pause',  ar: 'تردد خفيف' }
  };

  /**
   * Pushes a deduction (or stepper adjustment) onto deductionHistory[] and updates mistakes in place.
   */
  function applyDeductionAction(mistakes, history, action) {
    if (!mistakes || !Array.isArray(history) || !action) return null;
    const isAdj = Boolean(action.isAdj);
    const id = 'dh_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);

    if (isAdj) {
      const key = action.key;
      const rawDelta = Number(action.delta) || 0;
      if (!key || !rawDelta) return null;

      // Clamp stepper delta to the category's real [0, MAX] bounds so invisible overflow never accumulates
      const curCalc = calculateRubricScore(mistakes);
      let curVal = 0;
      let maxVal = 0;
      if (key === 'hifdhAdj')        { curVal = curCalc.hifdhScore;   maxVal = MAX_HIFDH; }
      else if (key === 'tajweedAdj') { curVal = curCalc.tajweedScore; maxVal = MAX_TAJWEED; }
      else if (key === 'fluencyAdj') { curVal = curCalc.fluencyScore; maxVal = MAX_FLUENCY; }
      else return null;

      const targetVal = clamp(roundHalf(curVal + rawDelta), 0, maxVal);
      const effectiveDelta = roundHalf(targetVal - curVal);
      if (!effectiveDelta) return null;

      const entry = {
        id: id,
        isAdj: true,
        key: key,
        category: action.category || key.replace('Adj', ''),
        label: action.label || (effectiveDelta > 0 ? '+' + effectiveDelta : String(effectiveDelta)),
        labelEn: action.labelEn || action.label || (effectiveDelta > 0 ? '+' + effectiveDelta : String(effectiveDelta)),
        labelAr: action.labelAr || action.label || (effectiveDelta > 0 ? '+' + effectiveDelta : String(effectiveDelta)),
        points: Math.abs(effectiveDelta),
        delta: effectiveDelta,
        questionIndex: Number.isFinite(Number(action.questionIndex)) ? Number(action.questionIndex) : 0
      };
      mistakes[key] = roundHalf((Number(mistakes[key]) || 0) + effectiveDelta);
      history.push(entry);
      return entry;
    }

    const key = action.key;
    const meta = MISTAKE_META[key];
    if (!meta) return null;
    const entry = {
      id: id,
      isAdj: false,
      key: key,
      category: meta.category,
      label: action.label || meta.en,
      labelEn: meta.en,
      labelAr: meta.ar,
      points: meta.points,
      delta: -meta.points,
      questionIndex: Number.isFinite(Number(action.questionIndex)) ? Number(action.questionIndex) : 0
    };
    mistakes[key] = (Number(mistakes[key]) || 0) + 1;
    history.push(entry);
    return entry;
  }

  /**
   * Pops the most recent action from deductionHistory[] and restores the deducted points.
   */
  function undoLastDeduction(mistakes, history) {
    if (!mistakes || !Array.isArray(history) || !history.length) return null;
    const last = history.pop();
    if (!last) return null;
    if (last.isAdj) {
      mistakes[last.key] = roundHalf((Number(mistakes[last.key]) || 0) - (Number(last.delta) || 0));
    } else {
      mistakes[last.key] = Math.max(0, (Number(mistakes[last.key]) || 0) - 1);
    }
    return last;
  }

  /**
   * Slices consecutive verses from allVerses starting at startGlobalIdx spanning ~targetLines
   * (default 8 Mushaf lines — roughly half of a 15-line Madinah Mushaf page).
   * Uses line_start / line_end metadata when present, with character-length line estimation fallback.
   */
  function slicePassageByLines(allVerses, startGlobalIdx, targetLines) {
    if (!Array.isArray(allVerses) || !allVerses.length) {
      return { verses: [], endGlobalIdx: startGlobalIdx, lineCount: 0, hasMore: false };
    }
    const startIdx = Math.max(0, Math.min(allVerses.length - 1, Number(startGlobalIdx) || 0));
    const desired = Math.max(2, Math.min(30, Number(targetLines) || 8));
    const maxVerses = Math.min(allVerses.length - startIdx, Math.max(12, desired * 5));

    const first = allVerses[startIdx];
    const hasLineMeta = Number.isFinite(first.line_start) && Number.isFinite(first.line_end) && Number.isFinite(first.page);
    const startAbsLine = hasLineMeta ? ((first.page - 1) * 15 + first.line_start) : 0;

    const picked = [first];
    let currentLines = hasLineMeta
      ? Math.max(1, ((first.page - 1) * 15 + first.line_end) - startAbsLine + 1)
      : Math.max(0.6, String(first.aya_text || '').length / 46);

    let cursor = startIdx + 1;
    while (cursor < allVerses.length && picked.length < maxVerses) {
      if (currentLines >= desired) break;
      const v = allVerses[cursor];
      const vHasMeta = hasLineMeta && Number.isFinite(v.line_start) && Number.isFinite(v.line_end) && Number.isFinite(v.page);
      let nextLines;
      if (vHasMeta) {
        const endAbs = (v.page - 1) * 15 + v.line_end;
        nextLines = Math.max(currentLines, endAbs - startAbsLine + 1);
      } else {
        nextLines = currentLines + Math.max(0.55, String(v.aya_text || '').length / 46);
      }
      // If we already hit >= 7 lines (half page) and adding the next very long ayah would overshoot heavily, stop cleanly
      if (currentLines >= Math.max(6, desired - 1) && nextLines > desired + 2.5) {
        break;
      }
      picked.push(v);
      currentLines = nextLines;
      cursor++;
    }

    const endGlobalIdx = startIdx + picked.length - 1;
    return {
      verses: picked,
      endGlobalIdx: endGlobalIdx,
      lineCount: Math.max(1, Math.round(currentLines)),
      hasMore: endGlobalIdx < allVerses.length - 1
    };
  }

  function extendPassageLines(allVerses, passage, extraLines) {
    if (!Array.isArray(allVerses) || !passage) return passage;
    const curTarget = (Number(passage.targetLines) || Number(passage.lineCount) || 8) + (Number(extraLines) || 4);
    const sliced = slicePassageByLines(allVerses, passage.startGlobalIdx, curTarget);
    passage.verses = sliced.verses;
    passage.endGlobalIdx = sliced.endGlobalIdx;
    passage.lineCount = sliced.lineCount;
    passage.targetLines = curTarget;
    passage.hasMore = sliced.hasMore;
    return passage;
  }

  /**
   * Picks N evenly-spread random starting Ayat + ~7-8 Mushaf lines (~half a page) inside the selected scope.
   */
  function pickExamPassages(allVerses, scopeOpts, count, targetLines) {
    const pool = filterVersesByScope(allVerses, scopeOpts);
    if (!pool.length) return [];

    const totalPassages = Math.max(1, Math.min(10, Number(count) || 5));
    const linesPerQuestion = Math.max(4, Math.min(15, Number(targetLines) || 8));
    const segSize = Math.max(1, Math.floor(pool.length / totalPassages));
    const passages = [];

    for (let i = 0; i < totalPassages; i++) {
      const segStart = Math.min(pool.length - 1, i * segSize);
      const segEnd   = (i === totalPassages - 1) ? pool.length : Math.min(pool.length, (i + 1) * segSize);
      const span = Math.max(1, segEnd - segStart);
      const pickPos = segStart + Math.floor(Math.random() * span);
      const startVerse = pool[pickPos];
      const globalIdx  = Number.isFinite(startVerse.idx) ? startVerse.idx : allVerses.indexOf(startVerse);
      const sliced = slicePassageByLines(allVerses, globalIdx, linesPerQuestion);

      passages.push({
        number: i + 1,
        startGlobalIdx: globalIdx,
        endGlobalIdx: sliced.endGlobalIdx,
        targetLines: linesPerQuestion,
        lineCount: sliced.lineCount,
        hasMore: sliced.hasMore,
        startSurahAr: startVerse.sura_name_ar,
        startSurahEn: startVerse.sura_name_en,
        startSurahNo: startVerse.sura_no,
        startAyahNo:  startVerse.aya_no,
        juz:          startVerse.jozz,
        page:         startVerse.page,
        verses:       sliced.verses
      });
    }
    return passages;
  }

  // ── Interactive Live Exam Assistant Modal ────────────────────────────────
  function openLiveExamModal(config) {
    if (typeof document === 'undefined' || !document.body) return;
    const cfg = config || {};
    const isAr = typeof getLang === 'function' ? getLang() !== 'en' : true;

    const existing = document.getElementById('liveExamModal');
    if (existing) existing.remove();

    const state = {
      scopeMode:       cfg.scopeMode || 'single',
      juzList:         Array.isArray(cfg.juzList) ? cfg.juzList.slice() : [30],
      customSurahFrom: cfg.customSurahFrom || '',
      customAyahFrom:  cfg.customAyahFrom || '',
      customSurahTo:   cfg.customSurahTo || '',
      customAyahTo:    cfg.customAyahTo || '',
      customTitle:     cfg.customTitle || '',
      passageCount:    Number(cfg.passageCount) || 5,
      mistakes:        Object.assign(createEmptyMistakes(), cfg.mistakes || {}),
      passages:        [],
      activeIndex:     0,
      loading:         true,
      loadError:       ''
    };

    const scopeLabel = formatScopeLabel(state, isAr);
    const modal = document.createElement('div');
    modal.id = 'liveExamModal';
    modal.className = 'tt-modal show';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'liveExamTitle');

    modal.innerHTML =
      '<div class="tt-modal-box live-exam-box">' +
        '<div class="tt-modal-header" style="margin-bottom:8px;">' +
          '<div>' +
            '<div class="tt-modal-title" id="liveExamTitle">' + escapeHtml(isAr ? 'مساعد الاختبار المباشر' : 'Live Quran Exam Assistant') + '</div>' +
            '<div style="font-size:0.78rem; color:var(--text-muted); margin-top:2px;">' +
              escapeHtml((cfg.studentName ? cfg.studentName + ' — ' : '') + scopeLabel) +
            '</div>' +
          '</div>' +
          '<button type="button" class="tt-icon-btn" id="liveExamCloseBtn" aria-label="' + (isAr ? 'إغلاق' : 'Close') + '">' + (typeof ttIcon === 'function' ? ttIcon('x', { size: 16 }) : '&times;') + '</button>' +
        '</div>' +

        // Top controls: Passage count + Regenerate
        '<div class="live-exam-controls">' +
          '<label style="display:flex; align-items:center; gap:6px; font-size:0.8rem; font-weight:700;">' +
            '<span>' + escapeHtml(isAr ? 'عدد المواضع:' : 'Passages:') + '</span>' +
            '<select id="liveExamCountSel" class="form-input form-select" style="width:auto; padding:4px 10px; font-size:0.82rem;">' +
              [3, 4, 5, 6, 7].map(n => '<option value="' + n + '"' + (n === state.passageCount ? ' selected' : '') + '>' + n + '</option>').join('') +
            '</select>' +
          '</label>' +
          '<button type="button" class="btn btn-secondary tt-icon-inline" id="liveExamRegenAllBtn" style="padding:5px 10px; font-size:0.78rem;">' +
            (typeof ttIcon === 'function' ? ttIcon('shuffle', { size: 14 }) : '') + '<span>' + escapeHtml(isAr ? 'توليد مواضع جديدة' : 'New Passages') + '</span>' +
          '</button>' +
        '</div>' +

        // Passage tabs
        '<div id="liveExamPassageTabs" class="live-exam-tabs"></div>' +

        // Quran passage viewer
        '<div id="liveExamViewer" class="live-exam-viewer"></div>' +

        // Live Score Header
        '<div id="liveExamScoreBar" class="live-exam-scorebar"></div>' +

        // One-tap Mistake Deduction Controls (70 / 20 / 10)
        '<div id="liveExamRubricWrap" class="live-exam-rubric"></div>' +

        // Footer Actions
        '<div class="tt-actions" style="margin-top:12px;">' +
          '<button type="button" class="btn btn-secondary" id="liveExamCancelBtn">' + escapeHtml(isAr ? 'إغلاق' : 'Cancel') + '</button>' +
          '<button type="button" class="btn btn-success" id="liveExamApplyBtn">' + escapeHtml(isAr ? 'اعتماد الدرجة وحفظ الاختبار' : 'Apply & Save Exam') + '</button>' +
        '</div>' +
      '</div>';

    document.body.appendChild(modal);

    function renderScoreAndRubric() {
      const calc = calculateRubricScore(state.mistakes);
      const gradeTxt = formatGradeBadgeText(calc.grade, isAr);

      const bar = modal.querySelector('#liveExamScoreBar');
      if (bar) {
        bar.innerHTML =
          '<div style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap;">' +
            '<div style="display:flex; align-items:baseline; gap:8px;">' +
              '<span style="font-size:1.5rem; font-weight:900; color:var(--primary);">' + calc.percentage + '%</span>' +
              '<span class="exam-grade-pill" style="background:' + calc.grade.bg + '; color:' + calc.grade.color + ';">' + escapeHtml(gradeTxt) + '</span>' +
            '</div>' +
            '<div style="display:flex; gap:6px; font-size:0.74rem; font-weight:800; flex-wrap:wrap;">' +
              '<span class="exam-mini-chip">' + escapeHtml(isAr ? 'الحفظ' : 'Hifdh') + ': ' + calc.hifdhScore + '/70</span>' +
              '<span class="exam-mini-chip">' + escapeHtml(isAr ? 'التجويد' : 'Tajweed') + ': ' + calc.tajweedScore + '/20</span>' +
              '<span class="exam-mini-chip">' + escapeHtml(isAr ? 'الطلاقة' : 'Fluency') + ': ' + calc.fluencyScore + '/10</span>' +
            '</div>' +
          '</div>';
      }

      const m = state.mistakes;
      const wrap = modal.querySelector('#liveExamRubricWrap');
      if (wrap) {
        wrap.innerHTML =
          // Hifdh 70
          '<div class="live-rubric-group">' +
            '<div class="live-rubric-hdr">' +
              '<span>' + escapeHtml(isAr ? 'الحفظ (70 درجة)' : 'Hifdh (70 pts)') + '</span>' +
              '<span class="live-rubric-stepper">' +
                '<button type="button" class="live-step-btn" data-adj="hifdhAdj" data-delta="-1" aria-label="Decrease Hifdh">−</button>' +
                '<b>' + calc.hifdhScore + '</b>' +
                '<button type="button" class="live-step-btn" data-adj="hifdhAdj" data-delta="1" aria-label="Increase Hifdh">+</button>' +
              '</span>' +
            '</div>' +
            '<div class="live-deduct-row">' +
              '<button type="button" class="live-deduct-btn" data-mistake="forgotAyah">' +
                escapeHtml(isAr ? 'نسيان آية' : 'Forgot Ayah') + ' <b>−5</b>' +
                (m.forgotAyah ? ' <span class="live-deduct-cnt">' + m.forgotAyah + '</span>' : '') +
              '</button>' +
              '<button type="button" class="live-deduct-btn" data-mistake="promptNeeded">' +
                escapeHtml(isAr ? 'فتح / تلقين' : 'Prompt') + ' <b>−2</b>' +
                (m.promptNeeded ? ' <span class="live-deduct-cnt">' + m.promptNeeded + '</span>' : '') +
              '</button>' +
              '<button type="button" class="live-deduct-btn" data-mistake="wordMistake">' +
                escapeHtml(isAr ? 'خطأ كلمة' : 'Word') + ' <b>−1</b>' +
                (m.wordMistake ? ' <span class="live-deduct-cnt">' + m.wordMistake + '</span>' : '') +
              '</button>' +
            '</div>' +
          '</div>' +

          // Tajweed 20
          '<div class="live-rubric-group">' +
            '<div class="live-rubric-hdr">' +
              '<span>' + escapeHtml(isAr ? 'التجويد (20 درجة)' : 'Tajweed (20 pts)') + '</span>' +
              '<span class="live-rubric-stepper">' +
                '<button type="button" class="live-step-btn" data-adj="tajweedAdj" data-delta="-1" aria-label="Decrease Tajweed">−</button>' +
                '<b>' + calc.tajweedScore + '</b>' +
                '<button type="button" class="live-step-btn" data-adj="tajweedAdj" data-delta="1" aria-label="Increase Tajweed">+</button>' +
              '</span>' +
            '</div>' +
            '<div class="live-deduct-row">' +
              '<button type="button" class="live-deduct-btn" data-mistake="tajweedMajor">' +
                escapeHtml(isAr ? 'لحن جلي / تجويد' : 'Tajweed Major') + ' <b>−2</b>' +
                (m.tajweedMajor ? ' <span class="live-deduct-cnt">' + m.tajweedMajor + '</span>' : '') +
              '</button>' +
              '<button type="button" class="live-deduct-btn" data-mistake="tajweedMinor">' +
                escapeHtml(isAr ? 'ملاحظة تجويد' : 'Tajweed Minor') + ' <b>−1</b>' +
                (m.tajweedMinor ? ' <span class="live-deduct-cnt">' + m.tajweedMinor + '</span>' : '') +
              '</button>' +
            '</div>' +
          '</div>' +

          // Fluency 10
          '<div class="live-rubric-group">' +
            '<div class="live-rubric-hdr">' +
              '<span>' + escapeHtml(isAr ? 'الطلاقة وجودة التلاوة (10 درجات)' : 'Fluency & Recitation (10 pts)') + '</span>' +
              '<span class="live-rubric-stepper">' +
                '<button type="button" class="live-step-btn" data-adj="fluencyAdj" data-delta="-0.5" aria-label="Decrease Fluency">−</button>' +
                '<b>' + calc.fluencyScore + '</b>' +
                '<button type="button" class="live-step-btn" data-adj="fluencyAdj" data-delta="0.5" aria-label="Increase Fluency">+</button>' +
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
              '<button type="button" class="live-deduct-btn live-reset-btn" data-reset-mistakes="1">' +
                '↺ ' + escapeHtml(isAr ? 'تصفير' : 'Reset') +
              '</button>' +
            '</div>' +
          '</div>';
      }
    }

    function renderPassages() {
      const tabsEl = modal.querySelector('#liveExamPassageTabs');
      const viewEl = modal.querySelector('#liveExamViewer');

      if (state.loading) {
        if (tabsEl) tabsEl.innerHTML = '';
        if (viewEl) {
          viewEl.innerHTML = '<div style="text-align:center; padding:24px; color:var(--text-muted); font-weight:700;">' +
            escapeHtml(isAr ? 'جاري تحميل آيات المصحف (يعمل دون إنترنت)...' : 'Loading offline Quran text...') +
          '</div>';
        }
        return;
      }

      if (state.loadError || !state.passages.length) {
        if (tabsEl) tabsEl.innerHTML = '';
        if (viewEl) {
          viewEl.innerHTML = '<div style="text-align:center; padding:18px; color:#DC2626; font-size:0.84rem; font-weight:700;">' +
            escapeHtml(state.loadError || (isAr ? 'لا توجد آيات مطابقة للنطاق المحدد' : 'No verses matched the selected scope')) +
          '</div>';
        }
        return;
      }

      if (tabsEl) {
        tabsEl.innerHTML = state.passages.map((p, idx) =>
          '<button type="button" class="live-passage-tab' + (idx === state.activeIndex ? ' active' : '') + '" data-passage-idx="' + idx + '">' +
            escapeHtml((isAr ? 'موضع ' : 'Q') + (idx + 1)) +
          '</button>'
        ).join('');
      }

      const cur = state.passages[state.activeIndex] || state.passages[0];
      const surahTitle = cur.startSurahAr + (isAr ? '' : (cur.startSurahEn ? ' (' + cur.startSurahEn + ')' : ''));
      const versesHtml = cur.verses.map((v, i) =>
        '<span class="' + (i === 0 ? 'live-ayah-start' : 'live-ayah-follow') + '">' +
          escapeHtml(v.aya_text) + ' ' +
        '</span>'
      ).join('');

      if (viewEl) {
        const displayJuzNum = toDisplayJuz(cur.juz);
        const juzNameObj = getJuzName(cur.juz);
        const juzMeta = isAr
          ? ('آية ' + cur.startAyahNo + ' · جزء ' + displayJuzNum + (juzNameObj.ar ? ' (' + juzNameObj.ar + ')' : '') + ' · ص ' + cur.page)
          : ('Ayah ' + cur.startAyahNo + ' · Juz ' + displayJuzNum + (juzNameObj.ar ? ' (' + juzNameObj.ar + ')' : '') + ' · p.' + cur.page);
        viewEl.innerHTML =
          '<div class="live-passage-meta">' +
            '<span><b>' + escapeHtml(surahTitle) + '</b> — ' + escapeHtml(juzMeta) + '</span>' +
            '<button type="button" class="btn btn-secondary" data-regen-one="1" style="padding:3px 8px; font-size:0.72rem;">↻ ' + escapeHtml(isAr ? 'تبديل' : 'Swap') + '</button>' +
          '</div>' +
          '<div class="live-mushaf-text quran-text" dir="rtl" lang="ar">' + versesHtml + '</div>';
      }
    }

    async function generatePassages() {
      state.loading = true;
      state.loadError = '';
      renderPassages();
      try {
        const allVerses = await loadOfflineQuran();
        state.passages = pickExamPassages(allVerses, state, state.passageCount, 5);
        state.activeIndex = 0;
        state.loading = false;
        renderPassages();
      } catch (err) {
        state.loading = false;
        state.loadError = (isAr ? 'تعذّر تحميل بيانات المصحف: ' : 'Failed to load Quran data: ') + (err && err.message ? err.message : err);
        renderPassages();
      }
    }

    function closeModal() {
      modal.remove();
    }

    modal.addEventListener('click', async function (e) {
      if (e.target === modal) { closeModal(); return; }
      const tabBtn = e.target.closest('[data-passage-idx]');
      if (tabBtn) {
        state.activeIndex = Number(tabBtn.dataset.passageIdx) || 0;
        renderPassages();
        return;
      }
      const mistakeBtn = e.target.closest('[data-mistake]');
      if (mistakeBtn) {
        const key = mistakeBtn.dataset.mistake;
        state.mistakes[key] = (Number(state.mistakes[key]) || 0) + 1;
        renderScoreAndRubric();
        return;
      }
      const adjBtn = e.target.closest('[data-adj]');
      if (adjBtn) {
        const key = adjBtn.dataset.adj;
        const delta = Number(adjBtn.dataset.delta) || 0;
        state.mistakes[key] = roundHalf((Number(state.mistakes[key]) || 0) + delta);
        renderScoreAndRubric();
        return;
      }
      if (e.target.closest('[data-reset-mistakes]')) {
        state.mistakes = createEmptyMistakes();
        renderScoreAndRubric();
        return;
      }
      if (e.target.closest('[data-regen-one]')) {
        try {
          const allVerses = await loadOfflineQuran();
          const one = pickExamPassages(allVerses, state, 1, 5);
          if (one.length) {
            one[0].number = state.activeIndex + 1;
            state.passages[state.activeIndex] = one[0];
            renderPassages();
          }
        } catch (_) {}
      }
    });

    modal.querySelector('#liveExamCloseBtn').onclick = closeModal;
    modal.querySelector('#liveExamCancelBtn').onclick = closeModal;
    modal.querySelector('#liveExamRegenAllBtn').onclick = generatePassages;
    modal.querySelector('#liveExamCountSel').onchange = function () {
      state.passageCount = Number(this.value) || 5;
      generatePassages();
    };
    modal.querySelector('#liveExamApplyBtn').onclick = function () {
      const calc = calculateRubricScore(state.mistakes);
      const passageSummaries = state.passages.map(p => ({
        surahAr: p.startSurahAr,
        surahEn: p.startSurahEn,
        ayah: p.startAyahNo,
        juz: p.juz,
        page: p.page
      }));
      closeModal();
      if (typeof cfg.onApply === 'function') {
        cfg.onApply({
          mistakes: Object.assign({}, state.mistakes),
          calc: calc,
          passages: passageSummaries,
          autoSave: true
        });
      }
    };

    renderScoreAndRubric();
    generatePassages();
  }

  globalScope.TahfidhExam = {
    MAX_HIFDH: MAX_HIFDH,
    MAX_TAJWEED: MAX_TAJWEED,
    MAX_FLUENCY: MAX_FLUENCY,
    DEDUCTIONS: DEDUCTIONS,
    MISTAKE_META: MISTAKE_META,
    JUZ_NAMES: JUZ_NAMES,
    toMushafJuz: toMushafJuz,
    toDisplayJuz: toDisplayJuz,
    getJuzName: getJuzName,
    formatJuzLabel: formatJuzLabel,
    getExamDisplayScope: getExamDisplayScope,
    getDefaultExamModeForTrack: getDefaultExamModeForTrack,
    isLiveExamEnabledForMode: isLiveExamEnabledForMode,
    promptJuzOrderIfUnset: promptJuzOrderIfUnset,
    getExamGrade: getExamGrade,
    formatGradeBadgeText: formatGradeBadgeText,
    createEmptyMistakes: createEmptyMistakes,
    calculateRubricScore: calculateRubricScore,
    applyDeductionAction: applyDeductionAction,
    undoLastDeduction: undoLastDeduction,
    formatScopeLabel: formatScopeLabel,
    loadOfflineQuran: loadOfflineQuran,
    filterVersesByScope: filterVersesByScope,
    slicePassageByLines: slicePassageByLines,
    extendPassageLines: extendPassageLines,
    pickExamPassages: pickExamPassages,
    openLiveExamModal: openLiveExamModal
  };
})(typeof window !== 'undefined' ? window : globalThis);
