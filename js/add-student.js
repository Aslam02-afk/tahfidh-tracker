// js/add-student.js
(function () {
  const studentId = getQueryParam("studentId");
  const classId   = getQueryParam("classId");
  const isEdit    = !!studentId;

  var studentPhotoBase64 = '';

  function syncStudentPhotoPreview(src) {
    var img = qs('studentPhotoPreview');
    var ph = qs('studentPhotoPlaceholder');
    if (src) {
      if (img) { img.src = src; img.style.display = 'block'; }
      if (ph) ph.style.display = 'none';
    } else {
      if (img) { img.src = ''; img.style.display = 'none'; }
      if (ph) ph.style.display = 'inline-flex';
    }
  }

  window.selectStudentGender = function(val) {
    qs('gender').value = val === 'female' ? 'أنثى' : 'ذكر';
    var maleBtn = qs('genderMale');
    var femaleBtn = qs('genderFemale');
    if (maleBtn) {
      maleBtn.className = 'btn ' + (val === 'male' ? 'btn-primary' : 'btn-secondary');
      maleBtn.style.background = '';
      maleBtn.style.color = '';
      maleBtn.style.borderColor = '';
    }
    if (femaleBtn) {
      femaleBtn.className = 'btn ' + (val === 'female' ? 'btn-female' : 'btn-secondary');
      femaleBtn.style.background = '';
      femaleBtn.style.color = '';
      femaleBtn.style.borderColor = '';
    }
    window.onGenderChange(qs('gender').value);
  };

  window.onGenderChange = function(val) {
    if (!studentPhotoBase64) {
      syncStudentPhotoPreview('');
    }
  };

  window.handleStudentPhoto = function(input) {
    const file = input.files[0];
    if (!file) return;
    compressImageFile(file, 256, 0.75)
      .then(function(dataUrl) {
        studentPhotoBase64 = dataUrl;
        syncStudentPhotoPreview(studentPhotoBase64);
        qs('studentPhotoClearBtn').style.display = 'block';
      })
      .catch(function() {
        showToast(getLang() === 'ar' ? 'تعذّر قراءة الصورة. يرجى اختيار صورة صالحة.' : 'Could not read image. Please choose a valid image file.', 'warn');
        input.value = '';
      });
  };

  window.clearStudentPhoto = function() {
    studentPhotoBase64 = '';
    syncStudentPhotoPreview('');
    qs('studentPhotoClearBtn').style.display = 'none';
    qs('studentPhotoInput').value = '';
  };

  const existingStudent = isEdit ? getStudentById(studentId) : null;
  const effectiveClassId = classId || (existingStudent ? existingStudent.classId : '');

  // ── Show fee section if class has fees enabled ────────────────────────────
  const halaqah = getHalaqahById(effectiveClassId);

  // ── Conditional Student Juz Order (only when class.juzOrder === 'both' AND track is Tahfidh/Muraja'ah) ──
  function syncStudentJuzOrderVisibility() {
    const wrapEl = qs('studentJuzOrderWrap');
    const courseEl = qs('course');
    if (!wrapEl || !courseEl) return;
    const show = typeof shouldShowStudentJuzOrder === 'function'
      ? shouldShowStudentJuzOrder(courseEl.value, halaqah)
      : false;
    wrapEl.style.display = show ? 'block' : 'none';
  }

  if (qs('course')) {
    qs('course').addEventListener('change', syncStudentJuzOrderVisibility);
  }
  if (halaqah && halaqah.feesEnabled) {
    qs('studentFeeSection').style.display = 'block';
    // Show currency label
    if (halaqah.feeCurrency) {
      qs('feeCurrencyLabel').textContent = halaqah.feeCurrency;
    }
    // Show fee period in label
    const periodMap = {
      monthly: t('feeMonthly'),
      weekly: t('feeWeekly'),
      term: t('feeTerm'),
      custom: t('feeCustom')
    };
    if (halaqah.feePeriod) {
      const pLbl = periodMap[halaqah.feePeriod] || halaqah.feePeriod;
      qs('feeAmountLabel').textContent = getLang() === 'en'
        ? `Fee Amount (${pLbl})`
        : `مبلغ الرسوم (${pLbl})`;
    }
    // Default start month to current local month
    if (!isEdit) {
      qs('feeStartMonth').value = localMonthStr();
    }
  }

  qs("lastSurahWrap").innerHTML = surahSelect("lastSurah", "");

  if (!isEdit && halaqah) {
    const grp = typeof TahfidhGenderTerms !== 'undefined' && TahfidhGenderTerms && typeof TahfidhGenderTerms.resolveClassGroupGender === 'function'
      ? TahfidhGenderTerms.resolveClassGroupGender(halaqah)
      : (halaqah.classStudentGender || halaqah.teacherGender || 'male');
    if (grp === 'female') selectStudentGender('female');
    else selectStudentGender('male');
  }

  if (isEdit) {
    const s = existingStudent;
    if (s) {
      qs("pageTitle").textContent   = t('editStudentTitle');
      qs("studentName").value       = s.name;
      selectStudentGender((s.gender === 'أنثى' || s.gender === 'Female') ? 'female' : 'male');
      qs("course").value            = s.course      || "hifdh";
      if (qs("studentJuzOrder")) {
        qs("studentJuzOrder").value = typeof normalizeStudentJuzOrder === 'function'
          ? normalizeStudentJuzOrder(s.juzOrder)
          : (s.juzOrder === 'reverse' ? 'reverse' : 'standard');
      }
      qs("phone").value             = s.phone       || "";
      qs("lastSurah").value         = s.lastSurah   || "";
      qs("examJuz").value           = s.examJuz != null ? s.examJuz : "";
      qs("examPercent").value       = s.examPercent != null ? s.examPercent : "";
      qs("examNotes").value         = s.examNotes   || "";
      qs("notes").value             = s.notes       || "";
      qs("btnDelete").style.display = "block";
      if (safePhotoUrl(s.studentPhoto)) {
        studentPhotoBase64 = safePhotoUrl(s.studentPhoto);
        syncStudentPhotoPreview(studentPhotoBase64);
        qs('studentPhotoClearBtn').style.display = 'block';
      } else if (typeof TahfidhPhotoStore !== 'undefined' && TahfidhPhotoStore && TahfidhPhotoStore.isIdbRef(s.studentPhoto)) {
        syncStudentPhotoPreview('');
        TahfidhPhotoStore.getPhoto(s.studentPhoto).then(function(url) {
          if (url && !studentPhotoBase64) {
            studentPhotoBase64 = url;
            syncStudentPhotoPreview(url);
            qs('studentPhotoClearBtn').style.display = 'block';
          }
        });
      } else {
        syncStudentPhotoPreview('');
      }
      // Load fee fields
      if (halaqah && halaqah.feesEnabled) {
        if (s.feeStartMonth) qs('feeStartMonth').value = s.feeStartMonth;
        if (s.feeAmount != null) qs('feeAmount').value = s.feeAmount;
      }
    }
  }

  syncStudentJuzOrderVisibility();

  qs("btnSave").onclick = () => {
    const name = qs("studentName").value.trim();
    if (!name) { showToast(t('enterStudentName'), 'warn'); qs("studentName").focus(); return; }

    const examJuzVal     = qs("examJuz").value.trim();
    const examPercentVal = qs("examPercent").value.trim();
    const selectedCourse = qs("course").value;
    const prevStudent    = isEdit ? (getStudentById(studentId) || {}) : {};
    const askStudentJuz  = typeof shouldShowStudentJuzOrder === 'function'
      ? shouldShowStudentJuzOrder(selectedCourse, halaqah)
      : false;
    const studentJuzOrderVal = askStudentJuz && qs("studentJuzOrder")
      ? (typeof normalizeStudentJuzOrder === 'function' ? normalizeStudentJuzOrder(qs("studentJuzOrder").value) : qs("studentJuzOrder").value)
      : (prevStudent.juzOrder || undefined);

    // Fee fields (preserve existing values if editing without fee section visible)
    const hasFees       = !!(halaqah && halaqah.feesEnabled);
    const feeStartMonth = hasFees ? (qs('feeStartMonth').value || '') : (prevStudent.feeStartMonth || '');
    const feeAmountVal  = hasFees ? qs('feeAmount').value.trim() : '';
    const feeAmount     = hasFees
      ? (feeAmountVal !== "" ? Number(feeAmountVal) : null)
      : (prevStudent.feeAmount != null ? prevStudent.feeAmount : null);

    const student = isEdit
      ? Object.assign(prevStudent, {
          name,
          gender:        qs("gender").value,
          course:        selectedCourse,
          juzOrder:      studentJuzOrderVal,
          phone:         qs("phone").value.trim(),
          lastSurah:     qs("lastSurah").value,
          examJuz:       examJuzVal !== "" ? Number(examJuzVal) : null,
          examPercent:   examPercentVal !== "" ? Number(examPercentVal) : null,
          examNotes:     qs("examNotes").value.trim(),
          notes:         qs("notes").value.trim(),
          studentPhoto:  safePhotoUrl(studentPhotoBase64) || '',
          feeStartMonth: feeStartMonth,
          feeAmount:     feeAmount,
        })
      : {
          id:            uid(),
          classId:       effectiveClassId,
          createdAt:     localDateStr(),
          name,
          gender:        qs("gender").value,
          course:        selectedCourse,
          juzOrder:      studentJuzOrderVal,
          phone:         qs("phone").value.trim(),
          lastSurah:     qs("lastSurah").value,
          examJuz:       examJuzVal !== "" ? Number(examJuzVal) : null,
          examPercent:   examPercentVal !== "" ? Number(examPercentVal) : null,
          examNotes:     qs("examNotes").value.trim(),
          notes:         qs("notes").value.trim(),
          studentPhoto:  safePhotoUrl(studentPhotoBase64) || '',
          absences:      0,
          late:          0,
          starred:       false,
          attendance:    {},
          feeStartMonth: feeStartMonth,
          feeAmount:     feeAmount,
          feePayments:   [],
          exams:         [],
          lessons:       [],
        };

    if (!saveStudent(student)) return;
    location.href = `class.html?classId=${encodeURIComponent(student.classId)}`;
  };

  qs("btnDelete").onclick = async () => {
    const s = getStudentById(studentId);
    const isAr = getLang() !== 'en';
    const ok = await showConfirm(t('confirmDeleteStudentFull').replace('$1', s ? s.name : ''), {
      title: isAr ? 'حذف الطالب' : 'Delete Student',
      confirmText: isAr ? 'حذف' : 'Delete',
      cancelText: isAr ? 'إلغاء' : 'Cancel',
      danger: true
    });
    if (ok) {
      deleteStudent(studentId);
      const targetClassId = (s && s.classId) || effectiveClassId;
      location.href = targetClassId ? `class.html?classId=${encodeURIComponent(targetClassId)}` : 'index.html';
    }
  };
})();