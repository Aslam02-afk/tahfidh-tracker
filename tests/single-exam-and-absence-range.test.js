const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');

function bootSandbox(lang = 'en') {
  const store = new Map([
    ['appLang', lang],
    ['tahfidh_terms_accepted_v1', JSON.stringify({ accepted: true, timestamp: '2026-12-01T00:00:00.000Z' })]
  ]);

  const sandbox = {
    console,
    Date,
    Math,
    JSON,
    Intl,
    Set,
    Map,
    Array,
    Object,
    String,
    Number,
    Boolean,
    RegExp,
    Promise,
    Error,
    encodeURIComponent,
    decodeURIComponent,
    setTimeout: () => 1,
    clearTimeout: () => {},
    setInterval: () => 1,
    clearInterval: () => {},
    localStorage: {
      getItem: k => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => { store.set(k, String(v)); },
      removeItem: k => { store.delete(k); }
    },
    navigator: { onLine: true, clipboard: { writeText: async () => {} } },
    document: {
      readyState: 'complete',
      documentElement: { dir: lang === 'ar' ? 'rtl' : 'ltr', lang, setAttribute: () => {}, classList: { add: () => {}, toggle: () => false, contains: () => false } },
      body: { style: {}, setAttribute: () => {}, classList: { add: () => {}, toggle: () => false }, appendChild: () => {}, querySelectorAll: () => [] },
      getElementById: () => null,
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener: () => {}
    },
    location: { origin: 'https://tahfidh.example.com', pathname: '/student-detail.html', search: '' },
    open: () => {},
    escapeHtml: val => String(val == null ? '' : val)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'),
    safePhotoUrl: () => '',
    ttIcon: name => `<svg data-icon="${name}"></svg>`
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;

  const files = [
    'js/db.js',
    'js/i18n.js',
    'js/exam.js',
    'js/teacher-absence.js',
    'js/reports.js',
    'js/report-export.js'
  ];
  for (const rel of files) {
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), sandbox, { filename: rel });
  }
  return sandbox;
}

test('Single-exam share outputs ONLY targeted examId, rejects missing examId without fallback, and uses distinct single-exam filename', async () => {
  const sb = bootSandbox('en');
  sb.dbSave({
    schemaVersion: 2,
    madrasaProfile: { name: 'Al Hudaa Academy', logo: '' },
    halaqah: [{ id: 'cls-ex', name: 'Fajr Halaqah', teacher: 'Ustadh Ahmad', weekendDays: ['fri'], holidays: [] }],
    students: [{
      id: 'stu-ex',
      classId: 'cls-ex',
      name: 'Yusuf Ali',
      course: 'hifdh',
      exams: [
        {
          id: 'ex_first_111',
          classId: 'cls-ex',
          date: '2026-12-01',
          examMode: 'quran',
          scopeMode: 'single',
          juzList: [30],
          scopeLabel: "Juz 30 (Juz 'Amma)",
          mode: 'rubric',
          hifdhScore: 66,
          tajweedScore: 18,
          fluencyScore: 9,
          percentage: 93,
          gradeAr: 'ممتاز',
          gradeEn: 'Excellent',
          mistakes: { stuck: 1, word: 0, tashkeel: 0, tajweed: 1, fluency: 1 },
          note: 'First exam note alpha'
        },
        {
          id: 'ex_second_222',
          classId: 'cls-ex',
          date: '2026-12-10',
          examMode: 'quran',
          scopeMode: 'single',
          juzList: [29],
          scopeLabel: 'Juz 29 (Tabarak)',
          mode: 'rubric',
          hifdhScore: 62,
          tajweedScore: 16,
          fluencyScore: 8,
          percentage: 86,
          gradeAr: 'جيد جداً',
          gradeEn: 'Very Good',
          mistakes: { stuck: 2, word: 1, tashkeel: 0, tajweed: 2, fluency: 1 },
          note: 'Second exam note beta'
        }
      ]
    }],
    records: []
  });

  // Missing examId must fail safely and NEVER fall back to all exams
  const missingRes = await sb.TahfidhReportExport.exportSingleExam('stu-ex', 'cls-ex', '', 'copy', false);
  assert.equal(missingRes.ok, false);
  assert.equal(missingRes.reason, 'missing_exam_id');
  assert.ok(missingRes.message.length > 0);

  // Unknown examId must fail safely
  const unknownRes = await sb.TahfidhReportExport.exportSingleExam('stu-ex', 'cls-ex', 'nonexistent_999', 'copy', false);
  assert.equal(unknownRes.ok, false);
  assert.equal(unknownRes.reason, 'not_found');

  // Targeted examId = ex_second_222 includes ONLY exam 2 and NEVER mentions exam 1
  const singleRes = await sb.TahfidhReportExport.exportSingleExam('stu-ex', 'cls-ex', 'ex_second_222', 'copy', false);
  assert.equal(singleRes.ok, true);
  assert.ok(singleRes.text.includes('Al Hudaa Academy'));
  assert.ok(singleRes.text.includes('Fajr Halaqah'));
  assert.ok(singleRes.text.includes('Ustadh Ahmad'));
  assert.ok(singleRes.text.includes('Yusuf Ali'));
  assert.ok(singleRes.text.includes('86%'));
  assert.ok(singleRes.text.includes('Pass'));
  assert.ok(singleRes.text.includes('Second exam note beta'));
  assert.ok(singleRes.text.includes('Hifdh: 62/70'));
  assert.equal(singleRes.text.includes('First exam note alpha'), false, 'Single-exam output must NOT include other exams');
  assert.equal(singleRes.text.includes('93%'), false, 'Single-exam output must NOT include other exam scores');
  assert.equal(singleRes.text.includes('Exam Average'), false, 'Single-exam output must NOT include cumulative average');

  // Distinct single-exam filename
  const singleReport = sb.TahfidhReportExport.buildSingleExamReportData('stu-ex', 'cls-ex', 'ex_second_222');
  const pngName = sb.TahfidhReportExport.buildSingleExamFilename(singleReport.student, singleReport.exam, 'png');
  const pdfName = sb.TahfidhReportExport.buildSingleExamFilename(singleReport.student, singleReport.exam, 'pdf');
  assert.match(pngName, /^exam-result-yusuf-ali-2026-12-10-[a-z0-9]+\.png$/);
  assert.match(pdfName, /^exam-result-yusuf-ali-2026-12-10-[a-z0-9]+\.pdf$/);

  // Full student exams file (Student Details only) compiles ALL exams + average
  const fullExams = sb.TahfidhReportExport.buildReportData('stu-ex', 'cls-ex', { scope: 'exams' });
  assert.equal(fullExams.exams.length, 2);
  const fullMsg = sb.TahfidhReportExport.formatReportMessage(fullExams, false);
  assert.ok(fullMsg.includes('First exam note alpha'));
  assert.ok(fullMsg.includes('Second exam note beta'));
  assert.ok(fullMsg.includes('Exam Average'));

  // Verify UI labeling separation in live-exam.html & js/student-detail.js
  const liveHtml = fs.readFileSync(path.join(ROOT, 'live-exam.html'), 'utf8');
  const detailJs = fs.readFileSync(path.join(ROOT, 'js/student-detail.js'), 'utf8');
  assert.ok(liveHtml.includes('data-i18n="sendThisExamResult"'));
  assert.equal(liveHtml.includes('sendAllExamsResultsFile'), false, 'Live exam must NOT expose full all-exams file');
  assert.ok(detailJs.includes("t('sendAllExamsResultsFile')"));
  assert.ok(detailJs.includes('data-action="share-single-exam"'));
});

test('expandDateRange handles single-day, multi-day, month/year boundaries without UTC shift, and rejects toDate < fromDate', () => {
  const sb = bootSandbox('en');

  assert.deepEqual(Array.from(sb.expandDateRange('2026-12-10', '2026-12-10')), ['2026-12-10']);
  assert.deepEqual(Array.from(sb.expandDateRange('2026-01-30', '2026-02-02')), [
    '2026-01-30', '2026-01-31', '2026-02-01', '2026-02-02'
  ]);
  assert.deepEqual(Array.from(sb.expandDateRange('2026-12-30', '2027-01-02')), [
    '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02'
  ]);
  // Leap year check (2028)
  assert.deepEqual(Array.from(sb.expandDateRange('2028-02-28', '2028-03-01')), [
    '2028-02-28', '2028-02-29', '2028-03-01'
  ]);
  // Reject end before start & invalid inputs
  assert.equal(sb.expandDateRange('2026-12-15', '2026-12-10'), null);
  assert.equal(sb.expandDateRange('2026-02-30', '2026-03-02'), null);
});

test('Absence notice formats single-day vs multi-day text across ar, en, bilingual (zero emojis) and exact PNG filenames', () => {
  const sb = bootSandbox('en');
  const TA = sb.TahfidhTeacherAbsence;
  const EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

  const singleBase = {
    madrasaName: 'Al Hudaa Center',
    className: 'Fajr Halaqah',
    teacherName: 'Ustadh Ahmad',
    mode: 'cancelled',
    protectAttendance: true,
    fromDate: '2026-12-10',
    toDate: '2026-12-10',
    resumeDate: '2026-12-12'
  };
  assert.equal(TA.buildAbsenceFilename(singleBase), 'absence-notice-fajr-halaqah-2026-12-10.png');

  const multiBase = Object.assign({}, singleBase, {
    fromDate: '2026-12-10',
    toDate: '2026-12-13',
    resumeDate: '2026-12-14'
  });
  assert.equal(TA.buildAbsenceFilename(multiBase), 'absence-notice-fajr-halaqah-2026-12-10-to-2026-12-13.png');

  for (const lang of ['ar', 'en', 'bilingual']) {
    const sTxt = TA.buildOfficialAbsenceText(Object.assign({}, singleBase, { lang }));
    const mTxt = TA.buildOfficialAbsenceText(Object.assign({}, multiBase, { lang }));
    assert.equal(EMOJI_RE.test(sTxt), false, `Single-day notice (${lang}) must have zero emojis`);
    assert.equal(EMOJI_RE.test(mTxt), false, `Multi-day notice (${lang}) must have zero emojis`);

    if (lang === 'en' || lang === 'bilingual') {
      assert.ok(sTxt.includes('On '), `Single-day (${lang}) must use "On [Date]"`);
      assert.ok(mTxt.includes('From ') && mTxt.includes('4 days'), `Multi-day (${lang}) must include range & day count`);
    }
    if (lang === 'ar' || lang === 'bilingual') {
      assert.ok(sTxt.includes('بتاريخ '), `Single-day (${lang}) must use "بتاريخ"`);
      assert.ok(mTxt.includes('من ') && mTxt.includes('إلى ') && mTxt.includes('4 أيام'), `Multi-day (${lang}) must include range & Arabic day count`);
    }
  }
});

test('Multi-day teacher_absent range edits/shortens/deletes safely by noticeId and renders accurately across multi-week Weekly Reports', () => {
  const sb = bootSandbox('en');
  sb.dbSave({
    schemaVersion: 2,
    halaqah: [{
      id: 'cls-mw',
      name: 'Maghrib Halaqah',
      teacher: 'Ustadh Bilal',
      timezone: 'Asia/Riyadh',
      weekendDays: ['fri'],
      holidays: []
    }],
    students: [{
      id: 'stu-mw',
      classId: 'cls-mw',
      name: 'Hamza',
      course: 'hifdh',
      createdAt: '2026-12-06'
    }],
    records: [
      // Unrelated real record on Dec 08
      { studentId: 'stu-mw', classId: 'cls-mw', date: '2026-12-08', attendance: 'present', tahfidh: { surahFrom: 'النبأ', ayahFrom: 1, ayahTo: 10, errors: 0, rating: 'Excellent' } },
      // Existing real record on Dec 13 inside the multi-day range -> must NOT be overwritten
      { studentId: 'stu-mw', classId: 'cls-mw', date: '2026-12-13', attendance: 'present', tahfidh: { surahFrom: 'النبأ', ayahFrom: 11, ayahTo: 20, errors: 0, rating: 'Excellent' } }
    ]
  });

  // Reject toDate < fromDate
  const badRes = sb.saveTeacherAbsenceNotice('cls-mw', { fromDate: '2026-12-15', toDate: '2026-12-10', mode: 'cancelled', protectAttendance: true });
  assert.equal(badRes.ok, false);
  assert.equal(badRes.error, 'end_before_start');

  // Create multi-week absence notice: Thu Dec 10 -> Tue Dec 15 (6 calendar days)
  const createRes = sb.saveTeacherAbsenceNotice('cls-mw', {
    fromDate: '2026-12-10',
    toDate: '2026-12-15',
    resumeDate: '2026-12-16',
    mode: 'cancelled',
    protectAttendance: true,
    lang: 'en'
  });
  assert.equal(createRes.ok, true);
  assert.equal(createRes.notice.dayCount, 6);
  assert.equal(createRes.skippedCount, 1); // Dec 13 real record preserved!
  assert.deepEqual(createRes.skippedDates, ['2026-12-13']);
  assert.equal(createRes.protectedCount, 5); // Dec 10, 11, 12, 14, 15

  // Verify Dec 13 real record stayed intact
  const db1 = sb.dbLoad();
  assert.equal(db1.records.find(r => r.date === '2026-12-13').attendance, 'present');
  assert.equal(db1.records.find(r => r.date === '2026-12-10').attendance, 'teacher_absent');
  assert.equal(db1.records.find(r => r.date === '2026-12-14').attendance, 'teacher_absent');

  // Multi-week Weekly Reports:
  // Week 1 (Dec 06 – Dec 12): marks Dec 10 & Dec 12 as Teacher Absence (skips Fri Dec 11 weekend), footer shows FULL range (Dec 10 to Dec 15)
  const w1Text = sb.buildWeeklyReportText('stu-mw', 'cls-mw', '2026-12-06', '2026-12-12');
  assert.ok(w1Text.includes('Teacher Absence (Excused)'));
  assert.ok(w1Text.includes('From Dec 10, 2026 to Dec 15, 2026: Sessions not held. Students are excused and not marked absent.'));

  // Week 2 (Dec 13 – Dec 19): marks Dec 14 & Dec 15 as Teacher Absence (Dec 13 remains Present), footer shows FULL range (Dec 10 to Dec 15)
  const w2Text = sb.buildWeeklyReportText('stu-mw', 'cls-mw', '2026-12-13', '2026-12-19');
  assert.ok(w2Text.includes('Teacher Absence (Excused)'));
  assert.ok(w2Text.includes('From Dec 10, 2026 to Dec 15, 2026: Sessions not held. Students are excused and not marked absent.'));

  // Shorten the notice range from Dec 10..15 -> Dec 10..12: Dec 14 & Dec 15 markers removed, Dec 08 & Dec 13 preserved!
  const editRes = sb.saveTeacherAbsenceNotice('cls-mw', {
    id: createRes.notice.id,
    fromDate: '2026-12-10',
    toDate: '2026-12-12',
    mode: 'cancelled',
    protectAttendance: true,
    lang: 'en'
  });
  assert.equal(editRes.ok, true);
  assert.equal(editRes.notice.dayCount, 3);
  const db2 = sb.dbLoad();
  assert.equal(db2.records.find(r => r.date === '2026-12-14'), undefined, 'Shortened notice must release dropped date Dec 14');
  assert.equal(db2.records.find(r => r.date === '2026-12-15'), undefined, 'Shortened notice must release dropped date Dec 15');
  assert.equal(db2.records.find(r => r.date === '2026-12-10').attendance, 'teacher_absent');
  assert.equal(db2.records.find(r => r.date === '2026-12-08').attendance, 'present');
  assert.equal(db2.records.find(r => r.date === '2026-12-13').attendance, 'present');

  // Delete notice: removes remaining linked markers (Dec 10, 11, 12) and preserves Dec 08 & Dec 13
  const delRes = sb.deleteTeacherAbsenceNotice('cls-mw', createRes.notice.id);
  assert.equal(delRes.ok, true);
  const db3 = sb.dbLoad();
  assert.equal(db3.records.filter(r => r.attendance === 'teacher_absent').length, 0);
  assert.equal(db3.records.find(r => r.date === '2026-12-08').attendance, 'present');
  assert.equal(db3.records.find(r => r.date === '2026-12-13').attendance, 'present');
});
