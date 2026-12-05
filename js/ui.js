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
  const btn = qs('darkToggle');
  if (!btn) return;
  const isDark = document.documentElement.classList.contains('dark');
  btn.innerHTML = `<img src="icons/${isDark ? 'night time icon' : 'day time icon'}.svg" style="width:20px; height:20px; filter:brightness(0) invert(1);" alt="">`;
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

// ===== Bottom Nav — YouTube-Style Auto-Hiding Navigation =====
function setupAutoHidingNav(nav) {
  if (!nav || nav._hasAutoHiding) return;
  nav._hasAutoHiding = true;

  const SCROLL_THRESHOLD = 8;  // px — ignore tiny scroll jitter
  const PAUSE_DELAY      = 400; // ms — YouTube-style reappear after pause

  let lastScrollY = window.pageYOffset || document.documentElement.scrollTop || 0;
  let ticking     = false;
  let pauseTimer  = null;
  let isNavHidden = false;

  function showNav() {
    if (isNavHidden) {
      isNavHidden = false;
      nav.classList.remove('nav-hidden');
      nav.style.transform = '';
    }
  }

  function hideNav() {
    if (!isNavHidden) {
      isNavHidden = true;
      nav.classList.add('nav-hidden');
    }
  }

  function onScrollStop() {
    // YouTube behavior: if scrolling stops for ~400ms, bring nav back
    showNav();
    lastScrollY = window.pageYOffset || document.documentElement.scrollTop || 0;
  }

  function handleScroll(currentY) {
    if (pauseTimer) {
      clearTimeout(pauseTimer);
    }
    pauseTimer = setTimeout(onScrollStop, PAUSE_DELAY);

    // At the top of the page — always show
    if (currentY <= 15) {
      showNav();
      lastScrollY = currentY;
      return;
    }

    const delta = currentY - lastScrollY;

    // Scrolling DOWN past threshold → smoothly hide
    if (delta > SCROLL_THRESHOLD) {
      if (!isNavHidden) {
        hideNav();
      }
      lastScrollY = currentY;
    }
    // Scrolling UP past threshold → immediately show
    else if (delta < -SCROLL_THRESHOLD) {
      if (isNavHidden) {
        showNav();
      }
      lastScrollY = currentY;
    }
  }

  // Window / Document scroll listener — direct and instant (no stale frames)
  function onPageScroll() {
    const currentY = window.pageYOffset || document.documentElement.scrollTop || document.body.scrollTop || 0;
    handleScroll(currentY);
  }

  window.addEventListener('scroll', onPageScroll, { passive: true });

  // Handle nested scrollable containers (e.g. .mushaf-scroll in Quran reader)
  document.addEventListener('scroll', function(e) {
    const target = e.target;
    if (!target || target === document || target === window || target === document.documentElement || target === document.body) {
      return;
    }
    if (target.tagName === 'TEXTAREA' || target.tagName === 'INPUT' || target.tagName === 'SELECT') return;
    if (typeof target.scrollTop !== 'number') return;
    if (target.scrollHeight <= target.clientHeight) return;
    // Don't hide nav when scrolling inside modals/popups
    if (target.closest && (target.closest('.surah-modal') || target.closest('.bk-modal') || target.closest('.tt-modal'))) return;

    const currentY = target.scrollTop;
    const lastY = target._lastScrollTop !== undefined ? target._lastScrollTop : currentY;
    const delta = currentY - lastY;

    if (pauseTimer) {
      clearTimeout(pauseTimer);
    }
    pauseTimer = setTimeout(function() {
      onScrollStop();
      target._lastScrollTop = target.scrollTop;
    }, PAUSE_DELAY);

    if (currentY <= 15) {
      showNav();
      target._lastScrollTop = currentY;
      return;
    }

    if (delta > SCROLL_THRESHOLD) {
      if (!isNavHidden) hideNav();
      target._lastScrollTop = currentY;
    } else if (delta < -SCROLL_THRESHOLD) {
      if (isNavHidden) showNav();
      target._lastScrollTop = currentY;
    }
  }, { passive: true, capture: true });

  // Ensure nav is visible when switching tabs, pageshow, or tab visibility change
  window.addEventListener('pageshow', showNav);
  document.addEventListener('visibilitychange', function() {
    if (document.visibilityState === 'visible') {
      showNav();
    }
  });

  nav.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', function() {
      showNav();
    });
  });
}

function initBottomNav() {
  let nav = document.querySelector('.bottom-nav');
  const rawPage = window.location.pathname.split('/').pop() || 'index.html';
  const page = rawPage.replace(/\.html$/, '');
  const isHome     = page === 'index' || page === '';
  const isQuran    = page === 'quran';
  const isSettings = page === 'settings';

  if (!nav) {
    nav = document.createElement('nav');
    nav.className = 'bottom-nav';
    nav.innerHTML = `
    <button class="nav-btn ${isHome ? 'active' : ''}" onclick="location.href='index.html'">
      <div class="nav-icon"><img src="icons/home icon.svg" alt=""></div>
      <div class="nav-text" data-i18n="home">الرئيسية</div>
    </button>
    <button class="nav-btn ${isQuran ? 'active' : ''}" onclick="location.href='quran.html'">
      <div class="nav-icon"><img src="icons/Quran icon.svg" alt=""></div>
      <div class="nav-text" data-i18n="quran">القرآن</div>
    </button>
    <button class="nav-btn ${isSettings ? 'active' : ''}" onclick="location.href='settings.html'">
      <div class="nav-icon"><img src="icons/setting icon.svg" alt=""></div>
      <div class="nav-text" data-i18n="settings">الإعدادات</div>
    </button>
  `;
    document.body.appendChild(nav);

    if (typeof applyLang === 'function') {
      applyLang();
    }
  } else {
    // If nav already exists in HTML, synchronize active class
    const btns = nav.querySelectorAll('.nav-btn');
    if (btns.length >= 3) {
      btns[0].classList.toggle('active', isHome);
      btns[1].classList.toggle('active', isQuran);
      btns[2].classList.toggle('active', isSettings);
    }
    if (typeof applyLang === 'function') {
      applyLang();
    }
  }

  setupAutoHidingNav(nav);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initBottomNav);
} else {
  initBottomNav();
}

// ===== Surah List =====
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
