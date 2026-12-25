// js/gender-terms.js — Centralized Gender-Aware Arabic Wording & Neutral English Helper
// Eliminates slash-gender forms (e.g. المعلم / المعلمة, الطالب / الطالبة) across all UI labels,
// messages, reports, notices, PNG canvases, and PDF exports.
(function initTahfidhGenderTerms(root) {
  const TEACHER_GENDER_KEY = 'tahfidh_teacher_gender_v1';

  function normalizeGender(raw, fallback) {
    const fb = fallback === 'female' ? 'female' : (fallback === '' ? '' : 'male');
    if (raw == null) return fb;
    const s = String(raw).trim().toLowerCase();
    if (!s) return fb;
    if (
      s === 'female' || s === 'f' || s === 'woman' ||
      s === 'أنثى' || s === 'انثى' || s === 'معلمة' || s === 'طالبة' || s === 'أستاذة' || s === 'استاذة'
    ) {
      return 'female';
    }
    if (
      s === 'male' || s === 'm' || s === 'man' ||
      s === 'ذكر' || s === 'معلم' || s === 'طالب' || s === 'أستاذ' || s === 'استاذ'
    ) {
      return 'male';
    }
    return fb;
  }

  function normalizeGroupGender(raw, fallback) {
    const s = String(raw == null ? '' : raw).trim().toLowerCase();
    if (s === 'female' || s === 'girls' || s === 'طالبات' || s === 'إناث' || s === 'أنثى') return 'female';
    if (s === 'mixed' || s === 'both' || s === 'مختلط' || s === 'مختلطة' || s === 'الجميع') return 'mixed';
    if (s === 'male' || s === 'boys' || s === 'طلاب' || s === 'ذكور' || s === 'ذكر') return 'male';
    const fb = String(fallback || 'male').trim().toLowerCase();
    return (fb === 'female' || fb === 'mixed') ? fb : 'male';
  }

  function getSavedTeacherGenderRaw() {
    try {
      if (typeof root.getTeacherGenderPreference === 'function') {
        return root.getTeacherGenderPreference();
      }
      if (typeof localStorage !== 'undefined') {
        return normalizeGender(localStorage.getItem(TEACHER_GENDER_KEY), '');
      }
    } catch (_) {}
    return '';
  }

  function isTeacherGenderConfirmed() {
    const raw = getSavedTeacherGenderRaw();
    return raw === 'male' || raw === 'female';
  }

  function resolveTeacherGender(explicitGender, halaqah) {
    const exp = normalizeGender(explicitGender, '');
    if (exp) return exp;
    if (halaqah && halaqah.teacherGender) {
      const clsG = normalizeGender(halaqah.teacherGender, '');
      if (clsG) return clsG;
    }
    const saved = getSavedTeacherGenderRaw();
    if (saved) return saved;
    return 'male';
  }

  function resolveClassGroupGender(halaqah, explicitGroupGender) {
    const exp = String(explicitGroupGender || '').trim();
    if (exp) return normalizeGroupGender(exp, 'male');
    if (halaqah && halaqah.classStudentGender) {
      return normalizeGroupGender(halaqah.classStudentGender, resolveTeacherGender(null, halaqah));
    }
    return resolveTeacherGender(null, halaqah);
  }

  function resolveStudentGender(student, halaqah, explicitStudentGender) {
    const exp = normalizeGender(explicitStudentGender, '');
    if (exp) return exp;
    if (student && student.gender) {
      const sg = normalizeGender(student.gender, '');
      if (sg) return sg;
    }
    const grp = resolveClassGroupGender(halaqah);
    if (grp === 'female') return 'female';
    return 'male';
  }

  function getTeacherTerms(gender) {
    const g = normalizeGender(gender, 'male');
    if (g === 'female') {
      return {
        gender: 'female',
        role: 'المعلمة',
        roleIndef: 'معلمة',
        classRole: 'معلمة الحلقة',
        title: 'الأستاذة',
        nameLabel: 'اسم المعلمة',
        infoLabel: 'بيانات المعلمة',
        noteLabel: 'ملاحظة المعلمة',
        notesLabel: 'ملاحظات المعلمة',
        issuedByRole: 'صادر عن المعلمة',
        preparedByRole: 'إعداد المعلمة',
        preparedByHeader: 'إعداد / المعلمة',
        absence: 'اعتذار المعلمة',
        absenceNotice: 'إشعار اعتذار المعلمة',
        absenceNoticeOfficial: 'إشعار اعتذار رسمي عن حضور المعلمة',
        apologizesLine: 'تعتذر المعلمة عن عدم حضورها',
        returnDateLabel: 'تاريخ عودة المعلمة / استئناف الحلقة',
        assistant: 'مساعدة المعلمة',
        byRole: 'بواسطة المعلمة',
        compactLegend: 'ع.م = إشعار اعتذار المعلمة (معذور)',
        // Neutral English
        enRole: 'Teacher',
        enIssuedBy: 'Issued By',
        enPreparedBy: 'Prepared By',
        enNotesLabel: 'Teacher Notes',
        enAbsenceNotice: "Teacher's Absence Notice",
        enAbsenceCell: 'Teacher Absence',
        enReturnDateLabel: 'Classes Resume Date'
      };
    }
    return {
      gender: 'male',
      role: 'المعلم',
      roleIndef: 'معلم',
      classRole: 'معلم الحلقة',
      title: 'الأستاذ',
      nameLabel: 'اسم المعلم',
      infoLabel: 'بيانات المعلم',
      noteLabel: 'ملاحظة المعلم',
      notesLabel: 'ملاحظات المعلم',
      issuedByRole: 'صادر عن المعلم',
      preparedByRole: 'إعداد المعلم',
      preparedByHeader: 'إعداد / المعلم',
      absence: 'اعتذار المعلم',
      absenceNotice: 'إشعار اعتذار المعلم',
      absenceNoticeOfficial: 'إشعار اعتذار رسمي عن حضور المعلم',
      apologizesLine: 'يعتذر المعلم عن عدم حضوره',
      returnDateLabel: 'تاريخ عودة المعلم / استئناف الحلقة',
      assistant: 'مساعد المعلم',
      byRole: 'بواسطة المعلم',
      compactLegend: 'ع.م = إشعار اعتذار المعلم (معذور)',
      // Neutral English
      enRole: 'Teacher',
      enIssuedBy: 'Issued By',
      enPreparedBy: 'Prepared By',
      enNotesLabel: 'Teacher Notes',
      enAbsenceNotice: "Teacher's Absence Notice",
      enAbsenceCell: 'Teacher Absence',
      enReturnDateLabel: 'Classes Resume Date'
    };
  }

  function getSubstituteTerms(teacherGender, subGender) {
    const g = normalizeGender(subGender, normalizeGender(teacherGender, 'male'));
    if (g === 'female') {
      return {
        gender: 'female',
        indef: 'معلمة بديلة',
        def: 'المعلمة البديلة',
        nameLabel: 'اسم المعلمة البديلة',
        namePlaceholder: 'اكتب اسم المعلمة البديلة',
        assignedMode: 'تكليف معلمة بديلة',
        assignedAction: 'تعيين معلمة بديلة',
        willLead: 'ستقوم المعلمة البديلة',
        canRecord: 'لتتمكن المعلمة البديلة من تسجيل الحضور بشكل طبيعي.',
        defaultNote: 'ستتولى المعلمة البديلة متابعة الحلقة في هذا الموعد بإذن الله، ويرجى الالتزام بالحضور والمراجعة.',
        enRole: 'Substitute Teacher',
        enAssignedMode: 'Substitute Teacher Assigned'
      };
    }
    return {
      gender: 'male',
      indef: 'معلم بديل',
      def: 'المعلم البديل',
      nameLabel: 'اسم المعلم البديل',
      namePlaceholder: 'اكتب اسم المعلم البديل',
      assignedMode: 'تكليف معلم بديل',
      assignedAction: 'تعيين معلم بديل',
      willLead: 'سيقوم المعلم البديل',
      canRecord: 'ليتمكن المعلم البديل من تسجيل الحضور بشكل طبيعي.',
      defaultNote: 'سيتولى المعلم البديل متابعة الحلقة في هذا الموعد بإذن الله، ويرجى الالتزام بالحضور والمراجعة.',
      enRole: 'Substitute Teacher',
      enAssignedMode: 'Substitute Teacher Assigned'
    };
  }

  function getClassGroupTerms(groupGender) {
    const g = normalizeGroupGender(groupGender, 'male');
    if (g === 'female') {
      return {
        gender: 'female',
        students: 'الطالبات',
        studentsOfClass: 'طالبات الحلقة',
        excused: 'معذورات',
        excusedAcc: 'معذورات',
        absentAcc: 'غائبات',
        notMarkedAbsent: 'عدم احتساب الطالبات غائبات',
        excusedLine: 'الطالبات معذورات — لا يُحتسب غياب في سجل الحضور.',
        excusedShort: 'الطالبات معذورات ولا يُحتسب عليهن غياب.',
        excusedFullClause: 'وتُعدّ الطالبات معذورات دون احتساب غياب.',
        excusedDailyDesc: 'لم تُعقد الحلقة في هذا التاريخ، وتُعدّ الطالبات معذورات دون احتساب غياب أو التأثير على نسبة الحضور.',
        forStudents: 'للطالبات',
        forStudentsParents: 'للطالبات وأولياء الأمور',
        protectHint: 'يحمي نسبة حضور الطالبات ويُظهر إشعار الاعتذار بوضوح في التقرير الأسبوعي.',
        enStudents: 'Students',
        enExcusedLine: 'Students are excused — no absence will be recorded.'
      };
    }
    if (g === 'mixed') {
      return {
        gender: 'mixed',
        students: 'الطلاب والطالبات',
        studentsOfClass: 'طلاب وطالبات الحلقة',
        excused: 'معذورون',
        excusedAcc: 'معذورين',
        absentAcc: 'غائبين',
        notMarkedAbsent: 'عدم احتساب الطلاب والطالبات غائبين',
        excusedLine: 'الطلاب والطالبات معذورون — لا يُحتسب غياب في سجل الحضور.',
        excusedShort: 'الطلاب والطالبات معذورون ولا يُحتسب عليهم غياب.',
        excusedFullClause: 'ويُعدّ الطلاب والطالبات معذورين دون احتساب غياب.',
        excusedDailyDesc: 'لم تُعقد الحلقة في هذا التاريخ، ويُعدّ الطلاب والطالبات معذورين دون احتساب غياب أو التأثير على نسبة الحضور.',
        forStudents: 'للطلاب والطالبات',
        forStudentsParents: 'للطلاب والطالبات وأولياء الأمور',
        protectHint: 'يحمي نسبة حضور الطلاب والطالبات ويُظهر إشعار الاعتذار بوضوح في التقرير الأسبوعي.',
        enStudents: 'Students',
        enExcusedLine: 'Students are excused — no absence will be recorded.'
      };
    }
    return {
      gender: 'male',
      students: 'الطلاب',
      studentsOfClass: 'طلاب الحلقة',
      excused: 'معذورون',
      excusedAcc: 'معذورين',
      absentAcc: 'غائبين',
      notMarkedAbsent: 'عدم احتساب الطلاب غائبين',
      excusedLine: 'الطلاب معذورون — لا يُحتسب غياب في سجل الحضور.',
      excusedShort: 'الطلاب معذورون ولا يُحتسب عليهم غياب.',
      excusedFullClause: 'ويُعدّ الطلاب معذورين دون احتساب غياب.',
      excusedDailyDesc: 'لم تُعقد الحلقة في هذا التاريخ، ويُعدّ الطلاب معذورين دون احتساب غياب أو التأثير على نسبة الحضور.',
      forStudents: 'للطلاب',
      forStudentsParents: 'للطلاب وأولياء الأمور',
      protectHint: 'يحمي نسبة حضور الطلاب ويُظهر إشعار الاعتذار بوضوح في التقرير الأسبوعي.',
      enStudents: 'Students',
      enExcusedLine: 'Students are excused — no absence will be recorded.'
    };
  }

  function getStudentTerms(studentGender) {
    const g = normalizeGender(studentGender, 'male');
    if (g === 'female') {
      return {
        gender: 'female',
        label: 'الطالبة',
        indef: 'طالبة',
        nameLabel: 'اسم الطالبة',
        present: 'حاضرة',
        absent: 'غائبة',
        late: 'متأخرة',
        excused: 'معذورة',
        passed: 'ناجحة',
        failed: 'راسبة',
        passedExam: 'اجتازت الاختبار',
        failedExam: 'لم تجتز الاختبار',
        examResultTitle: 'نتيجة اختبار الطالبة',
        examResultPoss: 'نتيجة اختبارها',
        distinguished: 'متميزة',
        notTaken: 'لم تؤدِّ',
        recordedToday: 'تم تسجيلها اليوم',
        notRecordedToday: 'لم تُسجل اليوم',
        enLabel: 'Student',
        enNameLabel: 'Student Name',
        enPresent: 'Present',
        enAbsent: 'Absent',
        enLate: 'Late',
        enExcused: 'Excused',
        enPassed: 'Pass',
        enFailed: 'Fail'
      };
    }
    return {
      gender: 'male',
      label: 'الطالب',
      indef: 'طالب',
      nameLabel: 'اسم الطالب',
      present: 'حاضر',
      absent: 'غائب',
      late: 'متأخر',
      excused: 'معذور',
      passed: 'ناجح',
      failed: 'راسب',
      passedExam: 'اجتاز الاختبار',
      failedExam: 'لم يجتز الاختبار',
      examResultTitle: 'نتيجة اختبار الطالب',
      examResultPoss: 'نتيجة اختباره',
      distinguished: 'متميز',
      notTaken: 'لم يؤدِ',
      recordedToday: 'تم تسجيله اليوم',
      notRecordedToday: 'لم يُسجل اليوم',
      enLabel: 'Student',
      enNameLabel: 'Student Name',
      enPresent: 'Present',
      enAbsent: 'Absent',
      enLate: 'Late',
      enExcused: 'Excused',
      enPassed: 'Pass',
      enFailed: 'Fail'
    };
  }

  function formatWeeklyAbsenceLegend(teacherGender, groupGender, isAr) {
    if (!isAr) return "T.A. = Teacher's Absence Notice (Excused)";
    const tt = getTeacherTerms(teacherGender);
    const gt = getClassGroupTerms(groupGender || teacherGender);
    const excWord = gt.gender === 'female' ? 'معذورات' : 'معذور';
    return `ع.م = ${tt.absenceNotice} (${excWord})`;
  }

  function formatArabicRole(key, gender, extraGender) {
    const tt = getTeacherTerms(gender);
    const st = getSubstituteTerms(gender, extraGender);
    const gt = getClassGroupTerms(gender);
    const stu = getStudentTerms(gender);
    const map = {
      teacher: tt.role,
      classTeacher: tt.classRole,
      title: tt.title,
      teacherName: tt.nameLabel,
      teacherInfo: tt.infoLabel,
      teacherNote: tt.noteLabel,
      teacherNotes: tt.notesLabel,
      issuedByTeacher: tt.issuedByRole,
      preparedByTeacher: tt.preparedByRole,
      teacherAbsence: tt.absence,
      teacherAbsenceNotice: tt.absenceNotice,
      teacherAbsenceOfficial: tt.absenceNoticeOfficial,
      teacherApologizes: tt.apologizesLine,
      teacherReturnDate: tt.returnDateLabel,
      teacherAssistant: tt.assistant,
      substitute: st.indef,
      substituteDef: st.def,
      substituteAssigned: st.assignedMode,
      substituteWillLead: st.willLead,
      students: gt.students,
      studentsOfClass: gt.studentsOfClass,
      groupExcused: gt.excused,
      student: stu.label,
      studentName: stu.nameLabel,
      present: stu.present,
      absent: stu.absent,
      late: stu.late,
      excused: stu.excused,
      passedExam: stu.passedExam,
      examResultPoss: stu.examResultPoss,
      distinguished: stu.distinguished
    };
    return map[key] || tt.role;
  }

  const api = {
    TEACHER_GENDER_KEY,
    normalizeGender,
    normalizeGroupGender,
    getSavedTeacherGenderRaw,
    isTeacherGenderConfirmed,
    resolveTeacherGender,
    resolveClassGroupGender,
    resolveStudentGender,
    getTeacherTerms,
    getSubstituteTerms,
    getClassGroupTerms,
    getStudentTerms,
    formatWeeklyAbsenceLegend,
    formatArabicRole
  };

  root.TahfidhGenderTerms = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
