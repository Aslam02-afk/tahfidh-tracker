// js/teacher-absence-page.js — Dedicated Teacher's Absence Notice Management Page (linked from Settings)
(function () {
  const isAr = getLang() === 'ar';
  const locale = isAr ? 'ar-SA' : 'en-US';
  const fromParam = getQueryParam('from') || '';
  let activeClassId = getQueryParam('classId') || '';

  function formatPrettyDate(ymd) {
    if (!ymd) return '';
    return new Date(ymd + 'T00:00:00').toLocaleDateString(locale, {
      month: 'short', day: 'numeric', year: 'numeric', calendar: 'gregory'
    });
  }

  const backBtn = qs('taBackBtn');
  if (backBtn) {
    backBtn.onclick = function () {
      if (fromParam === 'class-settings' && activeClassId) {
        location.href = 'class-settings.html?classId=' + encodeURIComponent(activeClassId);
      } else {
        location.href = 'settings.html';
      }
    };
  }

  function updateHeaderSub() {
    const h = activeClassId ? getHalaqahById(activeClassId) : null;
    if (qs('taClassSub')) {
      qs('taClassSub').textContent = h ? (h.name + (h.teacher ? ' — ' + h.teacher : '')) : '';
    }
  }

  function renderList() {
    const h = activeClassId ? getHalaqahById(activeClassId) : null;
    const listEl = qs('taNoticesList');
    if (!listEl || !h || typeof getClassTeacherAbsences !== 'function') return;

    const notices = getClassTeacherAbsences(h);
    if (!notices.length) {
      listEl.innerHTML = `<div style="text-align:center; padding:16px; font-size:0.84rem; color:var(--text-muted);">${escapeHtml(t('noTeacherAbsencesYet'))}</div>`;
      return;
    }

    const TA = window.TahfidhTeacherAbsence;
    const sendSvg = typeof ttIcon === 'function' ? ttIcon('send', { size: 15 }) : '';
    const trashSvg = typeof ttIcon === 'function' ? ttIcon('trash', { size: 15 }) : '';

    listEl.innerHTML = notices.map(n => {
      const safeId = escapeHtml(n.id);
      const modeTxt = TA ? TA.getModeLabel(n.mode, isAr ? 'ar' : 'en') : n.mode;
      const rangeTxt = n.toDate > n.fromDate
        ? `${formatPrettyDate(n.fromDate)} → ${formatPrettyDate(n.toDate)}`
        : formatPrettyDate(n.fromDate);
      const daysTxt = TA && typeof TA.formatDayCount === 'function'
        ? TA.formatDayCount(n.dayCount || 1, isAr ? 'ar' : 'en')
        : String(n.dayCount || 1);
      const protTxt = n.protectAttendance
        ? (isAr ? 'الطلاب معذورون (دون غياب)' : 'Students excused (0 absences)')
        : (isAr ? 'حضور اعتيادي' : 'Normal roll call');

      return `
        <div class="class-recent-absence-row" style="padding:12px;">
          <div style="flex:1; min-width:170px;">
            <div style="font-weight:800; font-size:0.9rem; color:var(--color-primary);">
              ${escapeHtml(rangeTxt)}
              <span class="class-recent-day-pill">${escapeHtml(daysTxt)}</span>
            </div>
            <div style="font-size:0.78rem; color:var(--text-muted); margin-top:3px;">
              ${escapeHtml(modeTxt)} · ${escapeHtml(protTxt)}
            </div>
          </div>
          <div style="display:flex; gap:6px; flex-shrink:0; flex-wrap:wrap;">
            <button type="button" class="btn btn-primary" style="min-height:44px; padding:0 12px; font-size:0.8rem; display:inline-flex; align-items:center; gap:6px;" data-ta-action="open" data-ta-id="${safeId}">
              ${sendSvg}<span>${escapeHtml(t('viewResendNoticeBtn'))}</span>
            </button>
            <button type="button" class="btn btn-danger-soft" style="min-width:44px; min-height:44px; padding:0 10px; display:inline-flex; align-items:center; justify-content:center;" data-ta-action="delete" data-ta-id="${safeId}" aria-label="${escapeHtml(t('undoTeacherAbsenceBtn'))}">
              ${trashSvg}
            </button>
          </div>
        </div>`;
    }).join('');
  }

  function init() {
    const data = dbLoad();
    const classes = Array.isArray(data.halaqah) ? data.halaqah : [];
    const sel = qs('taClassSelect');
    const bar = qs('taClassSelectBar');
    const card = qs('taManagerCard');
    const empty = qs('taNoClassesCard');

    if (!classes.length) {
      if (bar) bar.style.display = 'none';
      if (card) card.style.display = 'none';
      if (empty) empty.style.display = 'block';
      return;
    }

    if (!activeClassId || !classes.some(c => c.id === activeClassId)) {
      activeClassId = classes[0].id;
    }
    if (sel) {
      sel.innerHTML = classes.map(c =>
        `<option value="${escapeHtml(c.id)}"${c.id === activeClassId ? ' selected' : ''}>${escapeHtml(c.name)}${c.teacher ? ' — ' + escapeHtml(c.teacher) : ''}</option>`
      ).join('');
      sel.onchange = function () {
        activeClassId = this.value;
        updateHeaderSub();
        renderList();
      };
    }

    if (qs('taCreateBtn')) {
      qs('taCreateBtn').onclick = function () {
        if (window.TahfidhTeacherAbsence && typeof window.TahfidhTeacherAbsence.openComposerModal === 'function') {
          window.TahfidhTeacherAbsence.openComposerModal(activeClassId, {
            onSaved: renderList,
            onDeleted: renderList
          });
        }
      };
    }

    if (qs('taNoticesList')) {
      qs('taNoticesList').addEventListener('click', async function (e) {
        const btn = e.target.closest('[data-ta-action]');
        if (!btn) return;
        const action = btn.dataset.taAction;
        const id = btn.dataset.taId;
        const h = getHalaqahById(activeClassId);
        const notices = typeof getClassTeacherAbsences === 'function' ? getClassTeacherAbsences(h) : [];
        const target = notices.find(x => x.id === id);
        if (!target) return;

        if (action === 'open' && window.TahfidhTeacherAbsence) {
          window.TahfidhTeacherAbsence.openComposerModal(activeClassId, {
            notice: target,
            onSaved: renderList,
            onDeleted: renderList
          });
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
          deleteTeacherAbsenceNotice(activeClassId, id);
          renderList();
          showToast(isAr ? 'تم حذف الإشعار واستعادة الأيام' : 'Notice deleted and dates restored', 'ok');
        }
      });
    }

    updateHeaderSub();
    renderList();
    if (typeof hydrateIcons === 'function') hydrateIcons(document);

    const deepId = getQueryParam('openAbsenceNoticeId');
    const deepDate = getQueryParam('openAbsenceDate');
    if (deepId || deepDate) {
      const h = getHalaqahById(activeClassId);
      const notices = typeof getClassTeacherAbsences === 'function' ? getClassTeacherAbsences(h) : [];
      const matched = deepId
        ? notices.find(n => n.id === deepId)
        : notices.find(n => deepDate >= n.fromDate && deepDate <= n.toDate);
      setTimeout(() => {
        if (window.TahfidhTeacherAbsence) {
          window.TahfidhTeacherAbsence.openComposerModal(activeClassId, {
            notice: matched || null,
            prefillDate: deepDate || '',
            onSaved: renderList,
            onDeleted: renderList
          });
        }
      }, 120);
    }
  }

  init();
})();
