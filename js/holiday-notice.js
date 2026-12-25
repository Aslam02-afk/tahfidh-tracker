// js/holiday-notice.js — Official Class Holiday Notice Generator, Canvas Renderer & Multi-Format Sharer
// Supports: Arabic (ar), English (en), and Bilingual (bilingual) notices.
// Delivery formats: Official Text Message (Copy / Web Share), Official Shareable Picture, and High-Res PNG Download.
// Uses zero emojis; crisp institutional ivory/navy/gold design (always light paper even in Dark Mode).

(function initHolidayNoticeModule(globalScope) {
  'use strict';

  function esc(val) {
    if (typeof escapeHtml === 'function') return escapeHtml(val);
    return String(val == null ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function addDays(ymd, deltaDays) {
    if (!ymd || !/^\d{4}-\d{2}-\d{2}$/.test(String(ymd))) return '';
    if (typeof addDaysYmd === 'function') return addDaysYmd(ymd, deltaDays);
    const parts = String(ymd).split('-').map(Number);
    const d = new Date(parts[0], parts[1] - 1, parts[2] + Number(deltaDays || 0));
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function todayYmd(halaqah) {
    if (typeof getNowInTimezone === 'function' && halaqah && halaqah.timezone) {
      try {
        const now = getNowInTimezone(halaqah.timezone);
        if (now && now.dateStr) return now.dateStr;
      } catch (_) {}
    }
    if (typeof localDateStr === 'function') return localDateStr();
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function computeResumeDate(halaqah, holiday) {
    if (!holiday || !holiday.endDate) return '';
    if (typeof getNextClassDate === 'function' && halaqah) {
      const next = getNextClassDate(halaqah, holiday.endDate);
      if (next) return next;
    }
    return addDays(holiday.endDate, 1);
  }

  function formatNoticeDateGregorian(ymd, lang) {
    if (!ymd || !/^\d{4}-\d{2}-\d{2}$/.test(String(ymd))) return '';
    const isAr = lang === 'ar';
    try {
      const d = new Date(ymd + 'T00:00:00');
      return d.toLocaleDateString(isAr ? 'ar-SA' : 'en-US', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        calendar: 'gregory'
      });
    } catch (_) {
      return String(ymd);
    }
  }

  function formatNoticeDateShort(ymd, lang) {
    if (!ymd || !/^\d{4}-\d{2}-\d{2}$/.test(String(ymd))) return '';
    const isAr = lang === 'ar';
    try {
      const d = new Date(ymd + 'T00:00:00');
      return d.toLocaleDateString(isAr ? 'ar-SA' : 'en-US', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        calendar: 'gregory'
      });
    } catch (_) {
      return String(ymd);
    }
  }

  function formatNoticeDateHijri(ymd, lang) {
    if (!ymd || !/^\d{4}-\d{2}-\d{2}$/.test(String(ymd))) return '';
    const isAr = lang === 'ar';
    if (typeof formatHijriDate === 'function') {
      try {
        const res = formatHijriDate(ymd, { lang: isAr ? 'ar' : 'en' });
        if (res) return res;
      } catch (_) {}
    }
    // Safe Intl fallback with -u-ca-islamic
    try {
      const d = new Date(ymd + 'T00:00:00');
      const locale = isAr ? 'ar-SA-u-ca-islamic-umalqura' : 'en-u-ca-islamic-umalqura';
      return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric' }).format(d);
    } catch (_) {
      try {
        const d = new Date(ymd + 'T00:00:00');
        const locale = isAr ? 'ar-SA-u-ca-islamic' : 'en-u-ca-islamic';
        return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric' }).format(d);
      } catch (__) {
        return '';
      }
    }
  }

  function formatDateLine(ymd, lang, includeHijri, useWeekday) {
    const greg = useWeekday ? formatNoticeDateGregorian(ymd, lang) : formatNoticeDateShort(ymd, lang);
    if (!greg) return '';
    if (!includeHijri) return greg;
    const hijri = formatNoticeDateHijri(ymd, lang);
    return hijri ? `${greg} (${hijri})` : greg;
  }

  function getDefaultHolidayNote(lang) {
    const mode = normalizeNoticeLang(lang);
    if (mode === 'ar') {
      return 'نرجو من جميع الطلاب المحافظة على مراجعة محفوظهم اليومية خلال فترة الإجازة، سائلين الله لهم التوفيق والسداد.';
    }
    if (mode === 'en') {
      return "Students are kindly encouraged to maintain their daily Quran revision (Muraja'ah) during the break. We wish all families a blessed and restful holiday.";
    }
    return 'نرجو من جميع الطلاب المحافظة على مراجعة محفوظهم اليومية خلال الإجازة.\nStudents are kindly encouraged to maintain their daily Quran revision (Muraja\'ah) during the break.';
  }

  function normalizeNoticeLang(lang) {
    const clean = String(lang || '').trim().toLowerCase();
    if (clean === 'ar' || clean === 'en' || clean === 'bilingual') return clean;
    return 'ar';
  }

  function normalizeNoticePayload(raw) {
    const p = raw || {};
    const lang = normalizeNoticeLang(p.lang || (typeof getLang === 'function' ? getLang() : 'ar'));
    const startDate = String(p.startDate || '').trim();
    const endDate = String(p.endDate || startDate).trim();
    const resumeDate = String(p.resumeDate || '').trim() || (endDate ? addDays(endDate, 1) : '');
    const issueDate = String(p.issueDate || '').trim() || todayYmd();
    return {
      lang,
      madrasaName: String(p.madrasaName || '').trim(),
      className: String(p.className || '').trim(),
      teacherName: String(p.teacherName || '').trim(),
      occasion: String(p.occasion || '').trim(),
      startDate,
      endDate,
      resumeDate,
      issueDate,
      includeHijri: p.includeHijri !== false,
      note: p.note !== undefined ? String(p.note || '').trim() : getDefaultHolidayNote(lang),
      logoUrl: String(p.logoUrl || '').trim()
    };
  }

  function buildNoticeFilename(className, dateStr) {
    const rawSlug = String(className || '')
      .trim()
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 42);
    // Keep pure ASCII slug when possible for cross-OS file compatibility; fallback cleanly if non-ASCII only
    const asciiSlug = rawSlug
      .replace(/[^a-z0-9-]+/g, '')
      .replace(/-+/g, '-')
      .replace(/^-+|-+$/g, '');
    const safeSlug = asciiSlug || (rawSlug ? 'class' : 'class');
    const safeDate = /^\d{4}-\d{2}-\d{2}$/.test(String(dateStr || '').trim())
      ? String(dateStr).trim()
      : todayYmd();
    return `holiday-notice-${safeSlug}-${safeDate}.png`;
  }

  function buildSingleLangTextBlock(n, lang) {
    const isAr = lang === 'ar';
    const lines = [];
    const rule = '--------------------------------';

    if (n.madrasaName) {
      lines.push(n.madrasaName);
    }
    lines.push(isAr ? 'إشعار إجازة رسمي' : 'OFFICIAL CLASS HOLIDAY NOTICE');
    lines.push(rule);
    lines.push(isAr ? 'السلام عليكم ورحمة الله وبركاته،' : 'Assalamu Alaikum wa Rahmatullahi wa Barakatuh,');
    lines.push('');

    if (n.className) {
      lines.push((isAr ? 'الفصل / الحلقة: ' : 'Class / Halaqah: ') + n.className);
    }
    if (n.teacherName) {
      lines.push((isAr ? 'المعلم / المعلمة: ' : 'Teacher: ') + n.teacherName);
    }
    const occasionText = n.occasion || (isAr ? 'إجازة رسمية للحلقة' : 'Scheduled Class Holiday');
    lines.push((isAr ? 'المناسبة: ' : 'Occasion: ') + occasionText);

    if (n.startDate) {
      if (!n.endDate || n.startDate === n.endDate) {
        lines.push((isAr ? 'تاريخ الإجازة: ' : 'Holiday Date: ') + formatDateLine(n.startDate, lang, n.includeHijri, true));
      } else {
        lines.push((isAr ? 'بداية الإجازة: ' : 'Holiday Starts: ') + formatDateLine(n.startDate, lang, n.includeHijri, true));
        lines.push((isAr ? 'نهاية الإجازة: ' : 'Holiday Ends: ') + formatDateLine(n.endDate, lang, n.includeHijri, true));
      }
    }

    if (n.resumeDate) {
      lines.push((isAr ? 'تاريخ العودة للدراسة: ' : 'Classes Resume: ') + formatDateLine(n.resumeDate, lang, n.includeHijri, true));
    }

    if (n.note) {
      lines.push('');
      lines.push((isAr ? 'ملاحظة: ' : 'Note: ') + n.note);
    }

    lines.push('');
    lines.push(rule);
    if (n.issueDate) {
      lines.push((isAr ? 'تاريخ الإصدار: ' : 'Issue Date: ') + formatDateLine(n.issueDate, lang, n.includeHijri, false));
    }
    const issuedByParts = [n.teacherName, n.madrasaName || n.className].filter(Boolean);
    if (issuedByParts.length) {
      lines.push((isAr ? 'صادر عن: ' : 'Issued by: ') + issuedByParts.join(' — '));
    }
    lines.push(isAr ? 'بارك الله فيكم ووفق أبناءنا لما يحبه ويرضاه.' : 'Barakallahu feekum. May Allah bless our students and families.');

    return lines.join('\n');
  }

  function buildOfficialNoticeText(rawPayload) {
    const n = normalizeNoticePayload(rawPayload);
    if (n.lang === 'bilingual') {
      const arBlock = buildSingleLangTextBlock(n, 'ar');
      const enBlock = buildSingleLangTextBlock(n, 'en');
      return `${arBlock}\n\n================================\n\n${enBlock}`;
    }
    return buildSingleLangTextBlock(n, n.lang);
  }

  function buildMetadataRows(n) {
    const rows = [];
    const isBi = n.lang === 'bilingual';
    const isAr = n.lang === 'ar';

    function pushRow(labelAr, labelEn, valAr, valEn) {
      const vAr = String(valAr || '').trim();
      const vEn = String(valEn || '').trim();
      if (isBi) {
        if (!vAr && !vEn) return;
        rows.push({
          labelAr,
          labelEn,
          valueAr: vAr,
          valueEn: vEn,
          sameValue: vAr === vEn
        });
      } else if (isAr) {
        if (!vAr) return;
        rows.push({ label: labelAr, value: vAr });
      } else {
        if (!vEn) return;
        rows.push({ label: labelEn, value: vEn });
      }
    }

    pushRow('الفصل / الحلقة', 'Class / Halaqah', n.className, n.className);
    pushRow('المعلم / المعلمة', 'Teacher', n.teacherName, n.teacherName);
    pushRow(
      'المناسبة',
      'Occasion',
      n.occasion || 'إجازة رسمية للحلقة',
      n.occasion || 'Scheduled Class Holiday'
    );

    if (n.startDate) {
      if (!n.endDate || n.startDate === n.endDate) {
        pushRow(
          'تاريخ الإجازة',
          'Holiday Date',
          formatDateLine(n.startDate, 'ar', n.includeHijri, true),
          formatDateLine(n.startDate, 'en', n.includeHijri, true)
        );
      } else {
        pushRow(
          'بداية الإجازة',
          'Holiday Starts',
          formatDateLine(n.startDate, 'ar', n.includeHijri, true),
          formatDateLine(n.startDate, 'en', n.includeHijri, true)
        );
        pushRow(
          'نهاية الإجازة',
          'Holiday Ends',
          formatDateLine(n.endDate, 'ar', n.includeHijri, true),
          formatDateLine(n.endDate, 'en', n.includeHijri, true)
        );
      }
    }

    if (n.resumeDate) {
      pushRow(
        'تاريخ العودة للدراسة',
        'Classes Resume',
        formatDateLine(n.resumeDate, 'ar', n.includeHijri, true),
        formatDateLine(n.resumeDate, 'en', n.includeHijri, true)
      );
    }

    return rows;
  }

  function renderMonogramSvg(size) {
    const s = size || 48;
    return (
      `<svg width="${s}" height="${s}" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">` +
      `<rect x="4" y="4" width="56" height="56" rx="14" fill="rgba(212,175,74,0.12)" stroke="#D4AF4A" stroke-width="2"/>` +
      `<rect x="10" y="10" width="44" height="44" rx="10" stroke="rgba(212,175,74,0.55)" stroke-width="1"/>` +
      `<path d="M20 22.5C23.5 22.5 28.5 23.5 32 26.5C35.5 23.5 40.5 22.5 44 22.5V41.5C40.5 41.5 35.5 42.5 32 45C28.5 42.5 23.5 41.5 20 41.5V22.5Z" stroke="#D4AF4A" stroke-width="2" stroke-linejoin="round"/>` +
      `<line x1="32" y1="26.5" x2="32" y2="45" stroke="#D4AF4A" stroke-width="1.8"/>` +
      `</svg>`
    );
  }

  function renderOfficialNoticeCardHtml(rawPayload) {
    const n = normalizeNoticePayload(rawPayload);
    const isBi = n.lang === 'bilingual';
    const isAr = n.lang === 'ar';
    const cardDir = isAr || isBi ? 'rtl' : 'ltr';
    const rows = buildMetadataRows(n);

    const logoHtml = n.logoUrl
      ? `<div class="hn-card-logo-wrap"><img src="${esc(n.logoUrl)}" alt="" class="hn-card-logo-img" /></div>`
      : `<div class="hn-card-logo-wrap hn-card-logo-monogram">${renderMonogramSvg(46)}</div>`;

    const headingHtml = isBi
      ? `<div class="hn-card-heading-ar" dir="rtl" lang="ar">إشعار إجازة رسمي</div><div class="hn-card-heading-en" dir="ltr" lang="en">OFFICIAL CLASS HOLIDAY NOTICE</div>`
      : (isAr
          ? `<div class="hn-card-heading-ar" dir="rtl" lang="ar">إشعار إجازة رسمي</div>`
          : `<div class="hn-card-heading-en hn-card-heading-solo" dir="ltr" lang="en">OFFICIAL CLASS HOLIDAY NOTICE</div>`);

    const madrasaHtml = n.madrasaName
      ? `<div class="hn-card-madrasa">${esc(n.madrasaName)}</div>`
      : '';

    const rowsHtml = rows.map(r => {
      if (isBi) {
        const valBlock = r.sameValue
          ? `<div class="hn-meta-val hn-meta-val-single">${esc(r.valueAr)}</div>`
          : `<div class="hn-meta-val" dir="rtl" lang="ar">${esc(r.valueAr)}</div><div class="hn-meta-val hn-meta-val-en" dir="ltr" lang="en">${esc(r.valueEn)}</div>`;
        return (
          `<div class="hn-meta-row hn-meta-row-bi">` +
            `<div class="hn-meta-label-pair">` +
              `<span dir="rtl" lang="ar">${esc(r.labelAr)}</span>` +
              `<span class="hn-meta-label-sep">|</span>` +
              `<span dir="ltr" lang="en">${esc(r.labelEn)}</span>` +
            `</div>` +
            `<div class="hn-meta-val-wrap">${valBlock}</div>` +
          `</div>`
        );
      }
      return (
        `<div class="hn-meta-row">` +
          `<div class="hn-meta-label">${esc(r.label)}</div>` +
          `<div class="hn-meta-val">${esc(r.value)}</div>` +
        `</div>`
      );
    }).join('');

    const noteHtml = n.note
      ? `<div class="hn-card-note">` +
          `<div class="hn-card-note-label">${isBi ? 'ملاحظة | Note' : (isAr ? 'ملاحظة وتوجيه' : 'Official Note')}</div>` +
          `<div class="hn-card-note-text">${esc(n.note).replace(/\n/g, '<br>')}</div>` +
        `</div>`
      : '';

    const issueTextAr = formatDateLine(n.issueDate, 'ar', n.includeHijri, false);
    const issueTextEn = formatDateLine(n.issueDate, 'en', n.includeHijri, false);
    const sigTitle = [n.className, n.madrasaName].filter(Boolean).join(' — ');

    const footerIssueHtml = isBi
      ? `<div class="hn-foot-label">تاريخ الإصدار | Issue Date</div><div class="hn-foot-val" dir="rtl">${esc(issueTextAr)}</div><div class="hn-foot-sub" dir="ltr">${esc(issueTextEn)}</div>`
      : `<div class="hn-foot-label">${isAr ? 'تاريخ الإصدار' : 'Issue Date'}</div><div class="hn-foot-val">${esc(isAr ? issueTextAr : issueTextEn)}</div>`;

    const footerSigHtml =
      `<div class="hn-foot-label">${isBi ? 'توقيع المعلم | Issued By' : (isAr ? 'صادر عن / توقيع المعلم' : 'Teacher Signature / Issued By')}</div>` +
      `<div class="hn-foot-val">${esc(n.teacherName || (isAr ? 'إدارة الحلقة' : 'Class Administration'))}</div>` +
      (sigTitle ? `<div class="hn-foot-sub">${esc(sigTitle)}</div>` : '') +
      `<div class="hn-sig-line"></div>`;

    return (
      `<div class="hn-paper-card" dir="${cardDir}">` +
        `<div class="hn-paper-frame-outer">` +
          `<div class="hn-paper-frame-inner">` +
            `<div class="hn-card-header">` +
              logoHtml +
              madrasaHtml +
              `<div class="hn-card-gold-rule"></div>` +
              headingHtml +
            `</div>` +
            `<div class="hn-card-body">` +
              `<div class="hn-greeting">${isBi ? 'السلام عليكم ورحمة الله وبركاته · Assalamu Alaikum' : (isAr ? 'السلام عليكم ورحمة الله وبركاته' : 'Assalamu Alaikum wa Rahmatullahi wa Barakatuh')}</div>` +
              `<div class="hn-meta-table">${rowsHtml}</div>` +
              noteHtml +
            `</div>` +
            `<div class="hn-card-footer">` +
              `<div class="hn-foot-col">${footerIssueHtml}</div>` +
              `<div class="hn-foot-col hn-foot-sig">${footerSigHtml}</div>` +
            `</div>` +
          `</div>` +
        `</div>` +
      `</div>`
    );
  }

  // ── Offscreen High-Resolution HTML5 Canvas Renderer (1080 x 1350+ PNG) ────
  function loadImageForCanvas(src) {
    return new Promise(function (resolve) {
      if (!src || typeof Image === 'undefined') { resolve(null); return; }
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = function () { resolve(img); };
      img.onerror = function () { resolve(null); };
      img.src = src;
    });
  }

  function wrapCanvasLines(ctx, text, maxWidth) {
    const paragraphs = String(text || '').split(/\r?\n/);
    const out = [];
    for (let p = 0; p < paragraphs.length; p++) {
      const raw = paragraphs[p].trim();
      if (!raw) {
        if (out.length && out[out.length - 1] !== '') out.push('');
        continue;
      }
      const words = raw.split(/\s+/);
      let line = '';
      for (let i = 0; i < words.length; i++) {
        const word = words[i];
        const test = line ? (line + ' ' + word) : word;
        if (ctx.measureText(test).width <= maxWidth) {
          line = test;
        } else {
          if (line) out.push(line);
          // Break single extra-long token if wider than maxWidth
          if (ctx.measureText(word).width > maxWidth) {
            let chunk = '';
            for (let c = 0; c < word.length; c++) {
              const t = chunk + word[c];
              if (ctx.measureText(t).width > maxWidth && chunk) {
                out.push(chunk);
                chunk = word[c];
              } else {
                chunk = t;
              }
            }
            line = chunk;
          } else {
            line = word;
          }
        }
      }
      if (line) out.push(line);
    }
    return out;
  }

  function drawRoundedRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function drawCanvasMonogram(ctx, cx, cy, size) {
    const half = size / 2;
    const x = cx - half;
    const y = cy - half;
    ctx.save();
    drawRoundedRect(ctx, x, y, size, size, 20);
    ctx.fillStyle = 'rgba(212, 175, 74, 0.14)';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#D4AF4A';
    ctx.stroke();

    drawRoundedRect(ctx, x + 8, y + 8, size - 16, size - 16, 14);
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = 'rgba(212, 175, 74, 0.55)';
    ctx.stroke();

    // Minimal geometric open-book vector emblem inside monogram frame
    const bw = size * 0.46;
    const bh = size * 0.34;
    const bx = cx - bw / 2;
    const by = cy - bh / 2;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.quadraticCurveTo(cx - bw * 0.12, by, cx, by + bh * 0.22);
    ctx.quadraticCurveTo(cx + bw * 0.12, by, bx + bw, by);
    ctx.lineTo(bx + bw, by + bh);
    ctx.quadraticCurveTo(cx + bw * 0.12, by + bh, cx, by + bh * 1.18);
    ctx.quadraticCurveTo(cx - bw * 0.12, by + bh, bx, by + bh);
    ctx.closePath();
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = '#D4AF4A';
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(cx, by + bh * 0.22);
    ctx.lineTo(cx, by + bh * 1.18);
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.restore();
  }

  function isArabicText(str) {
    return /[\u0600-\u06FF]/.test(String(str || ''));
  }

  async function renderOfficialNoticeCanvas(rawPayload) {
    const n = normalizeNoticePayload(rawPayload);
    const isBi = n.lang === 'bilingual';
    const isAr = n.lang === 'ar';

    // Wait for Amiri Arabic font so ligatures & shaping render crisply on canvas (timeout-guarded)
    if (globalScope.TahfidhCanvasExport && typeof globalScope.TahfidhCanvasExport.ensureFontsReady === 'function') {
      await globalScope.TahfidhCanvasExport.ensureFontsReady('إشعار إجازة رسمي 0123456789');
    } else if (typeof document !== 'undefined' && document.fonts) {
      try {
        await Promise.race([
          Promise.all([
            document.fonts.load('400 28px "Amiri"').catch(() => {}),
            document.fonts.load('700 36px "Amiri"').catch(() => {}),
            document.fonts.ready.catch(() => {})
          ]),
          new Promise(r => setTimeout(r, 1800))
        ]);
      } catch (_) {}
    }

    const logoImg = n.logoUrl ? await loadImageForCanvas(n.logoUrl) : null;

    const W = 1080;
    const BASE_H = 1350;
    const FRAME_PAD = 42;
    const INNER_PAD = 56;
    const CONTENT_L = INNER_PAD + 44;
    const CONTENT_R = W - INNER_PAD - 44;
    const CONTENT_W = CONTENT_R - CONTENT_L;

    const FONT_AR = '"Amiri", Georgia, serif';
    const FONT_EN = '"Segoe UI", "Roboto", "Helvetica Neue", Arial, sans-serif';

    const measureCanvas = document.createElement('canvas');
    measureCanvas.width = W;
    measureCanvas.height = 100;
    const mctx = measureCanvas.getContext('2d');

    // Measure header dynamic lines
    mctx.font = `700 36px ${isArabicText(n.madrasaName) ? FONT_AR : FONT_EN}`;
    const madrasaLines = n.madrasaName ? wrapCanvasLines(mctx, n.madrasaName, CONTENT_W - 40) : [];
    const headerH = 152 + (madrasaLines.length ? madrasaLines.length * 46 + 18 : 0) + (isBi ? 106 : 64) + 34;

    // Measure metadata rows
    const rawRows = buildMetadataRows(n);
    const layoutRows = rawRows.map(r => {
      if (isBi) {
        const valFontAr = `700 27px ${FONT_AR}`;
        const valFontEn = `600 22px ${FONT_EN}`;
        mctx.font = valFontAr;
        const linesAr = wrapCanvasLines(mctx, r.valueAr, CONTENT_W - 44);
        mctx.font = valFontEn;
        const linesEn = r.sameValue ? [] : wrapCanvasLines(mctx, r.valueEn, CONTENT_W - 44);
        const h = 38 + (linesAr.length * 38) + (linesEn.length ? linesEn.length * 30 + 6 : 0) + 26;
        return { isBi: true, labelAr: r.labelAr, labelEn: r.labelEn, linesAr, linesEn, height: h };
      }
      const labelFont = isAr ? `700 24px ${FONT_AR}` : `700 19px ${FONT_EN}`;
      const valFont = isAr ? `700 28px ${FONT_AR}` : `600 24px ${FONT_EN}`;
      mctx.font = valFont;
      const valLines = wrapCanvasLines(mctx, r.value, CONTENT_W - 260);
      const h = Math.max(66, valLines.length * (isAr ? 40 : 34) + 26);
      return { isBi: false, label: r.label, labelFont, valFont, valLines, height: h };
    });

    const totalMetaH = layoutRows.reduce((sum, r) => sum + r.height + 10, 0);

    // Measure formal note
    let noteLines = [];
    let noteBoxH = 0;
    if (n.note) {
      const noteFont = isArabicText(n.note) ? `400 26px ${FONT_AR}` : `400 22px ${FONT_EN}`;
      mctx.font = noteFont;
      noteLines = wrapCanvasLines(mctx, n.note, CONTENT_W - 60);
      noteBoxH = 44 + noteLines.length * (isArabicText(n.note) ? 38 : 32) + 26;
    }

    const greetingH = 56;
    const footerH = 190;
    const neededH = INNER_PAD * 2 + headerH + 34 + greetingH + totalMetaH + (noteBoxH ? noteBoxH + 28 : 0) + 28 + footerH + 24;
    const H = Math.max(BASE_H, Math.ceil(neededH));

    // Render crisp high-resolution canvas (2x HiDPI = 2160px wide, safely clamped <= 3840px / 12.5M px)
    let canvas;
    let ctx;
    if (globalScope.TahfidhCanvasExport && typeof globalScope.TahfidhCanvasExport.createHiResCanvas === 'function') {
      const created = globalScope.TahfidhCanvasExport.createHiResCanvas(W, H, 2);
      canvas = created.canvas;
      ctx = created.ctx;
    } else {
      const SCALE = 2;
      canvas = document.createElement('canvas');
      canvas.width = W * SCALE;
      canvas.height = H * SCALE;
      ctx = canvas.getContext('2d');
      ctx.scale(SCALE, SCALE);
      ctx.imageSmoothingEnabled = true;
      if ('imageSmoothingQuality' in ctx) ctx.imageSmoothingQuality = 'high';
    }
    ctx.textBaseline = 'top';

    // 1. Crisp Ivory Paper Background (Always light paper, even in app Dark Mode)
    ctx.fillStyle = '#FAF8F3';
    ctx.fillRect(0, 0, W, H);

    // Subtle top-to-bottom paper warmth
    const paperGrad = ctx.createLinearGradient(0, 0, 0, H);
    paperGrad.addColorStop(0, '#FFFFFF');
    paperGrad.addColorStop(0.55, '#FAF8F3');
    paperGrad.addColorStop(1, '#F5F0E4');
    ctx.fillStyle = paperGrad;
    ctx.fillRect(0, 0, W, H);

    // 2. Refined Gold Double-Line Frame + Corner Accents
    ctx.strokeStyle = '#D4AF4A';
    ctx.lineWidth = 3.5;
    drawRoundedRect(ctx, FRAME_PAD, FRAME_PAD, W - FRAME_PAD * 2, H - FRAME_PAD * 2, 22);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(212, 175, 74, 0.58)';
    ctx.lineWidth = 1.5;
    drawRoundedRect(ctx, INNER_PAD, INNER_PAD, W - INNER_PAD * 2, H - INNER_PAD * 2, 16);
    ctx.stroke();

    // Minimalist corner squares
    const cOff = FRAME_PAD + 7;
    const cSize = 10;
    ctx.fillStyle = '#D4AF4A';
    [
      [cOff, cOff],
      [W - cOff - cSize, cOff],
      [cOff, H - cOff - cSize],
      [W - cOff - cSize, H - cOff - cSize]
    ].forEach(([cx, cy]) => ctx.fillRect(cx, cy, cSize, cSize));

    // 3. Deep Navy Header Band (#132B47)
    const hX = INNER_PAD + 1;
    const hY = INNER_PAD + 1;
    const hW = W - (INNER_PAD + 1) * 2;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(hX + 15, hY);
    ctx.arcTo(hX + hW, hY, hX + hW, hY + headerH, 15);
    ctx.lineTo(hX + hW, hY + headerH);
    ctx.lineTo(hX, hY + headerH);
    ctx.lineTo(hX, hY + 15);
    ctx.arcTo(hX, hY, hX + 15, hY, 15);
    ctx.closePath();
    const navyGrad = ctx.createLinearGradient(hX, hY, hX + hW, hY + headerH);
    navyGrad.addColorStop(0, '#132B47');
    navyGrad.addColorStop(0.5, '#1D3E63');
    navyGrad.addColorStop(1, '#132B47');
    ctx.fillStyle = navyGrad;
    ctx.fill();
    ctx.restore();

    // Gold bottom rule beneath navy header
    ctx.fillStyle = '#D4AF4A';
    ctx.fillRect(hX, hY + headerH - 4, hW, 4);

    // Logo or Monogram centered in header
    let curY = hY + 32;
    const logoSize = 96;
    if (logoImg) {
      ctx.save();
      const lx = W / 2 - logoSize / 2;
      drawRoundedRect(ctx, lx, curY, logoSize, logoSize, 20);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.clip();
      const scale = Math.min(logoSize / logoImg.width, logoSize / logoImg.height);
      const dw = logoImg.width * scale;
      const dh = logoImg.height * scale;
      ctx.drawImage(logoImg, W / 2 - dw / 2, curY + logoSize / 2 - dh / 2, dw, dh);
      ctx.restore();
      ctx.strokeStyle = '#D4AF4A';
      ctx.lineWidth = 2.5;
      drawRoundedRect(ctx, lx, curY, logoSize, logoSize, 20);
      ctx.stroke();
    } else {
      drawCanvasMonogram(ctx, W / 2, curY + logoSize / 2, logoSize);
    }
    curY += logoSize + 20;

    // Madrasa / Institution Name prominently centered
    if (madrasaLines.length) {
      const mIsAr = isArabicText(n.madrasaName);
      ctx.direction = mIsAr ? 'rtl' : 'ltr';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#F3D98B';
      ctx.font = `700 36px ${mIsAr ? FONT_AR : FONT_EN}`;
      madrasaLines.forEach(line => {
        ctx.fillText(line, W / 2, curY);
        curY += 46;
      });
      curY += 8;
    }

    // Gold decorative divider line inside header
    ctx.strokeStyle = 'rgba(212, 175, 74, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 140, curY);
    ctx.lineTo(W / 2 + 140, curY);
    ctx.stroke();
    curY += 16;

    // Official Heading
    ctx.textAlign = 'center';
    if (isBi) {
      ctx.direction = 'rtl';
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `700 40px ${FONT_AR}`;
      ctx.fillText('إشعار إجازة رسمي', W / 2, curY);
      curY += 50;
      ctx.direction = 'ltr';
      ctx.fillStyle = 'rgba(255, 255, 255, 0.90)';
      ctx.font = `700 22px ${FONT_EN}`;
      ctx.fillText('OFFICIAL CLASS HOLIDAY NOTICE', W / 2, curY);
    } else if (isAr) {
      ctx.direction = 'rtl';
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `700 42px ${FONT_AR}`;
      ctx.fillText('إشعار إجازة رسمي', W / 2, curY);
    } else {
      ctx.direction = 'ltr';
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `700 30px ${FONT_EN}`;
      ctx.fillText('OFFICIAL CLASS HOLIDAY NOTICE', W / 2, curY + 6);
    }

    // 4. Greeting Line
    curY = hY + headerH + 34;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#132B47';
    if (isBi) {
      ctx.direction = 'rtl';
      ctx.font = `700 27px ${FONT_AR}`;
      ctx.fillText('السلام عليكم ورحمة الله وبركاته', W / 2, curY);
      curY += 50;
    } else if (isAr) {
      ctx.direction = 'rtl';
      ctx.font = `700 29px ${FONT_AR}`;
      ctx.fillText('السلام عليكم ورحمة الله وبركاته', W / 2, curY);
      curY += 52;
    } else {
      ctx.direction = 'ltr';
      ctx.font = `600 23px ${FONT_EN}`;
      ctx.fillText('Assalamu Alaikum wa Rahmatullahi wa Barakatuh', W / 2, curY + 4);
      curY += 50;
    }

    // 5. Structured Metadata Rows
    layoutRows.forEach((row) => {
      drawRoundedRect(ctx, CONTENT_L, curY, CONTENT_W, row.height, 14);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = 'rgba(19, 43, 71, 0.12)';
      ctx.stroke();

      // Gold leading accent bar inside each metadata row
      ctx.fillStyle = '#D4AF4A';
      if (isAr || isBi) {
        ctx.fillRect(CONTENT_R - 5, curY + 10, 5, row.height - 20);
      } else {
        ctx.fillRect(CONTENT_L, curY + 10, 5, row.height - 20);
      }

      if (row.isBi) {
        // Label line: Arabic on right, English on left
        ctx.direction = 'rtl';
        ctx.textAlign = 'right';
        ctx.fillStyle = '#64748B';
        ctx.font = `700 21px ${FONT_AR}`;
        ctx.fillText(row.labelAr, CONTENT_R - 22, curY + 10);

        ctx.direction = 'ltr';
        ctx.textAlign = 'left';
        ctx.fillStyle = '#64748B';
        ctx.font = `700 17px ${FONT_EN}`;
        ctx.fillText(row.labelEn.toUpperCase(), CONTENT_L + 22, curY + 14);

        let ry = curY + 42;
        ctx.direction = 'rtl';
        ctx.textAlign = 'right';
        ctx.fillStyle = '#132B47';
        ctx.font = `700 27px ${FONT_AR}`;
        row.linesAr.forEach(line => {
          ctx.fillText(line, CONTENT_R - 22, ry);
          ry += 38;
        });

        if (row.linesEn.length) {
          ry += 4;
          ctx.direction = 'ltr';
          ctx.textAlign = 'left';
          ctx.fillStyle = '#2B486B';
          ctx.font = `600 22px ${FONT_EN}`;
          row.linesEn.forEach(line => {
            ctx.fillText(line, CONTENT_L + 22, ry);
            ry += 30;
          });
        }
      } else if (isAr) {
        ctx.direction = 'rtl';
        ctx.textAlign = 'right';
        ctx.fillStyle = '#54667B';
        ctx.font = row.labelFont;
        ctx.fillText(row.label, CONTENT_R - 22, curY + 18);

        ctx.fillStyle = '#132B47';
        ctx.font = row.valFont;
        let ry = curY + 14;
        row.valLines.forEach(line => {
          ctx.fillText(line, CONTENT_R - 235, ry);
          ry += 40;
        });
      } else {
        ctx.direction = 'ltr';
        ctx.textAlign = 'left';
        ctx.fillStyle = '#54667B';
        ctx.font = row.labelFont;
        ctx.fillText(row.label, CONTENT_L + 22, curY + 22);

        ctx.fillStyle = '#132B47';
        ctx.font = row.valFont;
        let ry = curY + 18;
        row.valLines.forEach(line => {
          ctx.fillText(line, CONTENT_L + 235, ry);
          ry += 34;
        });
      }

      curY += row.height + 10;
    });

    // 6. Optional Formal Note Callout Box
    if (n.note && noteLines.length) {
      curY += 12;
      drawRoundedRect(ctx, CONTENT_L, curY, CONTENT_W, noteBoxH, 14);
      ctx.fillStyle = 'rgba(212, 175, 74, 0.11)';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = 'rgba(212, 175, 74, 0.55)';
      ctx.stroke();

      const noteIsAr = isArabicText(n.note);
      ctx.direction = isAr || isBi ? 'rtl' : 'ltr';
      ctx.textAlign = isAr || isBi ? 'right' : 'left';
      ctx.fillStyle = '#8C6A1B';
      ctx.font = (isAr || isBi) ? `700 22px ${FONT_AR}` : `700 18px ${FONT_EN}`;
      const nTitle = isBi ? 'ملاحظة | Official Note' : (isAr ? 'ملاحظة وتوجيه' : 'OFFICIAL NOTE');
      ctx.fillText(nTitle, isAr || isBi ? (CONTENT_R - 24) : (CONTENT_L + 24), curY + 12);

      let ny = curY + 46;
      ctx.direction = noteIsAr ? 'rtl' : 'ltr';
      ctx.textAlign = noteIsAr ? 'right' : 'left';
      ctx.fillStyle = '#132B47';
      ctx.font = noteIsAr ? `400 26px ${FONT_AR}` : `400 22px ${FONT_EN}`;
      noteLines.forEach(line => {
        ctx.fillText(line, noteIsAr ? (CONTENT_R - 24) : (CONTENT_L + 24), ny);
        ny += noteIsAr ? 38 : 32;
      });
    }

    // 7. Bottom Formal Footer (Issue Date + Teacher Signature / Issued By)
    const footTop = H - INNER_PAD - footerH - 8;
    ctx.strokeStyle = 'rgba(212, 175, 74, 0.65)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(CONTENT_L, footTop);
    ctx.lineTo(CONTENT_R, footTop);
    ctx.stroke();

    const colY = footTop + 22;
    const issueAr = formatDateLine(n.issueDate, 'ar', n.includeHijri, false);
    const issueEn = formatDateLine(n.issueDate, 'en', n.includeHijri, false);
    const teacherDisp = n.teacherName || (isAr ? 'إدارة الحلقة' : 'Class Administration');
    const subDisp = [n.className, n.madrasaName].filter(Boolean).join(' — ');

    if (isAr || isBi) {
      // Right column: Issue Date
      ctx.direction = 'rtl';
      ctx.textAlign = 'right';
      ctx.fillStyle = '#64748B';
      ctx.font = `700 20px ${FONT_AR}`;
      ctx.fillText(isBi ? 'تاريخ الإصدار | Issue Date' : 'تاريخ الإصدار', CONTENT_R, colY);

      ctx.fillStyle = '#132B47';
      ctx.font = `700 24px ${FONT_AR}`;
      ctx.fillText(issueAr, CONTENT_R, colY + 32);

      if (isBi && issueEn) {
        ctx.direction = 'ltr';
        ctx.textAlign = 'right';
        ctx.fillStyle = '#54667B';
        ctx.font = `600 18px ${FONT_EN}`;
        ctx.fillText(issueEn, CONTENT_R, colY + 68);
      }

      // Left column: Teacher Signature / Issued By
      ctx.direction = isArabicText(teacherDisp) ? 'rtl' : 'ltr';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#64748B';
      ctx.font = `700 20px ${FONT_AR}`;
      ctx.fillText(isBi ? 'توقيع المعلم | Issued By' : 'صادر عن / توقيع المعلم', CONTENT_L, colY);

      ctx.fillStyle = '#132B47';
      ctx.font = `700 26px ${isArabicText(teacherDisp) ? FONT_AR : FONT_EN}`;
      ctx.fillText(teacherDisp, CONTENT_L, colY + 32);

      if (subDisp) {
        ctx.fillStyle = '#54667B';
        ctx.font = `600 20px ${isArabicText(subDisp) ? FONT_AR : FONT_EN}`;
        const subTrim = subDisp.length > 40 ? subDisp.slice(0, 39) + '…' : subDisp;
        ctx.fillText(subTrim, CONTENT_L, colY + 68);
      }

      ctx.strokeStyle = 'rgba(19, 43, 71, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(CONTENT_L, colY + 116);
      ctx.lineTo(CONTENT_L + 260, colY + 116);
      ctx.stroke();
    } else {
      // LTR English layout: Issue Date on left, Teacher Signature on right
      ctx.direction = 'ltr';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#64748B';
      ctx.font = `700 17px ${FONT_EN}`;
      ctx.fillText('ISSUE DATE', CONTENT_L, colY);

      ctx.fillStyle = '#132B47';
      ctx.font = `600 21px ${FONT_EN}`;
      ctx.fillText(issueEn, CONTENT_L, colY + 30);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#64748B';
      ctx.font = `700 17px ${FONT_EN}`;
      ctx.fillText('TEACHER SIGNATURE / ISSUED BY', CONTENT_R, colY);

      ctx.fillStyle = '#132B47';
      ctx.font = `700 23px ${isArabicText(teacherDisp) ? FONT_AR : FONT_EN}`;
      ctx.fillText(teacherDisp, CONTENT_R, colY + 30);

      if (subDisp) {
        ctx.fillStyle = '#54667B';
        ctx.font = `600 18px ${isArabicText(subDisp) ? FONT_AR : FONT_EN}`;
        const subTrim = subDisp.length > 42 ? subDisp.slice(0, 41) + '…' : subDisp;
        ctx.fillText(subTrim, CONTENT_R, colY + 64);
      }

      ctx.strokeStyle = 'rgba(19, 43, 71, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(CONTENT_R - 260, colY + 112);
      ctx.lineTo(CONTENT_R, colY + 112);
      ctx.stroke();
    }

    return canvas;
  }

  function canvasToPngBlob(canvas) {
    if (globalScope.TahfidhCanvasExport && typeof globalScope.TahfidhCanvasExport.canvasToPngBlob === 'function') {
      return globalScope.TahfidhCanvasExport.canvasToPngBlob(canvas);
    }
    return new Promise(function (resolve, reject) {
      if (!canvas) { reject(new Error('missing_canvas')); return; }
      if (typeof canvas.toBlob === 'function') {
        canvas.toBlob(function (blob) {
          if (blob && blob.size > 0) resolve(blob);
          else {
            try {
              const dataUrl = canvas.toDataURL('image/png');
              const bin = atob(dataUrl.split(',')[1]);
              const arr = new Uint8Array(bin.length);
              for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
              resolve(new Blob([arr], { type: 'image/png' }));
            } catch (err) {
              reject(err);
            }
          }
        }, 'image/png');
        return;
      }
      try {
        const dataUrl = canvas.toDataURL('image/png');
        const bin = atob(dataUrl.split(',')[1]);
        const arr = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
        resolve(new Blob([arr], { type: 'image/png' }));
      } catch (err) {
        reject(err);
      }
    });
  }

  function triggerBlobDownload(blob, filename) {
    if (globalScope.TahfidhCanvasExport && typeof globalScope.TahfidhCanvasExport.triggerBlobDownload === 'function') {
      globalScope.TahfidhCanvasExport.triggerBlobDownload(blob, filename);
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      try { document.body.removeChild(a); } catch (_) {}
      try { URL.revokeObjectURL(url); } catch (_) {}
    }, 5000);
  }

  async function copyTextToClipboard(text) {
    if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch (_) {}
    }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return Boolean(ok);
    } catch (_) {
      return false;
    }
  }

  async function shareNoticeText(rawPayload) {
    const n = normalizeNoticePayload(rawPayload);
    const text = buildOfficialNoticeText(n);
    const isAr = (typeof getLang === 'function' ? getLang() : 'ar') === 'ar';
    const title = n.occasion || (isAr ? 'إشعار إجازة رسمي' : 'Official Class Holiday Notice');

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title, text });
        return { method: 'share', ok: true };
      } catch (err) {
        if (err && err.name === 'AbortError') return { method: 'cancelled', ok: false };
      }
    }
    const copied = await copyTextToClipboard(text);
    return { method: 'clipboard', ok: copied };
  }

  async function downloadNoticePng(rawPayload) {
    const n = normalizeNoticePayload(rawPayload);
    const canvas = await renderOfficialNoticeCanvas(n);
    const blob = await canvasToPngBlob(canvas);
    const filename = buildNoticeFilename(n.className || n.madrasaName, n.startDate || n.issueDate);
    triggerBlobDownload(blob, filename);
    return { ok: true, filename, blob };
  }

  async function shareNoticePicture(rawPayload) {
    const n = normalizeNoticePayload(rawPayload);
    const canvas = await renderOfficialNoticeCanvas(n);
    const blob = await canvasToPngBlob(canvas);
    const filename = buildNoticeFilename(n.className || n.madrasaName, n.startDate || n.issueDate);
    const isAr = (typeof getLang === 'function' ? getLang() : 'ar') === 'ar';
    const title = n.occasion || (isAr ? 'إشعار إجازة رسمي' : 'Official Class Holiday Notice');
    const text = buildOfficialNoticeText(n);

    if (typeof File === 'function' && typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        const file = new File([blob], filename, { type: 'image/png' });
        if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file], title, text });
          return { method: 'share-file', ok: true, filename };
        }
      } catch (err) {
        if (err && err.name === 'AbortError') return { method: 'cancelled', ok: false, filename };
      }
    }

    // Fallback when device/browser cannot share files directly: download PNG cleanly
    triggerBlobDownload(blob, filename);
    return { method: 'download-fallback', ok: true, filename };
  }

  function supportsCopyImage() {
    return Boolean(
      typeof navigator !== 'undefined' &&
      navigator.clipboard &&
      typeof navigator.clipboard.write === 'function' &&
      typeof ClipboardItem === 'function'
    );
  }

  async function copyNoticeImageToClipboard(rawPayload) {
    if (!supportsCopyImage()) return { ok: false, unsupported: true };
    const n = normalizeNoticePayload(rawPayload);
    const canvas = await renderOfficialNoticeCanvas(n);
    const blob = await canvasToPngBlob(canvas);
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      return { ok: true };
    } catch (_) {
      return { ok: false };
    }
  }

  const api = {
    computeResumeDate,
    formatNoticeDateGregorian,
    formatNoticeDateShort,
    formatNoticeDateHijri,
    getDefaultHolidayNote,
    normalizeNoticePayload,
    buildNoticeFilename,
    buildOfficialNoticeText,
    renderOfficialNoticeCardHtml,
    renderOfficialNoticeCanvas,
    canvasToPngBlob,
    copyTextToClipboard,
    shareNoticeText,
    downloadNoticePng,
    shareNoticePicture,
    supportsCopyImage,
    copyNoticeImageToClipboard
  };

  globalScope.TahfidhHolidayNotice = api;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
