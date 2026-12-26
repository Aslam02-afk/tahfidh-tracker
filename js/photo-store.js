// js/photo-store.js — Lightweight IndexedDB media store (tahfidh_tracker_media)
// Offloads base64 student/class photos out of localStorage (~5 MB cap) while keeping
// an instant synchronous memory cache and backward-compatible JSON backup export/import.

(function initPhotoStore(globalScope) {
  const IDB_NAME    = 'tahfidh_tracker_media';
  const IDB_VERSION = 1;
  const STORE_NAME  = 'photos';
  const REF_PREFIX  = 'idb:';
  const DATA_URL_RE = /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i;

  const memCache = new Map();
  let dbPromise = null;
  let hydrationPromise = null;

  function isSupported() {
    try {
      return typeof indexedDB !== 'undefined' && indexedDB !== null;
    } catch (_) {
      return false;
    }
  }

  function isIdbRef(val) {
    return typeof val === 'string' && val.startsWith(REF_PREFIX) && val.length > REF_PREFIX.length;
  }

  function isValidDataUrl(val) {
    return typeof val === 'string' && DATA_URL_RE.test(val.trim());
  }

  function refToKey(ref) {
    return isIdbRef(ref) ? ref.slice(REF_PREFIX.length) : String(ref || '');
  }

  function makeStudentRef(studentId) {
    return REF_PREFIX + 'student:' + String(studentId || '');
  }

  function makeClassRef(classId) {
    return REF_PREFIX + 'class:' + String(classId || '');
  }

  function makeMadrasaRef() {
    return REF_PREFIX + 'madrasa:logo';
  }

  function openDb() {
    if (!isSupported()) return Promise.resolve(null);
    if (dbPromise) return dbPromise;

    dbPromise = new Promise(function (resolve) {
      try {
        const req = indexedDB.open(IDB_NAME, IDB_VERSION);
        req.onupgradeneeded = function (ev) {
          const db = ev.target.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME, { keyPath: 'id' });
          }
        };
        req.onsuccess = function (ev) {
          resolve(ev.target.result);
        };
        req.onerror = function (ev) {
          console.warn('[PhotoStore] IndexedDB open failed:', ev && ev.target && ev.target.error);
          dbPromise = null;
          resolve(null);
        };
      } catch (err) {
        console.warn('[PhotoStore] IndexedDB unavailable:', err && err.message ? err.message : err);
        dbPromise = null;
        resolve(null);
      }
    });
    return dbPromise;
  }

  async function putPhoto(key, dataUrl) {
    const cleanKey = refToKey(key);
    const cleanUrl = typeof dataUrl === 'string' ? dataUrl.trim() : '';
    if (!cleanKey || !isValidDataUrl(cleanUrl)) return false;

    memCache.set(cleanKey, cleanUrl);
    const db = await openDb();
    if (!db) return false;

    return new Promise(function (resolve) {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put({
          id: cleanKey,
          dataUrl: cleanUrl,
          updatedAt: new Date().toISOString()
        });
        tx.oncomplete = function () { resolve(true); };
        tx.onerror = function (ev) {
          console.warn('[PhotoStore] putPhoto error:', ev && ev.target && ev.target.error);
          resolve(false);
        };
      } catch (err) {
        console.warn('[PhotoStore] putPhoto threw:', err && err.message ? err.message : err);
        resolve(false);
      }
    });
  }

  async function getPhoto(refOrKey) {
    if (!refOrKey || typeof refOrKey !== 'string') return '';
    if (isValidDataUrl(refOrKey)) return refOrKey.trim();

    const cleanKey = refToKey(refOrKey);
    if (!cleanKey) return '';
    if (memCache.has(cleanKey)) return memCache.get(cleanKey);

    const db = await openDb();
    if (!db) return '';

    return new Promise(function (resolve) {
      try {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(cleanKey);
        req.onsuccess = function () {
          const rec = req.result;
          const url = rec && isValidDataUrl(rec.dataUrl) ? rec.dataUrl.trim() : '';
          if (url) memCache.set(cleanKey, url);
          resolve(url);
        };
        req.onerror = function () { resolve(''); };
      } catch (_) {
        resolve('');
      }
    });
  }

  function getPhotoSync(refOrUrl) {
    if (!refOrUrl || typeof refOrUrl !== 'string') return '';
    if (isValidDataUrl(refOrUrl)) return refOrUrl.trim();
    if (isIdbRef(refOrUrl)) {
      return memCache.get(refToKey(refOrUrl)) || '';
    }
    return '';
  }

  async function deletePhoto(refOrKey) {
    const cleanKey = refToKey(refOrKey);
    if (!cleanKey) return false;
    memCache.delete(cleanKey);

    const db = await openDb();
    if (!db) return false;

    return new Promise(function (resolve) {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(cleanKey);
        tx.oncomplete = function () { resolve(true); };
        tx.onerror = function () { resolve(false); };
      } catch (_) {
        resolve(false);
      }
    });
  }

  async function clearAll() {
    memCache.clear();
    const db = await openDb();
    if (!db) return false;

    return new Promise(function (resolve) {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).clear();
        tx.oncomplete = function () { resolve(true); };
        tx.onerror = function () { resolve(false); };
      } catch (_) {
        resolve(false);
      }
    });
  }

  function hydrateDomImages(rootEl) {
    if (typeof document === 'undefined') return;
    const scope = rootEl || document;
    const imgs = scope.querySelectorAll('img[data-photo-ref]');
    imgs.forEach(function (img) {
      const ref = img.getAttribute('data-photo-ref');
      if (!ref) return;
      const cached = getPhotoSync(ref);
      if (cached) {
        img.src = cached;
        if (img.dataset.photoStyleLoaded) {
          img.setAttribute('style', img.dataset.photoStyleLoaded);
        }
        const ph = img.parentElement && img.parentElement.querySelector('[data-photo-placeholder]');
        if (ph) ph.style.display = 'none';
        return;
      }
      getPhoto(ref).then(function (url) {
        if (!url) return;
        img.src = url;
        if (img.dataset.photoStyleLoaded) {
          img.setAttribute('style', img.dataset.photoStyleLoaded);
        }
        const ph = img.parentElement && img.parentElement.querySelector('[data-photo-placeholder]');
        if (ph) ph.style.display = 'none';
      });
    });
  }

  async function hydrateCache() {
    if (!isSupported()) return false;
    if (hydrationPromise) return hydrationPromise;

    hydrationPromise = (async function () {
      const db = await openDb();
      if (!db) return false;
      return new Promise(function (resolve) {
        try {
          const tx = db.transaction(STORE_NAME, 'readonly');
          const req = tx.objectStore(STORE_NAME).getAll();
          req.onsuccess = function () {
            const rows = Array.isArray(req.result) ? req.result : [];
            for (let i = 0; i < rows.length; i++) {
              const r = rows[i];
              if (r && r.id && isValidDataUrl(r.dataUrl)) {
                memCache.set(r.id, r.dataUrl.trim());
              }
            }
            hydrateDomImages();
            resolve(true);
          };
          req.onerror = function () { resolve(false); };
        } catch (_) {
          resolve(false);
        }
      });
    })();
    return hydrationPromise;
  }

  /**
   * Automatically moves any inline base64 student/class photos out of localStorage
   * into IndexedDB (tahfidh_tracker_media) and replaces them with lightweight idb: refs.
   */
  async function migrateInlinePhotosFromDb() {
    if (!isSupported()) return { migrated: 0 };
    if (typeof dbLoad !== 'function' || typeof dbSave !== 'function') return { migrated: 0 };

    const db = await openDb();
    if (!db) return { migrated: 0 };

    const data = dbLoad();
    let migrated = 0;

    for (let i = 0; i < data.students.length; i++) {
      const s = data.students[i];
      if (s && s.id && isValidDataUrl(s.studentPhoto)) {
        const ref = makeStudentRef(s.id);
        const saved = await putPhoto(ref, s.studentPhoto);
        if (saved) {
          s.studentPhoto = ref;
          migrated++;
        }
      }
    }

    for (let i = 0; i < data.halaqah.length; i++) {
      const h = data.halaqah[i];
      if (h && h.id && isValidDataUrl(h.teacherPhoto)) {
        const ref = makeClassRef(h.id);
        const saved = await putPhoto(ref, h.teacherPhoto);
        if (saved) {
          h.teacherPhoto = ref;
          migrated++;
        }
      }
    }

    if (data.madrasaProfile && isValidDataUrl(data.madrasaProfile.logo)) {
      const mRef = makeMadrasaRef();
      const saved = await putPhoto(mRef, data.madrasaProfile.logo);
      if (saved) {
        data.madrasaProfile.logo = mRef;
        migrated++;
      }
    }

    if (migrated > 0) {
      dbSave(data);
    }
    return { migrated: migrated };
  }

  /**
   * Resolves all idb: photo references back to inline base64 data URLs for
   * backward-compatible JSON backup exports.
   */
  async function inlinePhotosForExport(data) {
    const clone = {
      schemaVersion: data.schemaVersion || 1,
      halaqah: Array.isArray(data.halaqah) ? data.halaqah.map(function (h) { return Object.assign({}, h); }) : [],
      students: Array.isArray(data.students) ? data.students.map(function (s) { return Object.assign({}, s); }) : [],
      records: Array.isArray(data.records) ? data.records.slice() : []
    };
    if (Array.isArray(data.quranBookmarks)) {
      clone.quranBookmarks = data.quranBookmarks.map(function (b) { return Object.assign({}, b); });
    }
    if (data.madrasaProfile && typeof data.madrasaProfile === 'object') {
      clone.madrasaProfile = Object.assign({}, data.madrasaProfile);
      if (isIdbRef(clone.madrasaProfile.logo)) {
        const resolvedLogo = await getPhoto(clone.madrasaProfile.logo);
        clone.madrasaProfile.logo = resolvedLogo || '';
      }
    }

    for (let i = 0; i < clone.students.length; i++) {
      const s = clone.students[i];
      if (s && isIdbRef(s.studentPhoto)) {
        const resolved = await getPhoto(s.studentPhoto);
        s.studentPhoto = resolved || '';
      }
    }

    for (let i = 0; i < clone.halaqah.length; i++) {
      const h = clone.halaqah[i];
      if (h && isIdbRef(h.teacherPhoto)) {
        const resolved = await getPhoto(h.teacherPhoto);
        h.teacherPhoto = resolved || '';
      }
    }

    return clone;
  }

  const api = {
    IDB_NAME: IDB_NAME,
    STORE_NAME: STORE_NAME,
    isSupported: isSupported,
    isIdbRef: isIdbRef,
    isValidDataUrl: isValidDataUrl,
    refToKey: refToKey,
    makeStudentRef: makeStudentRef,
    makeClassRef: makeClassRef,
    makeMadrasaRef: makeMadrasaRef,
    putPhoto: putPhoto,
    getPhoto: getPhoto,
    getPhotoSync: getPhotoSync,
    deletePhoto: deletePhoto,
    clearAll: clearAll,
    hydrateCache: hydrateCache,
    hydrateDomImages: hydrateDomImages,
    migrateInlinePhotosFromDb: migrateInlinePhotosFromDb,
    inlinePhotosForExport: inlinePhotosForExport
  };

  globalScope.TahfidhPhotoStore = api;

  // Hydrate memory cache & offload any legacy inline photos automatically on startup
  if (typeof window !== 'undefined' && isSupported()) {
    hydrateCache().then(function () {
      if (typeof dbLoad === 'function') {
        migrateInlinePhotosFromDb().catch(function () {});
      }
    });
  }
})(typeof window !== 'undefined' ? window : globalThis);
