'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const GT = require(path.join(ROOT, 'js', 'gender-terms.js'));
const SLASH_GENDER_RE = /المعلم\s*[/\\]\s*المعلمة|معلم\s*[/\\]\s*معلمة|الأستاذ\s*[/\\]\s*الأستاذة|معلم بديل\s*[/\\]\s*معلمة بديلة|طالب\s*[/\\]\s*طالبة|الطالب\s*[/\\]\s*الطالبة|حاضر\s*[/\\]\s*حاضرة|غائب\s*[/\\]\s*غائبة|معذور\s*[/\\]\s*معذورة|\bhe\/she\b|\bhim\/her\b|\bhis\/her\b/i;

test('TahfidhGenderTerms resolves all male, female, mixed, substitute, and student Arabic inflections cleanly', () => {
  const mTeacher = GT.getTeacherTerms('male');
  assert.equal(mTeacher.role, 'المعلم');
  assert.equal(mTeacher.title, 'الأستاذ');
  assert.equal(mTeacher.notesLabel, 'ملاحظات المعلم');
  assert.equal(mTeacher.absenceNotice, 'إشعار اعتذار المعلم');
  assert.equal(mTeacher.returnDateLabel, 'تاريخ عودة المعلم / استئناف الحلقة');

  const fTeacher = GT.getTeacherTerms('female');
  assert.equal(fTeacher.role, 'المعلمة');
  assert.equal(fTeacher.title, 'الأستاذة');
  assert.equal(fTeacher.notesLabel, 'ملاحظات المعلمة');
  assert.equal(fTeacher.absenceNotice, 'إشعار اعتذار المعلمة');
  assert.equal(fTeacher.absenceNoticeOfficial, 'إشعار اعتذار رسمي عن حضور المعلمة');
  assert.equal(fTeacher.apologizesLine, 'تعتذر المعلمة عن عدم حضورها');
  assert.equal(fTeacher.returnDateLabel, 'تاريخ عودة المعلمة / استئناف الحلقة');
  assert.equal(fTeacher.enRole, 'Teacher');

  const fSub = GT.getSubstituteTerms('female');
  assert.equal(fSub.def, 'المعلمة البديلة');
  assert.equal(fSub.assignedMode, 'تكليف معلمة بديلة');
  assert.equal(fSub.willLead, 'ستقوم المعلمة البديلة');

  const crossSub = GT.getSubstituteTerms('female', 'male');
  assert.equal(crossSub.def, 'المعلم البديل');

  assert.equal(GT.getClassGroupTerms('male').students, 'الطلاب');
  assert.equal(GT.getClassGroupTerms('male').excused, 'معذورون');
  assert.equal(GT.getClassGroupTerms('female').students, 'الطالبات');
  assert.equal(GT.getClassGroupTerms('female').excused, 'معذورات');
  assert.equal(GT.getClassGroupTerms('mixed').students, 'الطلاب والطالبات');
  assert.equal(GT.getClassGroupTerms('mixed').excused, 'معذورون');

  const fStu = GT.getStudentTerms('أنثى');
  assert.equal(fStu.label, 'الطالبة');
  assert.equal(fStu.present, 'حاضرة');
  assert.equal(fStu.absent, 'غائبة');
  assert.equal(fStu.excused, 'معذورة');
  assert.equal(fStu.passed, 'ناجحة');
  assert.equal(fStu.passedExam, 'اجتازت الاختبار');
  assert.equal(fStu.examResultPoss, 'نتيجة اختبارها');
  assert.equal(fStu.distinguished, 'متميزة');

  // Legacy unset fallback -> clean male default, never slash forms
  assert.equal(GT.resolveTeacherGender(undefined, {}), 'male');
  assert.equal(GT.resolveTeacherGender('', null), 'male');
});

test('Holiday Notice, Teacher Absence Notice, Weekly Report, and Single-Exam Report switch cleanly between Male and Female with zero slash forms', () => {
  const store = new Map();
  const sb = {
    window: null,
    globalThis: null,
    console, Date, Math, JSON, Object, Array, Number, String, Boolean, Set, Map, Promise, Intl,
    localStorage: {
      getItem: k => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: k => store.delete(k)
    },
    getLang: () => 'ar',
    t: k => k,
    escapeHtml: s => String(s || ''),
    safePhotoUrl: () => '',
    ttIcon: () => '',
    toLocaleDigits: x => String(x),
    location: { origin: 'https://tahfidh-tracker.vercel.app' },
    setTimeout: () => 1,
    clearTimeout: () => {}
  };
  sb.window = sb;
  sb.globalThis = sb;

  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'js', 'db.js'), 'utf8'), sb);
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'js', 'gender-terms.js'), 'utf8'), sb);
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'js', 'holiday-notice.js'), 'utf8'), sb);
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'js', 'teacher-absence.js'), 'utf8'), sb);
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'js', 'reports.js'), 'utf8'), sb);
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'js', 'report-export.js'), 'utf8'), sb);

  // 1. Female Holiday Notice
  const holFemaleText = sb.TahfidhHolidayNotice.buildOfficialNoticeText({
    lang: 'ar',
    teacherGender: 'female',
    classStudentGender: 'female',
    madrasaName: 'مركز الهدى',
    className: 'حلقة خديجة',
    teacherName: 'الأستاذة مريم',
    occasion: 'إجازة منتصف الفصل',
    startDate: '2026-12-26',
    endDate: '2026-12-27'
  });
  assert.ok(holFemaleText.includes('المعلمة: الأستاذة مريم'));
  assert.equal(SLASH_GENDER_RE.test(holFemaleText), false);

  const holFemaleHtml = sb.TahfidhHolidayNotice.renderOfficialNoticeCardHtml({
    lang: 'bilingual',
    teacherGender: 'female',
    className: 'حلقة خديجة',
    teacherName: 'الأستاذة مريم',
    startDate: '2026-12-26',
    endDate: '2026-12-27'
  });
  assert.ok(holFemaleHtml.includes('المعلمة'));
  assert.equal(SLASH_GENDER_RE.test(holFemaleHtml), false);

  // 2. Female Teacher's Absence Notice + Female Substitute
  const absFemaleText = sb.TahfidhTeacherAbsence.buildOfficialAbsenceText({
    lang: 'ar',
    mode: 'substitute',
    teacherGender: 'female',
    substituteGender: 'female',
    classStudentGender: 'female',
    className: 'حلقة خديجة',
    teacherName: 'الأستاذة مريم',
    substituteName: 'الأستاذة سارة',
    fromDate: '2026-12-25',
    toDate: '2026-12-25',
    resumeDate: '2026-12-26'
  });
  assert.ok(absFemaleText.includes('إشعار اعتذار المعلمة'));
  assert.ok(absFemaleText.includes('المعلمة: الأستاذة مريم'));
  assert.ok(absFemaleText.includes('تعيين معلمة بديلة'));
  assert.ok(absFemaleText.includes('المعلمة البديلة: الأستاذة سارة'));
  assert.ok(absFemaleText.includes('تاريخ عودة المعلمة / استئناف الحلقة'));
  assert.equal(SLASH_GENDER_RE.test(absFemaleText), false);

  // Female cancelled absence + Weekly Report note/legend
  const weeklyFemaleNote = sb.TahfidhTeacherAbsence.formatWeeklyAbsenceNote(
    { fromDate: '2026-12-25', toDate: '2026-12-25', teacherGender: 'female', classStudentGender: 'female' },
    true
  );
  assert.ok(weeklyFemaleNote.includes('إشعار اعتذار المعلمة'));
  assert.ok(weeklyFemaleNote.includes('وتُعدّ الطالبات معذورات'));
  assert.equal(SLASH_GENDER_RE.test(weeklyFemaleNote), false);

  const weeklyMixedNote = sb.TahfidhTeacherAbsence.formatWeeklyAbsenceNote(
    { fromDate: '2026-12-25', toDate: '2026-12-25', teacherGender: 'male', classStudentGender: 'mixed' },
    true
  );
  assert.ok(weeklyMixedNote.includes('الطلاب والطالبات معذورين'));

  const weeklyFemaleLegend = sb.TahfidhTeacherAbsence.getWeeklyAbsenceLegend(true, { teacherGender: 'female', classStudentGender: 'female' });
  assert.equal(weeklyFemaleLegend, 'ع.م = إشعار اعتذار المعلمة (معذورات)');

  // 3. Weekly Report HTML for Female Teacher + Female Student
  const femaleClass = { id: 'cf1', name: 'حلقة خديجة', teacher: 'الأستاذة مريم', teacherGender: 'female', classStudentGender: 'female', teacherAbsenceNotices: [{ id: 'ta1', date: '2026-12-25', fromDate: '2026-12-25', toDate: '2026-12-25', mode: 'cancelled', protectAttendance: true }] };
  const femaleStudent = { id: 'sf1', classId: 'cf1', name: 'فاطمة', gender: 'أنثى', course: 'hifdh', exams: [{ id: 'exf1', date: '2026-12-24', scopeLabel: 'جزء عمّ', percentage: 98, gradeAr: 'ممتاز', gradeEn: 'Excellent', note: 'أداء رائع' }] };
  const htmlWeekly = sb.buildReportHTML(femaleStudent, femaleClass, [{ studentId: 'sf1', classId: 'cf1', date: '2026-12-24', attendance: 'absent' }], false, true, 'ar-SA', 'تقرير الحفظ', 'P', 'img', '2026-12-20', '2026-12-25');
  assert.ok(htmlWeekly.includes('إعداد / المعلمة:'));
  assert.ok(htmlWeekly.includes('اسم الطالبة'));
  assert.ok(htmlWeekly.includes('غائبة'));
  assert.ok(htmlWeekly.includes('اعتذار المعلمة'));
  assert.equal(SLASH_GENDER_RE.test(htmlWeekly), false);

  // 4. Single-Exam Message for Female Student & Female Teacher
  const singleExamMsg = sb.TahfidhReportExport.formatSingleExamMessage({
    isSingleExam: true,
    examId: 'exf1',
    madrasaName: 'مركز الهدى',
    className: 'حلقة خديجة',
    teacherName: 'الأستاذة مريم',
    student: femaleStudent,
    halaqah: femaleClass,
    exam: femaleStudent.exams[0],
    passed: true
  }, true);
  assert.ok(singleExamMsg.includes('نتيجة اختبار الطالبة'));
  assert.ok(singleExamMsg.includes('الطالبة: فاطمة'));
  assert.ok(singleExamMsg.includes('المعلمة: الأستاذة مريم'));
  assert.ok(singleExamMsg.includes('ناجحة'));
  assert.ok(singleExamMsg.includes('ملاحظات المعلمة:'));
  assert.equal(SLASH_GENDER_RE.test(singleExamMsg), false);
});

test('js/gender-terms.js exists, is precached in sw.js, is loaded on all app pages, and zero slash-gender forms remain in runtime HTML/JS', () => {
  assert.ok(fs.existsSync(path.join(ROOT, 'js', 'gender-terms.js')));
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  assert.ok(sw.includes("'js/gender-terms.js'"));
  assert.ok(sw.includes("const AUDIO_CACHE_NAME = 'tahfidh-quran-audio-v1'"));

  const pages = ['index.html', 'class.html', 'class-settings.html', 'holidays.html', 'teacher-absence.html', 'record.html', 'live-exam.html', 'add-class.html', 'add-student.html', 'student-detail.html', 'fees.html', 'settings.html', 'quran.html', 'contact.html', 'privacy.html'];
  for (const p of pages) {
    const html = fs.readFileSync(path.join(ROOT, p), 'utf8');
    assert.ok(html.includes('js/gender-terms.js'), `${p} must load js/gender-terms.js`);
    assert.equal(SLASH_GENDER_RE.test(html), false, `${p} must not contain slash-gender strings`);
  }

  for (const jsFile of ['js/holiday-notice.js', 'js/teacher-absence.js', 'js/reports.js', 'js/report-export.js', 'js/i18n.js']) {
    const code = fs.readFileSync(path.join(ROOT, jsFile), 'utf8');
    assert.equal(SLASH_GENDER_RE.test(code), false, `${jsFile} must not contain slash-gender strings`);
  }
});
