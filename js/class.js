// js/class.js
(function () {
  const classId = getQueryParam("classId");
  const today   = localDateStr();
  let activeSessionDate = today;
  let _bulkSaving = false;
  let _lastSwipeEndAt = 0;
  const uncheckedBulkIds = new Set();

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

    const students = data.students.filter(s => s.classId === classId);
    const query    = (qs('searchInput') ? qs('searchInput').value : '').trim().toLowerCase();
    const tzToday  = halaqah ? getNowInTimezone(halaqah.timezone).dateStr : today;
    const todayOff = halaqah ? getOffDayInfo(halaqah, tzToday) : { isOff: false };

    // Initialize session date on first render
    const bulkDateEl = qs('bulkDarsDate');
    if (bulkDateEl && !bulkDateEl.value) {
      activeSessionDate = tzToday;
      bulkDateEl.value = activeSessionDate;
    } else if (!bulkDateEl) {
      activeSessionDate = tzToday;
    }

    renderHolidayBanner(halaqah, tzToday);
    syncClassSessionUI(students);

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

      const isArCard = getLang() !== 'en';
      return `
        <div class="swipe-student-row" data-student-id="${safeStudentId}">
          <div class="swipe-delete-bg" aria-hidden="true">
            <div class="swipe-delete-indicator">
              ${iconSvg('trash', { size: 22 })}
              <span>${escapeHtml(isArCard ? 'حذف' : 'Delete')}</span>
            </div>
          </div>
          <article class="card swipe-student-card" style="cursor:pointer;" data-action="open-student" data-student-id="${safeStudentId}">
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
                <button type="button" style="background:none; border:none; padding:2px; cursor:pointer; display:flex; align-items:center;" data-action="toggle-star" data-student-id="${safeStudentId}" aria-label="${escapeHtml(getLang() === 'en' ? 'Toggle favorite' : 'تفضيل الطالب')}">
                  <img src="icons/${s.starred ? 'star-gold icon.svg' : 'star-outline icon.svg'}" style="width:20px; height:20px;" alt="">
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

  // ── Class Session Selector & Bulk Custom Dars / Lecture Panel ─────────────
  function updateBulkSelectionCount(totalCount) {
    const listEl = qs('bulkDarsStudentList');
    const allBox = qs('bulkDarsSelectAll');
    const badge  = qs('bulkDarsCountBadge');
    if (!listEl) return;
    const boxes = Array.from(listEl.querySelectorAll('input[type="checkbox"][data-bulk-sid]'));
    const checked = boxes.filter(cb => cb.checked).length;
    const total = typeof totalCount === 'number' ? totalCount : boxes.length;
    if (badge) badge.textContent = `${checked}/${total}`;
    if (allBox) {
      allBox.checked = total > 0 && checked === total;
      allBox.indeterminate = checked > 0 && checked < total;
    }
  }

  function renderBulkChecklist(students) {
    const listEl = qs('bulkDarsStudentList');
    if (!listEl) return;
    const isAr = getLang() !== 'en';
    if (!students || !students.length) {
      listEl.innerHTML = `<div style="font-size:0.8rem; color:var(--text-muted); padding:6px 2px;">${escapeHtml(isAr ? 'لا يوجد طلاب في هذه الحلقة' : 'No students in this class')}</div>`;
      updateBulkSelectionCount(0);
      return;
    }
    listEl.innerHTML = students.map(s => {
      const sid = String(s.id);
      const isChecked = !uncheckedBulkIds.has(sid);
      return `<label class="bulk-student-item">
        <input type="checkbox" data-bulk-sid="${escapeHtml(sid)}" ${isChecked ? 'checked' : ''} />
        <span>${escapeHtml(s.name)}</span>
      </label>`;
    }).join('');
    updateBulkSelectionCount(students.length);
  }

  function syncClassSessionUI(students) {
    const sel = qs('classSessionSelect');
    const panel = qs('bulkDarsPanel');
    const hijriEl = qs('classSessionHijri');
    const mode = typeof getClassSessionDefault === 'function'
      ? getClassSessionDefault(classId, activeSessionDate)
      : 'tahfidh';

    if (sel) sel.value = mode;
    if (hijriEl && typeof formatHijriDate === 'function') {
      hijriEl.textContent = formatHijriDate(activeSessionDate, { includeWeekday: false });
    }
    if (panel) {
      const showBulk = mode === 'dars';
      panel.style.display = showBulk ? 'block' : 'none';
      if (showBulk) {
        renderBulkChecklist(students || getStudentsByClass(classId));
      }
    }
  }

  const classSessionSelect = qs('classSessionSelect');
  if (classSessionSelect) {
    classSessionSelect.onchange = function () {
      const mode = this.value;
      if (typeof setClassSessionDefault === 'function') {
        setClassSessionDefault(classId, activeSessionDate, mode);
      }
      syncClassSessionUI(getStudentsByClass(classId));
    };
  }

  const bulkDarsDateEl = qs('bulkDarsDate');
  if (bulkDarsDateEl) {
    bulkDarsDateEl.onchange = function () {
      if (!this.value) return;
      activeSessionDate = this.value;
      const mode = qs('classSessionSelect') ? qs('classSessionSelect').value : 'dars';
      if (typeof setClassSessionDefault === 'function') {
        setClassSessionDefault(classId, activeSessionDate, mode);
      }
      syncClassSessionUI(getStudentsByClass(classId));
    };
  }

  const bulkSelectAllEl = qs('bulkDarsSelectAll');
  if (bulkSelectAllEl) {
    bulkSelectAllEl.onchange = function () {
      const listEl = qs('bulkDarsStudentList');
      if (!listEl) return;
      const checkAll = this.checked;
      listEl.querySelectorAll('input[type="checkbox"][data-bulk-sid]').forEach(cb => {
        cb.checked = checkAll;
        const sid = cb.dataset.bulkSid;
        if (checkAll) uncheckedBulkIds.delete(sid);
        else uncheckedBulkIds.add(sid);
      });
      updateBulkSelectionCount();
    };
  }

  const bulkListEl = qs('bulkDarsStudentList');
  if (bulkListEl) {
    bulkListEl.addEventListener('change', function (e) {
      const cb = e.target.closest('input[type="checkbox"][data-bulk-sid]');
      if (!cb) return;
      const sid = cb.dataset.bulkSid;
      if (cb.checked) uncheckedBulkIds.delete(sid);
      else uncheckedBulkIds.add(sid);
      updateBulkSelectionCount();
    });
  }

  const bulkSaveBtn = qs('bulkDarsSaveBtn');
  if (bulkSaveBtn) {
    bulkSaveBtn.onclick = function () {
      if (_bulkSaving) return;
      const isAr = getLang() !== 'en';
      const topicEl = qs('bulkDarsTopic');
      const noteEl  = qs('bulkDarsNote');
      const topic = topicEl ? topicEl.value.trim() : '';
      const note  = noteEl  ? noteEl.value.trim()  : '';

      if (!topic) {
        showToast(isAr ? 'يرجى كتابة موضوع الدرس أو المحاضرة' : 'Please enter the lecture or lesson topic', 'warn');
        if (topicEl) topicEl.focus();
        return;
      }

      const listEl = qs('bulkDarsStudentList');
      const selectedIds = listEl
        ? Array.from(listEl.querySelectorAll('input[type="checkbox"][data-bulk-sid]:checked')).map(cb => cb.dataset.bulkSid)
        : [];

      if (!selectedIds.length) {
        showToast(isAr ? 'يرجى تحديد طالب واحد على الأقل' : 'Please select at least one student', 'warn');
        return;
      }

      _bulkSaving = true;
      bulkSaveBtn.disabled = true;
      try {
        const res = bulkSaveClassDars({
          classId: classId,
          date: activeSessionDate,
          topic: topic,
          note: note,
          studentIds: selectedIds
        });

        if (!res || !res.ok) {
          showToast(isAr ? 'تعذّر حفظ الدرس' : 'Could not save lecture', 'error');
          return;
        }

        if (topicEl) topicEl.value = '';
        if (noteEl)  noteEl.value  = '';
        renderPage();
        showToast(
          isAr
            ? `تم حفظ الدرس لجميع الطلاب المحددين (${res.count})`
            : `Saved lecture to ${res.count} student${res.count === 1 ? '' : 's'}`,
          'ok'
        );
      } finally {
        setTimeout(() => {
          _bulkSaving = false;
          bulkSaveBtn.disabled = false;
        }, 350);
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

  // ── Swipe-Left-to-Delete Gesture (Touch + Mouse) ─────────────────────────
  function attachSwipeToDelete(containerEl) {
    if (!containerEl) return;

    let activeRow = null;
    let activeCard = null;
    let activeBg = null;
    let activeStudentId = null;
    let startX = 0;
    let startY = 0;
    let lastAbsDx = 0;
    let threshold = 110;
    let locked = null; // null | 'x' | 'y'
    let rafId = null;
    let pendingOffset = 0;
    let isMouseDown = false;

    function applyDragVisual(offset, absDx) {
      if (!activeCard) return;
      activeCard.style.transform = `translate3d(${offset.toFixed(1)}px, 0, 0)`;
      if (activeBg) {
        activeBg.style.opacity = String(Math.min(1, absDx / 36));
        activeBg.classList.toggle('threshold-reached', absDx >= threshold);
      }
    }

    function scheduleVisual(offset, absDx) {
      pendingOffset = offset;
      lastAbsDx = absDx;
      if (rafId != null) return;
      rafId = requestAnimationFrame(() => {
        rafId = null;
        applyDragVisual(pendingOffset, lastAbsDx);
      });
    }

    function startDrag(clientX, clientY, target) {
      // Do not hijack button clicks directly if user just taps a button
      const row = target && target.closest ? target.closest('.swipe-student-row') : null;
      if (!row) return false;
      const card = row.querySelector('.swipe-student-card');
      const bg = row.querySelector('.swipe-delete-bg');
      if (!card) return false;

      activeRow = row;
      activeCard = card;
      activeBg = bg;
      activeStudentId = row.dataset.studentId || null;
      startX = clientX;
      startY = clientY;
      lastAbsDx = 0;
      locked = null;
      const w = card.offsetWidth || 320;
      threshold = Math.min(132, Math.max(92, Math.round(w * 0.34)));
      card.classList.remove('spring-back');
      return true;
    }

    function moveDrag(clientX, clientY, rawEvent) {
      if (!activeCard) return;
      const dx = clientX - startX;
      const dy = clientY - startY;

      if (locked === null) {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        if (Math.abs(dy) > Math.abs(dx)) {
          locked = 'y';
          return;
        }
        if (dx < 0) {
          locked = 'x';
          activeCard.classList.add('swiping');
        } else {
          locked = 'y';
          return;
        }
      }

      if (locked !== 'x') return;
      if (rawEvent && rawEvent.cancelable) {
        rawEvent.preventDefault();
      }

      const absDx = Math.max(0, -dx);
      const w = activeCard.offsetWidth || 320;
      const maxTravel = Math.min(w * 0.55, threshold + 54);
      let offset;
      if (absDx <= threshold) {
        offset = -absDx;
      } else {
        // Subtle resistance past the delete threshold
        offset = -Math.min(maxTravel, threshold + (absDx - threshold) * 0.28);
      }
      scheduleVisual(offset, absDx);
    }

    function endDrag(cancelled) {
      if (rafId != null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (!activeCard) return;

      const card = activeCard;
      const bg = activeBg;
      const sid = activeStudentId;
      const didSwipe = locked === 'x' && lastAbsDx > 10;
      const triggeredDelete = !cancelled && locked === 'x' && lastAbsDx >= threshold && sid;

      activeRow = null;
      activeCard = null;
      activeBg = null;
      activeStudentId = null;
      locked = null;

      if (didSwipe) {
        _lastSwipeEndAt = Date.now();
      }

      // Smoothly spring card back to 0px
      card.classList.remove('swiping');
      card.classList.add('spring-back');
      card.style.transform = 'translate3d(0, 0, 0)';
      if (bg) {
        bg.style.opacity = '0';
        bg.classList.remove('threshold-reached');
      }

      setTimeout(() => {
        card.classList.remove('spring-back');
      }, 260);

      if (triggeredDelete) {
        window.confirmDeleteStudent(sid);
      }
    }

    // Touch events (primary mobile path; passive:false on touchmove only prevents default when locked==='x')
    containerEl.addEventListener('touchstart', function (e) {
      if (!e.touches || e.touches.length !== 1) return;
      const t0 = e.touches[0];
      startDrag(t0.clientX, t0.clientY, e.target);
    }, { passive: true });

    containerEl.addEventListener('touchmove', function (e) {
      if (!activeCard || !e.touches || e.touches.length !== 1) return;
      const t0 = e.touches[0];
      moveDrag(t0.clientX, t0.clientY, e);
    }, { passive: false });

    containerEl.addEventListener('touchend', function () {
      endDrag(false);
    }, { passive: true });

    containerEl.addEventListener('touchcancel', function () {
      endDrag(true);
    }, { passive: true });

    // Mouse drag fallback for desktop / trackpad testing
    containerEl.addEventListener('mousedown', function (e) {
      if (e.button !== 0) return;
      if (e.target && e.target.closest && e.target.closest('button, a, input, select, textarea')) return;
      if (startDrag(e.clientX, e.clientY, e.target)) {
        isMouseDown = true;
      }
    });

    window.addEventListener('mousemove', function (e) {
      if (!isMouseDown || !activeCard) return;
      moveDrag(e.clientX, e.clientY, e);
    });

    window.addEventListener('mouseup', function () {
      if (!isMouseDown) return;
      isMouseDown = false;
      endDrag(false);
    });
  }

  const studentsContainer = qs('studentsContainer');
  if (studentsContainer) {
    attachSwipeToDelete(studentsContainer);
    studentsContainer.addEventListener('click', function(e) {
      // Suppress accidental card navigation right after completing a swipe gesture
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