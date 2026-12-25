'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const canvasExport = require(path.join(ROOT, 'js', 'canvas-export.js'));

function makeMockCanvasFactory() {
  const created = [];
  function create() {
    const ctx = {
      direction: 'ltr',
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 1,
      font: '',
      textAlign: 'left',
      textBaseline: 'top',
      imageSmoothingEnabled: false,
      imageSmoothingQuality: 'low',
      _scaleX: 1,
      _scaleY: 1,
      scale(x, y) { this._scaleX = x; this._scaleY = y; },
      fillRect() {},
      strokeRect() {},
      beginPath() {},
      moveTo() {},
      lineTo() {},
      quadraticCurveTo() {},
      stroke() {},
      fill() {},
      save() {},
      restore() {},
      clip() {},
      arc() {},
      arcTo() {},
      closePath() {},
      fillText() {},
      drawImage() {},
      createLinearGradient() { return { addColorStop() {} }; },
      measureText(txt) { return { width: String(txt || '').length * 10 }; }
    };
    const fakeJpeg = 'data:image/jpeg;base64,' + Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0xff, 0xd9]).toString('base64');
    const fakePng  = 'data:image/png;base64,' + Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13]).toString('base64');
    const c = {
      width: 0,
      height: 0,
      dataset: {},
      _ctx: ctx,
      getContext() { return ctx; },
      toBlob(cb, mime) { cb(new Blob([new Uint8Array([137, 80, 78, 71])], { type: mime || 'image/png' })); },
      toDataURL(mime) { return mime === 'image/jpeg' ? fakeJpeg : fakePng; }
    };
    created.push(c);
    return c;
  }
  return { create, created };
}

test('computeSafeCanvasMetrics renders portrait notice/exam cards at 2160x2700 (2x) cleanly', () => {
  const m = canvasExport.computeSafeCanvasMetrics(1080, 1350, 2);
  assert.equal(m.scale, 2);
  assert.equal(m.pixelWidth, 2160);
  assert.equal(m.pixelHeight, 2700);
  assert.equal(m.clamped, false);
  assert.ok(m.pixelWidth <= canvasExport.MAX_CANVAS_EDGE);
  assert.ok(m.pixelHeight <= canvasExport.MAX_CANVAS_EDGE);
  assert.ok(m.totalPixels <= canvasExport.MAX_CANVAS_PIXELS);
});

test('computeSafeCanvasMetrics renders wide reports crisply and safely clamps tall reports under 3840px / 12.5M px', () => {
  const standard = canvasExport.computeSafeCanvasMetrics(1240, 1754, 2);
  assert.ok(standard.pixelWidth >= 2100, `expected crisp wide width >= 2100, got ${standard.pixelWidth}`);
  assert.ok(standard.pixelWidth <= canvasExport.MAX_CANVAS_EDGE);
  assert.ok(standard.pixelHeight <= canvasExport.MAX_CANVAS_EDGE);
  assert.ok(standard.totalPixels <= canvasExport.MAX_CANVAS_PIXELS);

  const tall = canvasExport.computeSafeCanvasMetrics(1240, 3200, 2);
  assert.equal(tall.clamped, true);
  assert.ok(tall.pixelWidth <= canvasExport.MAX_CANVAS_EDGE);
  assert.ok(tall.pixelHeight <= canvasExport.MAX_CANVAS_EDGE);
  assert.ok(tall.totalPixels <= canvasExport.MAX_CANVAS_PIXELS);

  const extreme = canvasExport.computeSafeCanvasMetrics(1280, 6000, 3);
  assert.equal(extreme.clamped, true);
  assert.ok(extreme.pixelWidth <= canvasExport.MAX_CANVAS_EDGE);
  assert.ok(extreme.pixelHeight <= canvasExport.MAX_CANVAS_EDGE);
  assert.ok(extreme.totalPixels <= canvasExport.MAX_CANVAS_PIXELS);
  assert.ok(extreme.pixelWidth > 0 && extreme.pixelHeight > 0);
});

test('canvasToPngBlob outputs image/png and falls back cleanly to toDataURL when toBlob returns null', async () => {
  const pngDataUrl = 'data:image/png;base64,' + Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]).toString('base64');
  const nullBlobCanvas = {
    width: 1080,
    height: 1350,
    toBlob(cb) { cb(null); },
    toDataURL(mime) {
      assert.equal(mime, 'image/png');
      return pngDataUrl;
    }
  };
  const blob = await canvasExport.canvasToPngBlob(nullBlobCanvas);
  assert.equal(blob.type, 'image/png');
  assert.ok(blob.size > 0);
});

test('ensureFontsReady resolves promptly even if document.fonts.ready never settles', async () => {
  const src = fs.readFileSync(path.join(ROOT, 'js', 'canvas-export.js'), 'utf8');
  const sb = {
    window: null,
    globalThis: null,
    setTimeout,
    clearTimeout,
    Promise,
    document: {
      fonts: {
        load: () => new Promise(() => {}),
        ready: new Promise(() => {})
      }
    }
  };
  sb.window = sb;
  sb.globalThis = sb;
  vm.runInNewContext(src, sb);
  const start = Date.now();
  await sb.TahfidhCanvasExport.ensureFontsReady('test', 300);
  const elapsed = Date.now() - start;
  assert.ok(elapsed < 1500, `ensureFontsReady hung for ${elapsed}ms`);
});

test('shareOrDownloadFile falls back to download on NotAllowedError and cancels cleanly on AbortError', async () => {
  const src = fs.readFileSync(path.join(ROOT, 'js', 'canvas-export.js'), 'utf8');
  let downloadedName = '';
  let revokedDelay = 0;
  let shareErr = null;
  const sb = {
    window: null,
    globalThis: null,
    Blob,
    File: class MockFile { constructor(parts, name, opts) { this.parts = parts; this.name = name; this.type = opts && opts.type; } },
    navigator: {
      canShare: () => true,
      share: async () => { throw shareErr; }
    },
    URL: {
      createObjectURL: () => 'blob:mock-1',
      revokeObjectURL: () => {}
    },
    setTimeout: (fn, delay) => { revokedDelay = delay; return 1; },
    clearTimeout: () => {},
    document: {
      body: { appendChild: () => {} },
      createElement: () => ({ click() {}, style: {}, set download(v) { downloadedName = v; } })
    }
  };
  sb.window = sb;
  sb.globalThis = sb;
  vm.runInNewContext(src, sb);

  const testBlob = new Blob([new Uint8Array([1, 2, 3, 4])], { type: 'image/png' });

  // 1. User cancelled -> 'cancelled', no download
  shareErr = Object.assign(new Error('User cancelled'), { name: 'AbortError' });
  const r1 = await sb.TahfidhCanvasExport.shareOrDownloadFile(testBlob, 'report.png', 'Report');
  assert.equal(r1, 'cancelled');
  assert.equal(downloadedName, '');

  // 2. Gesture expired (NotAllowedError) -> automatic download fallback with >= 5000ms revoke delay
  shareErr = Object.assign(new Error('Must be handling a user gesture'), { name: 'NotAllowedError' });
  const r2 = await sb.TahfidhCanvasExport.shareOrDownloadFile(testBlob, 'report.png', 'Report');
  assert.equal(r2, 'downloaded');
  assert.equal(downloadedName, 'report.png');
  assert.ok(revokedDelay >= 5000, `Expected >= 5000ms revoke delay, got ${revokedDelay}`);
});

test('bilingual anti-compression tip exists in both languages with zero emojis', () => {
  const ar = canvasExport.getAntiCompressionTip(true);
  const en = canvasExport.getAntiCompressionTip(false);
  assert.ok(ar.includes('PNG'));
  assert.ok(en.includes('PNG') && en.includes('File/Document'));
  const emojiRe = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
  assert.equal(emojiRe.test(ar), false);
  assert.equal(emojiRe.test(en), false);
});

test('renderSingleExamCanvas, renderReportToCanvases, OfflinePdfWriter, HolidayNotice & TeacherAbsence all produce valid non-empty PNG & PDF outputs', async () => {
  const factory = makeMockCanvasFactory();
  const sandbox = {
    window: null,
    globalThis: null,
    console,
    Date,
    Math,
    Number,
    String,
    Array,
    Object,
    Set,
    Map,
    Promise,
    Blob,
    Uint8Array,
    Buffer,
    TextDecoder,
    atob: (s) => Buffer.from(s, 'base64').toString('binary'),
    setTimeout,
    clearTimeout,
    document: { createElement: (tag) => (tag === 'canvas' ? factory.create() : {}) },
    localDateStr: () => '2026-12-24',
    getLang: () => 'ar',
    TahfidhExam: {
      getExamGrade: () => ({ ar: 'ممتاز', en: 'Excellent', color: '#196941', bg: '#D1FAE5' }),
      formatGradeBadgeText: (g, isAr) => (isAr ? g.ar : g.en),
      getExamDisplayScope: (ex) => ex.scopeLabel || 'Juz 30'
    }
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;

  // Load real scripts into the shared browser-like sandbox
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'js', 'canvas-export.js'), 'utf8'), sandbox, { filename: 'js/canvas-export.js' });
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'js', 'vendor', 'offline-pdf.js'), 'utf8'), sandbox, { filename: 'js/vendor/offline-pdf.js' });
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'js', 'report-export.js'), 'utf8'), sandbox, { filename: 'js/report-export.js' });
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'js', 'holiday-notice.js'), 'utf8'), sandbox, { filename: 'js/holiday-notice.js' });
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'js', 'teacher-absence.js'), 'utf8'), sandbox, { filename: 'js/teacher-absence.js' });

  // 1. Single Exam PNG + PDF
  const singleReport = {
    isSingleExam: true,
    examId: 'ex-1',
    madrasaName: 'Al Hudaa Academy',
    className: 'Fajr Halaqah',
    teacherName: 'Ustadh Ahmad',
    student: { id: 's1', name: 'Yusuf Ali' },
    halaqah: { id: 'c1', name: 'Fajr Halaqah' },
    exam: {
      id: 'ex-1',
      date: '2026-12-24',
      scopeLabel: 'Juz 30',
      percentage: 96,
      gradeAr: 'ممتاز',
      gradeEn: 'Excellent',
      hifdhScore: 68,
      tajweedScore: 19,
      fluencyScore: 9,
      note: 'Strong memorization and clear tajweed.'
    },
    passed: true
  };
  const examCanvas = sandbox.TahfidhReportExport.renderSingleExamCanvas(singleReport, false);
  assert.equal(examCanvas.width, 2160);
  assert.ok(examCanvas.height >= 2700);
  const examPng = await sandbox.TahfidhCanvasExport.canvasToPngBlob(examCanvas);
  assert.equal(examPng.type, 'image/png');
  assert.ok(examPng.size > 0);
  const examPdf = sandbox.OfflinePdfWriter.createA4PdfBlobFromCanvases([examCanvas], 0.95);
  assert.equal(examPdf.type, 'application/pdf');
  assert.ok(examPdf.size > 100);
  const examPdfHead = new TextDecoder().decode(new Uint8Array(await examPdf.slice(0, 8).arrayBuffer()));
  assert.ok(examPdfHead.startsWith('%PDF-1.4'));

  // 2. Full Student Record PNG + PDF
  const fullReport = {
    scope: 'full',
    fromDate: '',
    toDate: '',
    student: { id: 's1', name: 'Yusuf Ali' },
    halaqah: { id: 'c1', name: 'Fajr Halaqah' },
    exams: [singleReport.exam],
    records: [
      { date: '2026-12-24', attendance: 'present', tahfidh: { surahFrom: 'Al-Mulk', ayahFrom: 1, ayahTo: 15, score: 95 } }
    ],
    stats: { presentCount: 1, lateCount: 0, absentCount: 0, totalExams: 1, avgExamPct: 96 }
  };
  const fullPngCanvases = sandbox.TahfidhReportExport.renderReportToCanvases(fullReport, false, true);
  assert.equal(fullPngCanvases.length, 1);
  assert.ok(fullPngCanvases[0].width >= 2100);
  const fullPdfCanvases = sandbox.TahfidhReportExport.renderReportToCanvases(fullReport, false, false);
  const fullPdf = sandbox.OfflinePdfWriter.createA4PdfBlobFromCanvases(fullPdfCanvases, 0.95);
  assert.ok(fullPdf.size > 100);

  // 3. Holiday Notice PNG (catches the previous `ReferenceError: root is not defined` regression!)
  const holidayCanvas = await sandbox.TahfidhHolidayNotice.renderOfficialNoticeCanvas({
    lang: 'bilingual',
    madrasaName: 'Al Hudaa Academy',
    className: 'Fajr Halaqah',
    teacherName: 'Ustadh Ahmad',
    occasion: 'Midterm Break',
    startDate: '2026-12-26',
    endDate: '2026-12-27'
  });
  assert.equal(holidayCanvas.width, 2160);
  const holidayPng = await sandbox.TahfidhHolidayNotice.canvasToPngBlob(holidayCanvas);
  assert.equal(holidayPng.type, 'image/png');
  assert.ok(holidayPng.size > 0);

  // 4. Teacher's Absence Notice PNG
  const absenceCanvas = await sandbox.TahfidhTeacherAbsence.renderOfficialAbsenceCanvas({
    lang: 'bilingual',
    madrasaName: 'Al Hudaa Academy',
    className: 'Fajr Halaqah',
    teacherName: 'Ustadh Ahmad',
    mode: 'cancelled',
    fromDate: '2026-12-25',
    toDate: '2026-12-26',
    protectAttendance: true
  });
  assert.equal(absenceCanvas.width, 2160);
  const absencePng = await sandbox.TahfidhCanvasExport.canvasToPngBlob(absenceCanvas);
  assert.equal(absencePng.type, 'image/png');
  assert.ok(absencePng.size > 0);

  // 5. OfflinePdfWriter recovers via downscale when a large canvas returns "data:,",
  // and throws cleanly on unrecoverable 0-size / blank canvases instead of writing a corrupt PDF
  const recoveredPdf = sandbox.OfflinePdfWriter.createA4PdfBlobFromCanvases([
    { width: 100, height: 100, toDataURL: () => 'data:,' }
  ]);
  assert.ok(recoveredPdf.size > 100);
  assert.throws(() => {
    sandbox.OfflinePdfWriter.createA4PdfBlobFromCanvases([{ width: 0, height: 0, toDataURL: () => 'data:,' }]);
  }, /empty|JPEG|Invalid/i);
});

test('buildReportHTML generates valid img & pdf scripts with base href, offline PDF fallback, Web Share fallback & error banner', () => {
  const reportsCode = fs.readFileSync(path.join(ROOT, 'js', 'reports.js'), 'utf8');
  const sb = {
    window: null,
    localStorage: { getItem: () => 'ar' },
    getLang: () => 'ar',
    t: k => k,
    escapeHtml: s => String(s || ''),
    safePhotoUrl: () => '',
    ttIcon: () => '',
    toLocaleDigits: x => String(x),
    computeAttendanceSummary: () => ({ absentCount: 0, lateCount: 0, excusedCount: 0, heldSessions: 1 }),
    getHolidayRangesInPeriod: () => [],
    getTeacherAbsencesInPeriod: () => [],
    getStudentExams: () => [],
    location: { origin: 'https://tahfidh-tracker.vercel.app' },
    Date, Math, Array, Object, Set, Map, String, Number
  };
  sb.window = sb;
  vm.runInNewContext(reportsCode, sb);

  for (const fmt of ['img', 'pdf']) {
    const html = sb.buildReportHTML(
      { id: 's1', name: 'Ali', course: 'hifdh' },
      { id: 'c1', name: 'Class 1', teacher: 'Ustadh' },
      [], false, true, 'ar-SA', 'تقرير الحفظ', 'P', fmt, '2026-12-20', '2026-12-25'
    );
    assert.ok(html.includes('<base href="https://tahfidh-tracker.vercel.app/">'));
    assert.ok(html.includes('id="reportErrBanner"'));
    assert.ok(html.includes('_shareOrDownloadReport'));
    assert.ok(html.includes('5000'));
    if (fmt === 'pdf') {
      assert.ok(html.includes('js/vendor/offline-pdf.js'));
      assert.ok(html.includes('OfflinePdfWriter'));
    }
    const m = html.match(/<script>([\s\S]*?)<\/script>\s*<\/body>/);
    assert.ok(m && m[1], `Missing inline shareScript for ${fmt}`);
    assert.doesNotThrow(() => new Function(m[1]), `Syntax error in generated ${fmt} shareScript`);
  }
});

test('all export HTML pages wire js/canvas-export.js, sw.js precaches it, and holiday-notice has zero undefined root refs', () => {
  const pages = [
    'holidays.html',
    'class-settings.html',
    'teacher-absence.html',
    'class.html',
    'student-detail.html',
    'live-exam.html',
    'record.html'
  ];
  for (const p of pages) {
    const html = fs.readFileSync(path.join(ROOT, p), 'utf8');
    assert.ok(html.includes('js/canvas-export.js'), `${p} must include js/canvas-export.js`);
  }

  const holidaySrc = fs.readFileSync(path.join(ROOT, 'js', 'holiday-notice.js'), 'utf8');
  assert.equal(/\broot\.TahfidhCanvasExport\b/.test(holidaySrc), false, 'holiday-notice.js must use globalScope, not root');
  assert.equal(holidaySrc.includes('image/jpeg'), false);

  const absenceSrc = fs.readFileSync(path.join(ROOT, 'js', 'teacher-absence.js'), 'utf8');
  assert.ok(absenceSrc.includes('TahfidhCanvasExport.createHiResCanvas'));
  assert.equal(absenceSrc.includes('image/jpeg'), false);

  const reportExportSrc = fs.readFileSync(path.join(ROOT, 'js', 'report-export.js'), 'utf8');
  assert.ok(reportExportSrc.includes('single exam export failed'), 'openSingleExamShareModal must catch & display errors');

  const swSrc = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  assert.ok(swSrc.includes("'js/canvas-export.js'"));
  assert.ok(swSrc.includes("const AUDIO_CACHE_NAME = 'tahfidh-quran-audio-v1'"));
});
