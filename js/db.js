// js/db.js
const DB_KEY        = "tahfidh_tracker_db";
const DB_BACKUP_KEY = "tahfidh_tracker_db_backup";   // auto-backup copy
const DB_BACKUP_TS  = "tahfidh_tracker_backup_ts";   // last backup timestamp
const DB_REMIND_KEY = "tahfidh_tracker_remind_ts";   // last reminder timestamp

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

function _stripPhotosForCompactBackup(data) {
  return {
    halaqah: data.halaqah.map(h => h && h.teacherPhoto ? Object.assign({}, h, { teacherPhoto: '' }) : h),
    students: data.students.map(s => s && s.studentPhoto ? Object.assign({}, s, { studentPhoto: '' }) : s),
    records: data.records,
  };
}

// ── Core load/save ────────────────────────────────────────────────────────
function dbLoad() {
  const raw = localStorage.getItem(DB_KEY);
  if (!raw) return _tryEmergencyRestore();
  try {
    const parsed = JSON.parse(raw);
    if (!_isValidDbShape(parsed)) return _tryEmergencyRestore();
    // Sanity check — if parsed is empty but backup has data, restore
    const isEmpty = !parsed.halaqah.length && !parsed.students.length && !parsed.records.length;
    if (isEmpty) return _tryEmergencyRestore();
    return parsed;
  } catch {
    return _tryEmergencyRestore();
  }
}

function dbSave(data) {
  const serialized = JSON.stringify(data);
  try {
    localStorage.setItem(DB_KEY, serialized);
  } catch (e) {
    // Primary save failed (likely QuotaExceededError) — free backup slot and retry
    try {
      localStorage.removeItem(DB_BACKUP_KEY);
      localStorage.setItem(DB_KEY, serialized);
    } catch (err) {
      console.error('[DB] Failed to save data (storage quota exceeded):', err);
      alert(
        '⚠️ تعذّر حفظ البيانات لأن مساحة التخزين ممتلئة.\n' +
        'يُرجى تصدير نسخة احتياطية من الإعدادات أو تقليل الصور المرفوعة.\n\n' +
        '⚠️ Could not save data because browser storage is full.\n' +
        'Please export a backup from Settings or remove large photos.'
      );
      return false;
    }
  }
  _autoBackup(data, serialized);
  return true;
}

function dbClearAll() {
  localStorage.removeItem(DB_KEY);
  localStorage.removeItem(DB_BACKUP_KEY);
  localStorage.removeItem(DB_BACKUP_TS);
  localStorage.removeItem(DB_REMIND_KEY);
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
  const empty = { halaqah: [], students: [], records: [] };
  try {
    const raw = localStorage.getItem(DB_BACKUP_KEY);
    if (!raw) return empty;
    const parsed = JSON.parse(raw);
    if (!_isValidDbShape(parsed)) return empty;
    const hasData = parsed.halaqah.length || parsed.students.length || parsed.records.length;
    if (!hasData) return empty;
    // Restore main key from backup
    try {
      localStorage.setItem(DB_KEY, raw);
    } catch {}
    console.warn('[DB] Main data was missing — restored from auto-backup ✅');
    _showRestoreNotice();
    return parsed;
  } catch {
    return empty;
  }
}

// ── Show a notice when auto-restore happens ───────────────────────────────
function _showRestoreNotice() {
  setTimeout(function() {
    const msg =
      '⚠️ تم استعادة بياناتك تلقائيًا من النسخة الاحتياطية.\n' +
      'يُرجى تصدير نسخة احتياطية الآن من الإعدادات.\n\n' +
      '⚠️ Your data was automatically restored from backup.\n' +
      'Please export a backup now from Settings.';
    alert(msg);
  }, 1000);
}

// ── Weekly backup reminder ────────────────────────────────────────────────
function checkBackupReminder() {
  try {
    const last = localStorage.getItem(DB_REMIND_KEY);
    const now  = Date.now();
    const week = 7 * 24 * 60 * 60 * 1000;
    if (last && (now - parseInt(last)) < week) return;

    // Only remind if there's actual data
    const data = dbLoad();
    if (!data.students.length && !data.records.length) return;

    localStorage.setItem(DB_REMIND_KEY, String(now));

    const msg =
      '💾 تذكير: يُنصح بتصدير نسخة احتياطية من بياناتك أسبوعيًا.\n' +
      'هل تريد الذهاب إلى الإعدادات الآن؟\n\n' +
      '💾 Reminder: It is recommended to export a backup weekly.\n' +
      'Go to Settings now?';

    if (confirm(msg)) {
      if (typeof navigateToTab === 'function') {
        navigateToTab('settings');
      } else {
        window.location.href = 'settings.html';
      }
    }
  } catch {}
}

// ===== Halaqah (Classes) =====
function getHalaqahById(classId) {
  return dbLoad().halaqah.find(h => h.id === classId) || null;
}

function saveClass(halaqah) {
  const data = dbLoad();
  const idx = data.halaqah.findIndex(h => h.id === halaqah.id);
  if (idx >= 0) data.halaqah[idx] = halaqah;
  else data.halaqah.push(halaqah);
  return dbSave(data);
}

function deleteClass(classId) {
  const data = dbLoad();
  const studentIds = data.students.filter(s => s.classId === classId).map(s => s.id);
  data.halaqah  = data.halaqah.filter(h => h.id !== classId);
  data.students = data.students.filter(s => s.classId !== classId);
  data.records  = data.records.filter(r => !studentIds.includes(r.studentId));
  return dbSave(data);
}

// ===== Students =====
function getStudentById(studentId) {
  return dbLoad().students.find(s => s.id === studentId) || null;
}

function getStudentsByClass(classId) {
  return dbLoad().students.filter(s => s.classId === classId);
}

function saveStudent(student) {
  const data = dbLoad();
  const idx = data.students.findIndex(s => s.id === student.id);
  if (idx >= 0) data.students[idx] = student;
  else data.students.push(student);
  return dbSave(data);
}

function deleteStudent(studentId) {
  const data = dbLoad();
  data.students = data.students.filter(s => s.id !== studentId);
  data.records  = data.records.filter(r => r.studentId !== studentId);
  return dbSave(data);
}

// ===== Records =====
function upsertDailyRecord(record) {
  const data = dbLoad();
  const key = `${record.studentId}_${record.date}`;
  const idx = data.records.findIndex(r => `${r.studentId}_${r.date}` === key);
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
  return dbSave(data);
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

// ===== Backup / Restore =====
function exportDB() {
  const data = dbLoad();
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `tahfidh_backup_${localDateStr()}.json`;
  a.click();
  // Reset reminder timer after manual export
  localStorage.setItem(DB_REMIND_KEY, String(Date.now()));
}

function importDB(jsonText) {
  try {
    const parsed = JSON.parse(jsonText);
    if (!_isValidDbShape(parsed)) throw new Error('invalid');
    const clean = {
      halaqah: parsed.halaqah,
      students: parsed.students,
      records: parsed.records,
    };
    return dbSave(clean);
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