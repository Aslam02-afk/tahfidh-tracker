// js/canvas-export.js — Shared High-Resolution, Mobile-Safe Canvas & PNG Export Helper
// Standardizes logical dimensions, HiDPI scaling, browser memory safety clamping,
// Amiri font readiness, crisp image smoothing, pixel-aligned borders, and lossless image/png output.
(function initTahfidhCanvasExport(root) {
  const MAX_CANVAS_EDGE = 4096;
  const MAX_CANVAS_PIXELS = 15000000; // 15M pixels — safe below iOS Safari / Android WebView ~16.7M limit
  const PORTRAIT_LOGICAL_WIDTH = 1080;
  const WIDE_REPORT_LOGICAL_WIDTH = 1280;

  const SCALE_STEPS = [3, 2.5, 2, 1.75, 1.5, 1.25, 1];

  /**
   * Compute crisp backing pixel dimensions while strictly respecting browser canvas limits
   * (max edge <= 4096px and total pixel area <= 15,000,000px).
   * Steps down smoothly only when tall reports would otherwise exceed mobile memory limits.
   */
  function computeSafeCanvasMetrics(logicalWidth, logicalHeight, preferredScale, opts) {
    const o = opts || {};
    const maxEdge = Math.max(512, Number(o.maxEdge) || MAX_CANVAS_EDGE);
    const maxPixels = Math.max(1000000, Number(o.maxPixels) || MAX_CANVAS_PIXELS);
    const lw = Math.max(1, Math.round(Number(logicalWidth) || PORTRAIT_LOGICAL_WIDTH));
    const lh = Math.max(1, Math.round(Number(logicalHeight) || 1350));
    const pref = Math.max(1, Number(preferredScale) || 2);

    const candidates = [pref];
    for (let i = 0; i < SCALE_STEPS.length; i++) {
      if (SCALE_STEPS[i] < pref && candidates.indexOf(SCALE_STEPS[i]) === -1) {
        candidates.push(SCALE_STEPS[i]);
      }
    }

    let chosenScale = null;
    for (let i = 0; i < candidates.length; i++) {
      const s = candidates[i];
      const pw = Math.round(lw * s);
      const ph = Math.round(lh * s);
      if (pw <= maxEdge && ph <= maxEdge && (pw * ph) <= maxPixels) {
        chosenScale = s;
        break;
      }
    }

    if (chosenScale == null) {
      const edgeScale = Math.min(maxEdge / lw, maxEdge / lh);
      const areaScale = Math.sqrt(maxPixels / (lw * lh));
      chosenScale = Math.max(0.5, Math.min(pref, edgeScale, areaScale));
      chosenScale = Math.floor(chosenScale * 100) / 100;
    }

    let pixelWidth = Math.max(1, Math.round(lw * chosenScale));
    let pixelHeight = Math.max(1, Math.round(lh * chosenScale));

    // Final hard safety guard against rounding pushing 1px over limit
    if (pixelWidth > maxEdge || pixelHeight > maxEdge || (pixelWidth * pixelHeight) > maxPixels) {
      const factor = Math.min(
        maxEdge / pixelWidth,
        maxEdge / pixelHeight,
        Math.sqrt(maxPixels / (pixelWidth * pixelHeight))
      );
      chosenScale = Math.max(0.25, Math.floor(chosenScale * factor * 100) / 100);
      pixelWidth = Math.max(1, Math.floor(lw * chosenScale));
      pixelHeight = Math.max(1, Math.floor(lh * chosenScale));
    }

    return {
      logicalWidth: lw,
      logicalHeight: lh,
      preferredScale: pref,
      scale: chosenScale,
      pixelWidth: pixelWidth,
      pixelHeight: pixelHeight,
      totalPixels: pixelWidth * pixelHeight,
      clamped: chosenScale < pref
    };
  }

  /**
   * Create a high-resolution offscreen canvas pre-scaled to logical coordinates
   * with high-quality image smoothing enabled.
   */
  function createHiResCanvas(logicalWidth, logicalHeight, preferredScale, opts) {
    const o = opts || {};
    const doc = o.document || (typeof document !== 'undefined' ? document : null);
    const metrics = computeSafeCanvasMetrics(logicalWidth, logicalHeight, preferredScale, o);
    const canvas = doc.createElement('canvas');
    canvas.width = metrics.pixelWidth;
    canvas.height = metrics.pixelHeight;
    if (canvas.dataset) {
      canvas.dataset.logicalWidth = String(metrics.logicalWidth);
      canvas.dataset.logicalHeight = String(metrics.logicalHeight);
      canvas.dataset.exportScale = String(metrics.scale);
    }

    const ctx = canvas.getContext('2d');
    if (ctx) {
      if (typeof ctx.scale === 'function') {
        ctx.scale(metrics.scale, metrics.scale);
      }
      ctx.imageSmoothingEnabled = true;
      if ('imageSmoothingQuality' in ctx) {
        ctx.imageSmoothingQuality = 'high';
      }
    }
    return { canvas: canvas, ctx: ctx, metrics: metrics };
  }

  /**
   * Snap coordinates to crisp pixel boundaries for sharp straight borders and dividers.
   */
  function snapCoord(v) {
    return Math.round(Number(v) || 0);
  }

  function snapRect(x, y, w, h) {
    const sx = Math.round(x);
    const sy = Math.round(y);
    const sw = Math.max(0, Math.round(w));
    const sh = Math.max(0, Math.round(h));
    return { x: sx, y: sy, w: sw, h: sh };
  }

  /**
   * Wait until bundled Amiri Arabic & UI fonts are loaded before measuring or drawing text.
   */
  async function ensureFontsReady(sampleText) {
    if (typeof document === 'undefined' || !document.fonts) return;
    const sample = sampleText || 'متتبع التحفيظ إشعار رسمي 0123456789';
    try {
      await Promise.allSettled([
        document.fonts.load('400 22px "Amiri"', sample),
        document.fonts.load('700 28px "Amiri"', sample),
        document.fonts.load('700 40px "Amiri"', sample)
      ]);
      if (document.fonts.ready) {
        await document.fonts.ready;
      }
    } catch (_) {
      // Proceed gracefully if Font Loading API is unavailable
    }
  }

  /**
   * Export a canvas strictly as a lossless image/png Blob.
   */
  function canvasToPngBlob(canvas) {
    return new Promise(function (resolve, reject) {
      if (!canvas) {
        reject(new Error('missing_canvas'));
        return;
      }
      if (typeof canvas.toBlob === 'function') {
        canvas.toBlob(function (blob) {
          if (blob) {
            if (blob.type === 'image/png') {
              resolve(blob);
            } else {
              resolve(new Blob([blob], { type: 'image/png' }));
            }
          } else {
            reject(new Error('png_blob_failed'));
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

  /**
   * Bilingual messaging-app anti-compression tip (zero emojis).
   */
  function getAntiCompressionTip(isAr) {
    return isAr
      ? 'للطباعة أو الإرسال بدون ضغط في واتساب/تيليجرام، حمّل صورة PNG وأرسلها كملف/مستند.'
      : 'For print or zero compression on WhatsApp/Telegram, download the PNG and send it as a File/Document.';
  }

  const api = {
    MAX_CANVAS_EDGE: MAX_CANVAS_EDGE,
    MAX_CANVAS_PIXELS: MAX_CANVAS_PIXELS,
    PORTRAIT_LOGICAL_WIDTH: PORTRAIT_LOGICAL_WIDTH,
    WIDE_REPORT_LOGICAL_WIDTH: WIDE_REPORT_LOGICAL_WIDTH,
    computeSafeCanvasMetrics: computeSafeCanvasMetrics,
    createHiResCanvas: createHiResCanvas,
    snapCoord: snapCoord,
    snapRect: snapRect,
    ensureFontsReady: ensureFontsReady,
    canvasToPngBlob: canvasToPngBlob,
    getAntiCompressionTip: getAntiCompressionTip
  };

  root.TahfidhCanvasExport = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
