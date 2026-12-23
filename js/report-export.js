// js/report-export.js — 3-Scope x 3-Format Offline Report Exporter
// Scopes: (1) Exam Record Only, (2) Custom Time / Month, (3) Full Record
// Formats: (1) Message (WhatsApp/Clipboard), (2) Picture (High-Res PNG Canvas), (3) Offline A4 PDF
(function initReportExporter(globalScope) {
  function fmtDateShort(ymd, isAr) {
    if (!ymd) return '';
    try {
      return new Date(ymd + 'T00:00:00').toLocaleDateString(isAr ? 'ar-SA' : 'en-US', {
        year: 'numeric', month: 'short', day: 'numeric', calendar: 'gregory'
      });
    } catch (_) {
      return ymd;
    }
  }

  function fmtHijriSafe(ymd, isAr) {
    if (typeof formatHijriDate === 'function') {
      return formatHijriDate(ymd || localDateStr(), { lang: isAr ? 'ar' : 'en' });
    }
    return '';
  }

  function buildReportData(studentId, classId, scopeOpts) {
    const opts = scopeOpts || {};
    const scope = opts.scope || 'full'; // 'exams' | 'custom' | 'full'
    const fromDate = scope === 'custom' ? (opts.fromDate || '') : '';
    const toDate   = scope === 'custom' ? (opts.toDate   || '') : '';

    const data = dbLoad();
    const student = data.students.find(s => s.id === studentId) || null;
    if (!student) return null;
    const halaqah = data.halaqah.find(h => h.id === (classId || student.classId)) || null;

    let exams = (typeof getStudentExams === 'function' ? getStudentExams(studentId, fromDate, toDate) : []);
    if (opts.examId) {
      exams = exams.filter(e => e && String(e.id) === String(opts.examId));
    }
    const lessons = (typeof getStudentLessons === 'function' ? getStudentLessons(studentId, fromDate, toDate) : []);

    const records = scope === 'exams'
      ? []
      : data.records
          .filter(r => {
            if (r.studentId !== studentId) return false;
            if (fromDate && r.date < fromDate) return false;
            if (toDate && r.date > toDate) return false;
            return true;
          })
          .sort((a, b) => b.date.localeCompare(a.date));

    const attSummary = typeof computeAttendanceSummary === 'function'
      ? computeAttendanceSummary(records)
      : {
          heldSessions: records.filter(r => r.attendance !== 'teacher_absent' && r.status !== 'teacher_absent').length,
          presentCount: records.filter(r => !r.attendance || r.attendance === 'present').length,
          absentCount:  records.filter(r => r.attendance === 'absent').length,
          lateCount:    records.filter(r => r.attendance === 'late').length,
          excusedCount: records.filter(r => r.attendance === 'excused').length,
          teacherAbsentCount: records.filter(r => r.attendance === 'teacher_absent' || r.status === 'teacher_absent').length,
          attendanceRate: 0
        };

    const taDatesSet = new Set(
      records
        .filter(r => r.attendance === 'teacher_absent' || r.status === 'teacher_absent')
        .map(r => r.date)
    );
    if (halaqah && typeof getTeacherAbsencesInPeriod === 'function' && scope !== 'exams') {
      const startBound = fromDate || (records.length ? records[records.length - 1].date : '');
      const endBound   = toDate   || (records.length ? records[0].date : '');
      if (startBound && endBound) {
        getTeacherAbsencesInPeriod(halaqah, startBound, endBound).forEach(n => taDatesSet.add(n.date));
      }
    }
    const teacherAbsenceDates = Array.from(taDatesSet).sort();

    const avgExamPct = exams.length
      ? Math.round((exams.reduce((sum, e) => sum + (Number(e.percentage) || 0), 0) / exams.length) * 10) / 10
      : null;

    return {
      scope: scope,
      fromDate: fromDate,
      toDate: toDate,
      student: student,
      halaqah: halaqah,
      exams: exams,
      lessons: scope === 'exams' ? [] : lessons,
      records: records,
      teacherAbsenceDates: teacherAbsenceDates,
      stats: {
        totalRecords: attSummary.heldSessions,
        heldSessions: attSummary.heldSessions,
        presentCount: attSummary.presentCount,
        absentCount: attSummary.absentCount,
        lateCount: attSummary.lateCount,
        excusedCount: attSummary.excusedCount,
        teacherAbsentCount: attSummary.teacherAbsentCount,
        attendanceRate: attSummary.attendanceRate,
        totalExams: exams.length,
        avgExamPct: avgExamPct
      }
    };
  }

  function getScopeTitle(report, isAr) {
    if (report.scope === 'exams') {
      return isAr ? 'سجل الاختبارات' : 'Exam Record';
    }
    if (report.scope === 'custom') {
      const f = report.fromDate ? fmtDateShort(report.fromDate, isAr) : '—';
      const tStr = report.toDate ? fmtDateShort(report.toDate, isAr) : '—';
      return isAr ? ('سجل الفترة: ' + f + ' – ' + tStr) : ('Period Record: ' + f + ' – ' + tStr);
    }
    return isAr ? 'السجل الشامل للطالب' : 'Full Student Record';
  }

  function getExamScopeText(examObj, isAr, fallbackExams, studentObj, classObj) {
    if (!examObj) return '—';
    let target = examObj;
    if ((!target.juzList || !target.juzList.length) && target._examId && Array.isArray(fallbackExams)) {
      const matched = fallbackExams.find(x => x.id === target._examId);
      if (matched) target = matched;
    }
    const order = typeof getEffectiveJuzOrder === 'function' ? getEffectiveJuzOrder(studentObj, classObj) : 'standard';
    if (globalScope.TahfidhExam && typeof globalScope.TahfidhExam.getExamDisplayScope === 'function') {
      return globalScope.TahfidhExam.getExamDisplayScope(target, isAr, order);
    }
    return target.scopeLabel || '—';
  }

  function formatReportMessage(report, isAr) {
    if (!report) return '';
    const title = getScopeTitle(report, isAr);
    const lines = [];
    lines.push('📖 ' + (isAr ? 'متتبع التحفيظ — ' : 'Tahfidh Tracker — ') + title);
    lines.push('━━━━━━━━━━━━━━━━━━');
    lines.push((isAr ? '👤 الطالب: ' : '👤 Student: ') + report.student.name);
    if (report.halaqah && report.halaqah.name) {
      lines.push((isAr ? '🏫 الحلقة: ' : '🏫 Class: ') + report.halaqah.name + (report.halaqah.teacher ? ' — ' + report.halaqah.teacher : ''));
    }
    const todayHijri = fmtHijriSafe(localDateStr(), isAr);
    if (todayHijri) {
      lines.push((isAr ? '🌙 التاريخ الهجري: ' : '🌙 Hijri Date: ') + todayHijri);
    }
    lines.push('');

    // Exams section
    if (report.exams.length) {
      lines.push(isAr ? '🏆 سجل الاختبارات:' : '🏆 Exam Record:');
      report.exams.forEach(ex => {
        const gTxt = isAr ? (ex.gradeAr || '') : (ex.gradeEn || '');
        const isTopic = ex.examMode === 'topic' || ex.scopeMode === 'topic' || ex.mode === 'topic';
        const breakdown = isTopic
          ? (isAr ? 'اختبار موضوعي' : 'Topic Exam')
          : (ex.mode === 'manual'
              ? (isAr ? 'تقييم مباشر' : 'Manual')
              : (isAr
                  ? ('حفظ ' + ex.hifdhScore + '/70 · تجويد ' + ex.tajweedScore + '/20 · طلاقة ' + ex.fluencyScore + '/10')
                  : ('Hifdh ' + ex.hifdhScore + '/70 · Tajweed ' + ex.tajweedScore + '/20 · Fluency ' + ex.fluencyScore + '/10')));
        lines.push('• [' + fmtDateShort(ex.date, isAr) + '] ' + getExamScopeText(ex, isAr, null, report.student, report.halaqah) + ' — ' + ex.percentage + '% (' + gTxt + ')');
        lines.push('  ' + breakdown);
        if (ex.note || ex.notes) lines.push('  📝 ' + (ex.note || ex.notes));
      });
      if (report.stats.avgExamPct != null) {
        lines.push((isAr ? '📊 متوسط الاختبارات: ' : '📊 Exam Average: ') + report.stats.avgExamPct + '%');
      }
      lines.push('');
    } else if (report.scope === 'exams') {
      lines.push(isAr ? 'لا توجد اختبارات مسجلة بعد.' : 'No exams recorded yet.');
      lines.push('');
    }

    // Attendance & Daily Sessions (for custom & full scopes)
    if (report.scope !== 'exams') {
      lines.push(
        (isAr ? '📅 الحضور: ' : '📅 Attendance: ') +
        (isAr
          ? ('حاضر ' + report.stats.presentCount + ' | متأخر ' + report.stats.lateCount + ' | غائب ' + report.stats.absentCount + ' | معذور ' + report.stats.excusedCount)
          : ('Present ' + report.stats.presentCount + ' | Late ' + report.stats.lateCount + ' | Absent ' + report.stats.absentCount + ' | Excused ' + report.stats.excusedCount))
      );
      lines.push('');

      const recentRecs = report.records.slice(0, 30);
      if (recentRecs.length) {
        lines.push(isAr ? '📘 السجلات اليومية:' : '📘 Daily Records:');
        recentRecs.forEach(r => {
          const d = fmtDateShort(r.date, isAr);
          if (r.attendance === 'teacher_absent' || r.status === 'teacher_absent') {
            lines.push('• [' + d + '] ' + (isAr ? 'اعتذار المعلم (معذور)' : 'Teacher Absence (Excused)'));
            return;
          }
          if (r.attendance === 'absent') {
            lines.push('• [' + d + '] ' + (isAr ? 'غائب' : 'Absent'));
            return;
          }
          if (r.attendance === 'excused') {
            lines.push('• [' + d + '] ' + (isAr ? 'معذور' : 'Excused'));
            return;
          }
          if (r.sessionType === 'exam' && r.examSummary) {
            const gTxt = isAr ? (r.examSummary.gradeAr || '') : (r.examSummary.gradeEn || '');
            const exDisp = getExamScopeText(Object.assign({ _examId: r.examId }, r.examSummary), isAr, report.exams, report.student, report.halaqah);
            lines.push('• [' + d + '] 🏆 ' + exDisp + ' — ' + r.examSummary.percentage + '% (' + gTxt + ')');
            return;
          }
          if ((r.sessionType === 'dars' || r.sessionType === 'lecture') && (r.lecture || r.dars)) {
            const lec = r.lecture || r.dars;
            lines.push('• [' + d + '] 📖 ' + (isAr ? 'درس: ' : 'Lecture: ') + (lec.topic || '—') + (lec.note ? ' — ' + lec.note : ''));
            return;
          }
          const parts = [];
          if (r.tahfidh && r.tahfidhEnabled !== false && !r.noHifdh && r.tahfidh.surahFrom) {
            parts.push((isAr ? 'حفظ: ' : 'Hifdh: ') + r.tahfidh.surahFrom + (r.tahfidh.ayahFrom ? ' (' + r.tahfidh.ayahFrom + '–' + (r.tahfidh.ayahTo || '') + ')' : '') + (r.tahfidh.score != null ? ' [' + r.tahfidh.score + '/100]' : ''));
          }
          if (r.murajaah && r.murajaahEnabled !== false && r.murajaah.surahFrom) {
            parts.push((isAr ? 'مراجعة: ' : 'Murajaa: ') + r.murajaah.surahFrom + ' → ' + (r.murajaah.surahTo || r.murajaah.surahFrom) + (r.murajaah.score != null ? ' [' + r.murajaah.score + '/100]' : ''));
          }
          if (r.tilawah && r.tilawah.surahFrom) {
            parts.push((isAr ? 'تلاوة: ' : 'Tilawah: ') + r.tilawah.surahFrom + ' → ' + (r.tilawah.surahTo || r.tilawah.surahFrom) + (r.tilawah.score != null ? ' [' + r.tilawah.score + '/100]' : ''));
          }
          if (r.talqin && (r.talqin.startedFrom || r.talqin.endedAt)) {
            parts.push((isAr ? 'تلقين: ' : 'Talqin: ') + (r.talqin.startedFrom || '') + ' → ' + (r.talqin.endedAt || ''));
          }
          if (r.qaida && (r.qaida.bookName || r.qaida.fromPage)) {
            parts.push((isAr ? 'القاعدة: ' : 'Qaida: ') + (r.qaida.bookName || '') + ' (' + (r.qaida.fromPage || '') + '–' + (r.qaida.toPage || '') + ')');
          }
          lines.push('• [' + d + '] ' + (parts.length ? parts.join(' | ') : (isAr ? 'حاضر' : 'Present')));
          const noteParts = [
            r.teacherComments,
            r.tahfidh && r.tahfidh.notes,
            r.murajaah && r.murajaah.notes,
            r.tilawah && r.tilawah.notes
          ].map(n => String(n || '').trim()).filter(Boolean).filter((v, i, arr) => arr.indexOf(v) === i);
          if (noteParts.length) lines.push('  📝 ' + noteParts.join(' · '));
        });
        lines.push('');
      }
      if (Array.isArray(report.teacherAbsenceDates) && report.teacherAbsenceDates.length) {
        report.teacherAbsenceDates.forEach(d => {
          const noteLine = (globalScope.TahfidhTeacherAbsence && typeof globalScope.TahfidhTeacherAbsence.formatWeeklyAbsenceNote === 'function')
            ? globalScope.TahfidhTeacherAbsence.formatWeeklyAbsenceNote(d, isAr)
            : (isAr
                ? ('إشعار اعتذار المعلم — ' + fmtDateShort(d, true) + ': لم تُعقد الحلقة، ويُعدّ الطلاب معذورين دون احتساب غياب.')
                : ("Teacher's Absence Notice — " + fmtDateShort(d, false) + ': Session not held. Students are excused and not marked absent.'));
          lines.push(noteLine);
        });
        const legendLine = (globalScope.TahfidhTeacherAbsence && typeof globalScope.TahfidhTeacherAbsence.getWeeklyAbsenceLegend === 'function')
          ? globalScope.TahfidhTeacherAbsence.getWeeklyAbsenceLegend(isAr)
          : (isAr ? 'ع.م = إشعار اعتذار المعلم (معذور)' : "T.A. = Teacher's Absence Notice (Excused)");
        lines.push(legendLine);
        lines.push('');
      }
    }

    lines.push('— Tahfidh Tracker | برنامج الهدى');
    return lines.join('\n');
  }

  // ── High-DPI Canvas Renderer (powers both PNG Picture & Offline Multi-Page A4 PDF) ──
  function wrapCanvasText(ctx, text, maxWidth) {
    const words = String(text || '').split(/\s+/);
    const lines = [];
    let cur = '';
    for (let i = 0; i < words.length; i++) {
      const test = cur ? (cur + ' ' + words[i]) : words[i];
      if (ctx.measureText(test).width > maxWidth && cur) {
        lines.push(cur);
        cur = words[i];
      } else {
        cur = test;
      }
    }
    if (cur) lines.push(cur);
    return lines.length ? lines : [''];
  }

  async function ensureReportFontsLoaded() {
    if (typeof document === 'undefined' || !document.fonts) return;
    try {
      const sample = 'متتبع التحفيظ سجل الاختبارات 0123456789';
      await Promise.allSettled([
        document.fonts.load('400 16px Amiri', sample),
        document.fonts.load('700 16px Amiri', sample),
        document.fonts.load('400 24px Amiri', sample),
        document.fonts.load('700 40px Amiri', sample)
      ]);
      if (document.fonts.ready) {
        await document.fonts.ready;
      }
    } catch (_) {
      // Proceed gracefully with fallback serif if Font Loading API is unavailable
    }
  }

  function renderReportToCanvases(report, isAr, singleTallCanvas) {
    const W = 1240;
    const PAGE_H = 1754; // A4 @ 150 DPI
    const PAD = 64;
    const CONTENT_W = W - PAD * 2;
    const dir = isAr ? 'rtl' : 'ltr';
    const alignStart = isAr ? 'right' : 'left';
    const alignEnd   = isAr ? 'left'  : 'right';
    const xStart = isAr ? (W - PAD) : PAD;
    const xEnd   = isAr ? PAD : (W - PAD);
    const fontFamily = isAr ? '"Amiri", serif' : '"Segoe UI", Tahoma, Arial, "Amiri", sans-serif';

    // Build flat render rows first so we can paginate cleanly for PDF or size tightly for PNG
    const blocks = [];
    const title = getScopeTitle(report, isAr);

    if (report.exams.length) {
      blocks.push({ kind: 'section', text: isAr ? '🏆 سجل الاختبارات' : '🏆 Exam Record' });
      report.exams.forEach(ex => {
        const g = window.TahfidhExam ? window.TahfidhExam.getExamGrade(ex.percentage) : { bg: '#D1FAE5', color: '#047857', ar: ex.gradeAr || '', en: ex.gradeEn || '' };
        const gTxt = window.TahfidhExam ? window.TahfidhExam.formatGradeBadgeText(g, isAr) : (isAr ? ex.gradeAr : ex.gradeEn);
        const isTopic = ex.examMode === 'topic' || ex.scopeMode === 'topic' || ex.mode === 'topic';
        const sub = isTopic
          ? (isAr ? 'اختبار موضوعي' : 'Topic Exam')
          : (ex.mode === 'manual'
              ? (isAr ? 'تقييم مباشر' : 'Manual Score')
              : (isAr
                  ? ('الحفظ ' + ex.hifdhScore + '/70  •  التجويد ' + ex.tajweedScore + '/20  •  الطلاقة ' + ex.fluencyScore + '/10')
                  : ('Hifdh ' + ex.hifdhScore + '/70  •  Tajweed ' + ex.tajweedScore + '/20  •  Fluency ' + ex.fluencyScore + '/10')));
        blocks.push({
          kind: 'exam',
          date: fmtDateShort(ex.date, isAr),
          scope: getExamScopeText(ex, isAr, null, report.student, report.halaqah),
          pct: ex.percentage + '%',
          grade: gTxt,
          gradeBg: g.bg,
          gradeColor: g.color,
          sub: sub,
          note: ex.note || ''
        });
      });
    } else if (report.scope === 'exams') {
      blocks.push({ kind: 'empty', text: isAr ? 'لا توجد اختبارات مسجلة بعد' : 'No exams recorded yet' });
    }

    if (report.scope !== 'exams') {
      blocks.push({ kind: 'section', text: isAr ? '📘 السجلات اليومية والدروس' : '📘 Daily Records & Lessons' });
      if (!report.records.length) {
        blocks.push({ kind: 'empty', text: isAr ? 'لا توجد سجلات في هذه الفترة' : 'No records in this period' });
      } else {
        report.records.slice(0, 60).forEach(r => {
          let summary = '';
          let tag = '';
          let isTaRow = false;
          if (r.attendance === 'teacher_absent' || r.status === 'teacher_absent') {
            isTaRow = true;
            tag = isAr ? 'اعتذار المعلم' : 'Teacher Absence';
            summary = (globalScope.TahfidhTeacherAbsence && typeof globalScope.TahfidhTeacherAbsence.formatWeeklyAbsenceNote === 'function')
              ? globalScope.TahfidhTeacherAbsence.formatWeeklyAbsenceNote(r.date, isAr)
              : (isAr ? 'لم تُعقد الحلقة — الطلاب معذورون دون احتساب غياب.' : 'Session not held — students are excused and not marked absent.');
          } else if (r.attendance === 'absent') {
            tag = isAr ? 'غائب' : 'Absent';
            summary = r.teacherComments || (isAr ? 'غياب' : 'Absent');
          } else if (r.attendance === 'excused') {
            tag = isAr ? 'معذور' : 'Excused';
            summary = r.teacherComments || (isAr ? 'غياب بعذر' : 'Excused');
          } else if (r.sessionType === 'exam' && r.examSummary) {
            tag = isAr ? 'اختبار' : 'Exam';
            const gTxt = isAr ? (r.examSummary.gradeAr || '') : (r.examSummary.gradeEn || '');
            const exDisp = getExamScopeText(Object.assign({ _examId: r.examId }, r.examSummary), isAr, report.exams, report.student, report.halaqah);
            summary = exDisp + ' — ' + r.examSummary.percentage + '% (' + gTxt + ')';
          } else if ((r.sessionType === 'dars' || r.sessionType === 'lecture') && (r.lecture || r.dars)) {
            const lec = r.lecture || r.dars;
            tag = isAr ? 'درس' : 'Lecture';
            summary = (lec.topic || '') + (lec.note ? ' — ' + lec.note : '');
          } else {
            tag = r.attendance === 'late' ? (isAr ? 'متأخر' : 'Late') : (isAr ? 'تحفيظ' : 'Tahfidh');
            const parts = [];
            if (r.tahfidh && r.tahfidhEnabled !== false && !r.noHifdh && r.tahfidh.surahFrom) {
              parts.push((isAr ? 'حفظ: ' : 'Hifdh: ') + r.tahfidh.surahFrom + (r.tahfidh.ayahFrom ? ' (' + r.tahfidh.ayahFrom + '–' + (r.tahfidh.ayahTo || '') + ')' : '') + (r.tahfidh.score != null ? ' ' + r.tahfidh.score + '/100' : ''));
            }
            if (r.murajaah && r.murajaahEnabled !== false && r.murajaah.surahFrom) {
              parts.push((isAr ? 'مراجعة: ' : 'Murajaa: ') + r.murajaah.surahFrom + ' → ' + (r.murajaah.surahTo || r.murajaah.surahFrom) + (r.murajaah.score != null ? ' ' + r.murajaah.score + '/100' : ''));
            }
            if (r.tilawah && r.tilawah.surahFrom) {
              parts.push((isAr ? 'تلاوة: ' : 'Tilawah: ') + r.tilawah.surahFrom + ' → ' + (r.tilawah.surahTo || r.tilawah.surahFrom) + (r.tilawah.score != null ? ' ' + r.tilawah.score + '/100' : ''));
            }
            if (r.talqin && (r.talqin.startedFrom || r.talqin.endedAt)) {
              parts.push((r.talqin.startedFrom || '') + ' → ' + (r.talqin.endedAt || ''));
            }
            if (r.qaida && (r.qaida.bookName || r.qaida.fromPage)) {
              parts.push((r.qaida.bookName || '') + ' (' + (r.qaida.fromPage || '') + '–' + (r.qaida.toPage || '') + ')');
            }
            summary = parts.join('  |  ') || (isAr ? 'حاضر' : 'Present');
            const noteParts = [
              r.teacherComments,
              r.tahfidh && r.tahfidh.notes,
              r.murajaah && r.murajaah.notes,
              r.tilawah && r.tilawah.notes
            ].map(n => String(n || '').trim()).filter(Boolean).filter((v, i, arr) => arr.indexOf(v) === i);
            if (noteParts.length) summary += ' — ' + noteParts.join(' · ');
          }
          blocks.push({
            kind: 'record',
            isTaRow: isTaRow,
            date: fmtDateShort(r.date, isAr),
            tag: tag,
            summary: summary
          });
        });
      }
      if (Array.isArray(report.teacherAbsenceDates) && report.teacherAbsenceDates.length) {
        report.teacherAbsenceDates.forEach(d => {
          const noteLine = (globalScope.TahfidhTeacherAbsence && typeof globalScope.TahfidhTeacherAbsence.formatWeeklyAbsenceNote === 'function')
            ? globalScope.TahfidhTeacherAbsence.formatWeeklyAbsenceNote(d, isAr)
            : (isAr
                ? ('إشعار اعتذار المعلم — ' + fmtDateShort(d, true) + ': لم تُعقد الحلقة، ويُعدّ الطلاب معذورين دون احتساب غياب.')
                : ("Teacher's Absence Notice — " + fmtDateShort(d, false) + ': Session not held. Students are excused and not marked absent.'));
          blocks.push({
            kind: 'ta_footer',
            text: noteLine
          });
        });
        blocks.push({
          kind: 'ta_legend',
          text: (globalScope.TahfidhTeacherAbsence && typeof globalScope.TahfidhTeacherAbsence.getWeeklyAbsenceLegend === 'function')
            ? globalScope.TahfidhTeacherAbsence.getWeeklyAbsenceLegend(isAr)
            : (isAr ? 'ع.م = إشعار اعتذار المعلم (معذور)' : "T.A. = Teacher's Absence Notice (Excused)")
        });
      }
    }

    function blockHeight(b) {
      if (b.kind === 'section') return 58;
      if (b.kind === 'empty') return 64;
      if (b.kind === 'exam') return b.note ? 136 : 104;
      if (b.kind === 'ta_footer') return 68;
      if (b.kind === 'ta_legend') return 42;
      return 74;
    }

    const headerH = 290;
    const footerH = 70;

    function newPageCanvas(h) {
      const c = document.createElement('canvas');
      c.width = W;
      c.height = h;
      const ctx = c.getContext('2d');
      ctx.direction = dir;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, W, h);
      return { canvas: c, ctx: ctx };
    }

    function drawHeader(ctx, pageNum) {
      // Deep Navy Banner
      const grad = ctx.createLinearGradient(0, 0, W, 220);
      grad.addColorStop(0, '#0C2D54');
      grad.addColorStop(0.5, '#164875');
      grad.addColorStop(1, '#0C2D54');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, 210);

      // Antique Gold accent line
      ctx.fillStyle = '#B7902E';
      ctx.fillRect(0, 210, W, 8);

      ctx.fillStyle = '#F3D98B';
      ctx.font = 'bold 24px ' + fontFamily;
      ctx.textAlign = alignStart;
      ctx.fillText(isAr ? 'متتبع التحفيظ — برنامج الهدى' : 'Tahfidh Tracker — Al Hudaa Program', xStart, 56);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 40px ' + fontFamily;
      ctx.fillText(report.student.name, xStart, 118);

      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.font = 'bold 24px ' + fontFamily;
      const subLine = [
        report.halaqah && report.halaqah.name ? report.halaqah.name : '',
        title
      ].filter(Boolean).join('  •  ');
      ctx.fillText(subLine, xStart, 166);

      if (pageNum > 1) {
        ctx.textAlign = alignEnd;
        ctx.font = 'bold 20px ' + fontFamily;
        ctx.fillText((isAr ? 'صفحة ' : 'Page ') + pageNum, xEnd, 56);
      }

      // Stats strip
      const statsY = 236;
      const pills = report.scope === 'exams'
        ? [
            (isAr ? 'الاختبارات: ' : 'Exams: ') + report.stats.totalExams,
            (isAr ? 'المتوسط: ' : 'Average: ') + (report.stats.avgExamPct != null ? report.stats.avgExamPct + '%' : '—')
          ]
        : [
            (isAr ? 'حاضر: ' : 'Present: ') + report.stats.presentCount,
            (isAr ? 'متأخر: ' : 'Late: ') + report.stats.lateCount,
            (isAr ? 'غائب: ' : 'Absent: ') + report.stats.absentCount,
            (isAr ? 'اختبارات: ' : 'Exams: ') + report.stats.totalExams
          ];

      const pillW = (CONTENT_W - (pills.length - 1) * 14) / pills.length;
      pills.forEach((txt, idx) => {
        const px = PAD + idx * (pillW + 14);
        ctx.fillStyle = '#F8FAFC';
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 2;
        ctx.fillRect(px, statsY, pillW, 44);
        ctx.strokeRect(px, statsY, pillW, 44);
        ctx.fillStyle = '#0C2D54';
        ctx.font = 'bold 21px ' + fontFamily;
        ctx.textAlign = 'center';
        ctx.fillText(txt, px + pillW / 2, statsY + 30);
      });
    }

    function drawFooter(ctx, h) {
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(PAD, h - 54);
      ctx.lineTo(W - PAD, h - 54);
      ctx.stroke();

      ctx.fillStyle = '#5A6B7F';
      ctx.font = '400 18px ' + fontFamily;
      ctx.textAlign = 'center';
      const footerHijri = fmtHijriSafe(localDateStr(), isAr);
      ctx.fillText('Tahfidh Tracker • Al Hudaa Program | ' + localDateStr() + (footerHijri ? ' • ' + footerHijri : ''), W / 2, h - 22);
    }

    function drawBlock(ctx, b, y) {
      if (b.kind === 'section') {
        ctx.fillStyle = '#0C2D54';
        ctx.font = 'bold 26px ' + fontFamily;
        ctx.textAlign = alignStart;
        ctx.fillText(b.text, xStart, y + 34);
        ctx.fillStyle = '#B7902E';
        ctx.fillRect(PAD, y + 46, CONTENT_W, 3);
        return 58;
      }

      if (b.kind === 'empty') {
        ctx.fillStyle = '#64748B';
        ctx.font = '400 22px ' + fontFamily;
        ctx.textAlign = 'center';
        ctx.fillText(b.text, W / 2, y + 38);
        return 64;
      }

      if (b.kind === 'exam') {
        const h = b.note ? 124 : 92;
        ctx.fillStyle = '#F8FAFC';
        ctx.strokeStyle = 'rgba(183, 144, 46, 0.55)';
        ctx.lineWidth = 2;
        ctx.fillRect(PAD, y + 6, CONTENT_W, h);
        ctx.strokeRect(PAD, y + 6, CONTENT_W, h);

        ctx.fillStyle = '#0C2D54';
        ctx.font = 'bold 24px ' + fontFamily;
        ctx.textAlign = alignStart;
        ctx.fillText(b.scope + '  (' + b.date + ')', isAr ? (W - PAD - 18) : (PAD + 18), y + 40);

        ctx.fillStyle = b.gradeColor || '#047857';
        ctx.font = 'bold 24px ' + fontFamily;
        ctx.textAlign = alignEnd;
        ctx.fillText(b.pct + ' · ' + b.grade, isAr ? (PAD + 18) : (W - PAD - 18), y + 40);

        ctx.fillStyle = '#475569';
        ctx.font = '400 19px ' + fontFamily;
        ctx.textAlign = alignStart;
        ctx.fillText(b.sub, isAr ? (W - PAD - 18) : (PAD + 18), y + 76);

        if (b.note) {
          ctx.fillStyle = '#64748B';
          ctx.font = '400 18px ' + fontFamily;
          const noteLine = wrapCanvasText(ctx, '📝 ' + b.note, CONTENT_W - 36)[0];
          ctx.fillText(noteLine, isAr ? (W - PAD - 18) : (PAD + 18), y + 110);
        }
        return h + 12;
      }

      if (b.kind === 'ta_footer') {
        ctx.fillStyle = '#FAF8F3';
        ctx.strokeStyle = '#D4AF4A';
        ctx.lineWidth = 1.8;
        ctx.fillRect(PAD, y + 6, CONTENT_W, 56);
        ctx.strokeRect(PAD, y + 6, CONTENT_W, 56);
        ctx.fillStyle = '#132B47';
        ctx.font = 'bold 18px ' + fontFamily;
        ctx.textAlign = alignStart;
        const ln = wrapCanvasText(ctx, b.text, CONTENT_W - 36)[0];
        ctx.fillText(ln, isAr ? (W - PAD - 18) : (PAD + 18), y + 40);
        return 68;
      }

      if (b.kind === 'ta_legend') {
        ctx.fillStyle = '#5A6B7F';
        ctx.font = 'bold 17px ' + fontFamily;
        ctx.textAlign = alignStart;
        ctx.fillText(b.text, isAr ? (W - PAD - 8) : (PAD + 8), y + 26);
        return 42;
      }

      // Daily record row (calm ivory/gold for Teacher's Absence, never red)
      ctx.fillStyle = b.isTaRow ? '#F8F5EC' : '#FFFFFF';
      ctx.strokeStyle = b.isTaRow ? '#D4AF4A' : '#E2E8F0';
      ctx.lineWidth = 1.5;
      ctx.fillRect(PAD, y + 4, CONTENT_W, 64);
      ctx.strokeRect(PAD, y + 4, CONTENT_W, 64);

      ctx.fillStyle = '#132B47';
      ctx.font = 'bold 19px ' + fontFamily;
      ctx.textAlign = alignStart;
      ctx.fillText(b.date + '  [' + b.tag + ']', isAr ? (W - PAD - 16) : (PAD + 16), y + 30);

      ctx.fillStyle = '#334155';
      ctx.font = '400 18px ' + fontFamily;
      const line = wrapCanvasText(ctx, b.summary, CONTENT_W - 36)[0];
      ctx.fillText(line, isAr ? (W - PAD - 16) : (PAD + 16), y + 56);
      return 74;
    }

    if (singleTallCanvas) {
      const totalBodyH = blocks.reduce((acc, b) => acc + blockHeight(b), 0);
      const finalH = Math.max(900, headerH + 24 + totalBodyH + footerH + 20);
      const page = newPageCanvas(finalH);
      drawHeader(page.ctx, 1);
      let y = headerH + 16;
      blocks.forEach(b => { y += drawBlock(page.ctx, b, y); });
      drawFooter(page.ctx, finalH);
      return [page.canvas];
    }

    // Multi-page A4 layout for Offline PDF
    const canvases = [];
    let pageNum = 1;
    let cur = newPageCanvas(PAGE_H);
    drawHeader(cur.ctx, pageNum);
    let y = headerH + 16;
    const maxY = PAGE_H - footerH - 16;

    blocks.forEach(b => {
      const h = blockHeight(b);
      if (y + h > maxY && y > headerH + 24) {
        drawFooter(cur.ctx, PAGE_H);
        canvases.push(cur.canvas);
        pageNum++;
        cur = newPageCanvas(PAGE_H);
        drawHeader(cur.ctx, pageNum);
        y = headerH + 16;
      }
      y += drawBlock(cur.ctx, b, y);
    });

    drawFooter(cur.ctx, PAGE_H);
    canvases.push(cur.canvas);
    return canvases;
  }

  async function shareOrDownloadBlob(blob, filename, title) {
    try {
      if (typeof File !== 'undefined' && navigator.canShare) {
        const file = new File([blob], filename, { type: blob.type });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file], title: title });
          return 'shared';
        }
      }
    } catch (err) {
      if (err && err.name === 'AbortError') return 'cancelled';
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    return 'downloaded';
  }

  // ── 3-Scope x 3-Format Export Modal ───────────────────────────────────────
  function openExportModal(studentId, classId, defaultScope) {
    if (typeof document === 'undefined' || !document.body) return;
    const isAr = typeof getLang === 'function' ? getLang() !== 'en' : true;
    const today = localDateStr();
    const curMonth = today.slice(0, 7);
    const monthStart = curMonth + '-01';

    const existing = document.getElementById('recordExportModal');
    if (existing) existing.remove();

    const state = {
      scope:  (defaultScope === 'exams' || defaultScope === 'custom' || defaultScope === 'full') ? defaultScope : 'full',
      format: 'message', // 'message' | 'picture' | 'pdf'
      month:  curMonth,
      fromDate: monthStart,
      toDate:   today
    };

    const modal = document.createElement('div');
    modal.id = 'recordExportModal';
    modal.className = 'tt-modal show';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'exportModalTitle');

    const ic = function (name, size) { return typeof ttIcon === 'function' ? ttIcon(name, { size: size || 16 }) : ''; };
    modal.innerHTML =
      '<div class="tt-modal-box" style="max-width:440px; max-height:90vh; overflow-y:auto;">' +
        '<div class="tt-modal-header">' +
          '<div class="tt-modal-title tt-icon-inline" id="exportModalTitle">' + ic('share', 18) + '<span>' + escapeHtml(isAr ? 'مشاركة / تصدير السجل' : 'Share / Export Record') + '</span></div>' +
          '<button type="button" class="tt-icon-btn" id="exportCloseBtn" aria-label="' + (isAr ? 'إغلاق' : 'Close') + '">' + (ic('x', 16) || '&times;') + '</button>' +
        '</div>' +

        '<div class="form-group">' +
          '<label class="form-label">' + escapeHtml(isAr ? '1. اختر نطاق التقرير' : '1. Choose Scope') + '</label>' +
          '<div class="export-option-grid">' +
            '<button type="button" class="export-opt-btn" data-exp-scope="exams"><span>' + ic('trophy', 20) + '</span><span>' + escapeHtml(isAr ? 'الاختبارات فقط' : 'Exams Only') + '</span></button>' +
            '<button type="button" class="export-opt-btn" data-exp-scope="custom"><span>' + ic('calendar', 20) + '</span><span>' + escapeHtml(isAr ? 'شهر / فترة' : 'Custom / Month') + '</span></button>' +
            '<button type="button" class="export-opt-btn" data-exp-scope="full"><span>' + ic('layers', 20) + '</span><span>' + escapeHtml(isAr ? 'السجل الكامل' : 'Full Record') + '</span></button>' +
          '</div>' +
        '</div>' +

        '<div id="exportCustomRangeWrap" style="display:none; padding:10px; border-radius:12px; background:var(--surface-subtle); border:1px solid var(--color-border-subtle); margin-bottom:12px;">' +
          '<div class="form-group" style="margin-bottom:8px;">' +
            '<label class="form-label" for="expMonthInput">' + escapeHtml(isAr ? 'اختر شهراً' : 'Quick Month Picker') + '</label>' +
            '<input id="expMonthInput" type="month" class="form-input" value="' + escapeHtml(state.month) + '" />' +
          '</div>' +
          '<div class="grid-2">' +
            '<div class="form-group" style="margin-bottom:0;">' +
              '<label class="form-label" for="expFromInput">' + escapeHtml(isAr ? 'من تاريخ' : 'From') + '</label>' +
              '<input id="expFromInput" type="date" class="form-input" value="' + escapeHtml(state.fromDate) + '" />' +
            '</div>' +
            '<div class="form-group" style="margin-bottom:0;">' +
              '<label class="form-label" for="expToInput">' + escapeHtml(isAr ? 'إلى تاريخ' : 'To') + '</label>' +
              '<input id="expToInput" type="date" class="form-input" value="' + escapeHtml(state.toDate) + '" />' +
            '</div>' +
          '</div>' +
        '</div>' +

        '<div class="form-group">' +
          '<label class="form-label">' + escapeHtml(isAr ? '2. اختر صيغة التصدير' : '2. Choose Format') + '</label>' +
          '<div class="export-option-grid">' +
            '<button type="button" class="export-opt-btn" data-exp-fmt="message"><span>' + ic('message', 20) + '</span><span>' + escapeHtml(isAr ? 'رسالة' : 'Message') + '</span></button>' +
            '<button type="button" class="export-opt-btn" data-exp-fmt="picture"><span>' + ic('image', 20) + '</span><span>' + escapeHtml(isAr ? 'صورة PNG' : 'Picture') + '</span></button>' +
            '<button type="button" class="export-opt-btn" data-exp-fmt="pdf"><span>' + ic('file-text', 20) + '</span><span>' + escapeHtml(isAr ? 'ملف PDF' : 'PDF') + '</span></button>' +
          '</div>' +
        '</div>' +

        '<div id="exportMsgPreviewWrap" class="form-group" style="display:none;">' +
          '<label class="form-label" for="exportMsgPreview">' + escapeHtml(isAr ? 'معاينة الرسالة' : 'Message Preview') + '</label>' +
          '<textarea id="exportMsgPreview" class="form-input" rows="6" readonly style="font-size:0.78rem; line-height:1.5;"></textarea>' +
        '</div>' +

        '<div class="tt-actions" style="flex-wrap:wrap;">' +
          '<button type="button" class="btn btn-secondary" id="exportCancelBtn">' + escapeHtml(isAr ? 'إغلاق' : 'Close') + '</button>' +
          '<button type="button" class="btn btn-secondary tt-icon-inline" id="exportCopyBtn" style="display:none;">' + ic('copy', 15) + '<span>' + escapeHtml(isAr ? 'نسخ' : 'Copy') + '</span></button>' +
          '<button type="button" class="btn btn-primary tt-icon-inline" id="exportRunBtn">' + ic('share', 15) + '<span>' + escapeHtml(isAr ? 'تصدير / مشاركة' : 'Export / Share') + '</span></button>' +
        '</div>' +
      '</div>';

    document.body.appendChild(modal);

    function currentReport() {
      return buildReportData(studentId, classId, {
        scope: state.scope,
        fromDate: state.fromDate,
        toDate: state.toDate
      });
    }

    function syncModalUI() {
      modal.querySelectorAll('[data-exp-scope]').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.expScope === state.scope);
      });
      modal.querySelectorAll('[data-exp-fmt]').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.expFmt === state.format);
      });
      modal.querySelector('#exportCustomRangeWrap').style.display = state.scope === 'custom' ? 'block' : 'none';
      const isMsg = state.format === 'message';
      modal.querySelector('#exportMsgPreviewWrap').style.display = isMsg ? 'block' : 'none';
      modal.querySelector('#exportCopyBtn').style.display = isMsg ? 'inline-flex' : 'none';

      const runBtn = modal.querySelector('#exportRunBtn');
      if (state.format === 'message') {
        runBtn.innerHTML = ic('message', 16) + '<span>' + escapeHtml(isAr ? 'مشاركة عبر واتساب' : 'Share via WhatsApp') + '</span>';
        const rpt = currentReport();
        modal.querySelector('#exportMsgPreview').value = formatReportMessage(rpt, isAr);
      } else if (state.format === 'picture') {
        runBtn.innerHTML = ic('image', 16) + '<span>' + escapeHtml(isAr ? 'تحميل / مشاركة الصورة' : 'Download / Share PNG') + '</span>';
      } else {
        runBtn.innerHTML = ic('file-text', 16) + '<span>' + escapeHtml(isAr ? 'تحميل / مشاركة PDF' : 'Download / Share PDF') + '</span>';
      }
    }

    modal.addEventListener('click', function (e) {
      if (e.target === modal) { modal.remove(); return; }
      const sBtn = e.target.closest('[data-exp-scope]');
      if (sBtn) { state.scope = sBtn.dataset.expScope; syncModalUI(); return; }
      const fBtn = e.target.closest('[data-exp-fmt]');
      if (fBtn) { state.format = fBtn.dataset.expFmt; syncModalUI(); return; }
    });

    modal.querySelector('#expMonthInput').onchange = function () {
      const ym = this.value;
      if (!ym || !/^\d{4}-\d{2}$/.test(ym)) return;
      const parts = ym.split('-').map(Number);
      const lastDay = localDateStr(new Date(parts[0], parts[1], 0));
      state.month = ym;
      state.fromDate = ym + '-01';
      state.toDate = lastDay;
      modal.querySelector('#expFromInput').value = state.fromDate;
      modal.querySelector('#expToInput').value = state.toDate;
      syncModalUI();
    };
    modal.querySelector('#expFromInput').onchange = function () { state.fromDate = this.value; syncModalUI(); };
    modal.querySelector('#expToInput').onchange = function () { state.toDate = this.value; syncModalUI(); };

    modal.querySelector('#exportCloseBtn').onclick = () => modal.remove();
    modal.querySelector('#exportCancelBtn').onclick = () => modal.remove();

    modal.querySelector('#exportCopyBtn').onclick = async function () {
      const txt = modal.querySelector('#exportMsgPreview').value;
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(txt);
          showToast(isAr ? 'تم نسخ الرسالة' : 'Message copied to clipboard', 'ok');
        } else {
          modal.querySelector('#exportMsgPreview').select();
          document.execCommand('copy');
          showToast(isAr ? 'تم نسخ الرسالة' : 'Message copied', 'ok');
        }
      } catch (_) {
        showToast(isAr ? 'تعذّر النسخ التلقائي' : 'Could not copy automatically', 'warn');
      }
    };

    modal.querySelector('#exportRunBtn').onclick = async function () {
      const btn = this;
      const report = currentReport();
      if (!report) return;

      if (state.scope === 'custom' && state.fromDate && state.toDate && state.fromDate > state.toDate) {
        showToast(isAr ? 'تاريخ البداية يجب أن يكون قبل تاريخ النهاية' : 'From date must be before To date', 'warn');
        return;
      }

      const safeName = (report.student.name || 'student').replace(/[^\w\u0600-\u06FF-]+/g, '_');
      const fileBase = 'tahfidh_' + safeName + '_' + state.scope + '_' + localDateStr();

      btn.disabled = true;
      btn.classList.add('is-loading');
      try {
        if (state.format === 'message') {
          const text = formatReportMessage(report, isAr);
          const phone = (report.student.phone || '').replace(/\D/g, '');
          window.open('https://wa.me/' + phone + '?text=' + encodeURIComponent(text), '_blank');
          showToast(isAr ? 'تم فتح واتساب بالتقرير' : 'Opened WhatsApp with report', 'ok');
        } else if (state.format === 'picture') {
          await ensureReportFontsLoaded();
          const canvases = renderReportToCanvases(report, isAr, true);
          const blob = await new Promise(resolve => canvases[0].toBlob(resolve, 'image/png'));
          if (!blob) throw new Error('PNG render failed');
          const res = await shareOrDownloadBlob(blob, fileBase + '.png', getScopeTitle(report, isAr));
          if (res !== 'cancelled') {
            showToast(isAr ? 'تم تصدير صورة التقرير (PNG)' : 'Report image (PNG) exported', 'ok');
          }
        } else if (state.format === 'pdf') {
          if (!window.OfflinePdfWriter) throw new Error('Offline PDF writer unavailable');
          await ensureReportFontsLoaded();
          const canvases = renderReportToCanvases(report, isAr, false);
          const pdfBlob = window.OfflinePdfWriter.createA4PdfBlobFromCanvases(canvases, 0.92);
          const res = await shareOrDownloadBlob(pdfBlob, fileBase + '.pdf', getScopeTitle(report, isAr));
          if (res !== 'cancelled') {
            showToast(isAr ? 'تم تصدير ملف PDF بنجاح (دون إنترنت)' : 'Offline A4 PDF exported', 'ok');
          }
        }
      } catch (err) {
        console.error('[ReportExport]', err);
        showToast((isAr ? 'تعذّر التصدير: ' : 'Export failed: ') + (err && err.message ? err.message : err), 'error');
      } finally {
        btn.disabled = false;
        btn.classList.remove('is-loading');
      }
    };

    syncModalUI();
  }

  async function exportSingleExam(studentId, classId, examId, format, isArOverride) {
    const isAr = typeof isArOverride === 'boolean'
      ? isArOverride
      : (typeof getLang === 'function' ? getLang() !== 'en' : true);
    const report = buildReportData(studentId, classId, { scope: 'exams', examId: examId });
    if (!report || !report.exams.length) return { ok: false, reason: 'not_found' };

    const safeName = (report.student.name || 'student').replace(/[^\w\u0600-\u06FF-]+/g, '_');
    const fileBase = 'tahfidh_exam_' + safeName + '_' + (report.exams[0].date || localDateStr());

    if (format === 'whatsapp') {
      const text = formatReportMessage(report, isAr);
      const phone = (report.student.phone || '').replace(/\D/g, '');
      window.open('https://wa.me/' + phone + '?text=' + encodeURIComponent(text), '_blank');
      return { ok: true, mode: 'whatsapp', text: text };
    }
    if (format === 'copy') {
      const text = formatReportMessage(report, isAr);
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      }
      return { ok: true, mode: 'copy', text: text };
    }
    if (format === 'picture') {
      await ensureReportFontsLoaded();
      const canvases = renderReportToCanvases(report, isAr, true);
      const blob = await new Promise(resolve => canvases[0].toBlob(resolve, 'image/png'));
      if (!blob) throw new Error('PNG render failed');
      const res = await shareOrDownloadBlob(blob, fileBase + '.png', getScopeTitle(report, isAr));
      return { ok: true, mode: res };
    }
    if (format === 'pdf') {
      if (!globalScope.OfflinePdfWriter) throw new Error('Offline PDF writer unavailable');
      await ensureReportFontsLoaded();
      const canvases = renderReportToCanvases(report, isAr, false);
      const pdfBlob = globalScope.OfflinePdfWriter.createA4PdfBlobFromCanvases(canvases, 0.92);
      const res = await shareOrDownloadBlob(pdfBlob, fileBase + '.pdf', getScopeTitle(report, isAr));
      return { ok: true, mode: res };
    }
    return { ok: false, reason: 'unknown_format' };
  }

  globalScope.TahfidhReportExport = {
    buildReportData: buildReportData,
    formatReportMessage: formatReportMessage,
    renderReportToCanvases: renderReportToCanvases,
    ensureReportFontsLoaded: ensureReportFontsLoaded,
    exportSingleExam: exportSingleExam,
    openExportModal: openExportModal
  };
})(typeof window !== 'undefined' ? window : globalThis);
