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
    Error, TypeError, RegExp, parseInt, parseFloat, isNaN, encodeURIComponent, console, localStorage,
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
