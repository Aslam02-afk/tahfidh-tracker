// js/class.js
(function () {
  const classId = getQueryParam("classId");
  const today   = localDateStr();
  let activeSessionDate = today;
  let _lastSwipeEndAt = 0;

  function iconSvg(name, opts) {
    return typeof ttIcon === 'function' ? ttIcon(name, opts) : '';
  }

  // Get start of current week (Saturday as first day for Arabic calendar)
  function getWeekStart() {
    const d = new Date();
    const day = d.getDay(); // 0=Sun, 6=Sat
    const diff = (day >= 6) ? 0 : day + 1;
    const start = new Date(d);
    start.setDate(d.getDate() - diff);
    return localDateStr(start);
  }

  // Check if report was sent this week
  function reportSentThisWeek(student) {
    if (!student.lastWeeklyReport) return false;
    return student.lastWeeklyReport >= getWeekStart();
  }

  // Make class header navigate to Class Settings & Holiday Manager
  const headerBtn = qs('classHeaderBtn');
  if (headerBtn && classId) {
    headerBtn.onclick = () => {
      location.href = 'class-settings.html?classId=' + encodeURIComponent(classId);
    };
  }

  // Wire Add Student icon button embedded inside the Search bar
  const addStudentBarBtn = qs('addStudentBarBtn');
  if (addStudentBarBtn) {
    const addLabel = t('addStudentBtnLabel') || (getLang() === 'en' ? 'Add Student' : 'إضافة طالب');
    addStudentBarBtn.setAttribute('aria-label', addLabel);
    addStudentBarBtn.setAttribute('title', addLabel);
    addStudentBarBtn.onclick = () => {
      location.href = 'add-student.html?classId=' + encodeURIComponent(classId || '');
    };
  }

  function renderHolidayBanner(halaqah, todayStr) {
    const banner = qs('classHolidayBanner');
    if (!banner) return;
    if (!halaqah) { banner.innerHTML = ''; return; }

    const off = getOffDayInfo(halaqah, todayStr);
    const isAr = getLang() === 'ar';
    const locale = isAr ? 'ar-SA' : 'en-US';

    if (off.isOff && off.type === 'holiday' && off.holiday) {
      const h = off.holiday;
      const startFmt = new Date(h.startDate + 'T00:00:00').toLocaleDateString(locale, { month: 'short', day: 'numeric' });
      const endFmt   = new Date(h.endDate   + 'T00:00:00').toLocaleDateString(locale, { month: 'short', day: 'numeric' });
      const resumeYmd = getNextClassDate(halaqah, h.endDate);
      const resumeFmt = resumeYmd
        ? new Date(resumeYmd + 'T00:00:00').toLocaleDateString(locale, { weekday: 'short', month: 'short', day: 'numeric' })
        : '';
      const rangeStr = h.startDate === h.endDate ? startFmt : `${startFmt} – ${endFmt}`;

      banner.innerHTML = `
        <section class="card" style="background:linear-gradient(135deg, rgba(12,45,84,0.06), rgba(183,144,46,0.14)); border:1.5px solid rgba(183,144,46,0.42); margin-bottom:1rem;">
          <div style="display:flex; align-items:flex-start; justify-content:space-between; gap:10px;">
            <div style="flex:1;">
              <div style="font-weight:900; font-size:0.95rem; color:var(--color-primary); display:flex; align-items:center; gap:6px;">
                ${iconSvg('moon', { size: 17 })}
                <span>${escapeHtml(isAr ? 'إجازة نشطة' : 'Holiday Active')}${h.label ? ' — ' + escapeHtml(h.label) : ''}</span>
              </div>
              <div style="font-size:0.82rem; color:var(--text-main); margin-top:4px; font-weight:600;">
                ${escapeHtml(rangeStr)}
              </div>
              ${resumeFmt ? `<div style="font-size:0.78rem; color:var(--text-muted); margin-top:3px;">${escapeHtml(isAr ? 'تستأنف الحلقة يوم ' + resumeFmt : 'Classes resume on ' + resumeFmt)}</div>` : ''}
            </div>
            <button type="button" class="btn btn-secondary" style="font-size:0.74rem; padding:0.35rem 0.65rem; flex-shrink:0;"
              onclick="location.href='class-settings.html?classId=${encodeURIComponent(classId || '')}'">
              ${escapeHtml(isAr ? 'إدارة' : 'Manage')}
            </button>
          </div>
        </section>`;
    } else if (typeof getTeacherAbsenceForDate === 'function' && isTeacherAbsenceProtectedDate(halaqah, todayStr)) {
      const ta = getTeacherAbsenceForDate(halaqah, todayStr);
      const formalTxt = (window.TahfidhTeacherAbsence && typeof window.TahfidhTeacherAbsence.formatWeeklyAbsenceNote === 'function')
        ? window.TahfidhTeacherAbsence.formatWeeklyAbsenceNote(ta || todayStr, isAr)
        : (isAr ? 'لم تُعقد الحلقة — الطلاب معذورون دون غياب.' : 'Session not held — students are excused.');
      banner.innerHTML = `
        <section class="card" style="background:linear-gradient(135deg, rgba(19,43,71,0.06), rgba(212,175,74,0.14)); border:1.5px solid rgba(212,175,74,0.48); margin-bottom:1rem;">
          <div style="display:flex; align-items:flex-start; justify-content:space-between; gap:10px; flex-wrap:wrap;">
            <div style="flex:1; min-width:180px;">
              <div style="font-weight:900; font-size:0.95rem; color:var(--color-primary); display:flex; align-items:center; gap:6px;">
                ${iconSvg('shield', { size: 17 })}
                <span>${escapeHtml(t('teacherAbsenceDailyTitle'))}</span>
              </div>
              <div style="font-size:0.8rem; color:var(--text-main); margin-top:4px; line-height:1.55;">
                ${escapeHtml(formalTxt)}
              </div>
            </div>
            <button type="button" class="btn btn-primary" style="min-height:44px; font-size:0.78rem; padding:0 12px; flex-shrink:0; display:inline-flex; align-items:center; gap:5px;"
              data-open-class-tan-id="${escapeHtml(ta && ta.id ? ta.id : '')}">
              ${iconSvg('send', { size: 14 })}
              <span>${escapeHtml(t('viewResendNoticeBtn'))}</span>
            </button>
          </div>
        </section>`;
      const openBannerBtn = banner.querySelector('[data-open-class-tan-id]');
      if (openBannerBtn && window.TahfidhTeacherAbsence && typeof window.TahfidhTeacherAbsence.openComposerModal === 'function') {
        openBannerBtn.onclick = () => {
          window.TahfidhTeacherAbsence.openComposerModal(classId, {
            notice: ta,
            onSaved: renderPage,
            onDeleted: renderPage
          });
        };
      }
    } else {
      banner.innerHTML = '';
    }
  }

  function renderClassRecentAbsenceList(halaqah) {
    const host = qs('classRecentAbsenceList');
    if (!host || !halaqah || typeof getClassTeacherAbsences !== 'function') return;
    const notices = getClassTeacherAbsences(halaqah).slice(0, 4);
    if (!notices.length) {
      host.innerHTML = '';
      return;
    }
    const isAr = getLang() !== 'en';
    const locale = isAr ? 'ar-SA' : 'en-US';
    const TA = window.TahfidhTeacherAbsence;
    const fmtShort = ymd => {
      try {
        return new Date(ymd + 'T00:00:00').toLocaleDateString(locale, { month: 'short', day: 'numeric', year: 'numeric', calendar: 'gregory' });
      } catch (_) { return ymd; }
    };

    host.innerHTML = `
      <div class="class-recent-absence-head">${escapeHtml(t('recentAbsenceNoticesTitle'))}</div>
      ${notices.map(n => {
        const rangeTxt = n.toDate > n.fromDate
          ? `${fmtShort(n.fromDate)} → ${fmtShort(n.toDate)}`
          : fmtShort(n.fromDate);
        const daysTxt = TA && typeof TA.formatDayCount === 'function'
          ? TA.formatDayCount(n.dayCount || 1, isAr ? 'ar' : 'en')
          : String(n.dayCount || 1);
        const safeId = escapeHtml(n.id);
        return `
          <div class="class-recent-absence-row">
            <div style="flex:1; min-width:150px;">
              <div style="font-weight:800; font-size:0.82rem; color:var(--color-primary);">${escapeHtml(rangeTxt)} <span class="class-recent-day-pill">${escapeHtml(daysTxt)}</span></div>
              <div style="font-size:0.74rem; color:var(--text-muted); margin-top:2px;">${escapeHtml(n.protectAttendance ? (isAr ? 'الطلاب معذورون (دون غياب)' : 'Students excused (0 absences)') : (isAr ? 'حضور اعتيادي' : 'Normal roll call'))}</div>
            </div>
            <div style="display:flex; gap:6px; flex-shrink:0;">
              <button type="button" class="btn btn-secondary" style="min-height:44px; padding:0 10px; font-size:0.76rem; display:inline-flex; align-items:center; gap:5px;" data-class-tan-action="open" data-tan-id="${safeId}">
                ${iconSvg('send', { size: 14 })}<span>${escapeHtml(t('viewResendNoticeBtn'))}</span>
              </button>
              <button type="button" class="btn btn-danger-soft" style="min-width:44px; min-height:44px; padding:0 10px; display:inline-flex; align-items:center; justify-content:center;" data-class-tan-action="delete" data-tan-id="${safeId}" aria-label="${escapeHtml(t('undoTeacherAbsenceBtn'))}">
                ${iconSvg('trash', { size: 15 })}
              </button>
            </div>
          </div>`;
      }).join('')}
    `;

    host.querySelectorAll('[data-class-tan-action]').forEach(btn => {
      btn.onclick = async () => {
        const id = btn.dataset.tanId;
        const action = btn.dataset.classTanAction;
        const target = notices.find(x => x.id === id);
        if (!target) return;
        if (action === 'open' && TA && typeof TA.openComposerModal === 'function') {
          TA.openComposerModal(classId, { notice: target, onSaved: renderPage, onDeleted: renderPage });
        } else if (action === 'delete') {
          const ok = await showConfirm(
            isAr
              ? 'حذف إشعار الاعتذار وإزالة علامات اعتذار المعلم التلقائية لجميع أيامه؟'
              : 'Delete this absence notice and remove its auto-created Teacher Absence markers across all its dates?',
            {
              title: isAr ? 'حذف إشعار الاعتذار' : 'Delete Absence Notice',
              confirmText: isAr ? 'حذف وإلغاء الحماية' : 'Delete & Undo',
              cancelText: isAr ? 'إلغاء' : 'Cancel',
              danger: true
            }
          );
          if (!ok) return;
          deleteTeacherAbsenceNotice(classId, id);
          showToast(isAr ? 'تم حذف الإشعار واستعادة الأيام' : 'Notice deleted and dates restored', 'ok');
          renderPage();
        }
      };
    });
  }

  function renderPage() {
    if (classId && typeof finalizeAutoAbsences === 'function') {
      finalizeAutoAbsences(classId);
    }
    const data    = dbLoad();
    const halaqah = data.halaqah.find(h => h.id === classId);
    const container = qs('studentsContainer');
    if (!halaqah) {
      const isAr = getLang() !== 'en';
      ['classSessionCard'].forEach(id => { const el = qs(id); if (el) el.style.display = 'none'; });
      const sumCard = document.querySelector('.class-summary-card');
      if (sumCard) sumCard.style.display = 'none';
      if (container) {
        container.innerHTML = `
          <div class="card" style="text-align:center; padding:2rem;">
            <div style="font-size:1.1rem; font-weight:900; margin-bottom:8px;">${escapeHtml(isAr ? 'الحلقة غير موجودة' : 'Class Not Found')}</div>
            <div style="font-size:0.85rem; color:var(--text-muted); margin-bottom:14px;">${escapeHtml(isAr ? 'ربما تم حذف هذه الحلقة أو أن الرابط غير صالح.' : 'This class may have been deleted or the link is invalid.')}</div>
            <button type="button" class="btn btn-primary" onclick="location.href='index.html'">${escapeHtml(isAr ? 'العودة للرئيسية' : 'Back to Home')}</button>
          </div>`;
      }
      return;
    }

    const students = typeof getStudentsByClass === 'function'
      ? getStudentsByClass(classId)
      : data.students.filter(s => s.classId === classId);
    const query    = (qs('searchInput') ? qs('searchInput').value : '').trim().toLowerCase();
    const tzToday  = halaqah ? getNowInTimezone(halaqah.timezone).dateStr : today;
    const todayOff = halaqah ? getOffDayInfo(halaqah, tzToday) : { isOff: false };

    activeSessionDate = tzToday;

    renderHolidayBanner(halaqah, tzToday);
    renderClassRecentAbsenceList(halaqah);
    syncClassSessionUI();

    if (qs('className'))    qs('className').textContent    = halaqah ? halaqah.name : '';
    if (qs('teacherName'))  qs('teacherName').textContent  = halaqah ? (halaqah.teacher || '—') : '';
    if (qs('studentCount')) qs('studentCount').textContent  = students.length;

    const filtered = query ? students.filter(s => s.name.toLowerCase().includes(query)) : students;
    if (!container) return;

    if (filtered.length === 0) {
      container.innerHTML = `
        <div class="card" style="text-align:center; padding:2rem; color:var(--text-muted);">
          <div><img src="icons/students icon.svg" style="width:32px; height:32px;" alt=""></div>
          <div style="margin-top:8px;">${query ? t('noResults') : t('noStudents')}</div>
        </div>`;
      return;
    }

    container.innerHTML = filtered.map(s => {
      const todayRec    = data.records.find(r => r.studentId === s.id && r.date === tzToday);
      const hasRecord   = Boolean(todayRec);
      const reportSent  = reportSentThisWeek(s);

      const courseKey = s.course === 'talqin' ? 'courseTalqin' : s.course === 'murajaah' ? 'courseMurajaah' : s.course === 'tilawah' ? 'courseTilawah' : s.course === 'qaida' ? 'courseQaida' : 'courseHifdh';
      const courseCls = s.course === 'talqin' ? 'course-badge-talqin' : (s.course === 'murajaah' || s.course === 'tilawah') ? 'course-badge-murajaah' : s.course === 'qaida' ? 'course-badge-qaida' : 'course-badge-hifdh';
      const isFemale = (s.gender === 'أنثى' || s.gender === 'Female');
      const studentIconSrc = isFemale
        ? 'icons/female teacher icon.svg' : 'icons/male teacher icon.svg';
      const validPhoto = safePhotoUrl(s.studentPhoto);
      const isIdbPhoto = typeof TahfidhPhotoStore !== 'undefined' && TahfidhPhotoStore && TahfidhPhotoStore.isIdbRef(s.studentPhoto);
      const studentImgSrc = validPhoto || studentIconSrc;
      const avatarBorder = isFemale ? '#FF5C77' : 'var(--color-secondary)';
      const loadedImgStyle = `width:44px; height:44px; border-radius:50%; object-fit:cover; border:2px solid ${avatarBorder}; flex-shrink:0; cursor:pointer;`;
      const fallbackImgStyle = `width:44px; height:44px; border-radius:50%; border:2px solid ${avatarBorder}; padding:8px; background:var(--bg); flex-shrink:0; cursor:pointer;`;
      const studentImgStyle = validPhoto ? loadedImgStyle : fallbackImgStyle;
      const photoRefAttr = isIdbPhoto && !validPhoto
        ? ` data-photo-ref="${escapeHtml(s.studentPhoto)}" data-photo-style-loaded="${escapeHtml(loadedImgStyle)}"`
        : '';
      const safeStudentId = escapeHtml(s.id);
      const encClassId = encodeURIComponent(classId || '');
      const encStudentId = encodeURIComponent(s.id || '');

      // Report badge — Burnt Orange (#C66A1C) for pending/unsubmitted status
      const reportBadge = reportSent
        ? `<div style="margin-top:6px; display:flex; align-items:center; gap:5px; font-size:0.78rem; color:#16A34A; font-weight:700;">
            <img src="icons/check-circle icon.svg" style="width:14px; height:14px;" alt="">
            <span>${getLang() === 'ar' ? 'تم إرسال التقرير الأسبوعي' : 'Weekly report sent'}</span>
           </div>`
        : `<div style="margin-top:6px; display:flex; align-items:center; gap:5px; font-size:0.78rem; color:var(--color-accent); font-weight:700;">
            <img src="icons/clock icon.svg" style="width:14px; height:14px;" alt="">
            <span>${getLang() === 'ar' ? 'لم يُرسل التقرير بعد' : 'Report not sent yet'}</span>
           </div>`;

      // Fee icon
      let feeIcon = '';
      if (halaqah && halaqah.feesEnabled && s.feeStartMonth) {
        const paidPeriods = new Set();
        (s.feePayments || []).forEach(p => (p.months || []).forEach(m => paidPeriods.add(m)));

        // Check all periods from start to now for any unpaid (supports monthly, weekly, term, custom)
        const periods = getFeePeriods(s.feeStartMonth, halaqah.feePeriod);
        const hasBalance = periods.some(key => !paidPeriods.has(key));

        const feeColor = hasBalance
          ? 'invert(27%) sepia(51%) saturate(2878%) hue-rotate(346deg)' // red
          : 'invert(48%) sepia(79%) saturate(476%) hue-rotate(86deg)';  // green
        feeIcon = `
          <button type="button" style="background:none; border:none; cursor:pointer; padding:2px;"
            data-action="open-fees" data-student-id="${safeStudentId}" aria-label="${escapeHtml(getLang() === 'en' ? 'Student fees' : 'رسوم الطالب')}">
            <img src="icons/fee icon.svg" style="width:22px; height:22px; filter:${feeColor};" alt="fees">
          </button>`;
      }

      // Pause/hide "not recorded today" warning nudges during holidays, weekends, and protected Teacher's Absence dates
      const isTaToday = Boolean(
        (todayRec && (todayRec.attendance === 'teacher_absent' || todayRec.status === 'teacher_absent')) ||
        (typeof isTeacherAbsenceProtectedDate === 'function' && isTeacherAbsenceProtectedDate(halaqah, tzToday))
      );
      const dailyStatusHtml = todayOff.isOff
        ? `<div style="margin-top:4px; font-size:0.8rem; color:var(--color-primary-mid); font-weight:700;">
             ${escapeHtml(todayOff.type === 'holiday'
               ? (getLang() === 'ar' ? 'إجازة' : 'Holiday')
               : (getLang() === 'ar' ? 'عطلة أسبوعية' : 'Weekend'))}
           </div>`
        : isTaToday && (!todayRec || todayRec.attendance === 'teacher_absent' || todayRec.status === 'teacher_absent')
          ? `<div style="margin-top:4px; font-size:0.8rem; color:var(--color-primary); font-weight:700;">
               ${escapeHtml(getLang() === 'ar' ? 'اعتذار المعلم (معذور)' : 'Teacher Absence (Excused)')}
             </div>`
          : `<div style="margin-top:4px; font-size:0.82rem; color:${hasRecord ? '#16A34A' : 'var(--text-muted)'}; font-weight:700;">
               ${escapeHtml(hasRecord ? t('recordedToday') : t('notRecorded'))}
             </div>`;

      const isArCard = getLang() !== 'en';
      const isStarred = Boolean(s.starred);
      const detailsSwipeLbl = t('studentDetailsSwipe') || (isArCard ? 'ملف الطالب' : 'Student Details');
      return `
        <div class="swipe-student-row" data-student-id="${safeStudentId}">
          <div class="swipe-details-bg" aria-hidden="true">
            <div class="swipe-details-indicator">
              ${iconSvg('user', { size: 22 })}
              <span>${escapeHtml(detailsSwipeLbl)}</span>
            </div>
          </div>
          <div class="swipe-delete-bg" aria-hidden="true">
            <div class="swipe-delete-indicator">
              ${iconSvg('trash', { size: 22 })}
              <span>${escapeHtml(isArCard ? 'حذف' : 'Delete')}</span>
            </div>
          </div>
          <article class="card swipe-student-card${isStarred ? ' student-card--starred' : ''}" style="cursor:pointer;" data-action="open-student" data-student-id="${safeStudentId}">
            <div style="display:flex; align-items:center; gap:12px;">
              <img src="${studentImgSrc}" alt="" style="${studentImgStyle}"${photoRefAttr}>
              <div style="flex:1; min-width:0;">
                <div style="font-size:1.05rem; font-weight:900; display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                  ${escapeHtml(s.name)}
                  <span class="course-badge ${courseCls}">${escapeHtml(t(courseKey))}</span>
                </div>
                ${dailyStatusHtml}
                ${reportBadge}
              </div>
              <div style="display:flex; flex-direction:column; align-items:center; gap:8px;">
                ${feeIcon}
                <button type="button" class="student-star-btn${isStarred ? ' is-starred' : ''}" data-action="toggle-star" data-student-id="${safeStudentId}" aria-pressed="${isStarred ? 'true' : 'false'}" aria-label="${escapeHtml(getLang() === 'en' ? 'Toggle favorite' : 'تفضيل الطالب')}">
                  ${iconSvg(isStarred ? 'star-filled' : 'star', { size: 21 })}
                </button>
              </div>
            </div>
            <div style="display:flex; gap:8px; margin-top:10px;">
              <button type="button" class="btn btn-success" style="flex:1; display:flex; align-items:center; justify-content:center; gap:6px;"
                data-action="take-record" data-student-id="${safeStudentId}">
                <img src="icons/file icon.svg" style="width:16px; height:16px; filter:brightness(0) invert(1);" alt="">
                <span>${escapeHtml(t('takeRecord'))}</span>
              </button>
            </div>
          </article>
        </div>`;
    }).join('');
    if (typeof TahfidhPhotoStore !== 'undefined' && TahfidhPhotoStore) {
      TahfidhPhotoStore.hydrateDomImages(container);
    }
  }

  // ── Class Session Selector (Default by Student Track + Exam / Lecture Overrides) ──
  function syncClassSessionUI() {
    const sel = qs('classSessionSelect');
    const hijriEl = qs('classSessionHijri');
    const rawMode = typeof getClassSessionDefault === 'function'
      ? getClassSessionDefault(classId, activeSessionDate)
      : 'default';
    const mode = typeof normalizeClassSessionMode === 'function'
      ? normalizeClassSessionMode(rawMode)
      : ((rawMode === 'exam' || rawMode === 'lecture') ? rawMode : 'default');

    if (sel) sel.value = mode;
    if (hijriEl && typeof formatHijriDate === 'function') {
      hijriEl.textContent = formatHijriDate(activeSessionDate, { includeWeekday: false });
    }
  }

  const classSessionSelect = qs('classSessionSelect');
  if (classSessionSelect) {
    classSessionSelect.onchange = function () {
      const mode = typeof normalizeClassSessionMode === 'function'
        ? normalizeClassSessionMode(this.value)
        : ((this.value === 'exam' || this.value === 'lecture') ? this.value : 'default');
      if (typeof setClassSessionDefault === 'function') {
        setClassSessionDefault(classId, activeSessionDate, mode);
      }
      syncClassSessionUI();
    };
  }

  const classAbsenceNoticeBtn = qs('classAbsenceNoticeBtn');
  if (classAbsenceNoticeBtn) {
    classAbsenceNoticeBtn.onclick = function () {
      if (window.TahfidhTeacherAbsence && typeof window.TahfidhTeacherAbsence.openComposerModal === 'function') {
        window.TahfidhTeacherAbsence.openComposerModal(classId, {
          prefillDate: activeSessionDate,
          onSaved: renderPage,
          onDeleted: renderPage
        });
      } else {
        location.href = 'class-settings.html?classId=' + encodeURIComponent(classId || '') + '&openAbsenceDate=' + encodeURIComponent(activeSessionDate);
      }
    };
  }

  window.toggleStar = function(id) {
    const data = dbLoad();
    const s = data.students.find(st => st.id === id);
    if (!s) return;
    s.starred = !s.starred;
    saveStudent(s);
    renderPage();
  };

  window.confirmDeleteStudent = async function(id, name) {
    const s = getStudentById(id);
    const label = name !== undefined ? name : (s ? s.name : '');
    const isAr = getLang() !== 'en';
    const confirmed = await showConfirm(t('confirmDeleteStudent').replace('$1', label), {
      title: t('confirmDeleteStudentTitle') || (isAr ? 'تأكيد حذف الطالب' : 'Confirm Delete Student'),
      confirmText: isAr ? 'حذف' : 'Delete',
      cancelText: isAr ? 'إلغاء' : 'Cancel',
      danger: true
    });
    if (confirmed) {
      deleteStudent(id);
      renderPage();
      showToast(isAr ? 'تم حذف الطالب' : 'Student deleted', 'ok');
    }
  };

  function openStudentDetails(sid) {
    const url = `student-detail.html?classId=${encodeURIComponent(classId || '')}&studentId=${encodeURIComponent(sid || '')}`;
    if (typeof navigateWithTransition === 'function') {
      navigateWithTransition(url);
    } else {
      location.href = url;
    }
  }

  // ── Unified Touch/Pointer Gesture Coordinator ────────────────────────────
  // • Quick vertical drag (|dy| > |dx|): normal page scroll
  // • Quick horizontal drag left (dx < 0): reveal crimson delete + confirm modal
  // • Quick horizontal drag right (dx > 0): reveal navy/gold profile + open details
  // • 450ms stationary hold (< 8px movement): lift card & drag vertically to reorder
  function attachStudentCardGestures(containerEl) {
    if (!containerEl) return;

    const LONG_PRESS_MS = 450;
    const MOVE_SLOP_PX = 8;
    const AUTO_SCROLL_EDGE = 72;

    let mode = 'idle'; // 'idle' | 'pending' | 'scroll' | 'swipe' | 'reorder'
    let swipeDir = null; // 'left' | 'right'
    let activeRow = null;
    let activeCard = null;
    let activeDeleteBg = null;
    let activeDetailsBg = null;
    let activeStudentId = null;

    let startX = 0;
    let startY = 0;
    let currentClientY = 0;
    let lastAbsDx = 0;
    let deleteThreshold = 110;
    let detailsThreshold = 95;

    let rafId = null;
    let pendingOffset = 0;
    let pendingDir = null;
    let longPressTimer = null;
    let autoScrollRaf = null;
    let isMouseDown = false;

    // Reorder tracking
    let dragBaseTop = 0;
    let initialOrderIds = [];
    let currentDy = 0;

    function clearLongPress() {
      if (longPressTimer != null) {
        clearTimeout(longPressTimer);
        longPressTimer = null;
      }
    }

    function stopAutoScroll() {
      if (autoScrollRaf != null) {
        cancelAnimationFrame(autoScrollRaf);
        autoScrollRaf = null;
      }
    }

    function applySwipeVisual(offset, absDx, dir) {
      if (!activeCard) return;
      activeCard.style.transform = `translate3d(${offset.toFixed(1)}px, 0, 0)`;
      if (dir === 'left') {
        if (activeDetailsBg) {
          activeDetailsBg.style.opacity = '0';
          activeDetailsBg.classList.remove('threshold-reached');
        }
        if (activeDeleteBg) {
          activeDeleteBg.style.opacity = String(Math.min(1, absDx / 36));
          activeDeleteBg.classList.toggle('threshold-reached', absDx >= deleteThreshold);
        }
      } else if (dir === 'right') {
        if (activeDeleteBg) {
          activeDeleteBg.style.opacity = '0';
          activeDeleteBg.classList.remove('threshold-reached');
        }
        if (activeDetailsBg) {
          activeDetailsBg.style.opacity = String(Math.min(1, absDx / 36));
          activeDetailsBg.classList.toggle('threshold-reached', absDx >= detailsThreshold);
        }
      }
    }

    function scheduleSwipeVisual(offset, absDx, dir) {
      pendingOffset = offset;
      lastAbsDx = absDx;
      pendingDir = dir;
      if (rafId != null) return;
      rafId = requestAnimationFrame(() => {
        rafId = null;
        if (mode === 'swipe') {
          applySwipeVisual(pendingOffset, lastAbsDx, pendingDir);
        }
      });
    }

    function getRows() {
      return Array.from(containerEl.querySelectorAll('.swipe-student-row'));
    }

    function animateFlipSibling(el, deltaY) {
      if (!el || !deltaY) return;
      el.style.transition = 'none';
      el.style.transform = `translate3d(0, ${deltaY}px, 0)`;
      // Force layout flush so the transition to 0 plays cleanly
      void el.offsetHeight;
      el.style.transition = 'transform 180ms cubic-bezier(0.22, 1, 0.36, 1)';
      el.style.transform = 'translate3d(0, 0, 0)';
      setTimeout(() => {
        if (el.style.transform === 'translate3d(0px, 0px, 0px)' || el.style.transform === 'translate3d(0, 0, 0)') {
          el.style.transition = '';
          el.style.transform = '';
        }
      }, 200);
    }

    function updateReorderPosition(clientY) {
      if (mode !== 'reorder' || !activeRow) return;
      currentClientY = clientY;
      const rect = activeRow.getBoundingClientRect();
      // Compute desired translation relative to row's natural layout top
      const naturalTop = rect.top - currentDy;
      currentDy = (clientY - startY) + (dragBaseTop - naturalTop);
      activeRow.style.transform = `translate3d(0, ${currentDy.toFixed(1)}px, 0) scale(1.02)`;

      const draggedMid = (naturalTop + currentDy) + (rect.height / 2);
      const rows = getRows();
      const myIdx = rows.indexOf(activeRow);
      if (myIdx < 0) return;

      // Check swap upward
      if (myIdx > 0) {
        const prev = rows[myIdx - 1];
        const prevRect = prev.getBoundingClientRect();
        if (draggedMid < prevRect.top + prevRect.height * 0.5) {
          const prevOldTop = prevRect.top;
          containerEl.insertBefore(activeRow, prev);
          const prevNewTop = prev.getBoundingClientRect().top;
          animateFlipSibling(prev, prevOldTop - prevNewTop);
          // Re-sync translation immediately so activeRow never jumps
          const newNaturalTop = activeRow.getBoundingClientRect().top - currentDy;
          currentDy = (clientY - startY) + (dragBaseTop - newNaturalTop);
          activeRow.style.transform = `translate3d(0, ${currentDy.toFixed(1)}px, 0) scale(1.02)`;
          return;
        }
      }

      // Check swap downward
      if (myIdx < rows.length - 1) {
        const next = rows[myIdx + 1];
        const nextRect = next.getBoundingClientRect();
        if (draggedMid > nextRect.top + nextRect.height * 0.5) {
          const nextOldTop = nextRect.top;
          containerEl.insertBefore(next, activeRow);
          const nextNewTop = next.getBoundingClientRect().top;
          animateFlipSibling(next, nextOldTop - nextNewTop);
          const newNaturalTop = activeRow.getBoundingClientRect().top - currentDy;
          currentDy = (clientY - startY) + (dragBaseTop - newNaturalTop);
          activeRow.style.transform = `translate3d(0, ${currentDy.toFixed(1)}px, 0) scale(1.02)`;
        }
      }
    }

    function runAutoScrollLoop() {
      if (mode !== 'reorder' || !activeRow) {
        autoScrollRaf = null;
        return;
      }
      const vh = window.innerHeight || 640;
      let scrollDelta = 0;
      if (currentClientY < AUTO_SCROLL_EDGE) {
        const ratio = Math.max(0.15, (AUTO_SCROLL_EDGE - currentClientY) / AUTO_SCROLL_EDGE);
        scrollDelta = -Math.round(ratio * 10);
      } else if (currentClientY > vh - AUTO_SCROLL_EDGE) {
        const ratio = Math.max(0.15, (currentClientY - (vh - AUTO_SCROLL_EDGE)) / AUTO_SCROLL_EDGE);
        scrollDelta = Math.round(ratio * 10);
      }
      if (scrollDelta !== 0) {
        const beforeY = window.scrollY;
        window.scrollBy(0, scrollDelta);
        const actualDelta = window.scrollY - beforeY;
        if (actualDelta !== 0) {
          dragBaseTop -= actualDelta;
          updateReorderPosition(currentClientY);
        }
      }
      autoScrollRaf = requestAnimationFrame(runAutoScrollLoop);
    }

    function activateReorderMode() {
      if (mode !== 'pending' || !activeRow || !activeCard) return;
      const rows = getRows();
      if (rows.length < 2) return;

      mode = 'reorder';
      swipeDir = null;
      if (activeDeleteBg) activeDeleteBg.style.opacity = '0';
      if (activeDetailsBg) activeDetailsBg.style.opacity = '0';
      activeCard.style.transform = 'translate3d(0, 0, 0)';

      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        try { navigator.vibrate(30); } catch (_) {}
      }

      initialOrderIds = rows.map(r => r.dataset.studentId).filter(Boolean);
      dragBaseTop = activeRow.getBoundingClientRect().top;
      currentDy = 0;

      document.body.classList.add('tt-reordering');
      activeRow.classList.add('is-dragging');
      activeRow.style.transition = 'none';
      activeRow.style.transform = 'translate3d(0, 0, 0) scale(1.02)';

      stopAutoScroll();
      autoScrollRaf = requestAnimationFrame(runAutoScrollLoop);
    }

    function startGesture(clientX, clientY, target, allowLongPress) {
      const row = target && target.closest ? target.closest('.swipe-student-row') : null;
      if (!row) return false;
      const card = row.querySelector('.swipe-student-card');
      if (!card) return false;

      clearLongPress();
      stopAutoScroll();

      activeRow = row;
      activeCard = card;
      activeDeleteBg = row.querySelector('.swipe-delete-bg');
      activeDetailsBg = row.querySelector('.swipe-details-bg');
      activeStudentId = row.dataset.studentId || null;

      startX = clientX;
      startY = clientY;
      currentClientY = clientY;
      lastAbsDx = 0;
      swipeDir = null;
      mode = 'pending';

      const w = card.offsetWidth || 320;
      deleteThreshold = Math.min(132, Math.max(92, Math.round(w * 0.34)));
      detailsThreshold = Math.min(115, Math.max(90, Math.round(w * 0.30)));
      card.classList.remove('spring-back');

      const startedOnControl = Boolean(target && target.closest && target.closest('button, a, input, select, textarea'));
      if (allowLongPress && !startedOnControl) {
        longPressTimer = setTimeout(() => {
          longPressTimer = null;
          activateReorderMode();
        }, LONG_PRESS_MS);
      }
      return true;
    }

    function moveGesture(clientX, clientY, rawEvent) {
      if (!activeCard || mode === 'idle' || mode === 'scroll') return;

      const dx = clientX - startX;
      const dy = clientY - startY;

      if (mode === 'pending') {
        if (Math.hypot(dx, dy) < MOVE_SLOP_PX) return;
        // Moved >= 8px before 450ms hold completed -> cancel long-press
        clearLongPress();
        if (Math.abs(dy) > Math.abs(dx)) {
          mode = 'scroll';
          return;
        }
        mode = 'swipe';
        activeCard.classList.add('swiping');
      }

      if (mode === 'swipe') {
        if (rawEvent && rawEvent.cancelable) {
          rawEvent.preventDefault();
        }
        const dir = dx < 0 ? 'left' : 'right';
        swipeDir = dir;
        const absDx = Math.abs(dx);
        const w = activeCard.offsetWidth || 320;
        const thresh = dir === 'left' ? deleteThreshold : detailsThreshold;
        const maxTravel = Math.min(w * 0.55, thresh + 54);
        const mag = absDx <= thresh
          ? absDx
          : Math.min(maxTravel, thresh + (absDx - thresh) * 0.28);
        const offset = dir === 'left' ? -mag : mag;
        scheduleSwipeVisual(offset, absDx, dir);
        return;
      }

      if (mode === 'reorder') {
        if (rawEvent && rawEvent.cancelable) {
          rawEvent.preventDefault();
        }
        updateReorderPosition(clientY);
      }
    }

    function endGesture(cancelled) {
      clearLongPress();
      stopAutoScroll();
      if (rafId != null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (!activeCard) {
        mode = 'idle';
        return;
      }

      const prevMode = mode;
      const row = activeRow;
      const card = activeCard;
      const delBg = activeDeleteBg;
      const detBg = activeDetailsBg;
      const sid = activeStudentId;
      const dir = swipeDir;
      const absDx = lastAbsDx;

      mode = 'idle';
      swipeDir = null;
      activeRow = null;
      activeCard = null;
      activeDeleteBg = null;
      activeDetailsBg = null;
      activeStudentId = null;

      if (prevMode === 'reorder' && row) {
        _lastSwipeEndAt = Date.now();
        document.body.classList.remove('tt-reordering');
        row.style.transition = 'transform 180ms cubic-bezier(0.22, 1, 0.36, 1)';
        row.style.transform = 'translate3d(0, 0, 0) scale(1)';
        setTimeout(() => {
          row.classList.remove('is-dragging');
          row.style.transition = '';
          row.style.transform = '';
        }, 190);

        const newOrderIds = getRows().map(r => r.dataset.studentId).filter(Boolean);
        const changed = newOrderIds.length === initialOrderIds.length &&
          newOrderIds.some((id, i) => id !== initialOrderIds[i]);
        if (changed && typeof reorderClassStudents === 'function') {
          reorderClassStudents(classId, newOrderIds);
        }
        return;
      }

      if (prevMode === 'swipe') {
        if (absDx > 10) {
          _lastSwipeEndAt = Date.now();
        }
        const triggeredDelete = !cancelled && dir === 'left' && absDx >= deleteThreshold && sid;
        const triggeredDetails = !cancelled && dir === 'right' && absDx >= detailsThreshold && sid;

        // Spring card cleanly back to 0px
        card.classList.remove('swiping');
        card.classList.add('spring-back');
        card.style.transform = 'translate3d(0, 0, 0)';
        if (delBg) {
          delBg.style.opacity = '0';
          delBg.classList.remove('threshold-reached');
        }
        if (detBg) {
          detBg.style.opacity = '0';
          detBg.classList.remove('threshold-reached');
        }
        setTimeout(() => {
          card.classList.remove('spring-back');
        }, 260);

        if (triggeredDelete) {
          window.confirmDeleteStudent(sid);
        } else if (triggeredDetails) {
          openStudentDetails(sid);
        }
      }
    }

    // Suppress native long-press context menu while pressing/reordering a student card
    containerEl.addEventListener('contextmenu', function (e) {
      if (mode === 'reorder' || longPressTimer != null) {
        e.preventDefault();
      }
    });

    // Touch events (mobile primary path)
    containerEl.addEventListener('touchstart', function (e) {
      if (!e.touches || e.touches.length !== 1) return;
      const t0 = e.touches[0];
      startGesture(t0.clientX, t0.clientY, e.target, true);
    }, { passive: true });

    containerEl.addEventListener('touchmove', function (e) {
      if (!activeCard || !e.touches || e.touches.length !== 1) return;
      const t0 = e.touches[0];
      moveGesture(t0.clientX, t0.clientY, e);
    }, { passive: false });

    containerEl.addEventListener('touchend', function () {
      endGesture(false);
    }, { passive: true });

    containerEl.addEventListener('touchcancel', function () {
      endGesture(true);
    }, { passive: true });

    // Mouse drag + hold fallback for desktop / trackpad
    containerEl.addEventListener('mousedown', function (e) {
      if (e.button !== 0) return;
      if (e.target && e.target.closest && e.target.closest('button, a, input, select, textarea')) return;
      if (startGesture(e.clientX, e.clientY, e.target, true)) {
        isMouseDown = true;
      }
    });

    window.addEventListener('mousemove', function (e) {
      if (!isMouseDown || !activeCard) return;
      moveGesture(e.clientX, e.clientY, e);
    });

    window.addEventListener('mouseup', function () {
      if (!isMouseDown) return;
      isMouseDown = false;
      endGesture(false);
    });
  }

  const studentsContainer = qs('studentsContainer');
  if (studentsContainer) {
    attachStudentCardGestures(studentsContainer);
    studentsContainer.addEventListener('click', function(e) {
      // Suppress accidental card navigation right after completing a swipe or drag-reorder
      if (Date.now() - _lastSwipeEndAt < 320) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      const actionEl = e.target.closest('[data-action]');
      if (!actionEl) return;
      const action = actionEl.dataset.action;
      const sid = actionEl.dataset.studentId;
      if (!sid) return;
      const encClassId = encodeURIComponent(classId || '');
      const encStudentId = encodeURIComponent(sid);
      if (action === 'open-fees') {
        e.stopPropagation();
        location.href = `fees.html?classId=${encClassId}&studentId=${encStudentId}`;
      } else if (action === 'toggle-star') {
        e.stopPropagation();
        window.toggleStar(sid);
      } else if (action === 'take-record') {
        e.stopPropagation();
        const dateQuery = activeSessionDate ? `&date=${encodeURIComponent(activeSessionDate)}` : '';
        location.href = `record.html?classId=${encClassId}&studentId=${encStudentId}${dateQuery}`;
      } else if (action === 'open-student') {
        openStudentDetails(sid);
      }
    });
  }

  const weekBtn = qs('weeklyReportBtn');
  if (weekBtn) weekBtn.onclick = () => {
    const students = getStudentsByClass(classId);
    if (!students.length) return showToast(t('noStudentsAlert'), 'warn');
    showStudentReportPicker('weekly', classId);
  };

  const monthBtn = qs('monthlyReportBtn');
  if (monthBtn) monthBtn.onclick = () => {
    const students = getStudentsByClass(classId);
    if (!students.length) return showToast(t('noStudentsAlert'), 'warn');
    showStudentReportPicker('monthly', classId);
  };

  const exportBtn = qs('exportBtn');
  if (exportBtn) exportBtn.onclick = () => exportClassToExcel(classId);

  const searchInput = qs('searchInput');
  if (searchInput) searchInput.oninput = renderPage;

  renderPage();
})();