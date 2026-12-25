const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const HN = require(path.join(ROOT, 'js/holiday-notice.js'));

const EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

test('Official Holiday Notice text builder formats ar, en, and bilingual modes with all metadata and zero emojis', () => {
  const base = {
    madrasaName: 'Al-Hudaa Quran Center',
    className: 'Halaqah Abu Bakr',
    teacherName: 'Ustadh Abdullah',
    occasion: 'Eid Al-Fitr Break',
    startDate: '2026-03-19',
    endDate: '2026-03-23',
    resumeDate: '2026-03-24',
    issueDate: '2026-03-15',
    includeHijri: true,
    note: 'Please revise Juz Amma daily during the break.'
  };

  // English mode
  const enText = HN.buildOfficialNoticeText(Object.assign({}, base, { lang: 'en' }));
  assert.ok(enText.includes('OFFICIAL CLASS HOLIDAY NOTICE'), 'English heading missing');
  assert.ok(enText.includes('Al-Hudaa Quran Center'), 'English madrasa name missing');
  assert.ok(enText.includes('Class / Halaqah: Halaqah Abu Bakr'), 'English class name missing');
  assert.ok(enText.includes('Teacher: Ustadh Abdullah'), 'English teacher name missing');
  assert.ok(enText.includes('Occasion: Eid Al-Fitr Break'), 'English occasion missing');
  assert.ok(enText.includes('Holiday Starts:') && enText.includes('Holiday Ends:'), 'English start/end dates missing');
  assert.ok(enText.includes('Classes Resume:'), 'English resume date missing');
  assert.ok(enText.includes('Please revise Juz Amma daily during the break.'), 'English note missing');
  assert.ok(!enText.includes('undefined') && !enText.includes('null'), 'English text must never contain undefined/null');
  assert.equal(EMOJI_RE.test(enText), false, 'Official English text must contain zero emojis');

  // Arabic mode
  const arText = HN.buildOfficialNoticeText(Object.assign({}, base, {
    lang: 'ar',
    madrasaName: 'مركز الهدى لتحفيظ القرآن الكريم',
    className: 'حلقة أبي بكر الصديق',
    teacherName: 'الأستاذ عبدالله',
    occasion: 'إجازة عيد الفطر المبارك',
    note: 'نرجو المحافظة على المراجعة اليومية.'
  }));
  assert.ok(arText.includes('إشعار إجازة رسمي'), 'Arabic heading missing');
  assert.ok(arText.includes('مركز الهدى لتحفيظ القرآن الكريم'), 'Arabic madrasa name missing');
  assert.ok(arText.includes('الفصل / الحلقة: حلقة أبي بكر الصديق'), 'Arabic class name missing');
  assert.ok(arText.includes('المعلم: الأستاذ عبدالله'), 'Arabic teacher name missing');
  assert.equal(arText.includes('المعلم / المعلمة'), false, 'Arabic holiday notice must not contain slash-gender form');
  assert.ok(arText.includes('المناسبة: إجازة عيد الفطر المبارك'), 'Arabic occasion missing');
  assert.ok(arText.includes('بداية الإجازة:') && arText.includes('نهاية الإجازة:'), 'Arabic date range missing');
  assert.ok(arText.includes('تاريخ العودة للدراسة:'), 'Arabic resume date missing');
  assert.ok(!arText.includes('undefined') && !arText.includes('null'), 'Arabic text must never contain undefined/null');
  assert.equal(EMOJI_RE.test(arText), false, 'Official Arabic text must contain zero emojis');

  // Bilingual mode
  const biText = HN.buildOfficialNoticeText(Object.assign({}, base, { lang: 'bilingual' }));
  assert.ok(biText.includes('إشعار إجازة رسمي'), 'Bilingual mode must include Arabic section');
  assert.ok(biText.includes('OFFICIAL CLASS HOLIDAY NOTICE'), 'Bilingual mode must include English section');
  assert.ok(biText.includes('Al-Hudaa Quran Center') && biText.includes('Ustadh Abdullah'), 'Bilingual mode must include madrasa and teacher');
  assert.equal(EMOJI_RE.test(biText), false, 'Bilingual text must contain zero emojis');
});

test('Official Holiday Notice handles missing optional fields and single-day holidays without undefined or blank labels', () => {
  const minimal = HN.buildOfficialNoticeText({
    lang: 'en',
    madrasaName: '',
    className: 'Beginners Class',
    teacherName: '',
    occasion: '',
    startDate: '2026-06-10',
    endDate: '2026-06-10',
    resumeDate: '2026-06-11',
    includeHijri: false,
    note: ''
  });

  assert.ok(minimal.includes('Class / Halaqah: Beginners Class'));
  assert.ok(minimal.includes('Occasion: Scheduled Class Holiday'), 'Missing occasion must fall back cleanly');
  assert.ok(minimal.includes('Holiday Date:'), 'Single-day holiday should use single Holiday Date label');
  assert.ok(!minimal.includes('Holiday Starts:'), 'Single-day holiday should not duplicate start/end labels');
  assert.ok(!minimal.includes('Teacher: '), 'Missing teacher must omit blank Teacher label');
  assert.ok(!minimal.includes('Note: '), 'Empty note must omit blank Note label');
  assert.ok(!minimal.includes('undefined') && !minimal.includes('null'));

  const cardHtml = HN.renderOfficialNoticeCardHtml({
    lang: 'bilingual',
    madrasaName: '',
    className: 'Beginners Class',
    teacherName: '',
    startDate: '2026-06-10',
    endDate: '2026-06-10',
    resumeDate: '2026-06-11',
    note: ''
  });
  assert.ok(cardHtml.includes('hn-paper-card') && cardHtml.includes('hn-paper-frame-outer'));
  assert.ok(!cardHtml.includes('undefined') && !cardHtml.includes('null'));
  assert.equal(EMOJI_RE.test(cardHtml), false, 'Rendered official card HTML must contain zero emojis');
});

test('buildNoticeFilename generates safe PNG download names for English, Arabic, punctuation, and empty inputs', () => {
  assert.equal(HN.buildNoticeFilename('Halaqah Abu Bakr', '2026-03-19'), 'holiday-notice-halaqah-abu-bakr-2026-03-19.png');
  assert.equal(HN.buildNoticeFilename('Class #1 / Morning (A)', '2026-04-01'), 'holiday-notice-class-1-morning-a-2026-04-01.png');
  assert.equal(HN.buildNoticeFilename('حلقة الفجر', '2026-05-12'), 'holiday-notice-class-2026-05-12.png');
  assert.equal(HN.buildNoticeFilename('', '2026-05-12'), 'holiday-notice-class-2026-05-12.png');
  assert.match(HN.buildNoticeFilename('Test', 'invalid'), /^holiday-notice-test-\d{4}-\d{2}-\d{2}\.png$/);
});

test('Madrasa profile storage and post-save holiday / Send Later flow preserve saved holiday data cleanly', () => {
  const store = new Map();
  const ctx = {
    Date, Math, JSON, Object, Array, Number, String, Boolean, Set, Map, Promise,
    Error, TypeError, RegExp, parseInt, parseFloat, isNaN, console, Intl,
    localStorage: {
      getItem(k) { return store.has(k) ? store.get(k) : null; },
      setItem(k, v) { store.set(k, String(v)); },
      removeItem(k) { store.delete(k); }
    },
    setTimeout: () => 1,
    clearTimeout: () => {}
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;

  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'js/db.js'), 'utf8'), ctx);
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'js/holiday-notice.js'), 'utf8'), ctx);

  // 1. Save a class with Fri/Sat weekends and a holiday ending Thursday -> resume date must skip Fri/Sat to Sunday!
  const cls = {
    id: 'cls-holiday-1',
    name: 'Halaqah Al-Fajr',
    teacher: 'Ustadh Omar',
    weekendDays: ['fri', 'sat'],
    holidays: [
      { id: 'hol-1', startDate: '2026-03-17', endDate: '2026-03-19', label: 'Mid-Term Break' }
    ]
  };
  assert.equal(ctx.saveClass(cls), true);

  // 2. Save madrasa profile and confirm it persists without altering saved holidays
  assert.equal(ctx.saveMadrasaProfile({ name: 'Al-Hudaa Institute', logo: '' }), true);
  assert.deepEqual(JSON.parse(JSON.stringify(ctx.getMadrasaProfile())), { name: 'Al-Hudaa Institute', logo: '' });

  const reloaded = ctx.getHalaqahById('cls-holiday-1');
  assert.equal(reloaded.holidays.length, 1);
  assert.equal(reloaded.holidays[0].label, 'Mid-Term Break');

  // 2026-03-19 is Thursday; Fri 20 & Sat 21 are weekend -> resume date must be Sunday 2026-03-22
  const resume = ctx.TahfidhHolidayNotice.computeResumeDate(reloaded, reloaded.holidays[0]);
  assert.equal(resume, '2026-03-22', 'computeResumeDate must skip class weekend days to next active school day');

  // 3. Static wiring verification: post-save modal, Send Later, Send Notice on every holiday row, and Android Back support
  const csHtml = fs.readFileSync(path.join(ROOT, 'class-settings.html'), 'utf8');
  const csJs   = fs.readFileSync(path.join(ROOT, 'js/class-settings.js'), 'utf8');
  assert.ok(csHtml.includes('id="holidaySavedModal"') && csHtml.includes('class="tt-modal"'), 'Post-save confirmation modal must exist and use .tt-modal for Android Back');
  assert.ok(csHtml.includes('id="sendHolidayNoticeNowBtn"') && csHtml.includes('id="sendHolidayNoticeLaterBtn"'), 'Post-save modal must offer Send Now and Send Later');
  assert.ok(csHtml.includes('id="holidayNoticeModal"') && csHtml.includes('js/holiday-notice.js'), 'class-settings.html must include notice composer modal and script');
  assert.ok(csJs.includes('data-h-action="notice"') && csJs.includes('openHolidaySavedModal(savedHoliday)'), 'js/class-settings.js must trigger post-save popup and provide anytime Send Notice button');
  assert.ok(csJs.includes('_pendingSavedHoliday = null;') && csJs.includes('closeHolidaySavedModal();'), 'Send Later must close cleanly without touching saved holiday records');
});
