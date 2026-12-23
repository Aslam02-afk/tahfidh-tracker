// js/export.js
function exportClassToExcel(classId) {
  const isAr = typeof getLang === 'function' ? getLang() !== 'en' : true;
  if (typeof XLSX === 'undefined') {
    const msg = isAr
      ? 'تصدير Excel يتطلب اتصالاً بالإنترنت لتحميل مكتبة Excel.'
      : 'Excel export requires an internet connection to load the spreadsheet library.';
    if (typeof showToast === 'function') showToast(msg, 'warn', 4000);
    return;
  }

  const data = dbLoad();

  const students = data.students.filter(s => s.classId === classId);
  const records = data.records.filter(r => r.classId === classId);

  if (!records.length) {
    const msg = typeof t === 'function' ? t('noExportData') : "لا توجد بيانات للتصدير";
    if (typeof showToast === 'function') showToast(msg, 'warn', 3000);
    return;
  }

  const rows = [];

  rows.push([
    isAr ? "اسم الطالب" : "Student Name",
    isAr ? "المسار" : "Track",
    isAr ? "التاريخ" : "Date",
    isAr ? "الحضور" : "Attendance",
    isAr ? "نوع الجلسة" : "Session Type",
    isAr ? "الحفظ من" : "Hifdh From",
    isAr ? "الحفظ إلى" : "Hifdh To",
    isAr ? "أخطاء الحفظ" : "Hifdh Errors",
    isAr ? "تقييم الحفظ" : "Hifdh Rating",
    isAr ? "المراجعة من" : "Murajaa From",
    isAr ? "المراجعة إلى" : "Murajaa To",
    isAr ? "أخطاء المراجعة" : "Murajaa Errors",
    isAr ? "تقييم المراجعة" : "Murajaa Rating",
    isAr ? "الاختبار / الدرس / المسار" : "Exam / Dars / Track",
    isAr ? "ملاحظات المعلم" : "Notes"
  ]);

  records.forEach(r => {
    const student = students.find(s => s.id === r.studentId);
    if (!student) return;

    const th = r.tahfidh || null;
    const mr = r.murajaah || null;
    const tq = r.talqin || null;
    const qd = r.qaida || null;
    const sessionType = r.sessionType || 'tahfidh';
    const sessionLabel = sessionType === 'exam'
      ? (isAr ? 'اختبار' : 'Exam')
      : sessionType === 'dars'
        ? (isAr ? 'درس / محاضرة' : 'Custom Dars')
        : (isAr ? 'تحفيظ' : 'Tahfidh');

    const tahfidhFrom = th && th.surahFrom ? `${th.surahFrom}${th.ayahFrom ? ` (${th.ayahFrom})` : ''}` : '';
    const tahfidhTo   = th && th.surahTo   ? `${th.surahTo}${th.ayahTo ? ` (${th.ayahTo})` : ''}` : '';
    const murajaahFrom = mr && mr.surahFrom ? mr.surahFrom : '';
    const murajaahTo   = mr && mr.surahTo   ? mr.surahTo   : '';

    let extraCourse = '';
    if (sessionType === 'exam' && r.examSummary) {
      const scopeTxt = (window.TahfidhExam && typeof window.TahfidhExam.getExamDisplayScope === 'function')
        ? window.TahfidhExam.getExamDisplayScope(r.examSummary, isAr)
        : (r.examSummary.scopeLabel || '');
      const gradeTxt = isAr ? (r.examSummary.gradeAr || '') : (r.examSummary.gradeEn || '');
      extraCourse = `${scopeTxt} — ${r.examSummary.percentage}% (${gradeTxt})`;
    } else if (sessionType === 'dars' && r.dars) {
      extraCourse = r.dars.topic || '';
    } else if (tq && (tq.startedFrom || tq.endedAt || tq.notes)) {
      extraCourse = `${tq.startedFrom || '—'} → ${tq.endedAt || '—'}${tq.notes ? ` (${tq.notes})` : ''}`;
    } else if (qd && (qd.bookName || qd.fromPage || qd.toPage)) {
      extraCourse = `${qd.bookName ? qd.bookName + ': ' : ''}${qd.fromPage || '—'}–${qd.toPage || '—'}`;
    }

    const combinedNotes = [
      r.teacherComments,
      th && th.notes,
      mr && mr.notes
    ].filter(Boolean).filter((v, i, arr) => arr.indexOf(v) === i).join(' | ');

    const attVal = (r.attendance === 'teacher_absent' || r.status === 'teacher_absent')
      ? (isAr ? 'اعتذار المعلم (معذور)' : 'Teacher Absence (Excused)')
      : (r.attendance || 'present');
    rows.push([
      student.name || '',
      student.course || 'hifdh',
      r.date || '',
      attVal,
      sessionLabel,
      tahfidhFrom,
      tahfidhTo,
      th ? (th.errors ?? '') : '',
      th ? (th.rating || '') : '',
      murajaahFrom,
      murajaahTo,
      mr ? (mr.errors ?? '') : '',
      mr ? (mr.rating || '') : '',
      extraCourse,
      combinedNotes
    ]);
  });

  const worksheet = XLSX.utils.aoa_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Tahfidh Records");

  const filename = `Tahfidh_${classId}_${localMonthStr()}.xlsx`;
  XLSX.writeFile(workbook, filename);
}
