const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');

function bootAppSandbox(lang = 'en') {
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
    navigator: { onLine: true },
    document: {
      readyState: 'complete',
      documentElement: { dir: lang === 'ar' ? 'rtl' : 'ltr', lang, setAttribute: () => {}, classList: { add: () => {}, toggle: () => false, contains: () => false } },
      body: { style: {}, setAttribute: () => {}, classList: { add: () => {}, toggle: () => false }, appendChild: () => {}, querySelectorAll: () => [] },
      getElementById: () => null,
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener: () => {}
    },
    location: { origin: 'https://tahfidh.example.com', pathname: '/class.html', search: '' },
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
    'js/teacher-absence.js',
    'js/reports.js',
    'js/report-export.js'
  ];
  for (const rel of files) {
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), sandbox, { filename: rel });
  }
  return sandbox;
}

test('teacher_absent records 0 absences, preserves 100% attendance rate (4/4 held), adds no fake Hifdh, and blocks auto-absent', () => {
  const sb = bootAppSandbox('en');
  sb.dbSave({
    schemaVersion: 2,
    halaqah: [{
      id: 'cls-1',
      name: 'Fajr Halaqah',
      teacher: 'Ustadh Ahmad',
      timezone: 'Asia/Riyadh',
      weekendDays: ['fri'],
      holidays: []
    }],
    students: [{
      id: 'stu-1',
      classId: 'cls-1',
      name: 'Bilal',
      course: 'hifdh',
      createdAt: '2026-12-01'
    }],
    records: [
      { studentId: 'stu-1', classId: 'cls-1', date: '2026-12-06', attendance: 'present', tahfidh: { surahFrom: 'البقرة', ayahFrom: 1, ayahTo: 5, errors: 0, rating: 'Excellent' } },
      { studentId: 'stu-1', classId: 'cls-1', date: '2026-12-07', attendance: 'present', tahfidh: { surahFrom: 'البقرة', ayahFrom: 6, ayahTo: 10, errors: 0, rating: 'Excellent' } },
      { studentId: 'stu-1', classId: 'cls-1', date: '2026-12-08', attendance: 'present', tahfidh: { surahFrom: 'البقرة', ayahFrom: 11, ayahTo: 15, errors: 0, rating: 'Excellent' } },
      { studentId: 'stu-1', classId: 'cls-1', date: '2026-12-09', attendance: 'present', tahfidh: { surahFrom: 'البقرة', ayahFrom: 16, ayahTo: 20, errors: 0, rating: 'Excellent' } }
    ]
  });

  // Save a Teacher's Absence Notice for 2026-12-10 (Session Cancelled + protection ON)
  const saveRes = sb.saveTeacherAbsenceNotice('cls-1', {
    date: '2026-12-10',
    mode: 'cancelled',
    protectAttendance: true,
    note: 'Teacher attending conference.',
    lang: 'en'
  });

  assert.equal(saveRes.ok, true);
  assert.equal(saveRes.protectedCount, 1);
  assert.equal(saveRes.skippedCount, 0);

  const dbAfter = sb.dbLoad();
  const stuRecs = dbAfter.records.filter(r => r.studentId === 'stu-1');
  const taRec = stuRecs.find(r => r.date === '2026-12-10');
  assert.ok(taRec, 'Should create dedicated teacher_absent marker record');
  assert.equal(taRec.attendance, 'teacher_absent');
  assert.equal(taRec.status, 'teacher_absent');
  assert.equal(taRec.teacherAbsenceNoticeId, saveRes.notice.id);
  assert.equal(taRec.tahfidh, undefined, 'Must not invent fake Hifdh data');
  assert.equal(taRec.murajaah, undefined, 'Must not invent fake Murajaah data');

  // Shared attendance math helper: 4 present out of 4 held sessions = 100%, 0 absences
  const summary = sb.computeAttendanceSummary(stuRecs);
  assert.equal(summary.heldSessions, 4);
  assert.equal(summary.presentCount, 4);
  assert.equal(summary.absentCount, 0);
  assert.equal(summary.teacherAbsentCount, 1);
  assert.equal(summary.presentRate, 100);
  assert.equal(summary.attendanceRate, 100);

  // Student stored absence counter stays 0 and finalizeAutoAbsences never marks 2026-12-10 absent
  const stu = dbAfter.students.find(s => s.id === 'stu-1');
  assert.equal(stu.absences, 0);
  sb.finalizeAutoAbsences('cls-1', '2026-12-10', '2026-12-10');
  const afterFinalize = sb.dbLoad().records.find(r => r.studentId === 'stu-1' && r.date === '2026-12-10');
  assert.equal(afterFinalize.attendance, 'teacher_absent');
});

test('Existing student records on the same date are protected from silent overwrite and undo/delete cleanly restores the date', () => {
  const sb = bootAppSandbox('en');
  sb.dbSave({
    schemaVersion: 2,
    halaqah: [{ id: 'cls-2', name: 'Asr Halaqah', teacher: 'Ustadh Omar', weekendDays: ['fri'], holidays: [] }],
    students: [
      { id: 's-a', classId: 'cls-2', name: 'Ali', course: 'hifdh', createdAt: '2026-12-01' },
      { id: 's-b', classId: 'cls-2', name: 'Zayd', course: 'hifdh', createdAt: '2026-12-01' }
    ],
    records: [
      // s-a already has a real present + Hifdh record on 2026-12-10
      { studentId: 's-a', classId: 'cls-2', date: '2026-12-10', attendance: 'present', tahfidh: { surahFrom: 'يس', ayahFrom: 1, ayahTo: 12, errors: 1, rating: 'Excellent' } },
      // s-b has an unrelated real record on 2026-12-09
      { studentId: 's-b', classId: 'cls-2', date: '2026-12-09', attendance: 'present', tahfidh: { surahFrom: 'الملك', ayahFrom: 1, ayahTo: 10, errors: 0, rating: 'Excellent' } }
    ]
  });

  // Detecting existing records before save
  const existingOnDate = sb.getExistingRecordsForDate('cls-2', '2026-12-10');
  assert.equal(existingOnDate.length, 1);
  assert.equal(existingOnDate[0].studentId, 's-a');

  // Default save preserves s-a's real record and excuses s-b
  const res = sb.saveTeacherAbsenceNotice('cls-2', {
    date: '2026-12-10',
    mode: 'cancelled',
    protectAttendance: true
  });
  assert.equal(res.ok, true);
  assert.equal(res.skippedCount, 1);
  assert.equal(res.protectedCount, 1);

  const afterSave = sb.dbLoad();
  const sARec = afterSave.records.find(r => r.studentId === 's-a' && r.date === '2026-12-10');
  const sBRec = afterSave.records.find(r => r.studentId === 's-b' && r.date === '2026-12-10');
  assert.equal(sARec.attendance, 'present');
  assert.equal(sARec.tahfidh.surahFrom, 'يس');
  assert.equal(sBRec.attendance, 'teacher_absent');

  // Delete / undo notice: removes ONLY s-b's auto-created teacher_absent marker, preserves s-a's 12-10 & s-b's 12-09
  const delRes = sb.deleteTeacherAbsenceNotice('cls-2', res.notice.id);
  assert.equal(delRes.ok, true);
  assert.equal(delRes.removedCount, 1);

  const afterDel = sb.dbLoad();
  assert.equal(afterDel.records.find(r => r.studentId === 's-b' && r.date === '2026-12-10'), undefined);
  assert.equal(afterDel.records.find(r => r.studentId === 's-a' && r.date === '2026-12-10').attendance, 'present');
  assert.equal(afterDel.records.find(r => r.studentId === 's-b' && r.date === '2026-12-09').attendance, 'present');

  // Substitute mode leaves normal attendance active (protectAttendance forced false)
  const subRes = sb.saveTeacherAbsenceNotice('cls-2', {
    date: '2026-12-11',
    mode: 'substitute',
    substituteName: 'Ustadh Khalid',
    protectAttendance: true
  });
  assert.equal(subRes.notice.protectAttendance, false);
  assert.equal(subRes.protectedCount, 0);
});

test('Weekly Report HTML, Text, and Export include formal Teacher Absence label, legend, footer note, and distinguish from Class Holiday (EN & AR, zero emojis)', () => {
  const EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

  for (const lang of ['en', 'ar']) {
    const sb = bootAppSandbox(lang);
    const isAr = lang === 'ar';

    sb.dbSave({
      schemaVersion: 2,
      halaqah: [{
        id: 'cls-rpt',
        name: isAr ? 'حلقة النور' : 'Al-Noor Halaqah',
        teacher: isAr ? 'الشيخ يوسف' : 'Ustadh Yusuf',
        timezone: 'Asia/Riyadh',
        weekendDays: ['fri'],
        holidays: [{ id: 'h-1', startDate: '2026-12-12', endDate: '2026-12-12', label: isAr ? 'إجازة عامة' : 'Public Break' }]
      }],
      students: [{ id: 'stu-r1', classId: 'cls-rpt', name: isAr ? 'أنس' : 'Anas', course: 'hifdh', createdAt: '2026-12-07' }],
      records: [
        { studentId: 'stu-r1', classId: 'cls-rpt', date: '2026-12-07', attendance: 'present', tahfidh: { surahFrom: 'النبأ', ayahFrom: 1, ayahTo: 10, errors: 0, rating: isAr ? 'ممتاز' : 'Excellent' } },
        { studentId: 'stu-r1', classId: 'cls-rpt', date: '2026-12-08', attendance: 'present', tahfidh: { surahFrom: 'النبأ', ayahFrom: 11, ayahTo: 20, errors: 0, rating: isAr ? 'ممتاز' : 'Excellent' } },
        { studentId: 'stu-r1', classId: 'cls-rpt', date: '2026-12-09', attendance: 'present', tahfidh: { surahFrom: 'النبأ', ayahFrom: 21, ayahTo: 30, errors: 0, rating: isAr ? 'ممتاز' : 'Excellent' } },
        { studentId: 'stu-r1', classId: 'cls-rpt', date: '2026-12-13', attendance: 'present', tahfidh: { surahFrom: 'النبأ', ayahFrom: 31, ayahTo: 40, errors: 0, rating: isAr ? 'ممتاز' : 'Excellent' } }
      ]
    });

    sb.saveTeacherAbsenceNotice('cls-rpt', {
      date: '2026-12-10',
      mode: 'cancelled',
      protectAttendance: true,
      lang
    });

    const data = sb.dbLoad();
    const stu = data.students[0];
    const cls = data.halaqah[0];
    const recs = sb._getRecords('stu-r1', '2026-12-07', '2026-12-13', 'cls-rpt');

    // 1. HTML Weekly Report
    const html = sb.buildReportHTML(stu, cls, recs, false, isAr, isAr ? 'ar-SA' : 'en-US', isAr ? 'تقرير أسبوعي' : 'Weekly Report', 'Dec 7 – Dec 13', 'img', '2026-12-07', '2026-12-13');
    if (isAr) {
      assert.ok(html.includes('اعتذار المعلم'), 'Arabic Weekly Report HTML must show اعتذار المعلم');
      assert.ok(html.includes('ع.م = إشعار اعتذار المعلم (معذور)'), 'Arabic Weekly Report HTML must include legend');
      assert.ok(html.includes('لم تُعقد الحلقة، ويُعدّ الطلاب معذورين دون احتساب غياب.'), 'Arabic Weekly Report HTML must include formal footer note');
      assert.ok(html.includes('إجازة الحلقة'), 'Arabic Weekly Report must distinguish Class Holiday from Teacher Absence');
    } else {
      assert.ok(html.includes('Teacher Absence'), 'English Weekly Report HTML must show Teacher Absence');
      assert.ok(html.includes("T.A. = Teacher&#39;s Absence Notice (Excused)"), 'English Weekly Report HTML must include legend');
      assert.ok(html.includes('Session not held. Students are excused and not marked absent.'), 'English Weekly Report HTML must include formal footer note');
      assert.ok(html.includes('Class Holiday'), 'English Weekly Report must distinguish Class Holiday from Teacher Absence');
    }
    assert.ok(html.includes('#F8F5EC'), 'Teacher Absence row must use calm neutral ivory/gold tint');

    // 2. WhatsApp / Text Weekly Report
    const textRpt = sb.buildWeeklyReportText('stu-r1', 'cls-rpt', '2026-12-07', '2026-12-13');
    if (isAr) {
      assert.ok(textRpt.includes('اعتذار المعلم (معذور)'));
      assert.ok(textRpt.includes('لم تُعقد الحلقة، ويُعدّ الطلاب معذورين دون احتساب غياب.'));
      assert.ok(textRpt.includes('ع.م = إشعار اعتذار المعلم (معذور)'));
    } else {
      assert.ok(textRpt.includes('Teacher Absence (Excused)'));
      assert.ok(textRpt.includes('Session not held. Students are excused and not marked absent.'));
      assert.ok(textRpt.includes("T.A. = Teacher's Absence Notice (Excused)"));
    }

    // 3. ReportExport Message & Stats (4 present out of 4 held sessions = 100%, 0 absences)
    const rptData = sb.TahfidhReportExport.buildReportData('stu-r1', 'cls-rpt', { scope: 'custom', fromDate: '2026-12-07', toDate: '2026-12-13' });
    assert.equal(rptData.stats.absentCount, 0);
    assert.equal(rptData.stats.heldSessions, 4);
    assert.equal(rptData.stats.attendanceRate, 100);
    const expMsg = sb.TahfidhReportExport.formatReportMessage(rptData, isAr);
    assert.ok(expMsg.includes(isAr ? 'لم تُعقد الحلقة، ويُعدّ الطلاب معذورين دون احتساب غياب.' : 'Session not held. Students are excused and not marked absent.'));

    // 4. Official Teacher's Absence Notice Text (zero emojis)
    const noticeText = sb.TahfidhTeacherAbsence.buildOfficialAbsenceText({
      lang,
      mode: 'cancelled',
      protectAttendance: true,
      madrasaName: isAr ? 'مركز الهدى' : 'Al Hudaa Center',
      className: cls.name,
      teacherName: cls.teacher,
      date: '2026-12-10',
      note: sb.TahfidhTeacherAbsence.getDefaultAbsenceNote(lang, 'cancelled')
    });
    assert.equal(EMOJI_RE.test(noticeText), false, `Official notice text (${lang}) must contain zero emojis`);
  }
});
