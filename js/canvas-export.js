// js/canvas-export.js — Shared High-Resolution, Mobile-Safe Canvas, PNG & PDF Export Helper
// Standardizes logical dimensions, HiDPI scaling, mobile WebView/Safari memory safety clamping,
// timeout-guarded font readiness, crisp image smoothing, null-safe Blob/dataURL conversion,
// and reliable desktop + Android Chrome/TWA share & download delivery.
(function initTahfidhCanvasExport(root) {
  const MAX_CANVAS_EDGE = 3840;
  const MAX_CANVAS_PIXELS = 12500000; // 12.5M pixels — safe across Android WebView, Chrome & iOS Safari
  const PORTRAIT_LOGICAL_WIDTH = 1080;
  const WIDE_REPORT_LOGICAL_WIDTH = 1280;
  const FONT_READY_TIMEOUT_MS = 1800;
  const BLOB_REVOKE_DELAY_MS = 5000;

  const SCALE_STEPS = [3, 2.5, 2, 1.75, 1.5, 1.25, 1];

  /**
   * Compute crisp backing pixel dimensions while strictly respecting browser canvas limits
   * (max edge <= 3840px and total pixel area <= 12,500,000px).
   * Steps down smoothly only when tall reports would otherwise exceed mobile GPU memory limits.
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
    if (!doc || typeof doc.createElement !== 'function') {
      throw new Error('Canvas document context is unavailable');
    }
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
    if (!ctx) {
      throw new Error('Could not initialize 2D canvas context');
    }
    if (typeof ctx.scale === 'function') {
      ctx.scale(metrics.scale, metrics.scale);
    }
    ctx.imageSmoothingEnabled = true;
    if ('imageSmoothingQuality' in ctx) {
      ctx.imageSmoothingQuality = 'high';
    }
    return { canvas: canvas, ctx: ctx, metrics: metrics };
  }

  function snapCoord(v) {
    return Math.round(Number(v) || 0);
  }

  function snapRect(x, y, w, h) {
    return {
      x: Math.round(x),
      y: Math.round(y),
      w: Math.max(0, Math.round(w)),
      h: Math.max(0, Math.round(h))
    };
  }

  /**
   * Wait until bundled Amiri Arabic & UI fonts are loaded before measuring/drawing,
   * strictly bounded by a timeout race so slow/offline environments never hang export.
   */
  async function ensureFontsReady(sampleText, timeoutMs) {
    if (typeof document === 'undefined' || !document.fonts) return;
    const sample = sampleText || 'متتبع التحفيظ إشعار رسمي 0123456789';
    const ms = Math.max(300, Number(timeoutMs) || FONT_READY_TIMEOUT_MS);
    try {
      const fontWork = (async function () {
        if (typeof document.fonts.load === 'function') {
          await Promise.allSettled([
            document.fonts.load('400 22px "Amiri"', sample),
            document.fonts.load('700 28px "Amiri"', sample),
            document.fonts.load('700 40px "Amiri"', sample)
          ]);
        }
        if (document.fonts.ready) {
          await document.fonts.ready;
        }
      })();
      let timerId = null;
      const timeoutPromise = new Promise(function (resolve) {
        timerId = setTimeout(resolve, ms);
      });
      await Promise.race([fontWork, timeoutPromise]);
      if (timerId != null) clearTimeout(timerId);
    } catch (_) {
      // Proceed gracefully if Font Loading API is unavailable
    }
  }

  function dataUrlToBlob(dataUrl, fallbackMime) {
    const str = String(dataUrl || '');
    const commaIdx = str.indexOf(',');
    if (commaIdx < 0) throw new Error('Invalid canvas data URL');
    const b64 = str.slice(commaIdx + 1);
    if (!b64) throw new Error('Empty canvas image data');
    const mimeMatch = str.slice(0, commaIdx).match(/^data:([^;]+);base64$/i);
    const mime = (mimeMatch && mimeMatch[1]) || fallbackMime || 'image/png';
    if (typeof Buffer !== 'undefined' && typeof Buffer.from === 'function') {
      const buf = Buffer.from(b64, 'base64');
      if (!buf.length) throw new Error('Empty decoded image bytes');
      return new Blob([buf], { type: mime });
    }
    const bin = atob(b64);
    if (!bin.length) throw new Error('Empty decoded image bytes');
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return new Blob([arr], { type: mime });
  }

  function downscaleCanvasSafe(sourceCanvas, factor) {
    if (typeof document === 'undefined' || !sourceCanvas) return null;
    const sw = Number(sourceCanvas.width) || 0;
    const sh = Number(sourceCanvas.height) || 0;
    if (sw <= 0 || sh <= 0) return null;
    const f = Math.min(0.85, Math.max(0.35, Number(factor) || 0.72));
    const dw = Math.max(1, Math.round(sw * f));
    const dh = Math.max(1, Math.round(sh * f));
    const tmp = document.createElement('canvas');
    tmp.width = dw;
    tmp.height = dh;
    const tctx = tmp.getContext('2d');
    if (!tctx || typeof tctx.drawImage !== 'function') return null;
    tctx.imageSmoothingEnabled = true;
    if ('imageSmoothingQuality' in tctx) tctx.imageSmoothingQuality = 'high';
    tctx.drawImage(sourceCanvas, 0, 0, dw, dh);
    return tmp;
  }

  function _tryCanvasToPngBlobOnce(canvas) {
    return new Promise(function (resolve, reject) {
      if (!canvas) {
        reject(new Error('missing_canvas'));
        return;
      }
      const w = Number(canvas.width);
      const h = Number(canvas.height);
      if ((Number.isFinite(w) && w <= 0) || (Number.isFinite(h) && h <= 0)) {
        reject(new Error('empty_canvas_dimensions'));
        return;
      }
      function fallbackToDataUrl() {
        try {
          if (typeof canvas.toDataURL !== 'function') {
            reject(new Error('png_export_unavailable'));
            return;
          }
          const dataUrl = canvas.toDataURL('image/png');
          const blob = dataUrlToBlob(dataUrl, 'image/png');
          if (blob && blob.size > 0) resolve(blob);
          else reject(new Error('png_blob_empty'));
        } catch (err) {
          reject(err);
        }
      }

      if (typeof canvas.toBlob === 'function') {
        try {
          canvas.toBlob(function (blob) {
            if (blob && blob.size > 0) {
              resolve(blob.type === 'image/png' ? blob : new Blob([blob], { type: 'image/png' }));
            } else {
              fallbackToDataUrl();
            }
          }, 'image/png');
        } catch (_) {
          fallbackToDataUrl();
        }
        return;
      }
      fallbackToDataUrl();
    });
  }

  /**
   * Export a canvas strictly as a lossless, non-empty image/png Blob.
   * Falls back to toDataURL('image/png') and one safe downscale retry if a mobile browser
   * fails to allocate a full-size PNG buffer.
   */
  async function canvasToPngBlob(canvas) {
    try {
      return await _tryCanvasToPngBlobOnce(canvas);
    } catch (firstErr) {
      const reduced = downscaleCanvasSafe(canvas, 0.72);
      if (reduced) {
        return await _tryCanvasToPngBlobOnce(reduced);
      }
      throw firstErr;
    }
  }

  /**
   * Convert a canvas safely to a validated JPEG dataURL string (used by PDF builders).
   * Retries at slightly reduced scale if browser GPU memory returns empty "data:,".
   */
  function canvasToJpegDataUrl(canvas, quality) {
    const q = typeof quality === 'number' ? quality : 0.94;
    if (!canvas) throw new Error('missing_canvas');
    const tryEncode = function (targetCanvas, qual) {
      if (!targetCanvas || typeof targetCanvas.toDataURL !== 'function') {
        throw new Error('canvas_toDataURL_unavailable');
      }
      const dataUrl = targetCanvas.toDataURL('image/jpeg', qual);
      if (!dataUrl || dataUrl === 'data:,' || dataUrl.indexOf(',') < 0 || dataUrl.length < 32) {
        throw new Error('empty_jpeg_data_url');
      }
      return dataUrl;
    };
    try {
      return tryEncode(canvas, q);
    } catch (firstErr) {
      const reduced = downscaleCanvasSafe(canvas, 0.72);
      if (reduced) {
        return tryEncode(reduced, Math.min(q, 0.90));
      }
      throw firstErr;
    }
  }

  /**
   * Trigger a reliable file download on both desktop and Android Chrome / TWA.
   * Delays URL.revokeObjectURL by 5000ms so mobile browsers finish reading the blob.
   */
  function triggerBlobDownload(blob, filename) {
    if (!blob || !blob.size) throw new Error('Cannot download an empty file');
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename || 'tahfidh-export.png';
    a.rel = 'noopener';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      try { if (a.parentNode) a.parentNode.removeChild(a); } catch (_) {}
      try { URL.revokeObjectURL(url); } catch (_) {}
    }, BLOB_REVOKE_DELAY_MS);
  }

  /**
   * Share a File via Web Share API when supported; catch AbortError as user cancel,
   * and ALWAYS fall back to triggerBlobDownload on any other error (e.g. NotAllowedError
   * when transient user activation expires after async rendering on mobile).
   */
  async function shareOrDownloadFile(blob, filename, title, text) {
    if (!blob || !blob.size) throw new Error('Generated export file is empty');
    if (typeof File === 'function' && typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        const file = new File([blob], filename, { type: blob.type || 'application/octet-stream' });
        if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
          const shareData = { files: [file], title: title || filename };
          if (text) shareData.text = text;
          await navigator.share(shareData);
          return 'shared';
        }
      } catch (err) {
        if (err && err.name === 'AbortError') return 'cancelled';
        // Any other Web Share error (NotAllowedError, DataError, InvalidStateError) falls through to download
      }
    }
    triggerBlobDownload(blob, filename);
    return 'downloaded';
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
    FONT_READY_TIMEOUT_MS: FONT_READY_TIMEOUT_MS,
    BLOB_REVOKE_DELAY_MS: BLOB_REVOKE_DELAY_MS,
    computeSafeCanvasMetrics: computeSafeCanvasMetrics,
    createHiResCanvas: createHiResCanvas,
    snapCoord: snapCoord,
    snapRect: snapRect,
    ensureFontsReady: ensureFontsReady,
    dataUrlToBlob: dataUrlToBlob,
    canvasToPngBlob: canvasToPngBlob,
    canvasToJpegDataUrl: canvasToJpegDataUrl,
    triggerBlobDownload: triggerBlobDownload,
    shareOrDownloadFile: shareOrDownloadFile,
    getAntiCompressionTip: getAntiCompressionTip
  };

  root.TahfidhCanvasExport = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
