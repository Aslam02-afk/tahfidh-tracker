const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');

function loadDbAndI18n() {
  const store = new Map();
  const localStorage = {
    getItem(k) { return store.has(k) ? store.get(k) : null; },
    setItem(k, v) { store.set(k, String(v)); },
    removeItem(k) { store.delete(k); }
  };
  const ctx = {
    URL, Intl, Date, Math, JSON, Object, Array, Number, String, Boolean, Set, Map, Promise,
    Error, TypeError, RegExp, parseInt, parseFloat, isNaN, encodeURIComponent, console,
    escapeHtml: (s) => String(s == null ? '' : s), localStorage,
    setTimeout: () => 1, clearTimeout: () => {}
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;

  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'js/db.js'), 'utf8'), ctx);
  const LANG = vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'js/i18n.js'), 'utf8') + '\nLANG;', ctx);
  return { ctx, LANG };
}

test('Past school dates remain editable when today is a weekend, and Record Anyway unlocks makeup sessions', () => {
  const { ctx } = loadDbAndI18n();
  const halaqah = {
    id: 'cls-wknd',
    name: 'Al-Fajr',
    weekendDays: ['fri', 'sat'],
    holidays: []
  };

  // 2026-12-11 is Friday (weekend), 2026-12-12 is Saturday (weekend), 2026-12-10 is Thursday (regular class day)
  assert.equal(ctx.shouldBlockRecordDate(halaqah, '2026-12-11'), true, 'Weekend date defaults to off-day card');
  assert.equal(ctx.shouldBlockRecordDate(halaqah, '2026-12-12'), true, 'Saturday defaults to off-day card');
  assert.equal(ctx.shouldBlockRecordDate(halaqah, '2026-12-10'), false, 'Yesterday (regular school day) must remain editable');
  assert.equal(ctx.getPrevClassDate(halaqah, '2026-12-11'), '2026-12-10');
  assert.equal(ctx.getPrevClassDate(halaqah, '2026-12-12'), '2026-12-10');

  // Record Anyway override & existing makeup records unlock weekend dates cleanly
  assert.equal(ctx.shouldBlockRecordDate(halaqah, '2026-12-11', { allowOverride: true }), false);
  assert.equal(ctx.shouldBlockRecordDate(halaqah, '2026-12-11', { hasExistingRecord: true }), false);

  // Guard against regression where courseSection stayed display:none after switching from weekend -> yesterday
  const recordsSrc = fs.readFileSync(path.join(ROOT, 'js/records.js'), 'utf8');
  assert.ok(recordsSrc.includes("if (courseSec)   courseSec.style.display   = '';"), 'records.js must restore courseSection display when date is editable');
  assert.ok(recordsSrc.includes('recordAnywayBtn'), 'records.js must render Record Anyway button on off-day card');
});

test('i18n ar and en dictionaries have 100% key parity and cover every HTML data-i18n attribute', () => {
  const { LANG } = loadDbAndI18n();
  const arKeys = Object.keys(LANG.ar);
  const enKeys = Object.keys(LANG.en);

  const missingInEn = arKeys.filter((k) => !(k in LANG.en));
  const missingInAr = enKeys.filter((k) => !(k in LANG.ar));
  assert.deepEqual(missingInEn, [], `Keys missing in LANG.en: ${missingInEn.join(', ')}`);
  assert.deepEqual(missingInAr, [], `Keys missing in LANG.ar: ${missingInAr.join(', ')}`);

  for (const k of arKeys) {
    assert.ok(String(LANG.ar[k] || '').trim().length > 0, `LANG.ar.${k} must be non-empty`);
    assert.ok(String(LANG.en[k] || '').trim().length > 0, `LANG.en.${k} must be non-empty`);
  }

  // Verify every data-i18n* key used across all HTML files exists in both AR & EN
  const attrRe = /data-i18n(?:-(?:ph|placeholder|aria|title|html))?="([^"]+)"/g;
  const htmlFiles = fs.readdirSync(ROOT).filter((f) => f.endsWith('.html'));
  const missingHtmlKeys = [];
  for (const hf of htmlFiles) {
    const html = fs.readFileSync(path.join(ROOT, hf), 'utf8');
    let m;
    while ((m = attrRe.exec(html)) !== null) {
      const key = m[1];
      if (!(key in LANG.ar) || !(key in LANG.en)) {
        missingHtmlKeys.push(`${hf}:${key}`);
      }
    }
  }
  assert.deepEqual(missingHtmlKeys, [], `HTML references missing i18n keys: ${missingHtmlKeys.join(', ')}`);
});

test('Auto-dismissing offline toast, preserved Quran audio cache, and CSP media/connect allowlist', () => {
  const uiSrc = fs.readFileSync(path.join(ROOT, 'js/ui.js'), 'utf8');
  assert.ok(!uiSrc.includes('ensureOfflineBanner'), 'ui.js should not pin a persistent offline banner');
  assert.ok(uiSrc.includes("replaceKey: 'connectivity'"), 'ui.js should use auto-dismissing connectivity toast');

  const swSrc = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  assert.ok(swSrc.includes("const AUDIO_CACHE_NAME = 'tahfidh-quran-audio-v1'"), 'sw.js must define AUDIO_CACHE_NAME');
  assert.ok(swSrc.includes('k !== CACHE && k !== AUDIO_CACHE_NAME'), 'sw.js activate must never delete AUDIO_CACHE_NAME');

  const quranSrc = fs.readFileSync(path.join(ROOT, 'js/quran.js'), 'utf8');
  assert.ok(quranSrc.includes("const AUDIO_CACHE_NAME = 'tahfidh-quran-audio-v1'"));
  assert.ok(quranSrc.includes('URL.createObjectURL'));
  assert.ok(quranSrc.includes("replaceKey: 'quran-audio'"));

  const vercelJson = fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8');
  const appJs = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
  assert.ok(vercelJson.includes('media-src \'self\' blob: https://everyayah.com'), 'vercel.json CSP must allow blob: audio');
  assert.ok(vercelJson.includes('connect-src \'self\' https://everyayah.com'), 'vercel.json CSP must allow everyayah.com downloads');
  assert.ok(appJs.includes('media-src \'self\' blob: https://everyayah.com'), 'app.js CSP must allow blob: audio');
  assert.ok(appJs.includes('connect-src \'self\' https://everyayah.com'), 'app.js CSP must allow everyayah.com downloads');
});

test('Ayah-level bookmarks save, deduplicate/update, undo, and survive JSON backup export/import', () => {
  const { ctx } = loadDbAndI18n();

  // Save first Ayah bookmark (Surah Al-Baqarah 2:255 on page 42)
  const r1 = ctx.upsertQuranBookmark({
    surah: 2,
    ayah: 255,
    page: 42,
    surahNameAr: 'البقرة',
    surahNameEn: 'Al-Baqarah',
    previewText: 'اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ',
    createdAt: '2026-12-11T10:00:00.000Z'
  });
  assert.equal(r1.ok, true);
  assert.equal(r1.replaced, null);
  assert.equal(ctx.getQuranBookmarks().length, 1);

  // Save second Ayah bookmark (Surah Al-Kahf 18:10 on page 294)
  const r2 = ctx.upsertQuranBookmark({
    surah: 18,
    ayah: 10,
    page: 294,
    surahNameAr: 'الكهف',
    surahNameEn: 'Al-Kahf',
    previewText: 'إِذْ أَوَى الْفِتْيَةُ إِلَى الْكَهْفِ',
    createdAt: '2026-12-11T11:00:00.000Z'
  });
  assert.equal(r2.ok, true);
  assert.deepEqual(ctx.getQuranBookmarks().map((b) => `${b.surah}:${b.ayah}`), ['18:10', '2:255']);

  // Re-bookmarking 2:255 updates existing entry in place and moves it to top without duplicating
  const r3 = ctx.upsertQuranBookmark({
    surah: 2,
    ayah: 255,
    page: 42,
    surahNameAr: 'البقرة',
    surahNameEn: 'Al-Baqarah',
    previewText: 'اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ',
    createdAt: '2026-12-11T12:00:00.000Z'
  });
  assert.equal(r3.ok, true);
  assert.equal(r3.replaced.createdAt, '2026-12-11T10:00:00.000Z');
  assert.equal(ctx.getQuranBookmarks().length, 2);
  assert.deepEqual(ctx.getQuranBookmarks().map((b) => `${b.surah}:${b.ayah}`), ['2:255', '18:10']);
  assert.equal(ctx.getQuranBookmarks()[0].createdAt, '2026-12-11T12:00:00.000Z');

  // Persisted inside dbLoad() and survives full JSON backup round-trip (importDB)
  const exportedJson = JSON.stringify(ctx.dbLoad());
  ctx.dbClearAll();
  assert.equal(ctx.getQuranBookmarks().length, 0);
  assert.equal(ctx.importDB(exportedJson), true);
  assert.deepEqual(ctx.getQuranBookmarks().map((b) => `${b.surah}:${b.ayah}@p${b.page}`), ['2:255@p42', '18:10@p294']);

  // Deleting an exact Ayah bookmark removes only that Ayah
  assert.equal(ctx.deleteQuranBookmark(2, 255, 42), true);
  assert.deepEqual(ctx.getQuranBookmarks().map((b) => `${b.surah}:${b.ayah}`), ['18:10']);

  // Verify DOM tagging, 450ms/8px long-tap guard, and Bookmarks tab wiring in quran.html & js/quran.js
  const quranJs = fs.readFileSync(path.join(ROOT, 'js/quran.js'), 'utf8');
  const quranHtml = fs.readFileSync(path.join(ROOT, 'quran.html'), 'utf8');
  assert.ok(quranJs.includes('class="ayah-unit ayah-span'), 'quran.js must wrap whole Ayat in .ayah-unit');
  assert.ok(quranJs.includes('data-page="${pageNum}"'), 'quran.js must tag data-page on .ayah-unit');
  assert.ok(quranJs.includes('LONG_TAP_MS   = 450') && quranJs.includes('LONG_TAP_SLOP = 8'));
  assert.ok(quranHtml.includes('data-jump-tab="bookmarks"') && quranHtml.includes('id="jumpBookmarksList"'));
});

test('Home class cards use swipe gestures (left=delete, right=settings/edit) and student detail links directly to Fees Record', () => {
  const icons = require(path.join(ROOT, 'js/icons.js'));
  assert.ok(icons.ICON_PATHS.settings, 'icons.js must define settings SVG');
  assert.ok(icons.ICON_PATHS.wallet, 'icons.js must define wallet SVG');
  assert.ok(icons.ICON_PATHS.receipt, 'icons.js must define receipt SVG');

  const homeJs = fs.readFileSync(path.join(ROOT, 'js/home.js'), 'utf8');
  assert.ok(homeJs.includes('class="swipe-class-row"'), 'home.js must wrap class cards in .swipe-class-row');
  assert.ok(homeJs.includes('class="swipe-details-bg"'), 'home.js must include swipe-right settings/edit background');
  assert.ok(homeJs.includes('class="swipe-delete-bg"'), 'home.js must include swipe-left delete background');
  assert.ok(homeJs.includes('attachClassCardGestures('), 'home.js must attach swipe gesture coordinator');
  assert.ok(homeJs.includes('openClassSettingsModal('), 'home.js must open Class Settings & Edit modal on swipe right');
  assert.ok(!homeJs.includes('data-action="edit-class"'), 'home.js must not render inline edit-class buttons');
  assert.ok(!homeJs.includes('data-action="delete-class"'), 'home.js must not render inline delete-class buttons');
  assert.ok(!homeJs.includes('home-class-edit-btn'), 'home.js must not render .home-class-edit-btn');

  const styleCss = fs.readFileSync(path.join(ROOT, 'css/style.css'), 'utf8');
  assert.ok(styleCss.includes('.swipe-class-row'), 'style.css must style .swipe-class-row');
  assert.ok(styleCss.includes('.swipe-class-card'), 'style.css must style .swipe-class-card');
  assert.ok(!styleCss.includes('.home-class-edit-btn'), 'style.css must remove obsolete .home-class-edit-btn');

  const detailJs = fs.readFileSync(path.join(ROOT, 'js/student-detail.js'), 'utf8');
  assert.ok(detailJs.includes("iconSvg('receipt'"), 'student-detail.js must use crisp receipt SVG icon for Fees Record');
  assert.ok(detailJs.includes('data-action="open-fees"'), 'student-detail.js must render open-fees button');
  assert.ok(!detailJs.includes('halaqah && halaqah.feesEnabled ?'), 'Fees Record button must always be accessible in student-detail.js');
  assert.ok(detailJs.includes('fees.html?studentId=${encStudentId}&classId=${encClassId}'), 'student-detail.js must deep-link to fees.html?studentId=...&classId=...');

  const feesJs = fs.readFileSync(path.join(ROOT, 'js/fees.js'), 'utf8');
  assert.ok(feesJs.includes("resolvedClassId = rawClassId || (_student ? _student.classId : '')"), 'fees.js must infer classId from student when classId param is omitted');
  assert.ok(feesJs.includes('id="feesStudentSummary"'), 'fees.js must mark student fee summary for deep-link focus/scroll');
  assert.ok(feesJs.includes('window.saveQuickFeeSetup'), 'fees.js must allow immediate fee setup when student feeStartMonth is unset');
});

test('Mushaf pages enforce exact 100% viewport containment, responsive scaling, and accessible top navigation', () => {
  const quranCss = fs.readFileSync(path.join(ROOT, 'css/quran.css'), 'utf8');
  assert.ok(quranCss.includes('flex: 0 0 100%'), 'css/quran.css .mushaf-pane must lock flex: 0 0 100%');
  assert.ok(quranCss.includes('min-width: 100%') && quranCss.includes('max-width: 100%'), 'css/quran.css must enforce min/max-width: 100% on panes');
  assert.ok(quranCss.includes('transform: translate3d(-100%, 0, 0)'), 'css/quran.css track must use exact -100% center offset');
  assert.ok(quranCss.includes('.mushaf-track:not(.is-moving) .mushaf-pane-side'), 'css/quran.css must hide side panes at rest to prevent adjacent-page bleed');
  assert.ok(quranCss.includes('max-width: min(100%, 380px)'), 'css/quran.css .surah-frame-wrap must lock proportionally within page width');
  assert.ok(!quranCss.includes('width: 300%'), 'css/quran.css must not use legacy width: 300% track sizing');

  const quranJs = fs.readFileSync(path.join(ROOT, 'js/quran.js'), 'utf8');
  assert.ok(quranJs.includes("translate3d(-100%, 0, 0)"), 'js/quran.js must center track at exact -100%');
  assert.ok(quranJs.includes("translate3d(-200%, 0, 0)"), 'js/quran.js must animate prev page to exact -200%');
  assert.ok(quranJs.includes('overflowPx'), 'js/quran.js fitMushafLines must detect and eliminate horizontal overflow');

  const quranHtml = fs.readFileSync(path.join(ROOT, 'quran.html'), 'utf8');
  assert.ok(quranHtml.includes('id="quranTopOverlay" aria-hidden="false"'), 'quran.html must keep compact top bar accessible by default');

  const styleCss = fs.readFileSync(path.join(ROOT, 'css/style.css'), 'utf8');
  assert.ok(styleCss.includes('.live-mushaf-text') && styleCss.includes('overflow-x: hidden'), 'css/style.css must prevent horizontal clipping in live-exam Mushaf viewer');
});

test('Long-press Ayah floating popover has strictly 2 actions (silent gold bookmark + recite from Ayah) and clean sage shading without text icons', () => {
  const icons = require(path.join(ROOT, 'js/icons.js'));
  assert.ok(icons.ICON_PATHS.bookmark && icons.ICON_PATHS['bookmark-filled'], 'icons.js must define bookmark and bookmark-filled SVGs');
  assert.ok(icons.ICON_PATHS.play, 'icons.js must define crisp play SVG icon');

  const quranHtml = fs.readFileSync(path.join(ROOT, 'quran.html'), 'utf8');
  const popMatch = quranHtml.match(/<div class="ayah-action-popover"[\s\S]*?<\/div>/);
  assert.ok(popMatch, 'quran.html must render #ayahActionPopover');
  const btnMatches = popMatch[0].match(/<button\b/g) || [];
  assert.equal(btnMatches.length, 2, 'Floating Ayah popover must contain strictly 2 action buttons');
  assert.ok(popMatch[0].includes('id="ayahPopBookmarkBtn"'), 'Popover must include Bookmark toggle button');
  assert.ok(popMatch[0].includes('id="ayahPopPlayBtn"'), 'Popover must include Recite Ayah play button');
  assert.ok(popMatch[0].includes('id="ayahPopArrow"'), 'Popover must include pointer arrow');

  const quranJs = fs.readFileSync(path.join(ROOT, 'js/quran.js'), 'utf8');
  assert.ok(!quranJs.includes('ayah-bk-ribbon'), 'quran.js must NOT render any bookmark icon/badge on Mushaf Ayah text');
  assert.ok(quranJs.includes('openAyahPopover(el)'), 'Long-press on Ayah must open floating popover');
  assert.ok(quranJs.includes('function togglePopoverAyahBookmark()'), 'quran.js must implement silent popover bookmark toggle');
  assert.ok(quranJs.includes('function playFromAyah(surah, ayah)'), 'quran.js must implement playFromAyah sequential recitation');
  const toggleFn = quranJs.slice(
    quranJs.indexOf('function togglePopoverAyahBookmark()'),
    quranJs.indexOf('(function bindQuranGestures()')
  );
  assert.ok(!toggleFn.includes('showToast') && !toggleFn.includes('_showQuranToast'), 'Popover bookmark toggle must NOT trigger any toast or Saved alert');

  const quranCss = fs.readFileSync(path.join(ROOT, 'css/quran.css'), 'utf8');
  assert.ok(!quranCss.includes('.ayah-bk-ribbon'), 'css/quran.css must not keep .ayah-bk-ribbon styles');
  assert.ok(quranCss.includes('rgba(30, 126, 78, 0.16)'), 'Light mode bookmarked Ayah must use sage/teal shading');
  assert.ok(quranCss.includes('rgba(94, 209, 151, 0.16)'), 'Dark mode bookmarked Ayah must use sage/teal shading');
  assert.ok(quranCss.includes('.ayah-pop-btn.is-bookmarked') && quranCss.includes('color: #D4AF4A'), 'Bookmarked popover icon must switch to filled Gold #D4AF4A');
  assert.ok(quranCss.includes('-webkit-touch-callout: none') && quranCss.includes('user-select: none'), 'Mushaf Ayah spans must suppress native selection callout');
});

test('Mushaf pages use one uniform font size and a consistent 15-slot vertical grid across all 604 pages', () => {
  const quranCss = fs.readFileSync(path.join(ROOT, 'css/quran.css'), 'utf8');
  assert.ok(quranCss.includes('--quran-header-height:'), 'css/quran.css must define --quran-header-height');
  assert.ok(quranCss.includes('height: calc(100dvh - var(--quran-header-height)'), 'css/quran.css .mushaf-viewport must lock to exact remaining viewport height');
  assert.ok(quranCss.includes('#tab-quran.audio-overlay-open'), 'css/quran.css must dock page footer cleanly above active Qari audio bar');
  assert.ok(quranCss.includes('--mushaf-font-base: clamp(1.06rem, 4.75vw, 1.38rem)'), 'css/quran.css must use one calibrated uniform font size');
  assert.ok(quranCss.includes('--mushaf-slot-h:'), 'css/quran.css must define uniform 15-slot row height');
  assert.ok(quranCss.includes('justify-content: flex-start'), 'css/quran.css .mushaf-lines must anchor from top down without vertical drift');
  assert.ok(quranCss.includes('padding: 4px 4px max(6px, env(safe-area-inset-bottom, 0px))'), 'css/quran.css .mushaf-footer must anchor page number identically at bottom edge');

  const quranJs = fs.readFileSync(path.join(ROOT, 'js/quran.js'), 'utf8');
  const fitBody = quranJs.slice(quranJs.indexOf('function fitMushafLines('), quranJs.indexOf('let _mushafResizeTimer'));
  assert.ok(fitBody.includes('availH / 15'), 'js/quran.js fitMushafLines must compute exact 15-slot row height');
  assert.ok(!fitBody.includes('basePx *'), 'js/quran.js fitMushafLines must NEVER rescale font size per block or per page');
  assert.ok(quranJs.includes("tabEl.classList.toggle('audio-overlay-open', overlaysVisible)"), 'js/quran.js must toggle audio-overlay-open class for clean bottom docking');
});

test('Qari audio player enforces strictly continuous full-Surah streaming only (zero ayah-by-ayah fallbacks), expands verified Qaris, and caches voice-matched Basmalah', async () => {
  const store = new Map();
  const cachedUrls = new Map();
  const mockCache = {
    async match(url) { return cachedUrls.get(String(url)) || null; },
    async put(url, res) { cachedUrls.set(String(url), res); },
    async delete(url) { return cachedUrls.delete(String(url)); },
    async keys() { return Array.from(cachedUrls.keys()).map(u => ({ url: u })); }
  };
  const noopEl = () => ({
    style: { removeProperty() {}, setProperty() {} },
    dataset: {},
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    addEventListener() {},
    removeEventListener() {},
    setAttribute() {},
    querySelector() { return null; },
    querySelectorAll() { return []; },
    options: []
  });
  const ctx = {
    URL, Intl, Date, Math, JSON, Object, Array, Number, String, Boolean, Set, Map, Promise,
    Error, TypeError, RegExp, parseInt, parseFloat, isNaN, encodeURIComponent, console, Response,
    escapeHtml: (s) => String(s == null ? '' : s),
    localStorage: {
      getItem(k) { return store.has(k) ? store.get(k) : null; },
      setItem(k, v) { store.set(k, String(v)); },
      removeItem(k) { store.delete(k); }
    },
    navigator: { onLine: true },
    performance: { now: () => 0 },
    requestAnimationFrame: () => 1,
    cancelAnimationFrame: () => {},
    setTimeout: () => 1,
    clearTimeout: () => {},
    Audio: function MockAudio() {
      this.playbackRate = 1;
      this.addEventListener = () => {};
      this.pause = () => {};
      this.removeAttribute = () => {};
      this.play = () => Promise.resolve();
    },
    caches: {
      async open(name) {
        assert.equal(name, 'tahfidh-quran-audio-v1');
        return mockCache;
      }
    },
    fetch: async (url) => {
      if (String(url).endsWith('.mp3')) {
        return { ok: true, type: 'cors', clone() { return this; } };
      }
      return { ok: false, status: 404 };
    },
    document: {
      body: { dataset: { activeTab: 'quran' } },
      documentElement: { dir: 'rtl', scrollHeight: 0, scrollTop: 0 },
      visibilityState: 'hidden',
      getElementById: () => noopEl(),
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener: () => {}
    },
    addEventListener: () => {},
    removeEventListener: () => {}
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;

  const quranJs = fs.readFileSync(path.join(ROOT, 'js/quran.js'), 'utf8');
  vm.runInNewContext(quranJs, ctx);
  const qa = ctx.window.TahfidhQuranAudio;
  assert.ok(qa, 'js/quran.js must expose window.TahfidhQuranAudio helpers');

  // 1. Strictly continuous full-Surah playback only: NO ayah-by-ayah playback functions or fallbacks
  assert.ok(!quranJs.includes('function startAyahByAyahPlayback'), 'js/quran.js must not include startAyahByAyahPlayback');
  assert.ok(!quranJs.includes('function playQueueIndex'), 'js/quran.js must not include playQueueIndex');
  assert.ok(!quranJs.includes('function buildAudioQueueForVerses'), 'js/quran.js must not include buildAudioQueueForVerses');
  assert.ok(!quranJs.includes('function getAyahAudioUrl'), 'js/quran.js must not include per-Ayah getAyahAudioUrl');

  // 2. Expanded Qari list: >= 10 verified continuous full-Surah reciters, EVERY Qari has positive quranComId & voice-matched Basmalah
  const reciterIds = Object.keys(qa.RECITERS);
  assert.ok(reciterIds.length >= 10, 'RECITERS must offer at least 10 verified continuous full-Surah Qaris');
  reciterIds.forEach((id) => {
    const info = qa.RECITERS[id];
    assert.ok(Number(info.quranComId) > 0, `Qari ${id} must have a verified Quran.com v4 chapter reciter ID`);
    assert.ok(info.ar && info.en, `Qari ${id} must have both Arabic and English display names`);
    assert.equal(qa.getBasmalahAudioUrl(id), `https://everyayah.com/data/${info.basmalahDir}/001001.mp3`);
  });

  // 3. shouldPrependBasmalah rules
  assert.equal(qa.shouldPrependBasmalah(2, 1), true, 'Al-Baqarah 2:1 requires Basmalah');
  assert.equal(qa.shouldPrependBasmalah(36, 1), true, 'Ya-Sin 36:1 requires Basmalah');
  assert.equal(qa.shouldPrependBasmalah(9, 1), false, 'At-Tawbah 9:1 must skip Basmalah');
  assert.equal(qa.shouldPrependBasmalah(1, 1), false, 'Al-Fatihah 1:1 must not double-play Basmalah');
  assert.equal(qa.shouldPrependBasmalah(2, 5), false, 'Mid-Surah 2:5 must skip Basmalah');

  // 4. Reciter Basmalah prefetch caches voice-matched 001001.mp3 into tahfidh-quran-audio-v1
  const ok = await qa.prefetchReciterBasmalah('Husary_128kbps');
  assert.equal(ok, true);
  assert.ok(cachedUrls.has('https://everyayah.com/data/Husary_128kbps/001001.mp3'), 'prefetchReciterBasmalah must store active Qari 001001.mp3 in offline audio cache');

  // 5. Verify Basmalah header DOM tagging and CSS playing highlight
  const quranCss = fs.readFileSync(path.join(ROOT, 'css/quran.css'), 'utf8');
  assert.ok(quranJs.includes('data-surah="${surahNum}"'), 'Basmalah header must carry data-surah for pre-roll highlight');
  assert.ok(quranCss.includes('.basmalah.playing'), 'css/quran.css must style .basmalah.playing during pre-roll');
});

test('Surah banner uses unified calligraphic typography, Basmalah has zero stray vertical line, and both occupy exactly 1 uniform slot', () => {
  const quranCss = fs.readFileSync(path.join(ROOT, 'css/quran.css'), 'utf8');
  const frameRule = quranCss.slice(quranCss.indexOf('.surah-frame-wrap {'), quranCss.indexOf('.surah-layer {'));
  assert.ok(frameRule.includes('flex-shrink: 0'), '.surah-frame-wrap must set flex-shrink: 0');
  assert.ok(frameRule.includes('height: var(--mushaf-slot-h)'), '.surah-frame-wrap must occupy exact 1 slot height');
  assert.ok(frameRule.includes('opacity: 1') && frameRule.includes('visibility: visible'), '.surah-frame-wrap must stay visible');

  assert.ok(quranCss.includes('.surah-banner-title {'), 'css/quran.css must style unified .surah-banner-title');

  const basmalahRule = quranCss.slice(quranCss.indexOf('.basmalah {'), quranCss.indexOf('html.dark .basmalah'));
  assert.ok(basmalahRule.includes('flex-shrink: 0'), '.basmalah must set flex-shrink: 0');
  assert.ok(basmalahRule.includes('width: 100%'), '.basmalah must span width: 100%');
  assert.ok(basmalahRule.includes('height: var(--mushaf-slot-h)'), '.basmalah must occupy exact 1 slot height');
  assert.ok(basmalahRule.includes('border: none') && basmalahRule.includes('outline: none') && basmalahRule.includes('overflow: hidden'), '.basmalah must have zero stray borders or scrollbar artifacts');
  assert.ok(basmalahRule.includes('opacity: 1') && basmalahRule.includes('visibility: visible'), '.basmalah must stay visible');

  const quranJs = fs.readFileSync(path.join(ROOT, 'js/quran.js'), 'utf8');
  assert.ok(quranJs.includes('class="surah-banner-title"') && quranJs.includes('سُورَةُ ${escapeHtml(surahNameAr)}'), 'js/quran.js must render unified Surah banner title');
  assert.ok(!quranJs.includes('surah-layer-label') && !quranJs.includes('surah-layer-name'), 'js/quran.js must replace mismatched SVG label/name layers with unified text');
  assert.ok(quranJs.includes('width="192" height="21"'), 'js/quran.js must include intrinsic SVG dimensions on surah-frame.svg');

  // Verify real Hafs page layouts on Pages 1, 2, 151, 435, 440, 589, and 602-604
  const verses = JSON.parse(fs.readFileSync(path.join(ROOT, 'kfgqpc_hafs_smart_data/hafs_smart_v8.json'), 'utf8'));
  const startsOn = (p) => verses.filter(v => v.page === p && v.aya_no === 1).map(v => v.sura_no);
  assert.deepEqual(startsOn(1), [1]);
  assert.deepEqual(startsOn(2), [2]);
  assert.deepEqual(startsOn(151), [7]);
  assert.deepEqual(startsOn(435), []);
  assert.deepEqual(startsOn(440), [36]);
  assert.deepEqual(startsOn(589), [84]);
  assert.equal(startsOn(602).length, 3);
  assert.equal(startsOn(603).length, 3);
  assert.equal(startsOn(604).length, 3);
});

test('Continuous full-Surah recitation wires MediaSession, WakeLock, 114 -> 1 wrap, single online retry, and 114-Surah resumable offline download + per-Qari delete', async () => {
  const store = new Map();
  const cachedResponses = new Map();
  const mockCache = {
    async match(url) { return cachedResponses.get(String(url)) || null; },
    async put(url, res) { cachedResponses.set(String(url), res); },
    async delete(url) { return cachedResponses.delete(String(url)); },
    async keys() { return Array.from(cachedResponses.keys()).map(u => ({ url: u })); }
  };
  const actionHandlers = {};
  let mediaMetadata = null;
  let playbackState = 'none';
  let storagePersistCalled = false;
  let mp3Fetches = 0;

  const noopEl = () => ({
    style: { removeProperty() {}, setProperty() {} },
    dataset: {},
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    addEventListener() {},
    removeEventListener() {},
    setAttribute() {},
    querySelector() { return null; },
    querySelectorAll() { return []; },
    options: []
  });
  const ctx = {
    URL, Intl, Date, Math, JSON, Object, Array, Number, String, Boolean, Set, Map, Promise,
    Error, TypeError, RegExp, parseInt, parseFloat, isNaN, encodeURIComponent, console, Response,
    AbortController: typeof AbortController !== 'undefined' ? AbortController : undefined,
    escapeHtml: (s) => String(s == null ? '' : s),
    localStorage: {
      getItem(k) { return store.has(k) ? store.get(k) : null; },
      setItem(k, v) { store.set(k, String(v)); },
      removeItem(k) { store.delete(k); }
    },
    MediaMetadata: function MockMediaMetadata(init) { Object.assign(this, init); },
    navigator: {
      onLine: true,
      storage: {
        async persist() { storagePersistCalled = true; return true; }
      },
      mediaSession: {
        setActionHandler(name, fn) { actionHandlers[name] = fn; },
        get metadata() { return mediaMetadata; },
        set metadata(v) { mediaMetadata = v; },
        get playbackState() { return playbackState; },
        set playbackState(v) { playbackState = v; }
      }
    },
    performance: { now: () => 0 },
    requestAnimationFrame: () => 1,
    cancelAnimationFrame: () => {},
    setTimeout: () => 1,
    clearTimeout: () => {},
    Audio: function MockAudio() {
      this.playbackRate = 1;
      this.preload = '';
      this.src = '';
      this.load = () => {};
      this.addEventListener = () => {};
      this.pause = () => {};
      this.removeAttribute = () => {};
      this.play = () => Promise.resolve();
    },
    caches: {
      async open(name) {
        assert.equal(name, 'tahfidh-quran-audio-v1');
        return mockCache;
      }
    },
    fetch: async (url) => {
      const u = String(url);
      const m = u.match(/\/chapter_recitations\/(\d+)\/(\d+)/);
      if (m) {
        const rid = Number(m[1]);
        const s = Number(m[2]);
        return {
          ok: true,
          async json() {
            return {
              audio_file: {
                chapter_id: s,
                audio_url: `https://download.quranicaudio.com/qdc/reciter_${rid}/murattal/${s}.mp3`,
                timestamps: [
                  { verse_key: `${s}:1`, timestamp_from: 0, timestamp_to: 4500 }
                ]
              }
            };
          }
        };
      }
      if (u.endsWith('.mp3')) {
        mp3Fetches++;
        return { ok: true, type: 'cors', clone() { return this; } };
      }
      return { ok: false, status: 404 };
    },
    document: {
      body: { dataset: { activeTab: 'quran' } },
      documentElement: { dir: 'rtl', scrollHeight: 0, scrollTop: 0 },
      visibilityState: 'hidden',
      getElementById: () => noopEl(),
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener: () => {}
    },
    addEventListener: () => {},
    removeEventListener: () => {}
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;

  const quranJs = fs.readFileSync(path.join(ROOT, 'js/quran.js'), 'utf8');
  vm.runInNewContext(quranJs, ctx);
  const qa = ctx.window.TahfidhQuranAudio;

  // 1. MediaSession wiring & metadata
  qa.syncMediaSession({ surah: 36, ayah: 1, isBasmalah: false });
  assert.ok(typeof actionHandlers.play === 'function', 'MediaSession must wire play handler');
  assert.ok(typeof actionHandlers.pause === 'function', 'MediaSession must wire pause handler');
  assert.ok(typeof actionHandlers.previoustrack === 'function', 'MediaSession must wire previoustrack handler');
  assert.ok(typeof actionHandlers.nexttrack === 'function', 'MediaSession must wire nexttrack handler');
  assert.ok(mediaMetadata && mediaMetadata.title && mediaMetadata.artist, 'MediaSession must populate Surah/Ayah title and Qari artist');

  // 2. Pre-seed Surah 1 MP3 for Alafasy (id 7) and Surah 1 MP3 for Husary (id 6) to verify resume + per-Qari delete isolation
  cachedResponses.set('https://download.quranicaudio.com/qdc/reciter_7/murattal/1.mp3', { ok: true, type: 'cors' });
  cachedResponses.set('https://download.quranicaudio.com/qdc/reciter_6/murattal/1.mp3', { ok: true, type: 'cors' });

  // 3. Full 114-Surah concurrent download skips already-cached Surah 1, calls navigator.storage.persist(), and caches all 114 Surahs + Basmalah
  const res1 = await qa.downloadFullRecitationAudio('Alafasy_128kbps');
  assert.equal(storagePersistCalled, true, 'Full download must request navigator.storage.persist()');
  assert.equal(res1.started, true);
  assert.equal(res1.failed, 0);
  assert.equal(res1.skipped, 1, 'Already-cached Surah 1 must be skipped cleanly for resume support');
  assert.equal(res1.downloaded, 113, 'Remaining 113 Surahs must be downloaded');
  assert.ok(cachedResponses.has('https://everyayah.com/data/Alafasy_128kbps/001001.mp3'), 'Full download must cache Qari Basmalah');

  const summaryFull = await qa.getReciterOfflineSummary('Alafasy_128kbps');
  assert.equal(summaryFull.cachedCount, 114);
  assert.equal(summaryFull.isFullReady, true);

  // 4. Re-running downloadFullRecitationAudio skips all 114 already-cached Surahs (0 new MP3 fetches)
  const fetchesBeforeResume = mp3Fetches;
  const res2 = await qa.downloadFullRecitationAudio('Alafasy_128kbps');
  assert.equal(res2.skipped, 114);
  assert.equal(res2.downloaded, 0);
  assert.equal(mp3Fetches, fetchesBeforeResume, 'Resuming a complete Qari must not re-fetch cached MP3s');

  // 5. Deleting Alafasy offline audio removes ONLY Alafasy's cache entries and preserves Husary's cached audio
  const delOk = await qa.deleteReciterOfflineAudio('Alafasy_128kbps', { skipConfirm: true });
  assert.equal(delOk, true);
  const summaryAfterDel = await qa.getReciterOfflineSummary('Alafasy_128kbps');
  assert.equal(summaryAfterDel.cachedCount, 0);
  assert.equal(summaryAfterDel.isFullReady, false);
  assert.ok(cachedResponses.has('https://download.quranicaudio.com/qdc/reciter_6/murattal/1.mp3'), 'Deleting one Qari must NOT delete another Qari offline audio');

  // 6. Verify retry, stalled recovery, WakeLock, and continuous 114 -> 1 Surah wrap in source
  assert.ok(quranJs.includes('if (audioTrackRetryCount < 1 && isOnline && chapterAudioState.surah > 0)'), 'Transient error/stall must retry once');
  assert.ok(quranJs.includes("quranAudio.addEventListener('stalled'"), 'quran.js must recover from stalled online streams');
  assert.ok(quranJs.includes('startChapterPlayback(getNextChapterNumber(chapterAudioState.surah), 1)'), 'ended event must continuously advance to next Surah wrapping 114 -> 1');
  assert.ok(quranJs.includes('if (!audioPlaying && !isQuranWakeLockEnabled()) return;'), 'WakeLock must stay active during recitation');
});

test('Full-Surah continuous audio resolves Ayah timestamps, handles Basmalah pre-Ayah-1 window, computes mid-Surah start offsets, wraps 114 -> 1, and caches offline', async () => {
  const store = new Map();
  const cachedResponses = new Map();
  const mockCache = {
    async match(url) { return cachedResponses.get(String(url)) || null; },
    async put(url, res) { cachedResponses.set(String(url), res); },
    async keys() { return Array.from(cachedResponses.keys()).map(u => ({ url: u })); }
  };
  const noopEl = () => ({
    style: { removeProperty() {}, setProperty() {} },
    dataset: {},
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    addEventListener() {},
    removeEventListener() {},
    setAttribute() {},
    querySelector() { return null; },
    querySelectorAll() { return []; },
    options: []
  });
  let apiFetches = 0;
  const ctx = {
    URL, Intl, Date, Math, JSON, Object, Array, Number, String, Boolean, Set, Map, Promise,
    Error, TypeError, RegExp, parseInt, parseFloat, isNaN, encodeURIComponent, console, Response,
    escapeHtml: (s) => String(s == null ? '' : s),
    localStorage: {
      getItem(k) { return store.has(k) ? store.get(k) : null; },
      setItem(k, v) { store.set(k, String(v)); },
      removeItem(k) { store.delete(k); }
    },
    navigator: { onLine: true },
    performance: { now: () => 0 },
    requestAnimationFrame: () => 1,
    cancelAnimationFrame: () => {},
    setTimeout: () => 1,
    clearTimeout: () => {},
    Audio: function MockAudio() {
      this.playbackRate = 1;
      this.preload = '';
      this.src = '';
      this.load = () => {};
      this.addEventListener = () => {};
      this.pause = () => {};
      this.removeAttribute = () => {};
      this.play = () => Promise.resolve();
    },
    caches: {
      async open(name) {
        assert.equal(name, 'tahfidh-quran-audio-v1');
        return mockCache;
      }
    },
    fetch: async (url) => {
      if (String(url).includes('/chapter_recitations/7/36')) {
        apiFetches++;
        return {
          ok: true,
          async json() {
            return {
              audio_file: {
                chapter_id: 36,
                audio_url: 'https://download.quranicaudio.com/qdc/mishari_al_afasy/murattal/36.mp3',
                timestamps: [
                  { verse_key: '36:1', timestamp_from: 4200, timestamp_to: 8800, segments: [[1, 4200, 8800]] },
                  { verse_key: '36:2', timestamp_from: 8800, timestamp_to: 14100 },
                  { verse_key: '36:3', timestamp_from: 14100, timestamp_to: 19600 }
                ]
              }
            };
          }
        };
      }
      return { ok: false, status: 404 };
    },
    document: {
      body: { dataset: { activeTab: 'quran' } },
      documentElement: { dir: 'rtl', scrollHeight: 0, scrollTop: 0 },
      visibilityState: 'hidden',
      getElementById: () => noopEl(),
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener: () => {}
    },
    addEventListener: () => {},
    removeEventListener: () => {}
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;

  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'js/quran.js'), 'utf8'), ctx);
  const qa = ctx.window.TahfidhQuranAudio;
  const plain = (v) => JSON.parse(JSON.stringify(v));

  // 1. Reciter ID mapping (all configured Qaris map to verified Quran.com v4 full-Surah chapter reciters)
  assert.equal(qa.getQuranComReciterId('Alafasy_128kbps'), 7);
  assert.equal(qa.getQuranComReciterId('Husary_128kbps'), 6);
  assert.equal(qa.getQuranComReciterId('Abdul_Basit_Murattal_192kbps'), 2);
  assert.equal(qa.getQuranComReciterId('Yasser_Ad-Dussary_128kbps'), 97);
  assert.equal(qa.getQuranComReciterId('Minshawy_Murattal_128kbps'), 9);
  assert.equal(qa.getQuranComReciterId('Saood_ash-Shuraym_128kbps'), 10);
  assert.equal(qa.getQuranComReciterId('Abdurrahmaan_As-Sudais_192kbps'), 3);
  assert.equal(qa.getQuranComReciterId('Abu_Bakr_Ash-Shaatree_128kbps'), 4);
  assert.equal(qa.getQuranComReciterId('Hani_Rifai_192kbps'), 5);
  assert.equal(qa.getQuranComReciterId('khalefa_al_tunaiji_64kbps'), 161);

  // 2. Fetch, normalize & cache Surah 36 timestamps in memory, localStorage, and tahfidh-quran-audio-v1
  const meta = await qa.fetchChapterRecitation('Alafasy_128kbps', 36);
  assert.ok(meta && meta.audio_url.endsWith('/36.mp3'));
  assert.equal(meta.timestamps.length, 3);
  assert.equal(apiFetches, 1);
  assert.ok(cachedResponses.has('https://api.quran.com/api/v4/chapter_recitations/7/36?segments=true'), 'Timestamp JSON must be stored in tahfidh-quran-audio-v1');
  assert.ok(store.has('quran_ch_ts_v1_7_36'), 'Compact timestamps must be cached in localStorage');

  // 3. Basmalah pre-Ayah-1 window on Surahs 2..114 (excluding Surah 9 At-Tawbah)
  const preBasmalah = plain(qa.resolveTimestampToAyah(meta.timestamps, 2100, 36));
  assert.equal(preBasmalah.surah, 36);
  assert.equal(preBasmalah.ayah, 1);
  assert.equal(preBasmalah.isBasmalah, true, 'currentMs < firstAyah.timestamp_from on Surah 36 must highlight Basmalah');

  const tawbahTs = qa.normalizeChapterTimestamps([
    { verse_key: '9:1', timestamp_from: 500, timestamp_to: 9000 }
  ], 9);
  const tawbahStart = plain(qa.resolveTimestampToAyah(tawbahTs, 200, 9));
  assert.equal(tawbahStart.isBasmalah, false, 'Surah 9 At-Tawbah must never enter Basmalah pre-roll state');

  // 4. Exact millisecond timestamp-to-Ayah resolution
  assert.equal(qa.resolveTimestampToAyah(meta.timestamps, 4200, 36).verse_key, '36:1');
  assert.equal(qa.resolveTimestampToAyah(meta.timestamps, 8799, 36).verse_key, '36:1');
  assert.equal(qa.resolveTimestampToAyah(meta.timestamps, 8800, 36).verse_key, '36:2');
  assert.equal(qa.resolveTimestampToAyah(meta.timestamps, 15000, 36).verse_key, '36:3');
  assert.equal(qa.resolveTimestampToAyah(meta.timestamps, 25000, 36).verse_key, '36:3');

  // 5. Start offset calculation: Ayah 1 -> 0s (natural opening Basmalah), mid-Surah -> timestamp_from / 1000
  assert.equal(qa.getChapterStartOffsetSec(meta.timestamps, 36, 1), 0, 'Ayah 1 must start at 0s');
  assert.equal(qa.getChapterStartOffsetSec(meta.timestamps, 36, 2), 8.8, 'Mid-Surah 36:2 must seek directly to 8.8s');
  assert.equal(qa.getChapterStartOffsetSec(meta.timestamps, 36, 3), 14.1, 'Mid-Surah 36:3 must seek directly to 14.1s');

  // 6. Continuous Surah wraparound 114 -> 1 and 1 -> 114
  assert.equal(qa.getNextChapterNumber(36), 37);
  assert.equal(qa.getNextChapterNumber(114), 1, 'Surah 114 must wrap seamlessly to Surah 1');
  assert.equal(qa.getPrevChapterNumber(1), 114, 'Previous before Surah 1 must wrap to Surah 114');

  // 7. CSP allowlist permits Quran.com API v4 + full-Surah audio CDN in both vercel.json and app.js
  const vercelJson = fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8');
  const appJs = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
  assert.ok(vercelJson.includes('https://api.quran.com') && vercelJson.includes('https://download.quranicaudio.com'), 'vercel.json CSP must allow Quran.com API & audio CDN');
  assert.ok(appJs.includes('https://api.quran.com') && appJs.includes('https://download.quranicaudio.com'), 'app.js CSP must allow Quran.com API & audio CDN');
});

test('Auto-detects built-in Surah Basmalah (>=1500ms) vs Qari Basmalah pre-roll (<1500ms) across all Qaris and skips Surah 9 At-Tawbah', () => {
  const store = new Map();
  const noopEl = () => ({
    style: { removeProperty() {}, setProperty() {} },
    dataset: {},
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    addEventListener() {},
    removeEventListener() {},
    setAttribute() {},
    querySelector() { return null; },
    querySelectorAll() { return []; },
    options: []
  });
  const ctx = {
    URL, Intl, Date, Math, JSON, Object, Array, Number, String, Boolean, Set, Map, Promise,
    Error, TypeError, RegExp, parseInt, parseFloat, isNaN, encodeURIComponent, console,
    escapeHtml: (s) => String(s == null ? '' : s),
    localStorage: {
      getItem(k) { return store.has(k) ? store.get(k) : null; },
      setItem(k, v) { store.set(k, String(v)); },
      removeItem(k) { store.delete(k); }
    },
    navigator: { onLine: true },
    performance: { now: () => 0 },
    requestAnimationFrame: () => 1,
    cancelAnimationFrame: () => {},
    setTimeout: () => 1,
    clearTimeout: () => {},
    Audio: function MockAudio() {
      this.playbackRate = 1;
      this.preload = '';
      this.src = '';
      this.load = () => {};
      this.addEventListener = () => {};
      this.pause = () => {};
      this.removeAttribute = () => {};
      this.play = () => Promise.resolve();
    },
    fetch: async () => ({ ok: false, status: 404 }),
    document: {
      body: { dataset: { activeTab: 'quran' } },
      documentElement: { dir: 'rtl', scrollHeight: 0, scrollTop: 0 },
      visibilityState: 'hidden',
      getElementById: () => noopEl(),
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener: () => {}
    },
    addEventListener: () => {},
    removeEventListener: () => {}
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;

  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'js/quran.js'), 'utf8'), ctx);
  const qa = ctx.window.TahfidhQuranAudio;
  const plain = (v) => JSON.parse(JSON.stringify(v));

  // Every configured Qari must resolve to its own voice-matched Basmalah URL (001001.mp3)
  Object.keys(qa.RECITERS).forEach((reciterId) => {
    const basUrl = qa.getBasmalahAudioUrl(reciterId);
    assert.equal(basUrl, `https://everyayah.com/data/${reciterId}/001001.mp3`, `Qari ${reciterId} must map to its own Basmalah audio`);
  });

  // Case A: Built-in Surah Basmalah (timestamp_from >= 1500ms) -> plays from 0s with NO double-Basmalah pre-roll
  const tsWithBuiltIn = qa.normalizeChapterTimestamps([
    { verse_key: '36:1', timestamp_from: 4200, timestamp_to: 8800 },
    { verse_key: '36:2', timestamp_from: 8800, timestamp_to: 14100 }
  ], 36);
  const planBuiltIn = plain(qa.getSurahOpeningPlan(36, 1, tsWithBuiltIn, true));
  assert.equal(planBuiltIn.mode, 'builtin-basmalah');
  assert.equal(planBuiltIn.playBasmalahPreroll, false, 'Built-in Basmalah must NOT double-play pre-roll');
  assert.equal(planBuiltIn.hasBuiltInBasmalah, true);
  assert.equal(planBuiltIn.surahStartSec, 0);

  // Case B: Omitted Surah Basmalah (timestamp_from < 1500ms, e.g. 0ms on qdc/*/murattal/*.mp3) -> auto-plays Qari Basmalah pre-roll before Ayah 1
  const tsWithoutBuiltIn = qa.normalizeChapterTimestamps([
    { verse_key: '36:1', timestamp_from: 0, timestamp_to: 4620 },
    { verse_key: '36:2', timestamp_from: 4620, timestamp_to: 9450 }
  ], 36);
  const planPreroll = plain(qa.getSurahOpeningPlan(36, 1, tsWithoutBuiltIn, true));
  assert.equal(planPreroll.mode, 'preroll-basmalah');
  assert.equal(planPreroll.playBasmalahPreroll, true, 'Missing built-in Basmalah must trigger Qari Basmalah pre-roll');
  assert.equal(planPreroll.hasBuiltInBasmalah, false);
  assert.equal(planPreroll.surahStartSec, 0);

  // Short leading silence (<1500ms) also triggers pre-roll and seeks cleanly to timestamp_from / 1000 after pre-roll
  const tsShortLead = qa.normalizeChapterTimestamps([
    { verse_key: '2:1', timestamp_from: 400, timestamp_to: 4100 }
  ], 2);
  const planShortLead = plain(qa.getSurahOpeningPlan(2, 1, tsShortLead, true));
  assert.equal(planShortLead.playBasmalahPreroll, true);
  assert.equal(planShortLead.surahStartSec, 0.4);

  // Surah 9 (At-Tawbah): skips Basmalah for ALL Qaris regardless of timestamp_from
  const tsTawbahBuiltIn = qa.normalizeChapterTimestamps([{ verse_key: '9:1', timestamp_from: 2000, timestamp_to: 12000 }], 9);
  const tsTawbahZero    = qa.normalizeChapterTimestamps([{ verse_key: '9:1', timestamp_from: 0, timestamp_to: 15100 }], 9);
  assert.equal(qa.getSurahOpeningPlan(9, 1, tsTawbahBuiltIn, true).playBasmalahPreroll, false);
  assert.equal(qa.getSurahOpeningPlan(9, 1, tsTawbahBuiltIn, true).hasBuiltInBasmalah, false);
  assert.equal(qa.getSurahOpeningPlan(9, 1, tsTawbahBuiltIn, true).surahStartSec, 2);
  assert.equal(qa.getSurahOpeningPlan(9, 1, tsTawbahZero, true).playBasmalahPreroll, false);
  assert.equal(qa.getSurahOpeningPlan(9, 1, tsTawbahZero, false).playBasmalahPreroll, false);

  // Surah 1 (Al-Fatihah): starts directly at 0s with no extra pre-roll
  const planFatihah = plain(qa.getSurahOpeningPlan(1, 1, qa.normalizeChapterTimestamps([{ verse_key: '1:1', timestamp_from: 0, timestamp_to: 3500 }], 1), true));
  assert.equal(planFatihah.playBasmalahPreroll, false);
  assert.equal(planFatihah.surahStartSec, 0);

  // Mid-Surah start (ayah > 1): skips Basmalah and seeks directly
  const planMid = plain(qa.getSurahOpeningPlan(36, 2, tsWithoutBuiltIn, true));
  assert.equal(planMid.playBasmalahPreroll, false);
  assert.equal(planMid.surahStartSec, 4.62);
});

test('Full-screen tablet PWA config, portrait/landscape 2-page RTL Mushaf spread, and multi-column tablet app grids', () => {
  // 1. manifest.json standalone + orientation: any
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));
  assert.equal(manifest.display, 'standalone', 'manifest.json must keep display: standalone');
  assert.equal(manifest.orientation, 'any', 'manifest.json must allow orientation: any for tablets');

  // 2. Every HTML page includes viewport-fit=cover + Apple/Android full-screen PWA meta tags
  const htmlFiles = fs.readdirSync(ROOT).filter(f => f.endsWith('.html'));
  assert.ok(htmlFiles.length >= 13, 'Expected all HTML pages in repo root');
  htmlFiles.forEach((f) => {
    const html = fs.readFileSync(path.join(ROOT, f), 'utf8');
    assert.ok(/name=["']viewport["'][^>]*viewport-fit=cover/i.test(html), `${f} must include viewport-fit=cover`);
    assert.ok(/name=["']apple-mobile-web-app-capable["'][^>]*content=["']yes["']/i.test(html), `${f} must include apple-mobile-web-app-capable`);
    assert.ok(/name=["']mobile-web-app-capable["'][^>]*content=["']yes["']/i.test(html), `${f} must include mobile-web-app-capable`);
  });

  // 3. CSS checks: safe-area insets, tablet portrait Mushaf framing, 2-page RTL spread, and tablet app grids
  const quranCss = fs.readFileSync(path.join(ROOT, 'css/quran.css'), 'utf8');
  assert.ok(quranCss.includes('env(safe-area-inset-left') && quranCss.includes('env(safe-area-inset-right'), 'css/quran.css must apply horizontal safe-area insets');
  assert.ok(quranCss.includes('@media (min-width: 600px) and (orientation: portrait)'), 'css/quran.css must style tablet portrait Mushaf');
  assert.ok(quranCss.includes('max-width: min(680px, 90vw)'), 'Tablet portrait Mushaf must center book page cleanly');
  assert.ok(quranCss.includes('@media (min-width: 900px) and (orientation: landscape)'), 'css/quran.css must style tablet landscape 2-page Mushaf spread');
  assert.ok(quranCss.includes('grid-template-columns: 1fr 1fr') && quranCss.includes('.mushaf-spread-spine'), 'Landscape spread must render side-by-side 2-page grid with center spine');

  const styleCss = fs.readFileSync(path.join(ROOT, 'css/style.css'), 'utf8');
  assert.ok(styleCss.includes('env(safe-area-inset-left') && styleCss.includes('env(safe-area-inset-right'), 'css/style.css must apply horizontal safe-area insets');
  assert.ok(styleCss.includes('@media (min-width: 768px)') && styleCss.includes('@media (min-width: 1024px)'), 'css/style.css must define 768px and 1024px tablet breakpoints');
  assert.ok(styleCss.includes('repeat(auto-fit, minmax(280px, 1fr))'), 'Tablet dashboard/student lists must use responsive multi-column grids');
  assert.ok(styleCss.includes('max-width: 1120px'), 'Large tablet containers must scale up to 1120px');
  assert.ok(styleCss.includes('.live-exam-main') && styleCss.includes('minmax(0, 1.15fr) minmax(0, 0.85fr)'), 'Live Exam page must use side-by-side layout on tablet landscape');

  // 4. Runtime verification of 2-page RTL spread helpers in js/quran.js
  const store = new Map();
  const noopEl = () => ({
    style: { removeProperty() {}, setProperty() {} },
    dataset: {},
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    addEventListener() {},
    removeEventListener() {},
    setAttribute() {},
    querySelector() { return null; },
    querySelectorAll() { return []; },
    options: []
  });
  let mockWidth = 1024;
  let mockHeight = 768;
  const ctx = {
    URL, Intl, Date, Math, JSON, Object, Array, Number, String, Boolean, Set, Map, Promise,
    Error, TypeError, RegExp, parseInt, parseFloat, isNaN, encodeURIComponent, console, Response,
    escapeHtml: (s) => String(s == null ? '' : s),
    get innerWidth() { return mockWidth; },
    get innerHeight() { return mockHeight; },
    matchMedia: (q) => ({ matches: q.includes('900px') && q.includes('landscape') ? (mockWidth >= 900 && mockWidth > mockHeight) : false }),
    localStorage: {
      getItem(k) { return store.has(k) ? store.get(k) : null; },
      setItem(k, v) { store.set(k, String(v)); },
      removeItem(k) { store.delete(k); }
    },
    navigator: { onLine: true },
    performance: { now: () => 0 },
    requestAnimationFrame: () => 1,
    cancelAnimationFrame: () => {},
    setTimeout: () => 1,
    clearTimeout: () => {},
    Audio: function MockAudio() {
      this.playbackRate = 1;
      this.addEventListener = () => {};
      this.pause = () => {};
      this.removeAttribute = () => {};
      this.play = () => Promise.resolve();
    },
    fetch: async () => ({ ok: false, status: 404 }),
    document: {
      body: { dataset: { activeTab: 'quran' } },
      documentElement: { dir: 'rtl', scrollHeight: 0, scrollTop: 0 },
      visibilityState: 'hidden',
      getElementById: () => noopEl(),
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener: () => {}
    },
    addEventListener: () => {},
    removeEventListener: () => {}
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;

  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'js/quran.js'), 'utf8'), ctx);
  const spread = ctx.window.TahfidhQuranSpread;
  const plain = (v) => JSON.parse(JSON.stringify(v));

  assert.equal(spread.isMushafSpreadMode(), true, '1024x768 landscape must activate 2-page Mushaf spread');
  assert.deepEqual(plain(spread.getSpreadPages(1)), { rightPage: 1, leftPage: 2 }, 'Page 1 opens spread (1 right, 2 left)');
  assert.deepEqual(plain(spread.getSpreadPages(2)), { rightPage: 1, leftPage: 2 }, 'Page 2 normalizes to spread (1 right, 2 left)');
  assert.deepEqual(plain(spread.getSpreadPages(440)), { rightPage: 439, leftPage: 440 }, 'Page 440 opens spread (439 right, 440 left)');
  assert.deepEqual(plain(spread.getSpreadPages(604)), { rightPage: 603, leftPage: 604 }, 'Page 604 opens final spread (603 right, 604 left)');
  assert.deepEqual(plain(spread.getVisiblePages(440)), [439, 440]);

  const spreadHtml = spread.buildSpreadHtml(439, 440);
  assert.ok(spreadHtml.includes('class="mushaf-spread"') && spreadHtml.includes('dir="rtl"'), 'buildSpreadHtml must emit RTL .mushaf-spread');
  assert.ok(spreadHtml.indexOf('mushaf-spread-right" data-page="439"') < spreadHtml.indexOf('mushaf-spread-left" data-page="440"'), 'Odd page 439 must be rendered first (right in RTL) before even page 440 (left)');

  // Tablet portrait & mobile portrait must stay single-page
  mockWidth = 768; mockHeight = 1024;
  assert.equal(spread.isMushafSpreadMode(), false, '768x1024 tablet portrait must use single-page book mode');
  assert.deepEqual(plain(spread.getVisiblePages(440)), [440]);

  mockWidth = 390; mockHeight = 844;
  assert.equal(spread.isMushafSpreadMode(), false, '390x844 mobile phone must stay single-page mode');
});

test('End-to-end Quran Mushaf page shifting (buttons, swipe, keyboard, jumps, boundaries) works accurately on Mobile Portrait, Tablet Portrait, and Tablet Landscape 2-Page Spread', async () => {
  const realVerses = JSON.parse(fs.readFileSync(path.join(ROOT, 'kfgqpc_hafs_smart_data/hafs_smart_v8.json'), 'utf8'));
  const store = new Map();
  const makeEl = (id) => {
    const classes = new Set();
    const listeners = new Map();
    const el = {
      id,
      _html: '',
      _children: [],
      dataset: {},
      style: {
        transform: '',
        transition: '',
        display: '',
        removeProperty() {},
        setProperty() {}
      },
      textContent: '',
      disabled: false,
      clientWidth: 390,
      clientHeight: 740,
      offsetWidth: 390,
      scrollTop: 0,
      scrollHeight: 740,
      options: [],
      get innerHTML() { return this._html; },
      set innerHTML(v) {
        this._html = String(v || '');
        this._children = this._html.trim() ? [{ _html: this._html, classList: { add() {}, remove() {} }, addEventListener() {} }] : [];
      },
      get firstElementChild() { return this._children[0] || null; },
      replaceChildren(node) {
        this._children = node ? [node] : [];
        this._html = node ? (node._html || '') : '';
      },
      classList: {
        add(...cs) { cs.forEach(c => classes.add(c)); },
        remove(...cs) { cs.forEach(c => classes.delete(c)); },
        toggle(c, force) {
          const on = force === undefined ? !classes.has(c) : Boolean(force);
          if (on) classes.add(c); else classes.delete(c);
          return on;
        },
        contains(c) { return classes.has(c); }
      },
      addEventListener(type, fn) {
        if (!listeners.has(type)) listeners.set(type, []);
        listeners.get(type).push(fn);
      },
      removeEventListener(type, fn) {
        const arr = listeners.get(type);
        if (!arr) return;
        const i = arr.indexOf(fn);
        if (i >= 0) arr.splice(i, 1);
      },
      dispatch(type, ev) {
        const arr = (listeners.get(type) || []).slice();
        arr.forEach(fn => fn(ev));
      },
      setAttribute() {},
      closest() { return null; },
      querySelector() { return null; },
      querySelectorAll() { return []; }
    };
    return el;
  };

  const els = new Map();
  [
    'tab-quran', 'mushafScroll', 'mushafViewport', 'mushafTrack',
    'mushafPaneNext', 'mushafPage', 'mushafPanePrev', 'loadingState',
    'pageNum', 'btnPrev', 'btnNext', 'ovSurahName', 'ovPageMeta',
    'mushafScrollFade', 'quranTopOverlay', 'quranBottomOverlay', 'quranMoreMenu',
    'ayahActionPopover', 'ayahPopBookmarkBtn', 'ayahPopPlayBtn'
  ].forEach(id => els.set(id, makeEl(id)));

  const docListeners = new Map();
  const winListeners = new Map();
  let mockWidth = 390;
  let mockHeight = 844;
  const ctx = {
    URL, Intl, Date, Math, JSON, Object, Array, Number, String, Boolean, Set, Map, Promise,
    Error, TypeError, RegExp, parseInt, parseFloat, isNaN, encodeURIComponent, console, Response,
    escapeHtml: (s) => String(s == null ? '' : s),
    get innerWidth() { return mockWidth; },
    get innerHeight() { return mockHeight; },
    pageYOffset: 0,
    scrollTo: () => {},
    matchMedia: (q) => ({ matches: q.includes('900px') && q.includes('landscape') ? (mockWidth >= 900 && mockWidth > mockHeight) : false }),
    localStorage: {
      getItem(k) { return store.has(k) ? store.get(k) : null; },
      setItem(k, v) { store.set(k, String(v)); },
      removeItem(k) { store.delete(k); }
    },
    navigator: { onLine: true },
    performance: { now: () => Date.now() },
    requestAnimationFrame: (cb) => { cb(); return 1; },
    cancelAnimationFrame: () => {},
    setTimeout: (cb) => { cb(); return 1; },
    clearTimeout: () => {},
    Audio: function MockAudio() {
      this.playbackRate = 1;
      this.addEventListener = () => {};
      this.pause = () => {};
      this.removeAttribute = () => {};
      this.play = () => Promise.resolve();
    },
    fetch: async (url) => {
      if (String(url).includes('hafs_smart_v8.json')) {
        return { ok: true, async json() { return realVerses; } };
      }
      return { ok: false, status: 404 };
    },
    document: {
      body: { dataset: { activeTab: 'quran' } },
      documentElement: { dir: 'rtl', scrollHeight: 0, scrollTop: 0 },
      visibilityState: 'visible',
      getElementById: (id) => els.get(id) || null,
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener: (type, fn) => {
        if (!docListeners.has(type)) docListeners.set(type, []);
        docListeners.get(type).push(fn);
      }
    },
    addEventListener: (type, fn) => {
      if (!winListeners.has(type)) winListeners.set(type, []);
      winListeners.get(type).push(fn);
    },
    removeEventListener: () => {}
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;

  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'js/quran.js'), 'utf8'), ctx);
  await new Promise(r => setImmediate(r));

  const sp = ctx.window.TahfidhQuranSpread;
  const pageNumEl = els.get('pageNum');
  const btnPrev   = els.get('btnPrev');
  const btnNext   = els.get('btnNext');
  const scrollEl  = els.get('mushafScroll');
  const pagePane  = els.get('mushafPage');
  const trackEl   = els.get('mushafTrack');

  const swipe = (dx) => {
    scrollEl.dispatch('touchstart', { touches: [{ clientX: 200, clientY: 300 }], target: pagePane });
    scrollEl.dispatch('touchmove',  { touches: [{ clientX: 200 + dx, clientY: 302 }], target: pagePane });
    scrollEl.dispatch('touchend',   { changedTouches: [{ clientX: 200 + dx, clientY: 302 }], target: pagePane });
  };
  const key = (k) => (docListeners.get('keydown') || []).forEach(fn => fn({ key: k, target: null }));

  // ── 1. Mobile Portrait (390x844): 1-page shifts ──
  assert.equal(sp.getCurrentPage(), 1);
  assert.equal(pageNumEl.textContent, '1');
  assert.equal(btnPrev.disabled, true);
  assert.equal(btnNext.disabled, false);

  sp.goNextPage();
  assert.equal(sp.getCurrentPage(), 2, 'Mobile goNextPage must advance 1 -> 2');
  assert.equal(trackEl.style.transform, 'translate3d(-100%, 0, 0)', 'Track must reset to center after turn');

  swipe(+120); // RTL left-to-right drag = Next page
  assert.equal(sp.getCurrentPage(), 3, 'Mobile RTL swipe right (+dx) must advance 2 -> 3');

  swipe(-120); // RTL right-to-left drag = Prev page
  assert.equal(sp.getCurrentPage(), 2, 'Mobile RTL swipe left (-dx) must go back 3 -> 2');

  key('ArrowRight');
  assert.equal(sp.getCurrentPage(), 3, 'Keyboard ArrowRight advances 2 -> 3');
  key('ArrowLeft');
  assert.equal(sp.getCurrentPage(), 2, 'Keyboard ArrowLeft returns 3 -> 2');

  sp.goPage(604, 'fade');
  assert.equal(sp.getCurrentPage(), 604);
  assert.equal(btnNext.disabled, true);
  sp.goNextPage();
  assert.equal(sp.getCurrentPage(), 604, 'Cannot shift past Page 604');
  swipe(+120);
  assert.equal(sp.getCurrentPage(), 604, 'Swipe next at Page 604 stays on 604');

  // ── 2. Tablet Portrait (768x1024): 1-page centered book shifts ──
  mockWidth = 768; mockHeight = 1024;
  (winListeners.get('resize') || []).forEach(fn => fn());
  sp.goPage(1, 'fade');
  assert.equal(sp.isMushafSpreadMode(), false);
  sp.goNextPage();
  assert.equal(sp.getCurrentPage(), 2, 'Tablet Portrait advances 1 page per turn');
  sp.goPrevPage();
  assert.equal(sp.getCurrentPage(), 1);

  // ── 3. Tablet Landscape (1024x768): 2-page RTL spread shifts ──
  mockWidth = 1024; mockHeight = 768;
  (winListeners.get('orientationchange') || []).forEach(fn => fn());
  assert.equal(sp.isMushafSpreadMode(), true);
  assert.equal(sp.getCurrentPage(), 1);
  assert.equal(pageNumEl.textContent, '1–2');
  assert.equal(btnPrev.disabled, true);
  assert.ok(pagePane.innerHTML.includes('mushaf-spread-right" data-page="1"') && pagePane.innerHTML.includes('mushaf-spread-left" data-page="2"'));

  sp.goNextPage();
  assert.equal(sp.getCurrentPage(), 3, 'Landscape goNextPage must advance spread 1–2 -> 3–4');
  assert.equal(pageNumEl.textContent, '3–4');

  swipe(+140);
  assert.equal(sp.getCurrentPage(), 5, 'Landscape RTL swipe right must advance spread 3–4 -> 5–6');
  assert.equal(pageNumEl.textContent, '5–6');

  swipe(-140);
  assert.equal(sp.getCurrentPage(), 3, 'Landscape RTL swipe left must go back 5–6 -> 3–4');
  assert.equal(pageNumEl.textContent, '3–4');

  // Direct jump to even page 440 (Surah Ya-Sin) opens spread 439–440 without accidentally skipping to 441
  sp.goPage(440, 'fade');
  assert.equal(sp.getCurrentPage(), 439);
  assert.equal(pageNumEl.textContent, '439–440');
  assert.ok(pagePane.innerHTML.includes('mushaf-spread-right" data-page="439"') && pagePane.innerHTML.includes('mushaf-spread-left" data-page="440"'));

  // Direct jump to Page 2 while on 1–2 stays on spread 1–2 (no accidental skip to 3–4)
  sp.goPage(1, 'fade');
  sp.goPage(2);
  assert.equal(sp.getCurrentPage(), 1);
  assert.equal(pageNumEl.textContent, '1–2');

  // Final spread 603–604 clamps safely
  sp.goPage(604, 'fade');
  assert.equal(sp.getCurrentPage(), 603);
  assert.equal(pageNumEl.textContent, '603–604');
  assert.equal(btnNext.disabled, true);
  sp.goNextPage();
  assert.equal(sp.getCurrentPage(), 603, 'Cannot shift past final spread 603–604');
  sp.goPrevPage();
  assert.equal(sp.getCurrentPage(), 601, 'Prev from 603–604 returns to 601–602');
  assert.equal(pageNumEl.textContent, '601–602');
});

test('Google Play Store (TWA / PWA) readiness: manifest, exact square & maskable icons, .well-known/assetlinks.json, SW bypass, HTTPS, privacy policy, and Android Back dismissal', () => {
  // 1. Manifest completeness & CMYK-calibrated theme colors
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));
  assert.equal(manifest.id, '/', 'manifest.json must define explicit id');
  assert.ok(manifest.name && manifest.short_name && manifest.description, 'manifest.json must include name, short_name, and description');
  assert.equal(manifest.start_url, '/index.html');
  assert.equal(manifest.scope, '/');
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.orientation, 'any');
  assert.equal(manifest.background_color, '#132B47');
  assert.equal(manifest.theme_color, '#132B47');

  // Verify every declared PNG icon exists on disk and matches exact square pixel dimensions
  const pngIcons = (manifest.icons || []).filter(ic => ic.type === 'image/png');
  assert.ok(pngIcons.some(ic => ic.sizes === '192x192' && ic.purpose === 'any'), 'Must declare 192x192 any icon');
  assert.ok(pngIcons.some(ic => ic.sizes === '512x512' && ic.purpose === 'any'), 'Must declare 512x512 any icon');
  assert.ok(pngIcons.some(ic => ic.sizes === '512x512' && ic.purpose === 'maskable' && ic.src.includes('maskable')), 'Must declare dedicated safe-zone 512x512 maskable icon');
  pngIcons.forEach((ic) => {
    const abs = path.join(ROOT, ic.src);
    assert.ok(fs.existsSync(abs), `Icon ${ic.src} must exist on disk`);
    const buf = fs.readFileSync(abs);
    assert.equal(buf.toString('hex', 0, 8), '89504e470d0a1a0a', `${ic.src} must be valid PNG`);
    const actualDims = `${buf.readUInt32BE(16)}x${buf.readUInt32BE(20)}`;
    assert.equal(actualDims, ic.sizes, `Icon ${ic.src} dimensions (${actualDims}) must exactly match declared ${ic.sizes}`);
  });

  // 2. Digital Asset Links (.well-known/assetlinks.json) + SW NETWORK_ONLY bypass + Express & Vercel serving
  const assetLinksPath = path.join(ROOT, '.well-known/assetlinks.json');
  assert.ok(fs.existsSync(assetLinksPath), '.well-known/assetlinks.json must exist');
  const assetLinks = JSON.parse(fs.readFileSync(assetLinksPath, 'utf8'));
  assert.ok(Array.isArray(assetLinks) && assetLinks.length >= 1);
  assert.ok(assetLinks[0].relation.includes('delegate_permission/common.handle_all_urls'));
  assert.equal(assetLinks[0].target.namespace, 'android_app');
  assert.ok(assetLinks[0].target.package_name && Array.isArray(assetLinks[0].target.sha256_cert_fingerprints));

  const swJs = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  assert.ok(swJs.includes("'/.well-known/'"), 'sw.js NETWORK_ONLY must exclude /.well-known/ from interception');
  assert.ok(swJs.includes("const AUDIO_CACHE_NAME = 'tahfidh-quran-audio-v1'"), 'sw.js must preserve tahfidh-quran-audio-v1');
  // Every PRECACHE and OPTIONAL asset in sw.js must exist on disk
  ['PRECACHE', 'OPTIONAL'].forEach((listName) => {
    const m = swJs.match(new RegExp(`const ${listName}\\s*=\\s*\\[([\\s\\S]*?)\\];`));
    assert.ok(m, `sw.js must define ${listName}`);
    const entries = Array.from(m[1].matchAll(/'([^']+)'/g)).map(x => x[1]);
    entries.forEach((rel) => {
      assert.ok(fs.existsSync(path.join(ROOT, rel)), `sw.js ${listName} entry ${rel} must exist on disk`);
    });
  });

  const appJs = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
  const vercelJson = fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8');
  assert.ok(appJs.includes("'/.well-known/assetlinks.json'"), 'app.js must serve /.well-known/assetlinks.json');
  assert.ok(vercelJson.includes('.well-known/assetlinks.json'), 'vercel.json must bundle and serve /.well-known/assetlinks.json');

  // 3. Privacy Policy linked in settings.html and documents local storage + Quran audio providers
  const privacyHtml = fs.readFileSync(path.join(ROOT, 'privacy.html'), 'utf8');
  const settingsHtml = fs.readFileSync(path.join(ROOT, 'settings.html'), 'utf8');
  assert.ok(settingsHtml.includes('privacy.html'), 'settings.html must link to privacy.html');
  assert.ok(privacyHtml.includes('api.quran.com') && privacyHtml.includes('download.quranicaudio.com') && privacyHtml.includes('localStorage'), 'privacy.html must accurately document local storage and Quran audio providers');

  // 4. Zero insecure http:// URLs in app HTML/JS/CSS
  const walk = (dir, out = []) => {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      if (ent.name === 'node_modules' || ent.name === '.git' || ent.name === 'tests') continue;
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) walk(full, out);
      else if (/\.(html|js|css)$/i.test(ent.name)) out.push(full);
    }
    return out;
  };
  walk(ROOT).forEach((file) => {
    const txt = fs.readFileSync(file, 'utf8');
    const matches = (txt.match(/http:\/\/[^\s'"<>)]+/gi) || [])
      .filter(u => !u.includes('w3.org') && !u.includes('localhost') && !u.includes('127.0.0.1') && !u.includes('example.com'));
    assert.equal(matches.length, 0, `Insecure http:// URL found in ${path.relative(ROOT, file)}: ${matches.join(', ')}`);
  });

  // 5. Android Back-button overlay dismissal helper & >=44px touch targets
  const uiJs = fs.readFileSync(path.join(ROOT, 'js/ui.js'), 'utf8');
  const navJs = fs.readFileSync(path.join(ROOT, 'js/nav.js'), 'utf8');
  assert.ok(uiJs.includes('function handleAndroidBackOverlay()') && uiJs.includes('function dismissTopOverlay()'), 'js/ui.js must handle Android Back dismissal for modals/menus/popovers');
  assert.ok(navJs.includes('handleAndroidBackOverlay()'), 'js/nav.js popstate must defer to handleAndroidBackOverlay() first');

  const styleCss = fs.readFileSync(path.join(ROOT, 'css/style.css'), 'utf8');
  const quranCss = fs.readFileSync(path.join(ROOT, 'css/quran.css'), 'utf8');
  assert.ok(styleCss.includes('min-width: 44px;') && styleCss.includes('height: 44px;'), 'css/style.css must enforce >= 44px touch targets');
  assert.ok(quranCss.includes('width: 44px;') && quranCss.includes('height: 44px;'), 'css/quran.css must enforce >= 44px touch targets');
});
