// js/teacher-absence.js — Official Teacher's Absence Notice Generator, Shareable Picture & Weekly Report Formatters
// Zero emojis; crisp formal institutional paper (#FAF8F3/#FFFFFF, #132B47 Navy, #D4AF4A Gold)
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
    return '';
  }

  function buildAbsenceFilename(payload) {
    const p = payload || {};
    const rawName = cleanStr(p.className) || cleanStr(p.madrasaName) || 'class';
    const slug = rawName
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'class';
    const datePart = /^\d{4}-\d{2}-\d{2}$/.test(cleanStr(p.date)) ? cleanStr(p.date) : 'notice';
    return `teacher-absence-notice-${slug}-${datePart}.png`;
  }

  // ── Weekly Report Standardized Labels, Legend & Formal Footer Note ────────
  function getWeeklyAbsenceCellLabel(isAr, compact) {
    if (compact) return isAr ? 'ع.م' : 'T.A.';
    return isAr ? 'اعتذار المعلم' : 'Teacher Absence';
  }

  function getWeeklyAbsenceLegend(isAr) {
    return isAr
      ? 'ع.م = إشعار اعتذار المعلم (معذور)'
      : "T.A. = Teacher's Absence Notice (Excused)";
  }

  function formatWeeklyAbsenceNote(dateStr, isAr) {
    const formatted = formatShortGregorian(dateStr, isAr) || cleanStr(dateStr);
    if (isAr) {
      return `إشعار اعتذار المعلم — ${formatted}: لم تُعقد الحلقة، ويُعدّ الطلاب معذورين دون احتساب غياب.`;
    }
    return `Teacher's Absence Notice — ${formatted}: Session not held. Students are excused and not marked absent.`;
  }

  function getDefaultAbsenceNote(lang, mode) {
    if (mode === 'self_study') {
      if (lang === 'en') {
        return 'Students are kindly requested to revise their memorized portions at home during this session. No absence will be recorded.';
      }
      if (lang === 'bilingual') {
        return 'يُرجى من الطلاب مراجعة محفوظهم في المنزل خلال وقت الحلقة دون احتساب غياب.\nStudents are kindly requested to revise their memorized portions at home during this session. No absence will be recorded.';
      }
      return 'يُرجى من الطلاب مراجعة محفوظهم في المنزل خلال وقت الحلقة، ويُعدّ الجميع معذورين دون احتساب غياب.';
    }
    if (mode === 'substitute') {
      if (lang === 'en') {
        return 'The class will be held as scheduled under the supervision of the substitute teacher. Normal attendance will be recorded.';
      }
      if (lang === 'bilingual') {
        return 'ستُعقد الحلقة في موعدها بإشراف المعلم البديل مع تسجيل الحضور المعتاد.\nThe class will be held as scheduled under the supervision of the substitute teacher. Normal attendance will be recorded.';
      }
      return 'ستُعقد الحلقة في موعدها بإشراف المعلم البديل مع تسجيل الحضور المعتاد.';
    }
    if (lang === 'en') {
      return 'The session will not be held due to the teacher\'s absence. Students are excused and will not be marked absent. Please keep up daily revision at home.';
    }
    if (lang === 'bilingual') {
      return 'تُعتذر الحلقة لهذا اليوم بسبب اعتذار المعلم، ويُعدّ الطلاب معذورين دون احتساب غياب.\nThe session will not be held due to the teacher\'s absence. Students are excused and will not be marked absent.';
    }
    return 'تُعتذر الحلقة لهذا اليوم بسبب ظرف طارئ للمعلم، ويُعدّ جميع الطلاب معذورين دون احتساب غياب، ويُرجى الاستمرار في المراجعة المنزلية.';
  }

  function getModeLabel(mode, lang) {
    if (mode === 'self_study') {
      return lang === 'en' ? 'Self-Study / Home Revision' : 'مراجعة ذاتية في المنزل';
    }
    if (mode === 'substitute') {
      return lang === 'en' ? 'Substitute Teacher Assigned' : 'تعيين معلم بديل';
    }
    return lang === 'en' ? 'Session Cancelled (Excused)' : 'إلغاء الجلسة (الطلاب معذورون)';
  }

  function normalizePayload(raw) {
    const p = raw || {};
    const lang = (p.lang === 'en' || p.lang === 'bilingual') ? p.lang : 'ar';
    const mode = (p.mode === 'self_study' || p.mode === 'substitute') ? p.mode : 'cancelled';
    const protectAttendance = mode === 'substitute' ? false : Boolean(p.protectAttendance !== false);
    return {
      lang: lang,
      mode: mode,
      protectAttendance: protectAttendance,
      madrasaName: cleanStr(p.madrasaName),
      className: cleanStr(p.className),
      teacherName: cleanStr(p.teacherName),
      substituteName: mode === 'substitute' ? cleanStr(p.substituteName) : '',
      date: cleanStr(p.date),
      issueDate: cleanStr(p.issueDate) || (typeof root.localDateStr === 'function' ? root.localDateStr() : new Date().toISOString().slice(0, 10)),
      includeHijri: p.includeHijri !== false,
      note: cleanStr(p.note),
      logoUrl: cleanStr(p.logoUrl)
    };
  }

  function buildOfficialAbsenceText(rawPayload) {
    const p = normalizePayload(rawPayload);
    const lines = [];

    function pushArSection() {
      if (p.madrasaName) lines.push(p.madrasaName);
      lines.push('إشعار اعتذار المعلم');
      lines.push('────────────────────');
      lines.push('السلام عليكم ورحمة الله وبركاته،');
      lines.push('');
      if (p.className) lines.push(`الحلقة: ${p.className}`);
      if (p.teacherName) lines.push(`المعلم: ${p.teacherName}`);
      lines.push(`حالة الجلسة: ${getModeLabel(p.mode, 'ar')}`);
      if (p.mode === 'substitute' && p.substituteName) {
        lines.push(`المعلم البديل: ${p.substituteName}`);
      }
      if (p.date) {
        const g = formatGregorian(p.date, 'ar');
        const h = p.includeHijri ? formatHijri(p.date, 'ar') : '';
        lines.push(`التاريخ: ${g}${h ? ' (' + h + ')' : ''}`);
      }
      if (p.protectAttendance) {
        lines.push('حالة الحضور: الطلاب معذورون — لا يُحتسب غياب في سجل الحضور.');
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
      if (p.date) {
        const g = formatGregorian(p.date, 'en');
        const h = p.includeHijri ? formatHijri(p.date, 'en') : '';
        lines.push(`Date: ${g}${h ? ' (' + h + ')' : ''}`);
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
    const isEn = p.lang === 'en';
    const isBi = p.lang === 'bilingual';
    const dir = isEn ? 'ltr' : 'rtl';

    const titleAr = 'إشعار اعتذار المعلم';
    const titleEn = "OFFICIAL TEACHER'S ABSENCE NOTICE";
    const dateAr = p.date ? formatGregorian(p.date, 'ar') : '';
    const dateEn = p.date ? formatGregorian(p.date, 'en') : '';
    const hijriAr = (p.date && p.includeHijri) ? formatHijri(p.date, 'ar') : '';
    const hijriEn = (p.date && p.includeHijri) ? formatHijri(p.date, 'en') : '';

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
        label: isBi ? 'المعلم / Teacher' : (isEn ? 'Teacher' : 'المعلم'),
        value: p.teacherName
      });
    }
    metaRows.push({
      label: isBi ? 'حالة الجلسة / Session Status' : (isEn ? 'Session Status' : 'حالة الجلسة'),
      value: isBi ? `${getModeLabel(p.mode, 'ar')} — ${getModeLabel(p.mode, 'en')}` : getModeLabel(p.mode, isEn ? 'en' : 'ar')
    });
    if (p.mode === 'substitute' && p.substituteName) {
      metaRows.push({
        label: isBi ? 'المعلم البديل / Substitute' : (isEn ? 'Substitute Teacher' : 'المعلم البديل'),
        value: p.substituteName
      });
    }
    if (p.date) {
      const dateDisplay = isBi
        ? `${dateAr}${hijriAr ? ' (' + hijriAr + ')' : ''}\n${dateEn}${hijriEn ? ' (' + hijriEn + ')' : ''}`
        : (isEn
            ? `${dateEn}${hijriEn ? ' (' + hijriEn + ')' : ''}`
            : `${dateAr}${hijriAr ? ' (' + hijriAr + ')' : ''}`);
      metaRows.push({
        label: isBi ? 'التاريخ / Date' : (isEn ? 'Date' : 'التاريخ'),
        value: dateDisplay
      });
    }

    const excusedBannerHtml = p.protectAttendance
      ? `<div class="hn-paper-resume-box" style="margin-top:12px;">
           <div class="hn-paper-resume-label">${esc(isBi ? 'حماية سجل الحضور / Attendance Protection' : (isEn ? 'Attendance Protection' : 'حماية سجل الحضور'))}</div>
           <div class="hn-paper-resume-val" style="font-size:0.86rem;">
             ${esc(isBi
               ? 'الطلاب معذورون — لا يُحتسب غياب • Students are excused — not marked absent'
               : (isEn ? 'Students are excused and not marked absent.' : 'الطلاب معذورون ولا يُحتسب عليهم غياب.'))}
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
    if (typeof document !== 'undefined' && document.fonts && document.fonts.ready) {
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

    const dateAr = p.date ? formatGregorian(p.date, 'ar') : '';
    const dateEn = p.date ? formatGregorian(p.date, 'en') : '';
    const hijriAr = (p.date && p.includeHijri) ? formatHijri(p.date, 'ar') : '';
    const hijriEn = (p.date && p.includeHijri) ? formatHijri(p.date, 'en') : '';

    const rows = [];
    if (p.className) rows.push({ lbl: isBi ? 'الحلقة / Class' : (isEn ? 'Class / Halaqah' : 'الحلقة'), val: p.className });
    if (p.teacherName) rows.push({ lbl: isBi ? 'المعلم / Teacher' : (isEn ? 'Teacher' : 'المعلم'), val: p.teacherName });
    rows.push({
      lbl: isBi ? 'حالة الجلسة / Status' : (isEn ? 'Session Status' : 'حالة الجلسة'),
      val: isBi ? `${getModeLabel(p.mode, 'ar')} — ${getModeLabel(p.mode, 'en')}` : getModeLabel(p.mode, isEn ? 'en' : 'ar')
    });
    if (p.mode === 'substitute' && p.substituteName) {
      rows.push({ lbl: isBi ? 'المعلم البديل / Substitute' : (isEn ? 'Substitute Teacher' : 'المعلم البديل'), val: p.substituteName });
    }
    if (p.date) {
      rows.push({
        lbl: isBi ? 'التاريخ / Date' : (isEn ? 'Date' : 'التاريخ'),
        val: isBi
          ? `${dateAr}${hijriAr ? ' (' + hijriAr + ')' : ''}\n${dateEn}${hijriEn ? ' (' + hijriEn + ')' : ''}`
          : (isEn ? `${dateEn}${hijriEn ? ' (' + hijriEn + ')' : ''}` : `${dateAr}${hijriAr ? ' (' + hijriAr + ')' : ''}`)
      });
    }

    mctx.font = `700 28px ${bodyFont}`;
    let rowsHeight = 0;
    rows.forEach(r => {
      r._lines = wrapLines(mctx, r.val, 620);
      rowsHeight += Math.max(78, 36 + r._lines.length * 38);
    });

    mctx.font = `400 27px ${bodyFont}`;
    const noteLines = p.note ? wrapLines(mctx, p.note, 820) : [];
    const noteHeight = noteLines.length ? (84 + noteLines.length * 40) : 0;
    const excusedHeight = p.protectAttendance ? 128 : 0;

    const H = Math.max(1350, 520 + rowsHeight + excusedHeight + noteHeight + 220);

    const scale = 2;
    const canvas = document.createElement('canvas');
    canvas.width = W * scale;
    canvas.height = H * scale;
    const ctx = canvas.getContext('2d');
    ctx.scale(scale, scale);

    // Formal Ivory Paper
    ctx.fillStyle = '#FAF8F3';
    ctx.fillRect(0, 0, W, H);

    // Double Gold Frame
    ctx.strokeStyle = '#D4AF4A';
    ctx.lineWidth = 4;
    ctx.strokeRect(32, 32, W - 64, H - 64);
    ctx.strokeStyle = 'rgba(19, 43, 71, 0.22)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(46, 46, W - 92, H - 92);

    // Deep Navy Header Banner
    const hdrX = 64, hdrY = 64, hdrW = W - 128, hdrH = 264;
    ctx.fillStyle = '#132B47';
    ctx.fillRect(hdrX, hdrY, hdrW, hdrH);
    ctx.fillStyle = '#D4AF4A';
    ctx.fillRect(hdrX, hdrY + hdrH - 6, hdrW, 6);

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
    ctx.fillText(isEn ? "OFFICIAL TEACHER'S ABSENCE NOTICE" : 'إشعار اعتذار المعلم', W / 2, cy + 28);
    if (isBi) {
      ctx.fillStyle = '#D4AF4A';
      ctx.font = `700 22px ${fontEn}`;
      ctx.direction = 'ltr';
      ctx.fillText("OFFICIAL TEACHER'S ABSENCE NOTICE", W / 2, cy + 64);
    }

    let y = hdrY + hdrH + 54;
    ctx.direction = isEn ? 'ltr' : 'rtl';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#132B47';
    ctx.font = `700 26px ${bodyFont}`;
    ctx.fillText(
      isBi
        ? 'السلام عليكم ورحمة الله وبركاته — Assalamu Alaikum'
        : (isEn ? 'Assalamu Alaikum wa Rahmatullahi wa Barakatuh,' : 'السلام عليكم ورحمة الله وبركاته،'),
      W / 2,
      y
    );
    y += 42;

    // Metadata Card Rows
    const boxX = 88, boxW = W - 176;
    rows.forEach(r => {
      const rh = Math.max(76, 36 + r._lines.length * 38);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(boxX, y, boxW, rh);
      ctx.strokeStyle = 'rgba(19, 43, 71, 0.14)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(boxX, y, boxW, rh);

      const isRtlRow = !isEn;
      ctx.direction = isRtlRow ? 'rtl' : 'ltr';
      ctx.textAlign = isRtlRow ? 'right' : 'left';
      ctx.fillStyle = '#5A6B7F';
      ctx.font = `700 22px ${bodyFont}`;
      ctx.fillText(r.lbl, isRtlRow ? (boxX + boxW - 24) : (boxX + 24), y + 32);

      ctx.fillStyle = '#132B47';
      ctx.font = `700 27px ${bodyFont}`;
      r._lines.forEach((ln, idx) => {
        ctx.fillText(ln, isRtlRow ? (boxX + boxW - 24) : (boxX + 24), y + 64 + idx * 36);
      });
      y += rh + 12;
    });

    if (p.protectAttendance) {
      y += 8;
      ctx.fillStyle = '#F5EFE0';
      ctx.fillRect(boxX, y, boxW, 104);
      ctx.strokeStyle = '#D4AF4A';
      ctx.lineWidth = 2;
      ctx.strokeRect(boxX, y, boxW, 104);

      ctx.textAlign = 'center';
      ctx.direction = isEn ? 'ltr' : 'rtl';
      ctx.fillStyle = '#7C5E14';
      ctx.font = `700 22px ${bodyFont}`;
      ctx.fillText(
        isBi ? 'حماية سجل الحضور / Attendance Protection' : (isEn ? 'Attendance Protection' : 'حماية سجل الحضور'),
        W / 2,
        y + 36
      );
      ctx.fillStyle = '#132B47';
      ctx.font = `700 25px ${bodyFont}`;
      ctx.fillText(
        isBi
          ? 'الطلاب معذورون — لا يُحتسب غياب • Students are excused (not absent)'
          : (isEn ? 'Students are excused and not marked absent.' : 'الطلاب معذورون ولا يُحتسب عليهم غياب.'),
        W / 2,
        y + 76
      );
      y += 122;
    }

    if (noteLines.length) {
      y += 8;
      const nh = 68 + noteLines.length * 40;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(boxX, y, boxW, nh);
      ctx.strokeStyle = 'rgba(212, 175, 74, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(boxX, y, boxW, nh);

      const isRtlNote = !isEn;
      ctx.direction = isRtlNote ? 'rtl' : 'ltr';
      ctx.textAlign = isRtlNote ? 'right' : 'left';
      ctx.fillStyle = '#7C5E14';
      ctx.font = `700 22px ${bodyFont}`;
      ctx.fillText(isBi ? 'ملاحظة / Note' : (isEn ? 'Note' : 'ملاحظة'), isRtlNote ? (boxX + boxW - 24) : (boxX + 24), y + 34);

      ctx.fillStyle = '#1E293B';
      ctx.font = `400 26px ${bodyFont}`;
      noteLines.forEach((ln, i) => {
        ctx.fillText(ln, isRtlNote ? (boxX + boxW - 24) : (boxX + 24), y + 72 + i * 38);
      });
    }

    // Footer Signature Strip
    const footY = H - 148;
    ctx.strokeStyle = 'rgba(212, 175, 74, 0.6)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(boxX, footY);
    ctx.lineTo(boxX + boxW, footY);
    ctx.stroke();

    const signer = p.teacherName || p.madrasaName || (isEn ? 'Class Administration' : 'إدارة الحلقة');
    const issueTxt = formatShortGregorian(p.issueDate, !isEn);

    ctx.direction = isEn ? 'ltr' : 'rtl';
    ctx.fillStyle = '#5A6B7F';
    ctx.font = `700 20px ${bodyFont}`;
    ctx.textAlign = isEn ? 'left' : 'right';
    ctx.fillText(isEn ? 'Issued By' : 'صادر عن', isEn ? boxX : (boxX + boxW), footY + 34);
    ctx.fillStyle = '#132B47';
    ctx.font = `700 25px ${bodyFont}`;
    ctx.fillText(signer, isEn ? boxX : (boxX + boxW), footY + 68);

    ctx.textAlign = isEn ? 'right' : 'left';
    ctx.fillStyle = '#5A6B7F';
    ctx.font = `700 20px ${bodyFont}`;
    ctx.fillText(isEn ? 'Date Issued' : 'تاريخ الإصدار', isEn ? (boxX + boxW) : boxX, footY + 34);
    ctx.fillStyle = '#132B47';
    ctx.font = `700 24px ${bodyFont}`;
    ctx.fillText(issueTxt, isEn ? (boxX + boxW) : boxX, footY + 68);

    return canvas;
  }

  function canvasToBlob(canvas) {
    return new Promise((resolve, reject) => {
      canvas.toBlob(blob => {
        if (blob) resolve(blob);
        else reject(new Error('Failed to export PNG blob'));
      }, 'image/png');
    });
  }

  function triggerBlobDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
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

  const api = {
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
    copyAbsenceImageToClipboard
  };

  root.TahfidhTeacherAbsence = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
