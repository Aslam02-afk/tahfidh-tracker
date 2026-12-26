// js/quran.js — Mushaf Madani Digital (Immersive Full-Screen Reader)

// ── Surah metadata: [number, arabicName, startPage, ayahCount, revelationType, englishName]
const SURAH_META = [
  [1,  "الفاتحة",     1,   7,  "مكية",  "Al-Fatihah"],
  [2,  "البقرة",      2,   286,"مدنية", "Al-Baqarah"],
  [3,  "آل عمران",   50,  200,"مدنية", "Ali 'Imran"],
  [4,  "النساء",      77,  176,"مدنية", "An-Nisa"],
  [5,  "المائدة",     106, 120,"مدنية", "Al-Ma'idah"],
  [6,  "الأنعام",     128, 165,"مكية",  "Al-An'am"],
  [7,  "الأعراف",     151, 206,"مكية",  "Al-A'raf"],
  [8,  "الأنفال",     177, 75, "مدنية", "Al-Anfal"],
  [9,  "التوبة",      187, 129,"مدنية", "At-Tawbah"],
  [10, "يونس",        208, 109,"مكية",  "Yunus"],
  [11, "هود",         221, 123,"مكية",  "Hud"],
  [12, "يوسف",        235, 111,"مكية",  "Yusuf"],
  [13, "الرعد",       249, 43, "مدنية", "Ar-Ra'd"],
  [14, "إبراهيم",     255, 52, "مكية",  "Ibrahim"],
  [15, "الحجر",       262, 99, "مكية",  "Al-Hijr"],
  [16, "النحل",       267, 128,"مكية",  "An-Nahl"],
  [17, "الإسراء",     282, 111,"مكية",  "Al-Isra"],
  [18, "الكهف",       293, 110,"مكية",  "Al-Kahf"],
  [19, "مريم",        305, 98, "مكية",  "Maryam"],
  [20, "طه",          312, 135,"مكية",  "Taha"],
  [21, "الأنبياء",    322, 112,"مكية",  "Al-Anbiya"],
  [22, "الحج",        332, 78, "مدنية", "Al-Hajj"],
  [23, "المؤمنون",    342, 118,"مكية",  "Al-Mu'minun"],
  [24, "النور",       350, 64, "مدنية", "An-Nur"],
  [25, "الفرقان",     359, 77, "مكية",  "Al-Furqan"],
  [26, "الشعراء",     367, 227,"مكية",  "Ash-Shu'ara"],
  [27, "النمل",       377, 93, "مكية",  "An-Naml"],
  [28, "القصص",       385, 88, "مكية",  "Al-Qasas"],
  [29, "العنكبوت",    396, 69, "مكية",  "Al-'Ankabut"],
  [30, "الروم",       404, 60, "مكية",  "Ar-Rum"],
  [31, "لقمان",       411, 34, "مكية",  "Luqman"],
  [32, "السجدة",      415, 30, "مكية",  "As-Sajdah"],
  [33, "الأحزاب",     418, 73, "مدنية", "Al-Ahzab"],
  [34, "سبأ",         428, 54, "مكية",  "Saba"],
  [35, "فاطر",        434, 45, "مكية",  "Fatir"],
  [36, "يس",          440, 83, "مكية",  "Ya-Sin"],
  [37, "الصافات",     446, 182,"مكية",  "As-Saffat"],
  [38, "ص",           453, 88, "مكية",  "Sad"],
  [39, "الزمر",       458, 75, "مكية",  "Az-Zumar"],
  [40, "غافر",        467, 85, "مكية",  "Ghafir"],
  [41, "فصلت",        477, 54, "مكية",  "Fussilat"],
  [42, "الشورى",      483, 53, "مكية",  "Ash-Shuraa"],
  [43, "الزخرف",      489, 89, "مكية",  "Az-Zukhruf"],
  [44, "الدخان",      496, 59, "مكية",  "Ad-Dukhan"],
  [45, "الجاثية",     499, 37, "مكية",  "Al-Jathiyah"],
  [46, "الأحقاف",     502, 35, "مكية",  "Al-Ahqaf"],
  [47, "محمد",        507, 38, "مدنية", "Muhammad"],
  [48, "الفتح",       511, 29, "مدنية", "Al-Fath"],
  [49, "الحجرات",     515, 18, "مدنية", "Al-Hujurat"],
  [50, "ق",           518, 45, "مكية",  "Qaf"],
  [51, "الذاريات",    520, 60, "مكية",  "Adh-Dhariyat"],
  [52, "الطور",       523, 49, "مكية",  "At-Tur"],
  [53, "النجم",       526, 62, "مكية",  "An-Najm"],
  [54, "القمر",       528, 55, "مكية",  "Al-Qamar"],
  [55, "الرحمن",      531, 78, "مدنية", "Ar-Rahman"],
  [56, "الواقعة",     534, 96, "مكية",  "Al-Waqi'ah"],
  [57, "الحديد",      537, 29, "مدنية", "Al-Hadid"],
  [58, "المجادلة",    542, 22, "مدنية", "Al-Mujadila"],
  [59, "الحشر",       545, 24, "مدنية", "Al-Hashr"],
  [60, "الممتحنة",    549, 13, "مدنية", "Al-Mumtahanah"],
  [61, "الصف",        551, 14, "مدنية", "As-Saf"],
  [62, "الجمعة",      553, 11, "مدنية", "Al-Jumu'ah"],
  [63, "المنافقون",   554, 11, "مدنية", "Al-Munafiqun"],
  [64, "التغابن",     556, 18, "مدنية", "At-Taghabun"],
  [65, "الطلاق",      558, 12, "مدنية", "At-Talaq"],
  [66, "التحريم",     560, 12, "مدنية", "At-Tahrim"],
  [67, "الملك",       562, 30, "مكية",  "Al-Mulk"],
  [68, "القلم",       564, 52, "مكية",  "Al-Qalam"],
  [69, "الحاقة",      566, 52, "مكية",  "Al-Haqqah"],
  [70, "المعارج",     568, 44, "مكية",  "Al-Ma'arij"],
  [71, "نوح",         570, 28, "مكية",  "Nuh"],
  [72, "الجن",        572, 28, "مكية",  "Al-Jinn"],
  [73, "المزمل",      574, 20, "مكية",  "Al-Muzzammil"],
  [74, "المدثر",      575, 56, "مكية",  "Al-Muddaththir"],
  [75, "القيامة",     577, 40, "مكية",  "Al-Qiyamah"],
  [76, "الإنسان",     578, 31, "مدنية", "Al-Insan"],
  [77, "المرسلات",    580, 50, "مكية",  "Al-Mursalat"],
  [78, "النبأ",       582, 40, "مكية",  "An-Naba"],
  [79, "النازعات",    583, 46, "مكية",  "An-Nazi'at"],
  [80, "عبس",         585, 42, "مكية",  "'Abasa"],
  [81, "التكوير",     586, 29, "مكية",  "At-Takwir"],
  [82, "الانفطار",    587, 19, "مكية",  "Al-Infitar"],
  [83, "المطففين",    587, 36, "مكية",  "Al-Mutaffifin"],
  [84, "الانشقاق",    589, 25, "مكية",  "Al-Inshiqaq"],
  [85, "البروج",      590, 22, "مكية",  "Al-Buruj"],
  [86, "الطارق",      591, 17, "مكية",  "At-Tariq"],
  [87, "الأعلى",      591, 19, "مكية",  "Al-A'la"],
  [88, "الغاشية",     592, 26, "مكية",  "Al-Ghashiyah"],
  [89, "الفجر",       593, 30, "مكية",  "Al-Fajr"],
  [90, "البلد",       594, 20, "مكية",  "Al-Balad"],
  [91, "الشمس",       595, 15, "مكية",  "Ash-Shams"],
  [92, "الليل",       595, 21, "مكية",  "Al-Layl"],
  [93, "الضحى",       596, 11, "مكية",  "Ad-Duhaa"],
  [94, "الشرح",       596, 8,  "مكية",  "Ash-Sharh"],
  [95, "التين",       597, 8,  "مكية",  "At-Tin"],
  [96, "العلق",       597, 19, "مكية",  "Al-'Alaq"],
  [97, "القدر",       598, 5,  "مكية",  "Al-Qadr"],
  [98, "البينة",      598, 8,  "مدنية", "Al-Bayyinah"],
  [99, "الزلزلة",     599, 8,  "مدنية", "Az-Zalzalah"],
  [100,"العاديات",    599, 11, "مكية",  "Al-'Adiyat"],
  [101,"القارعة",     600, 11, "مكية",  "Al-Qari'ah"],
  [102,"التكاثر",     600, 8,  "مكية",  "At-Takathur"],
  [103,"العصر",       601, 3,  "مكية",  "Al-'Asr"],
  [104,"الهمزة",      601, 9,  "مكية",  "Al-Humazah"],
  [105,"الفيل",       601, 5,  "مكية",  "Al-Fil"],
  [106,"قريش",        602, 4,  "مكية",  "Quraysh"],
  [107,"الماعون",     602, 7,  "مكية",  "Al-Ma'un"],
  [108,"الكوثر",      602, 3,  "مكية",  "Al-Kawthar"],
  [109,"الكافرون",    603, 6,  "مكية",  "Al-Kafirun"],
  [110,"النصر",       603, 3,  "مدنية", "An-Nasr"],
  [111,"المسد",       603, 5,  "مكية",  "Al-Masad"],
  [112,"الإخلاص",     604, 4,  "مكية",  "Al-Ikhlas"],
  [113,"الفلق",       604, 5,  "مكية",  "Al-Falaq"],
  [114,"الناس",       604, 6,  "مكية",  "An-Nas"]
];

const JUZ_PAGES = [
  1,22,42,62,82,102,121,142,162,182,
  201,222,242,262,282,302,322,342,362,382,
  402,422,442,462,482,502,522,542,562,582
];

// Verified Quran.com API v4 continuous full-Surah reciters (each with timestamps + voice-matched Basmalah)
const RECITERS = {
  'Alafasy_128kbps':              { ar: 'مشاري راشد العفاسي',            en: 'Mishary Rashid Alafasy',            quranComId: 7,   basmalahDir: 'Alafasy_128kbps' },
  'Abdul_Basit_Murattal_192kbps': { ar: 'عبد الباسط عبد الصمد (مرتل)',    en: 'AbdulBaset AbdulSamad (Murattal)',  quranComId: 2,   basmalahDir: 'Abdul_Basit_Murattal_192kbps' },
  'Abdul_Basit_Mujawwad_128kbps': { ar: 'عبد الباسط عبد الصمد (مجود)',    en: 'AbdulBaset AbdulSamad (Mujawwad)',  quranComId: 1,   basmalahDir: 'Abdul_Basit_Mujawwad_128kbps' },
  'Husary_128kbps':               { ar: 'محمود خليل الحصري',             en: 'Mahmoud Khalil Al-Husary',          quranComId: 6,   basmalahDir: 'Husary_128kbps' },
  'Minshawy_Murattal_128kbps':    { ar: 'محمد صديق المنشاوي',            en: 'Mohamed Siddiq Al-Minshawi',        quranComId: 9,   basmalahDir: 'Minshawy_Murattal_128kbps' },
  'Yasser_Ad-Dussary_128kbps':    { ar: 'ياسر الدوسري',                  en: 'Yasser Al-Dosari',                  quranComId: 97,  basmalahDir: 'Yasser_Ad-Dussary_128kbps' },
  'Saood_ash-Shuraym_128kbps':    { ar: 'سعود الشريم',                   en: 'Saud Al-Shuraim',                   quranComId: 10,  basmalahDir: 'Saood_ash-Shuraym_128kbps' },
  'Abdurrahmaan_As-Sudais_192kbps': { ar: 'عبد الرحمن السديس',           en: 'Abdur-Rahman as-Sudais',            quranComId: 3,   basmalahDir: 'Abdurrahmaan_As-Sudais_192kbps' },
  'Abu_Bakr_Ash-Shaatree_128kbps': { ar: 'أبو بكر الشاطري',              en: 'Abu Bakr al-Shatri',                quranComId: 4,   basmalahDir: 'Abu_Bakr_Ash-Shaatree_128kbps' },
  'Hani_Rifai_192kbps':           { ar: 'هاني الرفاعي',                  en: 'Hani ar-Rifai',                     quranComId: 5,   basmalahDir: 'Hani_Rifai_192kbps' },
  'khalefa_al_tunaiji_64kbps':    { ar: 'خليفة الطنيجي',                 en: 'Khalifah Al-Tunaiji',               quranComId: 161, basmalahDir: 'khalefa_al_tunaiji_64kbps' }
};

// Only Al-Fatiha (1, Basmalah IS ayah 1) and At-Tawbah (9) omit separate Basmalah header
const NO_BASMALAH = [1, 9];

const BK_KEY        = 'quran_bookmarks';
const LAST_READ_KEY = 'quran_last_read';
const FONT_STEP_KEY = 'quran_font_step';
const WAKE_LOCK_KEY = 'quran_wake_lock_enabled';
const RECITER_KEY   = 'quran_reciter';
const SPEED_KEY     = 'quran_speed';

const SURAH_META_BY_NUM = new Map(SURAH_META.map(m => [m[0], m]));

let FIELDS           = null;
let currentPage      = Math.max(1, Math.min(604, parseInt(localStorage.getItem('quranPage') || '1', 10) || 1));
let quranData        = null;
let pagesByNumber    = new Map();
let surahsByNumber   = new Map();
let pagesByNum       = {};
let allVersesIndex   = [];
const pageHtmlCache  = new Map();
const fitMetricsCache = new Map();
let BASMALAH_TEXT    = '﷽';
let overlaysVisible  = false;
let audioDrawerOpen  = false;
let moreMenuOpen     = false;
let _trackAnimating  = false;
let _snapBackTimer   = null;
let _idlePrefetchId  = null;

// Unified search state
let _searchDebounceTimer = null;
let _searchAyahMatches   = [];
let _searchAyahRendered  = 0;
let _searchActiveNormQ   = '';
const SEARCH_BATCH_SIZE  = 50;

// Audio player state (strictly continuous full-Surah streaming)
const quranAudio      = new Audio();
let audioPlaying      = false;
let currentReciter    = localStorage.getItem(RECITER_KEY) || 'Alafasy_128kbps';
if (!RECITERS[currentReciter]) currentReciter = 'Alafasy_128kbps';
let currentSpeed      = parseFloat(localStorage.getItem(SPEED_KEY) || '1') || 1;
quranAudio.playbackRate = currentSpeed;

function _isEn() {
  return typeof getLang === 'function' && getLang() === 'en';
}

function getJuz(page) {
  let juz = 1;
  for (let i = 0; i < JUZ_PAGES.length; i++) {
    if (page >= JUZ_PAGES[i]) juz = i + 1;
  }
  return juz;
}

function getSurahMeta(num) {
  return SURAH_META_BY_NUM.get(Number(num)) || null;
}

function getPageVerses(pageNum) {
  return pagesByNumber.get(Number(pageNum)) || null;
}

function getSurahVerses(surahNum) {
  const entry = surahsByNumber.get(Number(surahNum));
  return entry ? entry.verses : null;
}

function formatSurahDisplay(surahNum, verseObj) {
  const meta = getSurahMeta(surahNum);
  if (_isEn()) {
    const enName = (verseObj && verseObj.sura_name_en) || (meta && meta[5]) || '';
    return enName ? `Surah ${enName}` : `Surah ${surahNum}`;
  }
  const arName = (meta && meta[1]) || (verseObj && verseObj[FIELDS.surahArField]) || '';
  return arName ? `سورة ${arName}` : `سورة ${surahNum}`;
}

function formatJuzDisplay(juz) {
  return _isEn() ? `Juz ${juz}` : `الجزء ${juz}`;
}

function formatPageJuzSubtitle(pageNum, juz, endPageNum) {
  if (endPageNum && Number(endPageNum) !== Number(pageNum)) {
    return _isEn()
      ? `Pages ${pageNum}–${endPageNum}, Juz ${juz}`
      : `صفحة ${pageNum}–${endPageNum}، الجزء ${juz}`;
  }
  return _isEn() ? `Page ${pageNum}, Juz ${juz}` : `صفحة ${pageNum}، الجزء ${juz}`;
}

// ── Responsive Tablet Landscape 2-Page Authentic Arabic RTL Spread Helpers ──
let _lastSpreadMode = false;

function isMushafSpreadMode() {
  if (typeof window === 'undefined') return false;
  if (typeof window.matchMedia === 'function') {
    try {
      if (window.matchMedia('(min-width: 900px) and (orientation: landscape)').matches) return true;
    } catch (_) {}
  }
  const w = Number(window.innerWidth) || 0;
  const h = Number(window.innerHeight) || 0;
  return w >= 900 && w > h;
}

function getSpreadPages(pageNum) {
  const p = Math.max(1, Math.min(604, Number(pageNum) || 1));
  const rightPage = (p % 2 === 1) ? p : Math.max(1, p - 1);
  const leftPage = Math.min(604, rightPage + 1);
  return { rightPage, leftPage };
}

function getVisiblePages(pageNum) {
  const p = Math.max(1, Math.min(604, Number(pageNum != null ? pageNum : currentPage) || 1));
  if (!isMushafSpreadMode()) return [p];
  const { rightPage, leftPage } = getSpreadPages(p);
  return rightPage === leftPage ? [rightPage] : [rightPage, leftPage];
}

function isPageVisibleOnScreen(pageNum) {
  const p = Number(pageNum);
  if (!p) return false;
  return getVisiblePages(currentPage).includes(p);
}

function buildSpreadHtml(rightPage, leftPage) {
  return `
    <div class="mushaf-spread" data-right-page="${rightPage}" data-left-page="${leftPage}" dir="rtl">
      <div class="mushaf-spread-slot mushaf-spread-right" data-page="${rightPage}">${buildPageHtml(rightPage)}</div>
      <div class="mushaf-spread-spine" aria-hidden="true"></div>
      <div class="mushaf-spread-slot mushaf-spread-left" data-page="${leftPage}">${buildPageHtml(leftPage)}</div>
    </div>
  `;
}

// ── Font Size Controls (Enlarged default in both Day & Night modes) ───────
const FONT_DEFAULT_MIGRATED_KEY = 'quran_font_default_v2';

function _migrateQuranFontStepIfNeeded() {
  try {
    if (!localStorage.getItem(FONT_DEFAULT_MIGRATED_KEY)) {
      const existing = localStorage.getItem(FONT_STEP_KEY);
      if (existing === null || existing === '' || existing === '0') {
        localStorage.setItem(FONT_STEP_KEY, '0');
      }
      localStorage.setItem(FONT_DEFAULT_MIGRATED_KEY, '1');
    }
  } catch (_) {}
}

function applyQuranFontStep() {
  _migrateQuranFontStepIfNeeded();
  const step = Math.max(-3, Math.min(3, parseInt(localStorage.getItem(FONT_STEP_KEY) || '0', 10) || 0));
  const scale = 1 + step * 0.07;
  const tabEl = document.getElementById('tab-quran');
  if (!tabEl) return;
  if (step === 0) {
    tabEl.style.removeProperty('--mushaf-font-size');
  } else {
    tabEl.style.setProperty('--mushaf-font-size', `calc(var(--mushaf-font-base, clamp(1.06rem, 4.75vw, 1.38rem)) * ${scale.toFixed(2)})`);
  }
  requestAnimationFrame(() => {
    fitMetricsCache.clear();
    fitMushafLines(document.getElementById('mushafPage'));
    scheduleAdjacentPreRender(currentPage, false);
    updateScrollFadeState();
  });
}

function adjustQuranFont(delta) {
  _migrateQuranFontStepIfNeeded();
  let step = parseInt(localStorage.getItem(FONT_STEP_KEY) || '0', 10) || 0;
  step = delta === 0 ? 0 : Math.max(-3, Math.min(3, step + delta));
  localStorage.setItem(FONT_STEP_KEY, String(step));
  applyQuranFontStep();
}

// ── Load Quran JSON Data ──────────────────────────────────────────────────
function setQuranControlsDisabled(disabled) {
  ['quranTitleJumpBtn', 'bkBtn', 'quranMoreBtn', 'btnPrev', 'btnNext'].forEach(function(id) {
    const el = document.getElementById(id);
    if (el) el.disabled = Boolean(disabled);
  });
  const scrollEl = document.getElementById('mushafScroll');
  if (scrollEl) scrollEl.setAttribute('aria-busy', disabled ? 'true' : 'false');
}

// ── Pre-Index & Cache Quran JSON Once in Memory (O(1) Page & Surah Maps) ──
function _buildQuranIndexFromVerses(verses) {
  const fields = {
    pageField:    'page',
    surahField:   'sura_no',
    ayahField:    'aya_no',
    textField:    'aya_text',
    juzField:     'jozz',
    surahArField: 'sura_name_ar'
  };

  const pMap = new Map();
  const sMap = new Map();
  const pObj = Object.create(null);
  const vIndex = [];
  let basmalah = '﷽';

  for (let i = 0; i < verses.length; i++) {
    const v = verses[i];
    const pg = Number(v[fields.pageField]);
    const sNo = Number(v[fields.surahField]);
    const aNo = Number(v[fields.ayahField]);

    if (pg >= 1 && pg <= 604) {
      let pgArr = pMap.get(pg);
      if (!pgArr) {
        pgArr = [];
        pMap.set(pg, pgArr);
        pObj[pg] = pgArr;
      }
      pgArr.push(v);
    }

    if (sNo >= 1 && sNo <= 114) {
      let sEntry = sMap.get(sNo);
      if (!sEntry) {
        sEntry = {
          number: sNo,
          meta: SURAH_META_BY_NUM.get(sNo) || null,
          startPage: pg || (SURAH_META_BY_NUM.get(sNo)?.[2] || 1),
          verses: []
        };
        sMap.set(sNo, sEntry);
      }
      sEntry.verses.push(v);
    }

    if (sNo === 1 && aNo === 1) {
      const rawFatihaV1 = v[fields.textField] || '';
      basmalah = rawFatihaV1
        .replace(/[\uE95A-\uEA77]/g, '')
        .replace(/[\s\u200B-\u200F]+$/g, '')
        .trim() || basmalah;
    }

    if (pg) {
      const rawEmlaey = (v.aya_text_emlaey || '').trim();
      vIndex.push({
        sura_no: sNo,
        aya_no: aNo,
        page: pg,
        sura_name_ar: v.sura_name_ar || '',
        sura_name_en: v.sura_name_en || '',
        emlaey: rawEmlaey,
        norm: normalizeArabic(rawEmlaey)
      });
    }
  }

  return {
    fields,
    pagesByNumber: pMap,
    surahsByNumber: sMap,
    pagesByNum: pObj,
    allVersesIndex: vIndex,
    basmalah
  };
}

async function loadQuranData() {
  applyQuranFontStep();
  syncAudioUI();

  // Reuse cached O(1) index across re-entries without redundant fetch or JSON parsing
  const cached = window.__TAHFIDH_QURAN_INDEX__;
  if (cached && cached.pagesByNumber && cached.pagesByNumber.size > 0) {
    FIELDS         = cached.fields;
    pagesByNumber  = cached.pagesByNumber;
    surahsByNumber = cached.surahsByNumber;
    pagesByNum     = cached.pagesByNum;
    allVersesIndex = cached.allVersesIndex;
    BASMALAH_TEXT  = cached.basmalah;
    quranData      = pagesByNum;
    setQuranControlsDisabled(false);
    renderPage(currentPage, 'fade', { force: true });
    return;
  }

  setQuranControlsDisabled(true);

  const loadingEl = document.getElementById('loadingState');
  if (loadingEl) {
    loadingEl.style.display = '';
    loadingEl.setAttribute('role', 'status');
    loadingEl.setAttribute('aria-live', 'polite');
  }

  try {
    const res  = await fetch('kfgqpc_hafs_smart_data/hafs_smart_v8.json');
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const json = await res.json();
    const verses = Array.isArray(json) ? json : (json.verses || json.data || Object.values(json));

    const idx = _buildQuranIndexFromVerses(verses);
    window.__TAHFIDH_QURAN_INDEX__ = idx;
    window.TahfidhQuranIndex = {
      pagesByNumber: idx.pagesByNumber,
      surahsByNumber: idx.surahsByNumber,
      getPageVerses,
      getSurahVerses
    };

    FIELDS         = idx.fields;
    pagesByNumber  = idx.pagesByNumber;
    surahsByNumber = idx.surahsByNumber;
    pagesByNum     = idx.pagesByNum;
    allVersesIndex = idx.allVersesIndex;
    BASMALAH_TEXT  = idx.basmalah;
    quranData      = pagesByNum;

    setQuranControlsDisabled(false);
    renderPage(currentPage, 'fade', { force: true });
  } catch (err) {
    setQuranControlsDisabled(false);
    if (loadingEl) {
      loadingEl.innerHTML =
        '<div style="color:#DC2626;text-align:center;padding:20px;">' +
        escapeHtml(_isEn() ? 'Could not load Quran data.' : 'تعذّر تحميل بيانات القرآن.') +
        '<br><small>' + escapeHtml(err && err.message ? err.message : err) + '</small>' +
        '<div style="margin-top:12px;"><button type="button" class="btn btn-primary" onclick="loadQuranData()">' +
        escapeHtml(_isEn() ? 'Retry' : 'إعادة المحاولة') +
        '</button></div></div>';
    }
  }
}

// ── Build Cached Mushaf Page HTML (O(1) Lookup) ───────────────────────────
function buildPageHtml(pageNum) {
  const verses = pagesByNumber.get(pageNum);
  if (!verses || !verses.length) {
    return `<div style="text-align:center;color:var(--mushaf-muted);padding:40px;">${escapeHtml(_isEn() ? 'No data for this page' : 'لا توجد بيانات لهذه الصفحة')}</div>`;
  }

  const langKey = _isEn() ? 'en' : 'ar';
  const pageBkSig = getPageBookmarksSignature(pageNum);
  const bookmarked = pageBkSig.length > 0;
  const bookmarkedAyahSet = getBookmarkedAyahSetForPage(pageNum);
  const cacheKey = `${pageNum}|${langKey}|${pageBkSig}`;
  const cachedHtml = pageHtmlCache.get(cacheKey);
  if (cachedHtml) return cachedHtml;

  const juz = verses[0][FIELDS.juzField] || getJuz(pageNum);
  const firstSurahNum = verses[0][FIELDS.surahField];
  const surahLabel    = formatSurahDisplay(firstSurahNum, verses[0]);
  const juzLabel      = formatJuzDisplay(juz);
  const isCenteredShortPage = pageNum === 1 || pageNum === 2;
  const surahStartCount = verses.reduce((cnt, v) => cnt + (Number(v[FIELDS.ayahField]) === 1 ? 1 : 0), 0);
  const linesExtraCls = [
    isCenteredShortPage ? 'is-short-page' : '',
    surahStartCount >= 1 ? 'has-surah-header' : '',
    surahStartCount >= 2 ? 'is-multi-surah' : ''
  ].filter(Boolean).join(' ');

  let html = `
    <div class="mushaf-page" data-page="${pageNum}" dir="rtl">
      <div class="mushaf-page-inner">
        <div class="mushaf-header">
          <span class="mushaf-header-surah">${escapeHtml(surahLabel)}</span>
          <span class="mushaf-header-end">
            ${bookmarked ? '<span class="mushaf-bk-dot" title="Bookmarked"></span>' : ''}
            <span class="mushaf-header-juz">${escapeHtml(juzLabel)}</span>
          </span>
        </div>
        <div class="mushaf-lines${linesExtraCls ? ' ' + linesExtraCls : ''} notranslate" data-surah-starts="${surahStartCount}" translate="no" lang="ar" dir="rtl">
  `;

  let lineBuffer = '';
  let blockStartLine = null;
  let blockEndLine = null;
  let blockLastSurah = null;
  let blockLastAyah = null;

  function flushBlock(forceSurahEnd) {
    if (!lineBuffer) return;
    const meta = blockLastSurah ? getSurahMeta(blockLastSurah) : null;
    const endsAtFinalAyah = Boolean(forceSurahEnd || (meta && Number(blockLastAyah) >= Number(meta[3])));
    const expectedLines = (blockStartLine != null && blockEndLine != null && blockEndLine >= blockStartLine)
      ? (blockEndLine - blockStartLine + 1)
      : 0;
    const cls = isCenteredShortPage
      ? 'mushaf-line center'
      : (endsAtFinalAyah ? 'mushaf-line' : 'mushaf-line full-justify');
    html += `<span class="${cls}" data-expected-lines="${expectedLines}" data-surah-end="${endsAtFinalAyah ? '1' : '0'}">${lineBuffer.trimEnd()}</span>`;
    lineBuffer = '';
    blockStartLine = null;
    blockEndLine = null;
    blockLastSurah = null;
    blockLastAyah = null;
  }

  for (let i = 0; i < verses.length; i++) {
    const v = verses[i];
    const surahNum = v[FIELDS.surahField];
    const ayahNum  = v[FIELDS.ayahField];
    const text     = v[FIELDS.textField] || '';

    if (Number(ayahNum) === 1) {
      flushBlock(true);

      const surahNameAr = (getSurahMeta(surahNum)?.[1]) || v[FIELDS.surahArField] || '';
      html += `
        <div class="surah-frame-wrap">
          <img src="icons/surah-frame.svg" width="192" height="21" class="surah-layer surah-layer-frame" alt="" />
          <span class="surah-banner-title" dir="rtl" lang="ar">سُورَةُ ${escapeHtml(surahNameAr)}</span>
        </div>
      `;

      if (!NO_BASMALAH.includes(surahNum)) {
        html += `<div class="basmalah notranslate" data-surah="${surahNum}" translate="no" lang="ar">${BASMALAH_TEXT}</div>`;
      }
    }

    if (blockStartLine === null && v.line_start != null) blockStartLine = Number(v.line_start);
    if (v.line_end != null) blockEndLine = Number(v.line_end);
    blockLastSurah = surahNum;
    blockLastAyah = ayahNum;

    // Lock the final word of each Ayah together with its Ayah end-symbol so markers never orphan,
    // while keeping the whole Ayah intact inside one .ayah-unit so HafsSmart ligatures stay 100% preserved.
    let formattedText = text
      .trim()
      .replace(/(\S+)[\s\u200F]*([\uE95A-\uEA77]+)/g, '<span class="ayah-end-lock">$1<span class="ayah-marker">\u200F$2</span></span>');
    if (formattedText.indexOf('ayah-marker') === -1) {
      formattedText = formattedText.replace(/[\s\u200F]*([\uE95A-\uEA77]+)/g, '<span class="ayah-marker">\u200F$1</span>');
    }

    const isAyahBk = bookmarkedAyahSet.has(`${surahNum}:${ayahNum}`);

    lineBuffer += `<span class="ayah-unit ayah-span${isAyahBk ? ' is-bookmarked' : ''}" data-surah="${surahNum}" data-ayah="${ayahNum}" data-page="${pageNum}">${formattedText}</span> `;
  }

  flushBlock(false);

  html += `
        </div>
        <div class="mushaf-footer">${pageNum}</div>
      </div>
    </div>
  `;

  // Cap cache size cleanly to keep memory modest on low-RAM Android devices
  if (pageHtmlCache.size > 48) {
    const firstKey = pageHtmlCache.keys().next().value;
    if (firstKey !== undefined) pageHtmlCache.delete(firstKey);
  }
  pageHtmlCache.set(cacheKey, html);
  return html;
}

function _renderPane(paneEl, pageNum, force) {
  if (!paneEl) return;
  if (!pageNum || pageNum < 1 || pageNum > 604) {
    paneEl.innerHTML = '';
    paneEl.dataset.renderedPage = '';
    paneEl.dataset.renderedKey  = '';
    paneEl.dataset.spreadMode   = '0';
    return;
  }
  const langKey = _isEn() ? 'en' : 'ar';
  const spreadMode = isMushafSpreadMode();
  if (spreadMode) {
    const { rightPage, leftPage } = getSpreadPages(pageNum);
    const key = `spread|${rightPage}-${leftPage}|${langKey}|${getPageBookmarksSignature(rightPage)}|${getPageBookmarksSignature(leftPage)}`;
    if (!force && paneEl.dataset.renderedKey === key && paneEl.firstElementChild) {
      return;
    }
    paneEl.innerHTML = buildSpreadHtml(rightPage, leftPage);
    paneEl.dataset.renderedPage = String(rightPage);
    paneEl.dataset.renderedKey  = key;
    paneEl.dataset.spreadMode   = '1';
    return;
  }

  const key = `${pageNum}|${langKey}|${getPageBookmarksSignature(pageNum)}`;
  if (!force && paneEl.dataset.renderedKey === key && paneEl.firstElementChild) {
    return;
  }
  paneEl.innerHTML = buildPageHtml(pageNum);
  paneEl.dataset.renderedPage = String(pageNum);
  paneEl.dataset.renderedKey  = key;
  paneEl.dataset.spreadMode   = '0';
}

function _resetTrackToCenter() {
  const track = document.getElementById('mushafTrack');
  if (!track) return;
  clearTimeout(_snapBackTimer);
  track.classList.remove('snapping', 'is-moving');
  track.style.transition = 'none';
  track.style.transform  = 'translate3d(-100%, 0, 0)';
}

function ensureAdjacentPanesRendered(pageNum, force) {
  if (!quranData) return;
  const nextPane = document.getElementById('mushafPaneNext');
  const prevPane = document.getElementById('mushafPanePrev');
  if (isMushafSpreadMode()) {
    const { rightPage } = getSpreadPages(pageNum);
    _renderPane(nextPane, rightPage + 2 <= 604 ? rightPage + 2 : 0, force);
    _renderPane(prevPane, rightPage - 2 >= 1   ? rightPage - 2 : 0, force);
  } else {
    _renderPane(nextPane, pageNum < 604 ? pageNum + 1 : 0, force);
    _renderPane(prevPane, pageNum > 1   ? pageNum - 1 : 0, force);
  }
  // Pre-fit adjacent panes off-screen so HafsSmart glyph shaping & line metrics finish BEFORE the swipe
  if (nextPane && nextPane.firstElementChild) fitMushafLines(nextPane);
  if (prevPane && prevPane.firstElementChild) fitMushafLines(prevPane);
}

function scheduleAdjacentPreRender(pageNum, force) {
  if (_idlePrefetchId !== null) {
    if (typeof cancelIdleCallback === 'function') cancelIdleCallback(_idlePrefetchId);
    else clearTimeout(_idlePrefetchId);
    _idlePrefetchId = null;
  }

  const run = () => {
    _idlePrefetchId = null;
    ensureAdjacentPanesRendered(pageNum, force);
  };

  if (typeof requestIdleCallback === 'function') {
    _idlePrefetchId = requestIdleCallback(run, { timeout: 140 });
  } else {
    _idlePrefetchId = setTimeout(run, 40);
  }
}

// ── Render Mushaf Page (3-Pane Pre-Rendered RTL Architecture + Tablet 2-Page Spread) ──
function renderPage(pageNum, direction, opts) {
  if (!quranData) return;
  closeAyahPopover();
  const options = opts || {};
  const parsed = Number(pageNum);
  pageNum = Number.isFinite(parsed) ? Math.max(1, Math.min(604, parsed)) : currentPage;
  const spreadMode = isMushafSpreadMode();
  _lastSpreadMode = spreadMode;
  const spread = spreadMode ? getSpreadPages(pageNum) : null;
  const canonicalPage = spread ? spread.rightPage : pageNum;
  currentPage = canonicalPage;
  localStorage.setItem('quranPage', String(canonicalPage));

  const tabEl = document.getElementById('tab-quran');
  if (tabEl) tabEl.classList.toggle('is-spread-mode', spreadMode);

  const pageNumEl = document.getElementById('pageNum');
  const btnPrev   = document.getElementById('btnPrev');
  const btnNext   = document.getElementById('btnNext');
  if (pageNumEl) pageNumEl.textContent = spread ? `${spread.rightPage}–${spread.leftPage}` : String(canonicalPage);
  if (btnPrev)   btnPrev.disabled = spread ? spread.rightPage <= 1 : canonicalPage <= 1;
  if (btnNext)   btnNext.disabled = spread ? spread.rightPage >= 603 : canonicalPage >= 604;

  const verses    = pagesByNumber.get(canonicalPage);
  const viewport  = document.getElementById('mushafViewport');
  const container = document.getElementById('mushafPage');
  const nextPane  = document.getElementById('mushafPaneNext');
  const prevPane  = document.getElementById('mushafPanePrev');
  const loading   = document.getElementById('loadingState');
  if (!container) return;

  if (loading)  loading.style.display  = 'none';
  if (viewport) viewport.style.display = 'block';
  container.style.display = '';

  if (verses && verses.length) {
    const juz = verses[0][FIELDS.juzField] || getJuz(canonicalPage);
    const firstSurahNum = verses[0][FIELDS.surahField];
    const surahLabel    = formatSurahDisplay(firstSurahNum, verses[0]);

    const ovSurah = document.getElementById('ovSurahName');
    const ovMeta  = document.getElementById('ovPageMeta');
    if (ovSurah) ovSurah.textContent = surahLabel;
    if (ovMeta)  ovMeta.textContent  = formatPageJuzSubtitle(canonicalPage, juz, spread ? spread.leftPage : null);
  }

  // Zero-reparse DOM node swap when completing a 3-pane swipe or animated turn
  const expectedSwapSpread = spreadMode ? '1' : '0';
  if (options.fromTrackSwap === 'next' && nextPane && nextPane.firstElementChild && nextPane.dataset.renderedPage === String(canonicalPage) && nextPane.dataset.spreadMode === expectedSwapSpread) {
    const incomingNode = nextPane.firstElementChild;
    const incomingKey  = nextPane.dataset.renderedKey || '';
    const outgoingNode = container.firstElementChild;
    const outgoingPage = container.dataset.renderedPage || '';
    const outgoingKey  = container.dataset.renderedKey  || '';
    const outgoingSpread = container.dataset.spreadMode || '0';

    container.replaceChildren(incomingNode);
    container.dataset.renderedPage = String(canonicalPage);
    container.dataset.renderedKey  = incomingKey;
    container.dataset.spreadMode   = expectedSwapSpread;

    if (prevPane) {
      if (outgoingNode) {
        prevPane.replaceChildren(outgoingNode);
        prevPane.dataset.renderedPage = outgoingPage;
        prevPane.dataset.renderedKey  = outgoingKey;
        prevPane.dataset.spreadMode   = outgoingSpread;
      } else {
        prevPane.innerHTML = '';
        prevPane.dataset.renderedPage = '';
      }
    }
    nextPane.innerHTML = '';
    nextPane.dataset.renderedPage = '';
    nextPane.dataset.renderedKey  = '';
    _resetTrackToCenter();
  } else if (options.fromTrackSwap === 'prev' && prevPane && prevPane.firstElementChild && prevPane.dataset.renderedPage === String(canonicalPage) && prevPane.dataset.spreadMode === expectedSwapSpread) {
    const incomingNode = prevPane.firstElementChild;
    const incomingKey  = prevPane.dataset.renderedKey || '';
    const outgoingNode = container.firstElementChild;
    const outgoingPage = container.dataset.renderedPage || '';
    const outgoingKey  = container.dataset.renderedKey  || '';
    const outgoingSpread = container.dataset.spreadMode || '0';

    container.replaceChildren(incomingNode);
    container.dataset.renderedPage = String(canonicalPage);
    container.dataset.renderedKey  = incomingKey;
    container.dataset.spreadMode   = expectedSwapSpread;

    if (nextPane) {
      if (outgoingNode) {
        nextPane.replaceChildren(outgoingNode);
        nextPane.dataset.renderedPage = outgoingPage;
        nextPane.dataset.renderedKey  = outgoingKey;
        nextPane.dataset.spreadMode   = outgoingSpread;
      } else {
        nextPane.innerHTML = '';
        nextPane.dataset.renderedPage = '';
      }
    }
    prevPane.innerHTML = '';
    prevPane.dataset.renderedPage = '';
    prevPane.dataset.renderedKey  = '';
    _resetTrackToCenter();
  } else {
    _resetTrackToCenter();
    _renderPane(container, canonicalPage, Boolean(options.force));

    if (direction === 'fade') {
      const animTarget = container.querySelector('.mushaf-spread') || container.querySelector('.mushaf-page');
      if (animTarget) {
        animTarget.classList.add('page-turn-fade');
        const clearTurn = () => animTarget.classList.remove('page-turn-fade');
        animTarget.addEventListener('animationend', clearTurn, { once: true });
        setTimeout(clearTurn, 220);
      }
    }
  }

  saveLastRead(canonicalPage);
  updateBookmarkBtn();
  syncAudioUI();

  // Reset scroll position to top on page turn
  const scrollEl = document.getElementById('mushafScroll');
  if (scrollEl) scrollEl.scrollTop = 0;
  container.querySelectorAll('.mushaf-lines').forEach(el => { el.scrollTop = 0; });
  if (window.pageYOffset > 0) {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  requestAnimationFrame(() => {
    fitMushafLines(container);
    updateScrollFadeState();
    scheduleAdjacentPreRender(canonicalPage, Boolean(options.force));
  });

  // Re-run once HafsSmart / KFGQPC Hafs font is guaranteed loaded so metrics use exact Hafs glyphs
  if (!window.__TAHFIDH_HAFS_READY__ && document.fonts && typeof document.fonts.load === 'function') {
    document.fonts.load('1em "HafsSmart"').then(() => {
      window.__TAHFIDH_HAFS_READY__ = true;
      fitMetricsCache.clear();
      requestAnimationFrame(() => {
        fitMushafLines(document.getElementById('mushafPage'));
        scheduleAdjacentPreRender(currentPage, false);
        updateScrollFadeState();
      });
    }).catch(() => {});
  }
}

// ── Strict Mushaf Line-Fitting (Eliminate Partial Ayah Wraps) ─────────────
function _measureBlockLines(el) {
  const containerRect = el.getBoundingClientRect();
  const containerW = containerRect.width;
  if (!containerW || containerW < 40) return null;

  const prevJustify = el.classList.contains('full-justify');
  el.classList.remove('full-justify');
  el.classList.add('measure-natural');

  const range = document.createRange();
  range.selectNodeContents(el);
  const rects = Array.from(range.getClientRects()).filter(r => r.width > 0.5 && r.height > 4);

  el.classList.remove('measure-natural');
  if (prevJustify) el.classList.add('full-justify');

  if (!rects.length) return null;

  // Group inline client rects into visual lines by vertical center and detect horizontal overflow
  const rows = [];
  let minLeft = Infinity;
  let maxRight = -Infinity;
  for (const r of rects) {
    if (r.left < minLeft) minLeft = r.left;
    if (r.right > maxRight) maxRight = r.right;
    const cy = r.top + r.height / 2;
    let row = rows.find(rowObj => Math.abs(rowObj.cy - cy) < Math.max(8, r.height * 0.45));
    if (!row) {
      row = { cy, left: r.left, right: r.right, top: r.top };
      rows.push(row);
    } else {
      if (r.left < row.left) row.left = r.left;
      if (r.right > row.right) row.right = r.right;
    }
  }
  rows.sort((a, b) => a.top - b.top);
  const lastRow = rows[rows.length - 1];
  const lastLineWidth = Math.max(0, lastRow.right - lastRow.left);
  const scrollOverflow = Math.max(0, (el.scrollWidth || 0) - Math.ceil(containerW));
  const rectOverflow = (minLeft < Infinity && maxRight > -Infinity)
    ? Math.max(0, maxRight - containerRect.right, containerRect.left - minLeft)
    : 0;
  return {
    lineCount: rows.length,
    lastLineFill: Math.min(1, lastLineWidth / containerW),
    overflowPx: Math.max(scrollOverflow, rectOverflow),
    containerW
  };
}

function fitMushafLines(targetContainer) {
  const container = targetContainer || document.getElementById('mushafPage');
  if (!container) return;
  if (document.body.dataset.activeTab && document.body.dataset.activeTab !== 'quran') return;

  const pageEls = container.querySelectorAll('.mushaf-page');
  if (!pageEls || !pageEls.length) return;

  // Only allow vertical scroll inside .mushaf-lines when the user explicitly zoomed in (A+)
  const fontStepNum = parseInt(localStorage.getItem(FONT_STEP_KEY) || '0', 10) || 0;

  pageEls.forEach(pageEl => {
    const linesWrap = pageEl.querySelector('.mushaf-lines');
    if (!linesWrap) return;

    const measuredW = pageEl.clientWidth || container.clientWidth || 0;
    if (measuredW < 40) return;

    // 1. Standardize every page onto an identical 15-slot vertical grid (slotHeight = availableBodyHeight / 15)
    const availH = linesWrap.clientHeight || 0;
    if (availH > 120) {
      const slotHeight = Math.max(24, Math.floor((availH / 15) * 100) / 100);
      linesWrap.style.setProperty('--mushaf-slot-h', slotHeight.toFixed(2) + 'px');
    }

    const pageNumAttr = pageEl.dataset.page || '';
    const widthBucket  = Math.round(measuredW / 4) * 4;
    const heightBucket = Math.round(availH / 8) * 8;
    const cacheKey = (pageNumAttr && widthBucket > 40) ? `${pageNumAttr}|${fontStepNum}|${widthBucket}|${heightBucket}` : '';

    const blocks = pageEl.querySelectorAll('.mushaf-line');
    const cachedEntries = cacheKey ? fitMetricsCache.get(cacheKey) : null;
    if (cachedEntries && cachedEntries.length === blocks.length) {
      blocks.forEach((el, idx) => {
        // Strictly enforce ONE identical uniform font size & 1-slot line-height across all blocks and all pages
        el.style.fontSize = '';
        el.style.wordSpacing = '';
        el.style.lineHeight = '';
        if (!el.classList.contains('center')) {
          el.classList.toggle('full-justify', Boolean(cachedEntries[idx] && cachedEntries[idx].fullJustify));
        }
      });
      linesWrap.classList.toggle('allow-scroll', fontStepNum > 0 || linesWrap.scrollHeight > linesWrap.clientHeight + 6);
      return;
    }

    // 2. Enforce strictly uniform font size (never rescale per block/Surah/page) and set clean last-line justification only
    const computedEntries = [];
    blocks.forEach(el => {
      el.style.fontSize = '';
      el.style.wordSpacing = '';
      el.style.lineHeight = '';

      const isCenter = el.classList.contains('center');
      if (isCenter) {
        computedEntries.push({ fullJustify: false });
        return;
      }

      const isSurahEnd = el.dataset.surahEnd === '1';
      const initial = _measureBlockLines(el);
      if (!initial) {
        computedEntries.push({ fullJustify: !isSurahEnd });
        return;
      }

      const fullJ = isSurahEnd
        ? (initial.lineCount >= 2 && initial.lastLineFill >= 0.84)
        : (initial.lineCount >= 2 && initial.lastLineFill >= 0.70);
      el.classList.toggle('full-justify', fullJ);
      computedEntries.push({ fullJustify: fullJ });
    });

    linesWrap.classList.toggle('allow-scroll', fontStepNum > 0 || linesWrap.scrollHeight > linesWrap.clientHeight + 6);

    if (cacheKey && computedEntries.length === blocks.length) {
      if (fitMetricsCache.size > 160) {
        const oldest = fitMetricsCache.keys().next().value;
        if (oldest !== undefined) fitMetricsCache.delete(oldest);
      }
      fitMetricsCache.set(cacheKey, computedEntries);
    }
  });
}

let _mushafResizeTimer = null;
function _handleMushafViewportChange() {
  clearTimeout(_mushafResizeTimer);
  _mushafResizeTimer = setTimeout(() => {
    fitMetricsCache.clear();
    const nowSpread = isMushafSpreadMode();
    if (quranData && nowSpread !== _lastSpreadMode) {
      _lastSpreadMode = nowSpread;
      renderPage(currentPage, 'fade', { force: true });
      return;
    }
    fitMushafLines(document.getElementById('mushafPage'));
    scheduleAdjacentPreRender(currentPage, false);
    updateScrollFadeState();
  }, 120);
}
window.addEventListener('resize', _handleMushafViewportChange, { passive: true });
window.addEventListener('orientationchange', _handleMushafViewportChange, { passive: true });

if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(() => {
    fitMetricsCache.clear();
    requestAnimationFrame(() => {
      fitMushafLines(document.getElementById('mushafPage'));
      scheduleAdjacentPreRender(currentPage, false);
      updateScrollFadeState();
    });
  }).catch(() => {});
}

// Re-render current page when app language changes
window.renderQuranPage = function() {
  if (quranData) {
    renderPage(currentPage, null, { force: true });
  }
  syncAudioUI();
  updateReciterSelectLabels();
};

// ── Scroll-Fade Indicator (only when zoomed-in Mushaf overflows its frame) ──
function updateScrollFadeState() {
  const scrollEl = document.getElementById('mushafScroll');
  const fadeEl   = document.getElementById('mushafScrollFade');
  if (!scrollEl || !fadeEl) return;

  if (document.body.dataset.activeTab && document.body.dataset.activeTab !== 'quran') {
    fadeEl.classList.remove('visible');
    return;
  }

  const linesEl = document.querySelector('#mushafPage .mushaf-lines');
  const maxScroll = linesEl ? Math.max(0, (linesEl.scrollHeight || 0) - (linesEl.clientHeight || 0)) : 0;
  const scrollable = maxScroll > 12;
  scrollEl.classList.toggle('is-scrollable', scrollable);

  const curY = linesEl ? (linesEl.scrollTop || 0) : 0;
  const moreBelow = scrollable && (maxScroll - curY) > 12;
  fadeEl.classList.toggle('visible', moreBelow);
}

// ── GPU 3-Pane Animated Turn & Page Navigation (1-Page Portrait / 2-Page RTL Spread) ──
function animateTrackTurn(dir) {
  if (!quranData) return;
  closeAyahPopover();
  const spreadMode = isMushafSpreadMode();
  let targetPage;
  if (spreadMode) {
    const { rightPage } = getSpreadPages(currentPage);
    targetPage = dir === 'next' ? rightPage + 2 : rightPage - 2;
  } else {
    targetPage = dir === 'next' ? currentPage + 1 : currentPage - 1;
  }
  if (targetPage < 1 || targetPage > 604) {
    snapTrackBackToCenter();
    return;
  }

  const track = document.getElementById('mushafTrack');
  const nextPane = document.getElementById('mushafPaneNext');
  const prevPane = document.getElementById('mushafPanePrev');
  if (!track) {
    renderPage(targetPage, dir);
    return;
  }

  const expectedSpread = spreadMode ? '1' : '0';
  if (dir === 'next' && nextPane && (nextPane.dataset.renderedPage !== String(targetPage) || nextPane.dataset.spreadMode !== expectedSpread)) {
    _renderPane(nextPane, targetPage, false);
    if (nextPane.firstElementChild) fitMushafLines(nextPane);
  } else if (dir === 'prev' && prevPane && (prevPane.dataset.renderedPage !== String(targetPage) || prevPane.dataset.spreadMode !== expectedSpread)) {
    _renderPane(prevPane, targetPage, false);
    if (prevPane.firstElementChild) fitMushafLines(prevPane);
  }

  clearTimeout(_snapBackTimer);
  _trackAnimating = true;
  const targetTransform = dir === 'next'
    ? 'translate3d(0%, 0, 0)'
    : 'translate3d(-200%, 0, 0)';

  track.style.transition = '';
  track.classList.add('is-moving', 'snapping');
  // Flush starting transform + transition state so button/keyboard page turns always animate cleanly
  void track.offsetWidth;
  requestAnimationFrame(() => {
    track.style.transform = targetTransform;
  });

  let finished = false;
  const complete = () => {
    if (finished) return;
    finished = true;
    _trackAnimating = false;
    renderPage(targetPage, dir, { fromTrackSwap: dir });
  };

  track.addEventListener('transitionend', function onEnd(ev) {
    if (ev.target !== track || ev.propertyName !== 'transform') return;
    track.removeEventListener('transitionend', onEnd);
    complete();
  });
  setTimeout(complete, 280);
}

function snapTrackBackToCenter() {
  const track = document.getElementById('mushafTrack');
  if (!track) return;
  clearTimeout(_snapBackTimer);
  track.style.transition = '';
  track.classList.add('snapping');
  requestAnimationFrame(() => {
    track.style.transform = 'translate3d(-100%, 0, 0)';
  });
  _snapBackTimer = setTimeout(() => {
    track.classList.remove('snapping', 'is-moving');
  }, 260);
}

function goNextPage() {
  if (!quranData || _trackAnimating) return;
  if (audioPlaying || audioPaused) stopQuranAudio();
  if (isMushafSpreadMode()) {
    const { rightPage } = getSpreadPages(currentPage);
    if (rightPage + 2 <= 604) animateTrackTurn('next');
    return;
  }
  if (currentPage < 604) animateTrackTurn('next');
}

function goPrevPage() {
  if (!quranData || _trackAnimating) return;
  if (audioPlaying || audioPaused) stopQuranAudio();
  if (isMushafSpreadMode()) {
    const { rightPage } = getSpreadPages(currentPage);
    if (rightPage - 2 >= 1) animateTrackTurn('prev');
    return;
  }
  if (currentPage > 1) animateTrackTurn('prev');
}

function goPage(n, direction) {
  const target = Number(n);
  if (!Number.isFinite(target) || target < 1 || target > 604) return;
  if (_trackAnimating) return;
  const spreadMode = isMushafSpreadMode();
  const dir = direction || (target > currentPage ? 'next' : target < currentPage ? 'prev' : null);
  if (audioPlaying || audioPaused) stopQuranAudio();

  if (spreadMode) {
    const { rightPage } = getSpreadPages(currentPage);
    if (direction === 'next' && (target === currentPage + 1 || target === rightPage + 2)) {
      if (rightPage + 2 <= 604) animateTrackTurn('next');
      return;
    }
    if (direction === 'prev' && (target === currentPage - 1 || target === rightPage - 2)) {
      if (rightPage - 2 >= 1) animateTrackTurn('prev');
      return;
    }
    renderPage(target, dir);
    return;
  }

  if (target === currentPage + 1 && dir === 'next') {
    animateTrackTurn('next');
    return;
  }
  if (target === currentPage - 1 && dir === 'prev') {
    animateTrackTurn('prev');
    return;
  }
  renderPage(target, dir);
}

// ── Floating Bottom Audio Overlay (Top Bar Remains Cleanly Accessible) ────
function setQuranOverlays(show) {
  overlaysVisible = Boolean(show);
  const tabEl    = document.getElementById('tab-quran');
  const topEl    = document.getElementById('quranTopOverlay');
  const bottomEl = document.getElementById('quranBottomOverlay');

  if (tabEl) {
    tabEl.classList.toggle('audio-overlay-open', overlaysVisible);
  }
  if (topEl) {
    topEl.classList.add('show');
    topEl.setAttribute('aria-hidden', 'false');
  }
  if (bottomEl) {
    bottomEl.classList.toggle('show', overlaysVisible);
    bottomEl.setAttribute('aria-hidden', overlaysVisible ? 'false' : 'true');
  }
  if (!overlaysVisible) {
    closeQuranMoreMenu();
    setQuranAudioDrawer(false);
  }
  requestAnimationFrame(() => {
    fitMushafLines(document.getElementById('mushafPage'));
    updateScrollFadeState();
  });
}

function toggleQuranOverlays() {
  setQuranOverlays(!overlaysVisible);
}

function toggleQuranMoreMenu(e) {
  if (e) e.stopPropagation();
  moreMenuOpen = !moreMenuOpen;
  const menu = document.getElementById('quranMoreMenu');
  if (menu) {
    menu.classList.toggle('show', moreMenuOpen);
    menu.setAttribute('aria-hidden', moreMenuOpen ? 'false' : 'true');
  }
}

function closeQuranMoreMenu() {
  moreMenuOpen = false;
  const menu = document.getElementById('quranMoreMenu');
  if (menu) {
    menu.classList.remove('show');
    menu.setAttribute('aria-hidden', 'true');
  }
}

function setQuranAudioDrawer(open) {
  audioDrawerOpen = Boolean(open);
  const drawer = document.getElementById('quranAudioDrawer');
  const btn    = document.getElementById('quranAudioExpandBtn');
  if (drawer) {
    drawer.classList.toggle('show', audioDrawerOpen);
    drawer.setAttribute('aria-hidden', audioDrawerOpen ? 'false' : 'true');
  }
  if (btn) {
    btn.classList.toggle('expanded', audioDrawerOpen);
  }
}

function toggleQuranAudioDrawer() {
  setQuranAudioDrawer(!audioDrawerOpen);
}

// ── Arabic Normalization & Unified Surah + Ayah Search ────────────────────
function normalizeDigits(str) {
  return (str || '').replace(/[٠-٩]/g, d => String(d.charCodeAt(0) - 0x0660))
                    .replace(/[۰-۹]/g, d => String(d.charCodeAt(0) - 0x06F0));
}

function normalizeArabic(str) {
  return normalizeDigits(str)
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640\u200F\u200E\uE95A-\uEA77]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/\s+/g, ' ')
    .trim();
}

function highlightArabicMatch(originalText, normQuery) {
  const src = originalText || '';
  if (!normQuery) return escapeHtml(src);

  // Build normalized string alongside exact source-index map so highlighting preserves original Arabic text
  const map = [];
  let norm = '';
  let lastWasSpace = true;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640\u200F\u200E\uE95A-\uEA77]/.test(ch)) continue;
    let out = ch;
    if (/[أإآٱ]/.test(ch)) out = 'ا';
    else if (ch === 'ة') out = 'ه';
    else if (ch === 'ى') out = 'ي';
    else if (/\s/.test(ch)) {
      if (lastWasSpace) continue;
      out = ' ';
      lastWasSpace = true;
      norm += out;
      map.push(i);
      continue;
    }
    lastWasSpace = false;
    norm += out;
    map.push(i);
  }
  while (norm.endsWith(' ')) {
    norm = norm.slice(0, -1);
    map.pop();
  }

  const rawRanges = [];
  let pos = 0;
  const qLen = normQuery.length;
  while (pos <= norm.length - qLen) {
    const idx = norm.indexOf(normQuery, pos);
    if (idx === -1) break;
    let srcStart = map[idx];
    let srcEnd = map[idx + qLen - 1] + 1;
    // Expand to full space-delimited Arabic word boundaries so <mark> never splits
    // inside a word or between a consonant and its combining diacritics
    while (srcStart > 0 && !/\s/.test(src[srcStart - 1])) {
      srcStart--;
    }
    while (srcEnd < src.length && !/\s/.test(src[srcEnd])) {
      srcEnd++;
    }
    rawRanges.push([srcStart, srcEnd]);
    pos = idx + qLen;
  }

  if (!rawRanges.length) return escapeHtml(src);

  // Merge overlapping or adjacent word-expanded ranges cleanly
  const ranges = [];
  for (const [s, e] of rawRanges) {
    const prev = ranges[ranges.length - 1];
    if (prev && s <= prev[1]) {
      if (e > prev[1]) prev[1] = e;
    } else {
      ranges.push([s, e]);
    }
  }

  let outHtml = '';
  let cursor = 0;
  for (const [s, e] of ranges) {
    if (s > cursor) outHtml += escapeHtml(src.slice(cursor, s));
    outHtml += `<mark class="quran-search-hl">${escapeHtml(src.slice(s, e))}</mark>`;
    cursor = e;
  }
  if (cursor < src.length) outHtml += escapeHtml(src.slice(cursor));
  return outHtml;
}

function parseDirectReference(rawQuery) {
  const cleaned = normalizeDigits(rawQuery || '').trim();
  if (!cleaned) return null;

  // Format 1: "2:255" or "2 255"
  const numMatch = cleaned.match(/^(\d{1,3})\s*[:：\s]\s*(\d{1,3})$/);
  if (numMatch) {
    const sNo = Number(numMatch[1]);
    const aNo = Number(numMatch[2]);
    const meta = getSurahMeta(sNo);
    if (meta && aNo >= 1 && aNo <= meta[3]) {
      const verse = allVersesIndex.find(v => v.sura_no === sNo && v.aya_no === aNo);
      if (verse) return { meta, verse };
    }
  }

  // Format 2: "البقرة 255" or "البقرة:255" or "Al-Baqarah 255"
  const nameMatch = cleaned.match(/^(.+?)\s*[:：\s]\s*(\d{1,3})$/);
  if (nameMatch) {
    const rawName = nameMatch[1].trim();
    const aNo = Number(nameMatch[2]);
    const normName = normalizeArabic(rawName).replace(/^سوره\s+/, '');
    const lowerName = rawName.toLowerCase().replace(/^surah\s+/, '');
    const meta = SURAH_META.find(s => {
      const nAr = normalizeArabic(s[1]);
      const nEn = s[5].toLowerCase();
      return nAr === normName || nAr.includes(normName) || nEn === lowerName || nEn.includes(lowerName);
    });
    if (meta && aNo >= 1 && aNo <= meta[3]) {
      const verse = allVersesIndex.find(v => v.sura_no === meta[0] && v.aya_no === aNo);
      if (verse) return { meta, verse };
    }
  }

  return null;
}

// ── Draggable Pull-Up Quick-Jump & Unified Search Modal ───────────────────
function expandJumpModal() {
  document.getElementById('surahModalBox')?.classList.add('expanded');
}

function collapseJumpModal() {
  document.getElementById('surahModalBox')?.classList.remove('expanded');
}

function openJumpModal(tabName) {
  closeQuranMoreMenu();
  collapseJumpModal();
  const box = document.getElementById('surahModalBox');
  if (box) {
    box.style.transform = '';
    box.style.height = '';
    box.classList.remove('dragging');
  }
  buildSurahList(SURAH_META);
  buildJuzGrid();
  buildQuickPageChips();
  renderBkList();

  const modal = document.getElementById('surahModal');
  if (modal) modal.classList.add('show');

  const searchEl = document.getElementById('surahSearch');
  if (searchEl) searchEl.value = '';
  const clearBtn = document.getElementById('surahSearchClear');
  if (clearBtn) clearBtn.style.display = 'none';
  const gotoEl = document.getElementById('gotoInput');
  if (gotoEl) gotoEl.value = String(currentPage);

  switchJumpTab(tabName || 'surah');
}

function openSurahModal() {
  openJumpModal('surah');
}

function closeSurahModal() {
  document.getElementById('surahSearch')?.blur();
  document.getElementById('surahModal')?.classList.remove('show');
  collapseJumpModal();
  const box = document.getElementById('surahModalBox');
  if (box) {
    box.style.transform = '';
    box.style.height = '';
    box.classList.remove('dragging');
  }
}

function clearQuranSearch() {
  const searchEl = document.getElementById('surahSearch');
  if (searchEl) {
    searchEl.value = '';
    searchEl.focus();
  }
  onQuranSearchInput('');
}

function switchJumpTab(tab) {
  document.querySelectorAll('.quran-jump-tab').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.jumpTab === tab);
  });
  document.getElementById('jumpPaneSurah')?.classList.toggle('active', tab === 'surah');
  document.getElementById('jumpPaneJuz')?.classList.toggle('active', tab === 'juz');
  document.getElementById('jumpPanePage')?.classList.toggle('active', tab === 'page');
  document.getElementById('jumpPaneBookmarks')?.classList.toggle('active', tab === 'bookmarks');

  if (tab === 'bookmarks') {
    renderBkList();
  }

  if (tab === 'page') {
    const gotoEl = document.getElementById('gotoInput');
    if (gotoEl) {
      gotoEl.value = String(currentPage);
      setTimeout(() => { gotoEl.focus(); gotoEl.select(); }, 80);
    }
  }
}

function buildSurahList(list) {
  const container = document.getElementById('surahList');
  if (!container) return;
  const en = _isEn();
  container.innerHTML = list.map(s => `
    <div class="surah-modal-item" onclick="goSurah(${s[2]})">
      <div class="snum">${s[0]}</div>
      <div class="sname">${escapeHtml(en ? s[5] : 'سورة ' + s[1])}</div>
      <div class="spage">${escapeHtml(en ? 'P. ' + s[2] : 'ص ' + s[2])}</div>
    </div>
  `).join('');
}

function onQuranSearchInput(rawVal) {
  const clearBtn = document.getElementById('surahSearchClear');
  if (clearBtn) clearBtn.style.display = rawVal && rawVal.length > 0 ? 'inline-flex' : 'none';

  clearTimeout(_searchDebounceTimer);
  if (!rawVal || !rawVal.trim()) {
    _searchAyahMatches = [];
    _searchAyahRendered = 0;
    _searchActiveNormQ = '';
    buildSurahList(SURAH_META);
    return;
  }

  expandJumpModal();
  _searchDebounceTimer = setTimeout(() => {
    runUnifiedQuranSearch(rawVal);
  }, 150);
}

function filterSurahs(q) {
  onQuranSearchInput(q);
}

function _renderAyahBatchHtml(startIdx, count) {
  const en = _isEn();
  const slice = _searchAyahMatches.slice(startIdx, startIdx + count);
  return slice.map(v => {
    const meta = getSurahMeta(v.sura_no);
    const sLabel = en
      ? `Surah ${v.sura_name_en || (meta && meta[5]) || v.sura_no}`
      : `سورة ${(meta && meta[1]) || v.sura_name_ar || v.sura_no}`;
    const metaLine = en
      ? `${sLabel} • Ayah ${v.aya_no} • P. ${v.page}`
      : `${sLabel} • آية ${v.aya_no} • ص ${v.page}`;
    const hlText = highlightArabicMatch(v.emlaey, _searchActiveNormQ);
    return `
      <div class="quran-ayah-result" onclick="jumpToAyah(${v.page}, ${v.sura_no}, ${v.aya_no})">
        <div class="quran-ayah-result-text" lang="ar" dir="rtl" translate="no">${hlText}</div>
        <div class="quran-ayah-result-meta">
          <span>${escapeHtml(metaLine)}</span>
        </div>
      </div>
    `;
  }).join('');
}

function loadMoreAyahResults() {
  const listEl = document.getElementById('surahList');
  if (!listEl) return;
  const moreWrap = listEl.querySelector('.quran-load-more-wrap');
  const nextHtml = _renderAyahBatchHtml(_searchAyahRendered, SEARCH_BATCH_SIZE);
  _searchAyahRendered += Math.min(SEARCH_BATCH_SIZE, _searchAyahMatches.length - _searchAyahRendered);

  if (moreWrap) {
    moreWrap.insertAdjacentHTML('beforebegin', nextHtml);
    if (_searchAyahRendered >= _searchAyahMatches.length) {
      moreWrap.remove();
    } else {
      const rem = _searchAyahMatches.length - _searchAyahRendered;
      const btn = moreWrap.querySelector('.quran-load-more-btn');
      if (btn) {
        btn.textContent = _isEn() ? `Show more (${rem} remaining)` : `عرض المزيد (${rem} متبقية)`;
      }
    }
  }
}

function runUnifiedQuranSearch(rawQuery) {
  const container = document.getElementById('surahList');
  if (!container) return;
  if (rawQuery && rawQuery.trim()) expandJumpModal();

  const en = _isEn();
  const trimmed = (rawQuery || '').trim();
  const digitsQ = normalizeDigits(trimmed);
  const lowerQ = digitsQ.toLowerCase();
  const normQ = normalizeArabic(trimmed);
  const normNoSurah = normQ.replace(/^سوره\s+/, '');

  // 1. Direct reference jump (e.g. "2:255" or "البقرة 255")
  const direct = parseDirectReference(trimmed);

  // 2. Matching Surahs
  const matchingSurahs = SURAH_META.filter(s => {
    const nAr = normalizeArabic(s[1]);
    return (
      (normNoSurah && nAr.includes(normNoSurah)) ||
      (normQ && nAr.includes(normQ)) ||
      s[5].toLowerCase().includes(lowerQ) ||
      String(s[0]) === digitsQ ||
      String(s[0]).includes(digitsQ)
    );
  });

  // 3. Matching Ayat across all 6,236 verses (require >= 2 chars unless numeric direct match)
  let matchingAyat = [];
  if (normQ.length >= 2 && !/^\d+[:\s]?\d*$/.test(digitsQ)) {
    matchingAyat = allVersesIndex.filter(v => v.norm.includes(normQ));
  }

  _searchAyahMatches = matchingAyat;
  _searchAyahRendered = Math.min(SEARCH_BATCH_SIZE, matchingAyat.length);
  _searchActiveNormQ = normQ;

  let html = '';

  if (direct) {
    const sLabel = en ? `Surah ${direct.meta[5]}` : `سورة ${direct.meta[1]}`;
    const jumpTitle = en
      ? `Jump to ${sLabel}, Ayah ${direct.verse.aya_no}`
      : `انتقال مباشر إلى ${sLabel} — آية ${direct.verse.aya_no}`;
    const jumpSub = en ? `Page ${direct.verse.page}` : `ص ${direct.verse.page}`;
    html += `
      <div class="quran-direct-jump" onclick="jumpToAyah(${direct.verse.page}, ${direct.verse.sura_no}, ${direct.verse.aya_no})">
        <div>
          <div class="quran-direct-jump-title">${escapeHtml(jumpTitle)}</div>
          <div class="quran-direct-jump-sub">${escapeHtml(jumpSub)}</div>
        </div>
        <span class="quran-search-count-badge">${escapeHtml(en ? 'Open' : 'فتح')}</span>
      </div>
    `;
  }

  if (matchingSurahs.length) {
    html += `
      <div class="quran-search-section-hdr">
        <span>${escapeHtml(en ? 'Matching Surahs' : 'السور المطابقة')}</span>
        <span class="quran-search-count-badge">${matchingSurahs.length}</span>
      </div>
    `;
    html += matchingSurahs.map(s => `
      <div class="surah-modal-item" onclick="goSurah(${s[2]})">
        <div class="snum">${s[0]}</div>
        <div class="sname">${escapeHtml(en ? s[5] : 'سورة ' + s[1])}</div>
        <div class="spage">${escapeHtml(en ? 'P. ' + s[2] : 'ص ' + s[2])}</div>
      </div>
    `).join('');
  }

  if (matchingAyat.length) {
    const countText = en
      ? `Results: ${matchingAyat.length} ${matchingAyat.length === 1 ? 'Ayah' : 'Ayahs'}`
      : `النتائج: ${matchingAyat.length} آية`;
    html += `
      <div class="quran-search-section-hdr">
        <span>${escapeHtml(en ? 'Matching Ayat' : 'الآيات المطابقة')}</span>
        <span class="quran-search-count-badge">${escapeHtml(countText)}</span>
      </div>
    `;
    html += _renderAyahBatchHtml(0, _searchAyahRendered);
    if (_searchAyahRendered < matchingAyat.length) {
      const rem = matchingAyat.length - _searchAyahRendered;
      html += `
        <div class="quran-load-more-wrap">
          <button type="button" class="quran-load-more-btn" onclick="loadMoreAyahResults()">
            ${escapeHtml(en ? `Show more (${rem} remaining)` : `عرض المزيد (${rem} متبقية)`)}
          </button>
        </div>
      `;
    }
  }

  if (!direct && !matchingSurahs.length && !matchingAyat.length) {
    html = `<div class="quran-search-empty">${escapeHtml(en ? 'No matching Surahs or Ayat found' : 'لا توجد سور أو آيات مطابقة')}</div>`;
  }

  container.innerHTML = html;
  container.scrollTop = 0;
}

function pulseAyahElement(surahNum, ayahNum, pulseClass) {
  const cls = pulseClass || 'search-highlight';
  requestAnimationFrame(() => {
    setTimeout(() => {
      const target = document.querySelector(`#mushafPage .ayah-unit[data-surah="${surahNum}"][data-ayah="${ayahNum}"]`);
      if (!target) return;
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      target.classList.remove(cls);
      void target.offsetWidth;
      target.classList.add(cls);
      clearTimeout(target._hlTimer);
      target._hlTimer = setTimeout(() => {
        target.classList.remove(cls);
      }, cls === 'bookmark-pulse' ? 1900 : 2600);
    }, 120);
  });
}

function jumpToAyah(page, surahNum, ayahNum) {
  closeSurahModal();
  setQuranOverlays(false);
  goPage(page, 'fade');
  pulseAyahElement(surahNum, ayahNum, 'search-highlight');
}

// ── Sheet Drag Gesture & Keyboard Auto-Dismiss on Scroll ──────────────────
(function bindJumpSheetGestures() {
  let dragStartY = 0;
  let dragDeltaY = 0;
  let isDragging = false;
  let startExpanded = false;

  document.addEventListener('touchstart', e => {
    const hdr = e.target.closest('#surahModalHeader');
    if (!hdr || e.target.closest('.quran-modal-close')) return;
    if (e.touches.length !== 1) return;
    const box = document.getElementById('surahModalBox');
    if (!box) return;
    isDragging = true;
    dragStartY = e.touches[0].clientY;
    dragDeltaY = 0;
    startExpanded = box.classList.contains('expanded');
    box.classList.add('dragging');
  }, { passive: true });

  document.addEventListener('touchmove', e => {
    // Auto-dismiss mobile keyboard as soon as user swipes/scrolls search results
    if (e.target.closest('#surahList')) {
      const inp = document.getElementById('surahSearch');
      if (inp && document.activeElement === inp) inp.blur();
    }
    if (!isDragging || e.touches.length !== 1) return;
    const box = document.getElementById('surahModalBox');
    if (!box) return;
    dragDeltaY = e.touches[0].clientY - dragStartY;
    if (dragDeltaY > 0) {
      box.style.transform = `translateY(${Math.min(dragDeltaY, window.innerHeight)}px)`;
    } else if (!startExpanded) {
      const baseH = window.innerHeight * 0.65;
      const nextH = Math.min(window.innerHeight, baseH - dragDeltaY);
      box.style.height = `${nextH}px`;
    }
  }, { passive: true });

  document.addEventListener('touchend', () => {
    if (!isDragging) return;
    isDragging = false;
    const box = document.getElementById('surahModalBox');
    if (!box) return;
    box.classList.remove('dragging');
    box.style.transform = '';
    box.style.height = '';

    if (dragDeltaY < -36) {
      expandJumpModal();
    } else if (dragDeltaY > 56) {
      if (startExpanded && dragDeltaY < 160) {
        collapseJumpModal();
      } else {
        closeSurahModal();
      }
    }
  }, { passive: true });

  document.addEventListener('scroll', e => {
    if (e.target && e.target.id === 'surahList') {
      const inp = document.getElementById('surahSearch');
      if (inp && document.activeElement === inp) inp.blur();
    }
  }, { capture: true, passive: true });
})();

function buildJuzGrid() {
  const container = document.getElementById('juzList');
  if (!container) return;
  const curJuz = getJuz(currentPage);
  const en = _isEn();
  container.innerHTML = JUZ_PAGES.map((pg, i) => {
    const num = i + 1;
    return `
      <button type="button" class="quran-juz-btn ${num === curJuz ? 'active' : ''}" onclick="goSurah(${pg})">
        <span class="quran-juz-num">${escapeHtml(en ? 'Juz ' + num : 'الجزء ' + num)}</span>
        <span class="quran-juz-pg">${escapeHtml(en ? 'Page ' + pg : 'ص ' + pg)}</span>
      </button>
    `;
  }).join('');
}

function buildQuickPageChips() {
  const container = document.getElementById('quranQuickPages');
  if (!container) return;
  const en = _isEn();
  const presets = [
    { label: en ? 'Al-Fatihah (1)' : 'الفاتحة (1)', pg: 1 },
    { label: en ? 'Al-Kahf (293)'  : 'الكهف (293)', pg: 293 },
    { label: en ? 'Ya-Sin (440)'   : 'يس (440)',    pg: 440 },
    { label: en ? 'Al-Mulk (562)'  : 'الملك (562)', pg: 562 },
    { label: en ? 'Juz 30 (582)'   : 'جزء عم (582)', pg: 582 }
  ];
  container.innerHTML = presets.map(p =>
    `<button type="button" class="quran-quick-pg-chip" onclick="goSurah(${p.pg})">${escapeHtml(p.label)}</button>`
  ).join('');
}

function goSurah(page) {
  closeSurahModal();
  setQuranOverlays(false);
  goPage(page, 'fade');
}

function doGoto() {
  const val = parseInt(document.getElementById('gotoInput')?.value, 10);
  if (val >= 1 && val <= 604) {
    closeSurahModal();
    setQuranOverlays(false);
    goPage(val, 'fade');
  }
}

// ── Audio Player & Offline Full-Surah Recitations Cache (Strictly Continuous) ──
const AUDIO_CACHE_NAME = 'tahfidh-quran-audio-v1';
const FULL_DOWNLOAD_CONCURRENCY = 3;
const RECITER_MANIFEST_LS_PREFIX = 'quran_reciter_manifest_v1_';
const preloadAudio = typeof Audio === 'function' ? new Audio() : null;
if (preloadAudio) preloadAudio.preload = 'auto';
let activeAudioObjectUrl = null;
let preloadedObjectUrl = null;
let preloadedUrl = '';
let audioPlaySeq = 0;
let audioErrorHandled = false;
let audioPaused = false;
let audioTrackRetryCount = 0;
let audioRetryTimer = null;
let audioStallTimer = null;
let mediaSessionHandlersBound = false;
let audioDownloadCtrl = {
  active: false,
  cancelled: false,
  abortController: null,
  reciterId: '',
  mode: '', // 'full' | 'surah'
  done: 0,
  total: 0
};

function revokeActiveAudioUrl() {
  if (activeAudioObjectUrl) {
    try { URL.revokeObjectURL(activeAudioObjectUrl); } catch (_) {}
    activeAudioObjectUrl = null;
  }
}

function revokePreloadedAudioUrl() {
  if (preloadedObjectUrl) {
    try { URL.revokeObjectURL(preloadedObjectUrl); } catch (_) {}
    preloadedObjectUrl = null;
  }
  preloadedUrl = '';
}

function clearAudioTimers() {
  if (audioRetryTimer !== null) {
    clearTimeout(audioRetryTimer);
    audioRetryTimer = null;
  }
  if (audioStallTimer !== null) {
    clearTimeout(audioStallTimer);
    audioStallTimer = null;
  }
}

function getSurahAyahCount(surahNum) {
  const s = Number(surahNum);
  const meta = SURAH_META_BY_NUM.get(s);
  return meta ? Number(meta[3]) : 0;
}

function getPageForAyah(surahNum, ayahNum) {
  const s = Number(surahNum);
  const a = Number(ayahNum);
  if (surahsByNumber && surahsByNumber.has(s)) {
    const entry = surahsByNumber.get(s);
    const v = (entry.verses || []).find(item => Number(item[FIELDS.ayahField]) === a);
    if (v && v[FIELDS.pageField]) return Number(v[FIELDS.pageField]);
  }
  const meta = SURAH_META_BY_NUM.get(s);
  return meta ? Number(meta[2]) : 1;
}

function shouldPrependBasmalah(surah, ayah) {
  const s = Number(surah);
  const a = Number(ayah);
  return a === 1 && s >= 2 && s !== 9;
}

function getBasmalahAudioUrl(reciter) {
  const rId = reciter || currentReciter;
  const info = RECITERS[rId];
  const dir = (info && info.basmalahDir) ? info.basmalahDir : rId;
  return `https://everyayah.com/data/${dir}/001001.mp3`;
}

async function prefetchReciterBasmalah(reciterId, signal) {
  const rId = reciterId || currentReciter;
  if (!rId || !RECITERS[rId] || typeof caches === 'undefined' || typeof fetch !== 'function') return false;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
  const url = getBasmalahAudioUrl(rId);
  try {
    const cache = await caches.open(AUDIO_CACHE_NAME);
    const existing = await cache.match(url);
    if (existing) return true;
    let res = null;
    try {
      res = await fetch(url, { mode: 'cors', signal });
    } catch (_) {
      if (signal && signal.aborted) return false;
      res = await fetch(url, { mode: 'no-cors', signal });
    }
    if (res && (res.ok || res.type === 'opaque')) {
      await cache.put(url, res.clone());
      return true;
    }
  } catch (_) {}
  return false;
}

function _showAudioToast(msg, tone) {
  if (typeof window !== 'undefined' && typeof window.showToast === 'function') {
    window.showToast(msg, tone || 'warn', 3200, { replaceKey: 'quran-audio' });
    return;
  }
  _showQuranToast(msg);
}

function handleAudioPlaybackFailure() {
  if (audioErrorHandled) return;
  audioErrorHandled = true;
  stopQuranAudio();
  const msg = _isEn()
    ? 'Recitation not downloaded — connect to internet or download it for offline playback'
    : 'التلاوة غير محمّلة — اتصل بالإنترنت أو حمّلها للتشغيل بدون نت';
  _showAudioToast(msg, 'warn');
}

function updateReciterSelectLabels() {
  const sel = document.getElementById('quranReciterSelect');
  if (!sel) return;
  const en = _isEn();
  const reciterIds = Object.keys(RECITERS);
  if (sel.options && sel.options.length !== reciterIds.length && typeof document.createElement === 'function') {
    sel.innerHTML = '';
    reciterIds.forEach(id => {
      const opt = document.createElement('option');
      opt.value = id;
      opt.textContent = en ? RECITERS[id].en : RECITERS[id].ar;
      sel.appendChild(opt);
    });
  } else if (sel.options) {
    Array.from(sel.options).forEach(opt => {
      const info = RECITERS[opt.value];
      if (info) opt.textContent = en ? info.en : info.ar;
    });
  }
  sel.value = currentReciter;
}

// ── Strictly Continuous Full-Surah Streaming + Ayah Timestamp Sync (Quran.com API v4) ──
const QURAN_COM_API_BASE = 'https://api.quran.com/api/v4/chapter_recitations';
const CHAPTER_TS_LS_PREFIX = 'quran_ch_ts_v1_';
const BUILTIN_BASMALAH_MIN_MS = 1500;
const chapterMetaCache = new Map();
let audioSyncRafId = null;
let chapterAudioState = {
  surah: 0,
  reciterId: '',
  audioUrl: '',
  timestamps: [],
  activeAyah: 0,
  activeIsBasmalah: false,
  playingBasmalahPreroll: false,
  preloadedNextSurah: 0
};

function getQuranComReciterId(reciterId) {
  const info = RECITERS[reciterId || currentReciter];
  return (info && Number(info.quranComId) > 0) ? Number(info.quranComId) : null;
}

function getChapterRecitationApiUrl(quranComId, surahNum) {
  return `${QURAN_COM_API_BASE}/${Number(quranComId)}/${Number(surahNum)}?segments=true`;
}

function getNextChapterNumber(surahNum) {
  const s = Number(surahNum) || 1;
  return s < 114 ? s + 1 : 1;
}

function getPrevChapterNumber(surahNum) {
  const s = Number(surahNum) || 1;
  return s > 1 ? s - 1 : 114;
}

function normalizeChapterTimestamps(rawList, fallbackSurah) {
  if (!Array.isArray(rawList)) return [];
  const out = [];
  for (let i = 0; i < rawList.length; i++) {
    const t = rawList[i];
    if (!t) continue;
    const key = String(t.verse_key || '');
    const parts = key.split(':');
    const surah = Number(parts[0]) || Number(t.surah) || Number(fallbackSurah) || 0;
    const ayah  = Number(parts[1]) || Number(t.ayah) || 0;
    const from  = Number(t.timestamp_from);
    const to    = Number(t.timestamp_to);
    if (!surah || !ayah || !Number.isFinite(from) || !Number.isFinite(to)) continue;
    out.push({
      verse_key: `${surah}:${ayah}`,
      surah,
      ayah,
      timestamp_from: from,
      timestamp_to: to
    });
  }
  out.sort((a, b) => a.timestamp_from - b.timestamp_from || a.ayah - b.ayah);
  return out;
}

function resolveTimestampToAyah(timestamps, currentMs, surahNum) {
  if (!Array.isArray(timestamps) || !timestamps.length) return null;
  const ms = Math.max(0, Number(currentMs) || 0);
  const s = Number(surahNum) || Number(timestamps[0].surah) || 1;
  const first = timestamps[0];

  // Pre-Ayah-1 built-in Basmalah window on Surahs 2..114 (excluding Surah 9 At-Tawbah)
  if (s >= 2 && s !== 9 && first.timestamp_from >= BUILTIN_BASMALAH_MIN_MS && ms < first.timestamp_from) {
    return {
      surah: s,
      ayah: 1,
      verse_key: `${s}:1`,
      isBasmalah: true,
      timestamp_from: 0,
      timestamp_to: first.timestamp_from
    };
  }

  // Binary search for matching [timestamp_from, timestamp_to) interval
  let lo = 0;
  let hi = timestamps.length - 1;
  let matched = null;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const entry = timestamps[mid];
    if (ms < entry.timestamp_from) {
      hi = mid - 1;
    } else if (ms >= entry.timestamp_to) {
      lo = mid + 1;
    } else {
      matched = entry;
      break;
    }
  }

  if (!matched) {
    // Handle tiny inter-verse gaps cleanly by picking the last verse whose start <= ms
    if (ms < first.timestamp_from) {
      matched = first;
    } else if (hi >= 0 && hi < timestamps.length) {
      matched = timestamps[hi];
    } else {
      matched = timestamps[timestamps.length - 1];
    }
  }

  return {
    surah: matched.surah,
    ayah: matched.ayah,
    verse_key: matched.verse_key,
    isBasmalah: false,
    timestamp_from: matched.timestamp_from,
    timestamp_to: matched.timestamp_to
  };
}

function getChapterStartOffsetSec(timestamps, surahNum, ayahNum) {
  const a = Number(ayahNum) || 1;
  const s = Number(surahNum) || 1;
  // Starting from Ayah 1 plays from 0s so the Qari's natural opening Basmalah plays seamlessly
  if (a <= 1) return 0;
  if (!Array.isArray(timestamps) || !timestamps.length) return 0;
  const key = `${s}:${a}`;
  const found = timestamps.find(t => t.verse_key === key || (Number(t.surah) === s && Number(t.ayah) === a));
  if (!found || !Number.isFinite(found.timestamp_from)) return 0;
  return Math.max(0, found.timestamp_from / 1000);
}

function getSurahOpeningPlan(surahNum, startAyahNum, timestamps) {
  const s = Number(surahNum) || 1;
  const a = Math.max(1, Number(startAyahNum) || 1);
  const ts = Array.isArray(timestamps) ? timestamps : [];
  const firstFromMs = (ts.length && Number.isFinite(Number(ts[0].timestamp_from)))
    ? Math.max(0, Number(ts[0].timestamp_from))
    : 0;

  if (a > 1) {
    return {
      mode: 'direct',
      playBasmalahPreroll: false,
      hasBuiltInBasmalah: false,
      surahStartSec: getChapterStartOffsetSec(ts, s, a)
    };
  }

  // Surah 9 (At-Tawbah): never play a Basmalah for any Qari
  if (s === 9) {
    return {
      mode: 'direct',
      playBasmalahPreroll: false,
      hasBuiltInBasmalah: false,
      surahStartSec: firstFromMs / 1000
    };
  }

  // Surah 1 (Al-Fatihah): Ayah 1 IS the Basmalah; start directly from 0s
  if (s === 1) {
    return {
      mode: 'direct',
      playBasmalahPreroll: false,
      hasBuiltInBasmalah: false,
      surahStartSec: 0
    };
  }

  // Case A: Full-Surah MP3 already contains built-in opening Basmalah (>= 1500ms before Ayah 1)
  if (firstFromMs >= BUILTIN_BASMALAH_MIN_MS) {
    return {
      mode: 'builtin-basmalah',
      playBasmalahPreroll: false,
      hasBuiltInBasmalah: true,
      surahStartSec: 0
    };
  }

  // Case B: Full-Surah MP3 omits Basmalah (< 1500ms) ->
  // Play active Qari's own Basmalah pre-roll first while staying on Surah S's page
  return {
    mode: 'preroll-basmalah',
    playBasmalahPreroll: true,
    hasBuiltInBasmalah: false,
    surahStartSec: firstFromMs / 1000
  };
}

function _readReciterManifest(quranComId) {
  try {
    const raw = localStorage.getItem(`${RECITER_MANIFEST_LS_PREFIX}${Number(quranComId)}`);
    if (!raw) return { surahs: {} };
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && parsed.surahs && typeof parsed.surahs === 'object') {
      return parsed;
    }
  } catch (_) {}
  return { surahs: {} };
}

function _writeReciterManifest(quranComId, manifest) {
  try {
    localStorage.setItem(`${RECITER_MANIFEST_LS_PREFIX}${Number(quranComId)}`, JSON.stringify(manifest || { surahs: {} }));
  } catch (_) {}
}

function _recordSurahInManifest(quranComId, surahNum, audioUrl) {
  if (!quranComId || !surahNum || !audioUrl) return;
  const manifest = _readReciterManifest(quranComId);
  manifest.surahs[String(Number(surahNum))] = String(audioUrl);
  _writeReciterManifest(quranComId, manifest);
}

function _readChapterMetaFromLocalStorage(quranComId, surahNum) {
  try {
    const raw = localStorage.getItem(`${CHAPTER_TS_LS_PREFIX}${quranComId}_${surahNum}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.audio_url && Array.isArray(parsed.timestamps) && parsed.timestamps.length) {
      return {
        surah: Number(surahNum),
        quranComId: Number(quranComId),
        audio_url: String(parsed.audio_url),
        timestamps: normalizeChapterTimestamps(parsed.timestamps, surahNum)
      };
    }
  } catch (_) {}
  return null;
}

function _saveChapterMetaToLocalStorage(quranComId, surahNum, meta) {
  if (!meta || !meta.audio_url || !Array.isArray(meta.timestamps) || !meta.timestamps.length) return;
  try {
    const compact = {
      audio_url: meta.audio_url,
      timestamps: meta.timestamps.map(t => ({
        verse_key: t.verse_key,
        timestamp_from: t.timestamp_from,
        timestamp_to: t.timestamp_to
      }))
    };
    localStorage.setItem(`${CHAPTER_TS_LS_PREFIX}${quranComId}_${surahNum}`, JSON.stringify(compact));
  } catch (_) {}
}

async function fetchChapterRecitation(reciterId, surahNum, opts) {
  const quranComId = getQuranComReciterId(reciterId);
  const s = Number(surahNum);
  if (!quranComId || !s || s < 1 || s > 114) return null;

  const memKey = `${quranComId}:${s}`;
  if (chapterMetaCache.has(memKey)) return chapterMetaCache.get(memKey);

  const apiUrl = getChapterRecitationApiUrl(quranComId, s);

  // 1. Check Cache Storage (tahfidh-quran-audio-v1) first for offline support
  if (typeof caches !== 'undefined') {
    try {
      const cache = await caches.open(AUDIO_CACHE_NAME);
      const cachedRes = await cache.match(apiUrl);
      if (cachedRes) {
        const json = await cachedRes.json();
        const af = json && (json.audio_file || json);
        const ts = normalizeChapterTimestamps(af && af.timestamps, s);
        if (af && af.audio_url && ts.length) {
          const meta = { surah: s, quranComId, audio_url: String(af.audio_url), timestamps: ts };
          chapterMetaCache.set(memKey, meta);
          return meta;
        }
      }
    } catch (_) {}
  }

  // 2. Check compact localStorage cache
  const lsMeta = _readChapterMetaFromLocalStorage(quranComId, s);
  if (lsMeta && lsMeta.timestamps.length) {
    chapterMetaCache.set(memKey, lsMeta);
    return lsMeta;
  }

  if (opts && opts.cacheOnly) return null;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return null;
  if (typeof fetch !== 'function') return null;

  // 3. Fetch live from Quran.com API v4 and persist compact timestamps to memory, localStorage & Cache Storage
  try {
    const res = await fetch(apiUrl, { signal: opts && opts.signal ? opts.signal : undefined });
    if (!res || !res.ok) return null;
    const json = await res.json();
    const af = json && json.audio_file;
    const ts = normalizeChapterTimestamps(af && af.timestamps, s);
    if (!af || !af.audio_url || !ts.length) return null;

    const meta = { surah: s, quranComId, audio_url: String(af.audio_url), timestamps: ts };
    chapterMetaCache.set(memKey, meta);
    _saveChapterMetaToLocalStorage(quranComId, s, meta);

    if (typeof caches !== 'undefined' && typeof Response === 'function') {
      try {
        const cache = await caches.open(AUDIO_CACHE_NAME);
        const payload = JSON.stringify({
          audio_file: {
            chapter_id: s,
            audio_url: meta.audio_url,
            timestamps: ts
          }
        });
        await cache.put(apiUrl, new Response(payload, { headers: { 'Content-Type': 'application/json' } }));
      } catch (_) {}
    }

    return meta;
  } catch (_) {
    return null;
  }
}

function stopChapterSyncLoop() {
  if (audioSyncRafId !== null) {
    if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(audioSyncRafId);
    audioSyncRafId = null;
  }
}

function startChapterSyncLoop() {
  stopChapterSyncLoop();
  if (typeof requestAnimationFrame !== 'function') return;
  const tick = () => {
    audioSyncRafId = null;
    if (!audioPlaying || chapterAudioState.playingBasmalahPreroll) return;
    syncChapterTimestampTick();
    if (document.visibilityState === 'visible') {
      audioSyncRafId = requestAnimationFrame(tick);
    }
  };
  audioSyncRafId = requestAnimationFrame(tick);
}

async function preloadNextChapter(reciterId, nextSurahNum) {
  if (!preloadAudio) return;
  const meta = await fetchChapterRecitation(reciterId, nextSurahNum);
  if (!meta || !meta.audio_url) return;
  if (meta.audio_url === preloadedUrl) return;

  revokePreloadedAudioUrl();
  preloadedUrl = meta.audio_url;

  let srcToBuffer = meta.audio_url;
  if (typeof caches !== 'undefined') {
    try {
      const cache = await caches.open(AUDIO_CACHE_NAME);
      const cachedRes = await cache.match(meta.audio_url);
      if (preloadedUrl !== meta.audio_url) return;
      if (cachedRes && cachedRes.type !== 'opaque') {
        const blob = await cachedRes.blob();
        if (preloadedUrl !== meta.audio_url) return;
        preloadedObjectUrl = URL.createObjectURL(blob);
        srcToBuffer = preloadedObjectUrl;
      }
    } catch (_) {}
  }

  if (preloadedUrl !== meta.audio_url) return;
  if (srcToBuffer === meta.audio_url && typeof navigator !== 'undefined' && navigator.onLine === false) return;

  try {
    preloadAudio.src = srcToBuffer;
    if (typeof preloadAudio.load === 'function') preloadAudio.load();
  } catch (_) {}
}

function syncChapterTimestampTick() {
  if (!audioPlaying || chapterAudioState.playingBasmalahPreroll || !chapterAudioState.timestamps.length) return;
  const currentMs = Math.max(0, (Number(quranAudio.currentTime) || 0) * 1000);
  const resolved = resolveTimestampToAyah(chapterAudioState.timestamps, currentMs, chapterAudioState.surah);
  if (resolved) {
    const changed = (
      resolved.ayah !== chapterAudioState.activeAyah ||
      Boolean(resolved.isBasmalah) !== Boolean(chapterAudioState.activeIsBasmalah)
    );
    if (changed) {
      chapterAudioState.activeAyah = resolved.ayah;
      chapterAudioState.activeIsBasmalah = Boolean(resolved.isBasmalah);

      const targetPage = getPageForAyah(resolved.surah, resolved.ayah);
      if (targetPage >= 1 && targetPage <= 604 && !isPageVisibleOnScreen(targetPage) && pagesByNumber && pagesByNumber.has(targetPage)) {
        renderPage(targetPage, targetPage > currentPage ? 'next' : 'prev');
      }

      highlightPlayingAyah(resolved.surah, resolved.ayah, Boolean(resolved.isBasmalah));
      syncAudioUI();
      syncMediaSession(resolved);
    }
  }

  // Within the final ~15 seconds of the Surah, preload the next Surah's timestamps, audio buffer & Qari Basmalah
  const dur = Number(quranAudio.duration);
  const curT = Number(quranAudio.currentTime) || 0;
  if (Number.isFinite(dur) && dur > 0 && (dur - curT) <= 15) {
    const nextSurah = getNextChapterNumber(chapterAudioState.surah);
    if (chapterAudioState.preloadedNextSurah !== nextSurah) {
      chapterAudioState.preloadedNextSurah = nextSurah;
      if (nextSurah >= 2 && nextSurah !== 9) {
        prefetchReciterBasmalah(currentReciter);
      }
      preloadNextChapter(currentReciter, nextSurah);
    }
  }
}

function _seekAudioToSeconds(sec) {
  const targetSec = Math.max(0, Number(sec) || 0);
  if (targetSec <= 0.01) {
    try { quranAudio.currentTime = 0; } catch (_) {}
    return;
  }
  const applySeek = () => {
    try { quranAudio.currentTime = targetSec; } catch (_) {}
  };
  if ((quranAudio.readyState || 0) >= 1) {
    applySeek();
  } else {
    const onMeta = () => {
      quranAudio.removeEventListener('loadedmetadata', onMeta);
      applySeek();
    };
    quranAudio.addEventListener('loadedmetadata', onMeta);
  }
}

async function startChapterPlayback(surahNum, startAyahNum, opts) {
  const s = Number(surahNum) || 1;
  const a = Math.max(1, Number(startAyahNum) || 1);
  const isRetry = Boolean(opts && opts.isRetry);

  clearAudioTimers();
  stopChapterSyncLoop();
  if (!isRetry) audioTrackRetryCount = 0;

  const mySeq = ++audioPlaySeq;
  audioErrorHandled = false;
  audioPaused = false;
  audioPlaying = true;

  // Flip Mushaf to the target Surah/Ayah page immediately if not already visible on screen
  const targetPage = getPageForAyah(s, a);
  if (targetPage >= 1 && targetPage <= 604 && !isPageVisibleOnScreen(targetPage) && pagesByNumber && pagesByNumber.has(targetPage)) {
    renderPage(targetPage, targetPage === 1 && currentPage >= 603 ? 'fade' : (targetPage > currentPage ? 'next' : 'prev'));
  }

  // Strictly continuous full-Surah playback only (never falls back to ayah-by-ayah playback)
  const chapterMeta = await fetchChapterRecitation(currentReciter, s);
  if (mySeq !== audioPlaySeq || !audioPlaying) return;

  if (!chapterMeta || !chapterMeta.audio_url || !chapterMeta.timestamps.length) {
    handleAudioPlaybackFailure();
    return;
  }

  // Resolve full-Surah MP3 from offline cache first (reusing preloaded Blob URL when ready)
  const audioUrl = chapterMeta.audio_url;
  let srcToPlay = audioUrl;
  let foundInCache = false;
  if (preloadedUrl === audioUrl && preloadedObjectUrl) {
    revokeActiveAudioUrl();
    activeAudioObjectUrl = preloadedObjectUrl;
    preloadedObjectUrl = null;
    preloadedUrl = '';
    srcToPlay = activeAudioObjectUrl;
    foundInCache = true;
  } else if (typeof caches !== 'undefined') {
    try {
      const cache = await caches.open(AUDIO_CACHE_NAME);
      const cachedRes = await cache.match(audioUrl);
      if (mySeq !== audioPlaySeq || !audioPlaying) return;
      if (cachedRes) {
        foundInCache = true;
        if (cachedRes.type !== 'opaque') {
          const blob = await cachedRes.blob();
          if (mySeq !== audioPlaySeq || !audioPlaying) return;
          revokeActiveAudioUrl();
          activeAudioObjectUrl = URL.createObjectURL(blob);
          srcToPlay = activeAudioObjectUrl;
        }
      }
    } catch (_) {}
  }

  if (mySeq !== audioPlaySeq || !audioPlaying) return;

  if (!foundInCache && typeof navigator !== 'undefined' && navigator.onLine === false) {
    handleAudioPlaybackFailure();
    return;
  }

  const openingPlan = getSurahOpeningPlan(s, a, chapterMeta.timestamps);

  // Case B: Full-Surah MP3 omits opening Basmalah -> play active Qari's Basmalah clip first on Surah S's page
  if (openingPlan.playBasmalahPreroll && !(opts && opts.skipBasmalahPreroll)) {
    const basmalahUrl = getBasmalahAudioUrl(currentReciter);
    let basmalahSrc = basmalahUrl;
    let basmalahCached = false;

    if (typeof caches !== 'undefined') {
      try {
        const cache = await caches.open(AUDIO_CACHE_NAME);
        const cachedBas = await cache.match(basmalahUrl);
        if (mySeq !== audioPlaySeq || !audioPlaying) return;
        if (cachedBas) {
          basmalahCached = true;
          if (cachedBas.type !== 'opaque') {
            const blob = await cachedBas.blob();
            if (mySeq !== audioPlaySeq || !audioPlaying) return;
            revokeActiveAudioUrl();
            activeAudioObjectUrl = URL.createObjectURL(blob);
            basmalahSrc = activeAudioObjectUrl;
          }
        }
      } catch (_) {}
    }

    if (mySeq !== audioPlaySeq || !audioPlaying) return;

    const canPlayBasmalah = basmalahCached || (typeof navigator === 'undefined' || navigator.onLine !== false);
    if (canPlayBasmalah) {
      chapterAudioState = {
        surah: s,
        reciterId: currentReciter,
        audioUrl,
        timestamps: chapterMeta.timestamps,
        activeAyah: 1,
        activeIsBasmalah: true,
        playingBasmalahPreroll: true,
        preloadedNextSurah: 0
      };

      // Highlight written Basmalah header on Surah S's page (NEVER navigate to Page 1)
      highlightPlayingAyah(s, 1, true);
      syncAudioUI();
      syncMediaSession({ surah: s, ayah: 1, isBasmalah: true });
      requestQuranWakeLock();

      // Buffer Surah S's full MP3 in preloadAudio right now so Ayah 1 starts seamlessly after Basmalah
      preloadNextChapter(currentReciter, s);
      if (!basmalahCached) {
        prefetchReciterBasmalah(currentReciter);
      }

      if (basmalahSrc === basmalahUrl) {
        revokeActiveAudioUrl();
      }
      quranAudio.src = basmalahSrc;
      quranAudio.playbackRate = currentSpeed;

      try {
        await quranAudio.play();
        return;
      } catch (_) {
        // If Basmalah pre-roll cannot play, continue seamlessly into Ayah 1 of Surah S
        if (mySeq !== audioPlaySeq || !audioPlaying) return;
      }
    }
  }

  const startSec = openingPlan.surahStartSec;
  const initialResolved = resolveTimestampToAyah(chapterMeta.timestamps, startSec * 1000, s) || {
    surah: s,
    ayah: a,
    isBasmalah: false
  };

  chapterAudioState = {
    surah: s,
    reciterId: currentReciter,
    audioUrl,
    timestamps: chapterMeta.timestamps,
    activeAyah: initialResolved.ayah,
    activeIsBasmalah: Boolean(initialResolved.isBasmalah),
    playingBasmalahPreroll: false,
    preloadedNextSurah: 0
  };

  highlightPlayingAyah(initialResolved.surah, initialResolved.ayah, Boolean(initialResolved.isBasmalah));
  syncAudioUI();
  syncMediaSession(initialResolved);
  requestQuranWakeLock();

  if (srcToPlay === audioUrl) {
    revokeActiveAudioUrl();
  }

  const sameStream = (quranAudio.src === srcToPlay) && (quranAudio.readyState || 0) >= 1;
  if (!sameStream) {
    quranAudio.src = srcToPlay;
  }
  quranAudio.playbackRate = currentSpeed;
  _seekAudioToSeconds(startSec);

  try {
    await quranAudio.play();
    if (mySeq === audioPlaySeq && audioPlaying) {
      startChapterSyncLoop();
    }
  } catch (_) {
    if (mySeq === audioPlaySeq && audioPlaying) {
      retryOrFailActiveTrack(mySeq);
    }
  }
}

function _getActiveRecitationItem() {
  if (chapterAudioState.surah > 0) {
    return {
      surah: chapterAudioState.surah,
      ayah: chapterAudioState.activeAyah || 1,
      isBasmalah: Boolean(chapterAudioState.activeIsBasmalah)
    };
  }
  return null;
}

function syncAudioUI() {
  const labelEl  = document.getElementById('quranReciterLabel');
  const statusEl = document.getElementById('quranAudioStatus');
  const iconEl   = document.getElementById('quranPlayIcon');
  const info     = RECITERS[currentReciter] || RECITERS['Alafasy_128kbps'];
  const en       = _isEn();

  if (labelEl) labelEl.textContent = en ? info.en : info.ar;
  updateReciterSelectLabels();

  document.querySelectorAll('#quranSpeedGroup .quran-speed-btn').forEach(btn => {
    btn.classList.toggle('active', parseFloat(btn.dataset.speed) === currentSpeed);
  });

  if (iconEl) {
    if (typeof ttIcon === 'function') {
      iconEl.innerHTML = ttIcon(audioPlaying ? 'pause' : 'play', { size: 20 });
    } else {
      iconEl.innerHTML = audioPlaying
        ? '<rect x="6" y="5" width="4" height="14" rx="1.2"></rect><rect x="14" y="5" width="4" height="14" rx="1.2"></rect>'
        : '<path d="M8 5.14v13.72a1 1 0 0 0 1.53.85l10.86-6.86a1 1 0 0 0 0-1.7L9.53 4.29A1 1 0 0 0 8 5.14z"></path>';
    }
  }

  if (statusEl) {
    const cur = _getActiveRecitationItem();
    if (audioPlaying && cur) {
      if (cur.isBasmalah) {
        statusEl.textContent = en
          ? `Basmalah • Page ${currentPage}`
          : `البسملة • صفحة ${currentPage}`;
      } else {
        statusEl.textContent = en
          ? `Playing Ayah ${cur.ayah} • Page ${currentPage}`
          : `جاري تلاوة الآية ${cur.ayah} • صفحة ${currentPage}`;
      }
    } else {
      statusEl.textContent = en
        ? `Tap to play Page ${currentPage}`
        : `اضغط للاستماع لتلاوة صفحة ${currentPage}`;
    }
  }

  refreshOfflineAudioStatus();
}

function highlightPlayingAyah(surah, ayah, isBasmalah) {
  document.querySelectorAll('#mushafPage .ayah-span.playing, #mushafPage .basmalah.playing').forEach(el => el.classList.remove('playing'));
  if (!surah || !ayah) return;
  if (isBasmalah) {
    const basEl = document.querySelector(`#mushafPage .basmalah[data-surah="${surah}"]`);
    if (basEl) {
      basEl.classList.add('playing');
      return;
    }
  }
  const el = document.querySelector(`#mushafPage .ayah-span[data-surah="${surah}"][data-ayah="${ayah}"]`);
  if (el) el.classList.add('playing');
}

function initMediaSessionHandlers() {
  if (mediaSessionHandlersBound) return;
  if (typeof navigator === 'undefined' || !navigator.mediaSession || typeof navigator.mediaSession.setActionHandler !== 'function') {
    return;
  }
  mediaSessionHandlersBound = true;
  const bind = (action, fn) => {
    try { navigator.mediaSession.setActionHandler(action, fn); } catch (_) {}
  };
  bind('play', () => resumeOrStartQuranAudio());
  bind('pause', () => pauseQuranAudio());
  bind('stop', () => stopQuranAudio());
  bind('nexttrack', () => advanceToNextAudioTrack());
  bind('previoustrack', () => stepToPrevAudioTrack());
}

function syncMediaSession(item) {
  if (typeof navigator === 'undefined' || !navigator.mediaSession) return;
  initMediaSessionHandlers();
  try {
    navigator.mediaSession.playbackState = audioPlaying ? 'playing' : (audioPaused ? 'paused' : 'none');
    if (item && typeof MediaMetadata === 'function') {
      const info = RECITERS[currentReciter] || RECITERS['Alafasy_128kbps'];
      const en = _isEn();
      const qariName = en ? info.en : info.ar;
      const surahLabel = formatSurahDisplay(item.surah);
      const title = item.isBasmalah
        ? (en ? `Basmalah — ${surahLabel}` : `البسملة — ${surahLabel}`)
        : (en ? `${surahLabel} — Ayah ${item.ayah}` : `${surahLabel} — آية ${item.ayah}`);
      navigator.mediaSession.metadata = new MediaMetadata({
        title,
        artist: qariName,
        album: en ? 'Holy Quran — Tahfidh Tracker' : 'القرآن الكريم — متتبع التحفيظ',
        artwork: [
          { src: 'assets_icons/appicon-192.png', sizes: '192x192', type: 'image/png' }
        ]
      });
    }
  } catch (_) {}
}

function retryOrFailActiveTrack(seq) {
  if (!audioPlaying || seq !== audioPlaySeq) return;
  clearAudioTimers();
  const isOnline = typeof navigator === 'undefined' || navigator.onLine !== false;
  if (audioTrackRetryCount < 1 && isOnline && chapterAudioState.surah > 0) {
    audioTrackRetryCount++;
    audioRetryTimer = setTimeout(() => {
      audioRetryTimer = null;
      if (audioPlaying && seq === audioPlaySeq && chapterAudioState.surah > 0) {
        startChapterPlayback(chapterAudioState.surah, chapterAudioState.activeAyah || 1, { isRetry: true });
      }
    }, 350);
    return;
  }
  handleAudioPlaybackFailure();
}

function advanceToNextAudioTrack() {
  if (!quranData) return;
  if (!audioPlaying && !audioPaused) return;
  if (chapterAudioState.surah <= 0) return;

  audioPlaying = true;
  audioPaused = false;
  const s = chapterAudioState.surah;
  if (chapterAudioState.playingBasmalahPreroll) {
    chapterAudioState.playingBasmalahPreroll = false;
    startChapterPlayback(s, 1, { skipBasmalahPreroll: true });
    return;
  }
  const curAyah = chapterAudioState.activeAyah || 1;
  const maxAyah = getSurahAyahCount(s);
  if (curAyah < maxAyah && chapterAudioState.timestamps.length) {
    const nextAyah = curAyah + 1;
    const offsetSec = getChapterStartOffsetSec(chapterAudioState.timestamps, s, nextAyah);
    _seekAudioToSeconds(offsetSec);
    chapterAudioState.activeAyah = nextAyah;
    chapterAudioState.activeIsBasmalah = false;
    const targetPage = getPageForAyah(s, nextAyah);
    if (targetPage >= 1 && targetPage <= 604 && !isPageVisibleOnScreen(targetPage) && pagesByNumber && pagesByNumber.has(targetPage)) {
      renderPage(targetPage, targetPage > currentPage ? 'next' : 'prev');
    }
    highlightPlayingAyah(s, nextAyah, false);
    syncAudioUI();
    syncMediaSession({ surah: s, ayah: nextAyah, isBasmalah: false });
    quranAudio.play().catch(() => {});
    startChapterSyncLoop();
    return;
  }
  // End of Surah S -> seamlessly play Surah S+1 (wrapping 114 -> 1)
  startChapterPlayback(getNextChapterNumber(s), 1);
}

function stepToPrevAudioTrack() {
  if (!quranData) return;
  if (!audioPlaying && !audioPaused) return;
  if (chapterAudioState.surah <= 0) return;

  audioPlaying = true;
  audioPaused = false;
  const s = chapterAudioState.surah;
  if (chapterAudioState.playingBasmalahPreroll) {
    chapterAudioState.playingBasmalahPreroll = false;
    const prevSurah = getPrevChapterNumber(s);
    startChapterPlayback(prevSurah, getSurahAyahCount(prevSurah) || 1);
    return;
  }
  const curAyah = chapterAudioState.activeAyah || 1;
  if (curAyah > 1 && chapterAudioState.timestamps.length) {
    const prevAyah = curAyah - 1;
    const offsetSec = getChapterStartOffsetSec(chapterAudioState.timestamps, s, prevAyah);
    _seekAudioToSeconds(offsetSec);
    chapterAudioState.activeAyah = prevAyah;
    chapterAudioState.activeIsBasmalah = false;
    const targetPage = getPageForAyah(s, prevAyah);
    if (targetPage >= 1 && targetPage <= 604 && !isPageVisibleOnScreen(targetPage) && pagesByNumber && pagesByNumber.has(targetPage)) {
      renderPage(targetPage, targetPage > currentPage ? 'next' : 'prev');
    }
    highlightPlayingAyah(s, prevAyah, false);
    syncAudioUI();
    syncMediaSession({ surah: s, ayah: prevAyah, isBasmalah: false });
    quranAudio.play().catch(() => {});
    startChapterSyncLoop();
    return;
  }
  const prevSurah = getPrevChapterNumber(s);
  startChapterPlayback(prevSurah, getSurahAyahCount(prevSurah) || 1);
}

function pauseQuranAudio() {
  clearAudioTimers();
  stopChapterSyncLoop();
  audioPlaySeq++;
  audioPlaying = false;
  audioPaused = true;
  quranAudio.pause();
  syncAudioUI();
  syncMediaSession(_getActiveRecitationItem());
  if (!isQuranWakeLockEnabled()) {
    releaseQuranWakeLock();
  }
}

function resumeOrStartQuranAudio() {
  if (!quranData) return;
  if (audioPlaying) return;
  const activeItem = _getActiveRecitationItem();
  if (audioPaused && activeItem && quranAudio.src) {
    audioPaused = false;
    audioPlaying = true;
    syncAudioUI();
    syncMediaSession(activeItem);
    requestQuranWakeLock();
    const mySeq = audioPlaySeq;
    quranAudio.play().then(() => {
      if (audioPlaying && !chapterAudioState.playingBasmalahPreroll) {
        startChapterSyncLoop();
      }
    }).catch(() => {
      if (audioPlaying && mySeq === audioPlaySeq && chapterAudioState.surah > 0) {
        startChapterPlayback(chapterAudioState.surah, chapterAudioState.activeAyah || 1, { isRetry: true });
      }
    });
    return;
  }

  // Start cleanly from the first Ayah on the active Mushaf page using continuous full-Surah streaming
  const pageVerses = (pagesByNumber && pagesByNumber.get(currentPage)) || (quranData && quranData[currentPage]) || [];
  if (!pageVerses.length) return;
  const firstSurah = Number(pageVerses[0][FIELDS.surahField]);
  const firstAyah  = Number(pageVerses[0][FIELDS.ayahField]);
  startChapterPlayback(firstSurah, firstAyah);
}

function toggleQuranAudio() {
  if (!quranData) return;
  if (audioPlaying) {
    pauseQuranAudio();
    return;
  }
  resumeOrStartQuranAudio();
}

function playFromAyah(surah, ayah) {
  if (!quranData) return;
  const targetSurah = Number(surah);
  const targetAyah  = Number(ayah);
  if (!targetSurah || !targetAyah) return;

  closeAyahPopover();
  setQuranOverlays(true);
  startChapterPlayback(targetSurah, targetAyah);
}

function stopQuranAudio() {
  clearAudioTimers();
  stopChapterSyncLoop();
  audioPlaySeq++;
  audioPlaying = false;
  audioPaused = false;
  audioTrackRetryCount = 0;
  chapterAudioState = {
    surah: 0,
    reciterId: '',
    audioUrl: '',
    timestamps: [],
    activeAyah: 0,
    activeIsBasmalah: false,
    playingBasmalahPreroll: false,
    preloadedNextSurah: 0
  };
  quranAudio.pause();
  quranAudio.removeAttribute('src');
  revokeActiveAudioUrl();
  revokePreloadedAudioUrl();
  highlightPlayingAyah(null, null, false);
  syncAudioUI();
  syncMediaSession(null);
  if (!isQuranWakeLockEnabled()) {
    releaseQuranWakeLock();
  }
}

function setQuranReciter(reciterId) {
  if (!RECITERS[reciterId]) return;
  currentReciter = reciterId;
  localStorage.setItem(RECITER_KEY, reciterId);
  revokePreloadedAudioUrl();
  prefetchReciterBasmalah(reciterId);
  syncAudioUI();
  if (audioPlaying) {
    const cur = _getActiveRecitationItem();
    if (cur && cur.surah) {
      startChapterPlayback(cur.surah, cur.ayah || 1);
    }
  }
}

function setQuranSpeed(speed) {
  currentSpeed = Number(speed) || 1;
  localStorage.setItem(SPEED_KEY, String(currentSpeed));
  quranAudio.playbackRate = currentSpeed;
  syncAudioUI();
}

// ── Offline Full-Surah Recitations Download Manager (114 Surahs + Per-Qari Cache) ──
function openQuranOfflineControls() {
  if (!audioDrawerOpen) {
    setQuranAudioDrawer(true);
  }
  refreshOfflineAudioStatus();
}

async function getReciterOfflineSummary(reciterId) {
  const rId = reciterId || currentReciter;
  const quranComId = getQuranComReciterId(rId);
  const cachedSurahs = new Set();
  const cachedUrls = new Set();
  if (!quranComId || typeof caches === 'undefined') {
    return {
      reciterId: rId,
      quranComId,
      cachedSurahs,
      cachedUrls,
      cachedCount: 0,
      totalSurahs: 114,
      isFullReady: false,
      basmalahCached: false
    };
  }

  const cache = await caches.open(AUDIO_CACHE_NAME);
  const keys = await cache.keys();
  const allCachedUrlSet = new Set(keys.map(req => req.url));
  const manifest = _readReciterManifest(quranComId);
  const apiPrefix = `${QURAN_COM_API_BASE}/${quranComId}/`;

  // Inspect manifest entries first
  for (let s = 1; s <= 114; s++) {
    const sKey = String(s);
    const mp3Url = manifest.surahs[sKey];
    if (mp3Url && allCachedUrlSet.has(mp3Url)) {
      cachedSurahs.add(s);
      cachedUrls.add(mp3Url);
    }
    const apiUrl = getChapterRecitationApiUrl(quranComId, s);
    if (allCachedUrlSet.has(apiUrl)) {
      cachedUrls.add(apiUrl);
    }
  }

  // Also check any cached API JSON entries not yet recorded in the manifest
  for (let i = 0; i < keys.length; i++) {
    const u = keys[i].url;
    if (!u.startsWith(apiPrefix)) continue;
    cachedUrls.add(u);
    const m = u.slice(apiPrefix.length).match(/^(\d+)/);
    const s = m ? Number(m[1]) : 0;
    if (!s || s < 1 || s > 114 || cachedSurahs.has(s)) continue;
    try {
      const cachedRes = await cache.match(u);
      if (!cachedRes) continue;
      const json = await cachedRes.json();
      const af = json && (json.audio_file || json);
      if (af && af.audio_url && allCachedUrlSet.has(String(af.audio_url))) {
        cachedSurahs.add(s);
        cachedUrls.add(String(af.audio_url));
        manifest.surahs[String(s)] = String(af.audio_url);
      }
    } catch (_) {}
  }

  const basmalahUrl = getBasmalahAudioUrl(rId);
  const basmalahCached = allCachedUrlSet.has(basmalahUrl);
  if (basmalahCached) cachedUrls.add(basmalahUrl);

  return {
    reciterId: rId,
    quranComId,
    cachedSurahs,
    cachedUrls,
    cachedCount: cachedSurahs.size,
    totalSurahs: 114,
    isFullReady: cachedSurahs.size >= 114,
    basmalahCached
  };
}

function syncDownloadProgressUI() {
  const row = document.getElementById('quranDlProgressRow');
  const label = document.getElementById('quranDlProgressLabel');
  const fill = document.getElementById('quranDlProgressFill');
  const allBtn = document.getElementById('quranDlAllBtn');
  const inlineBtn = document.getElementById('quranDlAllInlineBtn');
  const surahBtn = document.getElementById('quranDlSurahBtn');
  const delBtn = document.getElementById('quranDeleteAudioBtn');
  const reciterSel = document.getElementById('quranReciterSelect');

  if (row) row.style.display = audioDownloadCtrl.active ? 'flex' : 'none';
  if (label && audioDownloadCtrl.active) {
    const en = _isEn();
    const prefix = audioDownloadCtrl.mode === 'full'
      ? (en ? 'Downloading Quran' : 'جاري تحميل المصحف')
      : (en ? 'Downloading Surah' : 'جاري تحميل السورة');
    label.textContent = `${prefix}: ${audioDownloadCtrl.done} / ${audioDownloadCtrl.total}`;
  }
  if (fill) {
    const pct = audioDownloadCtrl.total > 0
      ? Math.min(100, Math.round((audioDownloadCtrl.done / audioDownloadCtrl.total) * 100))
      : 0;
    fill.style.width = `${pct}%`;
  }
  if (allBtn) allBtn.disabled = audioDownloadCtrl.active;
  if (inlineBtn) inlineBtn.disabled = audioDownloadCtrl.active;
  if (surahBtn) surahBtn.disabled = audioDownloadCtrl.active;
  if (reciterSel) reciterSel.disabled = audioDownloadCtrl.active;
  if (delBtn && audioDownloadCtrl.active) delBtn.disabled = true;
}

async function refreshOfflineAudioStatus() {
  const barBtn = document.getElementById('quranOfflineBarBtn');
  const barIcon = document.getElementById('quranOfflineBarIcon');
  const badge = document.getElementById('quranOfflineBadge');
  const badgeTxt = document.getElementById('quranOfflineBadgeText');
  const sizeEl = document.getElementById('quranOfflineSizeText');
  const delBtn = document.getElementById('quranDeleteAudioBtn');
  const allBtn = document.getElementById('quranDlAllBtn');
  const allIcon = document.getElementById('quranDlAllIcon');
  const allText = document.getElementById('quranDlAllText');
  const inlineBtn = document.getElementById('quranDlAllInlineBtn');
  const inlineIcon = document.getElementById('quranDlAllInlineIcon');
  const inlineText = document.getElementById('quranDlAllInlineText');

  if (typeof caches === 'undefined') return;
  try {
    const summary = await getReciterOfflineSummary(currentReciter);
    const pageVerses = (pagesByNumber && pagesByNumber.get(currentPage)) || (quranData && quranData[currentPage]) || [];
    const activeSurahNo = pageVerses.length ? Number(pageVerses[0][FIELDS.surahField]) : 1;
    const surahReady = summary.cachedSurahs.has(activeSurahNo);
    const fullReady = summary.isFullReady;
    const en = _isEn();

    if (barBtn) {
      barBtn.classList.toggle('is-offline-ready', fullReady || surahReady);
    }
    if (barIcon && typeof ttIcon === 'function') {
      barIcon.innerHTML = ttIcon((fullReady || surahReady) ? 'check-circle' : 'download', { size: 18 });
    }
    if (badge) {
      badge.style.display = (fullReady || surahReady) ? 'inline-flex' : 'none';
      if (badgeTxt) {
        badgeTxt.textContent = fullReady
          ? (en ? 'Downloaded (114/114)' : 'محمّل بالكامل (114/114)')
          : (en ? 'Surah offline-ready' : 'السورة جاهزة بدون نت');
      }
    }

    if (allBtn) {
      allBtn.classList.toggle('is-downloaded', fullReady);
    }
    if (allIcon && typeof ttIcon === 'function') {
      allIcon.innerHTML = ttIcon(fullReady ? 'check-circle' : 'download', { size: 14 });
    }
    if (allText) {
      allText.textContent = fullReady
        ? (en ? 'Downloaded (114/114)' : 'محمّل بالكامل (114/114)')
        : (summary.cachedCount > 0
            ? (en ? `Resume All (${summary.cachedCount}/114)` : `استكمال الكل (${summary.cachedCount}/114)`)
            : (en ? 'Download Full Quran (114)' : 'تحميل المصحف كاملاً (114)'));
    }

    if (inlineBtn) {
      inlineBtn.classList.toggle('is-downloaded', fullReady);
    }
    if (inlineIcon && typeof ttIcon === 'function') {
      inlineIcon.innerHTML = ttIcon(fullReady ? 'check-circle' : 'download', { size: 14 });
    }
    if (inlineText) {
      inlineText.textContent = fullReady
        ? (en ? 'Downloaded' : 'محمّل')
        : (summary.cachedCount > 0
            ? `${summary.cachedCount}/114`
            : (en ? 'Download All' : 'تحميل الكل'));
    }

    if (sizeEl) {
      sizeEl.textContent = en
        ? `Offline: ${summary.cachedCount} / 114 Surahs`
        : `المحمّل لهذا القارئ: ${summary.cachedCount} / 114 سورة`;
    }
    if (delBtn) {
      delBtn.style.display = (summary.cachedCount > 0 || summary.cachedUrls.size > 0) ? 'inline-flex' : 'none';
      delBtn.disabled = audioDownloadCtrl.active;
    }
  } catch (_) {}
}

async function _downloadSingleChapterToCache(reciterId, surahNo, cache, signal) {
  const quranComId = getQuranComReciterId(reciterId);
  if (!quranComId) return { ok: false, skipped: false };

  const meta = await fetchChapterRecitation(reciterId, surahNo, { signal });
  if (signal && signal.aborted) return { ok: false, aborted: true };
  if (!meta || !meta.audio_url) return { ok: false, skipped: false };

  const existing = await cache.match(meta.audio_url);
  if (existing) {
    _recordSurahInManifest(quranComId, surahNo, meta.audio_url);
    return { ok: true, skipped: true };
  }

  let res = null;
  try {
    res = await fetch(meta.audio_url, { mode: 'cors', signal });
  } catch (_) {
    if (signal && signal.aborted) return { ok: false, aborted: true };
    res = await fetch(meta.audio_url, { mode: 'no-cors', signal });
  }
  if (!res || (!res.ok && res.type !== 'opaque')) {
    return { ok: false, skipped: false };
  }
  await cache.put(meta.audio_url, res.clone());
  _recordSurahInManifest(quranComId, surahNo, meta.audio_url);
  return { ok: true, skipped: false };
}

async function downloadFullRecitationAudio(reciterIdOverride) {
  const en = _isEn();
  if (audioDownloadCtrl.active) return { started: false };
  const targetReciter = (reciterIdOverride && RECITERS[reciterIdOverride]) ? reciterIdOverride : currentReciter;
  if (!RECITERS[targetReciter]) return { started: false };

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    _showAudioToast(
      en ? 'An internet connection is required to download recitations' : 'يتطلب تحميل التلاوات اتصالاً بالإنترنت',
      'warn'
    );
    return { started: false, offline: true };
  }
  if (typeof caches === 'undefined') {
    _showAudioToast(en ? 'Offline storage is unavailable in this browser' : 'التخزين بدون إنترنت غير مدعوم في هذا المتصفح', 'error');
    return { started: false };
  }

  // Request persistent storage so mobile OS does not evict full-Quran offline audio
  try {
    if (navigator.storage && typeof navigator.storage.persist === 'function') {
      await navigator.storage.persist();
    }
  } catch (_) {}

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const signal = controller ? controller.signal : undefined;
  audioDownloadCtrl = {
    active: true,
    cancelled: false,
    abortController: controller,
    reciterId: targetReciter,
    mode: 'full',
    done: 0,
    total: 114
  };
  syncDownloadProgressUI();

  let failed = 0;
  let skipped = 0;
  let downloaded = 0;

  try {
    const cache = await caches.open(AUDIO_CACHE_NAME);
    // Ensure Qari's voice-matched Basmalah is cached first
    await prefetchReciterBasmalah(targetReciter, signal);

    let nextSurah = 1;
    const workerCount = Math.max(1, Math.min(FULL_DOWNLOAD_CONCURRENCY, 114));
    const runWorker = async () => {
      while (!audioDownloadCtrl.cancelled) {
        const s = nextSurah++;
        if (s > 114) break;
        try {
          const result = await _downloadSingleChapterToCache(targetReciter, s, cache, signal);
          if (audioDownloadCtrl.cancelled || result.aborted) break;
          if (result.ok) {
            if (result.skipped) skipped++;
            else downloaded++;
          } else {
            failed++;
          }
        } catch (_) {
          if (audioDownloadCtrl.cancelled) break;
          failed++;
        }
        audioDownloadCtrl.done++;
        syncDownloadProgressUI();
      }
    };

    const workers = [];
    for (let w = 0; w < workerCount; w++) {
      workers.push(runWorker());
    }
    await Promise.all(workers);
  } finally {
    const wasCancelled = audioDownloadCtrl.cancelled;
    const completedCount = audioDownloadCtrl.done;
    audioDownloadCtrl.active = false;
    audioDownloadCtrl.abortController = null;
    syncDownloadProgressUI();
    await refreshOfflineAudioStatus();

    const qariName = en ? RECITERS[targetReciter].en : RECITERS[targetReciter].ar;
    if (wasCancelled) {
      _showAudioToast(
        en ? `Download paused (${completedCount}/114 saved — tap again to resume)` : `تم إيقاف التحميل مؤقتاً (حُفظ ${completedCount}/114 — اضغط للاستكمال)`,
        'info'
      );
    } else if (failed === 0) {
      _showAudioToast(
        en ? `Full Quran downloaded for ${qariName}` : `تم تحميل المصحف كاملاً بصوت ${qariName}`,
        'ok'
      );
    } else {
      _showAudioToast(
        en ? `${114 - failed}/114 Surahs downloaded — tap Download All to resume remaining` : `تم تحميل ${114 - failed}/114 سورة — اضغط لاستكمال الباقي`,
        'warn'
      );
    }
  }

  return { started: true, downloaded, skipped, failed };
}

async function downloadChapterSurahAudio(surahNo, scopeName) {
  const en = _isEn();
  if (audioDownloadCtrl.active) return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    _showAudioToast(
      en ? 'An internet connection is required to download recitations' : 'يتطلب تحميل التلاوات اتصالاً بالإنترنت',
      'warn'
    );
    return;
  }
  if (typeof caches === 'undefined') {
    _showAudioToast(en ? 'Offline storage is unavailable in this browser' : 'التخزين بدون إنترنت غير مدعوم في هذا المتصفح', 'error');
    return;
  }

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const signal = controller ? controller.signal : undefined;
  audioDownloadCtrl = {
    active: true,
    cancelled: false,
    abortController: controller,
    reciterId: currentReciter,
    mode: 'surah',
    done: 0,
    total: 1
  };
  syncDownloadProgressUI();

  let ok = false;
  try {
    const cache = await caches.open(AUDIO_CACHE_NAME);
    const result = await _downloadSingleChapterToCache(currentReciter, surahNo, cache, signal);
    if (audioDownloadCtrl.cancelled || result.aborted) return;
    if (Number(surahNo) >= 2 && Number(surahNo) !== 9) {
      await prefetchReciterBasmalah(currentReciter, signal);
    }
    if (result.ok) {
      audioDownloadCtrl.done = 1;
      syncDownloadProgressUI();
      ok = true;
    }
  } catch (_) {
    ok = false;
  } finally {
    const wasCancelled = audioDownloadCtrl.cancelled;
    audioDownloadCtrl.active = false;
    audioDownloadCtrl.abortController = null;
    syncDownloadProgressUI();
    await refreshOfflineAudioStatus();

    if (wasCancelled) {
      _showAudioToast(en ? 'Download cancelled' : 'تم إلغاء التحميل', 'info');
    } else if (ok) {
      _showAudioToast(
        en ? `${scopeName} downloaded for offline playback` : `تم تحميل ${scopeName} للتشغيل بدون إنترنت`,
        'ok'
      );
    } else {
      _showAudioToast(
        en ? 'Could not download Surah audio. Check your connection and retry.' : 'تعذّر تحميل تلاوة السورة. تحقق من الاتصال وحاول مجدداً.',
        'warn'
      );
    }
  }
}

function downloadCurrentSurahAudio() {
  const pageVerses = (pagesByNumber && pagesByNumber.get(currentPage)) || (quranData && quranData[currentPage]) || [];
  const surahNo = pageVerses.length ? Number(pageVerses[0][FIELDS.surahField]) : 1;
  const meta = SURAH_META.find(m => m[0] === surahNo);
  const label = _isEn() ? (meta ? meta[5] : 'Surah') : (meta ? ('سورة ' + meta[1]) : 'السورة');
  downloadChapterSurahAudio(surahNo, label);
}

function cancelAudioDownload() {
  if (!audioDownloadCtrl.active) return;
  audioDownloadCtrl.cancelled = true;
  if (audioDownloadCtrl.abortController) {
    try { audioDownloadCtrl.abortController.abort(); } catch (_) {}
  }
}

async function deleteReciterOfflineAudio(reciterIdOverride, opts) {
  if (audioDownloadCtrl.active || typeof caches === 'undefined') return false;
  const targetReciter = (reciterIdOverride && RECITERS[reciterIdOverride]) ? reciterIdOverride : currentReciter;
  const info = RECITERS[targetReciter];
  if (!info) return false;
  const en = _isEn();
  const qariName = en ? info.en : info.ar;
  const skipConfirm = Boolean(opts && opts.skipConfirm);

  const ok = skipConfirm
    ? true
    : (typeof showConfirm === 'function'
      ? await showConfirm(
          en ? `Delete downloaded offline audio for ${qariName} from this device?` : `هل تريد حذف التلاوة المحمّلة بدون إنترنت للقارئ ${qariName} من هذا الجهاز؟`,
          {
            title: en ? 'Delete Offline Audio' : 'حذف تلاوة القارئ',
            confirmText: en ? 'Delete' : 'حذف',
            cancelText: en ? 'Cancel' : 'إلغاء',
            danger: true
          }
        )
      : true);
  if (!ok) return false;

  try {
    const summary = await getReciterOfflineSummary(targetReciter);
    const cache = await caches.open(AUDIO_CACHE_NAME);
    const urlsToDelete = Array.from(summary.cachedUrls);
    for (let i = 0; i < urlsToDelete.length; i++) {
      try { await cache.delete(urlsToDelete[i]); } catch (_) {}
    }

    const quranComId = info.quranComId;
    for (let s = 1; s <= 114; s++) {
      chapterMetaCache.delete(`${quranComId}:${s}`);
      try { localStorage.removeItem(`${CHAPTER_TS_LS_PREFIX}${quranComId}_${s}`); } catch (_) {}
    }
    try { localStorage.removeItem(`${RECITER_MANIFEST_LS_PREFIX}${quranComId}`); } catch (_) {}

    await refreshOfflineAudioStatus();
    if (!skipConfirm) {
      _showAudioToast(
        en ? `Offline audio deleted for ${qariName}` : `تم حذف التلاوة المحمّلة للقارئ ${qariName}`,
        'ok'
      );
    }
    return true;
  } catch (_) {
    if (!skipConfirm) {
      _showAudioToast(en ? 'Could not delete audio cache' : 'تعذّر حذف التلاوات المحمّلة', 'error');
    }
    return false;
  }
}

quranAudio.addEventListener('ended', function() {
  if (!audioPlaying || chapterAudioState.surah <= 0) return;
  if (chapterAudioState.playingBasmalahPreroll) {
    const targetSurah = chapterAudioState.surah;
    chapterAudioState.playingBasmalahPreroll = false;
    startChapterPlayback(targetSurah, 1, { skipBasmalahPreroll: true });
    return;
  }
  startChapterPlayback(getNextChapterNumber(chapterAudioState.surah), 1);
});

quranAudio.addEventListener('timeupdate', function() {
  if (audioPlaying && !chapterAudioState.playingBasmalahPreroll) {
    syncChapterTimestampTick();
  }
});

quranAudio.addEventListener('error', function() {
  if (audioPlaying) {
    retryOrFailActiveTrack(audioPlaySeq);
  }
});

quranAudio.addEventListener('stalled', function() {
  if (!audioPlaying) return;
  const seq = audioPlaySeq;
  if (audioStallTimer !== null) clearTimeout(audioStallTimer);
  audioStallTimer = setTimeout(() => {
    audioStallTimer = null;
    if (audioPlaying && seq === audioPlaySeq && (quranAudio.readyState || 0) < 3) {
      retryOrFailActiveTrack(seq);
    }
  }, 4500);
});

quranAudio.addEventListener('playing', function() {
  if (audioStallTimer !== null) {
    clearTimeout(audioStallTimer);
    audioStallTimer = null;
  }
});

// ── True Tap Detection + Axis-Locked Swipe & Scroll Handling ──────────────
function _isQuranTabActive() {
  return !document.body.dataset.activeTab || document.body.dataset.activeTab === 'quran';
}

function _isOverlayOrInputActive(target) {
  if (!_isQuranTabActive()) return true;
  if (document.getElementById('surahModal')?.classList.contains('show')) return true;
  if (document.getElementById('bkModal')?.classList.contains('show')) return true;
  const active = target || document.activeElement;
  if (active && /^(INPUT|TEXTAREA|SELECT)$/i.test(active.tagName)) return true;
  return false;
}

function _isInsideQuranControls(el) {
  return Boolean(
    el && el.closest && el.closest('.quran-top-overlay, .quran-bottom-overlay, .quran-more-menu, .surah-modal, .bk-modal, .ayah-action-popover')
  );
}

// ── Floating 2-Action Ayah Popover (Bookmark Toggle + Recite From Ayah) ──
let activePopoverAyah = null;

function isAyahBookmarked(surah, ayah) {
  const s = Number(surah);
  const a = Number(ayah);
  if (!s || !a) return false;
  return loadBookmarks().some(b => Number(b.surah) === s && Number(b.ayah) === a);
}

function syncAyahPopoverBookmarkIcon() {
  const btn  = document.getElementById('ayahPopBookmarkBtn');
  const icon = document.getElementById('ayahPopBookmarkIcon');
  if (!btn || !icon || !activePopoverAyah) return;
  const bookmarked = isAyahBookmarked(activePopoverAyah.surah, activePopoverAyah.ayah);
  btn.classList.toggle('is-bookmarked', bookmarked);
  btn.setAttribute('aria-pressed', bookmarked ? 'true' : 'false');
  const svgName = bookmarked ? 'bookmark-filled' : 'bookmark';
  if (typeof ttIcon === 'function') {
    icon.innerHTML = ttIcon(svgName, { size: 20 });
  }
}

function closeAyahPopover() {
  const pop = document.getElementById('ayahActionPopover');
  if (pop) {
    pop.classList.remove('show', 'below');
    pop.setAttribute('aria-hidden', 'true');
  }
  document.querySelectorAll('#mushafPage .ayah-unit.is-selected').forEach(el => {
    el.classList.remove('is-selected');
  });
  activePopoverAyah = null;
}

function openAyahPopover(ayahEl) {
  if (!ayahEl) return;
  const pop = document.getElementById('ayahActionPopover');
  if (!pop) return;

  const surah = parseInt(ayahEl.dataset.surah, 10);
  const ayah  = parseInt(ayahEl.dataset.ayah, 10);
  const page  = parseInt(ayahEl.dataset.page || currentPage, 10) || currentPage;
  if (!surah || !ayah) return;

  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try { navigator.vibrate(25); } catch (_) {}
  }

  document.querySelectorAll('#mushafPage .ayah-unit.is-selected').forEach(el => {
    el.classList.remove('is-selected');
  });
  ayahEl.classList.add('is-selected');

  activePopoverAyah = { surah, ayah, page, el: ayahEl };
  syncAyahPopoverBookmarkIcon();

  // Measure target anchor rect (first line of Ayah for clean above-Ayah centering)
  const rects = Array.from(ayahEl.getClientRects()).filter(r => r.width > 1 && r.height > 4);
  const firstRect = rects.length ? rects[0] : ayahEl.getBoundingClientRect();
  const lastRect  = rects.length ? rects[rects.length - 1] : firstRect;

  const popW = pop.offsetWidth || 104;
  const popH = pop.offsetHeight || 48;
  const vw   = window.innerWidth || 360;
  const topBar = document.getElementById('quranTopOverlay');
  const minTop = (topBar ? topBar.getBoundingClientRect().bottom : 54) + 8;

  const anchorCenterX = firstRect.left + firstRect.width / 2;
  const clampedLeft   = Math.max(popW / 2 + 12, Math.min(vw - popW / 2 - 12, anchorCenterX));
  const arrowOffsetPx = Math.max(18, Math.min(popW - 18, anchorCenterX - (clampedLeft - popW / 2)));

  let top = firstRect.top - popH - 12;
  let placeBelow = false;
  if (top < minTop) {
    top = Math.min((window.innerHeight || 740) - popH - 16, lastRect.bottom + 12);
    placeBelow = true;
  }

  pop.style.left = `${Math.round(clampedLeft)}px`;
  pop.style.top  = `${Math.round(top)}px`;
  pop.style.setProperty('--arrow-x', `${Math.round(arrowOffsetPx)}px`);
  pop.classList.toggle('below', placeBelow);
  pop.classList.add('show');
  pop.setAttribute('aria-hidden', 'false');
}

function togglePopoverAyahBookmark() {
  if (!activePopoverAyah) return;
  const { surah, ayah, page, el } = activePopoverAyah;
  const alreadySaved = isAyahBookmarked(surah, ayah);

  if (alreadySaved) {
    if (typeof deleteQuranBookmark === 'function') {
      deleteQuranBookmark(surah, ayah, page);
    } else {
      const next = loadBookmarks().filter(b => !(Number(b.surah) === surah && Number(b.ayah) === ayah));
      saveBookmarks(next);
    }
    if (el) el.classList.remove('is-bookmarked');
  } else {
    const meta = getSurahMeta(surah);
    const pageVerses = (pagesByNumber && pagesByNumber.get(page)) || (quranData && quranData[page]) || [];
    const verseObj = pageVerses.find(v => Number(v[FIELDS.surahField]) === surah && Number(v[FIELDS.ayahField]) === ayah);
    const surahNameAr = (verseObj && verseObj[FIELDS.surahArField]) || (meta ? meta[1] : '');
    const surahNameEn = (verseObj && verseObj[FIELDS.surahEnField]) || (meta ? meta[5] : '');
    const previewText = _cleanAyahPreviewText(verseObj ? verseObj[FIELDS.textField] : (el ? el.textContent : ''));

    const entry = {
      surah,
      ayah,
      page,
      surahNameAr,
      surahNameEn,
      previewText,
      createdAt: new Date().toISOString()
    };

    if (typeof upsertQuranBookmark === 'function') {
      upsertQuranBookmark(entry);
    } else {
      const bks = loadBookmarks().filter(b => !(Number(b.surah) === surah && Number(b.ayah) === ayah));
      bks.unshift(entry);
      saveBookmarks(bks);
    }
    if (el) el.classList.add('is-bookmarked');
  }

  // Silent visual state update — switch icon to filled Gold (#D4AF4A) or white outline with ZERO toast
  _invalidatePageBookmarkCache(page);
  syncAyahPopoverBookmarkIcon();
  updateBookmarkBtn();
  renderBkList();
}

(function bindQuranGestures() {
  const scrollArea = document.getElementById('mushafScroll');
  if (!scrollArea || scrollArea._gesturesBound) return;
  scrollArea._gesturesBound = true;

  // Bind the 2 floating Ayah popover action buttons
  const popEl   = document.getElementById('ayahActionPopover');
  const popBk   = document.getElementById('ayahPopBookmarkBtn');
  const popPlay = document.getElementById('ayahPopPlayBtn');
  if (popEl) {
    ['click', 'mousedown', 'touchstart', 'touchend'].forEach(evt => {
      popEl.addEventListener(evt, e => e.stopPropagation(), evt.startsWith('touch') ? { passive: true } : false);
    });
  }
  if (popBk) {
    popBk.addEventListener('click', e => {
      e.stopPropagation();
      togglePopoverAyahBookmark();
    });
  }
  if (popPlay) {
    popPlay.addEventListener('click', e => {
      e.stopPropagation();
      if (activePopoverAyah) {
        playFromAyah(activePopoverAyah.surah, activePopoverAyah.ayah);
      }
    });
  }

  // Close floating Ayah popover when tapping controls outside the reading surface
  document.addEventListener('pointerdown', e => {
    if (!activePopoverAyah) return;
    if (e.target && e.target.closest && e.target.closest('#ayahActionPopover, #mushafScroll')) return;
    closeAyahPopover();
  }, { passive: true });

  // Prevent taps inside floating controls from bubbling to document/mushaf tap handlers
  ['quranTopOverlay', 'quranBottomOverlay', 'quranMoreMenu'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('click', e => e.stopPropagation());
    el.addEventListener('touchstart', e => e.stopPropagation(), { passive: true });
    el.addEventListener('touchend', e => e.stopPropagation(), { passive: true });
  });

  const TAP_SLOP      = 10;  // px — max movement for a deliberate tap
  const LONG_TAP_SLOP = 8;   // px — cancel Ayah long-tap if finger moves more than 8px
  const LONG_TAP_MS   = 450; // ms — stationary hold duration to bookmark Ayah
  const SWIPE_MIN_X   = 56;  // px — horizontal threshold to turn page

  let startX = 0;
  let startY = 0;
  let startTime = 0;
  let startScrollY = 0;
  let viewportW = window.innerWidth || 360;
  let gestureLock = null; // 'h' | 'v' | null
  let movedOverTap = false;
  let trackingTouch = false;
  let lastTouchEndAt = 0;
  let dragRafId = null;
  let pendingDragX = 0;

  let longTapTimer = null;
  let longTapTarget = null;
  let longTapTriggered = false;

  function cancelAyahLongTap() {
    if (longTapTimer !== null) {
      clearTimeout(longTapTimer);
      longTapTimer = null;
    }
    longTapTarget = null;
  }

  function armAyahLongTap(targetEl) {
    cancelAyahLongTap();
    longTapTriggered = false;
    const ayahEl = targetEl && targetEl.closest ? targetEl.closest('#mushafPage .ayah-unit[data-ayah]') : null;
    if (!ayahEl) return;
    longTapTarget = ayahEl;
    longTapTimer = setTimeout(() => {
      longTapTimer = null;
      const el = longTapTarget;
      longTapTarget = null;
      if (!el) return;
      longTapTriggered = true;
      trackingTouch = false;
      gestureLock = null;
      lastTouchEndAt = Date.now();
      openAyahPopover(el);
    }, LONG_TAP_MS);
  }

  // Suppress native browser long-press context menu on Ayah elements
  scrollArea.addEventListener('contextmenu', e => {
    if (e.target && e.target.closest && e.target.closest('.ayah-unit')) {
      e.preventDefault();
    }
  });

  function applyDragFrame() {
    dragRafId = null;
    if (!trackingTouch || gestureLock !== 'h') return;
    const track = document.getElementById('mushafTrack');
    if (!track) return;
    let dx = pendingDragX;
    // Soft rubber-band resistance at first and last page/spread boundaries
    const spreadMode = isMushafSpreadMode();
    const atEnd   = spreadMode ? getSpreadPages(currentPage).rightPage >= 603 : currentPage >= 604;
    const atStart = spreadMode ? getSpreadPages(currentPage).rightPage <= 1   : currentPage <= 1;
    if ((dx > 0 && atEnd) || (dx < 0 && atStart)) {
      dx = dx * 0.22;
    } else {
      dx = Math.max(-viewportW, Math.min(viewportW, dx));
    }
    track.classList.add('is-moving');
    track.classList.remove('snapping');
    track.style.transition = 'none';
    track.style.transform  = `translate3d(calc(-100% + ${Math.round(dx)}px), 0, 0)`;
  }

  scrollArea.addEventListener('touchstart', e => {
    if (_trackAnimating || _isOverlayOrInputActive(e.target) || _isInsideQuranControls(e.target) || e.touches.length !== 1) {
      trackingTouch = false;
      cancelAyahLongTap();
      return;
    }
    const vp = document.getElementById('mushafViewport');
    viewportW     = (vp && vp.clientWidth) ? vp.clientWidth : (window.innerWidth || 360);
    trackingTouch = true;
    movedOverTap  = false;
    gestureLock   = null;
    pendingDragX  = 0;
    startX        = e.touches[0].clientX;
    startY        = e.touches[0].clientY;
    startTime     = performance.now();
    const activeLines = document.querySelector('#mushafPage .mushaf-lines');
    startScrollY  = (activeLines ? activeLines.scrollTop : 0) + (window.pageYOffset || document.documentElement.scrollTop || 0);
    armAyahLongTap(e.target);
  }, { passive: true });

  scrollArea.addEventListener('touchmove', e => {
    if (!e.touches.length) return;
    const dx = e.touches[0].clientX - startX;
    const dy = e.touches[0].clientY - startY;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);

    if (Math.hypot(dx, dy) > LONG_TAP_SLOP) {
      cancelAyahLongTap();
    }
    if (!trackingTouch) return;

    if (absX >= TAP_SLOP || absY >= TAP_SLOP) {
      movedOverTap = true;
    }

    // Lock gesture axis once movement crosses tap threshold (vertical scroll stays native)
    if (!gestureLock && movedOverTap) {
      if (activePopoverAyah) closeAyahPopover();
      if (absX > absY * 1.25) {
        gestureLock = 'h';
        if (overlaysVisible) setQuranOverlays(false);
        // Guarantee adjacent panes are populated immediately before the user sees them (zero blank flash on rapid swipes)
        ensureAdjacentPanesRendered(currentPage, false);
      } else {
        gestureLock = 'v';
        if (overlaysVisible) setQuranOverlays(false);
      }
    }

    // 60fps rAF-throttled GPU drag across the 3-pane RTL track
    if (gestureLock === 'h') {
      pendingDragX = dx;
      if (dragRafId === null) {
        dragRafId = requestAnimationFrame(applyDragFrame);
      }
    }
  }, { passive: true });

  scrollArea.addEventListener('touchend', e => {
    cancelAyahLongTap();
    if (longTapTriggered) {
      longTapTriggered = false;
      lastTouchEndAt = Date.now();
      return;
    }
    if (!trackingTouch || !e.changedTouches.length) return;
    trackingTouch  = false;
    lastTouchEndAt = Date.now();
    if (dragRafId !== null) {
      cancelAnimationFrame(dragRafId);
      dragRafId = null;
    }

    const dx = e.changedTouches[0].clientX - startX;
    const dy = e.changedTouches[0].clientY - startY;
    const elapsed = Math.max(1, performance.now() - startTime);
    const velocityX = dx / elapsed; // px/ms
    const activeLines = document.querySelector('#mushafPage .mushaf-lines');
    const curScrollY  = (activeLines ? activeLines.scrollTop : 0) + (window.pageYOffset || document.documentElement.scrollTop || 0);
    const scrollDelta = Math.abs(curScrollY - startScrollY);

    if (gestureLock === 'h') {
      const turnThreshold = Math.min(SWIPE_MIN_X, viewportW * 0.22);
      const spreadMode = isMushafSpreadMode();
      const canNext = spreadMode ? getSpreadPages(currentPage).rightPage < 603 : currentPage < 604;
      const canPrev = spreadMode ? getSpreadPages(currentPage).rightPage > 1   : currentPage > 1;
      const wantNext = (dx >= turnThreshold || (dx > 24 && velocityX > 0.35)) && canNext;
      const wantPrev = (dx <= -turnThreshold || (dx < -24 && velocityX < -0.35)) && canPrev;
      if (wantNext) {
        if (audioPlaying || audioPaused) stopQuranAudio();
        animateTrackTurn('next');
      } else if (wantPrev) {
        if (audioPlaying || audioPaused) stopQuranAudio();
        animateTrackTurn('prev');
      } else {
        snapTrackBackToCenter();
      }
      return;
    }

    // Deliberate true tap (<10px movement on X & Y and no scroll)
    if (!movedOverTap && Math.abs(dx) < TAP_SLOP && Math.abs(dy) < TAP_SLOP && scrollDelta < 4) {
      if (activePopoverAyah) {
        closeAyahPopover();
      } else if (moreMenuOpen) {
        closeQuranMoreMenu();
      } else {
        toggleQuranOverlays();
      }
    }
  }, { passive: true });

  scrollArea.addEventListener('touchcancel', () => {
    cancelAyahLongTap();
    longTapTriggered = false;
    trackingTouch = false;
    gestureLock   = null;
    if (dragRafId !== null) {
      cancelAnimationFrame(dragRafId);
      dragRafId = null;
    }
    snapTrackBackToCenter();
  }, { passive: true });

  // Desktop / mouse / non-touch pointer click & long-press handler (ignores synthetic click right after touch)
  let mouseDownX = 0;
  let mouseDownY = 0;
  let mouseLongPressActive = false;
  scrollArea.addEventListener('mousedown', e => {
    if (e.button !== 0) return;
    if (Date.now() - lastTouchEndAt < 450) return;
    if (_isOverlayOrInputActive(e.target) || _isInsideQuranControls(e.target)) return;
    mouseDownX = e.clientX;
    mouseDownY = e.clientY;
    mouseLongPressActive = true;
    armAyahLongTap(e.target);
  });

  window.addEventListener('mousemove', e => {
    if (!mouseLongPressActive) return;
    if (Math.hypot(e.clientX - mouseDownX, e.clientY - mouseDownY) > LONG_TAP_SLOP) {
      cancelAyahLongTap();
    }
  }, { passive: true });

  window.addEventListener('mouseup', () => {
    if (!mouseLongPressActive) return;
    mouseLongPressActive = false;
    cancelAyahLongTap();
    if (longTapTriggered) {
      longTapTriggered = false;
      lastTouchEndAt = Date.now();
    }
  }, { passive: true });

  scrollArea.addEventListener('click', e => {
    if (Date.now() - lastTouchEndAt < 450) return;
    if (_isOverlayOrInputActive(e.target) || _isInsideQuranControls(e.target)) return;
    const dx = Math.abs(e.clientX - mouseDownX);
    const dy = Math.abs(e.clientY - mouseDownY);
    if (dx >= TAP_SLOP || dy >= TAP_SLOP) return;
    if (activePopoverAyah) {
      closeAyahPopover();
    } else if (moreMenuOpen) {
      closeQuranMoreMenu();
    } else {
      toggleQuranOverlays();
    }
  });

  // Auto-hide overlays & Ayah popover when scrolling & keep bottom scroll fade synced
  let lastOverlayScrollY = window.pageYOffset || document.documentElement.scrollTop || 0;
  let scrollFadeRaf = false;
  window.addEventListener('scroll', () => {
    if (!_isQuranTabActive()) return;
    const curY = window.pageYOffset || document.documentElement.scrollTop || 0;
    if (Math.abs(curY - lastOverlayScrollY) > 12) {
      if (overlaysVisible) setQuranOverlays(false);
      if (activePopoverAyah) closeAyahPopover();
    }
    lastOverlayScrollY = curY;

    if (!scrollFadeRaf) {
      scrollFadeRaf = true;
      requestAnimationFrame(() => {
        scrollFadeRaf = false;
        updateScrollFadeState();
      });
    }
  }, { passive: true });

  window.addEventListener('resize', () => {
    if (_isQuranTabActive()) updateScrollFadeState();
  }, { passive: true });
})();

// ── Keyboard Navigation (RTL: ArrowRight = next page, ArrowLeft = prev page)
document.addEventListener('keydown', e => {
  if (_isOverlayOrInputActive(e.target)) return;
  if (e.key === 'ArrowRight') goNextPage();
  if (e.key === 'ArrowLeft')  goPrevPage();
  if (e.key === 'Escape') {
    if (activePopoverAyah) closeAyahPopover();
    else if (overlaysVisible) setQuranOverlays(false);
  }
});

// ── Screen Wake Lock API (Keep Screen Awake in Quran Mode) ────────────────
let quranWakeLock = null;

function isQuranWakeLockEnabled() {
  try {
    return localStorage.getItem(WAKE_LOCK_KEY) !== '0';
  } catch (_) {
    return true;
  }
}

function syncWakeLockToggleUI() {
  const el = document.getElementById('quranWakeLockToggle');
  if (el) el.checked = isQuranWakeLockEnabled();
}

function setQuranWakeLockEnabled(enabled) {
  const on = Boolean(enabled);
  try {
    localStorage.setItem(WAKE_LOCK_KEY, on ? '1' : '0');
  } catch (_) {}
  syncWakeLockToggleUI();
  if (on && isQuranScreenActive()) {
    requestQuranWakeLock();
  } else {
    releaseQuranWakeLock();
  }
}

function toggleQuranWakeLockSetting(e) {
  if (e) e.stopPropagation();
  setQuranWakeLockEnabled(!isQuranWakeLockEnabled());
}

function isQuranScreenActive() {
  if (document.body && document.body.dataset && document.body.dataset.activeTab) {
    return document.body.dataset.activeTab === 'quran';
  }
  const tabEl = document.getElementById('tab-quran');
  return Boolean(tabEl && tabEl.classList.contains('active'));
}

async function requestQuranWakeLock() {
  if (!audioPlaying && !isQuranWakeLockEnabled()) return;
  if (!audioPlaying && !isQuranScreenActive()) return;
  if (document.visibilityState !== 'visible') return;
  if (!('wakeLock' in navigator) || !navigator.wakeLock || typeof navigator.wakeLock.request !== 'function') return;
  if (quranWakeLock && !quranWakeLock.released) return;
  try {
    const sentinel = await navigator.wakeLock.request('screen');
    if ((!audioPlaying && !isQuranScreenActive()) || (!audioPlaying && !isQuranWakeLockEnabled())) {
      try { await sentinel.release(); } catch (_) {}
      return;
    }
    quranWakeLock = sentinel;
    sentinel.addEventListener('release', () => {
      if (quranWakeLock === sentinel) quranWakeLock = null;
    });
  } catch (_) {
    // Silently ignore in Low Power / Battery Saver mode or unsupported environments
  }
}

async function releaseQuranWakeLock() {
  if (!quranWakeLock) return;
  const sentinel = quranWakeLock;
  quranWakeLock = null;
  try {
    await sentinel.release();
  } catch (_) {}
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && (isQuranScreenActive() || audioPlaying)) {
    requestQuranWakeLock();
    if (audioPlaying && !chapterAudioState.playingBasmalahPreroll) {
      syncChapterTimestampTick();
      startChapterSyncLoop();
    }
  } else if (document.visibilityState === 'hidden') {
    stopChapterSyncLoop();
    releaseQuranWakeLock();
  }
});

window.addEventListener('pagehide', () => { releaseQuranWakeLock(); });
window.addEventListener('beforeunload', () => { releaseQuranWakeLock(); });

// ── Tab Activation Lifecycle Hooks ────────────────────────────────────────
window.onQuranTabActive = function() {
  setQuranOverlays(false);
  _resetTrackToCenter();
  syncWakeLockToggleUI();
  requestQuranWakeLock();
  requestAnimationFrame(() => {
    fitMetricsCache.clear();
    fitMushafLines(document.getElementById('mushafPage'));
    scheduleAdjacentPreRender(currentPage, false);
    updateScrollFadeState();
  });
};

window.onQuranTabInactive = function() {
  closeAyahPopover();
  releaseQuranWakeLock();
};

// ── Ayah-Level & Page Bookmarks (Persisted in DB & JSON Backups) ─────────
function loadBookmarks() {
  if (typeof getQuranBookmarks === 'function') {
    return getQuranBookmarks();
  }
  try { return JSON.parse(localStorage.getItem(BK_KEY) || '[]'); }
  catch { return []; }
}

function saveBookmarks(bks) {
  if (typeof setQuranBookmarks === 'function') {
    setQuranBookmarks(bks);
  }
  try { localStorage.setItem(BK_KEY, JSON.stringify(bks)); } catch (_) {}
}

function getBookmarkedAyahSetForPage(pageNum) {
  const set = new Set();
  const pg = Number(pageNum);
  loadBookmarks().forEach(b => {
    if (Number(b.page) === pg && Number(b.ayah) > 0 && Number(b.surah) > 0) {
      set.add(`${Number(b.surah)}:${Number(b.ayah)}`);
    }
  });
  return set;
}

function getPageBookmarksSignature(pageNum) {
  const pg = Number(pageNum);
  const items = loadBookmarks()
    .filter(b => Number(b.page) === pg)
    .map(b => `${Number(b.surah) || 0}:${Number(b.ayah) || 0}`)
    .sort();
  return items.join(',');
}

function isBookmarked(page) {
  return loadBookmarks().some(b => Number(b.page) === Number(page));
}

function _invalidatePageBookmarkCache(pageNum) {
  const prefix = `${Number(pageNum)}|`;
  Array.from(pageHtmlCache.keys()).forEach(k => {
    if (k.startsWith(prefix)) pageHtmlCache.delete(k);
  });
}

function _cleanAyahPreviewText(rawText) {
  return String(rawText || '')
    .replace(/[\uE95A-\uEA77\u200F]+/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 72);
}

function bookmarkAyahElement(ayahEl) {
  openAyahPopover(ayahEl);
}

function toggleBookmark() {
  if (!quranData) return;
  const bks = loadBookmarks();
  const en  = _isEn();
  const pageVerses = (pagesByNumber && pagesByNumber.get(currentPage)) || quranData[currentPage] || [];
  const firstVerse = pageVerses[0];
  const surahNum   = firstVerse ? Number(firstVerse[FIELDS.surahField]) : 1;
  const ayahNum    = firstVerse ? Number(firstVerse[FIELDS.ayahField]) : 1;
  const meta       = getSurahMeta(surahNum);

  const existing = bks.find(b => Number(b.page) === Number(currentPage));
  if (existing) {
    if (typeof deleteQuranBookmark === 'function') {
      deleteQuranBookmark(existing.surah, existing.ayah, existing.page);
    } else {
      saveBookmarks(bks.filter(b => Number(b.page) !== Number(currentPage)));
    }
    _showQuranToast(en ? 'Bookmark removed' : 'تم حذف الإشارة المرجعية');
  } else {
    const entry = {
      surah: surahNum,
      ayah: ayahNum,
      page: currentPage,
      surahNameAr: (firstVerse && firstVerse[FIELDS.surahArField]) || (meta ? meta[1] : ''),
      surahNameEn: (firstVerse && firstVerse[FIELDS.surahEnField]) || (meta ? meta[5] : ''),
      previewText: _cleanAyahPreviewText(firstVerse ? firstVerse[FIELDS.textField] : ''),
      createdAt: new Date().toISOString()
    };
    if (typeof upsertQuranBookmark === 'function') {
      upsertQuranBookmark(entry);
    } else {
      bks.unshift(entry);
      saveBookmarks(bks);
    }
    _showQuranToast(en ? 'Bookmark saved' : 'تمت إضافة الإشارة المرجعية');
  }
  _invalidatePageBookmarkCache(currentPage);
  updateBookmarkBtn();
  renderBkList();
  renderPage(currentPage, null, { force: true });
}

function updateBookmarkBtn() {
  const btn = document.getElementById('bkBtn');
  if (!btn) return;
  btn.classList.toggle('active', getVisiblePages(currentPage).some(p => isBookmarked(p)));
}

function openBkModal() {
  openJumpModal('bookmarks');
}

function closeBkModal() {
  document.getElementById('bkModal')?.classList.remove('show');
}

function renderBkList() {
  const bks = loadBookmarks();
  const targets = [
    document.getElementById('jumpBookmarksList'),
    document.getElementById('bkList')
  ].filter(Boolean);
  if (!targets.length) return;

  const en = _isEn();
  const emptyHtml = `<div class="bk-empty">${escapeHtml(en ? 'No bookmarks yet — long-press any Ayah to bookmark it.' : 'لا توجد علامات مرجعية بعد — اضغط مطولاً على أي آية لحفظها.')}</div>`;

  const listHtml = !bks.length
    ? emptyHtml
    : bks.map(b => {
        const pg = Number(b.page) || 1;
        const sNo = Number(b.surah || b.surahNum) || 1;
        const aNo = Number(b.ayah) || 0;
        const meta = getSurahMeta(sNo);
        const sAr = b.surahNameAr || b.surah || (meta ? meta[1] : '');
        const sEn = b.surahNameEn || b.surahEn || (meta ? meta[5] : '');
        const titleTxt = en
          ? `Surah ${sEn || sNo}${aNo > 0 ? ' — Ayah ' + aNo : ''}`
          : `سورة ${sAr || sNo}${aNo > 0 ? ' — آية ' + aNo : ''}`;
        const metaTxt = en ? `Page ${pg}` : `صفحة ${pg}`;
        const previewHtml = b.previewText
          ? `<div class="bk-preview" dir="rtl" lang="ar">${escapeHtml(b.previewText)}</div>`
          : '';
        const trashSvg = typeof ttIcon === 'function' ? ttIcon('trash', { size: 15 }) : '&times;';

        return `
          <div class="bk-item" onclick="goFromBookmark(${pg}, ${sNo}, ${aNo})">
            <div class="bk-pg">${pg}</div>
            <div class="bk-info">
              <div class="bk-name">${escapeHtml(titleTxt)}</div>
              ${previewHtml}
              <div class="bk-time">${escapeHtml(metaTxt)}</div>
            </div>
            <button type="button" class="bk-del" onclick="event.stopPropagation(); deleteBookmark(${sNo}, ${aNo}, ${pg})" aria-label="${escapeHtml(en ? 'Delete bookmark' : 'حذف العلامة')}">${trashSvg}</button>
          </div>`;
      }).join('');

  targets.forEach(el => { el.innerHTML = listHtml; });
}

function deleteBookmark(surah, ayah, page) {
  if (typeof deleteQuranBookmark === 'function') {
    deleteQuranBookmark(surah, ayah, page);
  } else {
    const bks = loadBookmarks().filter(b =>
      ayah > 0
        ? !(Number(b.surah) === Number(surah) && Number(b.ayah) === Number(ayah))
        : Number(b.page) !== Number(page)
    );
    saveBookmarks(bks);
  }
  _invalidatePageBookmarkCache(page || currentPage);
  renderBkList();
  updateBookmarkBtn();
  if (quranData) renderPage(currentPage, null, { force: true });
}

function goFromBookmark(page, surah, ayah) {
  closeSurahModal();
  closeBkModal();
  setQuranOverlays(false);
  goPage(page, 'fade');
  if (Number(surah) > 0 && Number(ayah) > 0) {
    pulseAyahElement(Number(surah), Number(ayah), 'bookmark-pulse');
  }
}

function saveLastRead(page) {
  localStorage.setItem(LAST_READ_KEY, String(page));
}

function getLastRead() {
  return parseInt(localStorage.getItem(LAST_READ_KEY) || '0', 10) || 0;
}

// ── Toast Notification (scoped so it never shadows js/ui.js showToast) ───
function _showQuranToast(msg) {
  if (typeof window !== 'undefined' && typeof window.showToast === 'function') {
    window.showToast(msg, 'info', 2200);
    return;
  }
  let toast = document.getElementById('quranToast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'quranToast';
    toast.style.cssText = `
      position:fixed; bottom:84px; left:50%; transform:translateX(-50%);
      background:rgba(12,45,84,0.95); color:#F7F0E7; border:1px solid rgba(183,144,46,0.4); padding:8px 18px;
      border-radius:20px; font-size:0.82rem; font-weight:700;
      z-index:9999; pointer-events:none; transition:opacity 0.25s;
      white-space:nowrap; backdrop-filter:blur(6px);
    `;
    document.body.appendChild(toast);
  }
  toast.textContent = msg;
  toast.style.opacity = '1';
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => { toast.style.opacity = '0'; }, 2000);
}

// ── Init ──────────────────────────────────────────────────────────────────
window.TahfidhQuranSpread = {
  isMushafSpreadMode,
  getSpreadPages,
  getVisiblePages,
  isPageVisibleOnScreen,
  buildSpreadHtml,
  goNextPage,
  goPrevPage,
  goPage,
  getCurrentPage: () => currentPage
};

window.TahfidhQuranAudio = {
  RECITERS,
  FULL_DOWNLOAD_CONCURRENCY,
  shouldPrependBasmalah,
  getBasmalahAudioUrl,
  getQuranComReciterId,
  getChapterRecitationApiUrl,
  getNextChapterNumber,
  getPrevChapterNumber,
  normalizeChapterTimestamps,
  resolveTimestampToAyah,
  getChapterStartOffsetSec,
  getSurahOpeningPlan,
  fetchChapterRecitation,
  getSurahAyahCount,
  prefetchReciterBasmalah,
  getReciterOfflineSummary,
  downloadFullRecitationAudio,
  deleteReciterOfflineAudio,
  cancelAudioDownload,
  syncMediaSession,
  initMediaSessionHandlers
};

syncWakeLockToggleUI();
loadQuranData();
prefetchReciterBasmalah(currentReciter);
if (isQuranScreenActive()) {
  requestQuranWakeLock();
}
