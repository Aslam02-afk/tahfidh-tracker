const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');

const ALL_HTML = [
  'index.html', 'class.html', 'class-settings.html', 'holidays.html',
  'teacher-absence.html', 'record.html', 'live-exam.html', 'add-class.html',
  'add-student.html', 'student-detail.html', 'fees.html', 'settings.html',
  'quran.html', 'contact.html', 'privacy.html'
];

test('Phase 2 (AI-01/AI-02): refined 2s intro screen preserved, zero typewriter/dots/sparkles/zap', () => {
  const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const styleCss = fs.readFileSync(path.join(ROOT, 'css/style.css'), 'utf8');
  const settingsHtml = fs.readFileSync(path.join(ROOT, 'settings.html'), 'utf8');
  const homeJs = fs.readFileSync(path.join(ROOT, 'js/home.js'), 'utf8');

  assert.ok(indexHtml.includes('id="splashScreen"'), 'index.html must keep refined #splashScreen intro');
  assert.ok(indexHtml.includes("sessionStorage.setItem('tt_intro_shown', '1')"), 'intro must play once per session via tt_intro_shown');
  assert.ok(indexHtml.includes('Developed and operated by Al Hudaa Islamic Program'), 'intro must include standardized EN attribution');
  assert.ok(indexHtml.includes('تطوير وتشغيل برنامج الهدى الإسلامي'), 'intro must include standardized AR attribution');
  assert.equal(indexHtml.includes('أهلاً بك في متتبع التحفيظ'), false, 'intro must not hardcode Arabic-only welcome copy');
  assert.equal(indexHtml.includes('splash-loader'), false, 'pulsing dot loader must be removed');
  assert.equal(styleCss.includes('typingAnim'), false, 'typewriter keyframe must be removed');
  assert.equal(styleCss.includes('blinkCursor'), false, 'blinking cursor keyframe must be removed');

  assert.ok(settingsHtml.includes('data-tt-icon="check-circle"'), 'thankYouModal must use check-circle icon');
  assert.equal(settingsHtml.includes('data-tt-icon="sparkles"'), false, 'thankYouModal must not use sparkles');
  assert.equal(homeJs.includes("ttIcon('zap'"), false, '#watermark must not use zap icon');
  assert.ok(homeJs.includes('Al Hudaa Islamic Program') && homeJs.includes('برنامج الهدى الإسلامي'), '#watermark must show official brand text');
});

test('Phase 2 (AI-03/AI-06): zero inline <style> blocks in HTML and zero UI gradients in style.css', () => {
  for (const file of ALL_HTML) {
    const html = fs.readFileSync(path.join(ROOT, file), 'utf8');
    assert.equal(/<style[\s>]/i.test(html), false, `${file} must not contain inline <style> blocks`);
  }

  const styleCss = fs.readFileSync(path.join(ROOT, 'css/style.css'), 'utf8');
  assert.equal(/linear-gradient|radial-gradient/i.test(styleCss), false, 'css/style.css must have zero gradient declarations');
  assert.equal(styleCss.includes('.tt-pin-keypad'), false, 'dead 4-digit PIN keypad CSS must be deleted');
  assert.equal(styleCss.includes('#FF5C77'), false, 'retired #FF5C77 must be replaced by --female token');

  const quranCss = fs.readFileSync(path.join(ROOT, 'css/quran.css'), 'utf8');
  const quranGrads = (quranCss.match(/linear-gradient|radial-gradient/gi) || []).length;
  assert.equal(quranGrads, 2, 'css/quran.css must keep ONLY the 2 .mushaf-spread-spine book-binding gradients');
});

test('Phase 2 (UF-06): zero <img src="icons/..."> UI icons in HTML and JS (only surah-frame.svg Mushaf frame allowed)', () => {
  for (const file of ALL_HTML) {
    const html = fs.readFileSync(path.join(ROOT, file), 'utf8');
    assert.equal(/<img[^>]+src=["']icons\//i.test(html), false, `${file} must not render <img src="icons/..."> UI icons`);
  }

  const jsDir = path.join(ROOT, 'js');
  const jsFiles = fs.readdirSync(jsDir).filter(f => f.endsWith('.js'));
  for (const file of jsFiles) {
    const src = fs.readFileSync(path.join(jsDir, file), 'utf8');
    const matches = src.match(/(?<![a-zA-Z0-9_-])icons\/[^'"`<>]+/gi) || [];
    const nonMushaf = matches.filter(m => !m.toLowerCase().includes('surah-frame.svg') && !m.toLowerCase().includes('surah-'));
    assert.deepEqual(nonMushaf, [], `js/${file} must not reference legacy UI icon files: ${nonMushaf.join(', ')}`);
  }
});

test('Phase 2 (AI-05): solid accent-bar themes replace wallpapers and map legacy IDs safely while preserving themes/ on disk', () => {
  const uiJs = fs.readFileSync(path.join(ROOT, 'js/ui.js'), 'utf8');
  const homeJs = fs.readFileSync(path.join(ROOT, 'js/home.js'), 'utf8');
  const settingsHtml = fs.readFileSync(path.join(ROOT, 'settings.html'), 'utf8');
  const addClassHtml = fs.readFileSync(path.join(ROOT, 'add-class.html'), 'utf8');

  assert.equal(uiJs.includes('themes/'), false, 'js/ui.js must not reference themes/ wallpaper files');
  assert.equal(homeJs.includes('themes/'), false, 'js/home.js must not reference themes/ wallpaper files');
  assert.equal(settingsHtml.includes('themes/'), false, 'settings.html must not reference themes/ wallpaper files');
  assert.equal(addClassHtml.includes('themes/'), false, 'add-class.html must not reference themes/ wallpaper files');

  // Verify static themes/ files remain untouched on disk
  assert.ok(fs.existsSync(path.join(ROOT, 'themes', 'green_theme.png')), 'static themes/green_theme.png must remain on disk');

  // Execute normalizeThemeId in a lightweight sandbox
  const fnMatch = uiJs.match(/function normalizeThemeId\([\s\S]*?\n\}/);
  assert.ok(fnMatch, 'normalizeThemeId must exist in js/ui.js');
  const ctx = {};
  vm.runInNewContext(fnMatch[0], ctx);
  assert.equal(ctx.normalizeThemeId('green'), 'sage');
  assert.equal(ctx.normalizeThemeId('themes/green_theme.png'), 'sage');
  assert.equal(ctx.normalizeThemeId('pink'), 'rose');
  assert.equal(ctx.normalizeThemeId('themes/Pink_theme.png'), 'rose');
  assert.equal(ctx.normalizeThemeId('purple'), 'slate');
  assert.equal(ctx.normalizeThemeId('puple'), 'slate');
  assert.equal(ctx.normalizeThemeId('themes/puple_theme.png'), 'slate');
  assert.equal(ctx.normalizeThemeId('navy'), 'navy');
  assert.equal(ctx.normalizeThemeId('none'), 'none');
  assert.equal(ctx.normalizeThemeId(''), 'none');
});

test('Phase 2 (UF-09): official brand spelling standardized across app UI & docs', () => {
  const filesToCheck = [
    ...ALL_HTML,
    'js/i18n.js', 'js/ui.js', 'js/home.js', 'js/app-lock.js',
    'docs/DOCUMENTATION_STANDARDS.md', 'README.md'
  ];
  for (const rel of filesToCheck) {
    const content = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    const stripped = content.replace(/markazalhudaa143@gmail\.com/gi, '');
    assert.equal(/Alhudaa Program|AL HUDAA Program|Al Hudaa Program(?!\s)/i.test(stripped), false,
      `${rel} must use standardized "Al Hudaa Islamic Program"`);
  }

  const i18nSrc = fs.readFileSync(path.join(ROOT, 'js/i18n.js'), 'utf8');
  assert.ok(i18nSrc.includes("tahfidh: 'الحفظ', murajaah: 'المراجعة'"), 'Arabic tahfidh/murajaah labels must not contain parenthetical Latin');
  assert.ok(i18nSrc.includes("we\\'d love to hear from you."), 'EN contactUsDesc must fix grammatical typo');
});

test('Phase 2 (UF-10/UF-11): settings.html uses semantic links/buttons and add-student.html uses .btn-danger-soft', () => {
  const settingsHtml = fs.readFileSync(path.join(ROOT, 'settings.html'), 'utf8');
  assert.equal(/<section[^>]+onclick=/i.test(settingsHtml), false, 'settings.html must have zero clickable <section onclick> rows');
  assert.ok(/<a\s+href="holidays\.html\?from=settings"[^>]+id="classHolidaysRow"/.test(settingsHtml), 'classHolidaysRow must be an <a> link');
  assert.ok(/<a\s+href="teacher-absence\.html\?from=settings"[^>]+id="teacherAbsenceRow"/.test(settingsHtml), 'teacherAbsenceRow must be an <a> link');
  assert.ok(/<a\s+href="privacy\.html"[^>]+id="privacyPolicyRow"/.test(settingsHtml), 'privacyPolicyRow must be an <a> link');
  assert.ok(/<button\s+type="button"[^>]+id="rate"/.test(settingsHtml), 'rate row must be a <button type="button">');

  const addStudentHtml = fs.readFileSync(path.join(ROOT, 'add-student.html'), 'utf8');
  assert.ok(addStudentHtml.includes('id="studentPhotoClearBtn" class="btn btn-danger-soft"'), 'studentPhotoClearBtn must use .btn-danger-soft');
  assert.equal(addStudentHtml.includes('#FEE2E2'), false, 'studentPhotoClearBtn must not hardcode light-only #FEE2E2');
});

test('Phase 2 (Reports & Protected Invariants): period/gender/zero-attendance closing, zero emojis in fees.js, sw.js v145', () => {
  const reportsSrc = fs.readFileSync(path.join(ROOT, 'js/reports.js'), 'utf8');
  assert.equal(reportsSrc.includes('cdnjs'), false, 'js/reports.js must remain 100% offline with zero cdnjs');

  const fnMatch = reportsSrc.match(/function _buildReportIntroAndClosing\([\s\S]*?\n\}/);
  assert.ok(fnMatch, '_buildReportIntroAndClosing must exist in js/reports.js');
  const ctx = {};
  vm.runInNewContext(fnMatch[0], ctx);

  const absentWeekEn = ctx._buildReportIntroAndClosing(false, false, { studentGender: 'male' }, false);
  assert.ok(absentWeekEn.closing.includes('upcoming sessions'), '0-activity EN report must not praise effort');
  const activeMonthFemAr = ctx._buildReportIntroAndClosing(true, true, { studentGender: 'female' }, true);
  assert.ok(activeMonthFemAr.intro.includes('التقرير الشهري') && activeMonthFemAr.intro.includes('للطالبة'));
  assert.ok(activeMonthFemAr.closing.includes('حفظها'));

  const feesSrc = fs.readFileSync(path.join(ROOT, 'js/fees.js'), 'utf8');
  assert.equal(/[\u{1F300}-\u{1FAFF}]/u.test(feesSrc), false, 'js/fees.js must contain zero emojis');
  assert.ok(feesSrc.includes('TahfidhGenderTerms'), 'js/fees.js must preserve TahfidhGenderTerms');
  assert.ok(feesSrc.includes('normalizePaymentMethod'), 'js/fees.js must preserve Wallet/stcpay compatibility');

  const swSrc = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  assert.ok(swSrc.includes("const CACHE = 'tahfidh-v147'"), 'sw.js must be bumped to tahfidh-v147');
  assert.ok(swSrc.includes("const AUDIO_CACHE_NAME = 'tahfidh-quran-audio-v1'"), 'sw.js must preserve audio cache name');
});

test('Pre-Push Hotfix: zero undefined CSS custom properties, original Quran icon restored, and splash attribution guaranteed', () => {
  const defined = new Set();
  for (const cssFile of ['css/style.css', 'css/quran.css', 'css/doc-print.css']) {
    const content = fs.readFileSync(path.join(ROOT, cssFile), 'utf8');
    (content.match(/--[a-zA-Z0-9_-]+(?=\s*:)/g) || []).forEach(v => defined.add(v));
  }
  const filesToScan = [
    ...ALL_HTML,
    'css/style.css', 'css/quran.css', 'css/doc-print.css',
    ...fs.readdirSync(path.join(ROOT, 'js')).filter(f => f.endsWith('.js')).map(f => 'js/' + f)
  ];
  const undefinedNoFallback = [];
  for (const rel of filesToScan) {
    const content = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    for (const m of content.matchAll(/var\(\s*(--[a-zA-Z0-9_-]+)(\s*,[^)]+)?\)/g)) {
      if (!defined.has(m[1]) && !m[2]) {
        undefinedNoFallback.push(`${rel}: ${m[1]}`);
      }
    }
  }
  assert.deepEqual(undefinedNoFallback, [], 'No file may reference an undefined CSS var() without fallback');

  const quranCss = fs.readFileSync(path.join(ROOT, 'css/quran.css'), 'utf8');
  assert.equal(quranCss.includes('--grad-navy-'), false, 'css/quran.css must not reference removed --grad-navy-* variables');
  assert.ok(quranCss.includes('background: var(--brand-navy, #132B47);'), 'quran header/modals must use solid --brand-navy');

  // Original Quran icon artwork restored verbatim in js/icons.js and wired to nav, home, add-class
  const iconsJs = fs.readFileSync(path.join(ROOT, 'js/icons.js'), 'utf8');
  const origSvg = fs.readFileSync(path.join(ROOT, 'icons', 'Quran icon.svg'), 'utf8');
  const origPathMatch = origSvg.match(/\bd="([^"]+)"/);
  assert.ok(origPathMatch && iconsJs.includes(origPathMatch[1]), 'js/icons.js quran icon must preserve exact verbatim path from icons/Quran icon.svg');
  assert.ok(fs.readFileSync(path.join(ROOT, 'js/nav.js'), 'utf8').includes("ttIcon('quran'"), 'nav.js must use original quran icon');
  assert.ok(fs.readFileSync(path.join(ROOT, 'js/home.js'), 'utf8').includes("ttIcon('quran'"), 'home.js must use original quran icon');
  assert.ok(fs.readFileSync(path.join(ROOT, 'add-class.html'), 'utf8').includes('data-tt-icon="quran"'), 'add-class.html must use original quran icon');

  // Splash attribution synchronously hydrated, high contrast, Arabic-safe clip-path typing reveal
  const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const styleCss = fs.readFileSync(path.join(ROOT, 'css/style.css'), 'utf8');
  assert.ok(indexHtml.includes('id="introAttribution" data-i18n="ownedByAlhudaa"'), 'splashScreen must include #introAttribution with ownedByAlhudaa');
  assert.ok(indexHtml.includes('class="tt-intro-attribution splash-dev"'), 'splashScreen attribution must carry .splash-dev class');
  assert.ok(styleCss.includes('ttSplashRevealLtr') && styleCss.includes('ttSplashRevealRtl'), 'css/style.css must define LTR & RTL clip-path typing reveal keyframes');
  assert.ok(styleCss.includes('border-inline-start: 5px solid var(--class-accent) !important;'), 'class card themes must use 5px logical-start solid accent bar');
});
