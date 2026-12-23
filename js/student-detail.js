// js/student-detail.js — Student Profile, Exam Record Tab, Weekly/Monthly Exam Badges & Export Integration
(function () {
  const classId   = getQueryParam('classId');
  const studentId = getQueryParam('studentId');

  function iconSvg(name, opts) {
    return typeof ttIcon === 'function' ? ttIcon(name, opts) : '';
  }

  // ── Mark / unmark report as sent ─────────────────────────────────────────
  window.markReportSent = function(type, targetStudentId) {
    const sid = String(targetStudentId || studentId || '').trim();
    if (!sid || !type) return;
    if (typeof markReportSentStatus === 'function') {
      markReportSentStatus(sid, type);
    } else {
      const data    = dbLoad();
      const student = data.students.find(s => String(s.id).trim() === sid);
      if (!student) return;
      const today = localDateStr();
      if (type === 'weekly')  student.lastWeeklyReport  = today;
      if (type === 'monthly') student.lastMonthlyReport = today;
      saveStudent(student);
    }
    renderDetail();
  };

  window.showTab = function(name) {
    ['overview', 'records', 'exams', 'progress'].forEach(function(tab) {
      var content = document.getElementById('tab-' + tab);
      var btn     = document.getElementById('tabBtn-' + tab);
      if (content) content.style.display = tab === name ? '' : 'none';
      if (btn) {
        btn.style.color        = tab === name ? 'var(--primary)' : 'var(--text-muted)';
        btn.style.borderBottom = tab === name ? '2px solid var(--primary)' : '2px solid transparent';
      }
    });
  };

  function attBadge(att) {
    if (att === 'teacher_absent') {
      return `<span style="background:#F8F5EC; color:#132B47; border:1px solid rgba(212,175,74,0.6); padding:3px 10px; border-radius:6px; font-size:0.78rem; font-weight:800;">${escapeHtml(t('teacherAbsenceCellLabel'))}</span>`;
    }
    var bg    = att === 'absent'  ? '#FEE2E2' : att === 'late' ? '#FEF3C7' : att === 'excused' ? '#EFF6FF' : att === 'present' ? '#F0FDF4' : 'var(--bg)';
    var color = att === 'absent'  ? '#B91C1C' : att === 'late' ? '#B45309' : att === 'excused' ? '#1D4ED8' : att === 'present' ? '#15803D' : 'var(--text)';
    var text  = att === 'absent'  ? t('absent') : att === 'late' ? t('lateLabel') : att === 'excused' ? t('excused') : att === 'present' ? t('present') : '—';
    return `<span style="background:${bg}; color:${color}; padding:3px 10px; border-radius:6px; font-size:0.78rem; font-weight:700;">${text}</span>`;
  }

  function getWeekStartStr() {
    const d   = new Date();
    const day = d.getDay();
    const diff = (day >= 6) ? 0 : day + 1;
    const s = new Date(d);
    s.setDate(d.getDate() - diff);
    return localDateStr(s);
  }

  function getGradeStyle(exam) {
    if (window.TahfidhExam && typeof exam.percentage === 'number') {
      return window.TahfidhExam.getExamGrade(exam.percentage);
    }
    return { color: '#047857', bg: '#D1FAE5', letter: exam.gradeLetter || '', ar: exam.gradeAr || '', en: exam.gradeEn || '' };
  }

  function getExamScopeText(examObj, isAr, fallbackExams, studentObj, classObj) {
    if (!examObj) return '—';
    let target = examObj;
    if ((!target.juzList || !target.juzList.length) && target._examId && Array.isArray(fallbackExams)) {
      const matched = fallbackExams.find(x => x.id === target._examId);
      if (matched) target = matched;
    }
    const st = studentObj || (typeof getStudentById === 'function' ? getStudentById(studentId) : null);
    const cls = classObj || (typeof getHalaqahById === 'function' ? getHalaqahById(classId || (st && st.classId)) : null);
    const order = typeof getEffectiveJuzOrder === 'function' ? getEffectiveJuzOrder(st, cls) : 'standard';
    if (window.TahfidhExam && typeof window.TahfidhExam.getExamDisplayScope === 'function') {
      return window.TahfidhExam.getExamDisplayScope(target, isAr, order);
    }
    return target.scopeLabel || '—';
  }

  function renderPeriodExamHighlight(exams, label, isAr) {
    if (!exams.length) return '';
    return `
      <div style="background:rgba(183,144,46,0.12); border:1px solid rgba(183,144,46,0.4); border-radius:12px; padding:10px 12px; margin-bottom:8px;">
        <div style="font-size:0.78rem; font-weight:800; color:var(--primary); margin-bottom:6px; display:flex; align-items:center; gap:6px;">${iconSvg('trophy', { size: 15 })}<span>${escapeHtml(label)}</span></div>
        ${exams.map(ex => {
          const g = getGradeStyle(ex);
          const gTxt = window.TahfidhExam ? window.TahfidhExam.formatGradeBadgeText(g, isAr) : (isAr ? ex.gradeAr : ex.gradeEn);
          return `
            <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap; padding:4px 0;">
              <span style="font-size:0.84rem; font-weight:800;">${escapeHtml(getExamScopeText(ex, isAr))}</span>
              <span class="exam-grade-pill" style="background:${g.bg}; color:${g.color};">
                ${escapeHtml(ex.percentage)}% · ${escapeHtml(gTxt)}
              </span>
            </div>`;
        }).join('')}
      </div>`;
  }

  function getReportStatusBadge(student) {
    const weeklyInfo  = typeof getReportSentStatus === 'function' ? getReportSentStatus(student.id, 'weekly', { student }) : null;
    const monthlyInfo = typeof getReportSentStatus === 'function' ? getReportSentStatus(student.id, 'monthly', { student }) : null;
    const isAr        = getLang() === 'ar';
    const locale      = isAr ? 'ar-SA' : 'en-US';

    if (!weeklyInfo && !monthlyInfo) return '';

    const fmtSentDate = (isoOrYmd) => {
      if (!isoOrYmd) return '';
      const d = new Date(isoOrYmd.length === 10 ? (isoOrYmd + 'T00:00:00') : isoOrYmd);
      if (Number.isNaN(d.getTime())) return '';
      return d.toLocaleDateString(locale, { weekday: 'short', month: 'short', day: 'numeric' });
    };

    let badges = '';
    if (weeklyInfo) {
      const dateTxt = fmtSentDate(weeklyInfo.sentAt);
      badges += `
        <div class="report-sent-banner report-sent-banner--weekly">
          <div style="display:flex; align-items:center; gap:8px; flex:1; min-width:0;">
            ${iconSvg('check-circle', { size: 18 })}
            <div>
              <div class="report-sent-banner-title">${escapeHtml(isAr ? 'تم إرسال التقرير الأسبوعي' : 'Weekly report sent')}</div>
              ${dateTxt ? `<div class="report-sent-banner-sub">${escapeHtml(dateTxt)}</div>` : ''}
            </div>
          </div>
          <button type="button" class="btn btn-secondary report-unmark-btn" data-action="unmark-report" data-report-type="weekly" aria-label="${escapeHtml(t('unmarkReportSentBtn'))}">
            ${escapeHtml(t('unmarkReportSentBtn'))}
          </button>
        </div>`;
    }
    if (monthlyInfo) {
      const dateTxt = fmtSentDate(monthlyInfo.sentAt);
      badges += `
        <div class="report-sent-banner report-sent-banner--monthly">
          <div style="display:flex; align-items:center; gap:8px; flex:1; min-width:0;">
            ${iconSvg('check-circle', { size: 18 })}
            <div>
              <div class="report-sent-banner-title">${escapeHtml(isAr ? 'تم إرسال التقرير الشهري' : 'Monthly report sent')}</div>
              ${dateTxt ? `<div class="report-sent-banner-sub">${escapeHtml(dateTxt)}</div>` : ''}
            </div>
          </div>
          <button type="button" class="btn btn-secondary report-unmark-btn" data-action="unmark-report" data-report-type="monthly" aria-label="${escapeHtml(t('unmarkReportSentBtn'))}">
            ${escapeHtml(t('unmarkReportSentBtn'))}
          </button>
        </div>`;
    }
    return badges;
  }

  function renderDetail() {
    if (classId && typeof finalizeAutoAbsences === 'function') {
      finalizeAutoAbsences(classId);
    }
    const data      = dbLoad();
    const student   = data.students.find(s => s.id === studentId);
    const halaqah   = data.halaqah.find(h => h.id === classId);
    const container = qs('studentDetailContainer');
    if (!container) return;
    if (!student) {
      const isArMissing = getLang() !== 'en';
      const backHref = classId ? `class.html?classId=${encodeURIComponent(classId)}` : 'index.html';
      container.innerHTML = `
        <section class="card" style="text-align:center; padding:2rem;">
          <div style="font-size:1.05rem; font-weight:900; margin-bottom:8px;">${escapeHtml(isArMissing ? 'الطالب غير موجود' : 'Student Not Found')}</div>
          <div style="font-size:0.84rem; color:var(--text-muted); margin-bottom:14px;">${escapeHtml(isArMissing ? 'ربما تم حذف هذا الطالب أو أن الرابط غير صالح.' : 'This student may have been deleted or the link is invalid.')}</div>
          <button type="button" class="btn btn-primary" onclick="location.href='${backHref}'">${escapeHtml(isArMissing ? 'العودة' : 'Go Back')}</button>
        </section>`;
      return;
    }

    const course  = student.course || 'hifdh';
    const locale  = getLang() === 'en' ? 'en-US' : 'ar-SA';
    const isAr    = getLang() === 'ar';
    const courseKey = course === 'talqin' ? 'courseTalqin' : course === 'murajaah' ? 'courseMurajaah' : course === 'tilawah' ? 'courseTilawah' : course === 'qaida' ? 'courseQaida' : 'courseHifdh';

    const allRecords = data.records
      .filter(r => r.studentId === studentId)
      .sort((a, b) => b.date.localeCompare(a.date));

    const allExams   = typeof getStudentExams === 'function' ? getStudentExams(studentId) : [];
    const today      = localDateStr();
    const weekStart  = getWeekStartStr();
    const monthStart = today.slice(0, 7) + '-01';
    const weekExams  = allExams.filter(e => e.date >= weekStart && e.date <= today);
    const monthExams = allExams.filter(e => e.date >= monthStart && e.date <= today);

    // --- Header card ---
    const studentIconSrc   = (student.gender === 'أنثى' || student.gender === 'Female') ? 'icons/female teacher icon.svg' : 'icons/male teacher icon.svg';
    const validPhoto       = safePhotoUrl(student.studentPhoto);
    const isIdbPhoto       = typeof TahfidhPhotoStore !== 'undefined' && TahfidhPhotoStore && TahfidhPhotoStore.isIdbRef(student.studentPhoto);
    const headerPhotoSrc   = validPhoto || studentIconSrc;
    const loadedHeaderStyle   = 'width:72px; height:72px; border-radius:50%; object-fit:cover; border:3px solid rgba(255,255,255,0.5); margin-bottom:10px;';
    const fallbackHeaderStyle = 'width:72px; height:72px; border-radius:50%; border:3px solid rgba(255,255,255,0.5); padding:14px; background:rgba(255,255,255,0.15); margin-bottom:10px;';
    const headerPhotoStyle = validPhoto ? loadedHeaderStyle : fallbackHeaderStyle;
    const headerPhotoRefAttr = isIdbPhoto && !validPhoto
      ? ` data-photo-ref="${escapeHtml(student.studentPhoto)}" data-photo-style-loaded="${escapeHtml(loadedHeaderStyle)}"`
      : '';

    let html = `
      <section class="card" style="background:var(--grad-navy-primary); color:#fff; border:1px solid rgba(183,144,46,0.35); text-align:center;">
        <img src="${headerPhotoSrc}" alt="" style="${headerPhotoStyle}"${headerPhotoRefAttr}>
        <div style="font-size:1.4rem; font-weight:900;">${escapeHtml(student.name)}</div>
        <div style="opacity:0.85; font-size:0.85rem; margin-top:4px;">
          ${halaqah ? escapeHtml(halaqah.name) : ''} ${halaqah && halaqah.teacher ? '— ' + escapeHtml(halaqah.teacher) : ''}
        </div>
        <div style="margin-top:6px;">
          <span style="background:rgba(255,255,255,0.2); padding:3px 12px; border-radius:8px; font-size:0.8rem;">${escapeHtml(t(courseKey))}</span>
        </div>
        <div style="display:flex; gap:8px; justify-content:center; flex-wrap:wrap; margin-top:14px;">
          <button type="button" class="btn btn-success" style="padding:0.65rem 1.35rem; font-size:0.9rem; display:inline-flex; align-items:center; gap:6px;"
            data-action="take-record">
            <img src="icons/file icon.svg" style="width:17px; height:17px; filter:brightness(0) invert(1);" alt="">
            ${escapeHtml(t('takeRecord'))}
          </button>
          <button type="button" class="btn btn-secondary" style="padding:0.65rem 1.15rem; font-size:0.9rem; display:inline-flex; align-items:center; gap:6px; background:rgba(255,255,255,0.16); color:#fff; border-color:rgba(255,255,255,0.35);"
            data-action="add-exam">
            ${iconSvg('trophy', { size: 17 })}
            <span>${escapeHtml(isAr ? 'تسجيل اختبار' : 'New Exam')}</span>
          </button>
        </div>
      </section>`;

    // --- 4-Tab Bar (Overview / Records / Exams / Progress) ---
    html += `
      <div style="display:flex; background:var(--card-bg); border-bottom:2px solid var(--border); margin-bottom:4px; overflow-x:auto;">
        <button id="tabBtn-overview" onclick="showTab('overview')"
          style="flex:1; min-width:74px; padding:0.7rem 0.35rem; border:none; background:none; font-weight:700; font-size:0.8rem; cursor:pointer; color:var(--primary); border-bottom:2px solid var(--primary); margin-bottom:-2px; display:flex; align-items:center; justify-content:center; gap:4px; white-space:nowrap;">
          <img src="icons/user icon.svg" style="width:15px; height:15px;" alt="">
          <span>${escapeHtml(t('tabOverview'))}</span>
        </button>
        <button id="tabBtn-records" onclick="showTab('records')"
          style="flex:1; min-width:74px; padding:0.7rem 0.35rem; border:none; background:none; font-weight:700; font-size:0.8rem; cursor:pointer; color:var(--text-muted); border-bottom:2px solid transparent; margin-bottom:-2px; display:flex; align-items:center; justify-content:center; gap:4px; white-space:nowrap;">
          <img src="icons/history icon.svg" style="width:15px; height:15px;" alt="">
          <span>${escapeHtml(t('tabRecords'))}</span>
        </button>
        <button id="tabBtn-exams" onclick="showTab('exams')"
          style="flex:1; min-width:74px; padding:0.7rem 0.35rem; border:none; background:none; font-weight:700; font-size:0.8rem; cursor:pointer; color:var(--text-muted); border-bottom:2px solid transparent; margin-bottom:-2px; display:flex; align-items:center; justify-content:center; gap:4px; white-space:nowrap;">
          <img src="icons/certificate icon.svg" style="width:15px; height:15px;" alt="">
          <span>${escapeHtml(t('tabExams'))}${allExams.length ? ' (' + allExams.length + ')' : ''}</span>
        </button>
        <button id="tabBtn-progress" onclick="showTab('progress')"
          style="flex:1; min-width:74px; padding:0.7rem 0.35rem; border:none; background:none; font-weight:700; font-size:0.8rem; cursor:pointer; color:var(--text-muted); border-bottom:2px solid transparent; margin-bottom:-2px; display:flex; align-items:center; justify-content:center; gap:4px; white-space:nowrap;">
          <img src="icons/chart icon.svg" style="width:15px; height:15px;" alt="">
          <span>${escapeHtml(t('tabProgress'))}</span>
        </button>
      </div>`;

    // ========================
    // OVERVIEW TAB
    // ========================
    let ov = '';

    // Weekly / Monthly Exam Indicators
    if (weekExams.length || monthExams.length) {
      ov += `<section class="card">
        ${weekExams.length ? renderPeriodExamHighlight(weekExams, isAr ? 'اختبار هذا الأسبوع' : "This Week's Exam", isAr) : ''}
        ${monthExams.length && monthExams.length !== weekExams.length ? renderPeriodExamHighlight(monthExams, isAr ? 'اختبارات هذا الشهر' : "This Month's Exams", isAr) : ''}
      </section>`;
    }

    ov += `
      <section class="card">
        <h3 style="margin-bottom:10px; font-size:1rem;">${escapeHtml(t('studentInfo'))}</h3>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; font-size:0.88rem;">
          <div style="background:var(--surface-subtle); border:1px solid var(--color-border-subtle); padding:10px; border-radius:10px;">
            <div style="color:var(--text-muted); font-size:0.78rem;">${escapeHtml(t('gender'))}</div>
            <div style="font-weight:700; margin-top:2px; ${(student.gender === 'أنثى' || student.gender === 'Female') ? 'color:#FF5C77;' : ''}">${escapeHtml(student.gender || t('male'))}</div>
          </div>
          <div style="background:var(--surface-subtle); border:1px solid var(--color-border-subtle); padding:10px; border-radius:10px;">
            <div style="color:var(--text-muted); font-size:0.78rem;">${escapeHtml(t('phoneLabel'))}</div>
            <div style="font-weight:700; margin-top:2px;">${escapeHtml(student.phone || t('noPhone'))}</div>
          </div>
          <div style="background:var(--surface-subtle); border:1px solid var(--color-border-subtle); padding:10px; border-radius:10px;">
            <div style="color:var(--text-muted); font-size:0.78rem;">${escapeHtml(t('lastSurahLabel'))}</div>
            <div style="font-weight:700; margin-top:2px;">${escapeHtml(student.lastSurah || t('noLastSurah'))}</div>
          </div>
          <div style="background:var(--surface-subtle); border:1px solid var(--color-border-subtle); padding:10px; border-radius:10px;">
            <div style="color:var(--text-muted); font-size:0.78rem;">${escapeHtml(t('notesLabel'))}</div>
            <div style="font-weight:700; margin-top:2px;">${escapeHtml(student.notes || t('noNotes'))}</div>
          </div>
        </div>
      </section>`;

    const attSummary    = typeof computeAttendanceSummary === 'function' ? computeAttendanceSummary(allRecords) : null;
    const ovAbsentCount = attSummary ? attSummary.absentCount : allRecords.filter(r => r.attendance === 'absent').length;
    const ovLateCount   = attSummary ? attSummary.lateCount   : allRecords.filter(r => r.attendance === 'late').length;

    ov += `
      <section class="card">
        <h3 style="margin-bottom:10px; font-size:1rem;">${escapeHtml(t('attendanceSummary'))}</h3>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; font-size:0.88rem;">
          <div style="background:#FEE2E2; padding:12px; border-radius:10px; text-align:center;">
            <div style="font-size:1.4rem; font-weight:900; color:#DC2626;">${ovAbsentCount}</div>
            <div style="color:#DC2626; font-size:0.78rem; margin-top:2px;">${escapeHtml(t('totalAbsences'))}</div>
          </div>
          <div style="background:#FEF3C7; padding:12px; border-radius:10px; text-align:center;">
            <div style="font-size:1.4rem; font-weight:900; color:#D97706;">${ovLateCount}</div>
            <div style="color:#D97706; font-size:0.78rem; margin-top:2px;">${escapeHtml(t('totalLate'))}</div>
          </div>
        </div>
      </section>`;

    // Report & Export Actions
    const reportStatus = getReportStatusBadge(student);

    ov += `
      <section class="card">
        ${reportStatus}
        <button type="button" class="btn btn-primary btn-full" style="margin-bottom:8px; padding:0.85rem; font-size:0.98rem; display:flex; align-items:center; justify-content:center; gap:8px;"
          data-action="open-export-modal">
          <img src="icons/share icon.svg" style="width:19px; height:19px; filter:brightness(0) invert(1);" alt="">
          ${escapeHtml(t('shareExportRecord'))}
        </button>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-bottom:8px;">
          <button type="button" class="btn btn-secondary" style="padding:0.75rem 0.5rem; font-size:0.84rem;" data-action="weekly-report">
            ${escapeHtml(t('sendWeeklyReport'))}
          </button>
          <button type="button" class="btn btn-secondary" style="padding:0.75rem 0.5rem; font-size:0.84rem;" data-action="monthly-report">
            ${escapeHtml(t('sendMonthlyReport'))}
          </button>
        </div>
        <button type="button" class="btn btn-secondary btn-full" style="margin-bottom:8px; padding:0.82rem; font-size:0.95rem; display:flex; align-items:center; justify-content:center; gap:8px;"
          data-action="edit-student">
          ${iconSvg('edit', { size: 18 })}
          <span>${escapeHtml(t('editStudent'))}</span>
        </button>
        <button type="button" class="btn btn-secondary btn-full" style="margin-bottom:8px; padding:0.82rem; font-size:0.95rem; display:flex; align-items:center; justify-content:center; gap:8px;"
          data-action="open-fees">
          ${iconSvg('receipt', { size: 18 })}
          <span>${escapeHtml(t('feesRecordBtn'))}</span>
        </button>
      </section>

      <div class="standalone-action-wrap">
        <button type="button" class="btn btn-danger-soft btn-full" style="padding:0.8rem; font-size:0.92rem; font-weight:800; display:flex; align-items:center; justify-content:center; gap:8px;"
          data-action="delete-student">
          ${iconSvg('trash', { size: 18 })}
          <span>${escapeHtml(t('deleteStudent') || (isAr ? 'حذف الطالب' : 'Delete Student'))}</span>
        </button>
      </div>`;

    // ========================
    // RECORDS TAB (Tahfidh + Exam + Custom Dars timeline)
    // ========================
    let rec = '';

    if (allRecords.length === 0) {
      rec = `<section class="card"><div style="text-align:center; color:var(--text-muted); padding:2rem; font-size:0.88rem;">${escapeHtml(t('noRecordsYet'))}</div></section>`;
    } else {
      allRecords.forEach(r => {
        const dayName = new Date(r.date + 'T00:00:00').toLocaleDateString(locale, { weekday: 'long', calendar: 'gregory' });
        const dateStr = new Date(r.date + 'T00:00:00').toLocaleDateString(locale, { year: 'numeric', month: 'short', day: 'numeric', calendar: 'gregory' });
        const hijriStr = typeof formatHijriDate === 'function' ? formatHijriDate(r.date, { lang: isAr ? 'ar' : 'en' }) : '';
        const isTaRec = (r.attendance === 'teacher_absent' || r.status === 'teacher_absent');
        const isAway  = (r.attendance === 'absent' || r.attendance === 'excused' || isTaRec);
        let sessionBadge = '';
        let body = '';

        if (isTaRec) {
          const formalTxt = (window.TahfidhTeacherAbsence && typeof window.TahfidhTeacherAbsence.formatWeeklyAbsenceNote === 'function')
            ? window.TahfidhTeacherAbsence.formatWeeklyAbsenceNote(r.date, isAr)
            : t('teacherAbsenceDailyDesc');
          body += `<div style="color:var(--text-muted); font-size:0.82rem;">${escapeHtml(formalTxt)}</div>`;
        } else if (!isAway && r.sessionType === 'exam' && (r.examSummary || r.examMode === 'topic')) {
          const ex = Object.assign(
            {
              _examId: r.examId,
              examMode: r.examMode,
              topics: r.topics,
              percentage: r.percentage,
              gradeAr: r.grade && r.grade.ar,
              gradeEn: r.grade && r.grade.en,
              gradeLetter: r.grade && r.grade.letter
            },
            r.examSummary || {}
          );
          const g = getGradeStyle(ex);
          const gTxt = window.TahfidhExam ? window.TahfidhExam.formatGradeBadgeText(g, isAr) : (isAr ? ex.gradeAr : ex.gradeEn);
          const isTopic = ex.examMode === 'topic' || ex.scopeMode === 'topic';
          const topicDisplay = isTopic
            ? (ex.topics || ex.scopeLabel || (isAr ? 'اختبار موضوعي' : 'Topic Exam'))
            : getExamScopeText(ex, isAr, allExams);
          sessionBadge = `<span class="session-badge-exam">${iconSvg('trophy', { size: 13 })} ${escapeHtml(isAr ? 'اختبار' : 'Exam')}</span>`;
          body += `<div style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap;">
            <div>${isTopic ? `<span style="color:var(--text-muted); font-size:0.78rem;">${escapeHtml(t('examinedTopicsLabel'))}:</span> ` : ''}<b>${escapeHtml(topicDisplay)}</b></div>
            <span class="exam-grade-pill" style="background:${g.bg}; color:${g.color};">${escapeHtml(ex.percentage)}% · ${escapeHtml(gTxt)}</span>
          </div>`;
        } else if (!isAway && (r.sessionType === 'dars' || r.sessionType === 'lecture') && (r.lecture || r.dars)) {
          const lecObj = r.lecture || r.dars;
          sessionBadge = `<span class="session-badge-dars">${iconSvg('book-open', { size: 13 })} ${escapeHtml(t('sessionLecture'))}</span>`;
          body += `<div><span style="color:var(--text-muted); font-size:0.78rem;">${escapeHtml(isAr ? 'الموضوع:' : 'Topic:')}</span> <b>${escapeHtml(lecObj.topic || '—')}</b></div>`;
        } else if (!isAway) {
          if (r.tahfidh && !r.noHifdh && r.tahfidhEnabled !== false && (r.tahfidh.surahFrom || r.tahfidh.surahTo)) {
            const tScore = r.tahfidh.score != null ? `<b style="color:var(--primary);"> ${escapeHtml(r.tahfidh.score)}/100</b>` : (r.tahfidh.rating ? ` <span style="color:var(--primary);">${escapeHtml(r.tahfidh.rating)}</span>` : '');
            body += `<div style="margin-bottom:5px;"><span style="color:var(--text-muted); font-size:0.78rem;">${escapeHtml(t('tahfidh'))}:</span> <b>${escapeHtml(r.tahfidh.surahFrom || '—')}</b>${r.tahfidh.ayahFrom ? ` (${escapeHtml(r.tahfidh.ayahFrom)}–${escapeHtml(r.tahfidh.ayahTo || '')})` : ''} → <b>${escapeHtml(r.tahfidh.surahTo || '—')}</b>${tScore}</div>`;
          }
          if (r.murajaah && r.murajaahEnabled !== false && (r.murajaah.surahFrom || r.murajaah.surahTo)) {
            const mScore = r.murajaah.score != null ? `<b style="color:var(--primary);"> ${escapeHtml(r.murajaah.score)}/100</b>` : (r.murajaah.rating ? ` <span style="color:var(--primary);">${escapeHtml(r.murajaah.rating)}</span>` : '');
            body += `<div style="margin-bottom:5px;"><span style="color:var(--text-muted); font-size:0.78rem;">${escapeHtml(t('murajaah'))}:</span> <b>${escapeHtml(r.murajaah.surahFrom || '—')}</b> → <b>${escapeHtml(r.murajaah.surahTo || '—')}</b>${mScore}</div>`;
          }
          if (r.tilawah && (r.tilawah.surahFrom || r.tilawah.surahTo)) {
            const tiScore = r.tilawah.score != null ? `<b style="color:var(--primary);"> ${escapeHtml(r.tilawah.score)}/100</b>` : (r.tilawah.rating ? ` <span style="color:var(--primary);">${escapeHtml(r.tilawah.rating)}</span>` : '');
            body += `<div style="margin-bottom:5px;"><span style="color:var(--text-muted); font-size:0.78rem;">${escapeHtml(t('courseTilawah'))}:</span> <b>${escapeHtml(r.tilawah.surahFrom || '—')}</b>${r.tilawah.ayahFrom ? ` (${escapeHtml(r.tilawah.ayahFrom)}–${escapeHtml(r.tilawah.ayahTo || '')})` : ''} → <b>${escapeHtml(r.tilawah.surahTo || '—')}</b>${tiScore}</div>`;
          }
          if (r.talqin && (r.talqin.startedFrom || r.talqin.endedAt || r.talqin.notes)) {
            body += `<div><span style="color:var(--text-muted); font-size:0.78rem;">${escapeHtml(t('startedFrom'))}:</span> <b>${escapeHtml(r.talqin.startedFrom || '—')}</b> → <span style="color:var(--text-muted); font-size:0.78rem;">${escapeHtml(t('endedAt'))}:</span> <b>${escapeHtml(r.talqin.endedAt || '—')}</b>${r.talqin.notes ? `<div style="margin-top:3px; font-size:0.78rem; color:var(--text-muted);">${escapeHtml(r.talqin.notes)}</div>` : ''}</div>`;
          }
          if (r.qaida && (r.qaida.bookName || r.qaida.fromPage || r.qaida.toPage)) {
            body += `<div>${r.qaida.bookName ? `<b>${escapeHtml(r.qaida.bookName)}</b> — ` : ''}${escapeHtml(t('fromPage'))} <b>${escapeHtml(r.qaida.fromPage || '—')}</b> ${escapeHtml(t('toPage'))} <b>${escapeHtml(r.qaida.toPage || '—')}</b></div>`;
          }
        }
        const noteParts = [
          r.teacherComments,
          r.tahfidh && r.tahfidh.notes,
          r.murajaah && r.murajaah.notes,
          r.tilawah && r.tilawah.notes
        ].map(n => String(n || '').trim()).filter(Boolean).filter((v, i, arr) => arr.indexOf(v) === i);
        if (noteParts.length) {
          body += `<div style="margin-top:4px; font-size:0.8rem; color:var(--text-muted); display:flex; align-items:flex-start; gap:5px;">${iconSvg('note', { size: 14, style: 'margin-top:3px;' })}<span>${escapeHtml(noteParts.join(' · '))}</span></div>`;
        }

        rec += `
          <section class="card" style="margin-bottom:8px;">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px;">
              <div style="font-weight:700; font-size:0.88rem;">${escapeHtml(dayName)}<br><span style="font-weight:400; color:var(--text-muted); font-size:0.78rem;">${escapeHtml(dateStr)}${hijriStr ? ' · ' + escapeHtml(hijriStr) : ''}</span></div>
              <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">${sessionBadge}${attBadge(r.attendance)}</div>
            </div>
            <div style="font-size:0.85rem; line-height:1.6;">${body || `<span style="color:var(--text-muted);">—</span>`}</div>
          </section>`;
      });
    }

    // ========================
    // EXAMS TAB (Dedicated Exam Record — Full File Export vs Per-Exam Single Share)
    // ========================
    let examsHtml = `
      <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:0.9rem;">
        <button type="button" class="btn btn-primary" style="flex:1; min-width:140px; min-height:44px; display:inline-flex; align-items:center; justify-content:center; gap:6px;" data-action="add-exam">
          ${iconSvg('trophy', { size: 16 })}<span>${escapeHtml(isAr ? 'تسجيل اختبار جديد' : 'Add New Exam')}</span>
        </button>
        <button type="button" class="btn btn-secondary" style="flex:1; min-width:180px; min-height:44px; display:inline-flex; align-items:center; justify-content:center; gap:6px;" data-action="export-exams-only">
          ${iconSvg('file-text', { size: 16 })}<span>${escapeHtml(t('sendAllExamsResultsFile'))}</span>
        </button>
      </div>`;

    if (!allExams.length) {
      examsHtml += `<section class="card"><div style="text-align:center; color:var(--text-muted); padding:2rem; font-size:0.88rem;">${escapeHtml(t('noExamsYet'))}</div></section>`;
    } else {
      allExams.forEach(ex => {
        const g = getGradeStyle(ex);
        const gTxt = window.TahfidhExam ? window.TahfidhExam.formatGradeBadgeText(g, isAr) : (isAr ? ex.gradeAr : ex.gradeEn);
        const dateStr = new Date(ex.date + 'T00:00:00').toLocaleDateString(locale, { year: 'numeric', month: 'short', day: 'numeric', calendar: 'gregory' });
        const hijriStr = typeof formatHijriDate === 'function' ? formatHijriDate(ex.date, { lang: isAr ? 'ar' : 'en' }) : '';
        const safeExId = escapeHtml(ex.id);
        const isTopicExam = ex.examMode === 'topic' || ex.scopeMode === 'topic' || ex.mode === 'topic';
        const breakdown = isTopicExam
          ? `<span class="exam-mini-chip">${escapeHtml(t('examModeTopic'))}</span>`
          : (ex.mode === 'manual'
              ? `<span class="exam-mini-chip">${escapeHtml(isAr ? 'تقييم مباشر' : 'Manual %')}</span>`
              : `<span class="exam-mini-chip">${escapeHtml(isAr ? 'الحفظ' : 'Hifdh')}: ${escapeHtml(ex.hifdhScore)}/70</span>
                 <span class="exam-mini-chip">${escapeHtml(isAr ? 'التجويد' : 'Tajweed')}: ${escapeHtml(ex.tajweedScore)}/20</span>
                 <span class="exam-mini-chip">${escapeHtml(isAr ? 'الطلاقة' : 'Fluency')}: ${escapeHtml(ex.fluencyScore)}/10</span>`);
        const examNoteTxt = ex.note || ex.notes || '';
        const examSent = typeof isReportSentForPeriod === 'function'
          ? isReportSentForPeriod(studentId, 'exam', { examId: ex.id })
          : false;
        const examSentPill = examSent
          ? `<div style="display:flex; align-items:center; justify-content:space-between; gap:8px; margin-top:8px;">
               <span class="report-status-pill report-status-pill--sent" style="margin-top:0;">${iconSvg('check-circle', { size: 13 })}<span>${escapeHtml(t('reportSentShortBadge'))}</span></span>
               <button type="button" class="btn btn-secondary report-unmark-btn" data-action="unmark-report" data-report-type="exam" data-exam-id="${safeExId}">${escapeHtml(t('unmarkReportSentBtn'))}</button>
             </div>`
          : '';

        examsHtml += `
          <section class="card${examSent ? ' student-card--report-sent' : ''}" style="margin-bottom:8px;">
            <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">
              <div>
                <div style="font-weight:900; font-size:0.96rem; display:flex; align-items:center; gap:6px;">${iconSvg('trophy', { size: 16 })}<span>${escapeHtml(getExamScopeText(ex, isAr))}</span></div>
                <div style="font-size:0.78rem; color:var(--text-muted); margin-top:2px;">${escapeHtml(dateStr)}${hijriStr ? ' · ' + escapeHtml(hijriStr) : ''}</div>
              </div>
              <div style="text-align:end;">
                <div style="font-size:1.3rem; font-weight:900; color:var(--primary);">${escapeHtml(ex.percentage)}%</div>
                <span class="exam-grade-pill" style="background:${g.bg}; color:${g.color};">${escapeHtml(gTxt)}</span>
              </div>
            </div>
            ${examSentPill}
            <div style="display:flex; gap:6px; flex-wrap:wrap; margin-top:10px; font-size:0.74rem; font-weight:800;">
              ${breakdown}
            </div>
            ${examNoteTxt ? `<div style="margin-top:8px; padding:8px 10px; border-radius:10px; background:var(--surface-subtle); font-size:0.82rem; color:var(--text-muted); display:flex; align-items:flex-start; gap:6px;">${iconSvg('note', { size: 14, style: 'margin-top:3px;' })}<span>${escapeHtml(examNoteTxt)}</span></div>` : ''}
            <div style="display:flex; gap:8px; margin-top:10px; flex-wrap:wrap;">
              <button type="button" class="btn btn-primary" style="flex:1.4; min-width:150px; min-height:44px; padding:0.45rem 0.75rem; font-size:0.8rem; background:#132B47; border-color:#132B47; display:inline-flex; align-items:center; justify-content:center; gap:6px;" data-action="share-single-exam" data-exam-id="${safeExId}">
                ${iconSvg('send', { size: 15 })}<span>${escapeHtml(t('sendThisExamResult'))}</span>
              </button>
              <button type="button" class="btn btn-secondary" style="flex:0.8; min-width:86px; min-height:44px; padding:0.45rem 0.6rem; font-size:0.8rem; display:inline-flex; align-items:center; justify-content:center; gap:6px;" data-action="edit-exam" data-exam-id="${safeExId}">
                ${iconSvg('edit', { size: 14 })}<span>${escapeHtml(isAr ? 'تعديل' : 'Edit')}</span>
              </button>
              <button type="button" class="btn btn-danger-soft" style="min-width:44px; min-height:44px; padding:0.45rem 0.75rem; font-size:0.8rem; display:inline-flex; align-items:center; justify-content:center;" data-action="delete-exam" data-exam-id="${safeExId}" aria-label="${escapeHtml(isAr ? 'حذف الاختبار' : 'Delete exam')}">
                ${iconSvg('trash', { size: 15 })}
              </button>
            </div>
          </section>`;
      });
    }

    // ========================
    // PROGRESS TAB
    // ========================
    let prog = '';

    const progSummary  = typeof computeAttendanceSummary === 'function'
      ? computeAttendanceSummary(allRecords)
      : {
          heldSessions: allRecords.filter(r => r.attendance !== 'teacher_absent' && r.status !== 'teacher_absent').length,
          presentCount: allRecords.filter(r => !r.attendance || r.attendance === 'present').length,
          absentCount:  allRecords.filter(r => r.attendance === 'absent').length,
          lateCount:    allRecords.filter(r => r.attendance === 'late').length,
          excusedCount: allRecords.filter(r => r.attendance === 'excused').length,
          teacherAbsentCount: allRecords.filter(r => r.attendance === 'teacher_absent' || r.status === 'teacher_absent').length,
          presentRate: 0
        };
    const totalDays    = progSummary.heldSessions;
    const presentCount = progSummary.presentCount;
    const absentCount  = progSummary.absentCount;
    const lateCount    = progSummary.lateCount;
    const excusedCount = progSummary.excusedCount;
    const presentRate  = totalDays ? Math.round(presentCount / totalDays * 100) : 0;

    if (allExams.length) {
      const avgExam = Math.round((allExams.reduce((s, e) => s + (Number(e.percentage) || 0), 0) / allExams.length) * 10) / 10;
      const avgG = window.TahfidhExam ? window.TahfidhExam.getExamGrade(avgExam) : { bg: '#D1FAE5', color: '#047857', ar: '', en: '' };
      const avgTxt = window.TahfidhExam ? window.TahfidhExam.formatGradeBadgeText(avgG, isAr) : '';
      prog += `
        <section class="card">
          <h3 style="margin-bottom:10px; font-size:1rem; display:flex; align-items:center; gap:6px;">${iconSvg('trophy', { size: 17 })}<span>${escapeHtml(isAr ? 'ملخص الاختبارات' : 'Exam Summary')}</span></h3>
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
            <div>
              <div style="font-size:0.78rem; color:var(--text-muted);">${escapeHtml(isAr ? 'عدد الاختبارات' : 'Total Exams')}</div>
              <div style="font-size:1.35rem; font-weight:900;">${allExams.length}</div>
            </div>
            <div style="text-align:end;">
              <div style="font-size:0.78rem; color:var(--text-muted);">${escapeHtml(isAr ? 'متوسط النسبة' : 'Average Score')}</div>
              <div style="display:flex; align-items:center; gap:6px; margin-top:2px;">
                <b style="font-size:1.25rem; color:var(--primary);">${avgExam}%</b>
                <span class="exam-grade-pill" style="background:${avgG.bg}; color:${avgG.color};">${escapeHtml(avgTxt)}</span>
              </div>
            </div>
          </div>
        </section>`;
    }

    prog += `
      <section class="card">
        <h3 style="margin-bottom:10px; font-size:1rem;">${escapeHtml(t('attendanceSummary'))}</h3>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; font-size:0.88rem; margin-bottom:10px;">
          <div style="background:#F0FDF4; padding:10px; border-radius:10px; text-align:center;">
            <div style="font-size:1.3rem; font-weight:900; color:#16A34A;">${presentCount}</div>
            <div style="color:#16A34A; font-size:0.78rem;">${escapeHtml(t('present'))}</div>
          </div>
          <div style="background:#FEE2E2; padding:10px; border-radius:10px; text-align:center;">
            <div style="font-size:1.3rem; font-weight:900; color:#FF0000;">${absentCount}</div>
            <div style="color:#FF0000; font-size:0.78rem;">${escapeHtml(t('absent'))}</div>
          </div>
          <div style="background:#FEF3C7; padding:10px; border-radius:10px; text-align:center;">
            <div style="font-size:1.3rem; font-weight:900; color:#D97706;">${lateCount}</div>
            <div style="color:#D97706; font-size:0.78rem;">${escapeHtml(t('lateLabel'))}</div>
          </div>
          <div style="background:#EFF6FF; padding:10px; border-radius:10px; text-align:center;">
            <div style="font-size:1.3rem; font-weight:900; color:#8018D6;">${excusedCount}</div>
            <div style="color:#8018D6; font-size:0.78rem;">${escapeHtml(t('excused'))}</div>
          </div>
        </div>
        <div style="font-size:0.82rem; color:var(--text-muted); margin-bottom:4px;">${escapeHtml(t('present'))} ${presentRate}% / ${totalDays} ${isAr ? 'يوم' : 'days'}</div>
        <div style="background:var(--border); border-radius:6px; height:6px;">
          <div class="progress-fill" style="width:${presentRate}%;"></div>
        </div>
      </section>`;

    if (course === 'hifdh' || course === 'murajaah') {
      const history = [...allRecords].reverse();
      prog += `<section class="card">
        <h3 style="margin-bottom:10px; font-size:1rem;">${isAr ? 'تاريخ الحفظ والمراجعة' : 'Memorization & Revision History'}</h3>`;

      if (history.length === 0) {
        prog += `<div style="text-align:center; color:var(--text-muted); padding:1rem;">${escapeHtml(t('noRecordsYet'))}</div>`;
      } else {
        history.forEach(r => {
          const ds = new Date(r.date + 'T00:00:00').toLocaleDateString(locale, { month: 'short', day: 'numeric' });
          let row = `<div style="display:flex; align-items:flex-start; gap:8px; padding:7px 0; border-bottom:1px solid var(--border);">
            <div style="min-width:50px; font-size:0.75rem; color:var(--text-muted); padding-top:2px;">${escapeHtml(ds)}</div>
            <div style="flex:1; font-size:0.82rem; line-height:1.5;">`;

          if (r.sessionType === 'exam' && r.examSummary) {
            const exDisp = getExamScopeText(Object.assign({ _examId: r.examId }, r.examSummary), isAr, allExams);
            row += `<div><span class="session-badge-exam">${iconSvg('trophy', { size: 13 })} ${escapeHtml(exDisp)} · ${escapeHtml(r.examSummary.percentage)}%</span></div>`;
          } else if (r.sessionType === 'dars' && r.dars) {
            row += `<div><span class="session-badge-dars">${iconSvg('book-open', { size: 13 })} ${escapeHtml(r.dars.topic || '')}</span></div>`;
          } else {
            if (course === 'hifdh' && r.tahfidh && !r.noHifdh && r.tahfidhEnabled !== false && r.tahfidh.surahFrom) {
              row += `<div><span style="color:var(--text-muted);">${escapeHtml(t('tahfidh'))}:</span> <b>${escapeHtml(r.tahfidh.surahFrom)}</b> → <b>${escapeHtml(r.tahfidh.surahTo || '—')}</b>`;
              if (r.tahfidh.score != null) row += ` <b style="color:var(--primary);">${escapeHtml(r.tahfidh.score)}/100</b>`;
              row += `</div>`;
            }
            if (r.murajaah && r.murajaahEnabled !== false && r.murajaah.surahFrom) {
              row += `<div><span style="color:var(--text-muted);">${escapeHtml(t('murajaah'))}:</span> <b>${escapeHtml(r.murajaah.surahFrom)}</b> → <b>${escapeHtml(r.murajaah.surahTo || '—')}</b>`;
              if (r.murajaah.score != null) row += ` <b style="color:var(--primary);">${escapeHtml(r.murajaah.score)}/100</b>`;
              row += `</div>`;
            }
          }
          row += `</div></div>`;
          prog += row;
        });
      }
      prog += `</section>`;
    }

    // Assemble
    html += `
      <div id="tab-overview">${ov}</div>
      <div id="tab-records"  style="display:none;">${rec}</div>
      <div id="tab-exams"    style="display:none;">${examsHtml}</div>
      <div id="tab-progress" style="display:none;">${prog}</div>`;

    container.innerHTML = html;
    if (typeof TahfidhPhotoStore !== 'undefined' && TahfidhPhotoStore) {
      TahfidhPhotoStore.hydrateDomImages(container);
    }
  }

  const detailContainer = qs('studentDetailContainer');
  if (detailContainer) {
    detailContainer.addEventListener('click', async function(e) {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      const action = btn.dataset.action;
      const encClassId = encodeURIComponent(classId || '');
      const encStudentId = encodeURIComponent(studentId || '');
      if (action === 'take-record') {
        location.href = `record.html?classId=${encClassId}&studentId=${encStudentId}`;
      } else if (action === 'add-exam') {
        location.href = `record.html?classId=${encClassId}&studentId=${encStudentId}&mode=exam`;
      } else if (action === 'edit-exam') {
        const exId = encodeURIComponent(btn.dataset.examId || '');
        location.href = `record.html?classId=${encClassId}&studentId=${encStudentId}&mode=exam&examId=${exId}`;
      } else if (action === 'delete-exam') {
        const isAr = getLang() !== 'en';
        const ok = await showConfirm(isAr ? 'هل تريد حذف سجل هذا الاختبار؟' : 'Delete this exam record?', {
          title: isAr ? 'حذف الاختبار' : 'Delete Exam',
          confirmText: isAr ? 'حذف' : 'Delete',
          cancelText: isAr ? 'إلغاء' : 'Cancel',
          danger: true
        });
        if (ok && deleteStudentExam(studentId, btn.dataset.examId)) {
          showToast(isAr ? 'تم حذف الاختبار' : 'Exam deleted', 'ok');
          renderDetail();
          showTab('exams');
        }
      } else if (action === 'unmark-report') {
        const rType = btn.dataset.reportType || 'weekly';
        const exId  = btn.dataset.examId || '';
        if (typeof unmarkReportSentStatus === 'function') {
          unmarkReportSentStatus(studentId, rType, exId ? { examId: exId } : {});
        }
        renderDetail();
        if (rType === 'exam') showTab('exams');
        showToast(getLang() === 'en' ? 'Report status reset to unsent' : 'تمت إعادة حالة التقرير إلى غير مُرسل', 'info');
      } else if (action === 'share-single-exam') {
        const targetExamId = btn.dataset.examId || '';
        if (window.TahfidhReportExport && typeof window.TahfidhReportExport.openSingleExamShareModal === 'function') {
          window.TahfidhReportExport.openSingleExamShareModal(studentId, classId, targetExamId);
        }
      } else if (action === 'open-export-modal') {
        if (window.TahfidhReportExport) {
          window.TahfidhReportExport.openExportModal(studentId, classId, 'full');
        }
      } else if (action === 'export-exams-only') {
        if (window.TahfidhReportExport) {
          window.TahfidhReportExport.openExportModal(studentId, classId, 'exams');
        }
      } else if (action === 'weekly-report') {
        showReportFormatModal('weekly', studentId, classId);
      } else if (action === 'monthly-report') {
        showReportFormatModal('monthly', studentId, classId);
      } else if (action === 'edit-student') {
        location.href = `add-student.html?classId=${encClassId}&studentId=${encStudentId}`;
      } else if (action === 'delete-student') {
        const isAr = getLang() !== 'en';
        const st = typeof getStudentById === 'function' ? getStudentById(studentId) : null;
        const label = st ? st.name : '';
        const ok = await showConfirm(t('confirmDeleteStudent').replace('$1', label), {
          title: t('confirmDeleteStudentTitle') || (isAr ? 'تأكيد حذف الطالب' : 'Confirm Delete Student'),
          confirmText: isAr ? 'حذف' : 'Delete',
          cancelText: isAr ? 'إلغاء' : 'Cancel',
          danger: true
        });
        if (ok) {
          deleteStudent(studentId);
          showToast(isAr ? 'تم حذف الطالب' : 'Student deleted', 'ok');
          location.href = classId ? `class.html?classId=${encClassId}` : 'index.html';
        }
      } else if (action === 'open-fees') {
        location.href = `fees.html?studentId=${encStudentId}&classId=${encClassId}`;
      }
    });
  }

  window.addEventListener('tahfidh:report-sent-changed', renderDetail);
  window.addEventListener('pageshow', renderDetail);
  window.addEventListener('focus', renderDetail);
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') renderDetail();
  });

  renderDetail();
})();
