const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');

function loadExamContext() {
  const store = new Map();
  const localStorage = {
    getItem(k) { return store.has(k) ? store.get(k) : null; },
    setItem(k, v) { store.set(k, String(v)); },
    removeItem(k) { store.delete(k); }
  };

  const ctx = {
    URL, Intl, Date, Math, JSON, Object, Array, Number, String, Boolean, Set, Map, Promise,
    Error, TypeError, RegExp, Uint8Array, TextEncoder, Buffer, parseInt, encodeURIComponent,
    console, localStorage,
    setTimeout: () => 1, clearTimeout: () => {}, setInterval: () => 1, clearInterval: () => {},
    getLang: () => 'en'
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;

  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'js/db.js'), 'utf8'), ctx);
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'js/exam.js'), 'utf8'), ctx);
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'js/vendor/offline-pdf.js'), 'utf8'), ctx);
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'js/report-export.js'), 'utf8'), ctx);

  return { ctx, localStorage };
}

test('migrateDb v1 -> v2 initializes exams[] and lessons[] while preserving existing data & idb photo refs', () => {
  const { ctx } = loadExamContext();
  const v1Db = {
    schemaVersion: 1,
    halaqah: [{ id: 'c1', name: 'Halaqah 1', teacherPhoto: 'idb:class:c1', holidays: [{ id: 'h1', startDate: '2026-12-20', endDate: '2026-12-25', label: 'Break' }] }],
    students: [{
      id: 's1',
      classId: 'c1',
      name: 'Zayd',
      studentPhoto: 'idb:student:s1',
      attendance: { '2026-12-09': 'present' },
      feeStartMonth: '2026-09',
      feePayments: [{ id: 'f1', amount: 150, months: ['2026-09'] }],
      absences: 1,
      late: 0
    }],
    records: [{ studentId: 's1', classId: 'c1', date: '2026-12-09', attendance: 'present' }]
  };

  const v2 = JSON.parse(JSON.stringify(ctx.migrateDb(v1Db)));
  assert.equal(v2.schemaVersion, 2);
  assert.equal(v2.halaqah[0].teacherPhoto, 'idb:class:c1');
  assert.equal(v2.halaqah[0].holidays.length, 1);
  assert.equal(v2.students[0].studentPhoto, 'idb:student:s1');
  assert.deepEqual(v2.students[0].attendance, { '2026-12-09': 'present' });
  assert.equal(v2.students[0].feePayments.length, 1);
  assert.deepEqual(v2.students[0].exams, []);
  assert.deepEqual(v2.students[0].lessons, []);
  assert.equal(v2.records.length, 1);
});

test('TahfidhExam.getExamGrade matches exact grading boundaries (95, 90, 85, 80, 75, 70, 60, 59)', () => {
  const { ctx } = loadExamContext();
  const { getExamGrade } = ctx.TahfidhExam;

  const cases = [
    [100, 'exceptional',    'A+', 'Exceptional',    'ممتاز مرتفع'],
    [95,  'exceptional',    'A+', 'Exceptional',    'ممتاز مرتفع'],
    [94,  'very_excellent', 'A',  'Very Excellent', 'ممتاز'],
    [90,  'very_excellent', 'A',  'Very Excellent', 'ممتاز'],
    [89,  'superior_good',  'B+', 'Superior Good',  'جيد جداً مرتفع'],
    [85,  'superior_good',  'B+', 'Superior Good',  'جيد جداً مرتفع'],
    [84,  'very_good',      'B',  'Very Good',      'جيد جداً'],
    [80,  'very_good',      'B',  'Very Good',      'جيد جداً'],
    [79,  'above_average',  'C',  'Above Average',  'جيد مرتفع'],
    [75,  'above_average',  'C',  'Above Average',  'جيد مرتفع'],
    [74,  'good',           'C',  'Good',           'جيد'],
    [70,  'good',           'C',  'Good',           'جيد'],
    [69,  'pass',           'D',  'Pass',           'مقبول'],
    [60,  'pass',           'D',  'Pass',           'مقبول'],
    [59,  'fail',           'F',  'Fail',           'راسب'],
    [0,   'fail',           'F',  'Fail',           'راسب']
  ];

  for (const [score, key, letter, en, ar] of cases) {
    const g = getExamGrade(score);
    assert.equal(g.key, key, `Score ${score} key mismatch`);
    assert.equal(g.letter, letter, `Score ${score} letter mismatch`);
    assert.equal(g.en, en, `Score ${score} English label mismatch`);
    assert.equal(g.ar, ar, `Score ${score} Arabic label mismatch`);
  }
});

test('TahfidhExam.calculateRubricScore computes 70/20/10 weighted deductions and independent clamping', () => {
  const { ctx } = loadExamContext();
  const { calculateRubricScore } = ctx.TahfidhExam;

  // Perfect exam
  const perfect = calculateRubricScore({});
  assert.equal(perfect.hifdhScore, 70);
  assert.equal(perfect.tajweedScore, 20);
  assert.equal(perfect.fluencyScore, 10);
  assert.equal(perfect.percentage, 100);
  assert.equal(perfect.grade.key, 'exceptional');

  // Mixed deductions across all 3 categories:
  // Hifdh: 70 - (1*5 + 1*2 + 1*1) = 62
  // Tajweed: 20 - (1*2 + 1*1) = 17
  // Fluency: 10 - (1*1 + 1*0.5) = 8.5
  // Total = 87.5 -> Superior Good (B+)
  const mixed = calculateRubricScore({
    forgotAyah: 1,
    promptNeeded: 1,
    wordMistake: 1,
    tajweedMajor: 1,
    tajweedMinor: 1,
    fluencyMajor: 1,
    fluencyMinor: 1
  });
  assert.equal(mixed.hifdhScore, 62);
  assert.equal(mixed.tajweedScore, 17);
  assert.equal(mixed.fluencyScore, 8.5);
  assert.equal(mixed.percentage, 87.5);
  assert.equal(mixed.grade.key, 'superior_good');

  // Category floor clamping: 20 forgot ayahs (-100) clamps Hifdh to 0 without affecting Tajweed (20) or Fluency (10)
  const clamped = calculateRubricScore({ forgotAyah: 20 });
  assert.equal(clamped.hifdhScore, 0);
  assert.equal(clamped.tajweedScore, 20);
  assert.equal(clamped.fluencyScore, 10);
  assert.equal(clamped.percentage, 30);
  assert.equal(clamped.grade.key, 'fail');
});

test('OfflinePdfWriter generates valid A4 PDF 1.4 binary and ReportExport formats 3 scopes cleanly', () => {
  const { ctx } = loadExamContext();

  // Test offline PDF binary writer
  const fakeJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0xff, 0xd9]);
  const pdfBytes = ctx.OfflinePdfWriter.buildA4PdfBytes([
    { jpegBytes: fakeJpeg, widthPx: 1240, heightPx: 1754 },
    { jpegBytes: fakeJpeg, widthPx: 1240, heightPx: 1754 }
  ]);
  const pdfAscii = Buffer.from(pdfBytes).toString('latin1');
  assert.ok(pdfAscii.startsWith('%PDF-1.4\n'));
  assert.ok(pdfAscii.includes('/MediaBox [0 0 595.28 841.89]'));
  assert.ok(pdfAscii.includes('/Count 2'));
  assert.ok(pdfAscii.includes('/Filter /DCTDecode'));
  assert.ok(pdfAscii.includes('xref\n'));
  assert.ok(pdfAscii.trimEnd().endsWith('%%EOF'));

  // Test 3-scope report builder & message formatter
  ctx.saveClass({ id: 'c1', name: 'Al-Noor', teacher: 'Ustadh Omar' });
  ctx.saveStudent({ id: 's1', classId: 'c1', name: 'Yusuf', course: 'hifdh' });
  ctx.upsertStudentExam('s1', {
    date: '2026-12-08',
    scopeMode: 'single',
    juzList: [30],
    scopeLabel: 'Juz 30',
    mode: 'rubric',
    hifdhScore: 68,
    tajweedScore: 19,
    fluencyScore: 9.5,
    percentage: 96.5,
    gradeKey: 'exceptional',
    gradeLetter: 'A+',
    gradeEn: 'Exceptional',
    gradeAr: 'ممتاز مرتفع',
    note: 'Ma sha Allah'
  });
  ctx.upsertDailyRecord({
    studentId: 's1',
    classId: 'c1',
    date: '2026-12-09',
    attendance: 'present',
    sessionType: 'dars',
    dars: { topic: 'Adab of Seeking Knowledge', note: 'Active participation' },
    teacherComments: 'Active participation'
  });

  const examsOnly = ctx.TahfidhReportExport.buildReportData('s1', 'c1', { scope: 'exams' });
  assert.equal(examsOnly.exams.length, 1);
  assert.equal(examsOnly.records.length, 0);

  const customRange = ctx.TahfidhReportExport.buildReportData('s1', 'c1', { scope: 'custom', fromDate: '2026-12-09', toDate: '2026-12-09' });
  assert.equal(customRange.exams.length, 0);
  assert.equal(customRange.records.length, 1);

  const fullRpt = ctx.TahfidhReportExport.buildReportData('s1', 'c1', { scope: 'full' });
  assert.equal(fullRpt.exams.length, 1);
  assert.equal(fullRpt.records.length, 1);

  const msgEn = ctx.TahfidhReportExport.formatReportMessage(fullRpt, false);
  assert.match(msgEn, /Juz 30/);
  assert.match(msgEn, /96\.5%/);
  assert.match(msgEn, /Adab of Seeking Knowledge/);
});

test('Per-class and conditional per-student Juz numbering order replaces global Settings and resolves accurately across tracks & reports', () => {
  const { ctx } = loadExamContext();
  const { toMushafJuz, toDisplayJuz, formatJuzLabel, getExamDisplayScope, filterVersesByScope } = ctx.TahfidhExam;

  // 1. Global Juz order is removed from Settings UI and JS
  const settingsHtml = fs.readFileSync(path.join(ROOT, 'settings.html'), 'utf8');
  const settingsJs   = fs.readFileSync(path.join(ROOT, 'js/settings.js'), 'utf8');
  assert.ok(!settingsHtml.includes('id="juzOrderCard"'), 'settings.html must not contain global #juzOrderCard');
  assert.ok(!settingsJs.includes('syncJuzOrderUI'), 'settings.js must not contain global syncJuzOrderUI');

  // 2. Class track scope: hide Juz order for Qaida-only classes, show for general/mixed/Tahfidh/Muraja'ah classes
  assert.equal(ctx.shouldShowClassJuzOrder({ trackScope: 'mixed' }), true);
  assert.equal(ctx.shouldShowClassJuzOrder({}), true);
  assert.equal(ctx.shouldShowClassJuzOrder({ trackScope: 'qaida' }), false);

  // 3. Single-mode class (standard or reverse) hides student Juz order input & resolves class order
  const stdClass = { id: 'c_std', name: 'Standard Halaqah', juzOrder: 'standard' };
  const revClass = { id: 'c_rev', name: 'Reverse Halaqah',  juzOrder: 'reverse' };
  assert.equal(ctx.shouldShowStudentJuzOrder('hifdh', stdClass), false);
  assert.equal(ctx.shouldShowStudentJuzOrder('murajaah', revClass), false);
  assert.equal(ctx.getEffectiveJuzOrder({ id: 's_a', classId: 'c_std', course: 'hifdh' }, stdClass), 'standard');
  assert.equal(ctx.getEffectiveJuzOrder({ id: 's_b', classId: 'c_rev', course: 'hifdh' }, revClass), 'reverse');
  // Legacy class without juzOrder defaults to 'standard'
  assert.equal(ctx.getEffectiveJuzOrder({ id: 's_leg', course: 'hifdh' }, { id: 'c_leg' }), 'standard');

  // 4. 'both'-mode class shows student Juz order ONLY for Tahfidh & Muraja'ah, hides for Qaida / Tilawah / Talqin
  const bothClass = { id: 'c_both', name: 'Mixed Order Halaqah', juzOrder: 'both' };
  for (const juzTrack of ['tahfidh', 'hifdh', 'murajaa', 'murajaah']) {
    assert.equal(ctx.shouldShowStudentJuzOrder(juzTrack, bothClass), true, `Track ${juzTrack} in 'both' class must show Student Juz Order`);
  }
  for (const nonJuzTrack of ['qaida', 'tilawah', 'talqin']) {
    assert.equal(ctx.shouldShowStudentJuzOrder(nonJuzTrack, bothClass), false, `Track ${nonJuzTrack} in 'both' class must hide Student Juz Order`);
  }

  // Standard vs Reverse conversion math
  assert.equal(toMushafJuz(1, 'standard'), 1);
  assert.equal(toMushafJuz(30, 'standard'), 30);
  assert.equal(toDisplayJuz(1, 'standard'), 1);
  assert.equal(toDisplayJuz(30, 'standard'), 30);
  assert.equal(formatJuzLabel(1,  { isAr: false, order: 'standard' }), 'Juz 1 — الم');
  assert.equal(formatJuzLabel(30, { isAr: false, order: 'standard' }), 'Juz 30 — عمّ');
  assert.equal(toMushafJuz(1, 'reverse'), 30);
  assert.equal(toMushafJuz(30, 'reverse'), 1);
  assert.equal(toDisplayJuz(30, 'reverse'), 1);
  assert.equal(toDisplayJuz(1, 'reverse'), 30);
  assert.equal(formatJuzLabel(30, { isAr: false, order: 'reverse' }), 'Juz 1 — عمّ');
  assert.equal(formatJuzLabel(30, { isAr: true,  order: 'reverse' }), 'الجزء 1 — عمّ');

  // Verify verse filtering uses canonical jozz === 30 when Display Juz 1 is picked in reverse mode
  const sampleVerses = [
    { id: 1, jozz: 1,  sura_no: 1,  aya_no: 1, sura_name_ar: 'الفاتحة', aya_text: 'بِسْمِ اللَّهِ' },
    { id: 2, jozz: 29, sura_no: 67, aya_no: 1, sura_name_ar: 'الملك',   aya_text: 'تَبَارَكَ الَّذِي' },
    { id: 3, jozz: 30, sura_no: 78, aya_no: 1, sura_name_ar: 'النبأ',   aya_text: 'عَمَّ يَتَسَاءَلُونَ' }
  ];
  const reverseDisplay1Canonical = toMushafJuz(1, 'reverse'); // 30
  const filtered = JSON.parse(JSON.stringify(filterVersesByScope(sampleVerses, { scopeMode: 'single', juzList: [reverseDisplay1Canonical] })));
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].jozz, 30);

  // 5. Two students inside the same 'both' class resolve to their own distinct Juz orders in reports
  ctx.saveClass({ id: 'c_both_live', name: 'Halaqah Mixed', teacher: 'Ustadh Ali', juzOrder: 'both' });
  ctx.saveStudent({ id: 'st_std', classId: 'c_both_live', name: 'Bilal', course: 'hifdh', juzOrder: 'standard' });
  ctx.saveStudent({ id: 'st_rev', classId: 'c_both_live', name: 'Umar',  course: 'murajaah', juzOrder: 'reverse' });

  const examPayload = {
    date: '2026-12-10', scopeMode: 'single', juzList: [30], scopeLabel: 'Juz 30 — عمّ',
    mode: 'rubric', hifdhScore: 70, tajweedScore: 20, fluencyScore: 10, percentage: 100,
    gradeKey: 'exceptional', gradeLetter: 'A+', gradeEn: 'Exceptional', gradeAr: 'ممتاز مرتفع'
  };
  ctx.upsertStudentExam('st_std', examPayload);
  ctx.upsertStudentExam('st_rev', examPayload);

  const stdRpt = ctx.TahfidhReportExport.buildReportData('st_std', 'c_both_live', { scope: 'exams' });
  const revRpt = ctx.TahfidhReportExport.buildReportData('st_rev', 'c_both_live', { scope: 'exams' });
  assert.match(ctx.TahfidhReportExport.formatReportMessage(stdRpt, false), /Juz 30 — عمّ/);
  assert.match(ctx.TahfidhReportExport.formatReportMessage(revRpt, false), /Juz 1 — عمّ/);

  // 6. Verify Class & Student form markup has required selectors
  const addClassHtml   = fs.readFileSync(path.join(ROOT, 'add-class.html'), 'utf8');
  const addStudentHtml = fs.readFileSync(path.join(ROOT, 'add-student.html'), 'utf8');
  const homeJs         = fs.readFileSync(path.join(ROOT, 'js/home.js'), 'utf8');
  assert.ok(addClassHtml.includes('id="classJuzOrder"') && addClassHtml.includes('value="both"'));
  assert.ok(addStudentHtml.includes('id="studentJuzOrderWrap"') && addStudentHtml.includes('id="studentJuzOrder"'));
  assert.ok(homeJs.includes('id="homeEditJuzOrder"'));
});

test('Class session default persists per class/date and bulkSaveClassDars saves lectures across checked students & exports', () => {
  const { ctx } = loadExamContext();

  ctx.saveClass({ id: 'cls_bulk', name: 'Halaqah Bulk', teacher: 'Ustadh Ahmad' });
  ctx.saveStudent({ id: 'st_1', classId: 'cls_bulk', name: 'Hamza', course: 'hifdh' });
  ctx.saveStudent({ id: 'st_2', classId: 'cls_bulk', name: 'Anas', course: 'hifdh' });
  ctx.saveStudent({ id: 'st_3', classId: 'cls_bulk', name: 'Saad', course: 'hifdh' });

  // Class session mode storage defaults to 'default' (by student track) with 'exam' and 'lecture' overrides
  assert.equal(ctx.getClassSessionDefault('cls_bulk', '2026-12-10'), 'default');
  ctx.setClassSessionDefault('cls_bulk', '2026-12-10', 'exam');
  assert.equal(ctx.getClassSessionDefault('cls_bulk', '2026-12-10'), 'exam');
  ctx.setClassSessionDefault('cls_bulk', '2026-12-10', 'lecture');
  assert.equal(ctx.getClassSessionDefault('cls_bulk', '2026-12-10'), 'lecture');
  ctx.setClassSessionDefault('cls_bulk', '2026-12-10', 'dars');
  assert.equal(ctx.getClassSessionDefault('cls_bulk', '2026-12-10'), 'lecture');
  ctx.setClassSessionDefault('cls_bulk', '2026-12-10', 'tahfidh');
  assert.equal(ctx.getClassSessionDefault('cls_bulk', '2026-12-10'), 'default');
  assert.equal(ctx.getClassSessionDefault('cls_bulk', '2026-12-11'), 'default');

  // Pre-record st_2 as explicitly late so we verify explicit attendance is preserved
  ctx.upsertDailyRecord({
    studentId: 'st_2',
    classId: 'cls_bulk',
    date: '2026-12-10',
    attendance: 'late',
    autoAbsent: false
  });

  // Bulk save to st_1 and st_2 only (st_3 unchecked / absent)
  const result = ctx.bulkSaveClassDars({
    classId: 'cls_bulk',
    date: '2026-12-10',
    topic: 'Virtues of Surah Al-Mulk',
    note: 'Interactive Q&A session',
    studentIds: ['st_1', 'st_2']
  });
  assert.equal(result.ok, true);
  assert.equal(result.count, 2);

  // Verify st_1 got marked present + dars record + lesson entry
  const rec1 = ctx.getDailyRecord('st_1', '2026-12-10');
  assert.equal(rec1.attendance, 'present');
  assert.equal(rec1.sessionType, 'dars');
  assert.equal(rec1.dars.topic, 'Virtues of Surah Al-Mulk');
  assert.equal(ctx.getStudentLessons('st_1').length, 1);

  // Verify st_2 kept explicit 'late' attendance + received dars record
  const rec2 = ctx.getDailyRecord('st_2', '2026-12-10');
  assert.equal(rec2.attendance, 'late');
  assert.equal(rec2.sessionType, 'dars');
  assert.equal(rec2.dars.topic, 'Virtues of Surah Al-Mulk');

  // Verify unchecked st_3 was not modified
  assert.equal(ctx.getDailyRecord('st_3', '2026-12-10'), null);
  assert.equal(ctx.getStudentLessons('st_3').length, 0);

  // Verify exported Custom Date & Full Record reports include the bulk-saved lecture
  const customRpt = ctx.TahfidhReportExport.buildReportData('st_1', 'cls_bulk', {
    scope: 'custom',
    fromDate: '2026-12-10',
    toDate: '2026-12-10'
  });
  const customMsg = ctx.TahfidhReportExport.formatReportMessage(customRpt, false);
  assert.match(customMsg, /Virtues of Surah Al-Mulk/);
  assert.match(customMsg, /Interactive Q&A session/);
});

test('Half-page (~7-8 Mushaf lines) passage slicer and extendPassageLines work accurately on hafs_smart_v8.json', () => {
  const { ctx } = loadExamContext();
  const raw = JSON.parse(fs.readFileSync(path.join(ROOT, 'kfgqpc_hafs_smart_data/hafs_smart_v8.json'), 'utf8'));
  const allVerses = raw.map((v, idx) => ({
    idx,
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

  // Pick 5 passages from Juz 30 (short ayahs) and Juz 1 (longer ayahs)
  const juz30Passages = ctx.TahfidhExam.pickExamPassages(allVerses, { scopeMode: 'single', juzList: [30] }, 5, 8);
  assert.equal(juz30Passages.length, 5);
  for (const p of juz30Passages) {
    assert.ok(p.verses.length >= 2, `Expected multiple verses for half-page in Juz 30, got ${p.verses.length}`);
    assert.ok(p.lineCount >= 6 && p.lineCount <= 11, `Expected ~7-8 lines (half page), got ${p.lineCount}`);
  }

  // Test extendPassageLines ("Show More Lines") appends additional verses/lines
  const p0 = juz30Passages[0];
  const prevCount = p0.verses.length;
  const prevLines = p0.lineCount;
  ctx.TahfidhExam.extendPassageLines(allVerses, p0, 4);
  assert.ok(p0.verses.length > prevCount, 'Expected Show More Lines to add verses');
  assert.ok(p0.lineCount > prevLines, 'Expected Show More Lines to increase line count');
});

test('deductionHistory Undo stack restores exact score and grade on sequential undos & single-exam export filters by examId', () => {
  const { ctx } = loadExamContext();
  const {
    createEmptyMistakes,
    calculateRubricScore,
    applyDeductionAction,
    undoLastDeduction
  } = ctx.TahfidhExam;

  const mistakes = createEmptyMistakes();
  const history = [];

  // Tap Forgot Ayah (-5), Tajweed Major (-2), Fluency Minor (-0.5), Hifdh stepper (-1)
  applyDeductionAction(mistakes, history, { key: 'forgotAyah', questionIndex: 0 });
  applyDeductionAction(mistakes, history, { key: 'tajweedMajor', questionIndex: 1 });
  applyDeductionAction(mistakes, history, { key: 'fluencyMinor', questionIndex: 1 });
  applyDeductionAction(mistakes, history, { isAdj: true, key: 'hifdhAdj', category: 'hifdh', delta: -1, questionIndex: 2 });

  assert.equal(history.length, 4);
  let calc = calculateRubricScore(mistakes);
  // Hifdh: 70 - 5 - 1 = 64, Tajweed: 20 - 2 = 18, Fluency: 10 - 0.5 = 9.5 -> 91.5% (Very Excellent / A)
  assert.equal(calc.hifdhScore, 64);
  assert.equal(calc.tajweedScore, 18);
  assert.equal(calc.fluencyScore, 9.5);
  assert.equal(calc.percentage, 91.5);
  assert.equal(calc.grade.key, 'very_excellent');

  // Undo stepper (-1) -> 92.5%
  const u1 = undoLastDeduction(mistakes, history);
  assert.equal(u1.key, 'hifdhAdj');
  assert.equal(calculateRubricScore(mistakes).percentage, 92.5);

  // Undo Fluency Minor (-0.5) -> 93%
  const u2 = undoLastDeduction(mistakes, history);
  assert.equal(u2.key, 'fluencyMinor');
  assert.equal(calculateRubricScore(mistakes).percentage, 93);

  // Undo Tajweed Major (-2) -> 95% (Exceptional / A+)
  const u3 = undoLastDeduction(mistakes, history);
  assert.equal(u3.key, 'tajweedMajor');
  calc = calculateRubricScore(mistakes);
  assert.equal(calc.percentage, 95);
  assert.equal(calc.grade.key, 'exceptional');

  // Undo Forgot Ayah (-5) -> 100%
  const u4 = undoLastDeduction(mistakes, history);
  assert.equal(u4.key, 'forgotAyah');
  assert.equal(calculateRubricScore(mistakes).percentage, 100);
  assert.equal(history.length, 0);
  assert.equal(undoLastDeduction(mistakes, history), null);

  // Verify single-exam report filtering for Post-Exam Share Popup
  ctx.saveClass({ id: 'c_post', name: 'Halaqah C', teacher: 'Ustadh' });
  ctx.saveStudent({ id: 's_post', classId: 'c_post', name: 'Ibrahim', course: 'hifdh' });
  const ex1 = ctx.upsertStudentExam('s_post', {
    date: '2026-12-01', scopeMode: 'single', juzList: [29], scopeLabel: 'Juz 29',
    mode: 'rubric', hifdhScore: 60, tajweedScore: 18, fluencyScore: 9, percentage: 87, gradeEn: 'Superior Good', gradeAr: 'جيد جداً مرتفع'
  });
  const ex2 = ctx.upsertStudentExam('s_post', {
    date: '2026-12-10', scopeMode: 'single', juzList: [30], scopeLabel: 'Juz 30',
    mode: 'rubric', hifdhScore: 68, tajweedScore: 20, fluencyScore: 10, percentage: 98, gradeEn: 'Exceptional', gradeAr: 'ممتاز مرتفع'
  });

  const singleRpt = ctx.TahfidhReportExport.buildReportData('s_post', 'c_post', { scope: 'exams', examId: ex2.id });
  assert.equal(singleRpt.exams.length, 1);
  assert.equal(singleRpt.exams[0].id, ex2.id);
  assert.notEqual(singleRpt.exams[0].id, ex1.id);
});

test('Default class session opens each student track form; Exam routes Qaida vs Quran tracks; Lecture opens Lecture form', () => {
  const { ctx } = loadExamContext();
  const { getDefaultExamModeForTrack, isLiveExamEnabledForMode, getExamGrade, getExamDisplayScope } = ctx.TahfidhExam;

  // 1. Default class session opens each student in their own regular track form
  assert.equal(ctx.resolveRecordSessionMode({ classSession: 'default', studentTrack: 'hifdh' }), 'tahfidh');
  assert.equal(ctx.resolveRecordSessionMode({ classSession: 'default', studentTrack: 'tahfidh' }), 'tahfidh');
  assert.equal(ctx.resolveRecordSessionMode({ classSession: 'default', studentTrack: 'murajaah' }), 'murajaa');
  assert.equal(ctx.resolveRecordSessionMode({ classSession: 'default', studentTrack: 'murajaa' }), 'murajaa');
  assert.equal(ctx.resolveRecordSessionMode({ classSession: 'default', studentTrack: 'qaida' }), 'qaida');
  assert.equal(ctx.resolveRecordSessionMode({ classSession: 'default', studentTrack: 'tilawah' }), 'tilawah');
  assert.equal(ctx.resolveRecordSessionMode({ classSession: 'default', studentTrack: 'talqin' }), 'talqin');

  // 2. Class-wide 'exam' override opens Exam mode for every student; Qaida routes to Topic Exam, Quran tracks to Quran+Live Exam
  for (const track of ['tahfidh', 'murajaa', 'qaida', 'tilawah', 'talqin']) {
    assert.equal(ctx.resolveRecordSessionMode({ classSession: 'exam', studentTrack: track }), 'exam');
  }
  assert.equal(getDefaultExamModeForTrack('qaida'), 'topic');
  assert.equal(isLiveExamEnabledForMode('topic'), false);
  for (const quranTrack of ['tahfidh', 'hifdh', 'murajaa', 'murajaah', 'tilawah', 'talqin']) {
    assert.equal(getDefaultExamModeForTrack(quranTrack), 'quran', `Track ${quranTrack} must default to Quran Exam`);
  }
  assert.equal(isLiveExamEnabledForMode('quran'), true);

  // 3. Class-wide or URL 'lecture' override opens Lecture form for any student track
  for (const track of ['tahfidh', 'murajaa', 'qaida', 'tilawah', 'talqin']) {
    assert.equal(ctx.resolveRecordSessionMode({ classSession: 'lecture', studentTrack: track }), 'lecture');
    assert.equal(ctx.resolveRecordSessionMode({ classSession: 'default', studentTrack: track, urlMode: 'lecture' }), 'lecture');
  }

  // 4. Class session mode normalization (default, exam, lecture)
  assert.equal(ctx.normalizeClassSessionMode('default'), 'default');
  assert.equal(ctx.normalizeClassSessionMode('tahfidh'), 'default');
  assert.equal(ctx.normalizeClassSessionMode(''), 'default');
  assert.equal(ctx.normalizeClassSessionMode('exam'), 'exam');
  assert.equal(ctx.normalizeClassSessionMode('lecture'), 'lecture');
  assert.equal(ctx.normalizeClassSessionMode('dars'), 'lecture');

  // 5. Verify class.html dropdown has Default / Exam / Lecture and js/records.js has all 5 tracks + Exam + Lecture
  const classHtml = fs.readFileSync(path.join(ROOT, 'class.html'), 'utf8');
  const classSelectMatch = classHtml.match(/<select[^>]*id="classSessionSelect"[^>]*>([\s\S]*?)<\/select>/);
  assert.ok(classSelectMatch, 'class.html must contain #classSessionSelect');
  const classOptionVals = [...classSelectMatch[1].matchAll(/value="([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(classOptionVals, ['default', 'exam', 'lecture']);

  const recordsJs = fs.readFileSync(path.join(ROOT, 'js/records.js'), 'utf8');
  for (const opt of ['tahfidh', 'murajaa', 'qaida', 'tilawah', 'talqin', 'exam', 'lecture']) {
    assert.ok(recordsJs.includes(`<option value="${opt}"`), `records.js must include ${opt} option`);
  }
  assert.ok(recordsJs.includes('function renderLectureSection()'), 'records.js must render dedicated Lecture form');
  assert.ok(recordsJs.includes('data-exam-mode="topic"') && recordsJs.includes('data-exam-mode="quran"'), 'records.js must render quick Topic/Quran switcher pill');
  assert.ok(recordsJs.includes('id="examTopicsInput"') && recordsJs.includes('id="examTopicPct"'), 'records.js must render Topic Exam inputs');

  // Persist a Qaida Topic Exam, verify daily completion count, JSON backup round-trip, and report formatting
  ctx.saveClass({ id: 'cls_q', name: 'Qaida Class', teacher: 'Ustadha Maryam' });
  ctx.saveStudent({ id: 'st_qaida', classId: 'cls_q', name: 'Amina', course: 'qaida' });
  const grade = getExamGrade(92);
  const savedEx = ctx.upsertStudentExam('st_qaida', {
    classId: 'cls_q',
    date: '2026-12-11',
    examMode: 'topic',
    scopeMode: 'topic',
    mode: 'topic',
    juzList: [],
    topics: 'Arabic Letters & Madd Rules (pp. 10-16)',
    scopeLabel: 'Arabic Letters & Madd Rules (pp. 10-16)',
    hifdhScore: null,
    tajweedScore: null,
    fluencyScore: null,
    percentage: 92,
    grade: grade,
    gradeKey: grade.key,
    gradeLetter: grade.letter,
    gradeEn: grade.en,
    gradeAr: grade.ar,
    note: 'Clear pronunciation',
    notes: 'Clear pronunciation'
  });
  assert.ok(savedEx && savedEx.id);

  ctx.upsertDailyRecord({
    studentId: 'st_qaida',
    classId: 'cls_q',
    date: '2026-12-11',
    attendance: 'present',
    sessionType: 'exam',
    examMode: 'topic',
    topics: savedEx.topics,
    percentage: 92,
    grade: grade,
    notes: 'Clear pronunciation',
    teacherComments: 'Clear pronunciation',
    examId: savedEx.id,
    examSummary: {
      examMode: 'topic',
      scopeMode: 'topic',
      juzList: [],
      topics: savedEx.topics,
      scopeLabel: savedEx.topics,
      percentage: 92,
      gradeAr: grade.ar,
      gradeEn: grade.en,
      gradeLetter: grade.letter
    }
  });

  // Counts toward daily completion
  const todayRecords = ctx.dbLoad().records.filter(r => r.classId === 'cls_q' && r.date === '2026-12-11');
  assert.equal(todayRecords.length, 1);
  assert.equal(todayRecords[0].examMode, 'topic');
  assert.equal(todayRecords[0].topics, 'Arabic Letters & Madd Rules (pp. 10-16)');
  assert.equal(todayRecords[0].percentage, 92);

  // Display scope & exported report message format cleanly without null/70 rubric artifacts
  assert.equal(getExamDisplayScope(savedEx, false), 'Arabic Letters & Madd Rules (pp. 10-16)');
  const rpt = ctx.TahfidhReportExport.buildReportData('st_qaida', 'cls_q', { scope: 'exams' });
  const msg = ctx.TahfidhReportExport.formatReportMessage(rpt, false);
  assert.match(msg, /Arabic Letters & Madd Rules/);
  assert.match(msg, /92%/);
  assert.match(msg, /Topic Exam/);
  assert.ok(!msg.includes('null/70'), 'Topic exam export must never print null/70');

  // Survives JSON backup export/import
  const exported = JSON.stringify(ctx.dbLoad());
  ctx.dbClearAll();
  assert.equal(ctx.importDB(exported), true);
  const restoredExams = ctx.getStudentExams('st_qaida');
  assert.equal(restoredExams.length, 1);
  assert.equal(restoredExams[0].examMode, 'topic');
  assert.equal(restoredExams[0].topics, 'Arabic Letters & Madd Rules (pp. 10-16)');
});
