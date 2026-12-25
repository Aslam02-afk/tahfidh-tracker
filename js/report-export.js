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
    const sid = String(studentId == null ? '' : studentId).trim();
    const student = data.students.find(s => String(s.id).trim() === sid) || null;
    if (!student) return null;
    const halaqah = data.halaqah.find(h => String(h.id).trim() === String(classId || student.classId || '').trim()) || null;

    let exams = (typeof getStudentExams === 'function' ? getStudentExams(student.id, fromDate, toDate) : []);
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

    const taNoticesList = [];
    const taSeenKeys = new Set();
    if (halaqah && typeof getTeacherAbsencesInPeriod === 'function' && scope !== 'exams') {
      const startBound = fromDate || (records.length ? records[records.length - 1].date : '');
      const endBound   = toDate   || (records.length ? records[0].date : '');
      if (startBound && endBound) {
        getTeacherAbsencesInPeriod(halaqah, startBound, endBound).forEach(n => {
          const k = n.id || ((n.fromDate || n.date) + ':' + (n.toDate || n.date));
          if (!taSeenKeys.has(k)) {
            taSeenKeys.add(k);
            taNoticesList.push(n);
          }
        });
      }
    }
    records.forEach(r => {
      if (r.attendance === 'teacher_absent' || r.status === 'teacher_absent') {
        const meta = r.teacherAbsenceMeta || {};
        const nId = r.teacherAbsenceNoticeId || meta.noticeId || '';
        const fd = meta.fromDate || r.date;
        const td = meta.toDate || r.date;
        const k = nId || (fd + ':' + td);
        if (!taSeenKeys.has(k)) {
          taSeenKeys.add(k);
          taNoticesList.push({ id: nId, date: fd, fromDate: fd, toDate: td, note: meta.note || '' });
        }
      }
    });
    const teacherAbsenceDates = taNoticesList.map(n => n.fromDate || n.date).sort();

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
      isSingleExam: Boolean(opts.examId),
      lessons: scope === 'exams' ? [] : lessons,
      records: records,
      teacherAbsenceDates: teacherAbsenceDates,
      teacherAbsenceNotices: taNoticesList,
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
    const gTerms = resolveExportGenderTerms(report.student, report.halaqah);
    lines.push((isAr ? 'متتبع التحفيظ — ' : 'Tahfidh Tracker — ') + title);
    lines.push('------------------------------');
    lines.push((isAr ? (gTerms.student.label + ': ') : 'Student: ') + report.student.name);
    if (report.halaqah && report.halaqah.name) {
      lines.push((isAr ? 'الحلقة: ' : 'Class: ') + report.halaqah.name + (report.halaqah.teacher ? ' — ' + report.halaqah.teacher : ''));
    }
    const todayHijri = fmtHijriSafe(localDateStr(), isAr);
    if (todayHijri) {
      lines.push((isAr ? 'التاريخ الهجري: ' : 'Hijri Date: ') + todayHijri);
    }
    lines.push('');

    // Exams section
    if (report.exams.length) {
      lines.push(isAr ? 'سجل الاختبارات:' : 'Exam Record:');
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
        if (ex.note || ex.notes) lines.push('  ' + (isAr ? 'ملاحظة: ' : 'Note: ') + (ex.note || ex.notes));
      });
      if (report.stats.avgExamPct != null) {
        lines.push((isAr ? 'متوسط الاختبارات: ' : 'Exam Average: ') + report.stats.avgExamPct + '%');
      }
      lines.push('');
    } else if (report.scope === 'exams') {
      lines.push(isAr ? 'لا توجد اختبارات مسجلة بعد.' : 'No exams recorded yet.');
      lines.push('');
    }

    // Attendance & Daily Sessions (for custom & full scopes)
    if (report.scope !== 'exams') {
      lines.push(
        (isAr ? 'الحضور: ' : 'Attendance: ') +
        (isAr
          ? (gTerms.student.present + ' ' + report.stats.presentCount + ' | ' + gTerms.student.late + ' ' + report.stats.lateCount + ' | ' + gTerms.student.absent + ' ' + report.stats.absentCount + ' | ' + gTerms.student.excused + ' ' + report.stats.excusedCount)
          : ('Present ' + report.stats.presentCount + ' | Late ' + report.stats.lateCount + ' | Absent ' + report.stats.absentCount + ' | Excused ' + report.stats.excusedCount))
      );
      lines.push('');

      const recentRecs = report.records.slice(0, 30);
      if (recentRecs.length) {
        lines.push(isAr ? 'السجلات اليومية:' : 'Daily Records:');
        recentRecs.forEach(r => {
          const d = fmtDateShort(r.date, isAr);
          if (r.attendance === 'teacher_absent' || r.status === 'teacher_absent') {
            lines.push('• [' + d + '] ' + (isAr ? (gTerms.teacher.absence + ' (' + gTerms.student.excused + ')') : 'Teacher Absence (Excused)'));
            return;
          }
          if (r.attendance === 'absent') {
            lines.push('• [' + d + '] ' + (isAr ? gTerms.student.absent : 'Absent'));
            return;
          }
          if (r.attendance === 'excused') {
            lines.push('• [' + d + '] ' + (isAr ? gTerms.student.excused : 'Excused'));
            return;
          }
          if (r.sessionType === 'exam' && r.examSummary) {
            const gTxt = isAr ? (r.examSummary.gradeAr || '') : (r.examSummary.gradeEn || '');
            const exDisp = getExamScopeText(Object.assign({ _examId: r.examId }, r.examSummary), isAr, report.exams, report.student, report.halaqah);
            lines.push('• [' + d + '] ' + (isAr ? 'اختبار: ' : 'Exam: ') + exDisp + ' — ' + r.examSummary.percentage + '% (' + gTxt + ')');
            return;
          }
          if ((r.sessionType === 'dars' || r.sessionType === 'lecture') && (r.lecture || r.dars)) {
            const lec = r.lecture || r.dars;
            lines.push('• [' + d + '] ' + (isAr ? 'درس: ' : 'Lecture: ') + (lec.topic || '—') + (lec.note ? ' — ' + lec.note : ''));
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
          lines.push('• [' + d + '] ' + (parts.length ? parts.join(' | ') : (isAr ? gTerms.student.present : 'Present')));
          const noteParts = [
            r.teacherComments,
            r.tahfidh && r.tahfidh.notes,
            r.murajaah && r.murajaah.notes,
            r.tilawah && r.tilawah.notes
          ].map(n => String(n || '').trim()).filter(Boolean).filter((v, i, arr) => arr.indexOf(v) === i);
          if (noteParts.length) lines.push('  ' + (isAr ? 'ملاحظة: ' : 'Note: ') + noteParts.join(' · '));
        });
        lines.push('');
      }
      const taNoticeEntries = Array.isArray(report.teacherAbsenceNotices) && report.teacherAbsenceNotices.length
        ? report.teacherAbsenceNotices
        : (Array.isArray(report.teacherAbsenceDates) ? report.teacherAbsenceDates.map(d => ({ date: d, fromDate: d, toDate: d })) : []);
      if (taNoticeEntries.length) {
        taNoticeEntries.forEach(entry => {
          const noteLine = (globalScope.TahfidhTeacherAbsence && typeof globalScope.TahfidhTeacherAbsence.formatWeeklyAbsenceNote === 'function')
            ? globalScope.TahfidhTeacherAbsence.formatWeeklyAbsenceNote(entry, isAr, { halaqah: report.halaqah })
            : (isAr
                ? (gTerms.teacher.absenceNotice + ' — ' + fmtDateShort(entry.fromDate || entry.date, true) + ': لم تُعقد الحلقة، ' + gTerms.group.excusedFullClause)
                : ("Teacher's Absence Notice — " + fmtDateShort(entry.fromDate || entry.date, false) + ': Session not held. Students are excused and not marked absent.'));
          lines.push(noteLine);
        });
        const legendLine = (globalScope.TahfidhTeacherAbsence && typeof globalScope.TahfidhTeacherAbsence.getWeeklyAbsenceLegend === 'function')
          ? globalScope.TahfidhTeacherAbsence.getWeeklyAbsenceLegend(isAr, { halaqah: report.halaqah })
          : (isAr ? ('ع.م = ' + gTerms.teacher.absenceNotice + ' (' + gTerms.group.excused + ')') : "T.A. = Teacher's Absence Notice (Excused)");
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
    if (globalScope.TahfidhCanvasExport && typeof globalScope.TahfidhCanvasExport.ensureFontsReady === 'function') {
      await globalScope.TahfidhCanvasExport.ensureFontsReady('متتبع التحفيظ سجل الاختبارات 0123456789');
      return;
    }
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

  function createExportCanvas(logicalW, logicalH, preferredScale) {
    if (globalScope.TahfidhCanvasExport && typeof globalScope.TahfidhCanvasExport.createHiResCanvas === 'function') {
      return globalScope.TahfidhCanvasExport.createHiResCanvas(logicalW, logicalH, preferredScale, { document: typeof document !== 'undefined' ? document : null });
    }
    const scale = Math.max(1, Number(preferredScale) || 2);
    const maxEdge = 4096;
    const maxPixels = 15000000;
    let s = scale;
    while (s > 1 && (Math.round(logicalW * s) > maxEdge || Math.round(logicalH * s) > maxEdge || (Math.round(logicalW * s) * Math.round(logicalH * s)) > maxPixels)) {
      s = Math.max(1, Math.round((s - 0.25) * 100) / 100);
    }
    const c = document.createElement('canvas');
    c.width = Math.min(maxEdge, Math.round(logicalW * s));
    c.height = Math.min(maxEdge, Math.round(logicalH * s));
    const ctx = c.getContext('2d');
    if (ctx) {
      if (typeof ctx.scale === 'function') ctx.scale(s, s);
      ctx.imageSmoothingEnabled = true;
      if ('imageSmoothingQuality' in ctx) ctx.imageSmoothingQuality = 'high';
    }
    return { canvas: c, ctx: ctx, metrics: { logicalWidth: logicalW, logicalHeight: logicalH, scale: s, pixelWidth: c.width, pixelHeight: c.height } };
  }

  function exportCanvasToPngBlob(canvas) {
    if (globalScope.TahfidhCanvasExport && typeof globalScope.TahfidhCanvasExport.canvasToPngBlob === 'function') {
      return globalScope.TahfidhCanvasExport.canvasToPngBlob(canvas);
    }
    return new Promise((resolve, reject) => {
      canvas.toBlob(b => (b ? resolve(b) : reject(new Error('PNG render failed'))), 'image/png');
    });
  }

  function getAntiCompressionTipText(isAr) {
    if (globalScope.TahfidhCanvasExport && typeof globalScope.TahfidhCanvasExport.getAntiCompressionTip === 'function') {
      return globalScope.TahfidhCanvasExport.getAntiCompressionTip(isAr);
    }
    return isAr
      ? 'للطباعة أو الإرسال بدون ضغط في واتساب/تيليجرام، حمّل صورة PNG وأرسلها كملف/مستند.'
      : 'For print or zero compression on WhatsApp/Telegram, download the PNG and send it as a File/Document.';
  }

  function renderReportToCanvases(report, isAr, singleTallCanvas) {
    const W = 1240;
    const PAGE_H = 1754; // A4 @ 150 DPI logical; rendered at 2x HiDPI (2480px wide, safely clamped)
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
      blocks.push({ kind: 'section', text: isAr ? 'سجل الاختبارات' : 'Exam Record' });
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

    const gTerms = resolveExportGenderTerms(report.student, report.halaqah);
    if (report.scope !== 'exams') {
      blocks.push({ kind: 'section', text: isAr ? 'السجلات اليومية والدروس' : 'Daily Records & Lessons' });
      if (!report.records.length) {
        blocks.push({ kind: 'empty', text: isAr ? 'لا توجد سجلات في هذه الفترة' : 'No records in this period' });
      } else {
        report.records.slice(0, 60).forEach(r => {
          let summary = '';
          let tag = '';
          let isTaRow = false;
          if (r.attendance === 'teacher_absent' || r.status === 'teacher_absent') {
            isTaRow = true;
            tag = isAr ? gTerms.teacher.absence : 'Teacher Absence';
            summary = (globalScope.TahfidhTeacherAbsence && typeof globalScope.TahfidhTeacherAbsence.formatWeeklyAbsenceNote === 'function')
              ? globalScope.TahfidhTeacherAbsence.formatWeeklyAbsenceNote(r.date, isAr, { halaqah: report.halaqah })
              : (isAr ? ('لم تُعقد الحلقة — ' + gTerms.group.excusedFullClause) : 'Session not held — students are excused and not marked absent.');
          } else if (r.attendance === 'absent') {
            tag = isAr ? gTerms.student.absent : 'Absent';
            summary = r.teacherComments || (isAr ? 'غياب' : 'Absent');
          } else if (r.attendance === 'excused') {
            tag = isAr ? gTerms.student.excused : 'Excused';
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
            tag = r.attendance === 'late' ? (isAr ? gTerms.student.late : 'Late') : (isAr ? 'تحفيظ' : 'Tahfidh');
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
            summary = parts.join('  |  ') || (isAr ? gTerms.student.present : 'Present');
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
      const taCanvasEntries = Array.isArray(report.teacherAbsenceNotices) && report.teacherAbsenceNotices.length
        ? report.teacherAbsenceNotices
        : (Array.isArray(report.teacherAbsenceDates) ? report.teacherAbsenceDates.map(d => ({ date: d, fromDate: d, toDate: d })) : []);
      if (taCanvasEntries.length) {
        taCanvasEntries.forEach(entry => {
          const noteLine = (globalScope.TahfidhTeacherAbsence && typeof globalScope.TahfidhTeacherAbsence.formatWeeklyAbsenceNote === 'function')
            ? globalScope.TahfidhTeacherAbsence.formatWeeklyAbsenceNote(entry, isAr, { halaqah: report.halaqah })
            : (isAr
                ? (gTerms.teacher.absenceNotice + ' — ' + fmtDateShort(entry.fromDate || entry.date, true) + ': لم تُعقد الحلقة، ' + gTerms.group.excusedFullClause)
                : ("Teacher's Absence Notice — " + fmtDateShort(entry.fromDate || entry.date, false) + ': Session not held. Students are excused and not marked absent.'));
          blocks.push({
            kind: 'ta_footer',
            text: noteLine
          });
        });
        blocks.push({
          kind: 'ta_legend',
          text: (globalScope.TahfidhTeacherAbsence && typeof globalScope.TahfidhTeacherAbsence.getWeeklyAbsenceLegend === 'function')
            ? globalScope.TahfidhTeacherAbsence.getWeeklyAbsenceLegend(isAr, { halaqah: report.halaqah })
            : (isAr ? ('ع.م = ' + gTerms.teacher.absenceNotice + ' (' + gTerms.group.excused + ')') : "T.A. = Teacher's Absence Notice (Excused)")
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
    const footerH = 74;

    function newPageCanvas(h) {
      // Use 2x HiDPI for single PNG picture export (up to 2480px wide, clamped safely),
      // and 1.5x (~225 DPI A4 = 1860x2631) for multi-page offline PDFs so mobile WebViews never OOM.
      const prefScale = singleTallCanvas ? 2 : 1.5;
      const created = createExportCanvas(W, Math.round(h), prefScale);
      const ctx = created.ctx;
      ctx.direction = dir;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, W, h);
      return { canvas: created.canvas, ctx: ctx };
    }

    function drawHeader(ctx, pageNum, totalPages) {
      // Solid Deep Navy Header Band (#132B47) + Thin Single Gold Accent Rule (#D4AF4A)
      ctx.fillStyle = '#132B47';
      ctx.fillRect(0, 0, W, 210);
      ctx.fillStyle = '#D4AF4A';
      ctx.fillRect(0, 210, W, 4);

      ctx.fillStyle = 'rgba(255,255,255,0.82)';
      ctx.font = 'bold 22px ' + fontFamily;
      ctx.textAlign = alignStart;
      ctx.fillText(isAr ? 'متتبع التحفيظ — برنامج الهدى' : 'Tahfidh Tracker — Alhudaa Program', xStart, 54);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 40px ' + fontFamily;
      ctx.fillText(report.student.name, xStart, 116);

      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.font = 'bold 23px ' + fontFamily;
      const subLine = [
        report.halaqah && report.halaqah.name ? report.halaqah.name : '',
        title
      ].filter(Boolean).join('  •  ');
      ctx.fillText(subLine, xStart, 166);

      if (totalPages > 1) {
        ctx.textAlign = alignEnd;
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.font = 'bold 19px ' + fontFamily;
        ctx.fillText(isAr ? ('صفحة ' + pageNum + ' من ' + totalPages) : ('Page ' + pageNum + ' of ' + totalPages), xEnd, 54);
      }

      // Stats strip (Pure #FFFFFF + #DCE2E8 hairline border)
      const statsY = 234;
      const pills = report.scope === 'exams'
        ? [
            (isAr ? 'الاختبارات: ' : 'Exams: ') + report.stats.totalExams,
            (isAr ? 'المتوسط: ' : 'Average: ') + (report.stats.avgExamPct != null ? report.stats.avgExamPct + '%' : '—')
          ]
        : [
            (isAr ? (gTerms.student.present + ': ') : 'Present: ') + report.stats.presentCount,
            (isAr ? (gTerms.student.late + ': ') : 'Late: ') + report.stats.lateCount,
            (isAr ? (gTerms.student.absent + ': ') : 'Absent: ') + report.stats.absentCount,
            (isAr ? 'اختبارات: ' : 'Exams: ') + report.stats.totalExams
          ];

      const pillW = (CONTENT_W - (pills.length - 1) * 14) / pills.length;
      pills.forEach((txt, idx) => {
        const px = PAD + idx * (pillW + 14);
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = '#DCE2E8';
        ctx.lineWidth = 1.5;
        ctx.fillRect(px, statsY, pillW, 44);
        ctx.strokeRect(px, statsY, pillW, 44);
        ctx.fillStyle = '#132B47';
        ctx.font = 'bold 21px ' + fontFamily;
        ctx.textAlign = 'center';
        ctx.fillText(txt, px + pillW / 2, statsY + 30);
      });
    }

    function drawFooter(ctx, h, pageNum, totalPages) {
      ctx.strokeStyle = '#DCE2E8';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(PAD, h - 54);
      ctx.lineTo(W - PAD, h - 54);
      ctx.stroke();

      const todayStr = localDateStr();
      const pageTxt = isAr
        ? ('صفحة ' + (pageNum || 1) + ' من ' + (totalPages || 1))
        : ('Page ' + (pageNum || 1) + ' of ' + (totalPages || 1));

      ctx.direction = 'ltr';
      ctx.fillStyle = '#5B6675';
      ctx.font = '600 17px "Segoe UI", Tahoma, Arial, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('Tahfidh Tracker | Official Documentation', PAD, h - 22);
      ctx.textAlign = 'right';
      ctx.fillText(todayStr + '  •  ' + pageTxt, W - PAD, h - 22);
    }

    function drawBlock(ctx, b, y) {
      if (b.kind === 'section') {
        ctx.fillStyle = '#132B47';
        ctx.font = 'bold 26px ' + fontFamily;
        ctx.textAlign = alignStart;
        ctx.fillText(b.text, xStart, y + 34);
        ctx.fillStyle = '#D4AF4A';
        ctx.fillRect(PAD, y + 46, CONTENT_W, 2);
        return 58;
      }

      if (b.kind === 'empty') {
        ctx.fillStyle = '#5B6675';
        ctx.font = '400 22px ' + fontFamily;
        ctx.textAlign = 'center';
        ctx.fillText(b.text, W / 2, y + 38);
        return 64;
      }

      if (b.kind === 'exam') {
        const h = b.note ? 124 : 92;
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = '#DCE2E8';
        ctx.lineWidth = 1.5;
        ctx.fillRect(PAD, y + 6, CONTENT_W, h);
        ctx.strokeRect(PAD, y + 6, CONTENT_W, h);

        ctx.fillStyle = '#132B47';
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
          const noteLine = wrapCanvasText(ctx, (isAr ? 'ملاحظة: ' : 'Note: ') + b.note, CONTENT_W - 36)[0];
          ctx.fillText(noteLine, isAr ? (W - PAD - 18) : (PAD + 18), y + 110);
        }
        return h + 12;
      }

      if (b.kind === 'ta_footer') {
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = '#DCE2E8';
        ctx.lineWidth = 1.5;
        ctx.fillRect(PAD, y + 6, CONTENT_W, 56);
        ctx.strokeRect(PAD, y + 6, CONTENT_W, 56);
        ctx.fillStyle = '#D4AF4A';
        ctx.fillRect(isAr ? (PAD + CONTENT_W - 4) : PAD, y + 6, 4, 56);
        ctx.fillStyle = '#132B47';
        ctx.font = 'bold 18px ' + fontFamily;
        ctx.textAlign = alignStart;
        const ln = wrapCanvasText(ctx, b.text, CONTENT_W - 36)[0];
        ctx.fillText(ln, isAr ? (W - PAD - 18) : (PAD + 18), y + 40);
        return 68;
      }

      if (b.kind === 'ta_legend') {
        ctx.fillStyle = '#5B6675';
        ctx.font = 'bold 17px ' + fontFamily;
        ctx.textAlign = alignStart;
        ctx.fillText(b.text, isAr ? (W - PAD - 8) : (PAD + 8), y + 26);
        return 42;
      }

      // Daily record row (Pure #FFFFFF + #DCE2E8 hairline border)
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#DCE2E8';
      ctx.lineWidth = 1.5;
      ctx.fillRect(PAD, y + 4, CONTENT_W, 64);
      ctx.strokeRect(PAD, y + 4, CONTENT_W, 64);
      if (b.isTaRow) {
        ctx.fillStyle = '#D4AF4A';
        ctx.fillRect(isAr ? (PAD + CONTENT_W - 4) : PAD, y + 4, 4, 64);
      }

      ctx.fillStyle = '#132B47';
      ctx.font = 'bold 19px ' + fontFamily;
      ctx.textAlign = alignStart;
      ctx.fillText(b.date + '  [' + b.tag + ']', isAr ? (W - PAD - 16) : (PAD + 16), y + 30);

      ctx.fillStyle = '#1F2933';
      ctx.font = '400 18px ' + fontFamily;
      const line = wrapCanvasText(ctx, b.summary, CONTENT_W - 36)[0];
      ctx.fillText(line, isAr ? (W - PAD - 16) : (PAD + 16), y + 56);
      return 74;
    }

    if (singleTallCanvas) {
      const totalBodyH = blocks.reduce((acc, b) => acc + blockHeight(b), 0);
      const finalH = Math.max(920, headerH + 24 + totalBodyH + footerH + 20);
      const page = newPageCanvas(finalH);
      drawHeader(page.ctx, 1, 1);
      let y = headerH + 16;
      blocks.forEach(b => { y += drawBlock(page.ctx, b, y); });
      drawFooter(page.ctx, finalH, 1, 1);
      return [page.canvas];
    }

    // Multi-page A4 layout for Offline PDF — pre-group pages so every page prints accurate "Page X of Y"
    const maxY = PAGE_H - footerH - 16;
    const pageGroups = [[]];
    let simY = headerH + 16;
    blocks.forEach(b => {
      const h = blockHeight(b);
      if (simY + h > maxY && simY > headerH + 24) {
        pageGroups.push([]);
        simY = headerH + 16;
      }
      pageGroups[pageGroups.length - 1].push(b);
      simY += h;
    });

    const totalPages = pageGroups.length;
    const canvases = [];
    pageGroups.forEach((grp, idx) => {
      const pageNum = idx + 1;
      const cur = newPageCanvas(PAGE_H);
      drawHeader(cur.ctx, pageNum, totalPages);
      let y = headerH + 16;
      grp.forEach(b => { y += drawBlock(cur.ctx, b, y); });
      drawFooter(cur.ctx, PAGE_H, pageNum, totalPages);
      canvases.push(cur.canvas);
    });

    return canvases;
  }

  async function shareOrDownloadBlob(blob, filename, title) {
    if (globalScope.TahfidhCanvasExport && typeof globalScope.TahfidhCanvasExport.shareOrDownloadFile === 'function') {
      return await globalScope.TahfidhCanvasExport.shareOrDownloadFile(blob, filename, title);
    }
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
    setTimeout(() => {
      try { if (a.parentNode) a.parentNode.removeChild(a); } catch (_) {}
      try { URL.revokeObjectURL(url); } catch (_) {}
    }, 5000);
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

        '<div id="exportImageTipWrap" class="tt-image-quality-tip" style="display:none;">' + escapeHtml(getAntiCompressionTipText(isAr)) + '</div>' +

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
      const tipEl = modal.querySelector('#exportImageTipWrap');
      if (tipEl) tipEl.style.display = state.format === 'picture' ? 'block' : 'none';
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

    function recordModalReportSent(scopeVal, fromStr, toStr) {
      if (typeof markReportSentStatus !== 'function') return;
      if (scopeVal === 'custom' && fromStr && toStr && fromStr === toStr) {
        markReportSentStatus(studentId, 'daily', { refDate: fromStr });
      }
      if (scopeVal === 'custom' && fromStr && toStr && fromStr.slice(0, 7) === toStr.slice(0, 7) && fromStr.endsWith('-01')) {
        markReportSentStatus(studentId, 'monthly', { refDate: toStr });
      }
      markReportSentStatus(studentId, 'weekly');
    }

    modal.querySelector('#exportCopyBtn').onclick = async function () {
      const txt = modal.querySelector('#exportMsgPreview').value;
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(txt);
          recordModalReportSent(state.scope, state.fromDate, state.toDate);
          showToast(isAr ? 'تم نسخ الرسالة' : 'Message copied to clipboard', 'ok');
        } else {
          modal.querySelector('#exportMsgPreview').select();
          document.execCommand('copy');
          recordModalReportSent(state.scope, state.fromDate, state.toDate);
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

      const safeSlug = slugifyFilenamePart(report.student.name || 'student');
      const fileBase = state.scope === 'exams'
        ? ('all-exams-results-' + safeSlug + '-' + localDateStr())
        : ('tahfidh_' + safeSlug + '_' + state.scope + '_' + localDateStr());

      btn.disabled = true;
      btn.classList.add('is-loading');
      try {
        if (state.format === 'message') {
          const text = formatReportMessage(report, isAr);
          const phone = (report.student.phone || '').replace(/\D/g, '');
          window.open('https://wa.me/' + phone + '?text=' + encodeURIComponent(text), '_blank');
          recordModalReportSent(state.scope, state.fromDate, state.toDate);
          showToast(isAr ? 'تم فتح واتساب بالتقرير' : 'Opened WhatsApp with report', 'ok');
        } else if (state.format === 'picture') {
          await ensureReportFontsLoaded();
          const canvases = renderReportToCanvases(report, isAr, true);
          const blob = await exportCanvasToPngBlob(canvases[0]);
          if (!blob) throw new Error('PNG render failed');
          const res = await shareOrDownloadBlob(blob, fileBase + '.png', getScopeTitle(report, isAr));
          if (res !== 'cancelled') {
            recordModalReportSent(state.scope, state.fromDate, state.toDate);
            showToast(isAr ? 'تم تصدير صورة التقرير (PNG)' : 'Report image (PNG) exported', 'ok');
          }
        } else if (state.format === 'pdf') {
          if (!window.OfflinePdfWriter) throw new Error('Offline PDF writer unavailable');
          await ensureReportFontsLoaded();
          const canvases = renderReportToCanvases(report, isAr, false);
          const pdfBlob = window.OfflinePdfWriter.createA4PdfBlobFromCanvases(canvases, 0.95);
          const res = await shareOrDownloadBlob(pdfBlob, fileBase + '.pdf', getScopeTitle(report, isAr));
          if (res !== 'cancelled') {
            recordModalReportSent(state.scope, state.fromDate, state.toDate);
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

  // ── Strict Single-Exam Export Engine (NEVER merges or falls back to other exams) ──
  function slugifyFilenamePart(val) {
    return String(val == null ? '' : val)
      .trim()
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 36) || 'student';
  }

  function buildSingleExamFilename(student, exam, ext) {
    const slug = slugifyFilenamePart(student && student.name);
    const datePart = (exam && /^\d{4}-\d{2}-\d{2}$/.test(String(exam.date || '')))
      ? String(exam.date)
      : (typeof localDateStr === 'function' ? localDateStr() : new Date().toISOString().slice(0, 10));
    const shortId = String((exam && exam.id) || 'exam')
      .replace(/[^A-Za-z0-9]/g, '')
      .slice(-6)
      .toLowerCase() || 'single';
    const cleanExt = String(ext || 'png').replace(/^\./, '').toLowerCase();
    return 'exam-result-' + slug + '-' + datePart + '-' + shortId + '.' + cleanExt;
  }

  function buildSingleExamReportData(studentId, classId, examId) {
    const cleanExamId = String(examId == null ? '' : examId).trim();
    if (!cleanExamId) return null;

    const data = dbLoad();
    const sid = String(studentId == null ? '' : studentId).trim();
    const student = data.students.find(s => String(s.id).trim() === sid) || null;
    if (!student) return null;
    const halaqah = data.halaqah.find(h => String(h.id).trim() === String(classId || student.classId || '').trim()) || null;
    const allStudentExams = typeof getStudentExams === 'function' ? getStudentExams(student.id) : (Array.isArray(student.exams) ? student.exams : []);
    const exam = allStudentExams.find(e => e && String(e.id) === cleanExamId) || null;
    if (!exam) return null;

    const prof = typeof getMadrasaProfile === 'function' ? getMadrasaProfile() : { name: '' };
    const madrasaName = String((halaqah && halaqah.madrasaName) || prof.name || '').trim();
    const pct = Number(exam.percentage);
    const passed = Number.isFinite(pct) ? pct >= 60 : true;

    return {
      isSingleExam: true,
      examId: cleanExamId,
      madrasaName: madrasaName,
      className: (halaqah && halaqah.name) || '',
      teacherName: (halaqah && halaqah.teacher) || '',
      student: student,
      halaqah: halaqah,
      exam: exam,
      exams: [exam],
      passed: passed
    };
  }

  function formatExamMistakeDetails(exam, isAr) {
    if (!exam) return [];
    const out = [];
    const isTopic = exam.examMode === 'topic' || exam.scopeMode === 'topic' || exam.mode === 'topic';
    if (isTopic) {
      out.push(isAr ? 'نوع الاختبار: اختبار موضوعي' : 'Exam Type: Topic Exam');
      return out;
    }
    if (exam.mode === 'manual') {
      out.push(isAr ? 'طريقة التقييم: إدخال نسبة مباشرة' : 'Scoring: Direct Percentage');
      return out;
    }
    if (exam.hifdhScore != null || exam.tajweedScore != null || exam.fluencyScore != null) {
      out.push(isAr
        ? ('الحفظ: ' + (exam.hifdhScore ?? '—') + '/70 | التجويد: ' + (exam.tajweedScore ?? '—') + '/20 | الطلاقة: ' + (exam.fluencyScore ?? '—') + '/10')
        : ('Hifdh: ' + (exam.hifdhScore ?? '—') + '/70 | Tajweed: ' + (exam.tajweedScore ?? '—') + '/20 | Fluency: ' + (exam.fluencyScore ?? '—') + '/10'));
    }
    const m = exam.mistakes && typeof exam.mistakes === 'object' ? exam.mistakes : null;
    if (m) {
      const labels = [
        { k: 'stuck',     ar: 'توقف / تردد',  en: 'Stuck / Prompt' },
        { k: 'word',      ar: 'خطأ في كلمة',  en: 'Word Error' },
        { k: 'tashkeel',  ar: 'خطأ تشكيل',    en: 'Tashkeel Error' },
        { k: 'tajweed',   ar: 'خطأ تجويد',    en: 'Tajweed Error' },
        { k: 'fluency',   ar: 'ملاحظة طلاقة', en: 'Fluency Note' }
      ];
      const parts = [];
      labels.forEach(item => {
        const cnt = Number(m[item.k]) || 0;
        if (cnt > 0) parts.push((isAr ? item.ar : item.en) + ': ' + cnt);
      });
      if (parts.length) {
        out.push((isAr ? 'تفصيل الأخطاء: ' : 'Mistake Breakdown: ') + parts.join(' | '));
      }
    }
    return out;
  }

  function resolveExportGenderTerms(student, halaqah) {
    const GT = globalScope.TahfidhGenderTerms;
    const tg = GT ? GT.resolveTeacherGender(null, halaqah) : ((halaqah && halaqah.teacherGender === 'female') ? 'female' : 'male');
    const gg = GT ? GT.resolveClassGroupGender(halaqah) : ((halaqah && halaqah.classStudentGender) || tg);
    const sg = GT ? GT.resolveStudentGender(student, halaqah) : ((student && (student.gender === 'أنثى' || student.gender === 'female' || student.gender === 'Female')) ? 'female' : (gg === 'female' ? 'female' : 'male'));
    return {
      teacher: GT ? GT.getTeacherTerms(tg) : { role: tg === 'female' ? 'المعلمة' : 'المعلم', notesLabel: tg === 'female' ? 'ملاحظات المعلمة' : 'ملاحظات المعلم', absence: tg === 'female' ? 'اعتذار المعلمة' : 'اعتذار المعلم', absenceNotice: tg === 'female' ? 'إشعار اعتذار المعلمة' : 'إشعار اعتذار المعلم' },
      group: GT ? GT.getClassGroupTerms(gg) : { excused: gg === 'female' ? 'معذورات' : 'معذورون', excusedFullClause: gg === 'female' ? 'وتُعدّ الطالبات معذورات دون احتساب غياب.' : 'ويُعدّ الطلاب معذورين دون احتساب غياب.' },
      student: GT ? GT.getStudentTerms(sg) : { label: sg === 'female' ? 'الطالبة' : 'الطالب', nameLabel: sg === 'female' ? 'اسم الطالبة' : 'اسم الطالب', present: sg === 'female' ? 'حاضرة' : 'حاضر', late: sg === 'female' ? 'متأخرة' : 'متأخر', absent: sg === 'female' ? 'غائبة' : 'غائب', excused: sg === 'female' ? 'معذورة' : 'معذور', passed: sg === 'female' ? 'ناجحة' : 'ناجح', failed: sg === 'female' ? 'راسبة' : 'راسب', examResultTitle: sg === 'female' ? 'نتيجة اختبار الطالبة' : 'نتيجة اختبار الطالب' }
    };
  }

  function formatSingleExamMessage(singleReport, isAr) {
    if (!singleReport || !singleReport.exam) return '';
    const ex = singleReport.exam;
    const gTerms = resolveExportGenderTerms(singleReport.student, singleReport.halaqah);
    const isTopic = ex.examMode === 'topic' || ex.scopeMode === 'topic' || ex.mode === 'topic';
    const scopeTxt = getExamScopeText(ex, isAr, null, singleReport.student, singleReport.halaqah);
    const gTxt = isAr ? (ex.gradeAr || '') : (ex.gradeEn || '');
    const statusTxt = singleReport.passed
      ? (isAr ? gTerms.student.passed : 'Pass')
      : (isAr ? gTerms.student.failed : 'Fail');
    const hijri = fmtHijriSafe(ex.date, isAr);
    const dateLine = fmtDateShort(ex.date, isAr) + (hijri ? ' (' + hijri + ')' : '');

    const lines = [];
    if (singleReport.madrasaName) lines.push(singleReport.madrasaName);
    lines.push(isAr ? gTerms.student.examResultTitle : 'STUDENT EXAM RESULT');
    lines.push(isAr ? '────────────────────' : '------------------------------');
    lines.push((isAr ? (gTerms.student.label + ': ') : 'Student: ') + singleReport.student.name);
    if (singleReport.className) {
      lines.push((isAr ? 'الحلقة: ' : 'Class / Halaqah: ') + singleReport.className);
    }
    if (singleReport.teacherName) {
      lines.push((isAr ? (gTerms.teacher.role + ': ') : 'Teacher: ') + singleReport.teacherName);
    }
    lines.push((isAr ? 'نوع الاختبار: ' : 'Exam Type: ') + (isTopic ? (isAr ? 'اختبار موضوعي' : 'Topic Exam') : (isAr ? 'اختبار قرآن' : 'Quran Exam')));
    lines.push((isAr ? 'المقرر / النطاق: ' : 'Exam Scope: ') + scopeTxt);
    lines.push((isAr ? 'تاريخ الاختبار: ' : 'Exam Date: ') + dateLine);
    lines.push((isAr ? 'الدرجة والتقدير: ' : 'Score & Grade: ') + ex.percentage + '%' + (gTxt ? ' (' + gTxt + ')' : '') + ' — ' + statusTxt);

    const breakdownLines = formatExamMistakeDetails(ex, isAr);
    breakdownLines.forEach(b => lines.push(b));

    const noteTxt = String(ex.note || ex.notes || '').trim();
    if (noteTxt) {
      lines.push((isAr ? (gTerms.teacher.notesLabel + ': ') : 'Remarks: ') + noteTxt);
    }
    lines.push('');
    lines.push('— Tahfidh Tracker | برنامج الهدى');
    return lines.join('\n');
  }

  function renderSingleExamCanvas(singleReport, isAr) {
    const ex = singleReport.exam;
    const gTerms = resolveExportGenderTerms(singleReport.student, singleReport.halaqah);
    const W = 1080;
    const dir = isAr ? 'rtl' : 'ltr';
    const alignStart = isAr ? 'right' : 'left';
    const fontFamily = isAr ? '"Amiri", Georgia, serif' : '"Segoe UI", Tahoma, Arial, "Amiri", sans-serif';
    const boxX = 80;
    const boxW = W - 160;

    // Pre-measure dynamic metadata rows so multi-line remarks never clip
    const isTopic = ex.examMode === 'topic' || ex.scopeMode === 'topic' || ex.mode === 'topic';
    const scopeTxt = getExamScopeText(ex, isAr, null, singleReport.student, singleReport.halaqah);
    const hijri = fmtHijriSafe(ex.date, isAr);
    const metaRows = [
      { l: isAr ? 'الحلقة' : 'Class / Halaqah', v: singleReport.className || '—' },
      { l: isAr ? gTerms.teacher.role : 'Teacher', v: singleReport.teacherName || '—' },
      { l: isAr ? 'نوع الاختبار' : 'Exam Type', v: isTopic ? (isAr ? 'اختبار موضوعي' : 'Topic Exam') : (isAr ? 'اختبار قرآن' : 'Quran Exam') },
      { l: isAr ? 'المقرر / النطاق' : 'Scope', v: scopeTxt },
      { l: isAr ? 'تاريخ الاختبار' : 'Exam Date', v: fmtDateShort(ex.date, isAr) + (hijri ? ' (' + hijri + ')' : '') }
    ];

    const breakdownLines = formatExamMistakeDetails(ex, isAr);
    breakdownLines.forEach((line, i) => {
      metaRows.push({ l: i === 0 ? (isAr ? 'تفصيل الدرجات' : 'Score Breakdown') : (isAr ? 'الأخطاء' : 'Mistakes'), v: line });
    });
    const noteTxt = String(ex.note || ex.notes || '').trim();
    if (noteTxt) {
      metaRows.push({ l: isAr ? gTerms.teacher.notesLabel : 'Remarks', v: noteTxt });
    }

    const measureCanvas = document.createElement('canvas');
    measureCanvas.width = W;
    measureCanvas.height = 100;
    const mctx = measureCanvas.getContext('2d');
    mctx.font = 'bold 24px ' + fontFamily;
    let metaTotalH = 0;
    const measuredRows = metaRows.map(row => {
      const lines = wrapCanvasText(mctx, row.v, boxW - 48);
      const rh = Math.max(76, 42 + lines.length * 34);
      metaTotalH += rh + 12;
      return { l: row.l, lines: lines, rh: rh };
    });

    const H = Math.max(1350, Math.ceil(310 + 178 + metaTotalH + 140));
    // Render at crisp 2x HiDPI (2160 x 2700+ px), safely clamped for mobile browsers
    const created = createExportCanvas(W, H, 2);
    const canvas = created.canvas;
    const ctx = created.ctx;
    ctx.direction = dir;

    // Pure White Corporate Document Surface (#FFFFFF)
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, W, H);

    // Single Hairline Corporate Frame (#DCE2E8) — zero double borders
    ctx.strokeStyle = '#DCE2E8';
    ctx.lineWidth = 2;
    ctx.strokeRect(42, 42, W - 84, H - 84);

    // Solid Deep Navy Header Band (#132B47) + Thin Single Gold Accent Rule (#D4AF4A)
    ctx.fillStyle = '#132B47';
    ctx.fillRect(43, 43, W - 86, 212);
    ctx.fillStyle = '#D4AF4A';
    ctx.fillRect(43, 252, W - 86, 3);

    ctx.textAlign = 'center';
    if (singleReport.madrasaName) {
      ctx.fillStyle = 'rgba(255,255,255,0.86)';
      ctx.font = 'bold 25px ' + fontFamily;
      ctx.fillText(singleReport.madrasaName, W / 2, 102);
    }
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 42px ' + fontFamily;
    ctx.fillText(isAr ? 'نتيجة الاختبار' : 'OFFICIAL EXAM RESULT', W / 2, singleReport.madrasaName ? 162 : 144);
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.font = 'bold 24px ' + fontFamily;
    ctx.fillText(singleReport.student.name, W / 2, 218);

    // Score Summary Box (Pure #FFFFFF + #DCE2E8 hairline border + thin gold top rule)
    const grade = globalScope.TahfidhExam && typeof globalScope.TahfidhExam.getExamGrade === 'function'
      ? globalScope.TahfidhExam.getExamGrade(ex.percentage)
      : { color: singleReport.passed ? '#196941' : '#B91C1C', bg: singleReport.passed ? '#D1FAE5' : '#FEE2E2', ar: ex.gradeAr || '', en: ex.gradeEn || '' };
    const gTxt = globalScope.TahfidhExam && typeof globalScope.TahfidhExam.formatGradeBadgeText === 'function'
      ? globalScope.TahfidhExam.formatGradeBadgeText(grade, isAr)
      : (isAr ? (ex.gradeAr || '') : (ex.gradeEn || ''));
    const statusTxt = singleReport.passed ? (isAr ? gTerms.student.passed : 'Pass') : (isAr ? gTerms.student.failed : 'Fail');

    let y = 290;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(boxX, y, boxW, 146);
    ctx.strokeStyle = '#DCE2E8';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(boxX, y, boxW, 146);
    ctx.fillStyle = '#D4AF4A';
    ctx.fillRect(boxX, y, boxW, 3);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#132B47';
    ctx.font = 'bold 62px ' + fontFamily;
    ctx.fillText(ex.percentage + '%', W / 2, y + 74);
    ctx.fillStyle = grade.color || '#196941';
    ctx.font = 'bold 28px ' + fontFamily;
    ctx.fillText((gTxt ? gTxt + '  •  ' : '') + statusTxt, W / 2, y + 122);
    y += 174;

    measuredRows.forEach(row => {
      const ry = Math.round(y);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(boxX, ry, boxW, row.rh);
      ctx.strokeStyle = '#DCE2E8';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(boxX, ry, boxW, row.rh);

      const xPos = isAr ? (boxX + boxW - 24) : (boxX + 24);
      ctx.textAlign = alignStart;
      ctx.fillStyle = '#5B6675';
      ctx.font = 'bold 20px ' + fontFamily;
      ctx.fillText(row.l, xPos, ry + 28);

      ctx.fillStyle = '#1F2933';
      ctx.font = 'bold 24px ' + fontFamily;
      row.lines.forEach((ln, idx) => {
        ctx.fillText(ln, xPos, ry + 60 + idx * 34);
      });
      y += row.rh + 12;
    });

    // Official Documentation Footer
    const footY = Math.round(H - 96);
    ctx.strokeStyle = '#DCE2E8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(boxX, footY);
    ctx.lineTo(boxX + boxW, footY);
    ctx.stroke();

    ctx.direction = 'ltr';
    ctx.fillStyle = '#5B6675';
    ctx.font = '600 17px "Segoe UI", Tahoma, Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Tahfidh Tracker | Official Documentation', boxX, H - 62);
    ctx.textAlign = 'right';
    ctx.fillText((ex.date || localDateStr()) + '  •  Page 1 of 1', boxX + boxW, H - 62);

    return canvas;
  }

  async function exportSingleExam(studentId, classId, examId, format, isArOverride) {
    const isAr = typeof isArOverride === 'boolean'
      ? isArOverride
      : (typeof getLang === 'function' ? getLang() !== 'en' : true);
    const cleanExamId = String(examId == null ? '' : examId).trim();
    if (!cleanExamId) {
      return {
        ok: false,
        reason: 'missing_exam_id',
        message: isAr ? 'تعذّر تحديد الاختبار المطلوب. يرجى حفظ الاختبار أولاً.' : 'Exam ID is missing. Please save the exam before sharing.'
      };
    }

    const singleReport = buildSingleExamReportData(studentId, classId, cleanExamId);
    if (!singleReport || !singleReport.exam) {
      return {
        ok: false,
        reason: 'not_found',
        message: isAr ? 'لم يتم العثور على سجل هذا الاختبار.' : 'The selected exam record could not be found.'
      };
    }

    const title = isAr ? 'نتيجة اختبار الطالب' : 'Student Exam Result';

    if (format === 'whatsapp') {
      const text = formatSingleExamMessage(singleReport, isAr);
      const phone = (singleReport.student.phone || '').replace(/\D/g, '');
      window.open('https://wa.me/' + phone + '?text=' + encodeURIComponent(text), '_blank');
      if (typeof markReportSentStatus === 'function') {
        markReportSentStatus(studentId, 'exam', { examId: cleanExamId });
      }
      return { ok: true, mode: 'whatsapp', text: text, examId: cleanExamId };
    }
    if (format === 'copy') {
      const text = formatSingleExamMessage(singleReport, isAr);
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      }
      if (typeof markReportSentStatus === 'function') {
        markReportSentStatus(studentId, 'exam', { examId: cleanExamId });
      }
      return { ok: true, mode: 'copy', text: text, examId: cleanExamId };
    }
    if (format === 'picture') {
      await ensureReportFontsLoaded();
      const canvas = renderSingleExamCanvas(singleReport, isAr);
      const filename = buildSingleExamFilename(singleReport.student, singleReport.exam, 'png');
      const blob = await exportCanvasToPngBlob(canvas);
      if (!blob) throw new Error('PNG render failed');
      const res = await shareOrDownloadBlob(blob, filename, title);
      if (res !== 'cancelled' && typeof markReportSentStatus === 'function') {
        markReportSentStatus(studentId, 'exam', { examId: cleanExamId });
      }
      return { ok: res !== 'cancelled', mode: res, filename: filename, examId: cleanExamId };
    }
    if (format === 'pdf') {
      if (!globalScope.OfflinePdfWriter) throw new Error('Offline PDF writer unavailable');
      await ensureReportFontsLoaded();
      const canvas = renderSingleExamCanvas(singleReport, isAr);
      const filename = buildSingleExamFilename(singleReport.student, singleReport.exam, 'pdf');
      const pdfBlob = globalScope.OfflinePdfWriter.createA4PdfBlobFromCanvases([canvas], 0.95);
      const res = await shareOrDownloadBlob(pdfBlob, filename, title);
      if (res !== 'cancelled' && typeof markReportSentStatus === 'function') {
        markReportSentStatus(studentId, 'exam', { examId: cleanExamId });
      }
      return { ok: res !== 'cancelled', mode: res, filename: filename, examId: cleanExamId };
    }
    return { ok: false, reason: 'unknown_format' };
  }

  function openSingleExamShareModal(studentId, classId, examId) {
    const isAr = typeof getLang === 'function' ? getLang() !== 'en' : true;
    const singleReport = buildSingleExamReportData(studentId, classId, examId);
    if (!singleReport) {
      if (typeof showToast === 'function') {
        showToast(isAr ? 'لم يتم العثور على هذا الاختبار لمشاركته.' : 'Could not find this exam result to share.', 'error');
      }
      return;
    }

    const existing = document.getElementById('singleExamShareModal');
    if (existing) existing.remove();

    const ic = (name, sz) => (typeof ttIcon === 'function' ? ttIcon(name, { size: sz || 17 }) : '');
    const ex = singleReport.exam;
    const scopeTxt = getExamScopeText(ex, isAr, null, singleReport.student, singleReport.halaqah);
    const gTxt = isAr ? (ex.gradeAr || '') : (ex.gradeEn || '');
    const modal = document.createElement('div');
    modal.id = 'singleExamShareModal';
    modal.className = 'tt-modal show';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.innerHTML =
      '<div class="tt-modal-box" style="max-width:420px;">' +
        '<div class="tt-modal-header">' +
          '<div class="tt-modal-title tt-icon-inline">' + ic('send', 18) + '<span>' + escapeHtml(isAr ? 'إرسال نتيجة هذا الاختبار' : 'Send This Exam Result') + '</span></div>' +
          '<button type="button" class="tt-icon-btn" id="singleExamCloseBtn" aria-label="Close">' + ic('x', 16) + '</button>' +
        '</div>' +
        '<div style="padding:10px 12px; border-radius:12px; background:var(--surface-subtle); border:1px solid var(--color-border-subtle); margin-bottom:12px;">' +
          '<div style="font-weight:900; font-size:0.95rem;">' + escapeHtml(singleReport.student.name) + ' — ' + escapeHtml(ex.percentage) + '%' + (gTxt ? ' (' + escapeHtml(gTxt) + ')' : '') + '</div>' +
          '<div style="font-size:0.8rem; color:var(--text-muted); margin-top:3px;">' + escapeHtml(scopeTxt) + ' · ' + escapeHtml(fmtDateShort(ex.date, isAr)) + '</div>' +
        '</div>' +
        '<div style="display:flex; flex-direction:column; gap:8px;">' +
          '<button type="button" class="btn btn-primary btn-full" style="min-height:44px; background:#132B47; display:flex; align-items:center; justify-content:center; gap:8px;" data-se-fmt="whatsapp">' + ic('send', 16) + '<span>' + escapeHtml(isAr ? 'إرسال عبر واتساب' : 'Send via WhatsApp') + '</span></button>' +
          '<button type="button" class="btn btn-secondary btn-full" style="min-height:44px; display:flex; align-items:center; justify-content:center; gap:8px;" data-se-fmt="copy">' + ic('copy', 16) + '<span>' + escapeHtml(isAr ? 'نسخ نتيجة هذا الاختبار' : 'Copy This Exam Result') + '</span></button>' +
          '<div class="grid-2" style="gap:8px;">' +
            '<button type="button" class="btn btn-secondary" style="min-height:44px; display:flex; align-items:center; justify-content:center; gap:6px;" data-se-fmt="picture">' + ic('image', 16) + '<span>' + escapeHtml(isAr ? 'صورة PNG' : 'PNG Picture') + '</span></button>' +
            '<button type="button" class="btn btn-secondary" style="min-height:44px; display:flex; align-items:center; justify-content:center; gap:6px;" data-se-fmt="pdf">' + ic('file-text', 16) + '<span>' + escapeHtml(isAr ? 'ملف PDF' : 'PDF File') + '</span></button>' +
          '</div>' +
          '<div class="tt-image-quality-tip">' + escapeHtml(getAntiCompressionTipText(isAr)) + '</div>' +
        '</div>' +
      '</div>';

    document.body.appendChild(modal);
    modal.addEventListener('click', async function (ev) {
      if (ev.target === modal || ev.target.closest('#singleExamCloseBtn')) {
        modal.remove();
        return;
      }
      const btn = ev.target.closest('[data-se-fmt]');
      if (!btn || btn.disabled) return;
      const fmt = btn.dataset.seFmt;
      btn.disabled = true;
      btn.classList.add('is-loading');
      try {
        const res = await exportSingleExam(studentId, classId, examId, fmt, isAr);
        if (res && res.ok) {
          if (typeof showToast === 'function') {
            showToast(isAr ? 'تمت مشاركة نتيجة هذا الاختبار' : 'Single exam result ready', 'ok');
          }
        } else if (res && res.message && typeof showToast === 'function') {
          showToast(res.message, 'error');
        }
      } catch (err) {
        console.error('[ReportExport] single exam export failed:', err);
        if (typeof showToast === 'function') {
          showToast((isAr ? 'تعذّر تصدير نتيجة الاختبار: ' : 'Exam export failed: ') + (err && err.message ? err.message : err), 'error');
        }
      } finally {
        btn.disabled = false;
        btn.classList.remove('is-loading');
      }
    });
  }

  globalScope.TahfidhReportExport = {
    buildReportData: buildReportData,
    buildSingleExamReportData: buildSingleExamReportData,
    buildSingleExamFilename: buildSingleExamFilename,
    formatReportMessage: formatReportMessage,
    formatSingleExamMessage: formatSingleExamMessage,
    renderReportToCanvases: renderReportToCanvases,
    renderSingleExamCanvas: renderSingleExamCanvas,
    ensureReportFontsLoaded: ensureReportFontsLoaded,
    exportSingleExam: exportSingleExam,
    openSingleExamShareModal: openSingleExamShareModal,
    openExportModal: openExportModal
  };
})(typeof window !== 'undefined' ? window : globalThis);
