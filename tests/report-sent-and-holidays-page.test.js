const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');

function bootSandbox(lang = 'en', extraGlobals = {}) {
  const store = new Map([
    ['appLang', lang],
    ['tahfidh_terms_accepted_v1', JSON.stringify({ accepted: true, timestamp: '2026-12-01T00:00:00.000Z' })]
  ]);
  const dispatchedEvents = [];

  const sandbox = Object.assign({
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
    CustomEvent: function CustomEvent(type, init) {
      this.type = type;
      this.detail = init && init.detail;
    },
    dispatchEvent: ev => { dispatchedEvents.push(ev); },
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
      createElement: () => ({
        width: 1080,
        height: 1350,
        getContext: () => ({
          fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: '', direction: '',
          fillRect: () => {}, strokeRect: () => {}, fillText: () => {},
          measureText: () => ({ width: 50 }), beginPath: () => {}, moveTo: () => {}, lineTo: () => {}, stroke: () => {}
        }),
        toBlob: cb => cb(new Blob(['png'], { type: 'image/png' }))
      }),
      getElementById: () => null,
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener: () => {}
    },
    Blob: typeof Blob !== 'undefined' ? Blob : function FakeBlob(parts, opts) { this.parts = parts; this.type = opts && opts.type; },
    File: typeof File !== 'undefined' ? File : function FakeFile(parts, name, opts) { this.parts = parts; this.name = name; this.type = opts && opts.type; },
    location: { origin: 'https://tahfidh.example.com', pathname: '/class.html', search: '' },
    open: () => {},
    escapeHtml: val => String(val == null ? '' : val)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'),
    safePhotoUrl: () => '',
    ttIcon: name => `<svg data-icon="${name}"></svg>`
  }, extraGlobals);

  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  sandbox._dispatchedEvents = dispatchedEvents;

  const files = [
    'js/db.js',
    'js/i18n.js',
    'js/exam.js',
    'js/holiday-notice.js',
    'js/teacher-absence.js',
    'js/reports.js',
    'js/report-export.js'
  ];
  for (const rel of files) {
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), sandbox, { filename: rel });
  }
  return sandbox;
}

test('Report-sent normalizes studentId & local periodKey, supports period rollover & unmark, and does NOT mark sent on AbortError cancel', async () => {
  const abortErr = new Error('Share cancelled');
  abortErr.name = 'AbortError';

  let shareShouldAbort = true;
  const sb = bootSandbox('en', {
    navigator: {
      onLine: true,
      clipboard: { writeText: async () => {} },
      canShare: () => true,
      share: async () => {
        if (shareShouldAbort) throw abortErr;
      }
    }
  });

  sb.dbSave({
    schemaVersion: 2,
    halaqah: [{ id: 'cls-rs', name: 'Fajr Class', teacher: 'Ustadh Ali', weekendDays: ['fri'], holidays: [] }],
    students: [{
      id: 42, // numeric ID to verify string normalization
      classId: 'cls-rs',
      name: 'Omar',
      course: 'hifdh',
      exams: [{
        id: 'ex_cancel_test',
        classId: 'cls-rs',
        date: '2026-12-10',
        examMode: 'quran',
        scopeMode: 'single',
        juzList: [30],
        scopeLabel: "Juz 30",
        mode: 'rubric',
        hifdhScore: 68,
        tajweedScore: 19,
        fluencyScore: 9,
        percentage: 96,
        gradeAr: 'ممتاز',
        gradeEn: 'Exceptional'
      }]
    }],
    records: []
  });

  // 1. Numeric vs string studentId normalization & local period rollover
  const entryW1 = sb.markReportSentStatus(42, 'weekly', { refDate: '2026-12-08' });
  assert.equal(entryW1.studentId, '42');
  assert.equal(entryW1.reportType, 'weekly');
  assert.equal(entryW1.periodKey, 'week:2026-12-05'); // Saturday start of week in local calendar
  assert.equal(sb.isReportSentForPeriod('42', 'weekly', { refDate: '2026-12-10' }), true, 'Same week matches string studentId');
  assert.equal(sb.isReportSentForPeriod('42', 'weekly', { refDate: '2026-12-13' }), false, 'Next week rolls over to unsent');
  assert.ok(sb._dispatchedEvents.some(e => e.type === 'tahfidh:report-sent-changed'), 'Must dispatch live re-render event');

  // 2. Daily rollover check
  sb.markReportSentStatus('42', 'daily', { refDate: '2026-12-08' });
  assert.equal(sb.isReportSentForPeriod(42, 'daily', { refDate: '2026-12-08' }), true);
  assert.equal(sb.isReportSentForPeriod(42, 'daily', { refDate: '2026-12-09' }), false);

  // 3. Unmark resets cleanly
  sb.unmarkReportSentStatus('42', 'weekly', { refDate: '2026-12-08' });
  assert.equal(sb.isReportSentForPeriod('42', 'weekly', { refDate: '2026-12-08' }), false);

  // 4. Single-exam share cancelled (AbortError) must NOT mark exam sent
  const cancelledRes = await sb.TahfidhReportExport.exportSingleExam('42', 'cls-rs', 'ex_cancel_test', 'picture', false);
  assert.equal(cancelledRes.mode, 'cancelled');
  assert.equal(cancelledRes.ok, false);
  assert.equal(sb.isReportSentForPeriod('42', 'exam', { examId: 'ex_cancel_test' }), false, 'AbortError must NOT mark report sent');

  // 5. Single-exam share succeeding marks exam sent immediately
  shareShouldAbort = false;
  const sentRes = await sb.TahfidhReportExport.exportSingleExam('42', 'cls-rs', 'ex_cancel_test', 'picture', false);
  assert.equal(sentRes.ok, true);
  assert.equal(sb.isReportSentForPeriod('42', 'exam', { examId: 'ex_cancel_test' }), true, 'Successful share must mark exam sent');
});

test('class.html renders zero Teacher Absence UI while saved teacher_absent records continue protecting attendance & Weekly Reports', () => {
  const classHtml = fs.readFileSync(path.join(ROOT, 'class.html'), 'utf8');
  const classJs   = fs.readFileSync(path.join(ROOT, 'js/class.js'), 'utf8');
  const settingsHtml = fs.readFileSync(path.join(ROOT, 'settings.html'), 'utf8');

  // No Teacher's Absence banner, button, list, or badge on class.html / js/class.js
  assert.equal(classHtml.includes('classAbsenceNoticeBtn'), false);
  assert.equal(classHtml.includes('classRecentAbsenceList'), false);
  assert.equal(classJs.includes('renderClassRecentAbsenceList'), false);
  assert.equal(classJs.includes('Teacher Absence (Excused)'), false);
  assert.equal(classJs.includes('isTeacherAbsenceProtectedDate'), false);

  // Live refresh listeners present in js/class.js for immediate report-sent color update
  assert.ok(classJs.includes("tahfidh:report-sent-changed"));
  assert.ok(classJs.includes("'pageshow'"));
  assert.ok(classJs.includes("'visibilitychange'"));

  // Management relocated neatly to settings.html
  assert.ok(settingsHtml.includes('teacher-absence.html?from=settings'));
  assert.ok(settingsHtml.includes('holidays.html?from=settings'));

  // Saved teacher_absent data still protects attendance & appears in Weekly Reports
  const sb = bootSandbox('en');
  sb.dbSave({
    schemaVersion: 2,
    halaqah: [{ id: 'cls-p', name: 'Dhuhr Class', teacher: 'Ustadh Tariq', weekendDays: ['fri'], holidays: [] }],
    students: [{ id: 'stu-p', classId: 'cls-p', name: 'Saad', course: 'hifdh', createdAt: '2026-12-07' }],
    records: [
      { studentId: 'stu-p', classId: 'cls-p', date: '2026-12-07', attendance: 'present', tahfidh: { surahFrom: 'النبأ', ayahFrom: 1, ayahTo: 10, errors: 0, rating: 'Excellent' } },
      { studentId: 'stu-p', classId: 'cls-p', date: '2026-12-08', attendance: 'present', tahfidh: { surahFrom: 'النبأ', ayahFrom: 11, ayahTo: 20, errors: 0, rating: 'Excellent' } }
    ]
  });
  sb.saveTeacherAbsenceNotice('cls-p', { fromDate: '2026-12-09', toDate: '2026-12-10', mode: 'cancelled', protectAttendance: true });
  const stuRecs = sb.dbLoad().records.filter(r => r.studentId === 'stu-p');
  const sum = sb.computeAttendanceSummary(stuRecs);
  assert.equal(sum.absentCount, 0);
  assert.equal(sum.heldSessions, 2);
  assert.equal(sum.attendanceRate, 100);
  const wk = sb.buildWeeklyReportText('stu-p', 'cls-p', '2026-12-07', '2026-12-12');
  assert.ok(wk.includes('Teacher Absence (Excused)'));
  assert.ok(wk.includes('From Dec 9, 2026 to Dec 10, 2026'));
});

test('holidays.html and teacher-absence.html exist on disk, are precached in sw.js, allowed in app.js, have zero emojis, and support full notice workflows', () => {
  const EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
  const requiredFiles = [
    'holidays.html',
    'js/holidays.js',
    'teacher-absence.html',
    'js/teacher-absence-page.js'
  ];
  for (const rel of requiredFiles) {
    const abs = path.join(ROOT, rel);
    assert.ok(fs.existsSync(abs), `${rel} must exist on disk`);
    const content = fs.readFileSync(abs, 'utf8');
    assert.equal(EMOJI_RE.test(content), false, `${rel} must contain zero emojis`);
  }

  const swSrc = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  assert.match(swSrc, /const AUDIO_CACHE_NAME = 'tahfidh-quran-audio-v1';/);
  for (const rel of requiredFiles) {
    assert.ok(swSrc.includes(`'${rel}'`), `sw.js PRECACHE must include ${rel}`);
  }

  const appSrc = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
  assert.ok(appSrc.includes("'holidays.html'"));
  assert.ok(appSrc.includes("'teacher-absence.html'"));
  assert.ok(appSrc.includes("app.get('/holidays'"));
  assert.ok(appSrc.includes("app.get('/teacher-absence'"));

  const holidaysHtml = fs.readFileSync(path.join(ROOT, 'holidays.html'), 'utf8');
  assert.ok(holidaysHtml.includes('id="holidaysBackBtn"'));
  assert.ok(holidaysHtml.includes('id="hlClassSelect"'));
  assert.ok(holidaysHtml.includes('id="holidaySavedModal"'));
  assert.ok(holidaysHtml.includes('id="holidayNoticeModal"'));
  assert.ok(holidaysHtml.includes('js/app-lock.js'));
  assert.ok(holidaysHtml.includes('js/holiday-notice.js'));
});
