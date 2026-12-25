'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

test('docs/DOCUMENTATION_STANDARDS.md and README.md exist, define the corporate palette/layout, and contain zero emojis', () => {
  const stdPath = path.join(ROOT, 'docs', 'DOCUMENTATION_STANDARDS.md');
  const readmePath = path.join(ROOT, 'README.md');
  assert.ok(fs.existsSync(stdPath), 'docs/DOCUMENTATION_STANDARDS.md must exist');
  assert.ok(fs.existsSync(readmePath), 'README.md must exist');

  const std = fs.readFileSync(stdPath, 'utf8');
  const readme = fs.readFileSync(readmePath, 'utf8');

  for (const hex of ['#FFFFFF', '#132B47', '#1F2933', '#5B6675', '#DCE2E8', '#D4AF4A']) {
    assert.ok(std.includes(hex), `DOCUMENTATION_STANDARDS.md must specify ${hex}`);
  }
  assert.ok(std.includes('Tahfidh Tracker | Official Documentation'));
  assert.ok(std.includes('Page X of Y'));
  assert.ok(std.includes('markazalhudaa143@gmail.com'));
  assert.equal(EMOJI_RE.test(std), false, 'DOCUMENTATION_STANDARDS.md must contain zero emojis');

  assert.ok(readme.includes('docs/DOCUMENTATION_STANDARDS.md'), 'README.md must reference docs/DOCUMENTATION_STANDARDS.md');
  assert.equal(EMOJI_RE.test(readme), false, 'README.md must contain zero emojis');
});

test('css/doc-print.css enforces 22mm print margins, table pagination, zero watermarks, and is precached in sw.js', () => {
  const css = fs.readFileSync(path.join(ROOT, 'css', 'doc-print.css'), 'utf8');
  assert.ok(css.includes('margin: 22mm'));
  assert.ok(css.includes('display: table-header-group'));
  assert.ok(css.includes('break-after: avoid'));
  assert.ok(css.includes('break-inside: avoid'));
  assert.equal(css.includes('doc-watermark'), false, 'css/doc-print.css must not contain watermark styles');

  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  assert.ok(sw.includes("'css/doc-print.css'"), 'sw.js must precache css/doc-print.css');
  assert.ok(sw.includes("const AUDIO_CACHE_NAME = 'tahfidh-quran-audio-v1'"));
});

test('privacy.html follows corporate document layout with verified metadata, print stylesheet, zero watermarks, and zero placeholders or emojis', () => {
  const html = fs.readFileSync(path.join(ROOT, 'privacy.html'), 'utf8');
  assert.ok(html.includes('href="css/doc-print.css"'));
  assert.ok(html.includes('Tahfidh Tracker | Official Documentation'));
  assert.equal(html.includes('doc-watermark'), false, 'privacy.html must not render a watermark');
  assert.ok(html.includes('1.3.0'));
  assert.ok(html.includes('markazalhudaa143@gmail.com'));
  assert.equal(EMOJI_RE.test(html), false, 'privacy.html must contain zero emojis');
  assert.equal(/\[(Address|Phone|Email|Company|Website|Org)\]/i.test(html), false, 'privacy.html must never contain bracketed placeholders');
});

test('generated reports and notices use pure #FFFFFF corporate surfaces, official footer, and zero watermarks, drawn signature lines, or emojis', () => {
  const holidaySrc = fs.readFileSync(path.join(ROOT, 'js', 'holiday-notice.js'), 'utf8');
  assert.ok(holidaySrc.includes('Tahfidh Tracker | Official Documentation'));
  assert.equal(holidaySrc.includes('TAHFIDH TRACKER'), false, 'Holiday notice must not draw a watermark');
  assert.equal(holidaySrc.includes('hn-doc-watermark'), false);
  assert.equal(holidaySrc.includes('hn-sig-line'), false, 'Holiday notice must not render drawn signature line');
  assert.equal(holidaySrc.includes('TEACHER SIGNATURE'), false, 'Holiday notice must use typed Issued By only');
  assert.equal(holidaySrc.includes('#FAF8F3'), false, 'Holiday notice canvas must use pure #FFFFFF background');

  const absenceSrc = fs.readFileSync(path.join(ROOT, 'js', 'teacher-absence.js'), 'utf8');
  assert.ok(absenceSrc.includes('Tahfidh Tracker | Official Documentation'));
  assert.equal(absenceSrc.includes('TAHFIDH TRACKER'), false, 'Absence notice must not draw a watermark');
  assert.equal(absenceSrc.includes('hn-doc-watermark'), false);
  assert.equal(absenceSrc.includes('#FAF8F3'), false, 'Absence notice canvas must use pure #FFFFFF background');

  const reportExportSrc = fs.readFileSync(path.join(ROOT, 'js', 'report-export.js'), 'utf8');
  assert.ok(reportExportSrc.includes('Tahfidh Tracker | Official Documentation'));
  assert.equal(reportExportSrc.includes('TAHFIDH TRACKER'), false, 'Report export canvas must not draw a watermark');
  assert.ok(reportExportSrc.includes("'Page ' + pageNum + ' of ' + totalPages"));
  assert.equal(reportExportSrc.includes('#FAF8F3'), false, 'Single exam canvas must use pure #FFFFFF background');

  const reportsSrc = fs.readFileSync(path.join(ROOT, 'js', 'reports.js'), 'utf8');
  assert.ok(reportsSrc.includes('Tahfidh Tracker | Official Documentation'));
  assert.equal(reportsSrc.includes('report-watermark'), false, 'Weekly/Monthly report must not render a watermark');
  assert.ok(reportsSrc.includes('@page{margin:22mm;size:A4;}'));
  assert.equal(EMOJI_RE.test(reportsSrc), false, 'js/reports.js must contain zero emojis');
});
