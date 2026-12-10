const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');

function loadI18nContext(customIntl) {
  const store = new Map();
  const localStorage = {
    getItem(k) { return store.has(k) ? store.get(k) : null; },
    setItem(k, v) { store.set(k, String(v)); },
    removeItem(k) { store.delete(k); }
  };

  const noopEl = {
    lang: 'ar',
    dir: 'rtl',
    style: {},
    classList: { add() {}, remove() {}, toggle() {} },
    setAttribute() {}
  };

  const document = {
    documentElement: noopEl,
    body: { style: {}, classList: { add() {}, remove() {} }, setAttribute() {} },
    querySelectorAll: () => []
  };

  const ctx = {
    Intl: customIntl || Intl,
    Date, Math, JSON, Object, Array, Number, String, Boolean, Set, Map,
    Error, TypeError, RegExp, parseInt, console, localStorage, document
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;

  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'js/i18n.js'), 'utf8'), ctx);
  return { ctx, localStorage };
}

const GREGORIAN_MONTHS_RE = /\b(January|February|March|April|May|June|July|August|September|October|November|December)\b/i;

test('formatHijriDate outputs genuine Hijri month names (never Gregorian like July) in both en and ar', () => {
  const { ctx } = loadI18nContext();

  // 2026-12-10 is 1 Rajab 1448 AH (month 7 — must say Rajab, NEVER July)
  const rajabEn = ctx.formatHijriDate('2026-12-10', { lang: 'en', includeWeekday: true });
  const rajabAr = ctx.formatHijriDate('2026-12-10', { lang: 'ar', includeWeekday: true });
  assert.match(rajabEn, /Rajab/);
  assert.match(rajabEn, /1448 AH/);
  assert.doesNotMatch(rajabEn, GREGORIAN_MONTHS_RE);
  assert.match(rajabAr, /رجب/);
  assert.match(rajabAr, /1448 هـ/);

  // Ramadan 1448 (February 2027)
  const ramadanEn = ctx.formatHijriDate('2027-02-15', { lang: 'en' });
  const ramadanAr = ctx.formatHijriDate('2027-02-15', { lang: 'ar' });
  assert.match(ramadanEn, /Ramadan/);
  assert.doesNotMatch(ramadanEn, GREGORIAN_MONTHS_RE);
  assert.match(ramadanAr, /رمضان/);

  // Dhu al-Hijjah 1448 (May 2027)
  const hajjEn = ctx.formatHijriDate('2027-05-15', { lang: 'en', monthOnly: true });
  const hajjAr = ctx.formatHijriDate('2027-05-15', { lang: 'ar', monthOnly: true });
  assert.equal(hajjEn, 'Dhu al-Hijjah 1448 AH');
  assert.equal(hajjAr, 'ذو الحجة 1448 هـ');

  // Verify every month 1..12 maps deterministically in both languages
  const expectedEn = [
    'Muharram', 'Safar', "Rabi' al-Awwal", "Rabi' al-Thani",
    'Jumada al-Ula', 'Jumada al-Akhirah', 'Rajab', "Sha'ban",
    'Ramadan', 'Shawwal', "Dhu al-Qi'dah", 'Dhu al-Hijjah'
  ];
  const expectedAr = [
    'محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر',
    'جمادى الأولى', 'جمادى الآخرة', 'رجب', 'شعبان',
    'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'
  ];
  for (let m = 1; m <= 12; m++) {
    assert.equal(ctx.getHijriMonthName(m, 'en'), expectedEn[m - 1]);
    assert.equal(ctx.getHijriMonthName(m, 'ar'), expectedAr[m - 1]);
  }
});

test('formatHijriDate falls back cleanly to Hijri math when Intl lacks Islamic calendar support', () => {
  const brokenIntl = {
    DateTimeFormat: function () {
      return {
        resolvedOptions: () => ({ calendar: 'gregory' }),
        formatToParts: () => [
          { type: 'month', value: '12' },
          { type: 'day', value: '10' },
          { type: 'year', value: '2026' }
        ]
      };
    }
  };

  const { ctx } = loadI18nContext(brokenIntl);
  const parts = ctx.getHijriDateParts('2026-12-10');
  assert.ok(parts.year >= 1440 && parts.year <= 1460, `Expected Hijri year, got ${parts.year}`);
  assert.ok(parts.month >= 1 && parts.month <= 12);

  const enStr = ctx.formatHijriDate('2026-12-10', { lang: 'en' });
  const arStr = ctx.formatHijriDate('2026-12-10', { lang: 'ar' });
  assert.doesNotMatch(enStr, GREGORIAN_MONTHS_RE);
  assert.match(enStr, /1448 AH/);
  assert.match(arStr, /1448 هـ/);
});
