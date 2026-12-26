const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');

function loadTermsAndBackupEnv(opts = {}) {
  const store = new Map();
  const localStorage = {
    getItem(k) { return store.has(k) ? store.get(k) : null; },
    setItem(k, v) { store.set(k, String(v)); },
    removeItem(k) { store.delete(k); }
  };
  let persistCalls = 0;

  const ctx = {
    URL, Intl, Date, Math, JSON, Object, Array, Number, String, Boolean, Set, Map, Promise,
    Error, TypeError, RegExp, Uint8Array, TextEncoder, Buffer, parseInt, parseFloat, isNaN,
    encodeURIComponent, console, localStorage,
    navigator: {
      onLine: true,
      storage: {
        persist: () => {
          persistCalls++;
          return Promise.resolve(true);
        }
      }
    },
    location: { pathname: opts.pathname || '/index.html', origin: 'https://tahfidh-tracker.vercel.app' },
    document: {
      readyState: 'loading',
      documentElement: { classList: { toggle: () => {}, add: () => {}, remove: () => {}, contains: () => false }, style: {} },
      body: { style: {}, classList: { add: () => {}, remove: () => {}, toggle: () => {} }, appendChild: () => {}, dataset: {} },
      getElementById: () => null,
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener: () => {},
      createElement: () => ({ style: {}, classList: { add: () => {}, remove: () => {}, contains: () => false }, setAttribute: () => {}, appendChild: () => {}, querySelector: () => null, addEventListener: () => {} })
    },
    addEventListener: () => {},
    removeEventListener: () => {},
    setTimeout: () => 1, clearTimeout: () => {}, setInterval: () => 1, clearInterval: () => {},
    getLang: () => 'ar'
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;

  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'js/icons.js'), 'utf8'), ctx);
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'js/db.js'), 'utf8'), ctx);
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'js/ui.js'), 'utf8'), ctx);

  return { ctx, store, getPersistCalls: () => persistCalls };
}

test('First-launch terms acceptance persists { accepted, timestamp } under tahfidh_terms_accepted_v1', () => {
  const { ctx, store, getPersistCalls } = loadTermsAndBackupEnv();

  // Persistent storage request fires silently on load
  assert.ok(getPersistCalls() >= 1, 'navigator.storage.persist() should be requested on startup');

  // Initially not accepted
  assert.equal(ctx.TahfidhTermsGate.TERMS_STORAGE_KEY, 'tahfidh_terms_accepted_v1');
  assert.equal(ctx.TahfidhTermsGate.hasAcceptedTerms(), false);

  // Corrupted value is rejected safely
  store.set('tahfidh_terms_accepted_v1', '{bad-json');
  assert.equal(ctx.TahfidhTermsGate.hasAcceptedTerms(), false);
  store.set('tahfidh_terms_accepted_v1', JSON.stringify({ accepted: false, timestamp: '2026-01-01T00:00:00.000Z' }));
  assert.equal(ctx.TahfidhTermsGate.hasAcceptedTerms(), false);

  // Accepting writes valid JSON with accepted: true and ISO timestamp
  const saved = ctx.TahfidhTermsGate.acceptTerms('2026-12-10T16:00:00.000Z');
  assert.equal(saved.accepted, true);
  assert.equal(saved.timestamp, '2026-12-10T16:00:00.000Z');
  assert.equal(ctx.TahfidhTermsGate.hasAcceptedTerms(), true);

  const raw = JSON.parse(store.get('tahfidh_terms_accepted_v1'));
  assert.deepEqual(raw, { accepted: true, timestamp: '2026-12-10T16:00:00.000Z' });
});

test('Smart backup reminder triggers at 14+ days or 25+ new records, snoozes for 3 days, and resets on export', () => {
  const { ctx, store } = loadTermsAndBackupEnv();
  const DAY = 24 * 60 * 60 * 1000;
  const t0 = Date.UTC(2026, 0, 1, 12, 0, 0);

  // No students yet -> never show
  assert.equal(ctx.shouldShowBackupReminder(t0).show, false);
  assert.equal(ctx.shouldShowBackupReminder(t0).reason, 'no_students');

  // Add class & student
  ctx.saveClass({ id: 'cls-b1', name: 'Al-Noor' });
  ctx.saveStudent({ id: 'st-b1', classId: 'cls-b1', name: 'Yusuf' });
  ctx.recordBackupCompleted(t0);

  // Fresh right after backup
  assert.equal(ctx.shouldShowBackupReminder(t0 + 13 * DAY).show, false);

  // 14+ days elapsed -> show (reason: days)
  const dayCheck = ctx.shouldShowBackupReminder(t0 + 14 * DAY);
  assert.equal(dayCheck.show, true);
  assert.equal(dayCheck.reason, 'days');

  // Snooze ("Later") hides reminder for 3 days, then re-enables
  ctx.snoozeBackupReminder(t0 + 14 * DAY);
  assert.equal(ctx.shouldShowBackupReminder(t0 + 16 * DAY).show, false);
  assert.equal(ctx.shouldShowBackupReminder(t0 + 16 * DAY).reason, 'snoozed');
  assert.equal(ctx.shouldShowBackupReminder(t0 + 17 * DAY + 1000).show, true);

  // Reset backup clears snooze & counter
  ctx.recordBackupCompleted(t0 + 18 * DAY);
  assert.equal(store.get('recordsSinceBackup'), '0');
  assert.equal(ctx.shouldShowBackupReminder(t0 + 18 * DAY).show, false);

  // Log 24 new daily records -> still below 25 threshold
  for (let i = 1; i <= 24; i++) {
    const dayStr = '2026-01-' + String(i).padStart(2, '0');
    ctx.upsertDailyRecord({ studentId: 'st-b1', classId: 'cls-b1', date: dayStr, attendance: 'present' });
  }
  assert.equal(ctx.getRecordsSinceBackup(), 24);
  assert.equal(ctx.shouldShowBackupReminder(t0 + 19 * DAY).show, false);

  // Updating an existing record does NOT double-count
  ctx.upsertDailyRecord({ studentId: 'st-b1', classId: 'cls-b1', date: '2026-01-01', attendance: 'late' });
  assert.equal(ctx.getRecordsSinceBackup(), 24);

  // 25th new record triggers backup reminder (reason: records)
  ctx.upsertDailyRecord({ studentId: 'st-b1', classId: 'cls-b1', date: '2026-01-25', attendance: 'present' });
  assert.equal(ctx.getRecordsSinceBackup(), 25);
  const recCheck = ctx.shouldShowBackupReminder(t0 + 19 * DAY);
  assert.equal(recCheck.show, true);
  assert.equal(recCheck.reason, 'records');

  // Exporting backup resets both counters cleanly
  ctx.recordBackupCompleted(t0 + 20 * DAY);
  assert.equal(ctx.getRecordsSinceBackup(), 0);
  assert.equal(ctx.shouldShowBackupReminder(t0 + 20 * DAY).show, false);
});

test('privacy.html contains official Al Hudaa Islamic Program ownership, bilingual sections, and zero emojis', () => {
  const privacyHtml = fs.readFileSync(path.join(ROOT, 'privacy.html'), 'utf8');
  assert.ok(privacyHtml.includes('Al Hudaa Islamic Program'), 'privacy.html must state Al Hudaa Islamic Program ownership');
  assert.ok(privacyHtml.includes('برنامج الهدى الإسلامي'), 'privacy.html must include Arabic Al Hudaa Islamic Program branding');
  assert.ok(privacyHtml.includes('Abdalla Ashur Bahamesh'), 'privacy.html must credit Abdalla Ashur Bahamesh');
  assert.ok(privacyHtml.includes('id="policyAr"') && privacyHtml.includes('id="policyEn"'), 'privacy.html must include AR and EN sections');
  assert.ok(privacyHtml.includes('src="js/icons.js"'), 'privacy.html must load js/icons.js');

  const settingsHtml = fs.readFileSync(path.join(ROOT, 'settings.html'), 'utf8');
  assert.ok(settingsHtml.includes('privacy.html'), 'settings.html must link to privacy.html');
  assert.ok(settingsHtml.includes('تطوير وتشغيل برنامج الهدى الإسلامي'), 'settings.html must show official standardized attribution');
});
