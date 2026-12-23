'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const canvasExport = require(path.join(ROOT, 'js', 'canvas-export.js'));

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

test('computeSafeCanvasMetrics renders wide reports at 2x (2480px+) and safely clamps very tall reports', () => {
  // Standard single-page A4 logical report (1240 x 1754) -> 2480 x 3508 = 8.7M px, <= 4096 edge
  const standard = canvasExport.computeSafeCanvasMetrics(1240, 1754, 2);
  assert.equal(standard.scale, 2);
  assert.equal(standard.pixelWidth, 2480);
  assert.equal(standard.pixelHeight, 3508);
  assert.equal(standard.clamped, false);

  // Very tall report (1240 x 3200) -> 2x would exceed 4096 height, must clamp safely
  const tall = canvasExport.computeSafeCanvasMetrics(1240, 3200, 2);
  assert.equal(tall.clamped, true);
  assert.ok(tall.pixelWidth <= canvasExport.MAX_CANVAS_EDGE, `width ${tall.pixelWidth} exceeded 4096`);
  assert.ok(tall.pixelHeight <= canvasExport.MAX_CANVAS_EDGE, `height ${tall.pixelHeight} exceeded 4096`);
  assert.ok(tall.totalPixels <= canvasExport.MAX_CANVAS_PIXELS, `area ${tall.totalPixels} exceeded 15M`);
  assert.ok(tall.scale >= 1.25, `expected stepped scale >= 1.25, got ${tall.scale}`);

  // Extremely tall report (1280 x 6000) -> must still clamp strictly under edge & pixel caps
  const extreme = canvasExport.computeSafeCanvasMetrics(1280, 6000, 3);
  assert.equal(extreme.clamped, true);
  assert.ok(extreme.pixelWidth <= canvasExport.MAX_CANVAS_EDGE);
  assert.ok(extreme.pixelHeight <= canvasExport.MAX_CANVAS_EDGE);
  assert.ok(extreme.totalPixels <= canvasExport.MAX_CANVAS_PIXELS);
  assert.ok(extreme.pixelWidth > 0 && extreme.pixelHeight > 0);
});

test('canvasToPngBlob strictly outputs image/png MIME type', async () => {
  let capturedMime = null;
  const mockCanvas = {
    toBlob(cb, mime) {
      capturedMime = mime;
      cb(new Blob([new Uint8Array([137, 80, 78, 71])], { type: mime }));
    }
  };
  const blob = await canvasExport.canvasToPngBlob(mockCanvas);
  assert.equal(capturedMime, 'image/png');
  assert.equal(blob.type, 'image/png');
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

test('renderSingleExamCanvas & renderReportToCanvases produce crisp 2x HiDPI dimensions (>= 2160px / >= 2480px)', () => {
  const createdCanvases = [];
  function makeMockCanvas() {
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
      stroke() {},
      fill() {},
      save() {},
      restore() {},
      clip() {},
      arc() {},
      arcTo() {},
      closePath() {},
      fillText() {},
      createLinearGradient() { return { addColorStop() {} }; },
      measureText(txt) { return { width: String(txt || '').length * 10 }; }
    };
    const c = {
      width: 0,
      height: 0,
      dataset: {},
      _ctx: ctx,
      getContext() { return ctx; },
      toBlob(cb, mime) { cb(new Blob([new Uint8Array([1])], { type: mime || 'image/png' })); }
    };
    createdCanvases.push(c);
    return c;
  }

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
    Promise,
    Blob,
    document: { createElement: (tag) => (tag === 'canvas' ? makeMockCanvas() : {}) },
    localDateStr: () => '2026-12-24',
    getLang: () => 'en',
    TahfidhCanvasExport: canvasExport,
    TahfidhExam: {
      getExamGrade: () => ({ ar: 'ممتاز', en: 'Excellent', color: '#196941', bg: '#D1FAE5' }),
      formatGradeBadgeText: (g, isAr) => (isAr ? g.ar : g.en),
      getExamDisplayScope: (ex) => ex.scopeLabel || 'Juz 30'
    }
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;

  const src = fs.readFileSync(path.join(ROOT, 'js', 'report-export.js'), 'utf8');
  vm.runInNewContext(src, sandbox, { filename: 'js/report-export.js' });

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
  assert.equal(examCanvas.width, 2160, 'Single-exam PNG must be 2160px wide (1080 @ 2x)');
  assert.ok(examCanvas.height >= 2700, `Single-exam PNG height should be >= 2700px, got ${examCanvas.height}`);
  assert.equal(examCanvas._ctx.imageSmoothingEnabled, true);
  assert.equal(examCanvas._ctx.imageSmoothingQuality, 'high');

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

  const fullCanvases = sandbox.TahfidhReportExport.renderReportToCanvases(fullReport, false, true);
  assert.equal(fullCanvases.length, 1);
  assert.equal(fullCanvases[0].width, 2480, 'Wide student report PNG must be 2480px wide (1240 @ 2x)');
  assert.ok(fullCanvases[0].height <= canvasExport.MAX_CANVAS_EDGE);
  assert.ok(fullCanvases[0].width * fullCanvases[0].height <= canvasExport.MAX_CANVAS_PIXELS);
  assert.equal(fullCanvases[0]._ctx.imageSmoothingQuality, 'high');
});

test('all report and notice image exporters use high-res rendering, image/png, and zero low-quality image/jpeg', () => {
  const reportsSrc = fs.readFileSync(path.join(ROOT, 'js', 'reports.js'), 'utf8');
  assert.ok(reportsSrc.includes('captureHighResReport'), 'js/reports.js must capture via desktop-width offscreen clone');
  assert.ok(reportsSrc.includes('width:1280px'), 'js/reports.js offscreen clone must use desktop width >= 1200px');
  assert.ok(reportsSrc.includes("'image/png'"), 'js/reports.js image export must output lossless image/png');
  assert.equal(reportsSrc.includes("'image/jpeg',0.92"), false, 'js/reports.js must not leave 0.92 JPEG');

  const reportExportSrc = fs.readFileSync(path.join(ROOT, 'js', 'report-export.js'), 'utf8');
  assert.ok(reportExportSrc.includes('createExportCanvas(W, H, 2)'), 'renderSingleExamCanvas must render at 2x');
  assert.ok(reportExportSrc.includes('exportCanvasToPngBlob'), 'js/report-export.js must export lossless PNG');
  assert.equal(reportExportSrc.includes('createA4PdfBlobFromCanvases(canvases, 0.92)'), false);

  const holidaySrc = fs.readFileSync(path.join(ROOT, 'js', 'holiday-notice.js'), 'utf8');
  assert.ok(holidaySrc.includes('TahfidhCanvasExport.createHiResCanvas'), 'holiday-notice must use shared HiDPI canvas helper');
  assert.equal(holidaySrc.includes('image/jpeg'), false, 'holiday-notice must not export JPEG');

  const absenceSrc = fs.readFileSync(path.join(ROOT, 'js', 'teacher-absence.js'), 'utf8');
  assert.ok(absenceSrc.includes('TahfidhCanvasExport.createHiResCanvas'), 'teacher-absence must use shared HiDPI canvas helper');
  assert.equal(absenceSrc.includes('image/jpeg'), false, 'teacher-absence must not export JPEG');

  const settingsSrc = fs.readFileSync(path.join(ROOT, 'js', 'settings.js'), 'utf8');
  assert.ok(settingsSrc.includes("compressImageFile(file, 640, 0.95, 'image/png')"), 'Madrasa logo should store crisp >= 512px PNG');

  const swSrc = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  assert.ok(swSrc.includes("'js/canvas-export.js'"), 'sw.js must precache js/canvas-export.js');
  assert.ok(swSrc.includes("const AUDIO_CACHE_NAME = 'tahfidh-quran-audio-v1'"), 'sw.js must preserve audio cache');
});
