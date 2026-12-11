const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');

function loadAppContext() {
  const store = new Map();
  const localStorage = {
    getItem(k) { return store.has(k) ? store.get(k) : null; },
    setItem(k, v) { store.set(k, String(v)); },
    removeItem(k) { store.delete(k); }
  };

  const ctx = {
    URL, Intl, Date, Math, JSON, Object, Array, Number, String, Boolean, Set, Map, Promise,
    Error, TypeError, RegExp, Uint8Array, TextEncoder, Buffer, parseInt, parseFloat, isNaN,
    encodeURIComponent, console, localStorage,
    setTimeout: () => 1, clearTimeout: () => {}, setInterval: () => 1, clearInterval: () => {},
    getLang: () => 'en'
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;

  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'js/db.js'), 'utf8'), ctx);
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'js/exam.js'), 'utf8'), ctx);
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'js/vendor/offline-pdf.js'), 'utf8'), ctx);
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'js/report-export.js'), 'utf8'), ctx);

  return { ctx, localStorage, store };
}

test('Static HTML, app.js allowlist, sw.js precache, and showToast shadowing audit', () => {
  const htmlFiles = fs.readdirSync(ROOT).filter(f => f.endsWith('.html'));
  const appSrc = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
  const swSrc  = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');

  for (const hf of htmlFiles) {
    assert.ok(appSrc.includes(`'${hf}'`), `${hf} must be registered in app.js ALLOWED_HTML_PAGES`);
    const src = fs.readFileSync(path.join(ROOT, hf), 'utf8');
    for (const m of src.matchAll(/<(?:script[^>]+src|link[^>]+href)=["']([^"']+)["']/gi)) {
      const ref = m[1];
      if (/^https?:\/\//i.test(ref)) continue;
      const clean = ref.split('?')[0].split('#')[0];
      assert.ok(fs.existsSync(path.join(ROOT, clean)), `${hf} references missing local asset ${clean}`);
    }
  }

  for (const m of swSrc.matchAll(/'([^']+\.(?:html|js|css|json|svg|png|woff2|ttf))'/g)) {
    assert.ok(fs.existsSync(path.join(ROOT, m[1])), `sw.js caches missing file ${m[1]}`);
  }

  // Ensure no js/*.js file outside js/ui.js defines a global function showToast()
  const jsFiles = fs.readdirSync(path.join(ROOT, 'js')).filter(f => f.endsWith('.js') && f !== 'ui.js');
  for (const jf of jsFiles) {
    const src = fs.readFileSync(path.join(ROOT, 'js', jf), 'utf8');
    assert.doesNotMatch(src, /(?:^|\n)function\s+showToast\s*\(/, `${jf} must not shadow global showToast() from js/ui.js`);
  }
});

test('Corrupted localStorage recovers safely and deleteClass / deleteStudentExam / deleteStudentLesson cascade cleanly', () => {
  const { ctx, localStorage } = loadAppContext();

  // Corrupted main DB with no backup initializes valid schema v2 empty DB
  localStorage.setItem('tahfidh_tracker_db', '{corrupted json');
  const emptyDb = JSON.parse(JSON.stringify(ctx.dbLoad()));
  assert.equal(emptyDb.schemaVersion, 2);
  assert.deepEqual(emptyDb.halaqah, []);
  assert.deepEqual(emptyDb.students, []);
  assert.deepEqual(emptyDb.records, []);

  // Create class + student + exam + bulk dars + class session default
  ctx.saveClass({ id: 'cls_del', name: 'Test Class', teacher: 'Ustadh' });
  ctx.saveStudent({ id: 'st_del', classId: 'cls_del', name: 'Tariq', course: 'hifdh' });
  const savedStudent = ctx.getStudentById('st_del');
  assert.ok(Array.isArray(savedStudent.exams));
  assert.ok(Array.isArray(savedStudent.lessons));

  ctx.setClassSessionDefault('cls_del', '2026-12-10', 'exam');
  assert.equal(ctx.getClassSessionDefault('cls_del', '2026-12-10'), 'exam');

  const ex = ctx.upsertStudentExam('st_del', {
    date: '2026-12-09', scopeMode: 'single', juzList: [30], scopeLabel: 'Juz 30',
    mode: 'rubric', hifdhScore: 70, tajweedScore: 20, fluencyScore: 10, percentage: 100
  });
  ctx.upsertDailyRecord({
    studentId: 'st_del', classId: 'cls_del', date: '2026-12-09',
    attendance: 'present', sessionType: 'exam', examId: ex.id, examSummary: { scopeLabel: 'Juz 30', percentage: 100 }
  });
  // Deleting exam removes exam-only daily record cleanly
  assert.equal(ctx.deleteStudentExam('st_del', ex.id), true);
  assert.equal(ctx.getDailyRecord('st_del', '2026-12-09'), null);

  // Bulk Dars + deleteStudentLesson removes lesson-only daily record cleanly
  ctx.bulkSaveClassDars({ classId: 'cls_del', date: '2026-12-10', topic: 'Tafsir', note: 'Great', studentIds: ['st_del'] });
  const lessons = ctx.getStudentLessons('st_del');
  assert.equal(lessons.length, 1);
  assert.equal(ctx.deleteStudentLesson('st_del', lessons[0].id), true);
  assert.equal(ctx.getDailyRecord('st_del', '2026-12-10'), null);

  // Add an orphaned record belonging to cls_del and delete the entire class
  ctx.upsertDailyRecord({ studentId: 'ghost_student', classId: 'cls_del', date: '2026-12-08', attendance: 'present' });
  assert.equal(ctx.deleteClass('cls_del'), true);
  const afterDel = JSON.parse(JSON.stringify(ctx.dbLoad()));
  assert.equal(afterDel.halaqah.length, 0);
  assert.equal(afterDel.students.length, 0);
  assert.equal(afterDel.records.length, 0);
  assert.equal(ctx.getClassSessionDefault('cls_del', '2026-12-10'), 'default');
});

test('Exam stepper caps prevent hidden overflow/underflow and end-of-Mushaf slicing never throws', () => {
  const { ctx } = loadAppContext();
  const { createEmptyMistakes, calculateRubricScore, applyDeductionAction, undoLastDeduction, slicePassageByLines } = ctx.TahfidhExam;

  const mistakes = createEmptyMistakes();
  const history = [];

  // Tapping +1 when Hifdh is already at 70/70 must be a no-op (never create hidden bonus)
  assert.equal(applyDeductionAction(mistakes, history, { isAdj: true, key: 'hifdhAdj', delta: 1 }), null);
  assert.equal(history.length, 0);
  assert.equal(mistakes.hifdhAdj, 0);

  // Subsequent Forgot Ayah (-5) must drop cleanly to 65/70 (95%), not 66/70
  applyDeductionAction(mistakes, history, { key: 'forgotAyah', questionIndex: 0 });
  assert.equal(calculateRubricScore(mistakes).hifdhScore, 65);
  assert.equal(calculateRubricScore(mistakes).percentage, 95);

  // Clamping at 0 floor: deduct fluency down to 0, then extra -0.5 stepper must be a no-op
  for (let i = 0; i < 10; i++) {
    applyDeductionAction(mistakes, history, { key: 'fluencyMajor', questionIndex: 0 });
  }
  assert.equal(calculateRubricScore(mistakes).fluencyScore, 0);
  assert.equal(applyDeductionAction(mistakes, history, { isAdj: true, key: 'fluencyAdj', delta: -0.5 }), null);

  // Undoing one fluencyMajor immediately restores +1 fluency
  undoLastDeduction(mistakes, history);
  assert.equal(calculateRubricScore(mistakes).fluencyScore, 1);

  // End-of-Mushaf boundary check (last verse of Surah An-Nas)
  const raw = JSON.parse(fs.readFileSync(path.join(ROOT, 'kfgqpc_hafs_smart_data/hafs_smart_v8.json'), 'utf8'));
  const allVerses = raw.map((v, idx) => ({
    idx, sura_no: Number(v.sura_no), aya_no: Number(v.aya_no), jozz: Number(v.jozz) || 1,
    page: Number(v.page) || 1, line_start: Number(v.line_start), line_end: Number(v.line_end),
    sura_name_ar: v.sura_name_ar || '', sura_name_en: v.sura_name_en || '', aya_text: v.aya_text
  }));
  const tailSlice = slicePassageByLines(allVerses, allVerses.length - 1, 8);
  assert.equal(tailSlice.verses.length, 1);
  assert.equal(tailSlice.hasMore, false);
});

test('Quran reader O(1) index builds all 604 pages and 114 Surahs and Tahfidh/Murajaah notes appear in exported reports', () => {
  const { ctx } = loadAppContext();

  // Verify Tahfidh & Murajaah notes appear in ReportExport without duplication
  ctx.saveClass({ id: 'c_n', name: 'Noor', teacher: 'Ustadh' });
  ctx.saveStudent({ id: 's_n', classId: 'c_n', name: 'Musa', course: 'hifdh' });
  ctx.upsertDailyRecord({
    studentId: 's_n', classId: 'c_n', date: '2026-12-10', attendance: 'present', sessionType: 'tahfidh',
    tahfidhEnabled: true, murajaahEnabled: true, noHifdh: false,
    tahfidh: { surahFrom: 'النبأ', ayahFrom: '1', surahTo: 'النبأ', ayahTo: '15', score: 95, notes: 'Clear Makharij' },
    murajaah: { surahFrom: 'الملك', surahTo: 'الملك', score: 90, notes: 'Review end of Surah' },
    teacherComments: ''
  });
  const rpt = ctx.TahfidhReportExport.buildReportData('s_n', 'c_n', { scope: 'full' });
  const msg = ctx.TahfidhReportExport.formatReportMessage(rpt, false);
  assert.match(msg, /Clear Makharij/);
  assert.match(msg, /Review end of Surah/);

  // Verify js/quran.js O(1) pre-index builder on full 6,236-verse dataset
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'kfgqpc_hafs_smart_data/hafs_smart_v8.json'), 'utf8'));
  const noop = () => {};
  const qCtx = {
    Map, Set, Array, Object, Number, String, Boolean, Math, Date, RegExp, JSON, Promise,
    parseInt, parseFloat, isNaN, console, performance: { now: () => Date.now() },
    localStorage: { getItem: () => null, setItem: noop, removeItem: noop },
    Audio: function () { return { addEventListener: noop, pause: noop, removeAttribute: noop }; },
    document: {
      body: { dataset: {} },
      documentElement: { scrollHeight: 0, scrollTop: 0 },
      getElementById: () => null, querySelector: () => null, querySelectorAll: () => [],
      addEventListener: noop
    },
    addEventListener: noop, requestAnimationFrame: noop, cancelAnimationFrame: noop,
    setTimeout: () => 1, clearTimeout: noop, fetch: () => new Promise(() => {})
  };
  qCtx.window = qCtx;
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'js/quran.js'), 'utf8'), qCtx);
  const idx = qCtx._buildQuranIndexFromVerses(data);
  assert.equal(idx.pagesByNumber.size, 604);
  assert.equal(idx.surahsByNumber.size, 114);
  assert.equal(idx.surahsByNumber.get(2).verses.length, 286);

  // Verify highlightArabicMatch wraps full space-delimited Arabic words (never splits mid-word)
  qCtx.escapeHtml = (s) => String(s);
  const hlSingle = qCtx.highlightArabicMatch('بسم الله الرحمن الرحيم', 'رحم');
  assert.equal(hlSingle, 'بسم الله <mark class="quran-search-hl">الرحمن</mark> الرحيم');
  const hlBoth = qCtx.highlightArabicMatch('بسم الله الرحمن الرحيم', 'رح');
  assert.equal(hlBoth, 'بسم الله <mark class="quran-search-hl">الرحمن</mark> <mark class="quran-search-hl">الرحيم</mark>');

  // Verify full OpenType shaping CSS and zero .normalize() on Quran text scripts
  const quranCss = fs.readFileSync(path.join(ROOT, 'css/quran.css'), 'utf8');
  const styleCss = fs.readFileSync(path.join(ROOT, 'css/style.css'), 'utf8');
  const expectedFeatures = 'font-feature-settings: "rlig" 1, "calt" 1, "liga" 1, "dlig" 1, "mark" 1, "mkmk" 1;';
  assert.ok(quranCss.includes(expectedFeatures), 'css/quran.css must enable full OpenType Arabic shaping');
  assert.ok(styleCss.includes(expectedFeatures), 'css/style.css must enable full OpenType Arabic shaping');
  for (const jf of ['js/quran.js', 'js/exam.js', 'js/live-exam.js']) {
    const src = fs.readFileSync(path.join(ROOT, jf), 'utf8');
    assert.doesNotMatch(src, /\.normalize\s*\(/, `${jf} must never normalize raw KFGQPC aya_text`);
  }
});

test('Swipe-to-delete student cards, detail edit/delete actions, and vector SVG icons', () => {
  const icons = require(path.join(ROOT, 'js/icons.js'));
  const trashSvg = icons.ttIcon('trash', { size: 20 });
  assert.ok(trashSvg.includes('viewBox="0 0 24 24"'), 'ttIcon should emit 24x24 viewBox');
  assert.ok(trashSvg.includes('stroke="currentColor"'), 'ttIcon should inherit currentColor');
  assert.ok(trashSvg.includes('aria-hidden="true"'), 'ttIcon should mark decorative SVG aria-hidden');

  const classJs = fs.readFileSync(path.join(ROOT, 'js/class.js'), 'utf8');
  assert.ok(classJs.includes('swipe-student-row'), 'class.js should wrap student cards in swipeable rows');
  assert.ok(classJs.includes('swipe-delete-bg'), 'class.js should render red delete background layer');
  assert.ok(classJs.includes('swipe-details-bg'), 'class.js should render navy/gold details background layer');
  assert.ok(classJs.includes('student-card--starred'), 'class.js should apply gold border class on starred student cards');
  assert.ok(classJs.includes('reorderClassStudents'), 'class.js should persist drag-reordered students');
  assert.ok(!classJs.includes('data-action="edit-student"'), 'class.js student cards must not show inline edit icon');
  assert.ok(!classJs.includes('data-action="delete-student"'), 'class.js student cards must not show inline delete icon');

  const classHtml = fs.readFileSync(path.join(ROOT, 'class.html'), 'utf8');
  assert.ok(classHtml.includes('id="addStudentBarBtn"'), 'class.html should embed add-student button in search bar');
  assert.ok(!classHtml.includes('position:fixed; bottom:5.6rem'), 'class.html must not render the old floating bottom + button');

  const detailJs = fs.readFileSync(path.join(ROOT, 'js/student-detail.js'), 'utf8');
  assert.ok(detailJs.includes('data-action="edit-student"'), 'student-detail.js must expose Edit Student');
  assert.ok(detailJs.includes('data-action="delete-student"'), 'student-detail.js must expose Delete Student');

  // Verify reorderClassStudents persists custom student order cleanly across reloads
  const { ctx } = loadAppContext();
  ctx.saveClass({ id: 'h-ord-1', name: 'Class 1' });
  ctx.saveClass({ id: 'h-ord-2', name: 'Class 2' });
  ctx.saveStudent({ id: 's-1', classId: 'h-ord-1', name: 'Ali' });
  ctx.saveStudent({ id: 's-2', classId: 'h-ord-1', name: 'Bilal' });
  ctx.saveStudent({ id: 's-3', classId: 'h-ord-1', name: 'Umar' });
  ctx.saveStudent({ id: 's-other', classId: 'h-ord-2', name: 'Zayd' });

  const okReorder = ctx.reorderClassStudents('h-ord-1', ['s-3', 's-1', 's-2']);
  assert.equal(okReorder, true);
  assert.deepEqual(ctx.getStudentsByClass('h-ord-1').map((s) => s.id), ['s-3', 's-1', 's-2']);
  assert.deepEqual(ctx.getStudentsByClass('h-ord-1').map((s) => s.order), [0, 1, 2]);
  assert.deepEqual(ctx.getStudentsByClass('h-ord-2').map((s) => s.id), ['s-other']);

  // Filtered subset reorder swaps only the matching slots without losing hidden students
  ctx.reorderClassStudents('h-ord-1', ['s-2', 's-3']);
  assert.deepEqual(ctx.getStudentsByClass('h-ord-1').map((s) => s.id), ['s-2', 's-1', 's-3']);

  // Verify all HTML pages load js/icons.js and contain zero UI emoji icons
  const emojiRe = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{23F0}-\u{23FF}\u{2B50}\u{2705}\u{274C}\u{26A0}\u{2728}]/u;
  const htmlFiles = fs.readdirSync(ROOT).filter((f) => f.endsWith('.html'));
  for (const hf of htmlFiles) {
    const html = fs.readFileSync(path.join(ROOT, hf), 'utf8');
    assert.ok(html.includes('src="js/icons.js"'), `${hf} must load js/icons.js`);
    assert.equal(emojiRe.test(html), false, `${hf} should not contain emoji UI icons`);
  }
});
