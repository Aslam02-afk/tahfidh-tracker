// js/db.js
const DB_KEY                 = "tahfidh_tracker_db";
const DB_BACKUP_KEY          = "tahfidh_tracker_db_backup";   // auto-backup copy
const DB_BACKUP_TS           = "tahfidh_tracker_backup_ts";   // last backup timestamp
const DB_REMIND_KEY          = "tahfidh_tracker_remind_ts";   // last reminder timestamp
const CURRENT_SCHEMA_VERSION = 2;

// ── Per-Class & Per-Student Juz Numbering Order Helpers ───────────────────
function normalizeClassJuzOrder(val) {
  return (val === 'standard' || val === 'reverse' || val === 'both') ? val : 'standard';
}

function normalizeStudentJuzOrder(val) {
  return (val === 'standard' || val === 'reverse') ? val : 'standard';
}

function isJuzTrack(track) {
  const clean = String(track || '').trim().toLowerCase();
  return clean === 'tahfidh' || clean === 'hifdh' || clean === 'murajaa' || clean === 'murajaah';
}

function isClassQaidaOnly(classObj) {
  if (!classObj) return false;
  const scope = String(classObj.trackScope || classObj.classTrack || classObj.program || '').trim().toLowerCase();
  return scope === 'qaida' || scope === 'qaida_only';
}

function shouldShowClassJuzOrder(classObj) {
  return !isClassQaidaOnly(classObj);
}

/**
 * Shows the Student Juz Order selector ONLY when BOTH conditions hold:
 * 1. Parent class has juzOrder === 'both'
 * 2. Student track/program is Tahfidh (tahfidh/hifdh) or Muraja'ah (murajaa/murajaah)
 */
function shouldShowStudentJuzOrder(studentTrack, classObj) {
  if (!classObj || classObj.juzOrder !== 'both') return false;
  return isJuzTrack(studentTrack);
}

/**
 * Resolves the effective Juz numbering order ('standard' | 'reverse') for a student/class.
 * - If classObj.juzOrder === 'both', returns student.juzOrder || 'standard'.
 * - Otherwise returns classObj.juzOrder || student.juzOrder || 'standard'.
 */
function getEffectiveJuzOrder(student, classObj) {
  const cls = classObj || (student && student.classId && typeof getHalaqahById === 'function'
    ? getHalaqahById(student.classId)
    : null);
  const clsOrder = cls && cls.juzOrder ? cls.juzOrder : '';
  if (clsOrder === 'both') {
    return (student && (student.juzOrder === 'standard' || student.juzOrder === 'reverse'))
      ? student.juzOrder
      : 'standard';
  }
  if (clsOrder === 'standard' || clsOrder === 'reverse') {
    return clsOrder;
  }
  if (student && (student.juzOrder === 'standard' || student.juzOrder === 'reverse')) {
    return student.juzOrder;
  }
  return 'standard';
}

function _isValidDbShape(parsed) {
  return !!(
    parsed &&
    typeof parsed === 'object' &&
    Array.isArray(parsed.halaqah) &&
    Array.isArray(parsed.students) &&
    Array.isArray(parsed.records) &&
    parsed.halaqah.every(h => h && typeof h === 'object' && !Array.isArray(h)) &&
    parsed.students.every(s => s && typeof s === 'object' && !Array.isArray(s)) &&
    parsed.records.every(r => r && typeof r === 'object' && !Array.isArray(r))
  );
}

// ── Sequential Schema Migrations (never drops existing classes, students, records, or fees) ──
const DB_MIGRATIONS = {
  1: function migrateToV1(data) {
    const halaqah = (Array.isArray(data.halaqah) ? data.halaqah : []).map(h => {
      const next = Object.assign({}, h);
      if (!Array.isArray(next.holidays)) next.holidays = [];
      return next;
    });
    const students = (Array.isArray(data.students) ? data.students : []).map(s => {
      const next = Object.assign({}, s);
      if (!next.attendance || typeof next.attendance !== 'object' || Array.isArray(next.attendance)) {
        next.attendance = {};
      }
      if (!Array.isArray(next.feePayments)) {
        next.feePayments = [];
      }
      if (!Number.isFinite(Number(next.absences))) next.absences = 0;
      if (!Number.isFinite(Number(next.late))) next.late = 0;
      return next;
    });
    const records = (Array.isArray(data.records) ? data.records : []).map(r => Object.assign({}, r));
    return Object.assign({}, data, {
      schemaVersion: 1,
      halaqah,
      students,
      records
    });
  },
  2: function migrateToV2(data) {
    const halaqah = (Array.isArray(data.halaqah) ? data.halaqah : []).map(h => Object.assign({}, h));
    const students = (Array.isArray(data.students) ? data.students : []).map(s => {
      const next = Object.assign({}, s);
      if (!Array.isArray(next.exams)) next.exams = [];
      if (!Array.isArray(next.lessons)) next.lessons = [];
      return next;
    });
    const records = (Array.isArray(data.records) ? data.records : []).map(r => Object.assign({}, r));
    const quranBookmarks = Array.isArray(data.quranBookmarks) ? data.quranBookmarks.map(b => Object.assign({}, b)) : [];
    return Object.assign({}, data, {
      schemaVersion: 2,
      halaqah,
      students,
      records,
      quranBookmarks
    });
  }
};

function migrateDb(rawData, targetVersion) {
  const target = Number.isInteger(targetVersion) && targetVersion >= 1 ? targetVersion : CURRENT_SCHEMA_VERSION;
  if (!rawData || typeof rawData !== 'object' || Array.isArray(rawData)) {
    return { schemaVersion: target, halaqah: [], students: [], records: [], quranBookmarks: [] };
  }

  let current = Object.assign({}, rawData);
  if (!Array.isArray(current.quranBookmarks)) current.quranBookmarks = [];
  const startVer = (Number.isInteger(current.schemaVersion) && current.schemaVersion >= 0)
    ? current.schemaVersion
    : 0;

  // Never downgrade a newer schema version; preserve all fields untouched
  if (startVer >= target) {
    return current;
  }

  for (let v = startVer + 1; v <= target; v++) {
    const step = DB_MIGRATIONS[v];
    if (typeof step === 'function') {
      current = step(current);
    }
    current.schemaVersion = v;
  }
  return current;
}

function _stripPhotosForCompactBackup(data) {
  const out = {
    schemaVersion: data.schemaVersion || CURRENT_SCHEMA_VERSION,
    halaqah: data.halaqah.map(h => h && h.teacherPhoto ? Object.assign({}, h, { teacherPhoto: '' }) : h),
    students: data.students.map(s => s && s.studentPhoto ? Object.assign({}, s, { studentPhoto: '' }) : s),
    records: data.records,
    quranBookmarks: Array.isArray(data.quranBookmarks) ? data.quranBookmarks : []
  };
  if (data.madrasaProfile && typeof data.madrasaProfile === 'object') {
    out.madrasaProfile = { name: String(data.madrasaProfile.name || ''), logo: '' };
  }
  return out;
}

// ── Core load/save ────────────────────────────────────────────────────────
function dbLoad() {
  const raw = localStorage.getItem(DB_KEY);
  if (!raw) return _tryEmergencyRestore();
  try {
    const parsed = JSON.parse(raw);
    if (!_isValidDbShape(parsed)) return _tryEmergencyRestore();
    // Sanity check — if parsed is empty but backup has data, restore
    const isEmpty = !parsed.halaqah.length && !parsed.students.length && !parsed.records.length && !(Array.isArray(parsed.quranBookmarks) && parsed.quranBookmarks.length);
    if (isEmpty) return _tryEmergencyRestore();
    const needsMigration = !Number.isInteger(parsed.schemaVersion) || parsed.schemaVersion < CURRENT_SCHEMA_VERSION;
    const migrated = needsMigration ? migrateDb(parsed) : parsed;
    if (needsMigration) {
      dbSave(migrated);
    }
    return migrated;
  } catch {
    return _tryEmergencyRestore();
  }
}

function dbSave(data) {
  const normalized = Object.assign({}, data, {
    schemaVersion: (Number.isInteger(data && data.schemaVersion) && data.schemaVersion >= CURRENT_SCHEMA_VERSION)
      ? data.schemaVersion
      : CURRENT_SCHEMA_VERSION
  });
  const serialized = JSON.stringify(normalized);
  try {
    localStorage.setItem(DB_KEY, serialized);
  } catch (e) {
    // Primary save failed (likely QuotaExceededError) — free backup slot and retry
    try {
      localStorage.removeItem(DB_BACKUP_KEY);
      localStorage.setItem(DB_KEY, serialized);
    } catch (err) {
      console.error('[DB] Failed to save data (storage quota exceeded):', err);
      const quotaMsg =
        'تعذّر حفظ البيانات لأن مساحة التخزين ممتلئة. يُرجى تصدير نسخة احتياطية من الإعدادات أو تقليل الصور.\n' +
        'Storage full — export a backup from Settings or remove large photos.';
      if (typeof showToast === 'function') showToast(quotaMsg, 'error', 6500);
      return false;
    }
  }
  _autoBackup(normalized, serialized);
  return true;
}

function dbClearAll() {
  localStorage.removeItem(DB_KEY);
  localStorage.removeItem(DB_BACKUP_KEY);
  localStorage.removeItem(DB_BACKUP_TS);
  localStorage.removeItem(DB_REMIND_KEY);
  if (typeof TahfidhPhotoStore !== 'undefined' && TahfidhPhotoStore && typeof TahfidhPhotoStore.clearAll === 'function') {
    TahfidhPhotoStore.clearAll().catch(() => {});
  }
}

// ── Auto-backup on every save ─────────────────────────────────────────────
function _autoBackup(data, serialized) {
  const payload = serialized || JSON.stringify(data);
  try {
    localStorage.setItem(DB_BACKUP_KEY, payload);
    localStorage.setItem(DB_BACKUP_TS, new Date().toISOString());
  } catch (e) {
    // localStorage tight — clear old backup and fall back to photo-stripped backup so records stay protected
    try {
      localStorage.removeItem(DB_BACKUP_KEY);
      localStorage.setItem(DB_BACKUP_KEY, JSON.stringify(_stripPhotosForCompactBackup(data)));
      localStorage.setItem(DB_BACKUP_TS, new Date().toISOString());
    } catch {}
  }
}

// ── Emergency restore from backup if main key is wiped ───────────────────
function _tryEmergencyRestore() {
  const empty = { schemaVersion: CURRENT_SCHEMA_VERSION, halaqah: [], students: [], records: [] };
  try {
    const raw = localStorage.getItem(DB_BACKUP_KEY);
    if (!raw) return empty;
    const parsed = JSON.parse(raw);
    if (!_isValidDbShape(parsed)) return empty;
    const hasData = parsed.halaqah.length || parsed.students.length || parsed.records.length;
    if (!hasData) return empty;
    const migrated = migrateDb(parsed);
    // Restore main key from backup
    try {
      localStorage.setItem(DB_KEY, JSON.stringify(migrated));
    } catch {}
    console.warn('[DB] Main data was missing — restored from auto-backup');
    _showRestoreNotice();
    return migrated;
  } catch {
    return empty;
  }
}

// ── Show a notice when auto-restore happens ───────────────────────────────
function _showRestoreNotice() {
  setTimeout(function() {
    const isAr = typeof getLang === 'function' ? getLang() !== 'en' : true;
    const msg = isAr
      ? 'تم استعادة بياناتك تلقائيًا من النسخة الاحتياطية. يُرجى تصدير نسخة من الإعدادات.'
      : 'Your data was automatically restored from backup. Please export a backup from Settings.';
    if (typeof showToast === 'function') showToast(msg, 'warn', 6000);
  }, 1000);
}

// ── Persistent Storage Request & Smart Backup Reminder ────────────────────
const LAST_BACKUP_AT_KEY       = 'lastBackupAt';
const RECORDS_SINCE_BACKUP_KEY = 'recordsSinceBackup';
const BACKUP_SNOOZE_UNTIL_KEY  = 'tahfidh_backup_snooze_until';
const BACKUP_REMIND_DAYS       = 14;
const BACKUP_REMIND_RECORDS    = 25;
const BACKUP_SNOOZE_DAYS       = 3;

function requestPersistentStorage() {
  try {
    if (typeof navigator !== 'undefined' && navigator.storage && typeof navigator.storage.persist === 'function') {
      return navigator.storage.persist().catch(() => false);
    }
  } catch (_) {}
  return Promise.resolve(false);
}

// Silently request persistent storage on app initialization
requestPersistentStorage();

function _readBackupTimestamp(raw) {
  if (!raw) return 0;
  const num = Number(raw);
  if (Number.isFinite(num) && num > 0) return num;
  const parsed = Date.parse(raw);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

function getRecordsSinceBackup() {
  try {
    const n = parseInt(localStorage.getItem(RECORDS_SINCE_BACKUP_KEY) || '0', 10);
    return Number.isFinite(n) && n > 0 ? n : 0;
  } catch (_) {
    return 0;
  }
}

function incrementRecordsSinceBackup(delta) {
  const step = Number(delta) > 0 ? Number(delta) : 1;
  try {
    const next = getRecordsSinceBackup() + step;
    localStorage.setItem(RECORDS_SINCE_BACKUP_KEY, String(next));
    if (!localStorage.getItem(LAST_BACKUP_AT_KEY)) {
      localStorage.setItem(LAST_BACKUP_AT_KEY, String(Date.now()));
    }
    return next;
  } catch (_) {
    return 0;
  }
}

function recordBackupCompleted(nowMs) {
  const ts = typeof nowMs === 'number' && Number.isFinite(nowMs) ? nowMs : Date.now();
  try {
    localStorage.setItem(LAST_BACKUP_AT_KEY, String(ts));
    localStorage.setItem(RECORDS_SINCE_BACKUP_KEY, '0');
    localStorage.setItem(DB_REMIND_KEY, String(ts));
    localStorage.removeItem(BACKUP_SNOOZE_UNTIL_KEY);
  } catch (_) {}
  return ts;
}

function snoozeBackupReminder(nowMs) {
  const ts = typeof nowMs === 'number' && Number.isFinite(nowMs) ? nowMs : Date.now();
  const until = ts + BACKUP_SNOOZE_DAYS * 24 * 60 * 60 * 1000;
  try {
    localStorage.setItem(BACKUP_SNOOZE_UNTIL_KEY, String(until));
  } catch (_) {}
  return until;
}

function shouldShowBackupReminder(nowMs) {
  const now = typeof nowMs === 'number' && Number.isFinite(nowMs) ? nowMs : Date.now();
  try {
    const data = dbLoad();
    if (!data || !Array.isArray(data.students) || data.students.length < 1) {
      return { show: false, reason: 'no_students', recordsSinceBackup: 0, daysSinceBackup: 0 };
    }

    const snoozeUntil = _readBackupTimestamp(localStorage.getItem(BACKUP_SNOOZE_UNTIL_KEY));
    if (snoozeUntil && now < snoozeUntil) {
      return { show: false, reason: 'snoozed', recordsSinceBackup: getRecordsSinceBackup(), daysSinceBackup: 0 };
    }

    const recordsSince = getRecordsSinceBackup();
    const lastBackupTs = _readBackupTimestamp(localStorage.getItem(LAST_BACKUP_AT_KEY));
    const daysSince = lastBackupTs ? Math.floor((now - lastBackupTs) / (24 * 60 * 60 * 1000)) : 0;

    if (recordsSince >= BACKUP_REMIND_RECORDS) {
      return { show: true, reason: 'records', recordsSinceBackup: recordsSince, daysSinceBackup: daysSince };
    }

    if (lastBackupTs && (now - lastBackupTs) >= BACKUP_REMIND_DAYS * 24 * 60 * 60 * 1000) {
      return { show: true, reason: 'days', recordsSinceBackup: recordsSince, daysSinceBackup: daysSince };
    }

    // Seed lastBackupAt on first observation with students so 14-day clock starts cleanly
    if (!lastBackupTs) {
      localStorage.setItem(LAST_BACKUP_AT_KEY, String(now));
    }

    return { show: false, reason: 'fresh', recordsSinceBackup: recordsSince, daysSinceBackup: daysSince };
  } catch (_) {
    return { show: false, reason: 'error', recordsSinceBackup: 0, daysSinceBackup: 0 };
  }
}

function checkBackupReminder() {
  if (typeof window !== 'undefined' && typeof window.renderBackupReminderBanner === 'function') {
    window.renderBackupReminderBanner();
  }
}

if (typeof globalThis !== 'undefined') {
  globalThis.TahfidhBackupReminder = {
    LAST_BACKUP_AT_KEY,
    RECORDS_SINCE_BACKUP_KEY,
    BACKUP_SNOOZE_UNTIL_KEY,
    BACKUP_REMIND_DAYS,
    BACKUP_REMIND_RECORDS,
    BACKUP_SNOOZE_DAYS,
    requestPersistentStorage,
    getRecordsSinceBackup,
    incrementRecordsSinceBackup,
    recordBackupCompleted,
    snoozeBackupReminder,
    shouldShowBackupReminder
  };
}

// ===== Madrasa / Center Profile (Reused on Official Notices) =====
function getMadrasaProfile() {
  try {
    const data = dbLoad();
    const mp = (data && data.madrasaProfile && typeof data.madrasaProfile === 'object') ? data.madrasaProfile : {};
    return {
      name: String(mp.name || '').trim(),
      logo: String(mp.logo || '').trim()
    };
  } catch (_) {
    return { name: '', logo: '' };
  }
}

function saveMadrasaProfile(profile) {
  const data = dbLoad();
  const prev = (data && data.madrasaProfile && typeof data.madrasaProfile === 'object') ? data.madrasaProfile : {};
  const next = {
    name: profile && profile.name !== undefined ? String(profile.name || '').trim() : String(prev.name || '').trim(),
    logo: profile && profile.logo !== undefined ? String(profile.logo || '').trim() : String(prev.logo || '').trim()
  };

  if (typeof TahfidhPhotoStore !== 'undefined' && TahfidhPhotoStore && TahfidhPhotoStore.isSupported() && typeof TahfidhPhotoStore.makeMadrasaRef === 'function') {
    const ref = TahfidhPhotoStore.makeMadrasaRef();
    if (TahfidhPhotoStore.isValidDataUrl(next.logo)) {
      TahfidhPhotoStore.putPhoto(ref, next.logo).catch(() => {});
      next.logo = ref;
    } else if (!next.logo) {
      TahfidhPhotoStore.deletePhoto(ref).catch(() => {});
    }
  }

  data.madrasaProfile = next;
  return dbSave(data);
}

// ===== Teacher Gender Preference (Global Default + Live Sync) =====
const TEACHER_GENDER_STORAGE_KEY = 'tahfidh_teacher_gender_v1';

function getTeacherGenderPreference() {
  try {
    const raw = localStorage.getItem(TEACHER_GENDER_STORAGE_KEY);
    if (raw === 'male' || raw === 'female') return raw;
    const data = dbLoad();
    if (data && (data.teacherGender === 'male' || data.teacherGender === 'female')) {
      return data.teacherGender;
    }
  } catch (_) {}
  return '';
}

function setTeacherGenderPreference(gender, syncClasses) {
  const val = gender === 'female' ? 'female' : 'male';
  try { localStorage.setItem(TEACHER_GENDER_STORAGE_KEY, val); } catch (_) {}
  const data = dbLoad();
  data.teacherGender = val;
  if (syncClasses !== false && Array.isArray(data.halaqah)) {
    data.halaqah.forEach(h => {
      if (h && typeof h === 'object') {
        h.teacherGender = val;
      }
    });
  }
  return dbSave(data);
}

// ===== Halaqah (Classes) =====
function getHalaqahById(classId) {
  return dbLoad().halaqah.find(h => h.id === classId) || null;
}

function saveClass(halaqah) {
  const data = dbLoad();
  const next = Object.assign({}, halaqah);
  if (typeof TahfidhPhotoStore !== 'undefined' && TahfidhPhotoStore && TahfidhPhotoStore.isSupported() && next.id) {
    const ref = TahfidhPhotoStore.makeClassRef(next.id);
    if (TahfidhPhotoStore.isValidDataUrl(next.teacherPhoto)) {
      TahfidhPhotoStore.putPhoto(ref, next.teacherPhoto).catch(() => {});
      next.teacherPhoto = ref;
    } else if (!next.teacherPhoto) {
      TahfidhPhotoStore.deletePhoto(ref).catch(() => {});
    }
  }
  const idx = data.halaqah.findIndex(h => h.id === next.id);
  if (idx >= 0) data.halaqah[idx] = next;
  else data.halaqah.push(next);
  return dbSave(data);
}

function deleteClass(classId) {
  const data = dbLoad();
  const studentIds = data.students.filter(s => s.classId === classId).map(s => s.id);
  data.halaqah  = data.halaqah.filter(h => h.id !== classId);
  data.students = data.students.filter(s => s.classId !== classId);
  data.records  = data.records.filter(r => r.classId !== classId && !studentIds.includes(r.studentId));
  // Clean up any per-class session default entries stored for this class
  try {
    const map = _loadClassSessionDefaultsMap();
    const prefix = String(classId) + ':';
    let removedAny = false;
    Object.keys(map).forEach(k => {
      if (k.startsWith(prefix)) {
        delete map[k];
        removedAny = true;
      }
    });
    if (removedAny) localStorage.setItem(CLASS_SESSION_DEFAULTS_KEY, JSON.stringify(map));
  } catch (_) {}
  if (typeof TahfidhPhotoStore !== 'undefined' && TahfidhPhotoStore && TahfidhPhotoStore.isSupported()) {
    TahfidhPhotoStore.deletePhoto(TahfidhPhotoStore.makeClassRef(classId)).catch(() => {});
    studentIds.forEach(sid => TahfidhPhotoStore.deletePhoto(TahfidhPhotoStore.makeStudentRef(sid)).catch(() => {}));
  }
  return dbSave(data);
}

// ===== Students =====
function getStudentById(studentId) {
  return dbLoad().students.find(s => s.id === studentId) || null;
}

function getStudentsByClass(classId) {
  const list = dbLoad().students.filter(s => s.classId === classId);
  const hasExplicitOrder = list.some(s => typeof s.order === 'number' && Number.isFinite(s.order));
  if (!hasExplicitOrder) return list;
  return list
    .map((s, idx) => ({ s, idx }))
    .sort((a, b) => {
      const ao = (typeof a.s.order === 'number' && Number.isFinite(a.s.order)) ? a.s.order : (1e9 + a.idx);
      const bo = (typeof b.s.order === 'number' && Number.isFinite(b.s.order)) ? b.s.order : (1e9 + b.idx);
      return ao !== bo ? ao - bo : a.idx - b.idx;
    })
    .map(item => item.s);
}

function reorderClassStudents(classId, orderedStudentIds) {
  if (!classId || !Array.isArray(orderedStudentIds) || !orderedStudentIds.length) return false;
  const data = dbLoad();
  const classStudents = data.students.filter(s => s.classId === classId);
  if (classStudents.length < 2) return false;

  const byId = new Map(classStudents.map(s => [s.id, s]));
  const validOrdered = orderedStudentIds.filter(id => byId.has(id));
  if (!validOrdered.length) return false;

  const validSet = new Set(validOrdered);
  // Support full-list reorder and filtered-subset reorder cleanly without losing students
  let reorderedClass;
  if (validOrdered.length === classStudents.length) {
    reorderedClass = validOrdered.map(id => byId.get(id));
  } else {
    const orderedQueue = validOrdered.map(id => byId.get(id));
    let qIdx = 0;
    reorderedClass = classStudents.map(s => (validSet.has(s.id) ? orderedQueue[qIdx++] : s));
  }

  reorderedClass.forEach((s, index) => {
    s.order = index;
  });

  // Write back in exact slot order within data.students so both array order and .order stay synced
  let cIdx = 0;
  data.students = data.students.map(s => (s.classId === classId ? reorderedClass[cIdx++] : s));
  return dbSave(data);
}

function saveStudent(student) {
  const data = dbLoad();
  const next = Object.assign({}, student);
  if (!Array.isArray(next.exams)) next.exams = [];
  if (!Array.isArray(next.lessons)) next.lessons = [];
  if (!Array.isArray(next.feePayments)) next.feePayments = [];
  if (!next.attendance || typeof next.attendance !== 'object' || Array.isArray(next.attendance)) {
    next.attendance = {};
  }
  if (typeof TahfidhPhotoStore !== 'undefined' && TahfidhPhotoStore && TahfidhPhotoStore.isSupported() && next.id) {
    const ref = TahfidhPhotoStore.makeStudentRef(next.id);
    if (TahfidhPhotoStore.isValidDataUrl(next.studentPhoto)) {
      TahfidhPhotoStore.putPhoto(ref, next.studentPhoto).catch(() => {});
      next.studentPhoto = ref;
    } else if (!next.studentPhoto) {
      TahfidhPhotoStore.deletePhoto(ref).catch(() => {});
    }
  }
  const idx = data.students.findIndex(s => s.id === next.id);
  const isNewStudent = idx < 0;
  if (idx >= 0) data.students[idx] = next;
  else data.students.push(next);
  const saved = dbSave(data);
  if (saved && isNewStudent) {
    try {
      if (!localStorage.getItem(LAST_BACKUP_AT_KEY)) {
        localStorage.setItem(LAST_BACKUP_AT_KEY, String(Date.now()));
      }
    } catch (_) {}
  }
  return saved;
}

function deleteStudent(studentId) {
  const data = dbLoad();
  data.students = data.students.filter(s => s.id !== studentId);
  data.records  = data.records.filter(r => r.studentId !== studentId);
  if (typeof TahfidhPhotoStore !== 'undefined' && TahfidhPhotoStore && TahfidhPhotoStore.isSupported()) {
    TahfidhPhotoStore.deletePhoto(TahfidhPhotoStore.makeStudentRef(studentId)).catch(() => {});
  }
  return dbSave(data);
}

// ===== Student Exams & Custom Dars / Lessons (Schema v2) =====
function getStudentExams(studentId, fromDate, toDate) {
  const s = getStudentById(studentId);
  const list = (s && Array.isArray(s.exams)) ? s.exams.slice() : [];
  return list
    .filter(e => {
      if (!e || !e.date) return false;
      if (fromDate && e.date < fromDate) return false;
      if (toDate && e.date > toDate) return false;
      return true;
    })
    .sort((a, b) => {
      const d = String(b.date || '').localeCompare(String(a.date || ''));
      if (d !== 0) return d;
      return String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
    });
}

function upsertStudentExam(studentId, examObj) {
  const data = dbLoad();
  const s = data.students.find(x => x.id === studentId);
  if (!s) return null;
  if (!Array.isArray(s.exams)) s.exams = [];

  const nowIso = new Date().toISOString();
  const examId = (examObj && examObj.id) ? String(examObj.id) : ('ex_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6));
  const cleanExam = Object.assign({}, examObj, {
    id: examId,
    studentId: studentId,
    classId: examObj.classId || s.classId || '',
    date: examObj.date || localDateStr(),
    updatedAt: nowIso
  });

  const idx = s.exams.findIndex(x => x && x.id === examId);
  if (idx >= 0) {
    cleanExam.createdAt = s.exams[idx].createdAt || nowIso;
    s.exams[idx] = cleanExam;
  } else {
    cleanExam.createdAt = nowIso;
    s.exams.unshift(cleanExam);
  }

  // Keep legacy summary fields synced with latest exam for backward compatibility
  const latest = s.exams.slice().sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')))[0];
  if (latest) {
    s.examJuz     = latest.scopeLabel || (Array.isArray(latest.juzList) && latest.juzList.length ? latest.juzList.join(', ') : '');
    s.examPercent = typeof latest.percentage === 'number' ? latest.percentage : null;
    s.examNotes   = latest.note || '';
  }

  const saved = dbSave(data);
  if (saved && idx < 0) incrementRecordsSinceBackup(1);
  return saved ? cleanExam : null;
}

function deleteStudentExam(studentId, examId) {
  const data = dbLoad();
  const s = data.students.find(x => x.id === studentId);
  if (!s || !Array.isArray(s.exams)) return false;
  s.exams = s.exams.filter(x => x && x.id !== examId);
  // Cleanly unlink or remove any daily record tied exclusively to this deleted exam
  data.records = data.records.filter(r => {
    if (!r || r.studentId !== studentId || r.examId !== examId) return true;
    const hasOtherCourseData = Boolean(
      (r.tahfidh && r.tahfidh.surahFrom) ||
      (r.murajaah && r.murajaah.surahFrom) ||
      (r.talqin && (r.talqin.startedFrom || r.talqin.endedAt)) ||
      (r.qaida && (r.qaida.bookName || r.qaida.fromPage))
    );
    if (!hasOtherCourseData && r.sessionType === 'exam') {
      return false;
    }
    delete r.examId;
    delete r.examSummary;
    delete r.examMode;
    delete r.topics;
    if (r.sessionType === 'exam') r.sessionType = 'tahfidh';
    if (r.recordMode === 'exam') delete r.recordMode;
    return true;
  });
  const latest = s.exams.slice().sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')))[0];
  if (latest) {
    s.examJuz     = latest.scopeLabel || '';
    s.examPercent = typeof latest.percentage === 'number' ? latest.percentage : null;
    s.examNotes   = latest.note || '';
  } else {
    s.examJuz = '';
    s.examPercent = null;
    s.examNotes = '';
  }
  return dbSave(data);
}

function getStudentLessons(studentId, fromDate, toDate) {
  const s = getStudentById(studentId);
  const list = (s && Array.isArray(s.lessons)) ? s.lessons.slice() : [];
  return list
    .filter(l => {
      if (!l || !l.date) return false;
      if (fromDate && l.date < fromDate) return false;
      if (toDate && l.date > toDate) return false;
      return true;
    })
    .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
}

function upsertStudentLesson(studentId, lessonObj) {
  const data = dbLoad();
  const s = data.students.find(x => x.id === studentId);
  if (!s) return null;
  if (!Array.isArray(s.lessons)) s.lessons = [];

  const nowIso = new Date().toISOString();
  const lessonId = (lessonObj && lessonObj.id) ? String(lessonObj.id) : ('ls_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6));
  const cleanLesson = Object.assign({}, lessonObj, {
    id: lessonId,
    studentId: studentId,
    classId: lessonObj.classId || s.classId || '',
    date: lessonObj.date || localDateStr(),
    topic: String((lessonObj && lessonObj.topic) || '').trim(),
    note: String((lessonObj && lessonObj.note) || '').trim(),
    updatedAt: nowIso
  });

  const idx = s.lessons.findIndex(x => x && x.id === lessonId);
  if (idx >= 0) {
    cleanLesson.createdAt = s.lessons[idx].createdAt || nowIso;
    s.lessons[idx] = cleanLesson;
  } else {
    cleanLesson.createdAt = nowIso;
    s.lessons.unshift(cleanLesson);
  }
  return dbSave(data) ? cleanLesson : null;
}

function deleteStudentLesson(studentId, lessonId) {
  const data = dbLoad();
  const s = data.students.find(x => x.id === studentId);
  if (!s || !Array.isArray(s.lessons)) return false;
  s.lessons = s.lessons.filter(x => x && x.id !== lessonId);
  data.records = data.records.filter(r => {
    if (!r || r.studentId !== studentId || r.lessonId !== lessonId) return true;
    const hasOtherCourseData = Boolean(
      (r.tahfidh && r.tahfidh.surahFrom) ||
      (r.murajaah && r.murajaah.surahFrom) ||
      (r.talqin && (r.talqin.startedFrom || r.talqin.endedAt)) ||
      (r.qaida && (r.qaida.bookName || r.qaida.fromPage))
    );
    if (!hasOtherCourseData && r.sessionType === 'dars') {
      return false;
    }
    delete r.lessonId;
    delete r.dars;
    delete r.lecture;
    if (r.sessionType === 'dars' || r.sessionType === 'lecture') r.sessionType = 'tahfidh';
    if (r.recordMode === 'lecture') delete r.recordMode;
    return true;
  });
  return dbSave(data);
}

// ===== Class Session Default Mode (shared across class.html & record.html) =====
const CLASS_SESSION_DEFAULTS_KEY = 'tahfidh_session_defaults_v1';

function _loadClassSessionDefaultsMap() {
  try {
    const parsed = JSON.parse(localStorage.getItem(CLASS_SESSION_DEFAULTS_KEY) || '{}');
    return (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) ? parsed : {};
  } catch (_) {
    return {};
  }
}

function normalizeClassSessionMode(val) {
  const clean = String(val || '').trim().toLowerCase();
  if (clean === 'exam') return 'exam';
  if (clean === 'lecture' || clean === 'dars') return 'lecture';
  return 'default';
}

function normalizeStudentTrack(course) {
  const clean = String(course || '').trim().toLowerCase();
  if (clean === 'qaida') return 'qaida';
  if (clean === 'talqin') return 'talqin';
  if (clean === 'tilawah') return 'tilawah';
  if (clean === 'murajaah' || clean === 'murajaa') return 'murajaa';
  return 'tahfidh';
}

function normalizeRecordMode(val, fallbackTrack) {
  const clean = String(val || '').trim().toLowerCase();
  if (clean === 'exam') return 'exam';
  if (clean === 'lecture' || clean === 'dars') return 'lecture';
  if (clean === 'tahfidh' || clean === 'hifdh') return 'tahfidh';
  if (clean === 'murajaa' || clean === 'murajaah') return 'murajaa';
  if (clean === 'qaida') return 'qaida';
  if (clean === 'tilawah') return 'tilawah';
  if (clean === 'talqin') return 'talqin';
  return normalizeStudentTrack(fallbackTrack);
}

/**
 * Resolves the active recording mode when opening record.html:
 * Priority: explicit URL override > existing saved record mode > class session override ('exam'/'lecture') > student's assigned track.
 */
function resolveRecordSessionMode(opts) {
  const o = opts || {};
  const studentTrack = normalizeStudentTrack(o.studentTrack || o.course);

  if (o.urlMode) {
    const cleanUrl = String(o.urlMode).trim().toLowerCase();
    if (cleanUrl === 'default') return studentTrack;
    return normalizeRecordMode(cleanUrl, studentTrack);
  }

  const rec = o.record || null;
  if (rec) {
    if (rec.recordMode) return normalizeRecordMode(rec.recordMode, studentTrack);
    const st = String(rec.sessionType || '').trim().toLowerCase();
    if (st === 'exam') return 'exam';
    if (st === 'lecture' || st === 'dars') {
      // Legacy 'lecture' records saved without lecture/dars topic payload were regular daily track sessions
      if (rec.dars || rec.lecture || rec.lessonId) return 'lecture';
      if (rec.qaida && !rec.tahfidh) return 'qaida';
      if (rec.talqin && !rec.tahfidh) return 'talqin';
      if (rec.tilawah && !rec.tahfidh) return 'tilawah';
      if (rec.murajaah && !rec.tahfidh && studentTrack === 'murajaa') return 'murajaa';
      if (st === 'dars' || st === 'lecture') return studentTrack;
    }
    if (st === 'qaida' || st === 'talqin' || st === 'tilawah' || st === 'murajaa' || st === 'murajaah') {
      return normalizeRecordMode(st, studentTrack);
    }
    if (st === 'tahfidh' || st === 'hifdh') {
      if (rec.qaida && !rec.tahfidh) return 'qaida';
      if (rec.talqin && !rec.tahfidh) return 'talqin';
      if (rec.tilawah && !rec.tahfidh) return 'tilawah';
      if (rec.murajaah && !rec.tahfidh && studentTrack === 'murajaa') return 'murajaa';
      return 'tahfidh';
    }
  }

  const classMode = normalizeClassSessionMode(o.classSession);
  if (classMode === 'exam') return 'exam';
  if (classMode === 'lecture') return 'lecture';
  return studentTrack;
}

// Keep alias for backward compatibility
function normalizeSessionType(val) {
  return normalizeClassSessionMode(val);
}

function getClassSessionDefault(classId, dateStr) {
  if (!classId || !dateStr) return 'default';
  const map = _loadClassSessionDefaultsMap();
  const val = map[classId + ':' + dateStr];
  return normalizeClassSessionMode(val);
}

function setClassSessionDefault(classId, dateStr, mode) {
  if (!classId || !dateStr) return;
  const safeMode = normalizeClassSessionMode(mode);
  try {
    const map = _loadClassSessionDefaultsMap();
    map[classId + ':' + dateStr] = safeMode;
    const keys = Object.keys(map);
    if (keys.length > 60) {
      keys.slice(0, keys.length - 60).forEach(k => { delete map[k]; });
    }
    localStorage.setItem(CLASS_SESSION_DEFAULTS_KEY, JSON.stringify(map));
  } catch (_) {}
}

/**
 * Atomically saves a Custom Dars / Lecture entry across all selected students in a class.
 * Marks attendance as 'present' when not already explicitly recorded on that date.
 */
function bulkSaveClassDars(opts) {
  const o = opts || {};
  const classId = o.classId;
  const dateStr = o.date || localDateStr();
  const cleanTopic = String(o.topic || '').trim();
  const cleanNote  = String(o.note  || '').trim();
  const targetIds  = Array.isArray(o.studentIds) ? new Set(o.studentIds.map(String)) : null;

  if (!classId || !cleanTopic || !targetIds || targetIds.size === 0) {
    return { ok: false, count: 0 };
  }

  const data = dbLoad();
  const nowIso = new Date().toISOString();
  let updatedCount = 0;

  data.students.forEach(s => {
    if (!s || s.classId !== classId || !targetIds.has(String(s.id))) return;
    if (!Array.isArray(s.lessons)) s.lessons = [];

    const recKey = `${s.id}_${dateStr}`;
    const recIdx = data.records.findIndex(r => `${r.studentId}_${r.date}` === recKey);
    const existingRec = recIdx >= 0 ? data.records[recIdx] : null;

    const lessonId = (existingRec && existingRec.lessonId)
      ? String(existingRec.lessonId)
      : ('ls_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6));

    const cleanLesson = {
      id:        lessonId,
      studentId: s.id,
      classId:   classId,
      date:      dateStr,
      topic:     cleanTopic,
      note:      cleanNote,
      updatedAt: nowIso
    };

    const lIdx = s.lessons.findIndex(x => x && x.id === lessonId);
    if (lIdx >= 0) {
      cleanLesson.createdAt = s.lessons[lIdx].createdAt || nowIso;
      s.lessons[lIdx] = cleanLesson;
    } else {
      cleanLesson.createdAt = nowIso;
      s.lessons.unshift(cleanLesson);
    }

    const attendance = (existingRec && existingRec.attendance && !existingRec.autoAbsent)
      ? existingRec.attendance
      : 'present';

    const newRec = {
      studentId:       s.id,
      classId:         classId,
      date:            dateStr,
      attendance:      attendance,
      autoAbsent:      false,
      sessionType:     'dars',
      lessonId:        lessonId,
      dars:            { topic: cleanTopic, note: cleanNote },
      teacherComments: cleanNote,
      noHifdh:         true,
      tahfidhEnabled:  false,
      murajaahEnabled: false
    };

    if (recIdx >= 0) data.records[recIdx] = newRec;
    else data.records.unshift(newRec);

    s.lastUpdated = dateStr;
    if (!s.attendance) s.attendance = {};
    s.attendance[dateStr] = attendance;
    const studentRecords = data.records.filter(r => r.studentId === s.id);
    s.absences = studentRecords.filter(r => r.attendance === 'absent').length;
    s.late     = studentRecords.filter(r => r.attendance === 'late').length;

    updatedCount++;
  });

  if (updatedCount === 0) return { ok: false, count: 0 };
  const saved = dbSave(data);
  if (saved && updatedCount > 0) incrementRecordsSinceBackup(updatedCount);
  return { ok: Boolean(saved), count: saved ? updatedCount : 0 };
}

// ===== Records =====
function upsertDailyRecord(record) {
  const data = dbLoad();
  const key = `${record.studentId}_${record.date}`;
  const idx = data.records.findIndex(r => `${r.studentId}_${r.date}` === key);
  const isNewRec = idx < 0;
  if (idx >= 0) data.records[idx] = record;
  else data.records.unshift(record);
  const s = data.students.find(x => x.id === record.studentId);
  if (s) {
    s.lastUpdated = record.date;
    if (!s.attendance) s.attendance = {};
    s.attendance[record.date] = record.attendance || 'present';
    const studentRecords = data.records.filter(r => r.studentId === record.studentId);
    s.absences = studentRecords.filter(r => r.attendance === 'absent').length;
    s.late     = studentRecords.filter(r => r.attendance === 'late').length;
  }
  const saved = dbSave(data);
  if (saved && isNewRec && !record.autoAbsent) {
    incrementRecordsSinceBackup(1);
  }
  return saved;
}

function getDailyRecord(studentId, date) {
  return dbLoad().records.find(
    r => r.studentId === studentId && r.date === date
  ) || null;
}

// ===== Attendance =====
function recordAttendance(studentId, date, status) {
  const data = dbLoad();
  const s = data.students.find(x => x.id === studentId);
  if (!s) return false;
  if (!s.attendance) s.attendance = {};
  s.attendance[date] = status;
  s.absences = Object.values(s.attendance).filter(v => v === 'absent').length;
  s.late     = Object.values(s.attendance).filter(v => v === 'late').length;
  return dbSave(data);
}

// ===== Shared Fee Period Helpers (timezone-safe local calendar math) =====
function getFeePeriods(startMonth, feePeriod, nowDate) {
  const periods = [];
  if (!startMonth || !/^\d{4}-\d{2}$/.test(startMonth)) return periods;
  const parts = startMonth.split('-').map(Number);
  const startYear  = parts[0];
  const startMon   = parts[1]; // 1..12
  if (!startYear || startMon < 1 || startMon > 12) return periods;

  const now     = nowDate ? new Date(nowDate) : new Date();
  const nowYear = now.getFullYear();
  const nowMon  = now.getMonth() + 1;

  if (feePeriod === 'weekly') {
    function getWeek(d) {
      const onejan = new Date(d.getFullYear(), 0, 1);
      return Math.ceil((((d - onejan) / 86400000) + onejan.getDay() + 1) / 7);
    }
    const cur = new Date(startYear, startMon - 1, 1);
    const end = new Date(nowYear, now.getMonth(), now.getDate());
    while (cur <= end) {
      const w = String(getWeek(cur)).padStart(2, '0');
      const key = `${cur.getFullYear()}-W${w}`;
      if (!periods.includes(key)) periods.push(key);
      cur.setDate(cur.getDate() + 7);
    }
  } else if (feePeriod === 'term') {
    // Chronological 3 terms per calendar year: T1 (Jan–Apr), T2 (May–Aug), T3 (Sep–Dec)
    function getTerm(month1to12) {
      if (month1to12 <= 4) return 1;
      if (month1to12 <= 8) return 2;
      return 3;
    }
    let curYear   = startYear;
    let curTerm   = getTerm(startMon);
    const nowTerm = getTerm(nowMon);
    while (curYear < nowYear || (curYear === nowYear && curTerm <= nowTerm)) {
      periods.push(`${curYear}-T${curTerm}`);
      curTerm++;
      if (curTerm > 3) { curTerm = 1; curYear++; }
    }
  } else {
    // monthly & custom — pure integer year/month arithmetic (avoids UTC toISOString shifts)
    let y = startYear;
    let m = startMon;
    while (y < nowYear || (y === nowYear && m <= nowMon)) {
      periods.push(`${y}-${String(m).padStart(2, '0')}`);
      m++;
      if (m > 12) { m = 1; y++; }
    }
  }
  return periods;
}

// ===== Local calendar date helpers (avoids UTC toISOString shifts) =====
function localDateStr(date) {
  const d = date ? new Date(date) : new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function localMonthStr(date) {
  const d = date ? new Date(date) : new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

// ===== Class Schedule, Holidays & Auto-Absent Helpers =====
const SCHEDULE_DAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

function getNowInTimezone(tz, nowDate) {
  const now = nowDate ? new Date(nowDate) : new Date();
  try {
    if (tz) {
      const fmt = new Intl.DateTimeFormat('en-CA', {
        timeZone: tz,
        year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', hour12: false
      });
      const parts = {};
      fmt.formatToParts(now).forEach(p => { parts[p.type] = p.value; });
      const rawHour = parts.hour === '24' ? '00' : String(parts.hour || '00');
      const hh = rawHour.padStart(2, '0');
      const mm = String(parts.minute || '00').padStart(2, '0');
      const dateStr = `${parts.year}-${String(parts.month).padStart(2, '0')}-${String(parts.day).padStart(2, '0')}`;
      return {
        dateStr,
        timeStr: `${hh}:${mm}`,
        minutes: Number(hh) * 60 + Number(mm),
        dayKey: getDayKeyForYmd(dateStr)
      };
    }
  } catch (_) {}
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const dateStr = localDateStr(now);
  return {
    dateStr,
    timeStr: `${hh}:${mm}`,
    minutes: now.getHours() * 60 + now.getMinutes(),
    dayKey: SCHEDULE_DAY_KEYS[now.getDay()]
  };
}

function parseYmd(dateStr) {
  const parts = String(dateStr || '').split('-').map(Number);
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) return null;
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

function addDaysYmd(dateStr, deltaDays) {
  const d = parseYmd(dateStr);
  if (!d) return dateStr;
  d.setDate(d.getDate() + deltaDays);
  return localDateStr(d);
}

function getDayKeyForYmd(dateStr) {
  const d = parseYmd(dateStr);
  return d ? SCHEDULE_DAY_KEYS[d.getDay()] : null;
}

function getClassWeekendDays(halaqah) {
  if (!halaqah) return [];
  if (Array.isArray(halaqah.weekendDays)) {
    return halaqah.weekendDays.filter(d => SCHEDULE_DAY_KEYS.includes(d));
  }
  if (Array.isArray(halaqah.classDays) && halaqah.classDays.length) {
    return SCHEDULE_DAY_KEYS.filter(d => !halaqah.classDays.includes(d));
  }
  return [];
}

function getClassHolidays(halaqah) {
  if (!halaqah || !Array.isArray(halaqah.holidays)) return [];
  return halaqah.holidays
    .filter(h => h && h.startDate && h.endDate && h.startDate <= h.endDate)
    .slice()
    .sort((a, b) => a.startDate.localeCompare(b.startDate));
}

function getHolidayForDate(halaqah, dateStr) {
  if (!halaqah || !dateStr) return null;
  const holidays = getClassHolidays(halaqah);
  for (let i = 0; i < holidays.length; i++) {
    const h = holidays[i];
    if (dateStr >= h.startDate && dateStr <= h.endDate) return h;
  }
  return null;
}

function isWeekendDate(halaqah, dateStr) {
  const weekends = getClassWeekendDays(halaqah);
  if (!weekends.length) return false;
  const key = getDayKeyForYmd(dateStr);
  return !!(key && weekends.includes(key));
}

function getOffDayInfo(halaqah, dateStr) {
  const holiday = getHolidayForDate(halaqah, dateStr);
  if (holiday) return { isOff: true, type: 'holiday', holiday };
  if (isWeekendDate(halaqah, dateStr)) return { isOff: true, type: 'weekend', holiday: null };
  return { isOff: false, type: null, holiday: null };
}

function getNextClassDate(halaqah, fromDateStr) {
  if (!fromDateStr) return null;
  let cursor = addDaysYmd(fromDateStr, 1);
  for (let i = 0; i < 366; i++) {
    if (!getOffDayInfo(halaqah, cursor).isOff) return cursor;
    cursor = addDaysYmd(cursor, 1);
  }
  return null;
}

function getPrevClassDate(halaqah, fromDateStr) {
  if (!fromDateStr) return null;
  let cursor = addDaysYmd(fromDateStr, -1);
  for (let i = 0; i < 366; i++) {
    if (!getOffDayInfo(halaqah, cursor).isOff) return cursor;
    cursor = addDaysYmd(cursor, -1);
  }
  return null;
}

// Determines whether a selected date should show the off-day lock card or open the record form.
// Past regular school days ALWAYS remain editable even when today is a weekend/holiday.
function shouldBlockRecordDate(halaqah, selectedDateStr, options) {
  const opts = options || {};
  if (!halaqah || !selectedDateStr) return false;
  if (opts.allowOverride || opts.hasExistingExam || opts.hasExistingRecord) return false;
  const off = getOffDayInfo(halaqah, selectedDateStr);
  return Boolean(off && off.isOff);
}

function getHolidayRangesInPeriod(halaqah, fromDate, toDate) {
  if (!halaqah || !fromDate || !toDate || fromDate > toDate) return [];
  const holidays = getClassHolidays(halaqah);
  const clipped = [];
  holidays.forEach(h => {
    if (h.endDate < fromDate || h.startDate > toDate) return;
    const s = h.startDate < fromDate ? fromDate : h.startDate;
    const e = h.endDate   > toDate   ? toDate   : h.endDate;
    clipped.push({ startDate: s, endDate: e, label: h.label || '' });
  });
  if (!clipped.length) return [];

  // Sort & merge overlapping or directly adjacent clipped holiday ranges
  clipped.sort((a, b) => a.startDate.localeCompare(b.startDate));
  const merged = [];
  clipped.forEach(cur => {
    const prev = merged[merged.length - 1];
    if (prev && addDaysYmd(prev.endDate, 1) >= cur.startDate) {
      if (cur.endDate > prev.endDate) prev.endDate = cur.endDate;
      if (!prev.label && cur.label) prev.label = cur.label;
    } else {
      merged.push(Object.assign({}, cur));
    }
  });

  // Split across month boundaries so every range stays cleanly within its calendar month
  const byMonth = [];
  merged.forEach(r => {
    let curStart = r.startDate;
    while (curStart <= r.endDate) {
      const ym = curStart.slice(0, 7);
      const parts = ym.split('-').map(Number);
      const lastDayOfMonth = localDateStr(new Date(parts[0], parts[1], 0));
      const curEnd = r.endDate <= lastDayOfMonth ? r.endDate : lastDayOfMonth;
      byMonth.push({
        startDate: curStart,
        endDate:   curEnd,
        startDay:  Number(curStart.slice(8, 10)),
        endDay:    Number(curEnd.slice(8, 10)),
        month:     ym,
        label:     r.label || ''
      });
      curStart = addDaysYmd(curEnd, 1);
    }
  });
  return byMonth;
}

function getStudentEffectiveCreatedDate(student, allRecords, fallbackDate) {
  if (student && student.createdAt && /^\d{4}-\d{2}-\d{2}$/.test(student.createdAt)) {
    return student.createdAt;
  }
  const studentRecs = (allRecords || []).filter(r => r.studentId === student.id && r.date);
  if (studentRecs.length) {
    let earliest = studentRecs[0].date;
    studentRecs.forEach(r => { if (r.date < earliest) earliest = r.date; });
    return earliest;
  }
  return fallbackDate || localDateStr();
}

// Auto-mark active students as absent on ended past regular class days
// Safeguards: NEVER marks weekends, holidays, teacher-absent protected dates, future dates, or dates before student.createdAt.
function finalizeAutoAbsences(classId, rangeStart, rangeEnd) {
  const data = dbLoad();
  const halaqah = data.halaqah.find(h => h.id === classId);
  if (!halaqah) return false;

  const students = data.students.filter(s => s.classId === classId);
  if (!students.length) return false;

  const tzNow = getNowInTimezone(halaqah.timezone);
  const todayStr = tzNow.dateStr;
  const cutoff = (halaqah.autoAbsentCutoff && /^\d{2}:\d{2}$/.test(halaqah.autoAbsentCutoff))
    ? halaqah.autoAbsentCutoff
    : '23:59';

  // Today is only finalized once the end-of-day cutoff has passed
  const latestFinalizable = tzNow.timeStr >= cutoff ? todayStr : addDaysYmd(todayStr, -1);
  const effectiveEnd = (rangeEnd && rangeEnd < latestFinalizable) ? rangeEnd : latestFinalizable;
  const defaultLookbackStart = addDaysYmd(todayStr, -60);

  const existingKeys = new Set(data.records.map(r => `${r.studentId}_${r.date}`));
  let changed = false;

  students.forEach(s => {
    const createdDate = getStudentEffectiveCreatedDate(s, data.records, todayStr);
    // Persist inferred createdAt on legacy students so future runs stay deterministic
    if (!s.createdAt) {
      s.createdAt = createdDate;
      changed = true;
    }

    let start = rangeStart || defaultLookbackStart;
    if (start < createdDate) start = createdDate;
    if (start > effectiveEnd) return;

    let cursor = start;
    let guard = 0;
    while (cursor <= effectiveEnd && guard < 366) {
      guard++;
      // Never future, never weekend, never holiday, never teacher-absent protected date
      if (cursor <= todayStr && !getOffDayInfo(halaqah, cursor).isOff && !isTeacherAbsenceProtectedDate(halaqah, cursor)) {
        const key = `${s.id}_${cursor}`;
        if (!existingKeys.has(key)) {
          data.records.unshift({
            studentId:       s.id,
            classId:         classId,
            date:            cursor,
            attendance:      'absent',
            autoAbsent:      true,
            teacherComments: '',
            noHifdh:         true,
            tahfidhEnabled:  false,
            murajaahEnabled: false
          });
          existingKeys.add(key);
          if (!s.attendance) s.attendance = {};
          s.attendance[cursor] = 'absent';
          changed = true;
        }
      }
      cursor = addDaysYmd(cursor, 1);
    }

    if (changed) {
      const sRecs = data.records.filter(r => r.studentId === s.id);
      s.absences = sRecs.filter(r => r.attendance === 'absent').length;
      s.late     = sRecs.filter(r => r.attendance === 'late').length;
    }
  });

  if (changed) {
    dbSave(data);
  }
  return changed;
}

// ===== Shared Attendance Math & Teacher's Absence Notice Protection =====
function isTeacherAbsentRecord(rec) {
  return Boolean(rec && (rec.attendance === 'teacher_absent' || rec.status === 'teacher_absent'));
}

/**
 * Single shared attendance calculation helper across all screens & reports.
 * Rules:
 * - `teacher_absent` dates add 0 absences and are excluded from the active-sessions denominator
 *   (`heldSessions`) so students keep their earned attendance rate (e.g. 4/4 = 100%).
 * - `teacher_absent` dates are never treated as missed/absent and never counted as recitation sessions.
 */
function computeAttendanceSummary(records) {
  const list = Array.isArray(records) ? records : [];
  let presentCount       = 0;
  let lateCount          = 0;
  let absentCount        = 0;
  let excusedCount       = 0;
  let teacherAbsentCount = 0;

  for (let i = 0; i < list.length; i++) {
    const r = list[i];
    if (!r) continue;
    const status = r.attendance || r.status || 'present';
    if (status === 'teacher_absent') {
      teacherAbsentCount++;
    } else if (status === 'absent') {
      absentCount++;
    } else if (status === 'late') {
      lateCount++;
    } else if (status === 'excused') {
      excusedCount++;
    } else {
      presentCount++;
    }
  }

  const heldSessions = presentCount + lateCount + absentCount + excusedCount;
  const presentRate = heldSessions > 0 ? Math.round((presentCount / heldSessions) * 100) : 0;
  const attendanceRate = heldSessions > 0 ? Math.round(((presentCount + lateCount) / heldSessions) * 100) : 0;

  return {
    totalRecords: list.length,
    heldSessions: heldSessions,
    presentCount: presentCount,
    lateCount: lateCount,
    absentCount: absentCount,
    excusedCount: excusedCount,
    teacherAbsentCount: teacherAbsentCount,
    presentRate: presentRate,
    attendanceRate: attendanceRate
  };
}

/**
 * Expands an inclusive [fromDate .. toDate] range using strictly local calendar dates
 * (new Date(y, m - 1, d)) so there are never UTC/timezone day-shift bugs.
 * Returns an array of 'YYYY-MM-DD' strings, or null if either date is invalid or toDate < fromDate.
 */
function expandDateRange(fromDate, toDate) {
  const s = String(fromDate || '').trim();
  const e = String(toDate == null || toDate === '' ? s : toDate).trim();
  const re = /^(\d{4})-(\d{2})-(\d{2})$/;
  const ms = re.exec(s);
  const me = re.exec(e);
  if (!ms || !me) return null;

  const sy = Number(ms[1]), sm = Number(ms[2]), sd = Number(ms[3]);
  const ey = Number(me[1]), em = Number(me[2]), ed = Number(me[3]);
  const startDt = new Date(sy, sm - 1, sd);
  const endDt   = new Date(ey, em - 1, ed);
  if (
    startDt.getFullYear() !== sy || startDt.getMonth() !== sm - 1 || startDt.getDate() !== sd ||
    endDt.getFullYear()   !== ey || endDt.getMonth()   !== em - 1 || endDt.getDate()   !== ed
  ) {
    return null;
  }
  if (endDt < startDt) return null;

  const out = [];
  const cursor = new Date(sy, sm - 1, sd);
  let guard = 0;
  while (cursor <= endDt && guard < 366) {
    guard++;
    const y = cursor.getFullYear();
    const m = String(cursor.getMonth() + 1).padStart(2, '0');
    const d = String(cursor.getDate()).padStart(2, '0');
    out.push(`${y}-${m}-${d}`);
    cursor.setDate(cursor.getDate() + 1);
  }
  return out;
}

function _normalizeTeacherAbsenceNotice(n) {
  if (!n || typeof n !== 'object') return null;
  const fromDate = String(n.fromDate || n.date || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fromDate)) return null;
  const rawTo = String(n.toDate || fromDate).trim();
  const toDate = (/^\d{4}-\d{2}-\d{2}$/.test(rawTo) && rawTo >= fromDate) ? rawTo : fromDate;
  const dates = expandDateRange(fromDate, toDate) || [fromDate];
  return Object.assign({}, n, {
    date: fromDate,
    fromDate: fromDate,
    toDate: toDate,
    dayCount: dates.length,
    resumeDate: /^\d{4}-\d{2}-\d{2}$/.test(String(n.resumeDate || '').trim()) ? String(n.resumeDate).trim() : ''
  });
}

function getClassTeacherAbsences(halaqah) {
  if (!halaqah || !Array.isArray(halaqah.teacherAbsenceNotices)) return [];
  return halaqah.teacherAbsenceNotices
    .map(_normalizeTeacherAbsenceNotice)
    .filter(Boolean)
    .sort((a, b) => b.fromDate.localeCompare(a.fromDate));
}

function getTeacherAbsenceForDate(halaqah, dateStr) {
  if (!halaqah || !dateStr) return null;
  const list = getClassTeacherAbsences(halaqah);
  for (let i = 0; i < list.length; i++) {
    const n = list[i];
    if (dateStr >= n.fromDate && dateStr <= n.toDate) return n;
  }
  return null;
}

function isTeacherAbsenceProtectedDate(halaqah, dateStr) {
  const notice = getTeacherAbsenceForDate(halaqah, dateStr);
  return Boolean(notice && notice.protectAttendance);
}

function getTeacherAbsencesInPeriod(halaqah, fromDate, toDate) {
  if (!halaqah || !fromDate || !toDate || fromDate > toDate) return [];
  return getClassTeacherAbsences(halaqah)
    .filter(n => n.protectAttendance && n.toDate >= fromDate && n.fromDate <= toDate)
    .sort((a, b) => a.fromDate.localeCompare(b.fromDate));
}

function getExistingRecordsForDateRange(classId, fromDate, toDate, ignoreNoticeId) {
  const dates = expandDateRange(fromDate, toDate);
  if (!classId || !dates || !dates.length) {
    return { datesWithRecords: [], count: 0, records: [] };
  }
  const dateSet = new Set(dates);
  const data = dbLoad();
  const matched = data.records.filter(r => {
    if (r.classId !== classId || !dateSet.has(r.date)) return false;
    if (r.autoAbsent) return false;
    if (isTeacherAbsentRecord(r)) {
      if (!ignoreNoticeId || r.teacherAbsenceNoticeId === ignoreNoticeId) return false;
    }
    return true;
  });
  const datesWithRecords = Array.from(new Set(matched.map(r => r.date))).sort();
  return { datesWithRecords, count: matched.length, records: matched };
}

function getExistingRecordsForDate(classId, dateStr, ignoreNoticeId) {
  return getExistingRecordsForDateRange(classId, dateStr, dateStr, ignoreNoticeId).records;
}

function _removeTeacherAbsenceMarkersInData(data, classId, noticeId, dateListOrSingle) {
  const dates = Array.isArray(dateListOrSingle)
    ? dateListOrSingle
    : (dateListOrSingle ? [dateListOrSingle] : []);
  const dateSet = new Set(dates);
  let removedCount = 0;
  const affectedDates = new Set(dates);

  data.records = data.records.filter(r => {
    if (r.classId !== classId) return true;
    if (!isTeacherAbsentRecord(r)) return true;
    const matchesNotice = Boolean(noticeId && r.teacherAbsenceNoticeId === noticeId);
    const matchesDate = Boolean(dateSet.has(r.date) && (!r.teacherAbsenceNoticeId || !noticeId || r.teacherAbsenceNoticeId === noticeId));
    if (matchesNotice || matchesDate) {
      affectedDates.add(r.date);
      removedCount++;
      return false;
    }
    return true;
  });

  data.students.forEach(s => {
    if (s.classId !== classId) return;
    if (s.attendance) {
      affectedDates.forEach(d => {
        if (s.attendance[d] === 'teacher_absent') {
          delete s.attendance[d];
        }
      });
    }
    const sRecs = data.records.filter(r => r.studentId === s.id);
    s.absences = sRecs.filter(r => r.attendance === 'absent').length;
    s.late     = sRecs.filter(r => r.attendance === 'late').length;
  });
  return removedCount;
}

/**
 * Saves or updates a single-day or multi-day (fromDate -> toDate) Teacher's Absence Notice
 * and applies/removes protected `teacher_absent` markers across every day in [fromDate .. toDate]
 * without silently overwriting existing real student records.
 */
function saveTeacherAbsenceNotice(classId, noticeInput, options) {
  const opts = options || {};
  const strategy = opts.existingStrategy === 'overwrite' ? 'overwrite' : 'skip';
  if (!classId || !noticeInput) {
    return { ok: false, error: 'invalid_date' };
  }

  const fromDate = String(noticeInput.fromDate || noticeInput.date || '').trim();
  const toDate   = String(noticeInput.toDate == null || noticeInput.toDate === '' ? fromDate : noticeInput.toDate).trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fromDate) || !/^\d{4}-\d{2}-\d{2}$/.test(toDate)) {
    return { ok: false, error: 'invalid_date' };
  }
  if (toDate < fromDate) {
    return { ok: false, error: 'end_before_start' };
  }
  const rangeDates = expandDateRange(fromDate, toDate);
  if (!rangeDates || !rangeDates.length) {
    return { ok: false, error: 'invalid_date' };
  }

  const data = dbLoad();
  const halaqah = data.halaqah.find(h => h.id === classId);
  if (!halaqah) return { ok: false, error: 'class_not_found' };

  if (!Array.isArray(halaqah.teacherAbsenceNotices)) {
    halaqah.teacherAbsenceNotices = [];
  }

  const mode = (noticeInput.mode === 'self_study' || noticeInput.mode === 'substitute')
    ? noticeInput.mode
    : 'cancelled';
  const protectAttendance = mode === 'substitute'
    ? false
    : Boolean(noticeInput.protectAttendance !== false);

  const nowIso = new Date().toISOString();
  const existingIdx = noticeInput.id
    ? halaqah.teacherAbsenceNotices.findIndex(n => n.id === noticeInput.id)
    : halaqah.teacherAbsenceNotices.findIndex(n => (n.fromDate || n.date) === fromDate && (n.toDate || n.date) === toDate);

  const prevNotice = existingIdx >= 0 ? _normalizeTeacherAbsenceNotice(halaqah.teacherAbsenceNotices[existingIdx]) : null;
  const noticeId = (prevNotice && prevNotice.id) || noticeInput.id || ('tan_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7));

  // If editing an existing notice, first remove ONLY its previous auto-created teacher_absent markers
  // so shortened/shifted ranges cleanly release dropped dates without touching unrelated records.
  let removedCount = 0;
  if (prevNotice) {
    const prevDates = expandDateRange(prevNotice.fromDate, prevNotice.toDate) || [prevNotice.fromDate];
    removedCount = _removeTeacherAbsenceMarkersInData(data, classId, noticeId, prevDates);
  }

  const rawResume = String(noticeInput.resumeDate || '').trim();
  const resumeDate = /^\d{4}-\d{2}-\d{2}$/.test(rawResume) ? rawResume : '';

  const notice = {
    id: noticeId,
    date: fromDate,
    fromDate: fromDate,
    toDate: toDate,
    dayCount: rangeDates.length,
    resumeDate: resumeDate,
    mode: mode,
    protectAttendance: protectAttendance,
    substituteName: mode === 'substitute' ? String(noticeInput.substituteName || '').trim() : '',
    reason: String(noticeInput.reason || '').trim(),
    note: String(noticeInput.note || '').trim(),
    lang: (noticeInput.lang === 'en' || noticeInput.lang === 'bilingual') ? noticeInput.lang : 'ar',
    createdAt: (prevNotice && prevNotice.createdAt) || nowIso,
    updatedAt: nowIso
  };

  if (existingIdx >= 0) {
    halaqah.teacherAbsenceNotices[existingIdx] = notice;
  } else {
    halaqah.teacherAbsenceNotices.unshift(notice);
  }

  let protectedCount = 0;
  let skippedCount = 0;
  const skippedDatesSet = new Set();

  if (!protectAttendance) {
    if (!prevNotice) {
      removedCount = _removeTeacherAbsenceMarkersInData(data, classId, notice.id, rangeDates);
    }
  } else {
    const classStudents = data.students.filter(s => s.classId === classId);
    classStudents.forEach(s => {
      rangeDates.forEach(d => {
        const recIdx = data.records.findIndex(r => r.studentId === s.id && r.date === d);
        const existingRec = recIdx >= 0 ? data.records[recIdx] : null;
        const isRealExisting = Boolean(
          existingRec &&
          !existingRec.autoAbsent &&
          !isTeacherAbsentRecord(existingRec)
        );

        if (isRealExisting && strategy !== 'overwrite') {
          skippedCount++;
          skippedDatesSet.add(d);
          return;
        }

        const markerRec = {
          studentId: s.id,
          classId: classId,
          date: d,
          attendance: 'teacher_absent',
          status: 'teacher_absent',
          teacherAbsenceNoticeId: notice.id,
          teacherAbsenceMeta: {
            noticeId: notice.id,
            date: d,
            fromDate: fromDate,
            toDate: toDate,
            resumeDate: resumeDate,
            mode: notice.mode,
            substituteName: notice.substituteName,
            note: notice.note,
            lang: notice.lang
          },
          teacherComments: '',
          noHifdh: true,
          tahfidhEnabled: false,
          murajaahEnabled: false
        };

        if (recIdx >= 0) {
          data.records[recIdx] = markerRec;
        } else {
          data.records.unshift(markerRec);
        }

        if (!s.attendance) s.attendance = {};
        s.attendance[d] = 'teacher_absent';
        protectedCount++;
      });

      const sRecs = data.records.filter(r => r.studentId === s.id);
      s.absences = sRecs.filter(r => r.attendance === 'absent').length;
      s.late     = sRecs.filter(r => r.attendance === 'late').length;
    });
  }

  const saved = dbSave(data);
  return {
    ok: Boolean(saved),
    notice: notice,
    dates: rangeDates,
    protectedCount: protectedCount,
    skippedCount: skippedCount,
    skippedDates: Array.from(skippedDatesSet).sort(),
    removedCount: removedCount
  };
}

function deleteTeacherAbsenceNotice(classId, noticeId) {
  if (!classId || !noticeId) return { ok: false, removedCount: 0 };
  const data = dbLoad();
  const halaqah = data.halaqah.find(h => h.id === classId);
  if (!halaqah || !Array.isArray(halaqah.teacherAbsenceNotices)) {
    return { ok: false, removedCount: 0 };
  }
  const idx = halaqah.teacherAbsenceNotices.findIndex(n => n.id === noticeId);
  if (idx < 0) return { ok: false, removedCount: 0 };
  const target = _normalizeTeacherAbsenceNotice(halaqah.teacherAbsenceNotices[idx]);
  halaqah.teacherAbsenceNotices.splice(idx, 1);
  const targetDates = target ? (expandDateRange(target.fromDate, target.toDate) || [target.fromDate]) : [];
  const removedCount = _removeTeacherAbsenceMarkersInData(data, classId, noticeId, targetDates);
  const saved = dbSave(data);
  return { ok: Boolean(saved), removedCount: removedCount, notice: target };
}

// ===== Unified Student Report-Sent Tracking (Local Calendar Keys, Zero UTC Shift) =====
const REPORT_SENT_STORAGE_KEY = 'tahfidh_report_sent_v1';

function normalizeReportStudentId(studentId) {
  return String(studentId == null ? '' : studentId).trim();
}

function getLocalWeekStartStr(refDate) {
  let d;
  if (typeof refDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(refDate)) {
    const p = refDate.split('-').map(Number);
    d = new Date(p[0], p[1] - 1, p[2]);
  } else if (refDate instanceof Date) {
    d = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate());
  } else {
    const now = new Date();
    d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }
  // Saturday as first day of the week (consistent with existing class.js & student-detail.js)
  const day = d.getDay(); // 0=Sun .. 6=Sat
  const diff = (day >= 6) ? 0 : (day + 1);
  d.setDate(d.getDate() - diff);
  return localDateStr(d);
}

function getReportPeriodKey(reportType, options) {
  const opts = options || {};
  const type = String(reportType || 'weekly').trim().toLowerCase();
  if (opts.periodKey) return String(opts.periodKey).trim();
  if (type === 'exam') {
    const eid = String(opts.examId || opts.refId || '').trim();
    return eid ? ('exam:' + eid) : ('exam:' + localDateStr(opts.refDate));
  }
  if (type === 'daily') {
    const dStr = (typeof opts.refDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(opts.refDate))
      ? opts.refDate
      : localDateStr(opts.refDate instanceof Date ? opts.refDate : new Date());
    return 'day:' + dStr;
  }
  if (type === 'monthly') {
    const dStr = (typeof opts.refDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(opts.refDate))
      ? opts.refDate
      : localDateStr(opts.refDate instanceof Date ? opts.refDate : new Date());
    return 'month:' + dStr.slice(0, 7);
  }
  return 'week:' + getLocalWeekStartStr(opts.refDate);
}

function _makeReportSentCompositeKey(studentId, reportType, periodKey) {
  return normalizeReportStudentId(studentId) + '::' + String(reportType || 'weekly').trim().toLowerCase() + '::' + String(periodKey || '').trim();
}

function _loadReportSentMap() {
  try {
    const raw = localStorage.getItem(REPORT_SENT_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) ? parsed : {};
  } catch (_) {
    return {};
  }
}

function _saveReportSentMap(map) {
  try {
    localStorage.setItem(REPORT_SENT_STORAGE_KEY, JSON.stringify(map || {}));
    return true;
  } catch (_) {
    return false;
  }
}

function _notifyReportSentChanged(detail) {
  try {
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
      window.dispatchEvent(new CustomEvent('tahfidh:report-sent-changed', { detail: detail || {} }));
    }
  } catch (_) {}
}

function markReportSentStatus(studentId, reportType, options) {
  const sid = normalizeReportStudentId(studentId);
  if (!sid) return null;
  const type = String(reportType || 'weekly').trim().toLowerCase();
  const opts = options || {};
  const periodKey = getReportPeriodKey(type, opts);
  const sentAt = (typeof opts.sentAt === 'string' && opts.sentAt) ? opts.sentAt : new Date().toISOString();
  const entry = {
    studentId: sid,
    reportType: type,
    periodKey: periodKey,
    sentAt: sentAt
  };

  const map = _loadReportSentMap();
  map[_makeReportSentCompositeKey(sid, type, periodKey)] = entry;
  _saveReportSentMap(map);

  // Keep legacy student.lastWeeklyReport / lastMonthlyReport in sync for backward compatibility
  if (type === 'weekly' || type === 'monthly') {
    const data = dbLoad();
    const student = data.students.find(s => normalizeReportStudentId(s.id) === sid);
    if (student) {
      const todayLocal = (typeof opts.refDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(opts.refDate))
        ? opts.refDate
        : localDateStr(opts.refDate instanceof Date ? opts.refDate : new Date());
      if (type === 'weekly')  student.lastWeeklyReport  = todayLocal;
      if (type === 'monthly') student.lastMonthlyReport = todayLocal;
      dbSave(data);
    }
  }

  _notifyReportSentChanged({ action: 'mark', entry: entry });
  return entry;
}

function unmarkReportSentStatus(studentId, reportType, options) {
  const sid = normalizeReportStudentId(studentId);
  if (!sid) return false;
  const type = String(reportType || 'weekly').trim().toLowerCase();
  const opts = options || {};
  const periodKey = getReportPeriodKey(type, opts);
  const key = _makeReportSentCompositeKey(sid, type, periodKey);

  const map = _loadReportSentMap();
  const existed = Boolean(map[key]);
  if (existed) {
    delete map[key];
    _saveReportSentMap(map);
  }

  // Also clear legacy field if it belongs to the same period
  if (type === 'weekly' || type === 'monthly') {
    const data = dbLoad();
    const student = data.students.find(s => normalizeReportStudentId(s.id) === sid);
    if (student) {
      let modified = false;
      if (type === 'weekly' && student.lastWeeklyReport) {
        const weekStart = getLocalWeekStartStr(opts.refDate);
        if (student.lastWeeklyReport >= weekStart) {
          student.lastWeeklyReport = '';
          modified = true;
        }
      }
      if (type === 'monthly' && student.lastMonthlyReport) {
        const monthPrefix = periodKey.replace(/^month:/, '');
        if (student.lastMonthlyReport.slice(0, 7) === monthPrefix) {
          student.lastMonthlyReport = '';
          modified = true;
        }
      }
      if (modified) dbSave(data);
    }
  }

  _notifyReportSentChanged({ action: 'unmark', studentId: sid, reportType: type, periodKey: periodKey });
  return true;
}

function getReportSentStatus(studentId, reportType, options) {
  const sid = normalizeReportStudentId(studentId);
  if (!sid) return null;
  const type = String(reportType || 'weekly').trim().toLowerCase();
  const opts = options || {};
  const periodKey = getReportPeriodKey(type, opts);
  const map = _loadReportSentMap();
  const direct = map[_makeReportSentCompositeKey(sid, type, periodKey)];
  if (direct && direct.sentAt) return direct;

  // Backward-compatible fallback for legacy student.lastWeeklyReport / lastMonthlyReport
  if (type === 'weekly' || type === 'monthly') {
    const student = opts.student || (typeof getStudentById === 'function' ? getStudentById(sid) : null);
    if (student) {
      if (type === 'weekly' && student.lastWeeklyReport) {
        const weekStart = getLocalWeekStartStr(opts.refDate);
        const weekEnd   = addDaysYmd(weekStart, 6);
        if (student.lastWeeklyReport >= weekStart && student.lastWeeklyReport <= weekEnd) {
          return {
            studentId: sid,
            reportType: 'weekly',
            periodKey: periodKey,
            sentAt: student.lastWeeklyReport + 'T00:00:00'
          };
        }
      }
      if (type === 'monthly' && student.lastMonthlyReport) {
        const monthPrefix = periodKey.replace(/^month:/, '');
        if (student.lastMonthlyReport.slice(0, 7) === monthPrefix) {
          return {
            studentId: sid,
            reportType: 'monthly',
            periodKey: periodKey,
            sentAt: student.lastMonthlyReport + 'T00:00:00'
          };
        }
      }
    }
  }
  return null;
}

function isReportSentForPeriod(studentId, reportType, options) {
  return Boolean(getReportSentStatus(studentId, reportType, options));
}

// Convert Western digits to Arabic-Indic digits when in Arabic locale
function toLocaleDigits(val, isAr) {
  const s = String(val == null ? '' : val);
  if (!isAr) return s;
  const map = ['٠','١','٢','٣','٤','٥','٦','٧','٨','٩'];
  return s.replace(/\d/g, d => map[Number(d)]);
}

// ===== Quran Ayah Bookmarks (Persisted in DB & JSON Backups) =====
const LEGACY_QURAN_BK_KEY = 'quranBookmarks';

function _normalizeQuranBookmark(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const page = parseInt(raw.page, 10);
  const surah = parseInt(raw.surah != null ? raw.surah : raw.surahNum, 10) || 1;
  const ayah = parseInt(raw.ayah, 10);
  if (!Number.isFinite(page) || page < 1 || page > 604) return null;
  const safeAyah = Number.isFinite(ayah) && ayah >= 1 ? ayah : 0;
  return {
    surah: Math.max(1, Math.min(114, surah)),
    ayah: safeAyah,
    page: page,
    surahNameAr: String(raw.surahNameAr || raw.surah || '').trim(),
    surahNameEn: String(raw.surahNameEn || raw.surahEn || '').trim(),
    previewText: String(raw.previewText || '').trim().slice(0, 120),
    createdAt: String(raw.createdAt || raw.time || new Date().toISOString())
  };
}

function getQuranBookmarks() {
  const data = dbLoad();
  let list = Array.isArray(data.quranBookmarks) ? data.quranBookmarks : [];

  // One-time non-destructive migration from legacy localStorage('quranBookmarks') if db has none
  if (!list.length) {
    try {
      const legacyRaw = localStorage.getItem(LEGACY_QURAN_BK_KEY);
      if (legacyRaw) {
        const parsed = JSON.parse(legacyRaw);
        if (Array.isArray(parsed) && parsed.length) {
          const migrated = parsed.map(_normalizeQuranBookmark).filter(Boolean);
          if (migrated.length) {
            data.quranBookmarks = migrated;
            dbSave(data);
            list = migrated;
          }
        }
      }
    } catch (_) {}
  }

  return list.map(_normalizeQuranBookmark).filter(Boolean);
}

function upsertQuranBookmark(bmInput) {
  const clean = _normalizeQuranBookmark(bmInput);
  if (!clean) return { ok: false, bookmark: null, replaced: null };

  const data = dbLoad();
  const list = Array.isArray(data.quranBookmarks)
    ? data.quranBookmarks.map(_normalizeQuranBookmark).filter(Boolean)
    : [];

  const prevSnapshot = list.map(b => Object.assign({}, b));
  const matchIdx = list.findIndex(b =>
    clean.ayah > 0
      ? (b.surah === clean.surah && b.ayah === clean.ayah)
      : (b.ayah === 0 && b.page === clean.page)
  );

  let replaced = null;
  if (matchIdx >= 0) {
    replaced = Object.assign({}, list[matchIdx]);
    list.splice(matchIdx, 1);
  }
  list.unshift(clean);
  data.quranBookmarks = list;

  const saved = dbSave(data);
  return { ok: Boolean(saved), bookmark: saved ? clean : null, replaced, prevSnapshot };
}

function deleteQuranBookmark(surah, ayah, page) {
  const data = dbLoad();
  const list = Array.isArray(data.quranBookmarks)
    ? data.quranBookmarks.map(_normalizeQuranBookmark).filter(Boolean)
    : [];

  const targetSurah = parseInt(surah, 10) || 0;
  const targetAyah  = parseInt(ayah, 10) || 0;
  const targetPage  = parseInt(page, 10) || 0;
  const beforeLen   = list.length;

  const next = list.filter(b => {
    if (targetAyah > 0 && targetSurah > 0) {
      return !(b.surah === targetSurah && b.ayah === targetAyah);
    }
    if (targetPage > 0) {
      return !(b.page === targetPage && b.ayah === 0);
    }
    return true;
  });

  if (next.length === beforeLen) return false;
  data.quranBookmarks = next;
  return dbSave(data);
}

function setQuranBookmarks(list) {
  const data = dbLoad();
  data.quranBookmarks = Array.isArray(list) ? list.map(_normalizeQuranBookmark).filter(Boolean) : [];
  return dbSave(data);
}

// ===== Backup / Restore =====
async function exportDB() {
  const data = dbLoad();
  const exportPayload = (typeof TahfidhPhotoStore !== 'undefined' && TahfidhPhotoStore && typeof TahfidhPhotoStore.inlinePhotosForExport === 'function')
    ? await TahfidhPhotoStore.inlinePhotosForExport(data)
    : data;
  const blob = new Blob([JSON.stringify(exportPayload, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `tahfidh_backup_${localDateStr()}.json`;
  a.click();
  // Reset backup reminder timestamp & record counter after manual export
  recordBackupCompleted();
}

function importDB(jsonText) {
  try {
    const parsed = JSON.parse(jsonText);
    if (!_isValidDbShape(parsed)) throw new Error('invalid');
    const clean = migrateDb({
      schemaVersion: parsed.schemaVersion,
      halaqah: parsed.halaqah,
      students: parsed.students,
      records: parsed.records,
      quranBookmarks: Array.isArray(parsed.quranBookmarks) ? parsed.quranBookmarks : []
    });
    const saved = dbSave(clean);
    if (saved && typeof TahfidhPhotoStore !== 'undefined' && TahfidhPhotoStore && typeof TahfidhPhotoStore.migrateInlinePhotosFromDb === 'function') {
      TahfidhPhotoStore.migrateInlinePhotosFromDb().catch(() => {});
    }
    return saved;
  } catch { return false; }
}

// ===== Last auto-backup info (for settings page display) =====
function getLastBackupTime() {
  const ts = localStorage.getItem(DB_BACKUP_TS);
  if (!ts) return null;
  return new Date(ts);
}

// ===== Rate App Prompt — once per version =====
const APP_VERSION      = '1.3.0';
const RATE_PROMPT_KEY  = 'tahfidh_rate_prompted_v';

function checkRatePrompt() {
  try {
    // Only show on home tab / index.html
    const activeTab = document.body && document.body.dataset ? document.body.dataset.activeTab : '';
    const page = location.pathname.split('/').pop() || 'index.html';
    if (activeTab ? activeTab !== 'home' : (page !== 'index.html' && page !== '')) return;

    // Already prompted for this version
    if (localStorage.getItem(RATE_PROMPT_KEY + APP_VERSION)) return;

    // Only if there's actual data (real user)
    const data = dbLoad();
    if (!data.students.length && !data.records.length) return;

    // Show while page is visible after initial load / splash finishes
    setTimeout(function() {
      if (document.visibilityState === 'visible') {
        _showRatePrompt();
      }
    }, 3500);
  } catch {}
}

function _showRatePrompt() {
  try {
    if (localStorage.getItem(RATE_PROMPT_KEY + APP_VERSION)) return;
    const modal = document.getElementById('ratePromptModal');
    if (!modal) return;
    localStorage.setItem(RATE_PROMPT_KEY + APP_VERSION, '1');
    modal.classList.add('show');
  } catch {}
}