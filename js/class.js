// js/class.js
(function () {
  const classId = getQueryParam("classId");
  const today   = localDateStr();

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
                <span>🌙</span>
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
    } else {
      banner.innerHTML = '';
    }
  }

  function renderPage() {
    if (classId && typeof finalizeAutoAbsences === 'function') {
      finalizeAutoAbsences(classId);
    }
    const data    = dbLoad();
    const halaqah = data.halaqah.find(h => h.id === classId);
    const students = data.students.filter(s => s.classId === classId);
    const query    = (qs('searchInput') ? qs('searchInput').value : '').trim().toLowerCase();
    const tzToday  = halaqah ? getNowInTimezone(halaqah.timezone).dateStr : today;
    const todayOff = halaqah ? getOffDayInfo(halaqah, tzToday) : { isOff: false };

    renderHolidayBanner(halaqah, tzToday);

    if (qs('className'))    qs('className').textContent    = halaqah ? halaqah.name : '';
    if (qs('teacherName'))  qs('teacherName').textContent  = halaqah ? (halaqah.teacher || '—') : '';
    if (qs('studentCount')) qs('studentCount').textContent  = students.length;

    const filtered = query ? students.filter(s => s.name.toLowerCase().includes(query)) : students;
    const container = qs('studentsContainer');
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

      const courseKey = s.course === 'talqin' ? 'courseTalqin' : s.course === 'murajaah' ? 'courseMurajaah' : s.course === 'qaida' ? 'courseQaida' : 'courseHifdh';
      const courseCls = s.course === 'talqin' ? 'course-badge-talqin' : s.course === 'murajaah' ? 'course-badge-murajaah' : s.course === 'qaida' ? 'course-badge-qaida' : 'course-badge-hifdh';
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

      // Pause/hide "not recorded today" warning nudges during holidays and weekends
      const dailyStatusHtml = todayOff.isOff
        ? `<div style="margin-top:4px; font-size:0.8rem; color:var(--color-primary-mid); font-weight:700;">
             ${escapeHtml(todayOff.type === 'holiday'
               ? (getLang() === 'ar' ? 'إجازة' : 'Holiday')
               : (getLang() === 'ar' ? 'عطلة أسبوعية' : 'Weekend'))}
           </div>`
        : `<div style="margin-top:4px; font-size:0.82rem; color:${hasRecord ? '#16A34A' : 'var(--text-muted)'}; font-weight:700;">
             ${escapeHtml(hasRecord ? t('recordedToday') : t('notRecorded'))}
           </div>`;

      return `
        <article class="card" style="cursor:pointer; position:relative;" data-action="open-student" data-student-id="${safeStudentId}">
          <div style="display:flex; align-items:center; gap:12px;">
            <img src="${studentImgSrc}" alt="" style="${studentImgStyle}"${photoRefAttr}>
            <div style="flex:1;">
              <div style="font-size:1.05rem; font-weight:900; display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                ${escapeHtml(s.name)}
                <span class="course-badge ${courseCls}">${escapeHtml(t(courseKey))}</span>
              </div>
              ${dailyStatusHtml}
              ${reportBadge}
            </div>
            <div style="display:flex; flex-direction:column; align-items:center; gap:8px;">
              ${feeIcon}
              <button type="button" style="background:none; border:none; padding:2px; cursor:pointer; display:flex; align-items:center;" data-action="toggle-star" data-student-id="${safeStudentId}" aria-label="${escapeHtml(getLang() === 'en' ? 'Toggle favorite' : 'تفضيل الطالب')}">
                <img src="icons/${s.starred ? 'star-gold icon.svg' : 'star-outline icon.svg'}" style="width:20px; height:20px;" alt="">
              </button>
              <a href="add-student.html?classId=${encClassId}&studentId=${encStudentId}"
                style="display:flex; align-items:center; opacity:0.45;"
                data-action="edit-student" aria-label="${escapeHtml(t('edit'))}">
                <img src="icons/edit icon.svg" style="width:16px; height:16px;" alt="">
              </a>
            </div>
          </div>
          <div style="display:flex; gap:8px; margin-top:10px;">
            <button type="button" class="btn btn-success" style="flex:1; display:flex; align-items:center; justify-content:center; gap:6px;"
              data-action="take-record" data-student-id="${safeStudentId}">
              <img src="icons/file icon.svg" style="width:16px; height:16px; filter:brightness(0) invert(1);" alt="">
              <span>${escapeHtml(t('takeRecord'))}</span>
            </button>
            <button type="button" class="btn btn-danger-soft" style="display:flex; align-items:center; justify-content:center; padding:0.5rem 0.75rem;"
              data-action="delete-student" data-student-id="${safeStudentId}" aria-label="${escapeHtml(getLang() === 'en' ? 'Delete student' : 'حذف الطالب')}"><img src="icons/delete icon.svg" style="width:18px; height:18px;" alt=""></button>
          </div>
        </article>`;
    }).join('');
    if (typeof TahfidhPhotoStore !== 'undefined' && TahfidhPhotoStore) {
      TahfidhPhotoStore.hydrateDomImages(container);
    }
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
      title: isAr ? 'حذف الطالب' : 'Delete Student',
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

  const studentsContainer = qs('studentsContainer');
  if (studentsContainer) {
    studentsContainer.addEventListener('click', function(e) {
      const actionEl = e.target.closest('[data-action]');
      if (!actionEl) return;
      const action = actionEl.dataset.action;
      if (action === 'edit-student') {
        e.stopPropagation();
        return;
      }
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
        location.href = `record.html?classId=${encClassId}&studentId=${encStudentId}`;
      } else if (action === 'delete-student') {
        e.stopPropagation();
        window.confirmDeleteStudent(sid);
      } else if (action === 'open-student') {
        location.href = `student-detail.html?classId=${encClassId}&studentId=${encStudentId}`;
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