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
