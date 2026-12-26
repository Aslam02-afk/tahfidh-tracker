'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

function loadReportsSandbox({ lang = 'ar', db }) {
  const genderSrc = fs.readFileSync(path.join(ROOT, 'js', 'gender-terms.js'), 'utf8');
  const iconsSrc = fs.readFileSync(path.join(ROOT, 'js', 'icons.js'), 'utf8');
  const reportsSrc = fs.readFileSync(path.join(ROOT, 'js', 'reports.js'), 'utf8');

  const sandbox = {
    window: {},
    document: { getElementById: () => null, querySelectorAll: () => [], createElement: () => ({}), readyState: 'complete' },
    location: { origin: 'http://localhost:3000' },
    console,
    Date, Math, Number, String, Array, Object, Set, Map, JSON, Promise,
    getLang: () => lang,
    t: (k) => ({
      rptGreeting: lang === 'ar' ? 'السلام عليكم ورحمة الله وبركاته' : 'Assalamu Alaikum,',
      rptNoRecords: lang === 'ar' ? 'لا توجد سجلات' : 'No records',
      rptNewMemorization: lang === 'ar' ? 'الحفظ الجديد:' : 'New Memorization:',
      rptRevision: lang === 'ar' ? 'المراجعة:' : 'Revision:',
      rptFrom: lang === 'ar' ? 'من' : 'From',
      rptTo: lang === 'ar' ? 'إلى' : 'to',
      rptBarakallah: lang === 'ar' ? 'بارك الله فيكم.' : 'Barakallahu feekum.',
      errors: lang === 'ar' ? 'الأخطاء' : 'Errors',
      rating: lang === 'ar' ? 'التقييم' : 'Rating',
      courseTalqin: lang === 'ar' ? 'تلقين' : 'Talqin',
      courseQaida: lang === 'ar' ? 'القاعدة' : 'Qaida',
      courseTilawah: lang === 'ar' ? 'تلاوة' : 'Tilawah',
      bookName: lang === 'ar' ? 'اسم الكتاب' : 'Book',
      fromPage: lang === 'ar' ? 'من صفحة' : 'From Page',
      toPage: lang === 'ar' ? 'إلى صفحة' : 'To Page',
      startedFrom: lang === 'ar' ? 'بدأ من' : 'Started From',
      endedAt: lang === 'ar' ? 'انتهى إلى' : 'Ended At'
    }[k] || k),
    escapeHtml: (v) => String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'),
    safePhotoUrl: () => '',
    localDateStr: () => '2026-12-30',
    toLocaleDigits: (v) => String(v),
    dbLoad: () => db,
    getClassWeekendDays: () => [],
    getHolidayForDate: () => null,
    getHolidayRangesInPeriod: () => [],
    getTeacherAbsencesInPeriod: () => [],
    getStudentExams: () => []
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;

  vm.runInNewContext(genderSrc, sandbox);
  vm.runInNewContext(iconsSrc, sandbox);
  vm.runInNewContext(reportsSrc, sandbox);
  return sandbox;
}

function loadFeesSandbox({ lang = 'ar' }) {
  const genderSrc = fs.readFileSync(path.join(ROOT, 'js', 'gender-terms.js'), 'utf8');
  const feesSrc = fs.readFileSync(path.join(ROOT, 'js', 'fees.js'), 'utf8');

  const sandbox = {
    window: {},
    document: { getElementById: () => null, referrer: '' },
    location: { href: '' },
    console,
    Date, Math, Number, String, Array, Object, Set, Map, JSON,
    getQueryParam: () => null,
    qs: () => null,
    getLang: () => lang,
    t: (k) => k,
    escapeHtml: (v) => String(v == null ? '' : v),
    localMonthStr: () => '2026-12',
    getFeePeriods: (s) => [s],
    dbLoad: () => ({ halaqah: [], students: [], records: [] }),
    showToast: () => { },
    showConfirm: async () => false
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;

  vm.runInNewContext(genderSrc, sandbox);
  vm.runInNewContext(feesSrc, sandbox);
  return sandbox;
}

test('UF-01: contact.html contains zero native alert() or confirm() dialogs', () => {
  const html = fs.readFileSync(path.join(ROOT, 'contact.html'), 'utf8');
  assert.equal(/\balert\s*\(/.test(html), false, 'contact.html must not call native alert()');
  assert.equal(/\bconfirm\s*\(/.test(html), false, 'contact.html must not call native confirm()');
  assert.ok(html.includes('showToast('), 'contact.html must use showToast()');
  assert.ok(html.includes('showConfirm('), 'contact.html must use showConfirm()');
});

test('UF-05: js/reports.js has zero cdnjs URLs, zero #FF0000/pastel row floods, zero text-shadow glows, and calculates multi-page Page X of Y', () => {
  const src = fs.readFileSync(path.join(ROOT, 'js', 'reports.js'), 'utf8');
  assert.equal(src.includes('cdnjs.cloudflare.com'), false, 'js/reports.js must not reference cdnjs');
  assert.equal(src.includes('html2canvas'), false, 'js/reports.js must not depend on html2canvas');
  assert.equal(src.includes('#FF0000'), false, 'js/reports.js must not use raw #FF0000');
  assert.equal(src.includes('#FEE2E2'), false, 'js/reports.js must not flood rows with #FEE2E2');
  assert.equal(src.includes('#F3E8FF'), false, 'js/reports.js must not flood rows with #F3E8FF');
  assert.equal(src.includes('#FEFCE8'), false, 'js/reports.js must not flood rows with #FEFCE8');
  assert.equal(src.includes('text-shadow'), false, 'js/reports.js must not use text-shadow glow');
  assert.equal(src.includes('icons/star icon.svg'), false, 'js/reports.js must use inline ttIcon SVGs');
  assert.equal(src.includes('icons/comments icon.svg'), false, 'js/reports.js must use inline ttIcon SVGs');
  assert.equal(src.includes("'Page 1 of 1'"), false, 'js/reports.js must not hardcode Page 1 of 1');

  const records30 = [];
  for (let d = 1; d <= 30; d++) {
    const dd = String(d).padStart(2, '0');
    records30.push({
      id: 'r' + d,
      studentId: 's1',
      classId: 'c1',
      date: `2026-12-${dd}`,
      attendance: 'present',
      tahfidhEnabled: true,
      murajaahEnabled: true,
      tahfidh: { surahFrom: 'البقرة', ayahFrom: d, ayahTo: d + 5, errors: 1, rating: 'ممتاز' },
      murajaah: { surahFrom: 'النبأ', surahTo: 'عبس', errors: 0, rating: 'ممتاز' },
      teacherComments: 'ممتاز'
    });
  }

  const db = {
    halaqah: [{ id: 'c1', name: 'حلقة النور', teacher: 'فاطمة', teacherGender: 'female', classStudentGender: 'female' }],
    students: [{ id: 's1', classId: 'c1', name: 'مريم', gender: 'أنثى', course: 'hifdh', phone: '966500000000' }],
    records: records30
  };

  const sbAr = loadReportsSandbox({ lang: 'ar', db });
  const plan = sbAr.TahfidhReports.calculateReportPagePlan(
    Array.from({ length: 35 }, () => ({ kind: 'row', height: 60 }))
  );
  assert.ok(plan.totalPages >= 2, `Expected multi-page plan for 35 rows, got ${plan.totalPages}`);

  // Period-aware + female gender-aware Monthly report text
  const monthlyTxtAr = sbAr.TahfidhReports.buildWeeklyReportText('s1', 'c1', '2026-12-01', '2026-12-30', 'monthly');
  assert.ok(monthlyTxtAr.includes('التقرير الشهري'), 'Monthly report must label itself Monthly');
  assert.ok(monthlyTxtAr.includes('للطالبة'), 'Female student report must use للطالبة');
  assert.ok(monthlyTxtAr.includes('حفظها'), 'Female student closing must use feminine pronoun حفظها');
  assert.equal(EMOJI_RE.test(monthlyTxtAr), false, 'Report text must contain zero emojis');

  const html30 = sbAr.TahfidhReports.buildReportHTML(
    db.students[0], db.halaqah[0], records30, false, true, 'ar-SA', 'التقرير الشهري', '1–30 Dec', 'pdf', '2026-12-01', '2026-12-30'
  );
  assert.ok(html30.includes('Tahfidh Tracker | Official Documentation'));
  assert.equal(html30.includes('صفحة 1 من 1'), false, '30-day monthly HTML report must not print صفحة 1 من 1');
  assert.ok(/صفحة 1 من [2-9]/.test(html30), '30-day monthly HTML report must show calculated multi-page total');
});

test('STC Pay -> Wallet / المحفظة rename: zero user-facing STC Pay strings, zero emojis, and legacy stored keys map cleanly', () => {
  const filesToCheck = ['fees.html', 'add-class.html', 'settings.html', 'js/fees.js', 'js/i18n.js'];
  for (const rel of filesToCheck) {
    const content = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    assert.equal(/STC\s+Pay|إس\s*تي\s*سي|اس\s*تي\s*سي/i.test(content), false, `${rel} must not contain user-facing STC Pay text`);
  }

  const sbEn = loadFeesSandbox({ lang: 'en' });
  const sbAr = loadFeesSandbox({ lang: 'ar' });

  // Legacy values must still render cleanly as Wallet / المحفظة
  for (const legacyVal of ['stc', 'stcpay', 'stc_pay', 'STC Pay', 'wallet']) {
    assert.equal(sbEn.TahfidhFees.getMethodLabel(legacyVal, false), 'Wallet', `EN legacy "${legacyVal}" -> Wallet`);
    assert.equal(sbAr.TahfidhFees.getMethodLabel(legacyVal, true), 'المحفظة', `AR legacy "${legacyVal}" -> المحفظة`);
  }

  // WhatsApp receipt & reminder messages must use Wallet / المحفظة, preserve gender terms, and contain zero emojis
  const halaqah = { id: 'c1', name: 'حلقة النور', teacherGender: 'female', classStudentGender: 'female', feePeriod: 'monthly', feeCurrency: 'SAR', feeStcNumber: '0501234567' };
  const femaleStudent = { id: 's1', name: 'مريم', gender: 'أنثى', phone: '966500000001' };

  const receiptAr = sbAr.TahfidhFees.formatPaymentReceiptMessage(femaleStudent, halaqah, ['2026-12'], 200, 'stc_pay', true);
  assert.ok(receiptAr.includes('الطالبة'), 'Arabic fee receipt must respect female student gender');
  assert.ok(receiptAr.includes('المحفظة'), 'Arabic fee receipt must display المحفظة for legacy stc_pay');
  assert.equal(/STC/i.test(receiptAr), false);
  assert.equal(EMOJI_RE.test(receiptAr), false, 'Arabic fee receipt must contain zero emojis');

  const reminderEn = sbEn.TahfidhFees.formatFeeReminderMessage(femaleStudent, halaqah, { unpaidPeriods: ['2026-12'], balance: 200 }, false);
  assert.ok(reminderEn.includes('Wallet: 0501234567'), 'EN fee reminder must label feeStcNumber as Wallet:');
  assert.equal(/STC/i.test(reminderEn), false);
  assert.equal(EMOJI_RE.test(reminderEn), false, 'EN fee reminder must contain zero emojis');

  const reminderAr = sbAr.TahfidhFees.formatFeeReminderMessage(femaleStudent, halaqah, { unpaidPeriods: ['2026-12'], balance: 200 }, true);
  assert.ok(reminderAr.includes('الطالبة'), 'Arabic fee reminder must respect female student gender');
  assert.ok(reminderAr.includes('المحفظة: 0501234567'), 'AR fee reminder must label feeStcNumber as المحفظة:');
  assert.equal(/STC/i.test(reminderAr), false);
  assert.equal(EMOJI_RE.test(reminderAr), false, 'AR fee reminder must contain zero emojis');
});
