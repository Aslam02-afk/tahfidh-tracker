# Tahfidh Tracker — Official Documentation Design and Presentation Standard

**Document Version:** 1.0  
**Application Version:** 1.3.0  
**Effective Date:** 2026-12-25  
**Owner:** Al Hudaa Islamic Program (برنامج الهدى الإسلامي)  
**Scope:** All Markdown documentation, HTML policy and reference pages, print/PDF stylesheets, and generated student reports and class notices across Tahfidh Tracker.

---

## 1. Purpose

This standard establishes a unified, formal corporate presentation across all written documentation and exported records produced by Tahfidh Tracker (متتبع التحفيظ). Every document, printable page, and exported report or notice must be legible, neutral, consistent across Arabic (RTL) and English (LTR), and free of decorative clutter or unverified claims.

---

## 2. Visual Identity and Color Specification

All formal documents, printable views, and generated PNG/PDF exports must adhere strictly to the following palette:

| Role | Color Name | Hex Value | Permitted Usage |
| :--- | :--- | :--- | :--- |
| **Document Surface** | Pure White | `#FFFFFF` | Page background, content cards, and table surfaces (including when the interactive app is in Dark Mode) |
| **Primary Brand** | Deep Navy | `#132B47` | Document headers, primary headings, header bars, and primary structural dividers |
| **Body Text** | Charcoal Ink | `#1F2933` | Primary prose, table values, and list content |
| **Secondary / Metadata** | Muted Slate | `#5B6675` | Captions, field labels, timestamps, running footers, and secondary notes |
| **Structural Borders** | Hairline Gray | `#DCE2E8` | Single-line outer page frames, table gridlines, card outlines, and section separators |
| **Restrained Accent** | Antique Gold | `#D4AF4A` | Strictly limited to thin single accent rules (1–2 px / 2–4 px header rule) where structural separation is warranted |

### Visual Prohibitions

- Do **not** use background gradients, tinted ivory/cream paper fills, heavy drop shadows, decorative corner squares, or double-line ornamental borders on formal documents or notices.
- Do **not** use emojis, clip-art illustrations, or excessive colored panels.
- Status highlights in attendance or exam tables must remain restrained, high-contrast, and functional rather than decorative.

---

## 3. Typography, Alignment, and Page Layout

### Verified Project Fonts

Only fonts verified and bundled in the repository (or standard system fallbacks) may be referenced in documentation and export styles:

- **Arabic (RTL):** `Amiri` (`assets/fonts/Amiri-Regular.woff2`, `assets/fonts/Amiri-Bold.woff2`, `assets/fonts/Amiri-Latin-Regular.woff2`, `assets/fonts/Amiri-Latin-Bold.woff2`), falling back to `Georgia, serif`.
- **English (LTR):** System UI sans-serif (`"Segoe UI", Tahoma, Arial, "Amiri", sans-serif`).
- **Quranic Text (strictly isolated):** `HafsSmart` (`kfgqpc_hafs_smart_font/HafsSmart_08.ttf`) is reserved exclusively for Quranic verses in the Mushaf reader and live exam passage viewer and must never be applied to UI prose or general documentation.

### Margins, Hierarchy, and Pagination

- **Print / PDF Page Margins:** `20–24 mm` on all sides (standard default: `@page { size: A4; margin: 22mm; }`).
- **Heading Hierarchy:** Maintain a strict sequential outline (`H1` document title, `H2` major sections, `H3` subsections). Never skip heading levels.
- **Line Height and Measure:** Body prose must use comfortable line spacing (`1.55–1.70`) and consistent vertical rhythm between paragraphs and sections.
- **Directionality:** Arabic blocks must declare `dir="rtl" lang="ar"`; English blocks must declare `dir="ltr" lang="en"`. Numeric dates, codes, and email addresses inside RTL prose must maintain readable directional isolation.
- **Table Rules:**
  - Use `border-collapse: collapse`, consistent cell padding, `#132B47` column headers (white text on solid `#132B47` or `#132B47` bold text over a `#DCE2E8` bottom border), and `#DCE2E8` horizontal hairlines.
  - Repeat column headers across print page breaks using `thead { display: table-header-group; }`.
  - Prevent split rows and awkward orphaned headings using `tr { break-inside: avoid; page-break-inside: avoid; }` and `h1, h2, h3 { break-after: avoid; page-break-after: avoid; }`.

---

## 4. Header and Footer Specification

### Document Header

- Formal documents and generated reports open with a clean header containing the official application name (`Tahfidh Tracker` / `متتبع التحفيظ`), the institution or class name where supplied by the teacher, the document title, and a single hairline divider (`#DCE2E8` or thin `#D4AF4A` rule).
- Use the official application logo (`assets_icons/appicon.svg` / `assets_icons/appicon-64.png`) or teacher-uploaded institution logo without decorative frames or drop shadows.

### Document Footer

Every printed or exported page must include a consistent footer separated by a `1px` `#DCE2E8` hairline rule, displaying:

1. Standard document attribution: `Tahfidh Tracker | Official Documentation` (or `متتبع التحفيظ | وثيقة رسمية` in Arabic-only views, paired cleanly in bilingual views).
2. Document version and/or publication/issue date.
3. Page numbering formatted as `Page X of Y` (or `صفحة X من Y`) on multi-page PDF/Canvas exports and print layouts.

### Watermark Policy

- Do **not** render background or bottom text watermarks (such as `TAHFIDH TRACKER`) on documents, notices, or exported reports; rely strictly on the clean corporate header and footer for attribution.

---

## 5. Editorial and Credibility Standards

- **Tone:** Write in formal, clear, concise prose. Avoid marketing superlatives, filler, exclamation marks, and repetitive statements.
- **Document Metadata:** Include document version and publication/effective date on all formal policies, standards, and reference documents.
- **Verified Information Only:**
  - Reference only genuinely verified repository details:
    - **Application:** Tahfidh Tracker (متتبع التحفيظ), Version `1.3.0` (`package.json`)
    - **Owner:** Al Hudaa Islamic Program (برنامج الهدى الإسلامي)
    - **Designer:** Abdalla Ashur Bahamesh (عبدالله عاشور باهمش)
    - **Contact Email:** `markazalhudaa143@gmail.com`
  - **Never** invent company registration numbers, physical street addresses, phone numbers, websites, usage statistics, third-party certifications, or accreditation badges.
  - **Never** leave bracketed placeholders (such as `[Address]` or `[Phone]`) inside published user-facing pages or exported documents. Omit unverified fields cleanly.
- **Attribution Without Fake Graphics:**
  - Use plain typed metadata fields (`Prepared By`, `Issued By` / `صادر عن`) populated strictly from real teacher, class, or institution inputs.
  - Never render fake official rubber stamps, drawn handwritten signature lines/graphics, or simulated seals.

---

## 6. Pre-Delivery Quality Assurance Checklist

Before publishing any documentation update or report/notice template change, inspect every rendered page against the following checklist:

1. **Palette & Surface:** Background is pure `#FFFFFF`; primary navy is `#132B47`; body ink is `#1F2933`; metadata slate is `#5B6675`; borders are `#DCE2E8`; `#D4AF4A` is limited strictly to thin single accent rules; zero gradients or tinted paper fills.
2. **Fonts & Direction:** Verified fonts load cleanly in both Arabic (RTL) and English (LTR) with no clipped diacritics or misaligned numbers.
3. **Margins & Spacing:** Print/PDF margins are `20–24 mm`; section spacing and padding are uniform across all pages.
4. **Headings & Page Breaks:** Heading levels are sequential with `break-after: avoid`; no heading sits orphaned at the bottom of a page.
5. **Tables:** Column alignment is consistent, borders are crisp hairlines, `thead` repeats across pages, and rows do not split mid-line.
6. **Header & Footer:** Official app title, version/date metadata, `Tahfidh Tracker | Official Documentation`, and `Page X of Y` appear consistently on every page.
7. **Clean Surface:** No text watermarks, decorative stamps, or background clutter appear anywhere on the page.
8. **Editorial Integrity:** Zero emojis, zero spelling/grammar errors, zero placeholder brackets, zero fake stamps or drawn signature lines, and 100% verified factual accuracy.
