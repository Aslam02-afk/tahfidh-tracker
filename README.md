# Tahfidh Tracker

**Version:** 1.3.0  
**Owner:** Al Hudaa Islamic Program (برنامج الهدى الإسلامي)  
**Contact:** `markazalhudaa143@gmail.com`

Tahfidh Tracker (متتبع التحفيظ) is a local-first Progressive Web Application (PWA) for managing Quran memorization circles, daily attendance, Hifdh and Muraja'ah records, offline Quran exams, tuition fees, class holidays, and parent progress reports in Arabic (RTL) and English (LTR).

---

## Architecture Overview

- **Frontend:** Static HTML, CSS, and vanilla JavaScript PWA (`index.html`, `class.html`, `record.html`, `live-exam.html`, `student-detail.html`, `quran.html`, `fees.html`, `holidays.html`, `teacher-absence.html`, `settings.html`, `privacy.html`, `contact.html`) with Service Worker offline caching (`sw.js`).
- **Local Storage:** Student records, classes, attendance, exams, lessons, and fee logs are stored locally on the user's device in `localStorage`, with profile photos and institution logos offloaded to `IndexedDB` (`js/photo-store.js`).
- **Backend APIs:** Express server (`app.js`) and Vercel serverless endpoints (`api/*.js`) powering optional Web Push class reminders (Upstash Redis Hash storage and rate limiting), contact submission, and app rating submission.

---

## Local Development and Testing

Prerequisites: Node.js `>= 20.0.0`.

```bash
npm install
npm start
```

Run the automated test suite:

```bash
npm test
```

---

## Documentation and Report Presentation Standard

All project documentation, printable HTML pages, print stylesheets, and generated PNG/PDF reports and notices must follow the official corporate design specification in [docs/DOCUMENTATION_STANDARDS.md](docs/DOCUMENTATION_STANDARDS.md).

Key requirements include:

- Pure `#FFFFFF` document surfaces with `#132B47` primary navy headings, `#1F2933` body text, `#5B6675` metadata text, `#DCE2E8` hairline borders, and restrained single `#D4AF4A` accent rules.
- Consistent `20–24 mm` print/PDF margins, repeating table headers, safe page breaks, and zero emojis.
- Consistent document headers and footers (`Tahfidh Tracker | Official Documentation`, version/date, and `Page X of Y`).
- Verified factual details only—no fabricated contact details, placeholder brackets, drawn signature lines, or simulated stamps.

---

Tahfidh Tracker | Official Documentation — Version 1.3.0
