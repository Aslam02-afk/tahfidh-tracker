const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');

function createStorageMock() {
  const map = new Map();
  return {
    _map: map,
    getItem(k) { return map.has(k) ? map.get(k) : null; },
    setItem(k, v) { map.set(k, String(v)); },
    removeItem(k) { map.delete(k); }
  };
}

function createFakeIndexedDB() {
  const stores = new Map();
  return {
    _stores: stores,
    open(name) {
      const req = {};
      queueMicrotask(() => {
        const db = {
          objectStoreNames: {
            contains: (n) => stores.has(n)
          },
          createObjectStore(n) {
            if (!stores.has(n)) stores.set(n, new Map());
            return {};
          },
          transaction(n) {
            const storeMap = stores.get(n) || new Map();
            stores.set(n, storeMap);
            const tx = {};
            tx.objectStore = () => ({
              put(val) {
                storeMap.set(val.id, val);
                queueMicrotask(() => { if (tx.oncomplete) tx.oncomplete(); });
                return {};
              },
              get(id) {
                const r = {};
                queueMicrotask(() => {
                  r.result = storeMap.get(id);
                  if (r.onsuccess) r.onsuccess();
                });
                return r;
              },
              getAll() {
                const r = {};
                queueMicrotask(() => {
                  r.result = Array.from(storeMap.values());
                  if (r.onsuccess) r.onsuccess();
                });
                return r;
              },
              delete(id) {
                storeMap.delete(id);
                queueMicrotask(() => { if (tx.oncomplete) tx.oncomplete(); });
                return {};
              },
              clear() {
                storeMap.clear();
                queueMicrotask(() => { if (tx.oncomplete) tx.oncomplete(); });
                return {};
              }
            });
            return tx;
          }
        };
        if (req.onupgradeneeded) req.onupgradeneeded({ target: { result: db } });
        if (req.onsuccess) req.onsuccess({ target: { result: db } });
      });
      return req;
    }
  };
}

function loadClientContext() {
  const localStorage = createStorageMock();
  const sessionStorage = createStorageMock();
  const fakeIdb = createFakeIndexedDB();

  const ctx = {
    URL,
    Intl,
    Date,
    Math,
    JSON,
    Object,
    Array,
    Number,
    String,
    Boolean,
    Set,
    Map,
    Promise,
    Error,
    TypeError,
    RegExp,
    Uint8Array,
    TextEncoder,
    parseInt,
    encodeURIComponent,
    console,
    crypto: globalThis.crypto,
    indexedDB: fakeIdb,
    localStorage,
    sessionStorage,
    setTimeout: () => 1,
    clearTimeout: () => {},
    setInterval: () => 1,
    clearInterval: () => {},
    location: { origin: 'https://tahfidh.example', hostname: 'localhost', pathname: '/index.html', search: '', reload() {} },
    navigator: { onLine: true },
    document: {
      readyState: 'complete',
      documentElement: { classList: { add() {}, toggle() {}, contains() { return false; } } },
      body: { style: {}, appendChild() {} },
      visibilityState: 'visible',
      createElement: () => ({
        id: '',
        className: '',
        textContent: '',
        innerHTML: '',
        style: {},
        classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
        setAttribute() {},
        addEventListener() {},
        querySelector: () => null,
        querySelectorAll: () => []
      }),
      getElementById: () => null,
      querySelectorAll: () => [],
      addEventListener: () => {}
    },
    addEventListener: () => {},
    getLang: () => 'en'
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;

  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'js/photo-store.js'), 'utf8'), ctx);
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'js/db.js'), 'utf8'), ctx);
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'js/ui.js'), 'utf8'), ctx);

  return { ctx, localStorage, sessionStorage, fakeIdb };
}

test('migrateDb upgrades legacy unversioned DB to current schemaVersion (v2) without losing data', () => {
  const { ctx, localStorage } = loadClientContext();

  const legacyDb = {
    halaqah: [{ id: 'c1', name: 'Al-Fajr', teacher: 'Ustadh Ali', feesEnabled: true, feePeriod: 'monthly' }],
    students: [{
      id: 's1',
      classId: 'c1',
      name: 'Bilal',
      feeStartMonth: '2026-01',
      feeAmount: 100,
      feePayments: [{ id: 'p1', amount: 100, months: ['2026-01'] }]
    }],
    records: [{ studentId: 's1', classId: 'c1', date: '2026-12-09', attendance: 'present', tahfidhEnabled: true }]
  };

  // Automatic migration on dbLoad()
  localStorage.setItem('tahfidh_tracker_db', JSON.stringify(legacyDb));
  const loaded = JSON.parse(JSON.stringify(ctx.dbLoad()));
  assert.equal(loaded.schemaVersion, 2);
  assert.equal(loaded.halaqah.length, 1);
  assert.deepEqual(loaded.halaqah[0].holidays, []);
  assert.equal(loaded.students[0].name, 'Bilal');
  assert.equal(loaded.students[0].feePayments.length, 1);
  assert.deepEqual(loaded.students[0].attendance, {});
  assert.deepEqual(loaded.students[0].exams, []);
  assert.deepEqual(loaded.students[0].lessons, []);
  assert.equal(loaded.records.length, 1);

  // Automatic migration on importDB()
  const importedOk = ctx.importDB(JSON.stringify(legacyDb));
  assert.equal(importedOk, true);
  const persisted = JSON.parse(localStorage.getItem('tahfidh_tracker_db'));
  assert.equal(persisted.schemaVersion, 2);

  // Never downgrades a future schemaVersion
  const futureDb = Object.assign({}, legacyDb, { schemaVersion: 99, customFutureField: 'keep-me' });
  const untouched = ctx.migrateDb(futureDb);
  assert.equal(untouched.schemaVersion, 99);
  assert.equal(untouched.customFutureField, 'keep-me');
});

test('TahfidhPhotoStore offloads inline student photos to IndexedDB and inlines them on export', async () => {
  const { ctx, localStorage, fakeIdb } = loadClientContext();
  const sampleBase64 = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/';

  localStorage.setItem('tahfidh_tracker_db', JSON.stringify({
    schemaVersion: 1,
    halaqah: [{ id: 'c1', name: 'Class 1', teacherPhoto: sampleBase64, holidays: [] }],
    students: [{ id: 's1', classId: 'c1', name: 'Amina', studentPhoto: sampleBase64, attendance: {}, feePayments: [] }],
    records: []
  }));

  const migRes = await ctx.TahfidhPhotoStore.migrateInlinePhotosFromDb();
  assert.equal(migRes.migrated, 2);

  // localStorage now holds compact idb: refs instead of base64 blobs
  const savedDb = JSON.parse(localStorage.getItem('tahfidh_tracker_db'));
  assert.equal(savedDb.students[0].studentPhoto, 'idb:student:s1');
  assert.equal(savedDb.halaqah[0].teacherPhoto, 'idb:class:c1');
  assert.equal(fakeIdb._stores.get('photos').size, 2);

  // Synchronous cache & safePhotoUrl resolve the idb: reference cleanly
  assert.equal(ctx.safePhotoUrl('idb:student:s1'), sampleBase64);

  // Backward-compatible export inlines full base64 data URLs back
  const exported = await ctx.TahfidhPhotoStore.inlinePhotosForExport(savedDb);
  assert.equal(exported.students[0].studentPhoto, sampleBase64);
  assert.equal(exported.halaqah[0].teacherPhoto, sampleBase64);
});

test('Device-Passcode-Only App Lock uses WebAuthn platform userVerification, 60s background timeout, and stale-credential recovery', async () => {
  const { ctx, localStorage, sessionStorage } = loadClientContext();
  ctx.Buffer = Buffer;

  let platformAvailable = false;
  let createCalls = [];
  let getCalls = [];
  let getBehavior = 'ok';
  let createBehavior = 'ok';

  ctx.PublicKeyCredential = {
    isUserVerifyingPlatformAuthenticatorAvailable: async () => platformAvailable
  };
  ctx.navigator.credentials = {
    create: async (opts) => {
      createCalls.push(opts);
      if (createBehavior === 'cancel') {
        const e = new Error('User cancelled');
        e.name = 'NotAllowedError';
        throw e;
      }
      return { rawId: new Uint8Array([10, 20, 30, 40, createCalls.length]).buffer };
    },
    get: async (opts) => {
      getCalls.push(opts);
      if (getBehavior === 'stale') {
        const e = new Error('Credential invalidated after OS biometric change');
        e.name = 'InvalidStateError';
        throw e;
      }
      if (getBehavior === 'cancel') {
        const e = new Error('User cancelled');
        e.name = 'NotAllowedError';
        throw e;
      }
      return { id: 'ok-assertion' };
    }
  };

  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'js/app-lock.js'), 'utf8'), ctx);
  const appLock = ctx.TahfidhAppLock;

  // OFF by default
  assert.equal(appLock.isEnabled(), false);
  assert.equal(appLock.isSessionUnlocked(), false);

  // When device has no platform passcode/biometrics, stays OFF with 'unavailable'
  const unavailRes = await appLock.enableAppLock();
  assert.equal(unavailRes.ok, false);
  assert.equal(unavailRes.reason, 'unavailable');
  assert.equal(appLock.isEnabled(), false);

  // When platform authenticator is available, enables strictly via platform userVerification: 'required'
  platformAvailable = true;
  const enRes = await appLock.enableAppLock();
  assert.equal(enRes.ok, true);
  assert.equal(appLock.isEnabled(), true);
  assert.equal(localStorage.getItem('appLockEnabled'), '1');
  assert.equal(sessionStorage.getItem('tahfidh_unlocked'), '1');
  assert.equal(createCalls.length, 1);
  assert.equal(createCalls[0].publicKey.authenticatorSelection.authenticatorAttachment, 'platform');
  assert.equal(createCalls[0].publicKey.authenticatorSelection.userVerification, 'required');

  // Backgrounding for <= 60s keeps session unlocked
  const t0 = 1_700_000_000_000;
  appLock.handleVisibilityChange('hidden', t0);
  const shortReturn = appLock.handleVisibilityChange('visible', t0 + 30_000);
  assert.equal(shortReturn.locked, false);
  assert.equal(sessionStorage.getItem('tahfidh_unlocked'), '1');

  // Backgrounding for > 60s clears tahfidh_unlocked and re-locks
  appLock.handleVisibilityChange('hidden', t0 + 40_000);
  const longReturn = appLock.handleVisibilityChange('visible', t0 + 105_000);
  assert.equal(longReturn.locked, true);
  assert.equal(sessionStorage.getItem('tahfidh_unlocked'), null);

  // Stale credential after OS biometric change automatically falls back to fresh credentials.create()
  getBehavior = 'stale';
  const recovered = await appLock.verifyDeviceLock();
  assert.equal(recovered.ok, true);
  assert.equal(recovered.method, 're-registered');
  assert.equal(getCalls.length, 1);
  assert.equal(getCalls[0].publicKey.userVerification, 'required');
  assert.equal(createCalls.length, 2);

  // Disabling requires phone verification first: cancelled verification keeps App Lock ON
  getBehavior = 'cancel';
  const cancelDisable = await appLock.disableAppLock();
  assert.equal(cancelDisable.ok, false);
  assert.equal(appLock.isEnabled(), true);

  // Successful verification disables App Lock cleanly
  getBehavior = 'ok';
  const okDisable = await appLock.disableAppLock();
  assert.equal(okDisable.ok, true);
  assert.equal(appLock.isEnabled(), false);
  assert.equal(localStorage.getItem('appLockEnabled'), '0');
});

test('Settings UI fixes: explicit vector rating stars, Terms icon, collapsed Contact row, zero custom PIN pad, and app-lock.js loaded on all app pages', () => {
  const settingsHtml = fs.readFileSync(path.join(ROOT, 'settings.html'), 'utf8');
  const navJs = fs.readFileSync(path.join(ROOT, 'js/nav.js'), 'utf8');

  // 5 vector SVG star buttons in #starContainer (via unified js/icons.js library)
  const starMatches = settingsHtml.match(/class="tt-star"[\s\S]*?(?:data-tt-icon="star"|<svg[^>]*viewBox="0 0 24 24")/g) || [];
  assert.equal(starMatches.length, 5, 'settings.html must render 5 vector SVG star buttons');

  // Terms of Use row has vector shield icon inside .settings-row-icon-badge
  assert.ok(settingsHtml.includes('id="privacyPolicyRow"'), 'settings.html must have #privacyPolicyRow');
  assert.ok(
    settingsHtml.includes('id="privacyPolicyRow"') && /id="privacyPolicyRow"[\s\S]{0,400}(?:data-tt-icon="shield"|M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z)/.test(settingsHtml),
    'Terms of Use row must include vector shield icon'
  );

  // Contact row is collapsed by default
  assert.ok(settingsHtml.includes('id="contactRowTrigger"') && settingsHtml.includes('aria-expanded="false"'));
  assert.ok(settingsHtml.includes('id="contactExpandBody"') && settingsHtml.includes('style="display:none;" hidden'));

  // Zero custom in-app PIN pad or password modal
  assert.ok(!settingsHtml.includes('id="pinSetupModal"'), 'settings.html must not contain a custom PIN setup modal');
  assert.ok(settingsHtml.includes('id="appLockToggle"'), 'settings.html must expose #appLockToggle');

  // Dynamic tab mounting hydrates icons cleanly
  assert.ok(navJs.includes('hydrateIcons(adopted)'), 'nav.js must hydrate icons when mounting tab views');

  // All required app pages load js/app-lock.js
  for (const page of ['index.html', 'class.html', 'record.html', 'live-exam.html', 'student-detail.html', 'fees.html', 'quran.html', 'settings.html']) {
    const html = fs.readFileSync(path.join(ROOT, page), 'utf8');
    assert.ok(html.includes('src="js/app-lock.js"'), `${page} must load js/app-lock.js`);
  }
});
