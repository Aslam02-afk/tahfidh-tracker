// js/reports.js

function ratingToScore(rating) {
  if (!rating) return 0;
  const r = rating.trim();
  if (r === 'ممتاز'          || r === 'Excellent')         return 4;
  if (r === 'جيد جدًا'       || r === 'Very Good')         return 3;
  if (r === 'جيد'             || r === 'Good')              return 2;
  if (r === 'مقبول'           || r === 'Acceptable')        return 1.5;
  if (r === 'يحتاج تحسين'    || r === 'Needs Improvement') return 1;
  if (r === 'ضعيف'            || r === 'Weak')              return 1;
  return 0;
}

function scoreToRating(avg) {
  const isAr = getLang() === 'ar';
  if (avg >= 3.5) return isAr ? 'ممتاز'   : 'Excellent';
  if (avg >= 2.5) return isAr ? 'جيد جدًا' : 'Very Good';
  if (avg >= 1.5) return isAr ? 'جيد'     : 'Good';
  return isAr ? 'ضعيف' : 'Weak';
}

function getDayName(dateStr) {
  const locale = getLang() === 'en' ? 'en-US' : 'ar-SA';
  return new Date(dateStr + 'T00:00:00').toLocaleDateString(locale, { weekday: 'long' });
}

function fmtDate(dateStr) {
  const locale = getLang() === 'en' ? 'en-US' : 'ar-SA';
  return new Date(dateStr + 'T00:00:00').toLocaleDateString(locale);
}

// ── Helpers ────────────────────────────────────────────────────────────────
function isAbsent(r)         { return r.attendance === 'absent'; }
function isExcused(r)        { return r.attendance === 'excused'; }
function isTeacherAbsent(r)  { return Boolean(r && (r.attendance === 'teacher_absent' || r.status === 'teacher_absent')); }
function tahfidhOff(r)       { return r.noHifdh || r.tahfidhEnabled === false; }
function murajaahOff(r)      { return r.murajaahEnabled === false; }
function noTahfidhRating(r)  { return !r.tahfidh || !r.tahfidh.rating; }
function noMurajaahRating(r) { return !r.murajaah || !r.murajaah.rating; }

function _resolveReportGenderTerms(student, halaqah) {
  const GT = typeof window !== 'undefined' ? window.TahfidhGenderTerms : null;
  const tg = GT ? GT.resolveTeacherGender(null, halaqah) : ((halaqah && halaqah.teacherGender === 'female') ? 'female' : 'male');
  const gg = GT ? GT.resolveClassGroupGender(halaqah) : ((halaqah && halaqah.classStudentGender) || tg);
  const sg = GT ? GT.resolveStudentGender(student, halaqah) : ((student && (student.gender === 'أنثى' || student.gender === 'female' || student.gender === 'Female')) ? 'female' : (gg === 'female' ? 'female' : 'male'));
  return {
    teacherGender: tg,
    classStudentGender: gg,
    studentGender: sg,
    teacher: GT ? GT.getTeacherTerms(tg) : { role: tg === 'female' ? 'المعلمة' : 'المعلم', notesLabel: tg === 'female' ? 'ملاحظات المعلمة' : 'ملاحظات المعلم', preparedByHeader: tg === 'female' ? 'إعداد / المعلمة' : 'إعداد / المعلم', absence: tg === 'female' ? 'اعتذار المعلمة' : 'اعتذار المعلم', absenceNotice: tg === 'female' ? 'إشعار اعتذار المعلمة' : 'إشعار اعتذار المعلم' },
    group: GT ? GT.getClassGroupTerms(gg) : { excused: gg === 'female' ? 'معذورات' : 'معذورون', excusedFullClause: gg === 'female' ? 'وتُعدّ الطالبات معذورات دون احتساب غياب.' : 'ويُعدّ الطلاب معذورين دون احتساب غياب.' },
    student: GT ? GT.getStudentTerms(sg) : { label: sg === 'female' ? 'الطالبة' : 'الطالب', nameLabel: sg === 'female' ? 'اسم الطالبة' : 'اسم الطالب', absent: sg === 'female' ? 'غائبة' : 'غائب', excused: sg === 'female' ? 'معذورة' : 'معذور', notTaken: sg === 'female' ? 'لم تؤدِّ' : 'لم يؤدِ' }
  };
}

function _taCellLabel(isAr, compact, halaqah) {
  if (typeof window !== 'undefined' && window.TahfidhTeacherAbsence && typeof window.TahfidhTeacherAbsence.getWeeklyAbsenceCellLabel === 'function') {
    return window.TahfidhTeacherAbsence.getWeeklyAbsenceCellLabel(isAr, compact, { halaqah });
  }
  if (compact) return isAr ? 'ع.م' : 'T.A.';
  if (!isAr) return 'Teacher Absence';
  return _resolveReportGenderTerms(null, halaqah).teacher.absence;
}

function _taLegendText(isAr, halaqah) {
  if (typeof window !== 'undefined' && window.TahfidhTeacherAbsence && typeof window.TahfidhTeacherAbsence.getWeeklyAbsenceLegend === 'function') {
    return window.TahfidhTeacherAbsence.getWeeklyAbsenceLegend(isAr, { halaqah });
  }
  if (!isAr) return "T.A. = Teacher's Absence Notice (Excused)";
  const g = _resolveReportGenderTerms(null, halaqah);
  return `ع.م = ${g.teacher.absenceNotice} (${g.group.excused})`;
}

function _taFormalFooterNote(dateStr, isAr, halaqah) {
  if (typeof window !== 'undefined' && window.TahfidhTeacherAbsence && typeof window.TahfidhTeacherAbsence.formatWeeklyAbsenceNote === 'function') {
    return window.TahfidhTeacherAbsence.formatWeeklyAbsenceNote(dateStr, isAr, { halaqah });
  }
  const formatted = fmtDate(dateStr);
  if (!isAr) return `Teacher's Absence Notice — ${formatted}: Session not held. Students are excused and not marked absent.`;
  const g = _resolveReportGenderTerms(null, halaqah);
  return `${g.teacher.absenceNotice} — ${formatted}: لم تُعقد الحلقة، ${g.group.excusedFullClause}`;
}

function _formatExamScope(examObj, isAr, fallbackExams, studentObj, classObj) {
  if (!examObj) return '—';
  let target = examObj;
  if ((!target.juzList || !target.juzList.length) && target._examId && Array.isArray(fallbackExams)) {
    const matched = fallbackExams.find(x => x.id === target._examId);
    if (matched) target = matched;
  }
  const st = studentObj || (target.studentId && typeof getStudentById === 'function' ? getStudentById(target.studentId) : null);
  const cls = classObj || (st && st.classId && typeof getHalaqahById === 'function' ? getHalaqahById(st.classId) : (target.classId && typeof getHalaqahById === 'function' ? getHalaqahById(target.classId) : null));
  const order = typeof getEffectiveJuzOrder === 'function' ? getEffectiveJuzOrder(st, cls) : 'standard';
  if (typeof window !== 'undefined' && window.TahfidhExam && typeof window.TahfidhExam.getExamDisplayScope === 'function') {
    return window.TahfidhExam.getExamDisplayScope(target, isAr, order);
  }
  return target.scopeLabel || '—';
}

// ── WhatsApp text block per day ────────────────────────────────────────────
function renderRecordBlock(r, course, isAr, studentExams, genderCtx) {
  const absent      = isAbsent(r);
  const excused     = isExcused(r);
  const taAbsent    = isTeacherAbsent(r);
  const dayName     = getDayName(r.date);
  const dateLabel   = fmtDate(r.date);
  const gCtx        = genderCtx || _resolveReportGenderTerms(null, null);
  const absentLbl   = isAr ? gCtx.student.absent   : 'Absent';
  const excusedLbl  = isAr ? gCtx.student.excused  : 'Excused';
  const notTaken    = isAr ? gCtx.student.notTaken : 'Not taken';
  const skipTahfidh = course !== 'hifdh';

  let block = dayName + ' – ' + dateLabel + '\n';

  if (taAbsent) {
    block += _taCellLabel(isAr, false, gCtx.halaqah) + ' (' + (isAr ? gCtx.student.excused : 'Excused') + ')\n\n';
    return block;
  }

  if (absent) {
    block += absentLbl + '\n';
    if (r.teacherComments) block += r.teacherComments + '\n';
    block += '\n';
    return block;
  }

  if (excused) {
    block += excusedLbl + '\n';
    if (r.teacherComments) block += r.teacherComments + '\n';
    block += '\n';
    return block;
  }

  if (r.sessionType === 'exam' && r.examSummary) {
    const ex = Object.assign({ _examId: r.examId }, r.examSummary);
    const gTxt = isAr ? (ex.gradeAr || '') : (ex.gradeEn || '');
    block += (isAr ? 'اختبار: ' : 'Exam: ') + _formatExamScope(ex, isAr, studentExams) + ' — ' + ex.percentage + '% (' + gTxt + ')\n';
    if (r.teacherComments) block += (isAr ? 'ملاحظة: ' : 'Note: ') + r.teacherComments + '\n';
    block += '\n';
    return block;
  }

  if ((r.sessionType === 'dars' || r.sessionType === 'lecture') && (r.lecture || r.dars)) {
    const lec = r.lecture || r.dars;
    block += (isAr ? 'درس / محاضرة: ' : 'Lecture: ') + (lec.topic || '—') + '\n';
    if (lec.note || r.teacherComments) block += (isAr ? 'ملاحظة: ' : 'Note: ') + (lec.note || r.teacherComments) + '\n';
    block += '\n';
    return block;
  }

  if (r.tilawah && (r.tilawah.surahFrom || r.tilawah.surahTo)) {
    const ti = r.tilawah;
    block += t('courseTilawah') + ': ' + (ti.surahFrom || '—') + (ti.ayahFrom ? ' (' + ti.ayahFrom + '–' + (ti.ayahTo || '') + ')' : '') + ' → ' + (ti.surahTo || ti.surahFrom || '—') + (ti.score != null ? ' [' + ti.score + '/100]' : '') + '\n';
    if (ti.notes || r.teacherComments) block += (isAr ? 'ملاحظة: ' : 'Note: ') + (ti.notes || r.teacherComments) + '\n';
    block += '\n';
    return block;
  }

  if (course === 'talqin') {
    const tq = r.talqin || {};
    if (tq.startedFrom || tq.endedAt) {
      block += t('courseTalqin') + ': ' + (tq.startedFrom || '—') + ' → ' + (tq.endedAt || '—') + '\n';
      if (tq.notes) block += (isAr ? 'ملاحظة: ' : 'Note: ') + tq.notes + '\n';
    } else {
      block += t('courseTalqin') + ': ' + notTaken + '\n';
    }
    if (r.teacherComments) block += (isAr ? 'ملاحظة: ' : 'Note: ') + r.teacherComments + '\n';
    block += '\n';
    return block;
  }

  if (course === 'qaida') {
    const qd = r.qaida || {};
    if (qd.bookName || qd.fromPage || qd.toPage) {
      block += t('courseQaida') + ': ' + (qd.bookName ? qd.bookName + ' — ' : '')
        + t('fromPage') + ' ' + (qd.fromPage || '—') + ' ' + t('toPage') + ' ' + (qd.toPage || '—') + '\n';
    } else {
      block += t('courseQaida') + ': ' + notTaken + '\n';
    }
    if (r.teacherComments) block += (isAr ? 'ملاحظة: ' : 'Note: ') + r.teacherComments + '\n';
    block += '\n';
    return block;
  }

  // Tahfidh
  if (!skipTahfidh) {
    if (tahfidhOff(r) || !r.tahfidh) {
      block += (isAr ? 'الحفظ: ' : 'Tahfidh: ') + notTaken + '\n';
    } else {
      block += t('rptNewMemorization') + '\n';
      block += (r.tahfidh.surahFrom || '') + ' (' + (r.tahfidh.ayahFrom || '') + '–' + (r.tahfidh.ayahTo || '') + ')\n';
      block += (isAr ? t('errors') : 'Errors') + ': ' + (r.tahfidh.errors || 0) + '\n';
      block += (isAr ? t('rating') : 'Rating') + ': ' + (r.tahfidh.rating || notTaken) + '\n';
    }
  }

  // Murajaah
  if (murajaahOff(r) || !r.murajaah) {
    block += (isAr ? 'المراجعة: ' : 'Murajaah: ') + notTaken + '\n';
  } else {
    block += t('rptRevision') + '\n';
    block += t('rptFrom') + ' ' + (r.murajaah.surahFrom || '') + ' ' + t('rptTo') + ' ' + (r.murajaah.surahTo || '') + '\n';
    block += (isAr ? t('errors') : 'Errors') + ': ' + (r.murajaah.errors || 0) + '\n';
    block += (isAr ? t('rating') : 'Rating') + ': ' + (r.murajaah.rating || notTaken) + '\n';
  }

  block += '\n';
  if (r.teacherComments) block += (isAr ? 'ملاحظة: ' : 'Note: ') + r.teacherComments + '\n';
  block += '\n';
  return block;
}

// ====================================================
// Student Picker Modal (for class.html Weekly/Monthly buttons)
// ====================================================
function showStudentReportPicker(type, classId) {
  const isAr     = getLang() === 'ar';
  const students = getStudentsByClass(classId);
  if (!students.length) { showToast(t('noStudentsAlert'), 'warn'); return; }

  const existing = document.getElementById('studentPickerModal');
  if (existing) existing.remove();

  const title = type === 'weekly'
    ? (isAr ? 'اختر طالباً للتقرير الأسبوعي' : 'Choose Student for Weekly Report')
    : (isAr ? 'اختر طالباً للتقرير الشهري'  : 'Choose Student for Monthly Report');

  const modal = document.createElement('div');
  modal.id = 'studentPickerModal';
  modal.className = 'tt-modal show';
  modal.innerHTML = `
    <div class="tt-modal-box" style="max-width:360px; max-height:80vh; display:flex; flex-direction:column;">
      <div class="tt-modal-header">
        <div class="tt-modal-title">${escapeHtml(title)}</div>
        <button type="button" class="tt-icon-btn" data-picker-close aria-label="Close">${typeof ttIcon === 'function' ? ttIcon('x', { size: 16 }) : ''}</button>
      </div>
      <div style="overflow-y:auto; display:flex; flex-direction:column; gap:8px; padding:6px 0;">
        ${students.map(s => `
          <button type="button" class="btn btn-secondary btn-full" style="text-align:start; display:flex; align-items:center; justify-content:space-between; padding:0.7rem 0.9rem;"
            data-pick-student="${escapeHtml(s.id)}">
            <span>${escapeHtml(s.name)}</span>
            <span style="font-size:0.75rem; opacity:0.65;">${escapeHtml(t(s.course === 'talqin' ? 'courseTalqin' : s.course === 'murajaah' ? 'courseMurajaah' : s.course === 'qaida' ? 'courseQaida' : 'courseHifdh'))}</span>
          </button>
        `).join('')}
      </div>
      <div class="tt-actions">
        <button type="button" class="btn btn-secondary" data-picker-close>${isAr ? 'إلغاء' : 'Cancel'}</button>
      </div>
    </div>
  `;
  modal.addEventListener('click', function(e) {
    if (e.target === modal || e.target.closest('[data-picker-close]')) {
      modal.remove();
      return;
    }
    const pickBtn = e.target.closest('[data-pick-student]');
    if (pickBtn) {
      const sid = pickBtn.dataset.pickStudent;
      modal.remove();
      showReportFormatModal(type, sid, classId);
    }
  });
  document.body.appendChild(modal);
}

// ====================================================
// Date Range Modal
// ====================================================
var _rptType      = '';
var _rptStudentId = '';
var _rptClassId   = '';

function showReportFormatModal(type, studentId, classId) {
  _rptType      = type;
  _rptStudentId = studentId;
  _rptClassId   = classId;

  // Show date range picker first
  _showDateRangeModal(type);
}

function _showDateRangeModal(type) {
  const isAr  = getLang() === 'ar';
  const today = localDateStr();

  // Default date range (local calendar dates)
  var fromDate, toDate = today;
  if (type === 'weekly') {
    var f = new Date(); f.setDate(f.getDate() - 6);
    fromDate = localDateStr(f);
  } else {
    var n = new Date();
    fromDate = localDateStr(new Date(n.getFullYear(), n.getMonth(), 1));
  }

  // Build modal HTML if not exists
  var existing = document.getElementById('dateRangeModal');
  if (existing) existing.remove();

  var modal = document.createElement('div');
  modal.id = 'dateRangeModal';
  modal.className = 'tt-modal show';
  modal.innerHTML = `
    <div class="tt-modal-box" style="max-width:340px;">
      <div class="tt-modal-header">
        <div class="tt-modal-title">${isAr ? 'اختر فترة التقرير' : 'Select Report Period'}</div>
        <button class="tt-icon-btn" onclick="closeDateRangeModal()" aria-label="Close">${typeof ttIcon === 'function' ? ttIcon('x', { size: 16 }) : ''}</button>
      </div>
      <div style="padding:12px 0;">
        <div class="form-group">
          <label class="form-label">${isAr ? 'من تاريخ' : 'From Date'}</label>
          <input id="rptFromDate" type="date" class="form-input" value="${fromDate}" max="${today}" />
        </div>
        <div class="form-group">
          <label class="form-label">${isAr ? 'إلى تاريخ' : 'To Date'}</label>
          <input id="rptToDate" type="date" class="form-input" value="${toDate}" max="${today}" />
        </div>
      </div>
      <div class="tt-actions">
        <button class="btn btn-secondary" onclick="closeDateRangeModal()">${isAr ? 'إلغاء' : 'Cancel'}</button>
        <button class="btn btn-primary" onclick="_submitDateRange()">${isAr ? 'التالي ←' : 'Next →'}</button>
      </div>
    </div>
  `;
  document.body.appendChild(modal);
}

function closeDateRangeModal() {
  var m = document.getElementById('dateRangeModal');
  if (m) m.remove();
}

function _submitDateRange() {
  var fromDate = document.getElementById('rptFromDate').value;
  var toDate   = document.getElementById('rptToDate').value;
  if (!fromDate || !toDate || fromDate > toDate) {
    showToast(getLang() === 'ar' ? 'تاريخ البداية يجب أن يكون قبل تاريخ النهاية' : 'From date must be before To date', 'warn');
    return;
  }
  closeDateRangeModal();
  _showFormatModal(fromDate, toDate);
}

function _ensureReportFmtModal() {
  var modal = document.getElementById('reportFmtModal');
  if (modal) return modal;
  modal = document.createElement('div');
  modal.id = 'reportFmtModal';
  modal.className = 'tt-modal';
  modal.onclick = function(event) { if (event.target === modal) closeReportFmtModal(); };
  modal.innerHTML = `
    <div class="tt-modal-box" style="max-width:340px;">
      <h3 style="margin:0 0 16px; font-size:1.05rem;">${escapeHtml(t('reportFmtTitle'))}</h3>
      <div style="display:flex; flex-direction:column; gap:10px;">
        <button type="button" class="btn btn-primary btn-full" style="padding:0.85rem; font-size:1rem; display:flex; align-items:center; justify-content:center; gap:10px;"
          onclick="submitReportFormat('pdf')">
          ${typeof ttIcon === 'function' ? ttIcon('printer', { size: 20 }) : ''}
          <span>${escapeHtml(t('reportFmtPdf'))}</span>
        </button>
        <button type="button" class="btn btn-secondary btn-full" style="padding:0.85rem; font-size:1rem; display:flex; align-items:center; justify-content:center; gap:10px;"
          onclick="submitReportFormat('img')">
          ${typeof ttIcon === 'function' ? ttIcon('image', { size: 20 }) : ''}
          <span>${escapeHtml(t('reportFmtImg'))}</span>
        </button>
        <button type="button" class="btn btn-secondary btn-full" style="padding:0.85rem; font-size:1rem; display:flex; align-items:center; justify-content:center; gap:10px;"
          onclick="submitReportFormat('msg')">
          ${typeof ttIcon === 'function' ? ttIcon('message', { size: 20 }) : ''}
          <span>${escapeHtml(t('reportFmtMsg'))}</span>
        </button>
        <button type="button" class="btn btn-secondary btn-full" style="padding:0.7rem; font-size:0.9rem;"
          onclick="closeReportFmtModal()">${escapeHtml(t('cancel'))}</button>
      </div>
    </div>
  `;
  document.body.appendChild(modal);
  return modal;
}

function _showFormatModal(fromDate, toDate) {
  var modal = _ensureReportFmtModal();
  modal.setAttribute('data-from', fromDate);
  modal.setAttribute('data-to', toDate);
  modal.classList.add('show');
}

function closeReportFmtModal() {
  var modal = document.getElementById('reportFmtModal');
  if (modal) modal.classList.remove('show');
}

function _markStudentReportSent(studentId, type, extraOpts) {
  if (!studentId || !type) return;
  if (typeof markReportSentStatus === 'function') {
    markReportSentStatus(studentId, type, extraOpts || {});
  } else {
    const data = dbLoad();
    const sid = String(studentId).trim();
    const student = data.students.find(s => String(s.id).trim() === sid);
    if (!student) return;
    const today = localDateStr();
    if (type === 'weekly')  student.lastWeeklyReport  = today;
    if (type === 'monthly') student.lastMonthlyReport = today;
    saveStudent(student);
  }
  if (typeof window.markReportSent === 'function') {
    window.markReportSent(type, studentId);
  }
}

function submitReportFormat(format) {
  var modal    = document.getElementById('reportFmtModal');
  var fromDate = modal ? modal.getAttribute('data-from') : null;
  var toDate   = modal ? modal.getAttribute('data-to')   : null;
  closeReportFmtModal();

  if (format === 'msg') {
    const opened = _generateWhatsAppReport(_rptStudentId, _rptClassId, fromDate, toDate, _rptType);
    if (opened !== false) {
      _markStudentReportSent(_rptStudentId, _rptType);
    }
  } else {
    Promise.resolve(exportWeeklyMonthlyReport(_rptStudentId, _rptClassId, fromDate, toDate, format, _rptType))
      .then(function (result) {
        if (result && result.ok && result.delivery !== 'cancelled') {
          _markStudentReportSent(_rptStudentId, _rptType);
        }
      })
      .catch(function (err) {
        console.error('[Reports] Offline export error:', err);
        const isAr = typeof getLang === 'function' ? getLang() === 'ar' : true;
        if (typeof showToast === 'function') {
          showToast((isAr ? 'تعذّر إنشاء التقرير: ' : 'Could not export report: ') + (err && err.message ? err.message : String(err)), 'error');
        }
      });
  }
}

// ── Get records & collapsed holiday ranges between two dates ───────────────
// Map JS getDay() number to our day string keys
const DAY_MAP = ['sun','mon','tue','wed','thu','fri','sat'];

function formatHolidayRangeText(range, isAr) {
  const sDay = toLocaleDigits(range.startDay, isAr);
  const eDay = toLocaleDigits(range.endDay, isAr);
  const span = range.startDay === range.endDay ? sDay : `${sDay}–${eDay}`;
  const base = isAr ? `${span} إجازة` : `${span} Holiday`;
  return range.label ? `${base} (${range.label})` : base;
}

function formatHolidayDateCol(range, isAr) {
  const sDay = toLocaleDigits(range.startDay, isAr);
  const eDay = toLocaleDigits(range.endDay, isAr);
  return range.startDay === range.endDay ? sDay : `${sDay}–${eDay}`;
}

function _getRecords(studentId, fromDate, toDate, classId) {
  if (classId && typeof finalizeAutoAbsences === 'function') {
    finalizeAutoAbsences(classId, fromDate, toDate);
  }
  const data     = dbLoad();
  const halaqah  = classId ? data.halaqah.find(h => h.id === classId) : null;
  const weekends = halaqah ? getClassWeekendDays(halaqah) : [];

  return data.records.filter(function(r) {
    if (r.studentId !== studentId) return false;
    if (r.date < fromDate || r.date > toDate) return false;
    // Never include weekend days or dates inside an active holiday range
    if (weekends.length) {
      const dayStr = DAY_MAP[new Date(r.date + 'T00:00:00').getDay()];
      if (weekends.includes(dayStr)) return false;
    }
    if (halaqah && getHolidayForDate(halaqah, r.date)) return false;
    return true;
  }).sort(function(a, b) { return a.date.localeCompare(b.date); });
}

function _buildReportTimeline(records, halaqah, fromDate, toDate) {
  const holidayRanges = halaqah ? getHolidayRangesInPeriod(halaqah, fromDate, toDate) : [];
  const taNotices = (halaqah && typeof getTeacherAbsencesInPeriod === 'function')
    ? getTeacherAbsencesInPeriod(halaqah, fromDate, toDate)
    : [];
  const items = [];
  const taDateToNotice = new Map();
  const uniqueNoticesMap = new Map();

  function registerNotice(n, fallbackDate) {
    const fd = (n && (n.fromDate || n.date)) || fallbackDate;
    const td = (n && (n.toDate || n.fromDate || n.date)) || fd;
    const key = (n && n.id) || (fd + ':' + td);
    if (!uniqueNoticesMap.has(key)) {
      uniqueNoticesMap.set(key, Object.assign({}, n || {}, { fromDate: fd, toDate: td, date: fd }));
    }
    return uniqueNoticesMap.get(key);
  }

  records.forEach(r => {
    if (isTeacherAbsent(r)) {
      const matched = taNotices.find(n => r.date >= (n.fromDate || n.date) && r.date <= (n.toDate || n.date)) || null;
      const meta = r.teacherAbsenceMeta || {};
      const resolved = registerNotice(
        matched || { id: r.teacherAbsenceNoticeId || meta.noticeId || '', fromDate: meta.fromDate || r.date, toDate: meta.toDate || r.date, note: meta.note || '' },
        r.date
      );
      taDateToNotice.set(r.date, resolved);
      items.push({ kind: 'teacher_absent', date: r.date, notice: resolved, record: r });
    } else {
      items.push({ kind: 'record', date: r.date, record: r });
    }
  });

  // Expand every class-level protected Teacher's Absence notice clipped to [fromDate .. toDate]
  // so multi-week notices mark ONLY the dates falling inside this week's report while showing the full range in the footer note.
  const realDates = new Set(records.filter(r => !isTeacherAbsent(r)).map(r => r.date));
  const weekends = halaqah && typeof getClassWeekendDays === 'function' ? getClassWeekendDays(halaqah) : [];
  taNotices.forEach(n => {
    const nFrom = n.fromDate || n.date;
    const nTo   = n.toDate || nFrom;
    const clipStart = nFrom < fromDate ? fromDate : nFrom;
    const clipEnd   = nTo   > toDate   ? toDate   : nTo;
    const expanded = typeof expandDateRange === 'function' ? (expandDateRange(clipStart, clipEnd) || []) : [clipStart];
    const registered = registerNotice(n, nFrom);
    expanded.forEach(d => {
      if (weekends.length) {
        const dayStr = DAY_MAP[new Date(d + 'T00:00:00').getDay()];
        if (weekends.includes(dayStr)) return;
      }
      if (halaqah && typeof getHolidayForDate === 'function' && getHolidayForDate(halaqah, d)) return;
      if (!taDateToNotice.has(d) && !realDates.has(d)) {
        taDateToNotice.set(d, registered);
        items.push({ kind: 'teacher_absent', date: d, notice: registered, record: null });
      }
    });
  });

  holidayRanges.forEach(range => items.push({ kind: 'holiday', date: range.startDate, range }));
  items.sort((a, b) => a.date.localeCompare(b.date));
  const teacherAbsenceDates = Array.from(taDateToNotice.keys()).sort();
  const teacherAbsenceNotices = Array.from(uniqueNoticesMap.values()).sort((a, b) => a.fromDate.localeCompare(b.fromDate));
  return { items, holidayRanges, teacherAbsenceDates, teacherAbsenceNotices };
}

function _isMonthlyPeriod(fromDate, toDate, reportType) {
  if (reportType === 'monthly') return true;
  if (reportType === 'weekly') return false;
  if (!fromDate || !toDate) return false;
  const s = new Date(fromDate + 'T00:00:00');
  const e = new Date(toDate + 'T00:00:00');
  const diffDays = Math.round((e - s) / 86400000);
  return diffDays >= 14;
}

function _buildReportIntroAndClosing(isAr, isMonthly, gCtx, hasActiveSessions) {
  const isFem = gCtx && gCtx.studentGender === 'female';
  const hasActivity = hasActiveSessions !== false;
  if (isAr) {
    const periodWord = isMonthly ? 'التقرير الشهري' : 'التقرير الأسبوعي';
    const stTarget   = isFem ? 'للطالبة' : 'للطالب';
    const intro      = `يسرنا مشاركة ${periodWord} ${stTarget}:`;
    const closing    = !hasActivity
      ? (isFem
          ? 'نتطلع لحضور الطالبة ومشاركتها في الحلقات القادمة.'
          : 'نتطلع لحضور الطالب ومشاركته في الحلقات القادمة.')
      : (isFem
          ? 'نسأل الله أن يبارك في حفظها ويثبتها ويجعلها من أهل القرآن.'
          : 'نسأل الله أن يبارك في حفظه ويثبته ويجعله من أهل القرآن.');
    const ratingLbl  = isMonthly ? 'التقييم الشهري:' : 'التقييم الأسبوعي:';
    return { intro, closing, ratingLbl };
  }
  const periodWordEn = isMonthly ? 'monthly' : 'weekly';
  const intro = `We are pleased to share the ${periodWordEn} progress report of the student:`;
  const closing = !hasActivity
    ? 'We look forward to welcoming the student in the upcoming sessions.'
    : (isFem
        ? "We ask Allah to bless her learning, grant her steadfastness, and make her among Ahlul-Qur'an."
        : "We ask Allah to bless his learning, grant him steadfastness, and make him among Ahlul-Qur'an.");
  const ratingLbl = isMonthly ? 'Monthly Rating:' : 'Weekly Rating:';
  return { intro, closing, ratingLbl };
}

// ====================================================
// WhatsApp / Text Weekly & Monthly Report Builder
// ====================================================
function buildWeeklyReportText(studentId, classId, fromDate, toDate, reportType) {
  const data        = dbLoad();
  const sid         = String(studentId || '').trim();
  const student     = data.students.find(s => String(s.id).trim() === sid);
  if (!student) return '';
  const halaqah     = classId ? data.halaqah.find(h => h.id === classId) : null;
  const className   = halaqah ? halaqah.name : '';
  const teacherName = halaqah ? (halaqah.teacher || '') : '';
  const course      = student.course || 'hifdh';
  const skipTahfidh = course !== 'hifdh';
  const records     = _getRecords(studentId, fromDate, toDate, classId);
  const tlInfo      = _buildReportTimeline(records, halaqah, fromDate, toDate);
  const timeline    = tlInfo.items;
  const taNotices   = tlInfo.teacherAbsenceNotices || [];
  const isAr        = getLang() === 'ar';
  const locale      = isAr ? 'ar-SA' : 'en-US';
  const fromLabel   = new Date(fromDate + 'T00:00:00').toLocaleDateString(locale);
  const toLabel     = new Date(toDate   + 'T00:00:00').toLocaleDateString(locale);
  const isMonthly   = _isMonthlyPeriod(fromDate, toDate, reportType);

  // Active records only (exclude absent, excused, and teacher_absent so averages stay accurate)
  const hifdhActive    = records.filter(r => !isAbsent(r) && !isExcused(r) && !isTeacherAbsent(r) && !tahfidhOff(r) && !skipTahfidh && r.tahfidh);
  const murajaahActive = records.filter(r => !isAbsent(r) && !isExcused(r) && !isTeacherAbsent(r) && !murajaahOff(r) && (course === 'hifdh' || course === 'murajaah') && r.murajaah);

  const totalTErr  = hifdhActive.reduce((a, r) => a + (r.tahfidh.errors || 0), 0);
  const tScores    = hifdhActive.map(r => ratingToScore(r.tahfidh.rating)).filter(s => s > 0);
  const avgT       = tScores.length ? tScores.reduce((a, b) => a + b, 0) / tScores.length : 0;

  const totalMErr  = murajaahActive.reduce((a, r) => a + (r.murajaah.errors || 0), 0);
  const mScores    = murajaahActive.map(r => ratingToScore(r.murajaah.rating)).filter(s => s > 0);
  const avgM       = mScores.length ? mScores.reduce((a, b) => a + b, 0) / mScores.length : 0;

  const summaryAvg = course === 'murajaah'
    ? avgM
    : (tScores.length && mScores.length) ? (avgT + avgM) / 2
    : tScores.length ? avgT : avgM;
  const weekRating = scoreToRating(summaryAvg);

  const periodExams = typeof getStudentExams === 'function' ? getStudentExams(studentId, fromDate, toDate) : [];

  const attendedSessions = records.filter(r => !isAbsent(r) && !isExcused(r) && !isTeacherAbsent(r));
  const hasActiveSessions = attendedSessions.length > 0 || periodExams.length > 0;
  const gCtx = Object.assign(_resolveReportGenderTerms(student, halaqah), { halaqah });
  const copy = _buildReportIntroAndClosing(isAr, isMonthly, gCtx, hasActiveSessions);

  let text = '';
  if (isAr) {
    text += (isMonthly ? 'التقرير الشهري للحفظ' : 'التقرير الأسبوعي للحفظ') + '\n\n';
    text += t('rptGreeting') + '\n\n';
    text += copy.intro + '\n\n';
    text += gCtx.student.label + ': ' + student.name + '\n';
    text += 'الفترة: ' + fromLabel + ' – ' + toLabel + '\n\n';
    if (periodExams.length) {
      text += 'الاختبارات خلال الفترة:\n';
      periodExams.forEach(ex => {
        text += '• ' + _formatExamScope(ex, true) + ' — ' + ex.percentage + '% (' + (ex.gradeAr || '') + ')' + (ex.note ? ' — ' + ex.note : '') + '\n';
      });
      text += '\n';
    }
    if (!timeline.length) {
      text += t('rptNoRecords') + '\n\n';
    } else {
      timeline.forEach(item => {
        if (item.kind === 'holiday') {
          text += formatHolidayRangeText(item.range, true) + '\n\n';
        } else if (item.kind === 'teacher_absent') {
          text += getDayName(item.date) + ' – ' + fmtDate(item.date) + '\n' + _taCellLabel(true, false, halaqah) + ' (' + gCtx.student.excused + ')\n\n';
        } else {
          text += renderRecordBlock(item.record, course, true, periodExams, gCtx);
        }
      });
      if (course === 'hifdh' && tScores.length) {
        text += 'إجمالي أخطاء الحفظ: ' + totalTErr + '\n';
        text += copy.ratingLbl + ' ' + weekRating + '\n\n';
      } else if (course === 'murajaah' && mScores.length) {
        text += 'إجمالي أخطاء المراجعة: ' + totalMErr + '\n';
        text += copy.ratingLbl + ' ' + weekRating + '\n\n';
      }
    }
    if (taNotices.length) {
      taNotices.forEach(n => {
        text += _taFormalFooterNote(n, true, halaqah) + '\n';
      });
      text += _taLegendText(true, halaqah) + '\n\n';
    }
    text += copy.closing + '\n\n' + t('rptBarakallah') + '\n\n';
    if (className)   text += '— ' + className + '\n';
    if (teacherName) text += '— ' + teacherName + '\n';
  } else {
    text += (isMonthly ? 'Monthly Tahfidh Report' : 'Weekly Tahfidh Report') + '\n\n';
    text += t('rptGreeting') + '\n\n';
    text += copy.intro + '\n\n';
    text += 'Student: ' + student.name + '\n';
    text += 'Period: ' + fromLabel + ' – ' + toLabel + '\n\n';
    if (periodExams.length) {
      text += 'Exams Taken During Period:\n';
      periodExams.forEach(ex => {
        text += '• ' + _formatExamScope(ex, false) + ' — ' + ex.percentage + '% (' + (ex.gradeEn || '') + ')' + (ex.note ? ' — ' + ex.note : '') + '\n';
      });
      text += '\n';
    }
    if (!timeline.length) {
      text += t('rptNoRecords') + '\n\n';
    } else {
      timeline.forEach(item => {
        if (item.kind === 'holiday') {
          text += formatHolidayRangeText(item.range, false) + '\n\n';
        } else if (item.kind === 'teacher_absent') {
          text += getDayName(item.date) + ' – ' + fmtDate(item.date) + '\n' + _taCellLabel(false, false) + ' (Excused)\n\n';
        } else {
          text += renderRecordBlock(item.record, course, false, periodExams);
        }
      });
      if (course === 'hifdh' && tScores.length) {
        text += 'Total Memorization Errors: ' + totalTErr + '\n';
        text += copy.ratingLbl + ' ' + weekRating + '\n\n';
      } else if (course === 'murajaah' && mScores.length) {
        text += 'Total Revision Errors: ' + totalMErr + '\n';
        text += copy.ratingLbl + ' ' + weekRating + '\n\n';
      }
    }
    if (taNotices.length) {
      taNotices.forEach(n => {
        text += _taFormalFooterNote(n, false) + '\n';
      });
      text += _taLegendText(false) + '\n\n';
    }
    text += copy.closing + '\n\n' + t('rptBarakallah') + '\n\n';
    if (className)   text += '— ' + className + '\n';
    if (teacherName) text += '— ' + teacherName + '\n';
  }
  return text;
}

function _generateWhatsAppReport(studentId, classId, fromDate, toDate, reportType) {
  const data    = dbLoad();
  const sid     = String(studentId || '').trim();
  const student = data.students.find(s => String(s.id).trim() === sid);
  if (!student) return false;
  const text    = buildWeeklyReportText(studentId, classId, fromDate, toDate, reportType);
  const phone   = (student.phone || '').replace(/\D/g, '');
  window.open('https://wa.me/' + phone + '?text=' + encodeURIComponent(text));
  return true;
}

// Keep old function names working
function generateWeeklyReport(studentId, classId)  { showReportFormatModal('weekly',  studentId, classId); }
function generateMonthlyReport(studentId, classId) { showReportFormatModal('monthly', studentId, classId); }

// ====================================================
// Offline Weekly & Monthly Report Canvas + PDF Engine
// Aligned strictly with docs/DOCUMENTATION_STANDARDS.md
// ====================================================
function _rptStatusPillHtml(label, tone) {
  const palette = {
    absent:  { fg: '#9E2626', bd: 'rgba(158,38,38,0.38)' },
    excused: { fg: '#1E4E8C', bd: 'rgba(30,78,140,0.38)' },
    warn:    { fg: '#8A4B08', bd: 'rgba(138,75,8,0.38)'  },
    ok:      { fg: '#15633B', bd: 'rgba(21,99,59,0.38)'  },
    ta:      { fg: '#132B47', bd: '#D4AF4A'              }
  }[tone] || { fg: '#132B47', bd: '#DCE2E8' };
  return '<span style="display:inline-flex;align-items:center;gap:4px;padding:2px 9px;border-radius:4px;background:#FFFFFF;border:1px solid ' + palette.bd + ';color:' + palette.fg + ';font-size:0.78rem;font-weight:700;">' + label + '</span>';
}

function _buildStructuredReportModel(student, halaqah, records, skipTahfidh, isAr, fromDate, toDate, reportType) {
  const course       = (student && student.course) || 'hifdh';
  const isQuranTrack = (course === 'hifdh' || course === 'murajaah');
  const isMonthly    = _isMonthlyPeriod(fromDate, toDate, reportType);
  const className    = halaqah ? (halaqah.name || '') : '';
  const teacherName  = halaqah ? (halaqah.teacher || '') : '';
  const locale       = isAr ? 'ar-SA' : 'en-US';
  const fromLabel    = fromDate ? new Date(fromDate + 'T00:00:00').toLocaleDateString(locale) : '';
  const toLabel      = toDate   ? new Date(toDate   + 'T00:00:00').toLocaleDateString(locale) : '';
  const periodLabel  = (fromLabel && toLabel) ? (fromLabel + ' – ' + toLabel) : (fromDate || toDate || '');
  const title        = isAr
    ? (isMonthly ? 'التقرير الشهري للحفظ' : 'التقرير الأسبوعي للحفظ')
    : (isMonthly ? 'Monthly Tahfidh Report' : 'Weekly Tahfidh Report');

  const attSummary   = typeof computeAttendanceSummary === 'function' ? computeAttendanceSummary(records) : null;
  const absentCount  = attSummary ? attSummary.absentCount  : records.filter(r => r.attendance === 'absent').length;
  const lateCount    = attSummary ? attSummary.lateCount    : records.filter(r => r.attendance === 'late').length;
  const excusedCount = attSummary ? attSummary.excusedCount : records.filter(r => r.attendance === 'excused').length;
  const heldDays     = attSummary ? attSummary.heldSessions : records.filter(r => !isTeacherAbsent(r)).length;

  const gCtx       = _resolveReportGenderTerms(student, halaqah);
  const notTaken   = isAr ? gCtx.student.notTaken : 'Not taken';
  const absentLbl  = isAr ? gCtx.student.absent   : 'Absent';
  const excusedLbl = isAr ? gCtx.student.excused  : 'Excused';
  const noRecLbl   = isAr ? 'لا يوجد سجل' : 'No record';
  const tlInfo     = _buildReportTimeline(records, halaqah, fromDate, toDate);
  const periodExams = (student && student.id && typeof getStudentExams === 'function')
    ? getStudentExams(student.id, fromDate, toDate)
    : [];

  const hifdhActive    = records.filter(r => !isAbsent(r) && !isExcused(r) && !isTeacherAbsent(r) && !tahfidhOff(r) && !skipTahfidh && r.tahfidh);
  const murajaahActive = records.filter(r => !isAbsent(r) && !isExcused(r) && !isTeacherAbsent(r) && !murajaahOff(r) && isQuranTrack && r.murajaah);

  const totalTErrors = hifdhActive.reduce((a, r) => a + (r.tahfidh.errors || 0), 0);
  const hifdhScores  = hifdhActive.map(r => ratingToScore(r.tahfidh.rating)).filter(s => s > 0);
  const avgHifdh     = hifdhScores.length ? hifdhScores.reduce((a, b) => a + b, 0) / hifdhScores.length : 0;

  const totalMErrors = murajaahActive.reduce((a, r) => a + (r.murajaah.errors || 0), 0);
  const mScores      = murajaahActive.map(r => ratingToScore(r.murajaah.rating)).filter(s => s > 0);
  const avgMurajaah  = mScores.length ? mScores.reduce((a, b) => a + b, 0) / mScores.length : 0;

  const hasRatings = hifdhScores.length > 0 || mScores.length > 0;
  const overallRating = hasRatings
    ? scoreToRating(
        skipTahfidh ? avgMurajaah
        : (hifdhScores.length && mScores.length) ? (avgHifdh + avgMurajaah) / 2
        : hifdhScores.length ? avgHifdh : avgMurajaah
      )
    : '—';

  const rows = [];
  function pushSection(heading) {
    rows.push({ kind: 'section', text: heading, height: 52 });
  }
  function pushEmpty(msg) {
    rows.push({ kind: 'empty', text: msg, height: 48 });
  }

  if (periodExams.length) {
    pushSection(isAr ? 'الاختبارات خلال الفترة' : 'Exams Taken During Period');
    periodExams.forEach(ex => {
      const gTxt = isAr ? (ex.gradeAr || '') : (ex.gradeEn || '');
      rows.push({
        kind: 'exam',
        scope: _formatExamScope(ex, isAr, periodExams, student, halaqah),
        date: fmtDate(ex.date),
        scoreText: ex.percentage + '% · ' + gTxt,
        note: ex.note || ex.notes || '',
        height: (ex.note || ex.notes) ? 84 : 62
      });
    });
  }

  function appendTrackRows(sectionTitle, mode) {
    pushSection(sectionTitle);
    if (!tlInfo.items.length) {
      pushEmpty(isAr ? 'لا توجد سجلات' : 'No records');
      return;
    }
    tlInfo.items.forEach(item => {
      if (item.kind === 'holiday') {
        rows.push({
          kind: 'row',
          day: isAr ? 'إجازة' : 'Holiday',
          date: formatHolidayDateCol(item.range, isAr),
          detail: formatHolidayRangeText(item.range, isAr),
          statusTone: 'ta',
          accentGold: true,
          note: '',
          height: 54
        });
        return;
      }
      if (item.kind === 'teacher_absent') {
        rows.push({
          kind: 'row',
          day: getDayName(item.date),
          date: fmtDate(item.date),
          detail: _taCellLabel(isAr, false, halaqah),
          statusTone: 'ta',
          accentGold: true,
          note: '',
          height: 54
        });
        return;
      }
      const r = item.record;
      const day = getDayName(r.date);
      const dateTxt = fmtDate(r.date);
      const noteTxt = mode === 'tahfidh'
        ? ((r.tahfidh && r.tahfidh.notes) || r.teacherComments || '')
        : mode === 'murajaah'
          ? ((r.murajaah && r.murajaah.notes) || r.teacherComments || '')
          : (r.teacherComments || '');

      if (isAbsent(r)) {
        rows.push({ kind: 'row', day, date: dateTxt, detail: absentLbl, statusTone: 'absent', note: noteTxt, height: noteTxt ? 68 : 52 });
        return;
      }
      if (isExcused(r)) {
        rows.push({ kind: 'row', day, date: dateTxt, detail: excusedLbl, statusTone: 'excused', note: noteTxt, height: noteTxt ? 68 : 52 });
        return;
      }
      if (mode === 'tahfidh') {
        if (tahfidhOff(r) || !r.tahfidh || !r.tahfidh.surahFrom) {
          rows.push({ kind: 'row', day, date: dateTxt, detail: tahfidhOff(r) ? notTaken : noRecLbl, statusTone: 'warn', note: noteTxt, height: noteTxt ? 68 : 52 });
          return;
        }
        const detail = (r.tahfidh.surahFrom || '—') + ' (' + (r.tahfidh.ayahFrom || '—') + '–' + (r.tahfidh.ayahTo || '—') + ')'
          + '  |  ' + (isAr ? 'الأخطاء: ' : 'Errors: ') + (r.tahfidh.errors || 0)
          + (r.tahfidh.rating ? ('  |  ' + r.tahfidh.rating) : '');
        rows.push({ kind: 'row', day, date: dateTxt, detail, statusTone: 'ok', note: noteTxt, height: noteTxt ? 70 : 54 });
      } else if (mode === 'murajaah') {
        if (murajaahOff(r) || !r.murajaah || !r.murajaah.surahFrom) {
          rows.push({ kind: 'row', day, date: dateTxt, detail: murajaahOff(r) ? notTaken : noRecLbl, statusTone: 'warn', note: noteTxt, height: noteTxt ? 68 : 52 });
          return;
        }
        const detail = (r.murajaah.surahFrom || '—') + ' → ' + (r.murajaah.surahTo || '—')
          + '  |  ' + (isAr ? 'الأخطاء: ' : 'Errors: ') + (r.murajaah.errors || 0)
          + (r.murajaah.rating ? ('  |  ' + r.murajaah.rating) : '');
        rows.push({ kind: 'row', day, date: dateTxt, detail, statusTone: 'ok', note: noteTxt, height: noteTxt ? 70 : 54 });
      } else if (mode === 'talqin') {
        const tq = r.talqin || {};
        if (!tq.startedFrom && !tq.endedAt) {
          rows.push({ kind: 'row', day, date: dateTxt, detail: noRecLbl, statusTone: 'warn', note: noteTxt, height: noteTxt ? 68 : 52 });
          return;
        }
        const detail = (tq.startedFrom || '—') + ' → ' + (tq.endedAt || '—') + (tq.notes ? ('  |  ' + tq.notes) : '');
        rows.push({ kind: 'row', day, date: dateTxt, detail, statusTone: 'ok', note: noteTxt, height: noteTxt ? 70 : 54 });
      } else if (mode === 'qaida') {
        const qd = r.qaida || {};
        if (!qd.bookName && !qd.fromPage && !qd.toPage) {
          rows.push({ kind: 'row', day, date: dateTxt, detail: noRecLbl, statusTone: 'warn', note: noteTxt, height: noteTxt ? 68 : 52 });
          return;
        }
        const detail = (qd.bookName ? qd.bookName + ' — ' : '') + (qd.fromPage || '—') + ' → ' + (qd.toPage || '—');
        rows.push({ kind: 'row', day, date: dateTxt, detail, statusTone: 'ok', note: noteTxt, height: noteTxt ? 70 : 54 });
      }
    });
  }

  if (!skipTahfidh) {
    appendTrackRows(isAr ? 'تفاصيل الحفظ الجديد' : 'New Memorization Details', 'tahfidh');
  }
  if (isQuranTrack) {
    appendTrackRows(isAr ? 'تفاصيل المراجعة' : 'Revision Details', 'murajaah');
  } else if (course === 'talqin') {
    appendTrackRows(t('courseTalqin'), 'talqin');
  } else if (course === 'qaida') {
    appendTrackRows(t('courseQaida'), 'qaida');
  }

  if (isQuranTrack) {
    rows.push({
      kind: 'summary',
      skipTahfidh,
      totalTErrors,
      totalMErrors,
      overallRating,
      height: 112
    });
  }

  if (tlInfo.teacherAbsenceNotices.length) {
    tlInfo.teacherAbsenceNotices.forEach(n => {
      rows.push({
        kind: 'ta_note',
        text: _taFormalFooterNote(n, isAr, halaqah),
        height: 62
      });
    });
    rows.push({
      kind: 'ta_legend',
      text: _taLegendText(isAr, halaqah),
      height: 36
    });
  }

  return {
    title,
    periodLabel,
    className,
    teacherName,
    course,
    isQuranTrack,
    isMonthly,
    isAr,
    fromDate,
    toDate,
    heldDays,
    absentCount,
    lateCount,
    excusedCount,
    totalTErrors,
    totalMErrors,
    overallRating,
    gCtx,
    notTaken,
    absentLbl,
    excusedLbl,
    noRecLbl,
    tlInfo,
    periodExams,
    rows
  };
}

/**
 * Pure deterministic page-plan calculator so both multi-page A4 PDF exports
 * and HTML print previews compute exact Page X of Y numbering (never hardcoded 1 of 1).
 */
function calculateReportPagePlan(rows, opts) {
  const o = opts || {};
  const pageH    = Number(o.pageHeight)   || 1754;
  const headerH  = Number(o.headerHeight) || 268;
  const footerH  = Number(o.footerHeight) || 74;
  const maxY     = pageH - footerH - 20;
  const startY   = headerH + 18;

  const list = Array.isArray(rows) ? rows : [];
  if (!list.length) {
    return { pages: [[]], totalPages: 1, pageHeight: pageH, headerHeight: headerH, footerHeight: footerH };
  }

  const pages = [[]];
  let y = startY;
  for (let i = 0; i < list.length; i++) {
    const item = list[i];
    const h = Math.max(32, Number(item && item.height) || 56);
    if (y + h > maxY && pages[pages.length - 1].length > 0) {
      pages.push([]);
      y = startY;
    }
    pages[pages.length - 1].push(item);
    y += h;
  }

  return {
    pages,
    totalPages: pages.length,
    pageHeight: pageH,
    headerHeight: headerH,
    footerHeight: footerH
  };
}

function _wrapReportText(ctx, text, maxW) {
  const raw = String(text || '').trim();
  if (!raw) return [''];
  const words = raw.split(/\s+/);
  const out = [];
  let cur = '';
  for (let i = 0; i < words.length; i++) {
    const test = cur ? (cur + ' ' + words[i]) : words[i];
    if (ctx && typeof ctx.measureText === 'function' && ctx.measureText(test).width > maxW && cur) {
      out.push(cur);
      cur = words[i];
    } else {
      cur = test;
    }
  }
  if (cur) out.push(cur);
  return out;
}

async function renderWeeklyMonthlyCanvases(studentId, classId, fromDate, toDate, opts) {
  const o = opts || {};
  const data = dbLoad();
  const sid  = String(studentId || '').trim();
  const student = data.students.find(s => String(s.id).trim() === sid);
  if (!student) throw new Error('Student not found');
  const halaqah = classId ? data.halaqah.find(h => h.id === classId) : null;
  const skipTahfidh = (student.course || 'hifdh') !== 'hifdh';
  const isAr = typeof o.isAr === 'boolean' ? o.isAr : (typeof getLang === 'function' ? getLang() === 'ar' : true);
  const records = _getRecords(studentId, fromDate, toDate, classId);
  const model = _buildStructuredReportModel(student, halaqah, records, skipTahfidh, isAr, fromDate, toDate, o.reportType);

  const CE = typeof window !== 'undefined' ? window.TahfidhCanvasExport : null;
  if (CE && typeof CE.ensureFontsReady === 'function') {
    await CE.ensureFontsReady((student.name || '') + ' ' + model.title);
  }

  const singleTallCanvas = Boolean(o.singleTallCanvas);
  const W = 1240;
  const PAD = 64;
  const CONTENT_W = W - PAD * 2;
  const HEADER_H = 276;
  const FOOTER_H = 74;
  const PAGE_H = 1754;
  const fontFamily = isAr ? '"Amiri", Georgia, serif' : '"Segoe UI", Tahoma, Arial, "Amiri", sans-serif';
  const alignStart = isAr ? 'right' : 'left';
  const alignEnd   = isAr ? 'left'  : 'right';
  const xStart     = isAr ? (W - PAD) : PAD;
  const xEnd       = isAr ? PAD : (W - PAD);

  function createSurface(logicalH) {
    if (CE && typeof CE.createHiResCanvas === 'function') {
      return CE.createHiResCanvas(W, logicalH, singleTallCanvas ? 2 : 2);
    }
    const c = document.createElement('canvas');
    c.width = W;
    c.height = logicalH;
    const ctx = c.getContext('2d');
    return { canvas: c, ctx: ctx, metrics: { logicalWidth: W, logicalHeight: logicalH, scale: 1 } };
  }

  function drawHeader(ctx) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = '#132B47';
    ctx.fillRect(0, 0, W, 134);
    ctx.fillStyle = '#D4AF4A';
    ctx.fillRect(0, 134, W, 4);

    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.font = '700 20px ' + fontFamily;
    ctx.fillText(isAr ? 'متتبع التحفيظ — Tahfidh Tracker' : 'Tahfidh Tracker', W / 2, 44);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 34px ' + fontFamily;
    ctx.fillText(model.title, W / 2, 92);

    const subLine = [model.className, model.teacherName ? ((isAr ? model.gCtx.teacher.preparedByHeader + ': ' : 'Prepared By: ') + model.teacherName) : ''].filter(Boolean).join('  •  ');
    if (subLine) {
      ctx.fillStyle = 'rgba(255,255,255,0.86)';
      ctx.font = '400 18px ' + fontFamily;
      ctx.fillText(subLine, W / 2, 122);
    }

    // Metadata 4-column bar on pure #FFFFFF with #DCE2E8 hairlines
    const metaY = 156;
    const metaH = 98;
    const colW = (CONTENT_W - 24) / 4;
    const cards = [
      { lbl: isAr ? model.gCtx.student.nameLabel : 'Student Name', val: student.name },
      { lbl: isAr ? 'الفترة' : 'Period', val: model.periodLabel },
      { lbl: isAr ? 'أيام التسجيل' : 'Days Recorded', val: String(model.heldDays) },
      { lbl: isAr ? 'الغياب / التأخر / العذر' : 'Absent / Late / Excused', val: model.absentCount + ' / ' + model.lateCount + ' / ' + model.excusedCount }
    ];
    cards.forEach((card, idx) => {
      const visualIdx = isAr ? (3 - idx) : idx;
      const cx = PAD + visualIdx * (colW + 8);
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#DCE2E8';
      ctx.lineWidth = 1.5;
      ctx.fillRect(cx, metaY, colW, metaH);
      ctx.strokeRect(cx, metaY, colW, metaH);
      ctx.textAlign = alignStart;
      const tx = isAr ? (cx + colW - 14) : (cx + 14);
      ctx.fillStyle = '#5B6675';
      ctx.font = '700 16px ' + fontFamily;
      ctx.fillText(card.lbl, tx, metaY + 32);
      ctx.fillStyle = '#132B47';
      ctx.font = '700 20px ' + fontFamily;
      const valLine = _wrapReportText(ctx, card.val, colW - 28)[0];
      ctx.fillText(valLine, tx, metaY + 70);
    });
  }

  function drawFooter(ctx, h, pageNum, totalPages) {
    ctx.strokeStyle = '#DCE2E8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(PAD, h - FOOTER_H + 14);
    ctx.lineTo(W - PAD, h - FOOTER_H + 14);
    ctx.stroke();

    const pageTxt = isAr ? ('صفحة ' + pageNum + ' من ' + totalPages) : ('Page ' + pageNum + ' of ' + totalPages);
    const issueStr = toDate || localDateStr();
    ctx.fillStyle = '#5B6675';
    ctx.font = '700 17px "Segoe UI", Tahoma, Arial, "Amiri", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Tahfidh Tracker | Official Documentation', PAD, h - 24);
    ctx.textAlign = 'right';
    ctx.fillText(issueStr + '  •  ' + pageTxt, W - PAD, h - 24);
  }

  function drawRowItem(ctx, item, y) {
    const h = item.height || 54;
    if (item.kind === 'section') {
      ctx.fillStyle = '#132B47';
      ctx.font = '700 24px ' + fontFamily;
      ctx.textAlign = alignStart;
      ctx.fillText(item.text, xStart, y + 32);
      ctx.fillStyle = '#D4AF4A';
      ctx.fillRect(PAD, y + 42, CONTENT_W, 2);
      return h;
    }
    if (item.kind === 'empty') {
      ctx.fillStyle = '#5B6675';
      ctx.font = '400 20px ' + fontFamily;
      ctx.textAlign = 'center';
      ctx.fillText(item.text, W / 2, y + 30);
      return h;
    }
    if (item.kind === 'exam') {
      const boxH = h - 8;
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#DCE2E8';
      ctx.lineWidth = 1.5;
      ctx.fillRect(PAD, y + 4, CONTENT_W, boxH);
      ctx.strokeRect(PAD, y + 4, CONTENT_W, boxH);
      ctx.fillStyle = '#D4AF4A';
      ctx.fillRect(isAr ? (PAD + CONTENT_W - 4) : PAD, y + 4, 4, boxH);
      ctx.fillStyle = '#132B47';
      ctx.font = '700 20px ' + fontFamily;
      ctx.textAlign = alignStart;
      ctx.fillText(item.scope + ' (' + item.date + ')', isAr ? (W - PAD - 18) : (PAD + 18), y + 34);
      ctx.fillStyle = '#15633B';
      ctx.textAlign = alignEnd;
      ctx.fillText(item.scoreText, isAr ? (PAD + 18) : (W - PAD - 18), y + 34);
      if (item.note) {
        ctx.fillStyle = '#5B6675';
        ctx.font = '400 17px ' + fontFamily;
        ctx.textAlign = alignStart;
        ctx.fillText(_wrapReportText(ctx, item.note, CONTENT_W - 36)[0], isAr ? (W - PAD - 18) : (PAD + 18), y + 64);
      }
      return h;
    }
    if (item.kind === 'summary') {
      const boxH = 92;
      ctx.fillStyle = '#132B47';
      ctx.fillRect(PAD, y + 10, CONTENT_W, boxH);
      ctx.fillStyle = '#D4AF4A';
      ctx.fillRect(PAD, y + 10, CONTENT_W, 3);
      const cols = [];
      if (!item.skipTahfidh) {
        cols.push({ val: String(item.totalTErrors), lbl: isAr ? 'أخطاء الحفظ' : 'Memorization Errors', color: '#FFFFFF' });
      }
      cols.push({ val: String(item.totalMErrors), lbl: isAr ? 'أخطاء المراجعة' : 'Revision Errors', color: '#FFFFFF' });
      cols.push({ val: item.overallRating, lbl: isAr ? 'التقييم الإجمالي' : 'Overall Rating', color: '#F3D98B' });
      const segW = CONTENT_W / cols.length;
      cols.forEach((c, idx) => {
        const cx = PAD + segW * idx + segW / 2;
        ctx.textAlign = 'center';
        ctx.fillStyle = c.color;
        ctx.font = '700 28px ' + fontFamily;
        ctx.fillText(c.val, cx, y + 54);
        ctx.fillStyle = 'rgba(255,255,255,0.88)';
        ctx.font = '400 17px ' + fontFamily;
        ctx.fillText(c.lbl, cx, y + 84);
      });
      return h;
    }
    if (item.kind === 'ta_note') {
      const boxH = h - 8;
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#DCE2E8';
      ctx.lineWidth = 1.5;
      ctx.fillRect(PAD, y + 4, CONTENT_W, boxH);
      ctx.strokeRect(PAD, y + 4, CONTENT_W, boxH);
      ctx.fillStyle = '#D4AF4A';
      ctx.fillRect(isAr ? (PAD + CONTENT_W - 4) : PAD, y + 4, 4, boxH);
      ctx.fillStyle = '#132B47';
      ctx.font = '700 18px ' + fontFamily;
      ctx.textAlign = alignStart;
      ctx.fillText(_wrapReportText(ctx, item.text, CONTENT_W - 36)[0], isAr ? (W - PAD - 18) : (PAD + 18), y + 36);
      return h;
    }
    if (item.kind === 'ta_legend') {
      ctx.fillStyle = '#5B6675';
      ctx.font = '700 16px ' + fontFamily;
      ctx.textAlign = alignStart;
      ctx.fillText(item.text, xStart, y + 24);
      return h;
    }

    // Standard daily row (pure #FFFFFF + #DCE2E8 hairline + restrained tone text)
    const boxH = h - 6;
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#DCE2E8';
    ctx.lineWidth = 1;
    ctx.fillRect(PAD, y + 3, CONTENT_W, boxH);
    ctx.strokeRect(PAD, y + 3, CONTENT_W, boxH);
    if (item.accentGold) {
      ctx.fillStyle = '#D4AF4A';
      ctx.fillRect(isAr ? (PAD + CONTENT_W - 4) : PAD, y + 3, 4, boxH);
    }

    const toneColor = item.statusTone === 'absent' ? '#9E2626'
      : item.statusTone === 'excused' ? '#1E4E8C'
      : item.statusTone === 'warn'    ? '#8A4B08'
      : '#1F2933';

    const leftMeta = item.day + ' — ' + item.date;
    ctx.fillStyle = '#132B47';
    ctx.font = '700 18px ' + fontFamily;
    ctx.textAlign = alignStart;
    ctx.fillText(leftMeta, isAr ? (W - PAD - 16) : (PAD + 16), y + 31);

    ctx.fillStyle = toneColor;
    ctx.font = (item.statusTone === 'ok' ? '400 ' : '700 ') + '18px ' + fontFamily;
    ctx.textAlign = alignEnd;
    const detailLine = _wrapReportText(ctx, item.detail, CONTENT_W * 0.62)[0];
    ctx.fillText(detailLine, isAr ? (PAD + 16) : (W - PAD - 16), y + 31);

    if (item.note) {
      ctx.fillStyle = '#5B6675';
      ctx.font = '400 16px ' + fontFamily;
      ctx.textAlign = alignStart;
      ctx.fillText(_wrapReportText(ctx, (isAr ? 'ملاحظة: ' : 'Note: ') + item.note, CONTENT_W - 36)[0], isAr ? (W - PAD - 16) : (PAD + 16), y + 54);
    }
    return h;
  }

  if (singleTallCanvas) {
    const bodyH = model.rows.reduce((sum, r) => sum + (r.height || 54), 0);
    const totalH = Math.max(960, HEADER_H + 24 + bodyH + FOOTER_H + 20);
    const surf = createSurface(totalH);
    surf.ctx.fillStyle = '#FFFFFF';
    surf.ctx.fillRect(0, 0, W, totalH);
    drawHeader(surf.ctx);
    let y = HEADER_H + 18;
    model.rows.forEach(item => { y += drawRowItem(surf.ctx, item, y); });
    drawFooter(surf.ctx, totalH, 1, 1);
    return { canvases: [surf.canvas], totalPages: 1, model };
  }

  const plan = calculateReportPagePlan(model.rows, {
    pageHeight: PAGE_H,
    headerHeight: HEADER_H,
    footerHeight: FOOTER_H
  });
  const canvases = [];
  plan.pages.forEach((grp, idx) => {
    const pageNum = idx + 1;
    const surf = createSurface(PAGE_H);
    surf.ctx.fillStyle = '#FFFFFF';
    surf.ctx.fillRect(0, 0, W, PAGE_H);
    drawHeader(surf.ctx);
    let y = HEADER_H + 18;
    grp.forEach(item => { y += drawRowItem(surf.ctx, item, y); });
    drawFooter(surf.ctx, PAGE_H, pageNum, plan.totalPages);
    canvases.push(surf.canvas);
  });
  return { canvases, totalPages: plan.totalPages, model };
}

async function exportWeeklyMonthlyReport(studentId, classId, fromDate, toDate, format, reportType) {
  const isAr = typeof getLang === 'function' ? getLang() === 'ar' : true;
  const isPdf = format === 'pdf';
  const rendered = await renderWeeklyMonthlyCanvases(studentId, classId, fromDate, toDate, {
    singleTallCanvas: !isPdf,
    reportType: reportType,
    isAr: isAr
  });

  const CE = typeof window !== 'undefined' ? window.TahfidhCanvasExport : null;
  const slugPeriod = _isMonthlyPeriod(fromDate, toDate, reportType) ? 'monthly' : 'weekly';
  const dateTag = toDate || localDateStr();
  const filename = isPdf
    ? ('tahfidh-' + slugPeriod + '-report-' + dateTag + '.pdf')
    : ('tahfidh-' + slugPeriod + '-report-' + dateTag + '.png');

  let blob = null;
  if (isPdf) {
    const pdfWriter = typeof window !== 'undefined' ? window.OfflinePdfWriter : null;
    if (!pdfWriter || typeof pdfWriter.createA4PdfBlobFromCanvases !== 'function') {
      throw new Error(isAr ? 'محرك PDF المحلي غير متوفر.' : 'Offline PDF writer unavailable.');
    }
    blob = pdfWriter.createA4PdfBlobFromCanvases(rendered.canvases, 0.94);
  } else {
    if (CE && typeof CE.canvasToPngBlob === 'function') {
      blob = await CE.canvasToPngBlob(rendered.canvases[0]);
    } else {
      const du = rendered.canvases[0].toDataURL('image/png');
      const bin = atob(du.split(',')[1]);
      const arr = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      blob = new Blob([arr], { type: 'image/png' });
    }
  }

  let delivery = 'downloaded';
  if (CE && typeof CE.shareOrDownloadFile === 'function') {
    delivery = await CE.shareOrDownloadFile(blob, filename, rendered.model.title);
  } else if (typeof document !== 'undefined') {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      try { if (a.parentNode) a.parentNode.removeChild(a); } catch (_) {}
      try { URL.revokeObjectURL(url); } catch (_) {}
    }, 5000);
  }

  return { ok: true, delivery, filename, totalPages: rendered.totalPages, blob };
}

// ====================================================
// Printable HTML Report View (100% Offline, Zero CDN)
// ====================================================
function _generateDocReport(studentId, classId, fromDate, toDate, format) {
  const data        = dbLoad();
  const sid         = String(studentId || '').trim();
  const student     = data.students.find(s => String(s.id).trim() === sid);
  if (!student) return false;
  const halaqah     = classId ? data.halaqah.find(h => h.id === classId) : null;
  const skipTahfidh = (student.course || 'hifdh') !== 'hifdh';
  const isAr        = getLang() === 'ar';
  const locale      = isAr ? 'ar-SA' : 'en-US';
  const records     = _getRecords(studentId, fromDate, toDate, classId);
  const fromLabel   = new Date(fromDate + 'T00:00:00').toLocaleDateString(locale);
  const toLabel     = new Date(toDate   + 'T00:00:00').toLocaleDateString(locale);
  const periodLabel = fromLabel + ' – ' + toLabel;
  const isMonthly   = _isMonthlyPeriod(fromDate, toDate, _rptType);
  const title       = isAr
    ? (isMonthly ? 'التقرير الشهري للحفظ' : 'التقرير الأسبوعي للحفظ')
    : (isMonthly ? 'Monthly Tahfidh Report' : 'Weekly Tahfidh Report');

  const html = buildReportHTML(student, halaqah, records, skipTahfidh, isAr, locale, title, periodLabel, format, fromDate, toDate);
  const win  = window.open('', '_blank');
  if (!win) { showToast(isAr ? 'يرجى السماح بالنوافذ المنبثقة' : 'Please allow popups', 'warn'); return false; }
  win.document.write(html);
  win.document.close();
  return true;
}

// Legacy wrappers
function generateReportDocument(type, studentId, classId, format) {
  showReportFormatModal(type, studentId, classId);
}

// ====================================================
// HTML Report Builder (Pure #FFFFFF Corporate Standard)
// ====================================================
function buildReportHTML(student, halaqah, records, skipTahfidh, isAr, locale, title, periodLabel, format, fromDate, toDate) {
  const dir          = isAr ? 'rtl' : 'ltr';
  const model        = _buildStructuredReportModel(student, halaqah, records, skipTahfidh, isAr, fromDate, toDate);
  const pagePlan     = calculateReportPagePlan(model.rows);
  const course       = model.course;
  const isQuranTrack = model.isQuranTrack;
  const className    = model.className;
  const teacherName  = model.teacherName;
  const logoSrc      = halaqah && halaqah.teacherPhoto ? safePhotoUrl(halaqah.teacherPhoto) : '';
  const absentCount  = model.absentCount;
  const lateCount    = model.lateCount;
  const excusedCount = model.excusedCount;
  const heldDays     = model.heldDays;
  const gCtx         = model.gCtx;
  const notTaken     = model.notTaken;
  const absentLbl    = model.absentLbl;
  const excusedLbl   = model.excusedLbl;
  const noRecLbl     = model.noRecLbl;
  const timeline     = model.tlInfo.items;
  const taDates      = model.tlInfo.teacherAbsenceDates;
  const taNotices    = model.tlInfo.teacherAbsenceNotices || [];
  const totalTErrors = model.totalTErrors;
  const totalMErrors = model.totalMErrors;
  const overallRating = model.overallRating;

  const noteSvg = typeof ttIcon === 'function' ? ttIcon('note', { size: 13 }) : '';
  const starSvg = typeof ttIcon === 'function' ? ttIcon('star-filled', { size: 13 }) : '';
  const sunSvg  = typeof ttIcon === 'function' ? ttIcon('sun', { size: 14 }) : '';
  const shieldSvg = typeof ttIcon === 'function' ? ttIcon('shield', { size: 14 }) : '';

  function renderHolidayRow(range, spanCols) {
    const holidayLabel = formatHolidayRangeText(range, isAr);
    const dayCol = isAr ? 'إجازة' : 'Holiday';
    const dateCol = formatHolidayDateCol(range, isAr);
    return '<tr>'
      + '<td style="background:#FFFFFF;color:#132B47;font-weight:700;">' + escapeHtml(dayCol) + '</td>'
      + '<td style="background:#FFFFFF;color:#132B47;font-weight:700;">' + escapeHtml(dateCol) + '</td>'
      + '<td colspan="' + spanCols + '" style="background:#FFFFFF;border-inline-start:3px solid #D4AF4A;text-align:center;color:#132B47;font-weight:700;">' + sunSvg + ' ' + escapeHtml(holidayLabel) + '</td>'
      + '</tr>';
  }

  function renderTeacherAbsenceRow(dateStr, spanCols) {
    const fullLbl    = _taCellLabel(isAr, false, halaqah);
    const compactLbl = _taCellLabel(isAr, true, halaqah);
    return '<tr class="ta-absence-row">'
      + '<td style="background:#F8F5EC;color:#132B47;font-weight:700;">' + escapeHtml(getDayName(dateStr)) + '</td>'
      + '<td style="background:#F8F5EC;color:#132B47;font-weight:700;">' + escapeHtml(fmtDate(dateStr)) + '</td>'
      + '<td colspan="' + spanCols + '" style="background:#F8F5EC;border-inline-start:3px solid #D4AF4A;text-align:center;color:#132B47;font-weight:700;">'
        + '<span class="ta-pill">'
          + shieldSvg + ' '
          + '<span class="ta-label-full">' + escapeHtml(fullLbl) + '</span>'
          + '<span class="ta-label-compact">' + escapeHtml(compactLbl) + '</span>'
        + '</span>'
      + '</td>'
      + '</tr>';
  }

  function ratingColor(r) {
    if (r === 'ممتاز'       || r === 'Excellent')         return '#15633B';
    if (r === 'جيد جدًا'    || r === 'Very Good')         return '#1E4E8C';
    if (r === 'جيد'          || r === 'Good')              return '#8A4B08';
    if (r === 'مقبول'        || r === 'Acceptable')        return '#8A4B08';
    return '#9E2626';
  }

  const thStyle = 'background:#132B47;color:#FFFFFF;padding:10px 8px;font-size:0.82rem;font-weight:700;border-bottom:2px solid #D4AF4A;';

  // ── Tahfidh rows ──────────────────────────────────────────────────────────
  var hifdhRows = '';
  if (!skipTahfidh) {
    timeline.forEach(function(item) {
      if (item.kind === 'holiday') {
        hifdhRows += renderHolidayRow(item.range, 5);
        return;
      }
      if (item.kind === 'teacher_absent') {
        hifdhRows += renderTeacherAbsenceRow(item.date, 5);
        return;
      }
      const r = item.record;
      const noteText = (r.tahfidh && r.tahfidh.notes) || r.teacherComments || '';
      const safeComments = noteText
        ? '<span style="display:inline-flex;align-items:center;gap:4px;">' + noteSvg + '<span>' + escapeHtml(noteText) + '</span></span>'
        : '';
      if (isAbsent(r)) {
        hifdhRows += '<tr>'
          + '<td style="color:#132B47;font-weight:700;">' + escapeHtml(getDayName(r.date)) + '</td>'
          + '<td>' + escapeHtml(fmtDate(r.date)) + '</td>'
          + '<td colspan="4" style="text-align:center;">' + _rptStatusPillHtml(escapeHtml(absentLbl), 'absent') + '</td>'
          + '<td style="color:#5B6675;font-size:0.78rem;">' + safeComments + '</td>'
          + '</tr>';
      } else if (isExcused(r)) {
        hifdhRows += '<tr>'
          + '<td style="color:#132B47;font-weight:700;">' + escapeHtml(getDayName(r.date)) + '</td>'
          + '<td>' + escapeHtml(fmtDate(r.date)) + '</td>'
          + '<td colspan="4" style="text-align:center;">' + _rptStatusPillHtml(escapeHtml(excusedLbl), 'excused') + '</td>'
          + '<td style="color:#5B6675;font-size:0.78rem;">' + safeComments + '</td>'
          + '</tr>';
      } else if (tahfidhOff(r)) {
        hifdhRows += '<tr>'
          + '<td style="color:#132B47;font-weight:700;">' + escapeHtml(getDayName(r.date)) + '</td>'
          + '<td>' + escapeHtml(fmtDate(r.date)) + '</td>'
          + '<td colspan="4" style="text-align:center;">' + _rptStatusPillHtml(escapeHtml(notTaken), 'warn') + '</td>'
          + '<td style="color:#5B6675;font-size:0.78rem;">' + safeComments + '</td>'
          + '</tr>';
      } else {
        const hasData = r.tahfidh && r.tahfidh.surahFrom;
        if (!hasData) {
          hifdhRows += '<tr>'
            + '<td style="color:#132B47;font-weight:700;">' + escapeHtml(getDayName(r.date)) + '</td>'
            + '<td>' + escapeHtml(fmtDate(r.date)) + '</td>'
            + '<td colspan="4" style="text-align:center;">' + _rptStatusPillHtml(escapeHtml(noRecLbl), 'warn') + '</td>'
            + '<td style="color:#5B6675;font-size:0.78rem;">' + safeComments + '</td>'
            + '</tr>';
        } else {
          const rc = r.tahfidh.rating ? ratingColor(r.tahfidh.rating) : '#8A4B08';
          const ratingDisplay = r.tahfidh.rating
            ? '<span style="display:inline-flex;align-items:center;gap:4px;color:' + rc + ';font-weight:700;">' + starSvg + '<span>' + escapeHtml(r.tahfidh.rating) + '</span></span>'
            : _rptStatusPillHtml(escapeHtml(notTaken), 'warn');
          hifdhRows += '<tr>'
            + '<td>' + escapeHtml(getDayName(r.date)) + '</td>'
            + '<td>' + escapeHtml(fmtDate(r.date)) + '</td>'
            + '<td>' + escapeHtml(r.tahfidh.surahFrom || '—') + '</td>'
            + '<td>' + escapeHtml(r.tahfidh.ayahFrom || '—') + ' – ' + escapeHtml(r.tahfidh.ayahTo || '—') + '</td>'
            + '<td>' + escapeHtml(r.tahfidh.errors || 0) + '</td>'
            + '<td>' + ratingDisplay + '</td>'
            + '<td style="color:#5B6675;font-size:0.78rem;">' + safeComments + '</td>'
            + '</tr>';
        }
      }
    });
  }

  // ── Murajaah rows (for hifdh / murajaah tracks) ───────────────────────────
  var mRows = '';
  if (isQuranTrack) {
    timeline.forEach(function(item) {
      if (item.kind === 'holiday') {
        mRows += renderHolidayRow(item.range, 5);
        return;
      }
      if (item.kind === 'teacher_absent') {
        mRows += renderTeacherAbsenceRow(item.date, 5);
        return;
      }
      const r = item.record;
      const noteText = (r.murajaah && r.murajaah.notes) || r.teacherComments || '';
      const safeComments = noteText
        ? '<span style="display:inline-flex;align-items:center;gap:4px;">' + noteSvg + '<span>' + escapeHtml(noteText) + '</span></span>'
        : '';
      if (isAbsent(r)) {
        mRows += '<tr>'
          + '<td style="color:#132B47;font-weight:700;">' + escapeHtml(getDayName(r.date)) + '</td>'
          + '<td>' + escapeHtml(fmtDate(r.date)) + '</td>'
          + '<td colspan="4" style="text-align:center;">' + _rptStatusPillHtml(escapeHtml(absentLbl), 'absent') + '</td>'
          + '<td style="color:#5B6675;font-size:0.78rem;">' + safeComments + '</td>'
          + '</tr>';
      } else if (isExcused(r)) {
        mRows += '<tr>'
          + '<td style="color:#132B47;font-weight:700;">' + escapeHtml(getDayName(r.date)) + '</td>'
          + '<td>' + escapeHtml(fmtDate(r.date)) + '</td>'
          + '<td colspan="4" style="text-align:center;">' + _rptStatusPillHtml(escapeHtml(excusedLbl), 'excused') + '</td>'
          + '<td style="color:#5B6675;font-size:0.78rem;">' + safeComments + '</td>'
          + '</tr>';
      } else if (murajaahOff(r)) {
        mRows += '<tr>'
          + '<td style="color:#132B47;font-weight:700;">' + escapeHtml(getDayName(r.date)) + '</td>'
          + '<td>' + escapeHtml(fmtDate(r.date)) + '</td>'
          + '<td colspan="4" style="text-align:center;">' + _rptStatusPillHtml(escapeHtml(notTaken), 'warn') + '</td>'
          + '<td style="color:#5B6675;font-size:0.78rem;">' + safeComments + '</td>'
          + '</tr>';
      } else {
        const hasData = r.murajaah && r.murajaah.surahFrom;
        if (!hasData) {
          mRows += '<tr>'
            + '<td style="color:#132B47;font-weight:700;">' + escapeHtml(getDayName(r.date)) + '</td>'
            + '<td>' + escapeHtml(fmtDate(r.date)) + '</td>'
            + '<td colspan="4" style="text-align:center;">' + _rptStatusPillHtml(escapeHtml(noRecLbl), 'warn') + '</td>'
            + '<td style="color:#5B6675;font-size:0.78rem;">' + safeComments + '</td>'
            + '</tr>';
        } else {
          const rc = r.murajaah.rating ? ratingColor(r.murajaah.rating) : '#8A4B08';
          const ratingDisplay = r.murajaah.rating
            ? '<span style="display:inline-flex;align-items:center;gap:4px;color:' + rc + ';font-weight:700;">' + starSvg + '<span>' + escapeHtml(r.murajaah.rating) + '</span></span>'
            : _rptStatusPillHtml(escapeHtml(notTaken), 'warn');
          mRows += '<tr>'
            + '<td>' + escapeHtml(getDayName(r.date)) + '</td>'
            + '<td>' + escapeHtml(fmtDate(r.date)) + '</td>'
            + '<td>' + escapeHtml(r.murajaah.surahFrom || '—') + '</td>'
            + '<td>' + escapeHtml(r.murajaah.surahTo   || '—') + '</td>'
            + '<td>' + escapeHtml(r.murajaah.errors    || 0)   + '</td>'
            + '<td>' + ratingDisplay + '</td>'
            + '<td style="color:#5B6675;font-size:0.78rem;">' + safeComments + '</td>'
            + '</tr>';
        }
      }
    });
  }

  // ── Talqin / Qaida rows ───────────────────────────────────────────────────
  var extraCourseSection = '';
  if (course === 'talqin') {
    var tqRows = '';
    timeline.forEach(function(item) {
      if (item.kind === 'holiday') {
        tqRows += renderHolidayRow(item.range, 4);
        return;
      }
      if (item.kind === 'teacher_absent') {
        tqRows += renderTeacherAbsenceRow(item.date, 4);
        return;
      }
      const r = item.record;
      const safeComments = r.teacherComments
        ? '<span style="display:inline-flex;align-items:center;gap:4px;">' + noteSvg + '<span>' + escapeHtml(r.teacherComments) + '</span></span>'
        : '';
      if (isAbsent(r)) {
        tqRows += '<tr><td style="color:#132B47;font-weight:700;">' + escapeHtml(getDayName(r.date)) + '</td><td>' + escapeHtml(fmtDate(r.date)) + '</td><td colspan="3" style="text-align:center;">' + _rptStatusPillHtml(escapeHtml(absentLbl), 'absent') + '</td><td style="color:#5B6675;font-size:0.78rem;">' + safeComments + '</td></tr>';
      } else if (isExcused(r)) {
        tqRows += '<tr><td style="color:#132B47;font-weight:700;">' + escapeHtml(getDayName(r.date)) + '</td><td>' + escapeHtml(fmtDate(r.date)) + '</td><td colspan="3" style="text-align:center;">' + _rptStatusPillHtml(escapeHtml(excusedLbl), 'excused') + '</td><td style="color:#5B6675;font-size:0.78rem;">' + safeComments + '</td></tr>';
      } else if (!r.talqin || (!r.talqin.startedFrom && !r.talqin.endedAt)) {
        tqRows += '<tr><td style="color:#132B47;font-weight:700;">' + escapeHtml(getDayName(r.date)) + '</td><td>' + escapeHtml(fmtDate(r.date)) + '</td><td colspan="3" style="text-align:center;">' + _rptStatusPillHtml(escapeHtml(noRecLbl), 'warn') + '</td><td style="color:#5B6675;font-size:0.78rem;">' + safeComments + '</td></tr>';
      } else {
        tqRows += '<tr>'
          + '<td>' + escapeHtml(getDayName(r.date)) + '</td>'
          + '<td>' + escapeHtml(fmtDate(r.date)) + '</td>'
          + '<td>' + escapeHtml(r.talqin.startedFrom || '—') + '</td>'
          + '<td>' + escapeHtml(r.talqin.endedAt || '—') + '</td>'
          + '<td>' + escapeHtml(r.talqin.notes || '—') + '</td>'
          + '<td style="color:#5B6675;font-size:0.78rem;">' + safeComments + '</td>'
          + '</tr>';
      }
    });
    extraCourseSection = '<h2>' + escapeHtml(t('courseTalqin')) + '</h2>'
      + '<table><thead><tr>'
      + '<th style="' + thStyle + '">' + (isAr ? 'اليوم' : 'Day') + '</th>'
      + '<th style="' + thStyle + '">' + (isAr ? 'التاريخ' : 'Date') + '</th>'
      + '<th style="' + thStyle + '">' + escapeHtml(t('startedFrom')) + '</th>'
      + '<th style="' + thStyle + '">' + escapeHtml(t('endedAt')) + '</th>'
      + '<th style="' + thStyle + '">' + (isAr ? 'ملاحظات التلقين' : 'Talqin Notes') + '</th>'
      + '<th style="' + thStyle + '">' + (isAr ? gCtx.teacher.notesLabel : 'Teacher Notes') + '</th>'
      + '</tr></thead><tbody>'
      + (tqRows || '<tr><td colspan="6" style="text-align:center;padding:16px;color:#5B6675;">' + (isAr ? 'لا توجد سجلات' : 'No records') + '</td></tr>')
      + '</tbody></table>';
  } else if (course === 'qaida') {
    var qdRows = '';
    timeline.forEach(function(item) {
      if (item.kind === 'holiday') {
        qdRows += renderHolidayRow(item.range, 4);
        return;
      }
      if (item.kind === 'teacher_absent') {
        qdRows += renderTeacherAbsenceRow(item.date, 4);
        return;
      }
      const r = item.record;
      const safeComments = r.teacherComments
        ? '<span style="display:inline-flex;align-items:center;gap:4px;">' + noteSvg + '<span>' + escapeHtml(r.teacherComments) + '</span></span>'
        : '';
      if (isAbsent(r)) {
        qdRows += '<tr><td style="color:#132B47;font-weight:700;">' + escapeHtml(getDayName(r.date)) + '</td><td>' + escapeHtml(fmtDate(r.date)) + '</td><td colspan="3" style="text-align:center;">' + _rptStatusPillHtml(escapeHtml(absentLbl), 'absent') + '</td><td style="color:#5B6675;font-size:0.78rem;">' + safeComments + '</td></tr>';
      } else if (isExcused(r)) {
        qdRows += '<tr><td style="color:#132B47;font-weight:700;">' + escapeHtml(getDayName(r.date)) + '</td><td>' + escapeHtml(fmtDate(r.date)) + '</td><td colspan="3" style="text-align:center;">' + _rptStatusPillHtml(escapeHtml(excusedLbl), 'excused') + '</td><td style="color:#5B6675;font-size:0.78rem;">' + safeComments + '</td></tr>';
      } else if (!r.qaida || (!r.qaida.bookName && !r.qaida.fromPage && !r.qaida.toPage)) {
        qdRows += '<tr><td style="color:#132B47;font-weight:700;">' + escapeHtml(getDayName(r.date)) + '</td><td>' + escapeHtml(fmtDate(r.date)) + '</td><td colspan="3" style="text-align:center;">' + _rptStatusPillHtml(escapeHtml(noRecLbl), 'warn') + '</td><td style="color:#5B6675;font-size:0.78rem;">' + safeComments + '</td></tr>';
      } else {
        qdRows += '<tr>'
          + '<td>' + escapeHtml(getDayName(r.date)) + '</td>'
          + '<td>' + escapeHtml(fmtDate(r.date)) + '</td>'
          + '<td>' + escapeHtml(r.qaida.bookName || '—') + '</td>'
          + '<td>' + escapeHtml(r.qaida.fromPage || '—') + '</td>'
          + '<td>' + escapeHtml(r.qaida.toPage || '—') + '</td>'
          + '<td style="color:#5B6675;font-size:0.78rem;">' + safeComments + '</td>'
          + '</tr>';
      }
    });
    extraCourseSection = '<h2>' + escapeHtml(t('courseQaida')) + '</h2>'
      + '<table><thead><tr>'
      + '<th style="' + thStyle + '">' + (isAr ? 'اليوم' : 'Day') + '</th>'
      + '<th style="' + thStyle + '">' + (isAr ? 'التاريخ' : 'Date') + '</th>'
      + '<th style="' + thStyle + '">' + escapeHtml(t('bookName')) + '</th>'
      + '<th style="' + thStyle + '">' + escapeHtml(t('fromPage')) + '</th>'
      + '<th style="' + thStyle + '">' + escapeHtml(t('toPage')) + '</th>'
      + '<th style="' + thStyle + '">' + (isAr ? 'ملاحظات' : 'Notes') + '</th>'
      + '</tr></thead><tbody>'
      + (qdRows || '<tr><td colspan="6" style="text-align:center;padding:16px;color:#5B6675;">' + (isAr ? 'لا توجد سجلات' : 'No records') + '</td></tr>')
      + '</tbody></table>';
  }

  const bookLogoSvg = typeof ttIcon === 'function' ? ttIcon('book-open', { size: 36 }) : '';
  const printSvg = typeof ttIcon === 'function' ? ttIcon('file-text', { size: 15 }) : '';
  const closeSvg = typeof ttIcon === 'function' ? ttIcon('x', { size: 15 }) : '';
  const trophySvg = typeof ttIcon === 'function' ? ttIcon('trophy', { size: 15 }) : '';

  const logoHtml = logoSrc
    ? '<img src="' + logoSrc + '" alt="" style="width:68px;height:68px;border-radius:8px;object-fit:contain;border:1px solid #DCE2E8;display:block;margin:0 auto 10px;background:#FFFFFF;padding:3px;">'
    : '<div style="width:64px;height:64px;border-radius:8px;background:#132B47;border:1px solid #DCE2E8;display:flex;align-items:center;justify-content:center;margin:0 auto 10px;color:#FFFFFF;">' + bookLogoSvg + '</div>';

  const periodExamsHtml = (function() {
    const pExams = model.periodExams;
    if (!pExams.length) return '';
    return '<div style="margin:12px 0 18px;padding:12px 14px;background:#FFFFFF;border:1px solid #DCE2E8;border-inline-start:3px solid #D4AF4A;">'
      + '<div style="font-weight:800;font-size:0.9rem;color:#132B47;margin-bottom:6px;display:flex;align-items:center;gap:6px;">' + trophySvg + '<span>' + escapeHtml(isAr ? 'الاختبارات خلال الفترة' : 'Exams Taken During Period') + '</span></div>'
      + pExams.map(ex => {
          const gTxt = isAr ? (ex.gradeAr || '') : (ex.gradeEn || '');
          return '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:4px 0;font-size:0.84rem;border-top:1px solid #DCE2E8;">'
            + '<span><b>' + escapeHtml(_formatExamScope(ex, isAr)) + '</b> (' + escapeHtml(fmtDate(ex.date)) + ')</span>'
            + '<span style="font-weight:800;color:#15633B;background:#FFFFFF;border:1px solid rgba(21,99,59,0.35);padding:2px 9px;border-radius:4px;">' + escapeHtml(ex.percentage) + '% · ' + escapeHtml(gTxt) + '</span>'
            + '</div>';
        }).join('')
      + '</div>';
  })();

  // Clean corporate legend (restrained outlines, zero pastel floods)
  const legendHtml = periodExamsHtml
    + '<div style="display:flex;gap:12px;flex-wrap:wrap;margin-bottom:16px;font-size:0.8rem;color:#5B6675;">'
    + _rptStatusPillHtml(escapeHtml(absentLbl), 'absent')
    + _rptStatusPillHtml(escapeHtml(excusedLbl), 'excused')
    + _rptStatusPillHtml(escapeHtml(isAr ? (gCtx.student.notTaken + ' / لا سجل') : 'Not taken / No record'), 'warn')
    + _rptStatusPillHtml(escapeHtml(isAr ? 'إجازة الحلقة' : 'Class Holiday'), 'ta')
    + (taDates.length ? _rptStatusPillHtml(escapeHtml(_taLegendText(isAr, halaqah)), 'ta') : '')
    + '</div>';

  const taFooterNotesHtml = taNotices.length
    ? '<div class="ta-footer-notice">'
        + '<div class="ta-footer-notice-title">' + shieldSvg + ' <span>' + escapeHtml(isAr ? gCtx.teacher.absenceNotice : "Teacher's Absence Notice") + '</span></div>'
        + taNotices.map(n => '<div class="ta-footer-notice-item">' + escapeHtml(_taFormalFooterNote(n, isAr, halaqah)) + '</div>').join('')
        + '<div class="ta-footer-legend">' + escapeHtml(_taLegendText(isAr, halaqah)) + '</div>'
      + '</div>'
    : '';

  const fontOrigin = (typeof location !== 'undefined' && location.origin && location.origin !== 'null') ? location.origin : '';
  const amiriCss =
    '@font-face{font-family:"Amiri";font-weight:400;font-style:normal;font-display:swap;src:url("' + fontOrigin + '/assets/fonts/Amiri-Regular.woff2") format("woff2");unicode-range:U+0600-06FF,U+0750-077F,U+FB50-FDFF,U+FE70-FEFC;}'
    + '@font-face{font-family:"Amiri";font-weight:400;font-style:normal;font-display:swap;src:url("' + fontOrigin + '/assets/fonts/Amiri-Latin-Regular.woff2") format("woff2");unicode-range:U+0000-00FF,U+2000-206F;}'
    + '@font-face{font-family:"Amiri";font-weight:700;font-style:normal;font-display:swap;src:url("' + fontOrigin + '/assets/fonts/Amiri-Bold.woff2") format("woff2");unicode-range:U+0600-06FF,U+0750-077F,U+FB50-FDFF,U+FE70-FEFC;}'
    + '@font-face{font-family:"Amiri";font-weight:700;font-style:normal;font-display:swap;src:url("' + fontOrigin + '/assets/fonts/Amiri-Latin-Bold.woff2") format("woff2");unicode-range:U+0000-00FF,U+2000-206F;}';
  const reportFontFamily = isAr ? '"Amiri",serif' : '"Segoe UI",Tahoma,Arial,"Amiri",sans-serif';
  const pageCountTxt = isAr
    ? ('صفحة 1 من ' + pagePlan.totalPages)
    : ('Page 1 of ' + pagePlan.totalPages);

  return '<!DOCTYPE html><html dir="' + dir + '" lang="' + (isAr ? 'ar' : 'en') + '"><head>'
    + '<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
    + (fontOrigin ? '<base href="' + fontOrigin + '/">' : '')
    + '<title>' + escapeHtml(title) + ' – ' + escapeHtml(student.name) + '</title>'
    + '<style>'
    + amiriCss
    + 'body{margin:0;padding:0;font-family:' + reportFontFamily + ';line-height:1.55;background:#FFFFFF;color:#1F2933;direction:' + dir + ';}'
    + '@page{margin:22mm;size:A4;}'
    + '@media print{.no-print{display:none!important;}body{background:#FFFFFF;}thead{display:table-header-group;}tr,.summary-box,.ta-footer-notice{break-inside:avoid;page-break-inside:avoid;}h1,h2,h3{break-after:avoid;page-break-after:avoid;}}'
    + '.page{max-width:860px;margin:0 auto;padding:24px;background:#FFFFFF;border:1px solid #DCE2E8;}'
    + '@media print{.page{border:none;padding:0;max-width:none;}}'
    + 'table{width:100%;border-collapse:collapse;margin-bottom:20px;}'
    + 'thead{display:table-header-group;}'
    + 'tr{break-inside:avoid;page-break-inside:avoid;}'
    + 'td{padding:9px 8px;font-size:0.82rem;border-bottom:1px solid #DCE2E8;color:#1F2933;background:#FFFFFF;}'
    + '.summary-box{background:#132B47;color:#FFFFFF;border-radius:6px;padding:18px;margin:20px 0;display:grid;grid-template-columns:repeat(3,1fr);gap:12px;text-align:center;border-top:3px solid #D4AF4A;print-color-adjust:exact;-webkit-print-color-adjust:exact;}'
    + '.summary-item .val{font-size:1.5rem;font-weight:900;color:#FFFFFF;}'
    + '.summary-item .val-gold{font-size:1.4rem;font-weight:900;color:#F3D98B;}'
    + '.summary-item .lbl{font-size:0.75rem;color:rgba(255,255,255,0.88);margin-top:4px;}'
    + 'h2{color:#132B47;border-bottom:1.5px solid #D4AF4A;padding-bottom:6px;font-size:1rem;margin-top:24px;break-after:avoid;page-break-after:avoid;}'
    + '.action-bar{position:sticky;top:0;background:#FFFFFF;padding:10px 20px;display:flex;flex-direction:column;align-items:center;gap:6px;border-bottom:1px solid #DCE2E8;z-index:100;}'
    + '.action-bar-row{display:flex;gap:10px;justify-content:center;flex-wrap:wrap;}'
    + '.action-bar button{padding:8px 22px;min-height:44px;border:none;border-radius:6px;font-size:0.88rem;cursor:pointer;font-family:inherit;font-weight:700;display:inline-flex;align-items:center;gap:6px;}'
    + '.btn-print{background:#132B47;color:#FFFFFF;}'
    + '.btn-close{background:#FFFFFF;color:#132B47;border:1px solid #DCE2E8;}'
    + '.ta-pill{display:inline-flex;align-items:center;gap:6px;padding:3px 10px;border-radius:4px;background:#FFFFFF;border:1px solid #D4AF4A;color:#132B47;font-size:0.8rem;font-weight:700;}'
    + '.ta-label-compact{display:none;}'
    + '@media (max-width:480px){.ta-label-full{display:none;}.ta-label-compact{display:inline;}}'
    + '.ta-footer-notice{margin:16px 0;padding:12px 14px;background:#FFFFFF;border:1px solid #DCE2E8;border-inline-start:3px solid #D4AF4A;color:#1F2933;font-size:0.84rem;line-height:1.65;}'
    + '.ta-footer-notice-title{font-weight:800;display:flex;align-items:center;gap:6px;margin-bottom:6px;color:#132B47;}'
    + '.ta-footer-notice-item{margin-top:4px;}'
    + '.ta-footer-legend{margin-top:8px;padding-top:6px;border-top:1px solid #DCE2E8;font-size:0.76rem;font-weight:700;color:#5B6675;}'
    + '.report-doc-footer{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-top:16px;padding-top:12px;border-top:1px solid #DCE2E8;font-size:0.74rem;color:#5B6675;}'
    + '</style></head><body>'
    + '<div class="action-bar no-print">'
    + '<div class="action-bar-row">'
    + '<button id="shareBtn" class="btn-print" onclick="window.print()">' + printSvg + ' ' + (isAr ? 'طباعة / حفظ PDF' : 'Print / Save PDF') + '</button>'
    + '<button class="btn-close" onclick="window.close()">' + closeSvg + ' ' + (isAr ? 'إغلاق' : 'Close') + '</button>'
    + '</div>'
    + '<div id="reportErrBanner" role="alert" style="display:none;width:100%;max-width:640px;padding:8px 12px;border-radius:8px;background:#FFFFFF;color:#9E2626;border:1px solid rgba(158,38,38,0.4);font-size:0.8rem;font-weight:700;text-align:center;"></div>'
    + '</div>'
    + '<div class="page">'
    + '<div style="text-align:center;padding:18px 0 14px;border-bottom:1.5px solid #132B47;margin-bottom:18px;">'
    + logoHtml
    + '<div style="font-size:0.78rem;font-weight:700;color:#5B6675;margin-bottom:4px;">' + escapeHtml(isAr ? 'متتبع التحفيظ — Tahfidh Tracker' : 'Tahfidh Tracker') + '</div>'
    + '<h1 style="margin:0;font-size:1.45rem;color:#132B47;font-weight:900;">' + escapeHtml(title) + '</h1>'
    + '<div style="width:64px;height:2px;background:#D4AF4A;margin:8px auto;"></div>'
    + (className   ? '<div style="color:#132B47;font-weight:700;font-size:0.95rem;margin-top:4px;">' + escapeHtml(className) + '</div>' : '')
    + (teacherName ? '<div style="color:#5B6675;font-size:0.86rem;margin-top:2px;">' + (isAr ? (gCtx.teacher.preparedByHeader + ': ') : 'Prepared By: ') + escapeHtml(teacherName) + '</div>' : '')
    + '</div>'
    + '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:18px;">'
    + '<div style="background:#FFFFFF;border:1px solid #DCE2E8;padding:11px 12px;border-radius:6px;"><div style="color:#5B6675;font-size:0.76rem;">' + (isAr ? gCtx.student.nameLabel : 'Student Name') + '</div><div style="font-weight:800;font-size:0.98rem;margin-top:3px;color:#132B47;">' + escapeHtml(student.name) + '</div></div>'
    + '<div style="background:#FFFFFF;border:1px solid #DCE2E8;padding:11px 12px;border-radius:6px;"><div style="color:#5B6675;font-size:0.76rem;">' + (isAr ? 'الفترة' : 'Period') + '</div><div style="font-weight:700;font-size:0.86rem;margin-top:3px;color:#1F2933;">' + escapeHtml(periodLabel) + '</div></div>'
    + '<div style="background:#FFFFFF;border:1px solid #DCE2E8;padding:11px 12px;border-radius:6px;"><div style="color:#5B6675;font-size:0.76rem;">' + (isAr ? 'أيام التسجيل' : 'Days Recorded') + '</div><div style="font-weight:800;font-size:0.98rem;margin-top:3px;color:#132B47;">' + heldDays + '</div></div>'
    + '<div style="background:#FFFFFF;border:1px solid #DCE2E8;padding:11px 12px;border-radius:6px;"><div style="color:#5B6675;font-size:0.76rem;">' + (isAr ? 'الغياب / التأخر / العذر' : 'Absent / Late / Excused') + '</div><div style="font-weight:700;font-size:0.86rem;margin-top:3px;color:#1F2933;">' + absentCount + ' / ' + lateCount + ' / ' + excusedCount + '</div></div>'
    + '</div>'
    + legendHtml
    + (!skipTahfidh ? (
        '<h2>' + (isAr ? 'تفاصيل الحفظ الجديد' : 'New Memorization Details') + '</h2>'
        + '<table><thead><tr>'
        + '<th style="' + thStyle + '">' + (isAr ? 'اليوم'    : 'Day')    + '</th>'
        + '<th style="' + thStyle + '">' + (isAr ? 'التاريخ'  : 'Date')   + '</th>'
        + '<th style="' + thStyle + '">' + (isAr ? 'السورة'   : 'Surah')  + '</th>'
        + '<th style="' + thStyle + '">' + (isAr ? 'الآيات'   : 'Ayahs') + '</th>'
        + '<th style="' + thStyle + '">' + (isAr ? 'الأخطاء'  : 'Errors') + '</th>'
        + '<th style="' + thStyle + '">' + (isAr ? 'التقييم'  : 'Rating') + '</th>'
        + '<th style="' + thStyle + '">' + (isAr ? 'ملاحظات'  : 'Notes')  + '</th>'
        + '</tr></thead><tbody>'
        + (hifdhRows || '<tr><td colspan="7" style="text-align:center;padding:16px;color:#5B6675;">' + (isAr ? 'لا توجد سجلات' : 'No records') + '</td></tr>')
        + '</tbody></table>'
      ) : '')
    + (isQuranTrack ? (
        '<h2>' + (isAr ? 'تفاصيل المراجعة' : 'Revision Details') + '</h2>'
        + '<table><thead><tr>'
        + '<th style="' + thStyle + '">' + (isAr ? 'اليوم'      : 'Day')       + '</th>'
        + '<th style="' + thStyle + '">' + (isAr ? 'التاريخ'    : 'Date')      + '</th>'
        + '<th style="' + thStyle + '">' + (isAr ? 'من سورة'    : 'From Surah') + '</th>'
        + '<th style="' + thStyle + '">' + (isAr ? 'إلى سورة'   : 'To Surah')  + '</th>'
        + '<th style="' + thStyle + '">' + (isAr ? 'الأخطاء'    : 'Errors')    + '</th>'
        + '<th style="' + thStyle + '">' + (isAr ? 'التقييم'    : 'Rating')    + '</th>'
        + '<th style="' + thStyle + '">' + (isAr ? 'ملاحظات'    : 'Notes')     + '</th>'
        + '</tr></thead><tbody>'
        + (mRows || '<tr><td colspan="7" style="text-align:center;padding:16px;color:#5B6675;">' + (isAr ? 'لا توجد سجلات' : 'No records') + '</td></tr>')
        + '</tbody></table>'
      ) : extraCourseSection)
    + (isQuranTrack ? (
        '<div class="summary-box">'
        + (!skipTahfidh ? '<div class="summary-item"><div class="val">' + totalTErrors + '</div><div class="lbl">' + (isAr ? 'أخطاء الحفظ' : 'Memorization Errors') + '</div></div>' : '')
        + '<div class="summary-item"><div class="val">' + totalMErrors + '</div><div class="lbl">' + (isAr ? 'أخطاء المراجعة' : 'Revision Errors') + '</div></div>'
        + '<div class="summary-item"><div class="val-gold">' + escapeHtml(overallRating) + '</div><div class="lbl">' + (isAr ? 'التقييم الإجمالي' : 'Overall Rating') + '</div></div>'
        + '</div>'
      ) : '')
    + taFooterNotesHtml
    + '<div style="text-align:center;margin:20px 0 8px;padding:14px;background:#FFFFFF;border:1px solid #DCE2E8;border-top:2px solid #D4AF4A;">'
    + '<div style="font-size:1rem;font-weight:700;color:#132B47;">' + (isAr ? 'جزاكم الله خيرًا' : 'Barak Allahu feek') + '</div>'
    + '<div style="color:#5B6675;font-size:0.84rem;margin-top:3px;">' + (isAr ? 'نسأل الله التوفيق والسداد' : 'May Allah grant you success') + '</div>'
    + '</div>'
    + '<div class="report-doc-footer">'
    + '<span style="font-weight:700;color:#132B47;">Tahfidh Tracker | Official Documentation</span>'
    + '<span>' + escapeHtml(toDate || '') + ' &bull; ' + escapeHtml(pageCountTxt) + '</span>'
    + '</div>'
    + '</div>'
    + (format === 'pdf' ? '<script src="' + (fontOrigin ? fontOrigin + '/' : '') + 'js/vendor/offline-pdf.js"><\/script>' : '')
    + '<script>'
    + 'function _showReportErr(m){var b=document.getElementById("reportErrBanner");if(b){b.textContent=m;b.style.display="block";}}'
    + 'async function _shareOrDownloadReport(blob,filename){if(!blob||!blob.size)throw new Error("Empty file");if(typeof File==="function"&&navigator.share&&navigator.canShare){try{var f=new File([blob],filename,{type:blob.type||"application/octet-stream"});if(navigator.canShare({files:[f]})){await navigator.share({files:[f],title:document.title});return "shared";}}catch(e){if(e&&e.name==="AbortError")return "cancelled";}}var u=URL.createObjectURL(blob);var a=document.createElement("a");a.href=u;a.download=filename;document.body.appendChild(a);a.click();setTimeout(function(){try{if(a.parentNode)a.parentNode.removeChild(a);}catch(_){}try{URL.revokeObjectURL(u);}catch(_){}},5000);return "downloaded";}'
    + 'function _hasOfflinePdf(){return Boolean(window.OfflinePdfWriter&&typeof window.OfflinePdfWriter.createA4PdfBlobFromCanvases==="function");}'
    + '<\/script>'
    + '</body></html>';
}

if (typeof window !== 'undefined') {
  window.TahfidhReports = {
    buildWeeklyReportText,
    buildReportHTML,
    calculateReportPagePlan,
    renderWeeklyMonthlyCanvases,
    exportWeeklyMonthlyReport
  };
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    buildWeeklyReportText,
    buildReportHTML,
    calculateReportPagePlan,
    renderWeeklyMonthlyCanvases,
    exportWeeklyMonthlyReport
  };
}