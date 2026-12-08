// js/ui.js

function qs(id) { return document.getElementById(id); }
function getQueryParam(name) { return new URLSearchParams(window.location.search).get(name); }
function uid() { return Math.random().toString(36).substring(2, 10); }

function escapeHtml(val) {
  return String(val == null ? '' : val)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safePhotoUrl(url) {
  if (typeof url !== 'string') return '';
  const trimmed = url.trim();
  return /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)
    ? trimmed
    : '';
}

function compressImageFile(file, maxSize, quality) {
  const limit = maxSize || 256;
  const q = quality || 0.75;
  return new Promise((resolve, reject) => {
    if (!file || !file.type || !file.type.startsWith('image/')) {
      reject(new Error('invalid_image'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('read_failed'));
    reader.onload = function(e) {
      const img = new Image();
      img.onerror = () => reject(new Error('decode_failed'));
      img.onload = function() {
        let w = img.naturalWidth || img.width;
        let h = img.naturalHeight || img.height;
        if (!w || !h) { reject(new Error('invalid_dimensions')); return; }
        if (w > limit || h > limit) {
          if (w >= h) {
            h = Math.round((h * limit) / w);
            w = limit;
          } else {
            w = Math.round((w * limit) / h);
            h = limit;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        try {
          resolve(canvas.toDataURL('image/jpeg', q));
        } catch (err) {
          reject(err);
        }
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}

// ===== Dark Mode =====
function initDarkMode() {
  if (localStorage.getItem('darkMode') === '1') {
    document.documentElement.classList.add('dark');
  }
}

function toggleDarkMode() {
  const isDark = document.documentElement.classList.toggle('dark');
  localStorage.setItem('darkMode', isDark ? '1' : '0');
  updateDarkIcon();
}

function updateDarkIcon() {
  const btns = document.querySelectorAll('[data-dark-toggle], #darkToggle');
  if (!btns.length) return;
  const isDark = document.documentElement.classList.contains('dark');
  btns.forEach(btn => {
    const size = btn.dataset.iconSize || '20';
    btn.innerHTML = `<img src="icons/${isDark ? 'night time icon' : 'day time icon'}.svg" style="width:${size}px; height:${size}px; filter:brightness(0) invert(1);" alt="">`;
  });
}

initDarkMode();
updateDarkIcon();

// ===== Theme System =====
const THEME_FILES = {
  'green':  'themes/green_theme.png',
  'pink':   'themes/Pink_theme.png',
  'purple': 'themes/puple_theme.png'
};

function applyTheme(theme) {
  if (!theme || theme === 'none') {
    document.body.style.backgroundImage      = '';
    document.body.style.backgroundSize       = '';
    document.body.style.backgroundRepeat     = '';
    document.body.style.backgroundAttachment = '';
    document.body.style.backgroundPosition   = '';
  } else {
    const file = THEME_FILES[theme];
    if (!file) return;
    document.body.style.backgroundImage      = `url('${file}')`;
    document.body.style.backgroundSize       = 'cover';
    document.body.style.backgroundRepeat     = 'no-repeat';
    document.body.style.backgroundAttachment = 'fixed';
    document.body.style.backgroundPosition   = 'center center';
  }
}

function initTheme() {
  const saved = localStorage.getItem('appTheme') || 'none';
  applyTheme(saved);
  document.querySelectorAll('[data-theme]').forEach(btn => {
    btn.classList.toggle('theme-active', btn.dataset.theme === saved);
  });
}

function setTheme(theme) {
  localStorage.setItem('appTheme', theme);
  applyTheme(theme);
  document.querySelectorAll('[data-theme]').forEach(btn => {
    btn.classList.toggle('theme-active', btn.dataset.theme === theme);
  });
}

initTheme();

// Bottom navigation is now managed by the unified js/nav.js component.

// ===== Surah List & Exact Madani Ayah Counts (114 Surahs) =====
const SURAHS = [
  "الفاتحة","البقرة","آل عمران","النساء","المائدة","الأنعام","الأعراف","الأنفال",
  "التوبة","يونس","هود","يوسف","الرعد","إبراهيم","الحجر","النحل","الإسراء",
  "الكهف","مريم","طه","الأنبياء","الحج","المؤمنون","النور","الفرقان","الشعراء",
  "النمل","القصص","العنكبوت","الروم","لقمان","السجدة","الأحزاب","سبأ","فاطر",
  "يس","الصافات","ص","الزمر","غافر","فصلت","الشورى","الزخرف","الدخان",
  "الجاثية","الأحقاف","محمد","الفتح","الحجرات","ق","الذاريات","الطور","النجم",
  "القمر","الرحمن","الواقعة","الحديد","المجادلة","الحشر","الممتحنة","الصف",
  "الجمعة","المنافقون","التغابن","الطلاق","التحريم","الملك","القلم","الحاقة",
  "المعارج","نوح","الجن","المزمل","المدثر","القيامة","الإنسان","المرسلات",
  "النبأ","النازعات","عبس","التكوير","الانفطار","المطففين","الانشقاق","البروج",
  "الطارق","الأعلى","الغاشية","الفجر","البلد","الشمس","الليل","الضحى",
  "الشرح","التين","العلق","القدر","البينة","الزلزلة","العاديات","القارعة",
  "التكاثر","العصر","الهمزة","الفيل","قريش","الماعون","الكوثر","الكافرون",
  "النصر","المسد","الإخلاص","الفلق","الناس"
];

const SURAH_AYAH_COUNTS = [
  7,286,200,176,120,165,206,75,129,109,
  123,111,43,52,99,128,111,110,98,135,
  112,78,118,64,77,227,93,88,69,60,
  34,30,73,54,45,83,182,88,75,85,
  54,53,89,59,37,35,38,29,18,45,
  60,49,62,55,78,96,29,22,24,13,
  14,11,11,18,12,12,30,52,52,44,
  28,28,20,56,40,31,50,40,46,42,
  29,19,36,25,22,17,19,26,30,20,
  15,21,11,8,8,19,5,8,8,11,
  11,8,3,9,5,4,7,3,6,3,
  5,4,5,6
];

function getNextAyahPosition(surahName, ayahNum) {
  const cleanName = String(surahName || '').trim();
  const idx = SURAHS.indexOf(cleanName);
  if (idx < 0) return null;
  const maxAyah = SURAH_AYAH_COUNTS[idx];
  const curAyah = parseInt(ayahNum, 10);
  if (Number.isFinite(curAyah) && curAyah > 0 && curAyah < maxAyah) {
    return { surah: SURAHS[idx], ayah: curAyah + 1, rolledOver: false };
  }
  // End-of-Surah rollover (or Surah-only record with no ayah): advance to Ayah 1 of the next Surah
  const nextIdx = (idx + 1) < SURAHS.length ? (idx + 1) : 0;
  return { surah: SURAHS[nextIdx], ayah: 1, rolledOver: true };
}

function surahOptions(selected) {
  return SURAHS.map((s, i) =>
    `<option value="${escapeHtml(s)}" ${s === selected ? 'selected' : ''}>${i+1}. ${escapeHtml(s)}</option>`
  ).join('');
}

function surahSelect(id, selected) {
  return `<select id="${escapeHtml(id)}" class="form-input form-select"><option value="">${escapeHtml(t('chooseSurah'))}</option>${surahOptions(selected)}</select>`;
}

function surahSearchInput(id, selected) {
  const safeId = escapeHtml(id);
  const listId = safeId + '_list';
  return `<div style="position:relative;">
    <input id="${safeId}" class="form-input" list="${listId}"
      placeholder="${escapeHtml(t('chooseSurah'))}"
      value="${escapeHtml(selected || '')}" autocomplete="off"
      style="padding-inline-end:2.4rem;" />
    <img src="icons/search icon.svg" style="position:absolute;inset-inline-end:10px;top:50%;transform:translateY(-50%);width:16px;height:16px;opacity:0.35;pointer-events:none;" alt="">
  </div>
  <datalist id="${listId}">
    ${SURAHS.map((s, i) => `<option value="${escapeHtml(s)}">${i + 1}. ${escapeHtml(s)}</option>`).join('')}
  </datalist>`;
}

// ===== Auto-update: reload once when a new service worker takes control =====
(function setupAutoUpdate() {
  if (!('serviceWorker' in navigator)) return;
  const hadController = !!navigator.serviceWorker.controller;
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', function () {
    if (!hadController || reloaded) return; // skip first-ever install
    reloaded = true;
    location.reload();
  });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(function (reg) {
    reg.update().catch(function () {});
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') reg.update().catch(function () {});
    });
  }).catch(function () {});
})();
