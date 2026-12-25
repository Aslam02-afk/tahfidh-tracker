// js/teacher-absence.js — Official Teacher's Absence Notice Generator (From Date -> To Date Range),
// Shareable 1080x1350+ Picture, Shared Composer Modal, & Weekly Report Formatters (Zero Emojis)
(function (root) {
  'use strict';

  function esc(val) {
    return String(val == null ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function cleanStr(val) {
    return String(val == null ? '' : val).trim();
  }

  function localExpandRange(fromDate, toDate) {
    if (typeof root.expandDateRange === 'function') {
      return root.expandDateRange(fromDate, toDate);
    }
    const s = cleanStr(fromDate);
    const e = cleanStr(toDate || s);
    const re = /^(\d{4})-(\d{2})-(\d{2})$/;
    const ms = re.exec(s);
    const me = re.exec(e);
    if (!ms || !me) return null;
    const sy = Number(ms[1]), sm = Number(ms[2]), sd = Number(ms[3]);
    const ey = Number(me[1]), em = Number(me[2]), ed = Number(me[3]);
    const startDt = new Date(sy, sm - 1, sd);
    const endDt = new Date(ey, em - 1, ed);
    if (endDt < startDt) return null;
    const out = [];
    const cur = new Date(sy, sm - 1, sd);
    let guard = 0;
    while (cur <= endDt && guard < 366) {
      guard++;
      out.push(`${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(2, '0')}-${String(cur.getDate()).padStart(2, '0')}`);
      cur.setDate(cur.getDate() + 1);
    }
    return out;
  }

  function formatGregorian(ymd, lang) {
    const s = cleanStr(ymd);
    if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    try {
      const d = new Date(s + 'T00:00:00');
      const locale = lang === 'ar' ? 'ar-SA' : 'en-US';
      return d.toLocaleDateString(locale, {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        calendar: 'gregory'
      });
    } catch (_) {
      return s;
    }
  }

  function formatShortGregorian(ymd, isAr) {
    const s = cleanStr(ymd);
    if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    try {
      const d = new Date(s + 'T00:00:00');
      return d.toLocaleDateString(isAr ? 'ar-SA' : 'en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        calendar: 'gregory'
      });
    } catch (_) {
      return s;
    }
  }

  function formatHijri(ymd, lang) {
    const s = cleanStr(ymd);
    if (!s) return '';
    if (typeof root.formatHijriDate === 'function') {
      return root.formatHijriDate(s, { lang: lang === 'en' ? 'en' : 'ar', includeWeekday: false });
    }
    try {
      const d = new Date(s + 'T00:00:00');
      const loc = lang === 'en' ? 'en-US-u-ca-islamic-umalqura' : 'ar-SA-u-ca-islamic-umalqura';
      return new Intl.DateTimeFormat(loc, { day: 'numeric', month: 'long', year: 'numeric' }).format(d);
    } catch (_) {
      return '';
    }
  }

  function formatDayCount(count, lang) {
    const n = Math.max(1, Number(count) || 1);
    if (lang === 'en') {
      return n === 1 ? '1 day' : `${n} days`;
    }
    if (n === 1) return 'يوم واحد';
    if (n === 2) return 'يومان';
    if (n >= 3 && n <= 10) return `${n} أيام`;
    return `${n} يوماً`;
  }

  function computeDefaultResumeDate(halaqah, toDate) {
    const end = cleanStr(toDate);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(end)) return '';
    if (halaqah && typeof root.getNextClassDate === 'function') {
      return root.getNextClassDate(halaqah, end) || '';
    }
    const p = end.split('-').map(Number);
    const d = new Date(p[0], p[1] - 1, p[2]);
    d.setDate(d.getDate() + 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function buildAbsenceFilename(payload) {
    const p = payload || {};
    const rawName = cleanStr(p.className) || cleanStr(p.madrasaName) || 'class';
    const slug = rawName
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'class';
    const fromPart = /^\d{4}-\d{2}-\d{2}$/.test(cleanStr(p.fromDate || p.date))
      ? cleanStr(p.fromDate || p.date)
      : 'notice';
    const rawTo = cleanStr(p.toDate || fromPart);
    const toPart = (/^\d{4}-\d{2}-\d{2}$/.test(rawTo) && rawTo > fromPart) ? rawTo : fromPart;
    if (toPart > fromPart) {
      return `absence-notice-${slug}-${fromPart}-to-${toPart}.png`;
    }
    return `absence-notice-${slug}-${fromPart}.png`;
  }

  function _resolveTGender(raw, halaqah) {
    if (root.TahfidhGenderTerms && typeof root.TahfidhGenderTerms.resolveTeacherGender === 'function') {
      return root.TahfidhGenderTerms.resolveTeacherGender(raw, halaqah);
    }
    if (raw === 'female') return 'female';
    if (raw === 'male') return 'male';
    if (halaqah && halaqah.teacherGender === 'female') return 'female';
    return 'male';
  }

  function _resolveGroupGender(rawGroup, teacherGender, halaqah) {
    if (root.TahfidhGenderTerms && typeof root.TahfidhGenderTerms.normalizeGroupGender === 'function') {
      const fallback = (halaqah && halaqah.classStudentGender) || teacherGender || 'male';
      return root.TahfidhGenderTerms.normalizeGroupGender(rawGroup, fallback);
    }
    if (rawGroup === 'female' || rawGroup === 'mixed' || rawGroup === 'male') return rawGroup;
    if (halaqah && halaqah.classStudentGender) return halaqah.classStudentGender;
    return teacherGender === 'female' ? 'female' : 'male';
  }

  function _getGenderLexicon(teacherGender, subGender, groupGender) {
    const tg = _resolveTGender(teacherGender);
    const gg = _resolveGroupGender(groupGender, tg);
    const sg = _resolveTGender(subGender || tg);
    if (root.TahfidhGenderTerms) {
      return {
        teacher: root.TahfidhGenderTerms.getTeacherTerms(tg),
        sub: root.TahfidhGenderTerms.getSubstituteTerms(tg, sg),
        group: root.TahfidhGenderTerms.getClassGroupTerms(gg)
      };
    }
    return {
      teacher: {
        gender: tg,
        role: tg === 'female' ? 'المعلمة' : 'المعلم',
        absence: tg === 'female' ? 'اعتذار المعلمة' : 'اعتذار المعلم',
        absenceNotice: tg === 'female' ? 'إشعار اعتذار المعلمة' : 'إشعار اعتذار المعلم',
        returnDateLabel: tg === 'female' ? 'تاريخ عودة المعلمة / استئناف الحلقة' : 'تاريخ عودة المعلم / استئناف الحلقة'
      },
      sub: {
        gender: sg,
        def: sg === 'female' ? 'المعلمة البديلة' : 'المعلم البديل',
        assignedAction: sg === 'female' ? 'تعيين معلمة بديلة' : 'تعيين معلم بديل'
      },
      group: {
        gender: gg,
        students: gg === 'female' ? 'الطالبات' : (gg === 'mixed' ? 'الطلاب والطالبات' : 'الطلاب'),
        excused: gg === 'female' ? 'معذورات' : 'معذورون',
        excusedLine: gg === 'female' ? 'الطالبات معذورات — لا يُحتسب غياب في سجل الحضور.' : (gg === 'mixed' ? 'الطلاب والطالبات معذورون — لا يُحتسب غياب في سجل الحضور.' : 'الطلاب معذورون — لا يُحتسب غياب في سجل الحضور.'),
        excusedShort: gg === 'female' ? 'الطالبات معذورات ولا يُحتسب عليهن غياب.' : (gg === 'mixed' ? 'الطلاب والطالبات معذورون ولا يُحتسب عليهم غياب.' : 'الطلاب معذورون ولا يُحتسب عليهم غياب.'),
        excusedFullClause: gg === 'female' ? 'وتُعدّ الطالبات معذورات دون احتساب غياب.' : (gg === 'mixed' ? 'ويُعدّ الطلاب والطالبات معذورين دون احتساب غياب.' : 'ويُعدّ الطلاب معذورين دون احتساب غياب.')
      }
    };
  }

  // ── Weekly Report Standardized Labels, Legend & Formal Footer Note ────────
  function getWeeklyAbsenceCellLabel(isAr, compact, opts) {
    if (compact) return isAr ? 'ع.م' : 'T.A.';
    if (!isAr) return 'Teacher Absence';
    const o = opts || {};
    const lex = _getGenderLexicon(o.teacherGender || (o.halaqah && o.halaqah.teacherGender), null, o.classStudentGender || (o.halaqah && o.halaqah.classStudentGender));
    return lex.teacher.absence;
  }

  function getWeeklyAbsenceLegend(isAr, opts) {
    if (!isAr) return "T.A. = Teacher's Absence Notice (Excused)";
    const o = opts || {};
    const lex = _getGenderLexicon(o.teacherGender || (o.halaqah && o.halaqah.teacherGender), null, o.classStudentGender || (o.halaqah && o.halaqah.classStudentGender));
    const excWord = lex.group.gender === 'female' ? 'معذورات' : 'معذور';
    return `ع.م = ${lex.teacher.absenceNotice} (${excWord})`;
  }

  function formatWeeklyAbsenceNote(dateOrNotice, isAr, opts) {
    let fromDate = '';
    let toDate = '';
    let noticeTGender = '';
    let noticeGroupGender = '';
    if (dateOrNotice && typeof dateOrNotice === 'object') {
      fromDate = cleanStr(dateOrNotice.fromDate || dateOrNotice.date);
      toDate = cleanStr(dateOrNotice.toDate || fromDate);
      noticeTGender = dateOrNotice.teacherGender || '';
      noticeGroupGender = dateOrNotice.classStudentGender || '';
    } else {
      fromDate = cleanStr(dateOrNotice);
      toDate = fromDate;
    }
    const o = opts || {};
    const lex = _getGenderLexicon(
      o.teacherGender || noticeTGender || (o.halaqah && o.halaqah.teacherGender),
      null,
      o.classStudentGender || noticeGroupGender || (o.halaqah && o.halaqah.classStudentGender)
    );
    if (toDate && fromDate && toDate > fromDate) {
      const fFmt = formatShortGregorian(fromDate, isAr) || fromDate;
      const tFmt = formatShortGregorian(toDate, isAr) || toDate;
      if (isAr) {
        return `${lex.teacher.absenceNotice} — من ${fFmt} إلى ${tFmt}: لم تُعقد الحلقة، ${lex.group.excusedFullClause}`;
      }
      return `Teacher's Absence Notice — From ${fFmt} to ${tFmt}: Sessions not held. Students are excused and not marked absent.`;
    }
    const formatted = formatShortGregorian(fromDate, isAr) || fromDate;
    if (isAr) {
      return `${lex.teacher.absenceNotice} — ${formatted}: لم تُعقد الحلقة، ${lex.group.excusedFullClause}`;
    }
    return `Teacher's Absence Notice — ${formatted}: Session not held. Students are excused and not marked absent.`;
  }

  function getDefaultAbsenceNote(lang, mode, genderOpts) {
    const g = genderOpts || {};
    const lex = _getGenderLexicon(g.teacherGender, g.substituteGender, g.classStudentGender);
    if (mode === 'self_study') {
      if (lang === 'en') {
        return 'Students are kindly requested to revise their memorized portions at home during this period. No absence will be recorded.';
      }
      const arSelf = `يُرجى من ${lex.group.students} مراجعة المحفوظ في المنزل خلال هذه الفترة، ${lex.group.excusedFullClause}`;
      if (lang === 'bilingual') {
        return arSelf + '\nStudents are kindly requested to revise their memorized portions at home during this period. No absence will be recorded.';
      }
      return arSelf;
    }
    if (mode === 'substitute') {
      if (lang === 'en') {
        return 'The class will be held as scheduled under the supervision of the substitute teacher. Normal attendance will be recorded.';
      }
      const arSub = `ستُعقد الحلقة في موعدها بإشراف ${lex.sub.def} مع تسجيل الحضور المعتاد.`;
      if (lang === 'bilingual') {
        return arSub + '\nThe class will be held as scheduled under the supervision of the substitute teacher. Normal attendance will be recorded.';
      }
      return arSub;
    }
    if (lang === 'en') {
      return 'Sessions will not be held during this period due to the teacher\'s absence. Students are excused and will not be marked absent. Please keep up daily revision at home.';
    }
    const arCancel = `تُعتذر الحلقة خلال هذه الفترة بسبب ${lex.teacher.absence}، ${lex.group.excusedFullClause} ويُرجى الاستمرار في المراجعة المنزلية.`;
    if (lang === 'bilingual') {
      return arCancel + '\nSessions will not be held during this period due to the teacher\'s absence. Students are excused and will not be marked absent.';
    }
    return arCancel;
  }

  function getModeLabel(mode, lang, genderOpts) {
    const g = genderOpts || {};
    const lex = _getGenderLexicon(g.teacherGender, g.substituteGender, g.classStudentGender);
    if (mode === 'self_study') {
      return lang === 'en' ? 'Self-Study / Home Revision' : 'مراجعة ذاتية في المنزل';
    }
    if (mode === 'substitute') {
      return lang === 'en' ? 'Substitute Teacher Assigned' : lex.sub.assignedAction;
    }
    return lang === 'en' ? 'Session Cancelled (Excused)' : `إلغاء الجلسة (${lex.group.students} ${lex.group.excused})`;
  }

  function normalizePayload(raw) {
    const p = raw || {};
    const lang = (p.lang === 'en' || p.lang === 'bilingual') ? p.lang : 'ar';
    const mode = (p.mode === 'self_study' || p.mode === 'substitute') ? p.mode : 'cancelled';
    const protectAttendance = mode === 'substitute' ? false : Boolean(p.protectAttendance !== false);
    const teacherGender = _resolveTGender(p.teacherGender);
    const substituteGender = _resolveTGender(p.substituteGender || teacherGender);
    const classStudentGender = _resolveGroupGender(p.classStudentGender, teacherGender);
    const fromDate = cleanStr(p.fromDate || p.date);
    const rawTo = cleanStr(p.toDate || fromDate);
    const toDate = (rawTo && fromDate && rawTo >= fromDate) ? rawTo : fromDate;
    const dates = (fromDate && toDate) ? (localExpandRange(fromDate, toDate) || [fromDate]) : [];
    const dayCount = dates.length || 1;
    return {
      lang,
      mode,
      protectAttendance,
      teacherGender,
      substituteGender,
      classStudentGender,
      madrasaName: cleanStr(p.madrasaName),
      className: cleanStr(p.className),
      teacherName: cleanStr(p.teacherName),
      substituteName: mode === 'substitute' ? cleanStr(p.substituteName) : '',
      date: fromDate,
      fromDate,
      toDate,
      dayCount,
      isMultiDay: Boolean(fromDate && toDate && toDate > fromDate),
      resumeDate: cleanStr(p.resumeDate),
      issueDate: cleanStr(p.issueDate) || (typeof root.localDateStr === 'function' ? root.localDateStr() : new Date().toISOString().slice(0, 10)),
      includeHijri: p.includeHijri !== false,
      note: cleanStr(p.note),
      logoUrl: cleanStr(p.logoUrl)
    };
  }

  function formatDatePeriodDisplay(p, lang) {
    if (!p.fromDate) return '';
    if (!p.isMultiDay) {
      const g = formatGregorian(p.fromDate, lang);
      const h = p.includeHijri ? formatHijri(p.fromDate, lang) : '';
      return lang === 'en'
        ? `On ${g}${h ? ' (' + h + ')' : ''}`
        : `بتاريخ ${g}${h ? ' (' + h + ')' : ''}`;
    }
    const gFrom = formatGregorian(p.fromDate, lang);
    const gTo   = formatGregorian(p.toDate, lang);
    const hFrom = p.includeHijri ? formatHijri(p.fromDate, lang) : '';
    const hTo   = p.includeHijri ? formatHijri(p.toDate, lang) : '';
    const countTxt = formatDayCount(p.dayCount, lang);
    const hijriPart = (hFrom && hTo) ? ` (${hFrom} – ${hTo})` : '';
    if (lang === 'en') {
      return `From ${gFrom} to ${gTo} (${countTxt})${hijriPart}`;
    }
    return `من ${gFrom} إلى ${gTo} (${countTxt})${hijriPart}`;
  }

  function buildOfficialAbsenceText(rawPayload) {
    const p = normalizePayload(rawPayload);
    const lines = [];

    function pushArSection() {
      const lex = _getGenderLexicon(p.teacherGender, p.substituteGender, p.classStudentGender);
      if (p.madrasaName) lines.push(p.madrasaName);
      lines.push(lex.teacher.absenceNotice);
      lines.push('────────────────────');
      lines.push('السلام عليكم ورحمة الله وبركاته،');
      lines.push('');
      if (p.className) lines.push(`الحلقة: ${p.className}`);
      if (p.teacherName) lines.push(`${lex.teacher.role}: ${p.teacherName}`);
      lines.push(`حالة الجلسة: ${getModeLabel(p.mode, 'ar', p)}`);
      if (p.mode === 'substitute' && p.substituteName) {
        lines.push(`${lex.sub.def}: ${p.substituteName}`);
      }
      if (p.fromDate) {
        lines.push(`${p.isMultiDay ? 'فترة الاعتذار' : 'التاريخ'}: ${formatDatePeriodDisplay(p, 'ar')}`);
      }
      if (p.resumeDate) {
        const rg = formatGregorian(p.resumeDate, 'ar');
        const rh = p.includeHijri ? formatHijri(p.resumeDate, 'ar') : '';
        lines.push(`${lex.teacher.returnDateLabel}: ${rg}${rh ? ' (' + rh + ')' : ''}`);
      }
      if (p.protectAttendance) {
        lines.push(`حالة الحضور: ${lex.group.excusedLine}`);
      }
      if (p.note) {
        lines.push('');
        lines.push(`ملاحظة: ${p.note}`);
      }
      lines.push('');
      if (p.issueDate) lines.push(`تاريخ الإصدار: ${formatGregorian(p.issueDate, 'ar')}`);
      lines.push(`صادر عن: ${p.teacherName || p.madrasaName || 'إدارة الحلقة'}`);
    }

    function pushEnSection() {
      if (p.madrasaName) lines.push(p.madrasaName);
      lines.push("OFFICIAL TEACHER'S ABSENCE NOTICE");
      lines.push('----------------------------------------');
      lines.push('Assalamu Alaikum wa Rahmatullahi wa Barakatuh,');
      lines.push('');
      if (p.className) lines.push(`Class / Halaqah: ${p.className}`);
      if (p.teacherName) lines.push(`Teacher: ${p.teacherName}`);
      lines.push(`Session Status: ${getModeLabel(p.mode, 'en')}`);
      if (p.mode === 'substitute' && p.substituteName) {
        lines.push(`Substitute Teacher: ${p.substituteName}`);
      }
      if (p.fromDate) {
        lines.push(`${p.isMultiDay ? 'Absence Period' : 'Date'}: ${formatDatePeriodDisplay(p, 'en')}`);
      }
      if (p.resumeDate) {
        const rg = formatGregorian(p.resumeDate, 'en');
        const rh = p.includeHijri ? formatHijri(p.resumeDate, 'en') : '';
        lines.push(`Classes Resume: ${rg}${rh ? ' (' + rh + ')' : ''}`);
      }
      if (p.protectAttendance) {
        lines.push('Attendance Status: Students are excused — no absence will be recorded.');
      }
      if (p.note) {
        lines.push('');
        lines.push(`Note: ${p.note}`);
      }
      lines.push('');
      if (p.issueDate) lines.push(`Date Issued: ${formatGregorian(p.issueDate, 'en')}`);
      lines.push(`Issued By: ${p.teacherName || p.madrasaName || 'Class Administration'}`);
    }

    if (p.lang === 'ar') {
      pushArSection();
    } else if (p.lang === 'en') {
      pushEnSection();
    } else {
      pushArSection();
      lines.push('');
      lines.push('════════════════════');
      lines.push('');
      pushEnSection();
    }

    return lines.join('\n').trim();
  }

  function renderOfficialAbsenceCardHtml(rawPayload) {
    const p = normalizePayload(rawPayload);
    const lex = _getGenderLexicon(p.teacherGender, p.substituteGender, p.classStudentGender);
    const isEn = p.lang === 'en';
    const isBi = p.lang === 'bilingual';
    const dir = isEn ? 'ltr' : 'rtl';

    const titleAr = lex.teacher.absenceNotice;
    const titleEn = "OFFICIAL TEACHER'S ABSENCE NOTICE";

    const logoBlock = p.logoUrl
      ? `<img src="${esc(p.logoUrl)}" alt="" class="hn-paper-logo-img" />`
      : `<div class="hn-paper-monogram" aria-hidden="true">
           <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#D4AF4A" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
             <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
             <path d="M9 12l2 2 4-4"/>
           </svg>
         </div>`;

    const metaRows = [];
    if (p.className) {
      metaRows.push({
        label: isBi ? 'الحلقة / Class' : (isEn ? 'Class / Halaqah' : 'الحلقة'),
        value: p.className
      });
    }
    if (p.teacherName) {
      metaRows.push({
        label: isBi ? `${lex.teacher.role} / Teacher` : (isEn ? 'Teacher' : lex.teacher.role),
        value: p.teacherName
      });
    }
    metaRows.push({
      label: isBi ? 'حالة الجلسة / Session Status' : (isEn ? 'Session Status' : 'حالة الجلسة'),
      value: isBi ? `${getModeLabel(p.mode, 'ar', p)} — ${getModeLabel(p.mode, 'en', p)}` : getModeLabel(p.mode, isEn ? 'en' : 'ar', p)
    });
    if (p.mode === 'substitute' && p.substituteName) {
      metaRows.push({
        label: isBi ? `${lex.sub.def} / Substitute` : (isEn ? 'Substitute Teacher' : lex.sub.def),
        value: p.substituteName
      });
    }
    if (p.fromDate) {
      const periodDisplay = isBi
        ? `${formatDatePeriodDisplay(p, 'ar')}\n${formatDatePeriodDisplay(p, 'en')}`
        : formatDatePeriodDisplay(p, isEn ? 'en' : 'ar');
      metaRows.push({
        label: isBi
          ? (p.isMultiDay ? 'فترة الاعتذار / Absence Period' : 'التاريخ / Date')
          : (isEn ? (p.isMultiDay ? 'Absence Period' : 'Date') : (p.isMultiDay ? 'فترة الاعتذار' : 'التاريخ')),
        value: periodDisplay
      });
    }
    if (p.resumeDate) {
      const resAr = formatGregorian(p.resumeDate, 'ar') + (p.includeHijri && formatHijri(p.resumeDate, 'ar') ? ` (${formatHijri(p.resumeDate, 'ar')})` : '');
      const resEn = formatGregorian(p.resumeDate, 'en') + (p.includeHijri && formatHijri(p.resumeDate, 'en') ? ` (${formatHijri(p.resumeDate, 'en')})` : '');
      metaRows.push({
        label: isBi ? 'استئناف الحلقة / Classes Resume' : (isEn ? 'Classes Resume' : 'استئناف الحلقة'),
        value: isBi ? `${resAr}\n${resEn}` : (isEn ? resEn : resAr)
      });
    }

    const excusedBannerHtml = p.protectAttendance
      ? `<div class="hn-paper-resume-box" style="margin-top:12px;">
           <div class="hn-paper-resume-label">${esc(isBi ? 'حماية سجل الحضور / Attendance Protection' : (isEn ? 'Attendance Protection' : 'حماية سجل الحضور'))}</div>
           <div class="hn-paper-resume-val" style="font-size:0.86rem;">
             ${esc(isBi
               ? `${lex.group.students} ${lex.group.excused} — لا يُحتسب غياب • Students are excused — not marked absent`
               : (isEn ? 'Students are excused and not marked absent.' : lex.group.excusedShort))}
           </div>
         </div>`
      : '';

    const noteHtml = p.note
      ? `<div class="hn-paper-note">
           <div class="hn-paper-note-title">${esc(isBi ? 'ملاحظة / Note' : (isEn ? 'Note' : 'ملاحظة'))}</div>
           <div class="hn-paper-note-body">${esc(p.note).replace(/\n/g, '<br>')}</div>
         </div>`
      : '';

    const issueText = isBi
      ? `تاريخ الإصدار: ${formatShortGregorian(p.issueDate, true)} | Issued: ${formatShortGregorian(p.issueDate, false)}`
      : (isEn ? `Issued: ${formatShortGregorian(p.issueDate, false)}` : `تاريخ الإصدار: ${formatShortGregorian(p.issueDate, true)}`);

    const signerText = p.teacherName || p.madrasaName || (isEn ? 'Class Administration' : 'إدارة الحلقة');

    return `
      <div class="hn-paper-card" dir="${dir}">
        <div class="hn-paper-outer-frame">
          <div class="hn-paper-inner-frame">
            <div class="hn-paper-header">
              ${logoBlock}
              ${p.madrasaName ? `<div class="hn-paper-madrasa">${esc(p.madrasaName)}</div>` : ''}
              <div class="hn-paper-title">${esc(isEn ? titleEn : titleAr)}</div>
              ${isBi ? `<div class="hn-paper-subtitle">${esc(titleEn)}</div>` : ''}
            </div>

            <div class="hn-paper-greeting">
              ${esc(isBi
                ? 'السلام عليكم ورحمة الله وبركاته — Assalamu Alaikum'
                : (isEn ? 'Assalamu Alaikum wa Rahmatullahi wa Barakatuh,' : 'السلام عليكم ورحمة الله وبركاته،'))}
            </div>

            <div class="hn-paper-meta-grid">
              ${metaRows.map(row => `
                <div class="hn-paper-meta-row">
                  <span class="hn-paper-meta-lbl">${esc(row.label)}</span>
                  <span class="hn-paper-meta-val">${esc(row.value).replace(/\n/g, '<br>')}</span>
                </div>
              `).join('')}
            </div>

            ${excusedBannerHtml}
            ${noteHtml}

            <div class="hn-paper-footer">
              <div class="hn-paper-footer-col">
                <span class="hn-paper-footer-lbl">${esc(isEn ? 'Issued By' : 'صادر عن')}</span>
                <span class="hn-paper-footer-val">${esc(signerText)}</span>
              </div>
              <div class="hn-paper-footer-col" style="text-align:end;">
                <span class="hn-paper-footer-lbl">${esc(isEn ? 'Date' : 'التاريخ')}</span>
                <span class="hn-paper-footer-val">${esc(issueText)}</span>
              </div>
            </div>
            <div class="hn-doc-meta-footer"><span>Tahfidh Tracker | Official Documentation</span><span>${esc(isEn ? 'Page 1 of 1' : 'صفحة 1 من 1')}</span></div>
          </div>
        </div>
      </div>
    `;
  }

  function wrapLines(ctx, text, maxW) {
    const paragraphs = String(text || '').split('\n');
    const out = [];
    paragraphs.forEach(para => {
      const words = para.trim().split(/\s+/).filter(Boolean);
      if (!words.length) {
        out.push('');
        return;
      }
      let cur = words[0];
      for (let i = 1; i < words.length; i++) {
        const test = cur + ' ' + words[i];
        if (ctx.measureText(test).width <= maxW) {
          cur = test;
        } else {
          out.push(cur);
          cur = words[i];
        }
      }
      out.push(cur);
    });
    return out;
  }

  function loadImgSafe(url) {
    return new Promise(resolve => {
      if (!url || typeof Image === 'undefined') { resolve(null); return; }
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = url;
    });
  }

  async function renderOfficialAbsenceCanvas(rawPayload) {
    const p = normalizePayload(rawPayload);
    if (root.TahfidhCanvasExport && typeof root.TahfidhCanvasExport.ensureFontsReady === 'function') {
      await root.TahfidhCanvasExport.ensureFontsReady('إشعار اعتذار المعلم 0123456789');
    } else if (typeof document !== 'undefined' && document.fonts && document.fonts.ready) {
      try { await document.fonts.ready; } catch (_) {}
    }

    const W = 1080;
    const isEn = p.lang === 'en';
    const isBi = p.lang === 'bilingual';
    const fontAr = '"Amiri", Georgia, serif';
    const fontEn = 'system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
    const bodyFont = isEn ? fontEn : fontAr;

    const measureCanvas = document.createElement('canvas');
    measureCanvas.width = W;
    measureCanvas.height = 100;
    const mctx = measureCanvas.getContext('2d');

    const lex = _getGenderLexicon(p.teacherGender, p.substituteGender, p.classStudentGender);
    const rows = [];
    if (p.className) rows.push({ lbl: isBi ? 'الحلقة / Class' : (isEn ? 'Class / Halaqah' : 'الحلقة'), val: p.className });
    if (p.teacherName) rows.push({ lbl: isBi ? `${lex.teacher.role} / Teacher` : (isEn ? 'Teacher' : lex.teacher.role), val: p.teacherName });
    rows.push({
      lbl: isBi ? 'حالة الجلسة / Status' : (isEn ? 'Session Status' : 'حالة الجلسة'),
      val: isBi ? `${getModeLabel(p.mode, 'ar', p)} — ${getModeLabel(p.mode, 'en', p)}` : getModeLabel(p.mode, isEn ? 'en' : 'ar', p)
    });
    if (p.mode === 'substitute' && p.substituteName) {
      rows.push({ lbl: isBi ? `${lex.sub.def} / Substitute` : (isEn ? 'Substitute Teacher' : lex.sub.def), val: p.substituteName });
    }
    if (p.fromDate) {
      rows.push({
        lbl: isBi
          ? (p.isMultiDay ? 'فترة الاعتذار / Absence Period' : 'التاريخ / Date')
          : (isEn ? (p.isMultiDay ? 'Absence Period' : 'Date') : (p.isMultiDay ? 'فترة الاعتذار' : 'التاريخ')),
        val: isBi
          ? `${formatDatePeriodDisplay(p, 'ar')}\n${formatDatePeriodDisplay(p, 'en')}`
          : formatDatePeriodDisplay(p, isEn ? 'en' : 'ar')
      });
    }
    if (p.resumeDate) {
      const resAr = formatGregorian(p.resumeDate, 'ar') + (p.includeHijri && formatHijri(p.resumeDate, 'ar') ? ` (${formatHijri(p.resumeDate, 'ar')})` : '');
      const resEn = formatGregorian(p.resumeDate, 'en') + (p.includeHijri && formatHijri(p.resumeDate, 'en') ? ` (${formatHijri(p.resumeDate, 'en')})` : '');
      rows.push({
        lbl: isBi ? 'استئناف الحلقة / Classes Resume' : (isEn ? 'Classes Resume' : 'استئناف الحلقة'),
        val: isBi ? `${resAr}\n${resEn}` : (isEn ? resEn : resAr)
      });
    }

    const boxX = 88, boxW = W - 176;
    const innerTextW = boxW - 56;
    mctx.font = `700 25px ${bodyFont}`;
    let rowsHeight = 0;
    rows.forEach(r => {
      r._lines = wrapLines(mctx, r.val, innerTextW);
      rowsHeight += Math.max(78, 42 + r._lines.length * 36) + 12;
    });

    mctx.font = `400 26px ${bodyFont}`;
    const noteLines = p.note ? wrapLines(mctx, p.note, innerTextW) : [];
    const noteHeight = noteLines.length ? (76 + noteLines.length * 38) : 0;
    const excusedHeight = p.protectAttendance ? 124 : 0;

    const H = Math.max(1350, Math.ceil(480 + rowsHeight + excusedHeight + noteHeight + 210));

    let canvas;
    let ctx;
    if (root.TahfidhCanvasExport && typeof root.TahfidhCanvasExport.createHiResCanvas === 'function') {
      const created = root.TahfidhCanvasExport.createHiResCanvas(W, H, 2);
      canvas = created.canvas;
      ctx = created.ctx;
    } else {
      const scale = 2;
      canvas = document.createElement('canvas');
      canvas.width = W * scale;
      canvas.height = H * scale;
      ctx = canvas.getContext('2d');
      ctx.scale(scale, scale);
      ctx.imageSmoothingEnabled = true;
      if ('imageSmoothingQuality' in ctx) ctx.imageSmoothingQuality = 'high';
    }

    // Pure White Corporate Surface (#FFFFFF)
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, W, H);

    // Single Hairline Corporate Frame (#DCE2E8) — zero double borders
    ctx.strokeStyle = '#DCE2E8';
    ctx.lineWidth = 2;
    ctx.strokeRect(42, 42, W - 84, H - 84);

    // Solid Deep Navy Header Band (#132B47) + Thin Single Gold Accent Rule (#D4AF4A)
    const hdrX = 43, hdrY = 43, hdrW = W - 86, hdrH = 264;
    ctx.fillStyle = '#132B47';
    ctx.fillRect(hdrX, hdrY, hdrW, hdrH);
    ctx.fillStyle = '#D4AF4A';
    ctx.fillRect(hdrX, hdrY + hdrH - 3, hdrW, 3);

    const logoImg = await loadImgSafe(p.logoUrl);
    let cy = hdrY + 34;
    if (logoImg) {
      const sz = 76;
      ctx.save();
      ctx.beginPath();
      ctx.arc(W / 2, cy + sz / 2, sz / 2, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(logoImg, W / 2 - sz / 2, cy, sz, sz);
      ctx.restore();
      ctx.strokeStyle = '#D4AF4A';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(W / 2, cy + sz / 2, sz / 2, 0, Math.PI * 2);
      ctx.stroke();
      cy += sz + 22;
    } else {
      ctx.strokeStyle = '#D4AF4A';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(W / 2, cy + 32, 32, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#D4AF4A';
      ctx.font = `700 26px ${fontAr}`;
      ctx.textAlign = 'center';
      ctx.fillText(isEn ? 'TT' : 'ت', W / 2, cy + 41);
      cy += 82;
    }

    ctx.textAlign = 'center';
    ctx.direction = isEn ? 'ltr' : 'rtl';
    if (p.madrasaName) {
      ctx.fillStyle = '#E8D59E';
      ctx.font = `700 26px ${bodyFont}`;
      ctx.fillText(p.madrasaName, W / 2, cy + 16);
      cy += 42;
    }

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 40px ${bodyFont}`;
    ctx.fillText(isEn ? "OFFICIAL TEACHER'S ABSENCE NOTICE" : lex.teacher.absenceNotice, W / 2, cy + 28);
    if (isBi) {
      ctx.fillStyle = '#D4AF4A';
      ctx.font = `700 22px ${fontEn}`;
      ctx.direction = 'ltr';
      ctx.fillText("OFFICIAL TEACHER'S ABSENCE NOTICE", W / 2, cy + 64);
    }

    let y = hdrY + hdrH + 50;
    ctx.direction = isEn ? 'ltr' : 'rtl';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#132B47';
    ctx.font = `700 25px ${bodyFont}`;
    ctx.fillText(
      isBi
        ? 'السلام عليكم ورحمة الله وبركاته — Assalamu Alaikum'
        : (isEn ? 'Assalamu Alaikum wa Rahmatullahi wa Barakatuh,' : 'السلام عليكم ورحمة الله وبركاته،'),
      W / 2,
      y
    );
    y += 40;

    // Metadata Card Rows (Pure #FFFFFF + #DCE2E8 hairline border)
    rows.forEach(r => {
      const rh = Math.max(78, 42 + r._lines.length * 36);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(boxX, y, boxW, rh);
      ctx.strokeStyle = '#DCE2E8';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(boxX, y, boxW, rh);

      const isRtlRow = !isEn;
      ctx.direction = isRtlRow ? 'rtl' : 'ltr';
      ctx.textAlign = isRtlRow ? 'right' : 'left';
      ctx.fillStyle = '#5B6675';
      ctx.font = `700 21px ${bodyFont}`;
      ctx.fillText(r.lbl, isRtlRow ? (boxX + boxW - 24) : (boxX + 24), y + 30);

      ctx.fillStyle = '#1F2933';
      ctx.font = `700 25px ${bodyFont}`;
      r._lines.forEach((ln, idx) => {
        ctx.fillText(ln, isRtlRow ? (boxX + boxW - 24) : (boxX + 24), y + 62 + idx * 36);
      });
      y += rh + 12;
    });

    if (p.protectAttendance) {
      y += 6;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(boxX, y, boxW, 102);
      ctx.strokeStyle = '#DCE2E8';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(boxX, y, boxW, 102);
      ctx.fillStyle = '#132B47';
      ctx.fillRect(isEn ? boxX : (boxX + boxW - 4), y, 4, 102);

      ctx.textAlign = 'center';
      ctx.direction = isEn ? 'ltr' : 'rtl';
      ctx.fillStyle = '#5B6675';
      ctx.font = `700 21px ${bodyFont}`;
      ctx.fillText(
        isBi ? 'حماية سجل الحضور / Attendance Protection' : (isEn ? 'Attendance Protection' : 'حماية سجل الحضور'),
        W / 2,
        y + 34
      );
      ctx.fillStyle = '#132B47';
      ctx.font = `700 24px ${bodyFont}`;
      ctx.fillText(
        isBi
          ? `${lex.group.students} ${lex.group.excused} — لا يُحتسب غياب • Students are excused (not absent)`
          : (isEn ? 'Students are excused and not marked absent.' : lex.group.excusedShort),
        W / 2,
        y + 74
      );
      y += 118;
    }

    if (noteLines.length) {
      y += 6;
      const nh = 68 + noteLines.length * 38;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(boxX, y, boxW, nh);
      ctx.strokeStyle = '#DCE2E8';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(boxX, y, boxW, nh);
      ctx.fillStyle = '#D4AF4A';
      ctx.fillRect(isEn ? boxX : (boxX + boxW - 4), y, 4, nh);

      const isRtlNote = !isEn;
      ctx.direction = isRtlNote ? 'rtl' : 'ltr';
      ctx.textAlign = isRtlNote ? 'right' : 'left';
      ctx.fillStyle = '#132B47';
      ctx.font = `700 21px ${bodyFont}`;
      ctx.fillText(isBi ? 'ملاحظة / Note' : (isEn ? 'Note' : 'ملاحظة'), isRtlNote ? (boxX + boxW - 24) : (boxX + 24), y + 32);

      ctx.fillStyle = '#1F2933';
      ctx.font = `400 25px ${bodyFont}`;
      noteLines.forEach((ln, i) => {
        ctx.fillText(ln, isRtlNote ? (boxX + boxW - 24) : (boxX + 24), y + 68 + i * 38);
      });
    }

    // Typed Attribution Strip (Issued By + Issue Date — zero drawn signature graphics)
    const footY = H - 196;
    ctx.strokeStyle = '#DCE2E8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(boxX, footY);
    ctx.lineTo(boxX + boxW, footY);
    ctx.stroke();

    const signer = p.teacherName || p.madrasaName || (isEn ? 'Class Administration' : 'إدارة الحلقة');
    const issueTxt = formatShortGregorian(p.issueDate, !isEn);

    ctx.direction = isEn ? 'ltr' : 'rtl';
    ctx.fillStyle = '#5B6675';
    ctx.font = `700 20px ${bodyFont}`;
    ctx.textAlign = isEn ? 'left' : 'right';
    ctx.fillText(isEn ? 'Issued By' : 'صادر عن', isEn ? boxX : (boxX + boxW), footY + 34);
    ctx.fillStyle = '#132B47';
    ctx.font = `700 25px ${bodyFont}`;
    ctx.fillText(signer, isEn ? boxX : (boxX + boxW), footY + 68);

    ctx.textAlign = isEn ? 'right' : 'left';
    ctx.fillStyle = '#5B6675';
    ctx.font = `700 20px ${bodyFont}`;
    ctx.fillText(isEn ? 'Date Issued' : 'تاريخ الإصدار', isEn ? (boxX + boxW) : boxX, footY + 34);
    ctx.fillStyle = '#132B47';
    ctx.font = `700 24px ${bodyFont}`;
    ctx.fillText(issueTxt, isEn ? (boxX + boxW) : boxX, footY + 68);

    // Official Documentation Footer
    const metaY = H - 92;
    ctx.strokeStyle = '#DCE2E8';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(boxX, metaY);
    ctx.lineTo(boxX + boxW, metaY);
    ctx.stroke();

    ctx.direction = 'ltr';
    ctx.fillStyle = '#5B6675';
    ctx.font = `600 16px ${fontEn}`;
    ctx.textAlign = 'left';
    ctx.fillText('Tahfidh Tracker | Official Documentation', boxX, metaY + 26);
    ctx.textAlign = 'right';
    ctx.fillText((p.issueDate || '') + '  •  Page 1 of 1', boxX + boxW, metaY + 26);

    return canvas;
  }

  function canvasToBlob(canvas) {
    if (root.TahfidhCanvasExport && typeof root.TahfidhCanvasExport.canvasToPngBlob === 'function') {
      return root.TahfidhCanvasExport.canvasToPngBlob(canvas);
    }
    return new Promise((resolve, reject) => {
      canvas.toBlob(blob => {
        if (blob) resolve(blob);
        else reject(new Error('Failed to export PNG blob'));
      }, 'image/png');
    });
  }

  function triggerBlobDownload(blob, filename) {
    if (root.TahfidhCanvasExport && typeof root.TahfidhCanvasExport.triggerBlobDownload === 'function') {
      root.TahfidhCanvasExport.triggerBlobDownload(blob, filename);
      return;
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
  }

  function supportsCopyImage() {
    return Boolean(
      typeof navigator !== 'undefined' &&
      navigator.clipboard &&
      typeof navigator.clipboard.write === 'function' &&
      typeof root.ClipboardItem === 'function'
    );
  }

  async function shareAbsenceText(payload) {
    const text = buildOfficialAbsenceText(payload);
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: payload && payload.lang === 'en' ? "Teacher's Absence Notice" : 'إشعار اعتذار المعلم', text });
        return { ok: true, method: 'share' };
      } catch (err) {
        if (err && err.name === 'AbortError') return { ok: false, method: 'aborted' };
      }
    }
    if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return { ok: true, method: 'clipboard' };
    }
    return { ok: false, method: 'unsupported', text };
  }

  async function shareAbsencePicture(payload) {
    const canvas = await renderOfficialAbsenceCanvas(payload);
    const blob = await canvasToBlob(canvas);
    const filename = buildAbsenceFilename(payload);
    const file = new File([blob], filename, { type: 'image/png' });

    if (typeof navigator !== 'undefined' && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({
          title: payload && payload.lang === 'en' ? "Teacher's Absence Notice" : 'إشعار اعتذار المعلم',
          files: [file]
        });
        return { ok: true, method: 'share-file', filename };
      } catch (err) {
        if (err && err.name === 'AbortError') return { ok: false, method: 'aborted' };
      }
    }
    triggerBlobDownload(blob, filename);
    return { ok: true, method: 'download-fallback', filename };
  }

  async function downloadAbsencePng(payload) {
    const canvas = await renderOfficialAbsenceCanvas(payload);
    const blob = await canvasToBlob(canvas);
    const filename = buildAbsenceFilename(payload);
    triggerBlobDownload(blob, filename);
    return { ok: true, filename };
  }

  async function copyAbsenceImageToClipboard(payload) {
    if (!supportsCopyImage()) return { ok: false, reason: 'unsupported' };
    const canvas = await renderOfficialAbsenceCanvas(payload);
    const blob = await canvasToBlob(canvas);
    await navigator.clipboard.write([new root.ClipboardItem({ 'image/png': blob })]);
    return { ok: true };
  }

  // ── Shared Dynamic Modal Composer (reused on BOTH class.html & class-settings.html) ──
  async function resolveLogoForClass(halaqah) {
    const prof = typeof root.getMadrasaProfile === 'function' ? root.getMadrasaProfile() : { name: '', logo: '' };
    const candidates = [prof.logo, halaqah && halaqah.teacherPhoto].filter(Boolean);
    for (let i = 0; i < candidates.length; i++) {
      const src = candidates[i];
      if (typeof root.TahfidhPhotoStore !== 'undefined' && root.TahfidhPhotoStore && root.TahfidhPhotoStore.isIdbRef(src)) {
        const resolved = await root.TahfidhPhotoStore.getPhoto(src).catch(() => '');
        if (resolved) return resolved;
      } else if (typeof root.safePhotoUrl === 'function') {
        const safe = root.safePhotoUrl(src);
        if (safe) return safe;
      }
    }
    return '';
  }

  async function openComposerModal(classId, options) {
    if (typeof document === 'undefined' || !document.body) return null;
    const opts = options || {};
    const halaqah = typeof root.getHalaqahById === 'function' ? root.getHalaqahById(classId) : null;
    if (!halaqah) return null;

    const isArUI = typeof root.getLang === 'function' ? root.getLang() !== 'en' : true;
    const tt = (k, fb) => (typeof root.t === 'function' ? root.t(k) : fb);
    const ic = (name, sz) => (typeof root.ttIcon === 'function' ? root.ttIcon(name, { size: sz || 16 }) : '');
    const todayLocal = typeof root.getNowInTimezone === 'function'
      ? root.getNowInTimezone(halaqah.timezone).dateStr
      : (typeof root.localDateStr === 'function' ? root.localDateStr() : new Date().toISOString().slice(0, 10));

    const notice = opts.notice || null;
    const initFrom = (notice && (notice.fromDate || notice.date)) || opts.prefillDate || todayLocal;
    const initTo   = (notice && (notice.toDate || notice.fromDate || notice.date)) || initFrom;
    const initMode = (notice && notice.mode) || 'cancelled';
    const initResume = (notice && notice.resumeDate) || computeDefaultResumeDate(halaqah, initTo);
    const logoUrl = await resolveLogoForClass(halaqah);

    const existingModal = document.getElementById('sharedTeacherAbsenceModal');
    if (existingModal) existingModal.remove();

    const initTeacherGender = _resolveTGender(notice && notice.teacherGender, halaqah);
    const initSubGender = _resolveTGender((notice && notice.substituteGender) || initTeacherGender);
    const initGroupGender = _resolveGroupGender(notice && notice.classStudentGender, initTeacherGender, halaqah);
    const initLex = _getGenderLexicon(initTeacherGender, initSubGender, initGroupGender);

    const state = {
      lang: (notice && notice.lang) || (isArUI ? 'ar' : 'en'),
      teacherGender: initTeacherGender,
      substituteGender: initSubGender,
      classStudentGender: initGroupGender,
      previewMode: 'card',
      userEditedNote: Boolean(notice && notice.note),
      userEditedResume: Boolean(notice && notice.resumeDate),
      logoUrl
    };

    const modal = document.createElement('div');
    modal.id = 'sharedTeacherAbsenceModal';
    modal.className = 'tt-modal show';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.innerHTML = `
      <div class="tt-modal-box hn-composer-modal-box">
        <div class="tt-modal-header hn-composer-header">
          <div class="tt-modal-title tt-icon-inline">
            <span style="color:var(--color-secondary); display:inline-flex;">${ic('shield', 19)}</span>
            <span>${esc(tt('teacherAbsenceComposerTitle', isArUI ? 'إشعار اعتذار المعلم' : "Teacher's Absence Notice"))}</span>
          </div>
          <button type="button" class="tt-icon-btn hn-close-btn" data-stan-close aria-label="Close" title="Close">${ic('x', 18)}</button>
        </div>

        <div class="hn-composer-scroll">
          <div class="hn-composer-grid">
            <div class="hn-composer-controls">
              <input type="hidden" id="stanEditingId" value="${esc(notice ? notice.id : '')}" />

              <div class="hn-control-group">
                <label class="form-label">${esc(tt('noticeLanguageLabel', isArUI ? 'لغة الإشعار' : 'Notice Language'))}</label>
                <div class="hn-seg-control" id="stanLangGroup" role="tablist">
                  <button type="button" class="hn-seg-btn" data-stan-lang="ar" role="tab">العربية</button>
                  <button type="button" class="hn-seg-btn" data-stan-lang="en" role="tab">English</button>
                  <button type="button" class="hn-seg-btn" data-stan-lang="bilingual" role="tab">${esc(tt('noticeLangBilingual', isArUI ? 'عربي + إنجليزي' : 'Bilingual'))}</button>
                </div>
              </div>

              <div class="hn-control-group">
                <label class="form-label">${esc(tt('teacherGenderPrefLabel', isArUI ? 'صيغة الخطاب' : 'Teacher Gender'))}</label>
                <div class="hn-seg-control" id="stanTeacherGenderGroup" role="tablist">
                  <button type="button" class="hn-seg-btn" data-stan-tgender="male" role="tab" style="min-height:44px;">${esc(tt('genderMaleBtn', isArUI ? 'ذكر (المعلم)' : 'Male'))}</button>
                  <button type="button" class="hn-seg-btn" data-stan-tgender="female" role="tab" style="min-height:44px;">${esc(tt('genderFemaleBtn', isArUI ? 'أنثى (المعلمة)' : 'Female'))}</button>
                </div>
              </div>

              <!-- Side-by-Side From Date & To Date Range Pickers -->
              <div class="tan-date-range-grid">
                <div class="form-group" style="margin-bottom:0;">
                  <label class="form-label" for="stanFromDate">${esc(tt('teacherAbsenceFromDateLabel', isArUI ? 'من تاريخ (أول يوم غياب)' : 'From Date (First Day Missed)'))}</label>
                  <input id="stanFromDate" type="date" class="form-input" style="min-height:44px;" value="${esc(initFrom)}" />
                </div>
                <div class="form-group" style="margin-bottom:0;">
                  <label class="form-label" for="stanToDate">${esc(tt('teacherAbsenceToDateLabel', isArUI ? 'إلى تاريخ (آخر يوم غياب)' : 'To Date (Last Day Missed)'))}</label>
                  <input id="stanToDate" type="date" class="form-input" style="min-height:44px;" value="${esc(initTo)}" />
                </div>
              </div>

              <!-- Live Day-Count + Gregorian/Hijri Summary -->
              <div id="stanRangeSummary" class="tan-range-summary"></div>
              <div id="stanRangeError" class="tan-error-box" style="display:none;" role="alert"></div>

              <div class="grid-2" style="margin-top:10px;">
                <div class="form-group">
                  <label class="form-label" for="stanMode">${esc(tt('teacherAbsenceModeLabel', isArUI ? 'حالة الجلسة' : 'Session Status'))}</label>
                  <select id="stanMode" class="form-input form-select" style="min-height:44px;">
                    <option value="cancelled"${initMode === 'cancelled' ? ' selected' : ''}>${esc(tt('teacherAbsenceModeCancelled', isArUI ? 'إلغاء الجلسة' : 'Session Cancelled'))}</option>
                    <option value="self_study"${initMode === 'self_study' ? ' selected' : ''}>${esc(tt('teacherAbsenceModeSelfStudy', isArUI ? 'مراجعة ذاتية' : 'Self-Study / Revision'))}</option>
                    <option value="substitute"${initMode === 'substitute' ? ' selected' : ''}>${esc(tt('teacherAbsenceModeSubstitute', isArUI ? 'تعيين معلم بديل' : 'Substitute Teacher Assigned'))}</option>
                  </select>
                </div>
                <div class="form-group">
                  <label class="form-label" for="stanResumeDate">${esc(tt('teacherAbsenceResumeDateLabel', isArUI ? 'تاريخ عودة المعلم / استئناف الحلقة' : 'Classes Resume Date'))}</label>
                  <input id="stanResumeDate" type="date" class="form-input" style="min-height:44px;" value="${esc(initResume)}" />
                </div>
              </div>

              <div class="form-group" id="stanSubstituteWrap" style="display:${initMode === 'substitute' ? '' : 'none'};">
                <label class="form-label" id="stanSubstituteNameLbl" for="stanSubstituteName">${esc(isArUI ? initLex.sub.nameLabel : 'Substitute Teacher Name')}</label>
                <input id="stanSubstituteName" type="text" class="form-input" style="min-height:44px;" value="${esc((notice && notice.substituteName) || '')}" placeholder="${esc(isArUI ? initLex.sub.namePlaceholder : 'Enter substitute teacher name')}" />
                <div class="hn-seg-control" id="stanSubGenderGroup" role="tablist" style="margin-top:6px;">
                  <button type="button" class="hn-seg-btn" data-stan-sgender="male" role="tab" style="min-height:40px;">${esc(isArUI ? 'معلم بديل' : 'Male Substitute')}</button>
                  <button type="button" class="hn-seg-btn" data-stan-sgender="female" role="tab" style="min-height:40px;">${esc(isArUI ? 'معلمة بديلة' : 'Female Substitute')}</button>
                </div>
              </div>

              <div id="stanProtectBox" class="tan-protect-box" style="display:${initMode === 'substitute' ? 'none' : ''};">
                <label class="tan-protect-label" for="stanProtectToggle">
                  <input id="stanProtectToggle" type="checkbox"${(!notice || notice.protectAttendance) && initMode !== 'substitute' ? ' checked' : ''} />
                  <span>${esc(tt('teacherAbsenceProtectToggle', isArUI ? 'عدم احتساب الطلاب غائبين (معذورون — إشعار اعتذار المعلم)' : "Do not mark students absent (excused — Teacher's Absence Notice)"))}</span>
                </label>
                <div class="tan-protect-hint">${esc(tt('teacherAbsenceProtectHint', ''))}</div>
              </div>

              <div id="stanSubstituteHintBox" class="tan-sub-hint-box" style="display:${initMode === 'substitute' ? 'flex' : 'none'};">
                <span style="flex-shrink:0;">${ic('info', 16)}</span>
                <span>${esc(tt('teacherAbsenceSubAttHint', ''))}</span>
              </div>

              <div id="stanExistingWarnBox" class="tan-warn-box" style="display:none;" role="alert">
                <span style="flex-shrink:0; margin-top:2px;">${ic('alert-triangle', 17)}</span>
                <div id="stanExistingWarnText" style="flex:1;"></div>
              </div>

              <label class="hn-hijri-check-row" for="stanIncludeHijri">
                <input id="stanIncludeHijri" type="checkbox" checked />
                <span>${esc(tt('noticeIncludeHijriLabel', isArUI ? 'إظهار التاريخ الهجري بجانب الميلادي' : 'Include Hijri date alongside Gregorian'))}</span>
              </label>

              <div class="form-group" style="margin-bottom:10px;">
                <label class="form-label" for="stanNote">${esc(tt('noticeFormalNoteLabel', isArUI ? 'ملاحظة رسمية (اختياري)' : 'Formal Note (optional)'))}</label>
                <textarea id="stanNote" class="form-input" rows="3">${esc((notice && notice.note) || getDefaultAbsenceNote(state.lang, initMode, state))}</textarea>
              </div>

              <div style="display:flex; gap:8px; flex-wrap:wrap;">
                <button type="button" id="stanSaveBtn" class="btn btn-success hn-action-btn" style="flex:1; min-height:44px;">
                  ${ic('check-circle', 16)}<span>${esc(tt('saveTeacherAbsenceBtn', isArUI ? 'حفظ الإشعار وتطبيق الحماية' : 'Save Notice & Apply Protection'))}</span>
                </button>
                <button type="button" id="stanDeleteBtn" class="btn btn-danger-soft hn-action-btn" style="min-height:44px; display:${notice ? 'inline-flex' : 'none'};">
                  ${ic('trash', 16)}<span>${esc(tt('undoTeacherAbsenceBtn', isArUI ? 'حذف وإلغاء الحماية' : 'Delete & Undo Protection'))}</span>
                </button>
              </div>
            </div>

            <div class="hn-composer-preview-col">
              <div class="hn-preview-bar">
                <span class="form-label" style="margin:0;">${esc(tt('noticePreviewLabel', isArUI ? 'معاينة الإشعار' : 'Live Preview'))}</span>
                <div class="hn-seg-control hn-seg-compact" id="stanPreviewModeGroup" role="tablist">
                  <button type="button" class="hn-seg-btn active" data-stan-preview="card" role="tab">${ic('image', 14)}<span>${esc(tt('noticeFormatCard', isArUI ? 'بطاقة (صورة)' : 'Official Card'))}</span></button>
                  <button type="button" class="hn-seg-btn" data-stan-preview="text" role="tab">${ic('message', 14)}<span>${esc(tt('noticeFormatText', isArUI ? 'رسالة نصية' : 'Text Message'))}</span></button>
                </div>
              </div>
              <div id="stanCardPreviewWrap" class="hn-preview-stage"></div>
              <pre id="stanTextPreviewWrap" class="hn-text-preview" style="display:none;"></pre>
            </div>
          </div>
        </div>

        <div class="hn-delivery-bar">
          <button type="button" id="stanSharePicBtn" class="btn btn-primary hn-action-btn hn-action-primary">${ic('share', 16)}<span>${esc(tt('noticeSharePicture', isArUI ? 'مشاركة كصورة' : 'Share Picture'))}</span></button>
          <button type="button" id="stanDownloadPngBtn" class="btn btn-secondary hn-action-btn">${ic('download', 16)}<span>${esc(tt('noticeDownloadPng', isArUI ? 'تحميل PNG' : 'Download PNG'))}</span></button>
          <button type="button" id="stanCopyImgBtn" class="btn btn-secondary hn-action-btn" style="display:${supportsCopyImage() ? 'inline-flex' : 'none'};">${ic('image', 16)}<span>${esc(tt('noticeCopyImage', isArUI ? 'نسخ الصورة' : 'Copy Image'))}</span></button>
          <button type="button" id="stanShareTextBtn" class="btn btn-secondary hn-action-btn">${ic('send', 16)}<span>${esc(tt('noticeShareText', isArUI ? 'مشاركة النص' : 'Share Text'))}</span></button>
          <button type="button" id="stanCopyTextBtn" class="btn btn-secondary hn-action-btn">${ic('copy', 16)}<span>${esc(tt('noticeCopyMessage', isArUI ? 'نسخ الرسالة' : 'Copy Message'))}</span></button>
          <div class="tt-image-quality-tip" style="flex-basis:100%; margin-top:2px;">${esc(tt('imageQualityTip', isArUI ? 'للطباعة أو الإرسال بدون ضغط في واتساب/تيليجرام، حمّل صورة PNG وأرسلها كملف/مستند.' : 'For print or zero compression on WhatsApp/Telegram, download the PNG and send it as a File/Document.'))}</div>
        </div>
      </div>
    `;

    document.body.appendChild(modal);

    const q = sel => modal.querySelector(sel);
    const close = () => { modal.remove(); };

    function readPayload() {
      const clsNow = typeof root.getHalaqahById === 'function' ? root.getHalaqahById(classId) : halaqah;
      const prof = typeof root.getMadrasaProfile === 'function' ? root.getMadrasaProfile() : { name: '' };
      const mode = q('#stanMode').value;
      const fromDate = q('#stanFromDate').value;
      const toDate = q('#stanToDate').value || fromDate;
      return {
        id: q('#stanEditingId').value.trim(),
        lang: state.lang,
        mode,
        teacherGender: state.teacherGender,
        substituteGender: state.substituteGender,
        classStudentGender: state.classStudentGender,
        protectAttendance: mode === 'substitute' ? false : Boolean(q('#stanProtectToggle').checked),
        madrasaName: (clsNow && clsNow.madrasaName) || prof.name || '',
        className: (clsNow && clsNow.name) || '',
        teacherName: (clsNow && clsNow.teacher) || '',
        substituteName: q('#stanSubstituteName').value.trim(),
        date: fromDate,
        fromDate,
        toDate,
        resumeDate: q('#stanResumeDate').value.trim(),
        includeHijri: q('#stanIncludeHijri').checked,
        note: q('#stanNote').value.trim(),
        logoUrl: state.logoUrl
      };
    }

    function validateRange() {
      const fromDate = q('#stanFromDate').value;
      const toDate = q('#stanToDate').value;
      const errEl = q('#stanRangeError');
      if (!fromDate || !toDate) {
        errEl.textContent = isArUI ? 'يرجى تحديد تاريخ البداية والنهاية.' : 'Please choose both From Date and To Date.';
        errEl.style.display = 'block';
        return false;
      }
      if (toDate < fromDate) {
        errEl.textContent = isArUI ? 'تاريخ النهاية لا يمكن أن يكون قبل تاريخ البداية.' : 'To Date cannot be earlier than From Date.';
        errEl.style.display = 'block';
        return false;
      }
      errEl.style.display = 'none';
      return true;
    }

    function syncUI() {
      const mode = q('#stanMode').value;
      q('#stanSubstituteWrap').style.display = mode === 'substitute' ? '' : 'none';
      q('#stanProtectBox').style.display = mode === 'substitute' ? 'none' : '';
      q('#stanSubstituteHintBox').style.display = mode === 'substitute' ? 'flex' : 'none';
      if (mode === 'substitute') q('#stanProtectToggle').checked = false;

      const valid = validateRange();
      const payload = readPayload();

      // Live day-count + Gregorian/Hijri summary beneath date pickers
      const sumEl = q('#stanRangeSummary');
      if (valid) {
        const dates = localExpandRange(payload.fromDate, payload.toDate) || [payload.fromDate];
        const cntLabel = formatDayCount(dates.length, isArUI ? 'ar' : 'en');
        const gSummary = dates.length > 1
          ? `${formatShortGregorian(payload.fromDate, isArUI)} → ${formatShortGregorian(payload.toDate, isArUI)}`
          : formatShortGregorian(payload.fromDate, isArUI);
        const hFrom = payload.includeHijri ? formatHijri(payload.fromDate, isArUI ? 'ar' : 'en') : '';
        const hTo   = payload.includeHijri && dates.length > 1 ? formatHijri(payload.toDate, isArUI ? 'ar' : 'en') : '';
        const hSummary = hFrom ? (hTo && hTo !== hFrom ? ` · ${hFrom} – ${hTo}` : ` · ${hFrom}`) : '';
        sumEl.innerHTML = `<strong>${esc(cntLabel)}</strong> — ${esc(gSummary)}${esc(hSummary)}`;
        sumEl.style.display = 'block';
      } else {
        sumEl.style.display = 'none';
      }

      // Existing records inline warning listing exact dates
      const warnBox = q('#stanExistingWarnBox');
      const warnTxt = q('#stanExistingWarnText');
      if (valid && payload.protectAttendance && typeof root.getExistingRecordsForDateRange === 'function') {
        const info = root.getExistingRecordsForDateRange(classId, payload.fromDate, payload.toDate, payload.id);
        if (info.count > 0) {
          const dList = info.datesWithRecords.map(d => formatShortGregorian(d, isArUI)).join(isArUI ? '، ' : ', ');
          warnTxt.textContent = isArUI
            ? `تنبيه: توجد ${info.count} سجلات حضور/تلاوة محفوظة في التواريخ: (${dList}). سيتم الحفاظ على السجلات الموجودة وعدم استبدالها تلقائياً.`
            : `Note: ${info.count} existing student record(s) found on: ${dList}. Existing records will be preserved unless you confirm otherwise.`;
          warnBox.style.display = 'flex';
        } else {
          warnBox.style.display = 'none';
        }
      } else {
        warnBox.style.display = 'none';
      }

      if (valid) {
        q('#stanCardPreviewWrap').innerHTML = renderOfficialAbsenceCardHtml(payload);
        q('#stanCardPreviewWrap').style.display = state.previewMode === 'card' ? 'block' : 'none';
        q('#stanTextPreviewWrap').textContent = buildOfficialAbsenceText(payload);
        q('#stanTextPreviewWrap').setAttribute('dir', payload.lang === 'en' ? 'ltr' : 'rtl');
        q('#stanTextPreviewWrap').style.display = state.previewMode === 'text' ? 'block' : 'none';
      }

      modal.querySelectorAll('#stanLangGroup [data-stan-lang]').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.stanLang === state.lang);
      });
      modal.querySelectorAll('#stanTeacherGenderGroup [data-stan-tgender]').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.stanTgender === state.teacherGender);
      });
      modal.querySelectorAll('#stanSubGenderGroup [data-stan-sgender]').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.stanSgender === state.substituteGender);
      });
      modal.querySelectorAll('#stanPreviewModeGroup [data-stan-preview]').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.stanPreview === state.previewMode);
      });
      if (isArUI) {
        const curLex = _getGenderLexicon(state.teacherGender, state.substituteGender, state.classStudentGender);
        const subLbl = q('#stanSubstituteNameLbl');
        if (subLbl) subLbl.textContent = curLex.sub.nameLabel;
        const subInp = q('#stanSubstituteName');
        if (subInp) subInp.placeholder = curLex.sub.namePlaceholder;
      }
    }

    async function persistNotice(showToastFlag) {
      if (!validateRange()) {
        if (typeof root.showToast === 'function') {
          root.showToast(isArUI ? 'يرجى تصحيح نطاق التاريخ أولاً' : 'Please fix the date range first', 'warn');
        }
        return null;
      }
      const payload = readPayload();
      if (payload.protectAttendance && typeof root.getExistingRecordsForDateRange === 'function') {
        const info = root.getExistingRecordsForDateRange(classId, payload.fromDate, payload.toDate, payload.id);
        if (info.count > 0 && typeof root.showConfirm === 'function') {
          const dList = info.datesWithRecords.map(d => formatShortGregorian(d, isArUI)).join(isArUI ? '، ' : ', ');
          const ok = await root.showConfirm(
            isArUI
              ? `توجد ${info.count} سجلات محفوظة في (${dList}). سيتم الإبقاء على السجلات الموجودة دون تعديل وعذر بقية الطلاب/الأيام فقط. متابعة؟`
              : `${info.count} student record(s) already exist on (${dList}). Existing records will be kept untouched and only remaining dates/students will be excused. Continue?`,
            {
              title: isArUI ? 'حماية السجلات الموجودة' : 'Existing Records Found',
              confirmText: isArUI ? 'حفظ مع الإبقاء على السجلات' : 'Save & Keep Existing',
              cancelText: isArUI ? 'إلغاء' : 'Cancel'
            }
          );
          if (!ok) return null;
        }
      }

      const res = root.saveTeacherAbsenceNotice(classId, payload, { existingStrategy: 'skip' });
      if (!res || !res.ok) {
        if (typeof root.showToast === 'function') {
          root.showToast(isArUI ? 'تعذّر حفظ إشعار الاعتذار' : 'Could not save absence notice', 'error');
        }
        return null;
      }
      q('#stanEditingId').value = res.notice.id;
      q('#stanDeleteBtn').style.display = 'inline-flex';
      syncUI();
      if (typeof opts.onSaved === 'function') opts.onSaved(res);
      if (showToastFlag && typeof root.showToast === 'function') {
        const dayTxt = formatDayCount(res.notice.dayCount, isArUI ? 'ar' : 'en');
        const msg = res.notice.protectAttendance
          ? (isArUI
              ? `تم حفظ إشعار الاعتذار (${dayTxt}) وحماية سجل الحضور`
              : `Absence notice saved (${dayTxt}) — attendance protected`)
          : (isArUI ? 'تم حفظ الإشعار مع إبقاء تسجيل الحضور المعتاد' : 'Notice saved with normal attendance taking');
        root.showToast(msg, 'ok', 4000);
      }
      return res;
    }

    // Event wiring
    modal.addEventListener('click', e => {
      if (e.target === modal || e.target.closest('[data-stan-close]')) {
        close();
      }
    });

    q('#stanLangGroup').addEventListener('click', e => {
      const btn = e.target.closest('[data-stan-lang]');
      if (!btn) return;
      state.lang = btn.dataset.stanLang;
      if (!state.userEditedNote) {
        q('#stanNote').value = getDefaultAbsenceNote(state.lang, q('#stanMode').value);
      }
      syncUI();
    });

    q('#stanPreviewModeGroup').addEventListener('click', e => {
      const btn = e.target.closest('[data-stan-preview]');
      if (!btn) return;
      state.previewMode = btn.dataset.stanPreview;
      syncUI();
    });

    q('#stanFromDate').addEventListener('change', () => {
      const fromVal = q('#stanFromDate').value;
      const toEl = q('#stanToDate');
      if (fromVal && (!toEl.value || toEl.value < fromVal)) {
        toEl.value = fromVal;
      }
      if (!state.userEditedResume && toEl.value) {
        q('#stanResumeDate').value = computeDefaultResumeDate(halaqah, toEl.value);
      }
      syncUI();
    });

    q('#stanToDate').addEventListener('change', () => {
      if (!state.userEditedResume && q('#stanToDate').value >= q('#stanFromDate').value) {
        q('#stanResumeDate').value = computeDefaultResumeDate(halaqah, q('#stanToDate').value);
      }
      syncUI();
    });

    q('#stanResumeDate').addEventListener('input', () => {
      state.userEditedResume = true;
      syncUI();
    });

    q('#stanTeacherGenderGroup').addEventListener('click', e => {
      const btn = e.target.closest('[data-stan-tgender]');
      if (!btn) return;
      const g = btn.dataset.stanTgender === 'female' ? 'female' : 'male';
      state.teacherGender = g;
      state.substituteGender = g;
      if (!halaqah.classStudentGender) state.classStudentGender = g;
      if (typeof root.setTeacherGenderPreference === 'function') root.setTeacherGenderPreference(g, true);
      if (!state.userEditedNote) {
        q('#stanNote').value = getDefaultAbsenceNote(state.lang, q('#stanMode').value, state);
      }
      syncUI();
    });

    q('#stanSubGenderGroup').addEventListener('click', e => {
      const btn = e.target.closest('[data-stan-sgender]');
      if (!btn) return;
      state.substituteGender = btn.dataset.stanSgender === 'female' ? 'female' : 'male';
      if (!state.userEditedNote && q('#stanMode').value === 'substitute') {
        q('#stanNote').value = getDefaultAbsenceNote(state.lang, 'substitute', state);
      }
      syncUI();
    });

    q('#stanMode').addEventListener('change', () => {
      const m = q('#stanMode').value;
      q('#stanProtectToggle').checked = (m === 'cancelled' || m === 'self_study');
      if (!state.userEditedNote) {
        q('#stanNote').value = getDefaultAbsenceNote(state.lang, m, state);
      }
      syncUI();
    });

    ['#stanSubstituteName', '#stanProtectToggle', '#stanIncludeHijri'].forEach(sel => {
      q(sel).addEventListener('input', syncUI);
      q(sel).addEventListener('change', syncUI);
    });
    q('#stanNote').addEventListener('input', () => { state.userEditedNote = true; syncUI(); });

    q('#stanSaveBtn').onclick = () => persistNotice(true);
    q('#stanDeleteBtn').onclick = async () => {
      const editId = q('#stanEditingId').value.trim();
      if (!editId) return;
      const ok = typeof root.showConfirm === 'function'
        ? await root.showConfirm(
            isArUI
              ? 'حذف إشعار الاعتذار وإزالة علامات اعتذار المعلم التلقائية لجميع أيامه دون المساس بأي سجلات أخرى؟'
              : 'Delete this absence notice and remove only its auto-created Teacher Absence markers across all its dates?',
            {
              title: isArUI ? 'حذف إشعار الاعتذار' : 'Delete Absence Notice',
              confirmText: isArUI ? 'حذف وإلغاء الحماية' : 'Delete & Undo',
              cancelText: isArUI ? 'إلغاء' : 'Cancel',
              danger: true
            }
          )
        : true;
      if (!ok) return;
      root.deleteTeacherAbsenceNotice(classId, editId);
      close();
      if (typeof opts.onDeleted === 'function') opts.onDeleted(editId);
      if (typeof root.showToast === 'function') {
        root.showToast(isArUI ? 'تم حذف الإشعار واستعادة الأيام للتعديل' : 'Notice deleted and dates restored', 'ok');
      }
    };

    async function runDelivery(btn, fn) {
      if (!btn || btn.disabled) return;
      btn.disabled = true;
      btn.setAttribute('aria-busy', 'true');
      try {
        const saved = await persistNotice(false);
        if (!saved) return;
        await fn(readPayload());
      } catch (err) {
        console.error('[TeacherAbsence] delivery error:', err);
        if (typeof root.showToast === 'function') {
          root.showToast(isArUI ? 'تعذّر إتمام الإجراء' : 'Action failed', 'error');
        }
      } finally {
        btn.disabled = false;
        btn.removeAttribute('aria-busy');
      }
    }

    q('#stanSharePicBtn').onclick = function () {
      runDelivery(this, async p => {
        const r = await shareAbsencePicture(p);
        if (typeof root.showToast === 'function') {
          if (r && r.method === 'download-fallback') root.showToast(isArUI ? 'تم تحميل صورة الإشعار للمشاركة' : 'Notice picture downloaded for sharing', 'ok', 4000);
          else if (r && r.ok) root.showToast(isArUI ? 'تمت مشاركة صورة الإشعار' : 'Notice picture shared', 'ok');
        }
      });
    };
    q('#stanDownloadPngBtn').onclick = function () {
      runDelivery(this, async p => {
        const r = await downloadAbsencePng(p);
        if (r && r.ok && typeof root.showToast === 'function') root.showToast(isArUI ? 'تم تحميل الإشعار بصيغة PNG' : 'PNG absence notice downloaded', 'ok');
      });
    };
    q('#stanCopyImgBtn').onclick = function () {
      runDelivery(this, async p => {
        const r = await copyAbsenceImageToClipboard(p);
        if (r && r.ok && typeof root.showToast === 'function') root.showToast(isArUI ? 'تم نسخ صورة الإشعار' : 'Notice image copied', 'ok');
        else {
          await downloadAbsencePng(p);
          if (typeof root.showToast === 'function') root.showToast(isArUI ? 'تم تحميل صورة الإشعار كبديل' : 'Notice PNG downloaded as fallback', 'info');
        }
      });
    };
    q('#stanShareTextBtn').onclick = function () {
      runDelivery(this, async p => {
        const r = await shareAbsenceText(p);
        if (typeof root.showToast === 'function') {
          if (r && r.method === 'clipboard' && r.ok) root.showToast(isArUI ? 'تم نسخ نص الإشعار للمشاركة' : 'Notice text copied for sharing', 'ok');
          else if (r && r.ok) root.showToast(isArUI ? 'تمت مشاركة نص الإشعار' : 'Notice text shared', 'ok');
        }
      });
    };
    q('#stanCopyTextBtn').onclick = function () {
      runDelivery(this, async p => {
        const text = buildOfficialAbsenceText(p);
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(text);
          if (typeof root.showToast === 'function') root.showToast(isArUI ? 'تم نسخ نص إشعار الاعتذار الرسمي' : 'Official absence notice text copied', 'ok');
        }
      });
    };

    syncUI();
    return modal;
  }

  const api = {
    formatDayCount,
    computeDefaultResumeDate,
    getWeeklyAbsenceCellLabel,
    getWeeklyAbsenceLegend,
    formatWeeklyAbsenceNote,
    getDefaultAbsenceNote,
    getModeLabel,
    buildAbsenceFilename,
    buildOfficialAbsenceText,
    renderOfficialAbsenceCardHtml,
    renderOfficialAbsenceCanvas,
    supportsCopyImage,
    shareAbsenceText,
    shareAbsencePicture,
    downloadAbsencePng,
    copyAbsenceImageToClipboard,
    openComposerModal
  };

  root.TahfidhTeacherAbsence = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
