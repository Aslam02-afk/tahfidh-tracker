// js/vendor/offline-pdf.js — Zero-dependency offline A4 PDF 1.4 binary builder (embeds JPEG canvas pages)
// Renders pixel-perfect Arabic RTL & English LTR reports 100% offline with no external CDN.
(function initOfflinePdfWriter(globalScope) {
  const A4_WIDTH_PT  = 595.28;
  const A4_HEIGHT_PT = 841.89;

  function asciiBytes(str) {
    const out = new Uint8Array(str.length);
    for (let i = 0; i < str.length; i++) out[i] = str.charCodeAt(i) & 0xff;
    return out;
  }

  function dataUrlToUint8Array(dataUrl) {
    const idx = String(dataUrl || '').indexOf(',');
    if (idx < 0) throw new Error('Invalid image data URL');
    const b64 = dataUrl.slice(idx + 1);
    if (typeof Buffer !== 'undefined' && typeof Buffer.from === 'function') {
      return new Uint8Array(Buffer.from(b64, 'base64'));
    }
    const bin = atob(b64);
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return arr;
  }

  function concatByteChunks(chunks) {
    let total = 0;
    for (let i = 0; i < chunks.length; i++) total += chunks[i].length;
    const merged = new Uint8Array(total);
    let offset = 0;
    for (let i = 0; i < chunks.length; i++) {
      merged.set(chunks[i], offset);
      offset += chunks[i].length;
    }
    return merged;
  }

  /**
   * Builds a standards-compliant multi-page A4 PDF (Uint8Array) from JPEG page descriptors:
   * pages = [{ jpegBytes: Uint8Array, widthPx: number, heightPx: number }, ...]
   */
  function buildA4PdfBytes(pages) {
    if (!Array.isArray(pages) || !pages.length) {
      throw new Error('At least one page is required to build a PDF');
    }

    // Object numbering:
    // 1: Catalog, 2: Pages
    // For each page i (0-based):
    //   pageObj = 3 + i * 3
    //   imgObj  = 4 + i * 3
    //   cntObj  = 5 + i * 3
    const chunks = [];
    const offsets = [0]; // index 0 unused (object 0)
    let bytePos = 0;

    function pushBytes(u8) {
      chunks.push(u8);
      bytePos += u8.length;
    }

    function pushAscii(str) {
      pushBytes(asciiBytes(str));
    }

    // Header (binary comment marks binary PDF streams)
    pushAscii('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n');

    const pageObjIds = pages.map((_, i) => 3 + i * 3);

    // Obj 1: Catalog
    offsets[1] = bytePos;
    pushAscii('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

    // Obj 2: Pages
    offsets[2] = bytePos;
    pushAscii('2 0 obj\n<< /Type /Pages /Kids [' + pageObjIds.map(id => id + ' 0 R').join(' ') + '] /Count ' + pages.length + ' >>\nendobj\n');

    for (let i = 0; i < pages.length; i++) {
      const p = pages[i];
      const pageId = 3 + i * 3;
      const imgId  = 4 + i * 3;
      const cntId  = 5 + i * 3;
      const imgName = '/Im' + (i + 1);

      const wPx = Math.max(1, Number(p.widthPx) || 1240);
      const hPx = Math.max(1, Number(p.heightPx) || 1754);
      const scale = Math.min(A4_WIDTH_PT / wPx, A4_HEIGHT_PT / hPx);
      const drawW = (wPx * scale).toFixed(2);
      const drawH = (hPx * scale).toFixed(2);
      const drawX = ((A4_WIDTH_PT - Number(drawW)) / 2).toFixed(2);
      const drawY = (A4_HEIGHT_PT - Number(drawH)).toFixed(2);

      // Page object
      offsets[pageId] = bytePos;
      pushAscii(
        pageId + ' 0 obj\n' +
        '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + A4_WIDTH_PT + ' ' + A4_HEIGHT_PT + '] ' +
        '/Resources << /XObject << ' + imgName + ' ' + imgId + ' 0 R >> >> ' +
        '/Contents ' + cntId + ' 0 R >>\nendobj\n'
      );

      // Image XObject (DCTDecode / JPEG)
      offsets[imgId] = bytePos;
      pushAscii(
        imgId + ' 0 obj\n' +
        '<< /Type /XObject /Subtype /Image /Width ' + wPx + ' /Height ' + hPx + ' ' +
        '/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + p.jpegBytes.length + ' >>\n' +
        'stream\n'
      );
      pushBytes(p.jpegBytes);
      pushAscii('\nendstream\nendobj\n');

      // Content stream placing image on A4 page
      const contentStr = 'q\n' + drawW + ' 0 0 ' + drawH + ' ' + drawX + ' ' + drawY + ' cm\n' + imgName + ' Do\nQ\n';
      const contentBytes = asciiBytes(contentStr);
      offsets[cntId] = bytePos;
      pushAscii(cntId + ' 0 obj\n<< /Length ' + contentBytes.length + ' >>\nstream\n');
      pushBytes(contentBytes);
      pushAscii('endstream\nendobj\n');
    }

    const totalObjects = 2 + pages.length * 3 + 1;
    const xrefPos = bytePos;
    pushAscii('xref\n0 ' + totalObjects + '\n');
    pushAscii('0000000000 65535 f \n');
    for (let objId = 1; objId < totalObjects; objId++) {
      pushAscii(String(offsets[objId]).padStart(10, '0') + ' 00000 n \n');
    }

    pushAscii(
      'trailer\n<< /Size ' + totalObjects + ' /Root 1 0 R >>\n' +
      'startxref\n' + xrefPos + '\n%%EOF\n'
    );

    return concatByteChunks(chunks);
  }

  function createA4PdfBlobFromCanvases(canvases, jpegQuality) {
    const q = typeof jpegQuality === 'number' ? jpegQuality : 0.94;
    if (!Array.isArray(canvases) || !canvases.length) {
      throw new Error('No rendered pages available for PDF export');
    }
    const descriptors = canvases.map(function (canvas) {
      if (!canvas) throw new Error('Missing canvas page for PDF export');
      let dataUrl = '';
      if (globalScope.TahfidhCanvasExport && typeof globalScope.TahfidhCanvasExport.canvasToJpegDataUrl === 'function') {
        dataUrl = globalScope.TahfidhCanvasExport.canvasToJpegDataUrl(canvas, q);
      } else {
        dataUrl = canvas.toDataURL('image/jpeg', q);
        if (!dataUrl || dataUrl === 'data:,' || dataUrl.indexOf(',') < 0) {
          throw new Error('Failed to encode canvas page as JPEG');
        }
      }
      const jpegBytes = dataUrlToUint8Array(dataUrl);
      if (!jpegBytes || !jpegBytes.length) {
        throw new Error('Encoded PDF page image is empty');
      }
      return {
        jpegBytes: jpegBytes,
        widthPx: canvas.width,
        heightPx: canvas.height
      };
    });
    const pdfBytes = buildA4PdfBytes(descriptors);
    const blob = new Blob([pdfBytes], { type: 'application/pdf' });
    if (!blob || !blob.size) {
      throw new Error('Generated PDF file is empty');
    }
    return blob;
  }

  globalScope.OfflinePdfWriter = {
    A4_WIDTH_PT: A4_WIDTH_PT,
    A4_HEIGHT_PT: A4_HEIGHT_PT,
    buildA4PdfBytes: buildA4PdfBytes,
    createA4PdfBlobFromCanvases: createA4PdfBlobFromCanvases
  };
})(typeof window !== 'undefined' ? window : globalThis);
