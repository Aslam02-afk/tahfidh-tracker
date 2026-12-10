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

test('TahfidhPinLock hashes 4-digit PINs with salted SHA-256 (never plaintext) and verifies correctly', async () => {
  const { ctx, localStorage } = loadClientContext();
  const pinLock = ctx.TahfidhPinLock;

  assert.equal(pinLock.isValidPinFormat('4829'), true);
  assert.equal(pinLock.isValidPinFormat('123'), false);
  assert.equal(pinLock.isValidPinFormat('12345'), false);
  assert.equal(pinLock.isValidPinFormat('12a4'), false);

  // Rejects invalid PIN format
  const badSet = await pinLock.setPin('12');
  assert.equal(badSet.ok, false);
  assert.equal(pinLock.isEnabled(), false);

  // Enables valid 4-digit PIN and stores only salted SHA-256 hash
  const okSet = await pinLock.setPin('4829');
  assert.equal(okSet.ok, true);
  assert.equal(pinLock.isEnabled(), true);

  const rawStored = localStorage.getItem('tahfidh_app_pin_v1');
  assert.ok(rawStored);
  assert.equal(rawStored.includes('4829'), false, 'Plaintext PIN must NEVER be stored');
  const parsed = JSON.parse(rawStored);
  assert.match(parsed.salt, /^[0-9a-f]{32}$/);
  assert.match(parsed.hash, /^[0-9a-f]{64}$/);

  // Distinct salts yield distinct hashes for the same PIN
  const otherHash = await pinLock.hashPin('4829', pinLock.generateSalt());
  assert.notEqual(otherHash, parsed.hash);

  // Verification passes for right PIN and fails for wrong PIN
  assert.equal(await pinLock.verifyPin('4829'), true);
  assert.equal(await pinLock.verifyPin('0000'), false);
  assert.equal(await pinLock.verifyPin('482'), false);

  // Disabling requires the correct current PIN
  const wrongDisable = await pinLock.disablePin('0000');
  assert.equal(wrongDisable.ok, false);
  assert.equal(pinLock.isEnabled(), true);

  const okDisable = await pinLock.disablePin('4829');
  assert.equal(okDisable.ok, true);
  assert.equal(pinLock.isEnabled(), false);
});
