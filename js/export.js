// js/export.js
function exportClassToExcel(classId) {
  if (typeof XLSX === 'undefined') {
    const isAr = typeof getLang === 'function' ? getLang() === 'ar' : true;
    alert(isAr
      ? 'تصدير Excel يتطلب اتصالاً بالإنترنت لتحميل مكتبة Excel.'
      : 'Excel export requires an internet connection to load the spreadsheet library.');
    return;
  }

  const data = dbLoad();

  const students = data.students.filter(s => s.classId === classId);
  const records = data.records.filter(r => r.classId === classId);

  if (!records.length) {
    alert(typeof t === 'function' ? t('noExportData') : "لا توجد بيانات للتصدير");
    return;
  }

  const rows = [];

  rows.push([
    "اسم الطالب",
    "المسار",
    "التاريخ",
    "الحضور",
    "الحفظ من",
    "الحفظ إلى",
    "أخطاء الحفظ",
    "تقييم الحفظ",
    "المراجعة من",
    "المراجعة إلى",
    "أخطاء المراجعة",
    "تقييم المراجعة",
    "التلقين / القاعدة",
    "ملاحظات المعلم"
  ]);

  records.forEach(r => {
    const student = students.find(s => s.id === r.studentId);
    if (!student) return;

    const th = r.tahfidh || null;
    const mr = r.murajaah || null;
    const tq = r.talqin || null;
    const qd = r.qaida || null;

    const tahfidhFrom = th && th.surahFrom ? `${th.surahFrom}${th.ayahFrom ? ` (${th.ayahFrom})` : ''}` : '';
    const tahfidhTo   = th && th.surahTo   ? `${th.surahTo}${th.ayahTo ? ` (${th.ayahTo})` : ''}` : '';
    const murajaahFrom = mr && mr.surahFrom ? mr.surahFrom : '';
    const murajaahTo   = mr && mr.surahTo   ? mr.surahTo   : '';

    let extraCourse = '';
    if (tq && (tq.startedFrom || tq.endedAt || tq.notes)) {
      extraCourse = `${tq.startedFrom || '—'} → ${tq.endedAt || '—'}${tq.notes ? ` (${tq.notes})` : ''}`;
    } else if (qd && (qd.bookName || qd.fromPage || qd.toPage)) {
      extraCourse = `${qd.bookName ? qd.bookName + ': ' : ''}${qd.fromPage || '—'}–${qd.toPage || '—'}`;
    }

    rows.push([
      student.name || '',
      student.course || 'hifdh',
      r.date || '',
      r.attendance || 'present',
      tahfidhFrom,
      tahfidhTo,
      th ? (th.errors ?? '') : '',
      th ? (th.rating || '') : '',
      murajaahFrom,
      murajaahTo,
      mr ? (mr.errors ?? '') : '',
      mr ? (mr.rating || '') : '',
      extraCourse,
      r.teacherComments || ''
    ]);
  });

  const worksheet = XLSX.utils.aoa_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Tahfidh Records");

  const filename = `Tahfidh_${classId}_${localMonthStr()}.xlsx`;
  XLSX.writeFile(workbook, filename);
}
