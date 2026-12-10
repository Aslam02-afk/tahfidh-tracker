// js/home.js

// Display Hijri and Gregorian dates
function initDates() {
  const now = new Date();
  const lang = getLang();
  const locale = lang === 'ar' ? 'ar-SA' : 'en-US';

  const gregorian = new Intl.DateTimeFormat(locale, {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', calendar: 'gregory'
  }).format(now);

  const hijri = typeof formatHijriDate === 'function'
    ? formatHijriDate(now, { lang, includeWeekday: true })
    : '';

  const hijriEl = document.getElementById('hijriDate');
  const gregEl  = document.getElementById('gregorianDate');
  if (hijriEl) hijriEl.textContent = hijri;
  if (gregEl)  gregEl.textContent  = gregorian;

  const wm = document.getElementById('watermark');
  if (wm) {
    const zap = typeof ttIcon === 'function' ? ttIcon('zap', { size: 13 }) : '';
    const txt = lang === 'en' ? 'Powered by AL HUDAA Program' : 'برعاية برنامج الهدى';
    wm.innerHTML = `<span style="display:inline-flex; align-items:center; gap:5px;">${zap}<span>${escapeHtml(txt)}</span></span>`;
  }
}
initDates();

function goToAddClass() {
  location.href = 'add-class.html';
}

function renderClasses() {
  const container = qs('classesContainer');
  if (!container) return;
  const data = dbLoad();
  const today = localDateStr();

  if (data.halaqah.length === 0) {
    container.innerHTML = `
      <div class="card" style="text-align:center; padding:2rem; color:var(--text-muted);">
        <div style="margin-bottom:10px;"><img src="icons/Quran icon.svg" style="width:40px; height:40px;" alt=""></div>
        <div style="font-weight:700;">${t('noClassesYet')}</div>
        <div style="font-size:0.85rem; margin-top:6px;">${t('noClassesHint')}</div>
      </div>`;
    return;
  }

  container.innerHTML = data.halaqah.map(h => {
    const students = data.students.filter(s => s.classId === h.id);
    const doneToday = data.records.filter(r => r.classId === h.id && r.date === today).length;
    const pct = students.length ? Math.round(doneToday / students.length * 100) : 0;
    const CARD_THEMES = { pink: 'Pink_theme.png', green: 'green_theme.png', purple: 'puple_theme.png' };
    const cardBgStyle = (h.cardTheme && CARD_THEMES[h.cardTheme])
      ? `background-image:url('themes/${CARD_THEMES[h.cardTheme]}'); background-size:cover; background-repeat:no-repeat; background-position:center;`
      : '';
    const genderIcon = h.teacherGender === 'female' ? 'female teacher icon' : 'male teacher icon';
    const nightTimes = { evening: 1, fajr: 1, maghrib: 1, isha: 1 };
    const timeIcon = nightTimes[h.classTime] ? 'night time icon' : 'day time icon';
    const salahLabel = h.classTime === 'custom' && h.classTimeCustom
      ? h.classTimeCustom
      : (t(h.classTime) !== h.classTime ? t(h.classTime) : '');
    const isTeacherFemale = h.teacherGender === 'female';
    const teacherBorder = isTeacherFemale ? '#FF5C77' : 'var(--color-secondary)';
    const validPhoto = safePhotoUrl(h.teacherPhoto);
    const isIdbPhoto = typeof TahfidhPhotoStore !== 'undefined' && TahfidhPhotoStore && TahfidhPhotoStore.isIdbRef(h.teacherPhoto);
    const loadedTeacherStyle = `width:52px; height:52px; border-radius:50%; object-fit:cover; border:2px solid ${teacherBorder}; flex-shrink:0;`;
    const fallbackTeacherStyle = `width:52px; height:52px; border-radius:50%; border:2px solid ${teacherBorder}; padding:10px; background:var(--card-bg); flex-shrink:0;`;
    const photoRefAttr = isIdbPhoto && !validPhoto
      ? ` data-photo-ref="${escapeHtml(h.teacherPhoto)}" data-photo-style-loaded="${escapeHtml(loadedTeacherStyle)}"`
      : '';
    const teacherImgHtml = validPhoto
      ? `<img src="${validPhoto}" alt="" style="${loadedTeacherStyle}">`
      : `<img src="icons/${genderIcon}.svg" alt="" style="${fallbackTeacherStyle}"${photoRefAttr}>`;
    const safeId = escapeHtml(h.id);

    return `
      <article class="card" style="cursor:pointer; position:relative; ${cardBgStyle}" data-action="open-class" data-class-id="${safeId}">
        <button type="button" style="position:absolute;top:10px;inset-inline-end:10px;background:none;border:none;padding:5px;cursor:pointer;opacity:0.45;z-index:1;"
          data-action="edit-class" data-class-id="${safeId}" aria-label="${escapeHtml(t('edit'))}">
          <img src="icons/edit icon.svg" style="width:18px;height:18px;" alt="">
        </button>
        <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px;">
          ${teacherImgHtml}
          <div style="flex:1;">
            <div style="font-size:1.1rem; font-weight:900;">${escapeHtml(h.name)}</div>
            <div style="margin-top:4px; color:var(--text-muted); font-size:0.9rem;">${escapeHtml(t('teacher'))}: ${escapeHtml(h.teacher || '—')}</div>
            <div style="display:flex; gap:8px; margin-top:6px; align-items:center;">
              <img src="icons/${timeIcon}.svg" style="width:18px; height:18px; opacity:0.7;" alt="">
              ${salahLabel ? `<span style="font-size:0.8rem; color:var(--text-muted);">${escapeHtml(salahLabel)}</span>` : ''}
            </div>
          </div>
          <div style="text-align:center; background:var(--surface-subtle); border:1px solid var(--color-border-subtle); padding:8px 14px; border-radius:12px; min-width:54px;">
            <div class="class-count-num">${students.length}</div>
            <div style="font-size:0.7rem; color:var(--text-muted);">${escapeHtml(t('student'))}</div>
          </div>
        </div>
        <div style="margin-top:10px;">
          <div style="display:flex; justify-content:space-between; font-size:0.8rem; margin-bottom:4px;">
            <span>${escapeHtml(t('progressToday'))}</span>
            <span style="font-weight:700;">${doneToday} / ${students.length}</span>
          </div>
          <div style="background:var(--border); border-radius:6px; height:6px; overflow:hidden;">
            <div class="progress-fill" style="width:${pct}%;"></div>
          </div>
        </div>
        <div style="display:flex; gap:8px; margin-top:12px;">
          <button type="button" class="btn btn-danger-soft" style="flex:1; padding:0.35rem 0.8rem; display:flex; align-items:center; justify-content:center; gap:6px;"
            data-action="delete-class" data-class-id="${safeId}" aria-label="${escapeHtml(getLang() === 'en' ? 'Delete class' : 'حذف الحلقة')}">
            <img src="icons/delete icon.svg" style="width:18px; height:18px;" alt="">
          </button>
        </div>
      </article>`;
  }).join('');
  if (typeof TahfidhPhotoStore !== 'undefined' && TahfidhPhotoStore) {
    TahfidhPhotoStore.hydrateDomImages(container);
  }
}

async function confirmDeleteClass(id, name) {
  const h = getHalaqahById(id);
  const label = name !== undefined ? name : (h ? h.name : '');
  const isAr = getLang() !== 'en';
  const confirmed = await showConfirm(t('confirmDeleteClass').replace('$1', label), {
    title: isAr ? 'حذف الحلقة' : 'Delete Class',
    confirmText: isAr ? 'حذف' : 'Delete',
    cancelText: isAr ? 'إلغاء' : 'Cancel',
    danger: true
  });
  if (confirmed) {
    deleteClass(id);
    renderClasses();
    showToast(isAr ? 'تم حذف الحلقة' : 'Class deleted', 'ok');
  }
}

(function bindClassesDelegation() {
  const container = qs('classesContainer');
  if (!container || container._delegated) return;
  container._delegated = true;
  container.addEventListener('click', function(e) {
    const actionEl = e.target.closest('[data-action]');
    if (!actionEl) return;
    const action = actionEl.dataset.action;
    const id = actionEl.dataset.classId;
    if (!id) return;
    if (action === 'edit-class') {
      e.stopPropagation();
      location.href = 'add-class.html?classId=' + encodeURIComponent(id);
    } else if (action === 'delete-class') {
      e.stopPropagation();
      confirmDeleteClass(id);
    } else if (action === 'open-class') {
      location.href = 'class.html?classId=' + encodeURIComponent(id);
    }
  });
})();

window.onHomeTabActive = function() {
  initDates();
  renderClasses();
};

renderClasses();

// Run home-only prompts once when Home initializes
(function initHomePromptsOnce() {
  if (window._homePromptsRan) return;
  window._homePromptsRan = true;
  if (typeof checkBackupReminder === 'function') checkBackupReminder();
  if (typeof checkRatePrompt === 'function') checkRatePrompt();
})();
