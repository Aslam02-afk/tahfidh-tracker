// js/records.js
(function () {
  var studentId = getQueryParam("studentId");
  var classId   = getQueryParam("classId");
  var student   = getStudentById(studentId);
  if (!classId && student) classId = student.classId;
  var halaqah   = getHalaqahById(classId);
  var today     = halaqah ? getNowInTimezone(halaqah.timezone).dateStr : localDateStr();
  var course    = student ? (student.course || 'hifdh') : 'hifdh';

  // Finalize any ended past regular class days before loading records
  if (classId && typeof finalizeAutoAbsences === 'function') {
    finalizeAutoAbsences(classId);
  }

  if (student && qs("studentNameDisplay")) {
    qs("studentNameDisplay").textContent = student.name;
  }

  // State
  var currentDate  = today;
  var currentAtt   = 'present';
  var tahfidhOn    = true;
  var murajaahOn   = true;
  var lastHifdhRef    = null;
  var lastMurajaahRef = null;

  // --- Grade calculation ---
  function calcGrade(errors) {
    var score = Math.max(0, 100 - errors * 5);
    var rating;
    if (score >= 95)      rating = t('excellent');
    else if (score >= 85) rating = t('veryGood');
    else if (score >= 75) rating = t('good');
    else if (score >= 60) rating = t('acceptable');
    else                  rating = t('needsImprovement');
    return { score: score, rating: rating };
  }

  function formatShortDate(ymd) {
    if (!ymd) return '';
    var isAr = getLang() === 'ar';
    return new Date(ymd + 'T00:00:00').toLocaleDateString(isAr ? 'ar-SA' : 'en-US', {
      month: 'short', day: 'numeric'
    });
  }

  // --- Query student's most recent saved Hifdh / Murajaah before currentDate ---
  function findLatestSectionRecord(secType, beforeDate) {
    var data = dbLoad();
    var recs = data.records
      .filter(function(r) {
        if (r.studentId !== studentId) return false;
        if (beforeDate && r.date >= beforeDate) return false;
        if (r.attendance === 'absent' || r.attendance === 'excused') return false;
        if (secType === 'tahfidh') {
          return r.tahfidhEnabled !== false && !r.noHifdh && r.tahfidh && (r.tahfidh.surahTo || r.tahfidh.surahFrom);
        }
        return r.murajaahEnabled !== false && r.murajaah && (r.murajaah.surahTo || r.murajaah.surahFrom);
      })
      .sort(function(a, b) { return b.date.localeCompare(a.date); });

    return recs.length ? recs[0] : null;
  }

  function renderLastReadBanners() {
    var isAr = getLang() === 'ar';

    // 1. Hifdh Last Read banner
    var tWrap = qs('tahfidhLastBannerWrap');
    if (tWrap) {
      var lastT = findLatestSectionRecord('tahfidh', currentDate);
      lastHifdhRef = lastT;
      if (lastT && lastT.tahfidh) {
        var tf = lastT.tahfidh;
        var endSurah = tf.surahTo || tf.surahFrom;
        var surahTxt = (tf.surahFrom && tf.surahTo && tf.surahFrom !== tf.surahTo)
          ? (tf.surahFrom + ' → ' + tf.surahTo)
          : (endSurah || '');
        var ayahRange = (tf.ayahFrom || tf.ayahTo)
          ? (' ' + toLocaleDigits(tf.ayahFrom || '1', isAr) + '–' + toLocaleDigits(tf.ayahTo || tf.ayahFrom || '', isAr))
          : '';
        var dateTxt = formatShortDate(lastT.date);
        var label = isAr
          ? ('آخر حفظ: ' + surahTxt + ayahRange + (dateTxt ? ' (' + dateTxt + ')' : ''))
          : ('Last Hifdh: ' + surahTxt + ayahRange + (dateTxt ? ' (' + dateTxt + ')' : ''));
        var btnTxt = isAr ? 'متابعة من الآية التالية' : 'Continue from next ayah';

        tWrap.innerHTML = `
          <div class="last-read-banner" id="tahfidhLastBanner">
            <div style="flex:1; min-width:160px; font-weight:700; color:var(--text-main);">${escapeHtml(label)}</div>
            <button type="button" class="last-read-btn" id="tContinueBtn" onclick="continueFromLast('tahfidh')">${escapeHtml(btnTxt)}</button>
          </div>`;
      } else {
        tWrap.innerHTML = '';
      }
    }

    // 2. Murajaah Last Read banner
    var mWrap = qs('murajaahLastBannerWrap');
    if (mWrap) {
      var lastM = findLatestSectionRecord('murajaah', currentDate);
      lastMurajaahRef = lastM;
      if (lastM && lastM.murajaah) {
        var mf = lastM.murajaah;
        var mEndSurah = mf.surahTo || mf.surahFrom;
        var mSurahTxt = (mf.surahFrom && mf.surahTo && mf.surahFrom !== mf.surahTo)
          ? (mf.surahFrom + ' → ' + mf.surahTo)
          : (mEndSurah || '');
        var mAyahRange = (mf.ayahFrom || mf.ayahTo)
          ? (' ' + toLocaleDigits(mf.ayahFrom || '1', isAr) + '–' + toLocaleDigits(mf.ayahTo || mf.ayahFrom || '', isAr))
          : '';
        var mDateTxt = formatShortDate(lastM.date);
        var mLabel = isAr
          ? ('آخر مراجعة: ' + mSurahTxt + mAyahRange + (mDateTxt ? ' (' + mDateTxt + ')' : ''))
          : ('Last Murajaa: ' + mSurahTxt + mAyahRange + (mDateTxt ? ' (' + mDateTxt + ')' : ''));
        var mBtnTxt = isAr ? 'متابعة من الآية التالية' : 'Continue from next ayah';

        mWrap.innerHTML = `
          <div class="last-read-banner" id="murajaahLastBanner">
            <div style="flex:1; min-width:160px; font-weight:700; color:var(--text-main);">${escapeHtml(mLabel)}</div>
            <button type="button" class="last-read-btn" id="mContinueBtn" onclick="continueFromLast('murajaah')">${escapeHtml(mBtnTxt)}</button>
          </div>`;
      } else {
        mWrap.innerHTML = '';
      }
    }
  }

  window.continueFromLast = function(sec) {
    var rec = sec === 'tahfidh' ? lastHifdhRef : lastMurajaahRef;
    if (!rec) return;
    var dataObj = sec === 'tahfidh' ? rec.tahfidh : rec.murajaah;
    if (!dataObj) return;

    var endSurah = dataObj.surahTo || dataObj.surahFrom;
    var endAyah  = dataObj.ayahTo  || dataObj.ayahFrom || '';
    var nextPos  = getNextAyahPosition(endSurah, endAyah);
    if (!nextPos) return;

    if (sec === 'tahfidh') {
      if (!tahfidhOn) window.toggleSection('tahfidh');
      if (qs('tSurahFrom')) qs('tSurahFrom').value = nextPos.surah;
      if (qs('tSurahTo') && !qs('tSurahTo').value) qs('tSurahTo').value = nextPos.surah;
      if (qs('tAyahFrom'))  qs('tAyahFrom').value  = nextPos.ayah;
      if (qs('tAyahTo'))    qs('tAyahTo').focus();
    } else {
      if (!murajaahOn) window.toggleSection('murajaah');
      if (qs('mSurahFrom')) qs('mSurahFrom').value = nextPos.surah;
      if (qs('mSurahTo') && !qs('mSurahTo').value) qs('mSurahTo').value = nextPos.surah;
      if (qs('mAyahFrom'))  qs('mAyahFrom').value  = nextPos.ayah;
      if (qs('mAyahTo'))    qs('mAyahTo').focus();
    }
  };

  // --- Attendance buttons ---
  window.setAtt = function(status, isAutoTag) {
    currentAtt = status;
    ['present','absent','late','excused'].forEach(function(s) {
      var btn = document.getElementById('att' + s.charAt(0).toUpperCase() + s.slice(1));
      if (!btn) return;
      btn.className = 'btn ' + (s === status ? ('btn-att-' + s) : 'btn-secondary');
      btn.style.background = '';
      btn.style.color = '';
      btn.style.borderColor = '';
    });
    var autoTag = qs('autoAbsentTag');
    if (autoTag) {
      if (isAutoTag && status === 'absent') {
        autoTag.textContent = getLang() === 'ar' ? 'تلقائي' : 'Auto';
        autoTag.style.display = 'inline-block';
      } else {
        autoTag.style.display = 'none';
      }
    }
    // Hide course sections when absent or excused, show otherwise
    var courseSection = document.getElementById('courseSection');
    if (courseSection) {
      courseSection.style.display = (status === 'absent' || status === 'excused') ? 'none' : '';
    }
  };

  // --- Toggle tahfidh / murajaah section ---
  window.toggleSection = function(sec) {
    if (sec === 'tahfidh') {
      tahfidhOn = !tahfidhOn;
      qs('tahfidhFields').style.display  = tahfidhOn ? '' : 'none';
      qs('tahfidhOffMsg').style.display  = tahfidhOn ? 'none' : 'block';
      var btn = qs('tahfidhToggleBtn');
      btn.className   = 'btn ' + (tahfidhOn ? 'btn-primary' : 'btn-secondary');
      btn.textContent = tahfidhOn ? t('tahfidhToggle') : 'OFF';
    } else {
      murajaahOn = !murajaahOn;
      qs('murajaahFields').style.display = murajaahOn ? '' : 'none';
      qs('murajaahOffMsg').style.display = murajaahOn ? 'none' : 'block';
      var btn2 = qs('murajaahToggleBtn');
      btn2.className   = 'btn ' + (murajaahOn ? 'btn-primary' : 'btn-secondary');
      btn2.textContent = murajaahOn ? t('murajaahToggle') : 'OFF';
    }
  };

  // --- Mistakes counter ---
  window.changeErr = function(sec, delta) {
    var id = sec === 'tahfidh' ? 'tErrors' : 'mErrors';
    var next = Math.max(0, (parseInt(qs(id).textContent, 10) || 0) + delta);
    qs(id).textContent = next;
    updateGrade(sec, next);
  };

  function updateGrade(sec, errors) {
    var g = calcGrade(errors);
    var scoreEl = qs(sec === 'tahfidh' ? 'tScore' : 'mScore');
    var gradeEl = qs(sec === 'tahfidh' ? 'tGrade' : 'mGrade');
    if (scoreEl) scoreEl.textContent = g.score;
    if (gradeEl) gradeEl.innerHTML = g.rating
      ? '<img src="icons/star icon.svg" style="width:13px;height:13px;vertical-align:middle;margin-left:3px;margin-right:3px;opacity:0.85;"> ' + g.rating
      : '';
  }

  // --- Render course-specific section ---
  function renderCourseSection() {
    var html = '';

    if (course === 'hifdh') {
      html += `
      <section class="card">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
          <div style="font-size:1.05rem; font-weight:900;" data-i18n="tahfidh">الحفظ</div>
          <button id="tahfidhToggleBtn" class="btn btn-primary" style="font-size:0.78rem; padding:0.35rem 0.8rem;" onclick="toggleSection('tahfidh')">${t('tahfidhToggle')}</button>
        </div>
        <div id="tahfidhLastBannerWrap"></div>
        <div id="tahfidhFields">
          <div class="grid-2">
            <div class="form-group">
              <label class="form-label" data-i18n="fromSurah">من سورة</label>
              <div id="tSurahFromWrap"></div>
            </div>
            <div class="form-group">
              <label class="form-label" data-i18n="fromAyah">من آية</label>
              <input id="tAyahFrom" type="number" class="form-input" placeholder="1" min="1" />
            </div>
            <div class="form-group">
              <label class="form-label" data-i18n="toSurah">إلى سورة</label>
              <div id="tSurahToWrap"></div>
            </div>
            <div class="form-group">
              <label class="form-label" data-i18n="toAyah">إلى آية</label>
              <input id="tAyahTo" type="number" class="form-input" placeholder="10" min="1" />
            </div>
          </div>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px; margin-top:8px;">
            <div class="card" style="padding:0.75rem;">
              <div style="font-weight:700; margin-bottom:8px;" data-i18n="mistakes">الأخطاء</div>
              <div style="display:flex; align-items:center; gap:12px;">
                <button onclick="changeErr('tahfidh',-1)" class="btn btn-secondary" style="padding:0.4rem 0.9rem;">−</button>
                <div id="tErrors" style="font-size:1.3rem; font-weight:900; min-width:24px; text-align:center;">0</div>
                <button onclick="changeErr('tahfidh',1)" class="btn btn-secondary" style="padding:0.4rem 0.9rem;">+</button>
              </div>
            </div>
            <div class="card" style="padding:0.75rem;">
              <div style="font-weight:700; margin-bottom:4px;" data-i18n="score">الدرجة</div>
              <div id="tScore" style="font-size:1.4rem; font-weight:900; color:var(--primary);">100</div>
              <div id="tGrade" style="font-size:0.8rem; color:var(--text-muted); margin-top:2px;"><img src="icons/star icon.svg" style="width:13px;height:13px;vertical-align:middle;opacity:0.85;"> ${t('excellent')}</div>
            </div>
          </div>
        </div>
        <div id="tahfidhOffMsg" style="display:none; text-align:center; padding:0.75rem; color:var(--text-muted); font-weight:700;">OFF</div>
        <div class="form-group" style="margin-top:12px; margin-bottom:0;">
          <label class="form-label" data-i18n="hifdhNotes">ملاحظات الحفظ</label>
          <textarea id="tNotes" class="form-input" rows="2" placeholder="ملاحظات..."></textarea>
        </div>
      </section>`;
    }

    if (course === 'hifdh' || course === 'murajaah') {
      html += `
      <section class="card">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
          <div style="font-size:1.05rem; font-weight:900;" data-i18n="murajaah">المراجعة</div>
          <button id="murajaahToggleBtn" class="btn btn-primary" style="font-size:0.78rem; padding:0.35rem 0.8rem;" onclick="toggleSection('murajaah')">${t('murajaahToggle')}</button>
        </div>
        <div id="murajaahLastBannerWrap"></div>
        <div id="murajaahFields">
          <div class="grid-2">
            <div class="form-group">
              <label class="form-label" data-i18n="fromSurah">من سورة</label>
              <div id="mSurahFromWrap"></div>
            </div>
            <div class="form-group">
              <label class="form-label" data-i18n="fromAyah">من آية</label>
              <input id="mAyahFrom" type="number" class="form-input" placeholder="1" min="1" />
            </div>
            <div class="form-group">
              <label class="form-label" data-i18n="toSurah">إلى سورة</label>
              <div id="mSurahToWrap"></div>
            </div>
            <div class="form-group">
              <label class="form-label" data-i18n="toAyah">إلى آية</label>
              <input id="mAyahTo" type="number" class="form-input" placeholder="10" min="1" />
            </div>
          </div>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px; margin-top:8px;">
            <div class="card" style="padding:0.75rem;">
              <div style="font-weight:700; margin-bottom:8px;" data-i18n="mistakes">الأخطاء</div>
              <div style="display:flex; align-items:center; gap:12px;">
                <button onclick="changeErr('murajaah',-1)" class="btn btn-secondary" style="padding:0.4rem 0.9rem;">−</button>
                <div id="mErrors" style="font-size:1.3rem; font-weight:900; min-width:24px; text-align:center;">0</div>
                <button onclick="changeErr('murajaah',1)" class="btn btn-secondary" style="padding:0.4rem 0.9rem;">+</button>
              </div>
            </div>
            <div class="card" style="padding:0.75rem;">
              <div style="font-weight:700; margin-bottom:4px;" data-i18n="score">الدرجة</div>
              <div id="mScore" style="font-size:1.4rem; font-weight:900; color:var(--primary);">100</div>
              <div id="mGrade" style="font-size:0.8rem; color:var(--text-muted); margin-top:2px;"><img src="icons/star icon.svg" style="width:13px;height:13px;vertical-align:middle;opacity:0.85;"> ${t('excellent')}</div>
            </div>
          </div>
        </div>
        <div id="murajaahOffMsg" style="display:none; text-align:center; padding:0.75rem; color:var(--text-muted); font-weight:700;">OFF</div>
        <div class="form-group" style="margin-top:12px; margin-bottom:0;">
          <label class="form-label" data-i18n="murajaahNotes">ملاحظات المراجعة</label>
          <textarea id="mNotes" class="form-input" rows="2" placeholder="ملاحظات..."></textarea>
        </div>
      </section>`;
    }

    if (course === 'talqin') {
      html += `
      <section class="card">
        <div style="font-size:1.05rem; font-weight:900; margin-bottom:12px;" data-i18n="courseTalqin">تلقين</div>
        <div class="form-group">
          <label class="form-label" data-i18n="startedFrom">بدأ من</label>
          <input id="talqinFrom" class="form-input" />
        </div>
        <div class="form-group">
          <label class="form-label" data-i18n="endedAt">انتهى إلى</label>
          <input id="talqinTo" class="form-input" />
        </div>
        <div class="form-group" style="margin-bottom:0;">
          <label class="form-label" data-i18n="notes">ملاحظات</label>
          <textarea id="talqinNotes" class="form-input" rows="3"></textarea>
        </div>
      </section>`;
    }

    if (course === 'qaida') {
      html += `
      <section class="card">
        <div style="font-size:1.05rem; font-weight:900; margin-bottom:12px;" data-i18n="courseQaida">القاعدة</div>
        <div class="form-group">
          <label class="form-label" data-i18n="bookName">اسم الكتاب</label>
          <input id="qaidaBook" class="form-input" />
        </div>
        <div class="grid-2">
          <div class="form-group">
            <label class="form-label" data-i18n="fromPage">من صفحة</label>
            <input id="qaidaFrom" type="number" class="form-input" min="1" />
          </div>
          <div class="form-group">
            <label class="form-label" data-i18n="toPage">إلى صفحة</label>
            <input id="qaidaTo" type="number" class="form-input" min="1" />
          </div>
        </div>
      </section>`;
    }

    qs('courseSection').innerHTML = html;

    if (course === 'hifdh') {
      qs('tSurahFromWrap').innerHTML = surahSearchInput('tSurahFrom', '');
      qs('tSurahToWrap').innerHTML   = surahSearchInput('tSurahTo',   '');
    }
    if (course === 'hifdh' || course === 'murajaah') {
      qs('mSurahFromWrap').innerHTML = surahSearchInput('mSurahFrom', '');
      qs('mSurahToWrap').innerHTML   = surahSearchInput('mSurahTo',   '');
    }
    if (typeof applyLang === 'function') applyLang();
  }

  // --- Holiday / Weekend Switch-Off UI ---
  function applyOffDayState(dateStr) {
    halaqah = getHalaqahById(classId) || halaqah;
    var off = halaqah ? getOffDayInfo(halaqah, dateStr) : { isOff: false };
    var offCard   = qs('offDayCard');
    var attCard   = qs('attendanceCard');
    var courseSec = qs('courseSection');
    var saveCard  = qs('saveCard');

    if (off.isOff) {
      if (attCard)   attCard.style.display   = 'none';
      if (courseSec) courseSec.style.display = 'none';
      if (saveCard)  saveCard.style.display  = 'none';

      var isAr   = getLang() === 'ar';
      var locale = isAr ? 'ar-SA' : 'en-US';
      var isHol  = off.type === 'holiday' && off.holiday;
      var resumeFrom = isHol ? off.holiday.endDate : dateStr;
      var nextYmd    = getNextClassDate(halaqah, resumeFrom);
      var nextFmt    = nextYmd
        ? new Date(nextYmd + 'T00:00:00').toLocaleDateString(locale, { weekday: 'long', month: 'short', day: 'numeric' })
        : '';

      var title = isHol
        ? (isAr ? 'إجازة — لا توجد حلقة اليوم' : 'Holiday — Class Off')
        : (isAr ? 'عطلة أسبوعية — لا توجد حلقة' : 'Weekend — Class Off');

      var sub = '';
      if (isHol) {
        var h = off.holiday;
        var sFmt = new Date(h.startDate + 'T00:00:00').toLocaleDateString(locale, { month: 'short', day: 'numeric' });
        var eFmt = new Date(h.endDate   + 'T00:00:00').toLocaleDateString(locale, { month: 'short', day: 'numeric' });
        var rangeTxt = h.startDate === h.endDate ? sFmt : (sFmt + ' – ' + eFmt);
        sub = (h.label ? '<div style="font-weight:800; color:var(--primary); margin-top:6px;">' + escapeHtml(h.label) + '</div>' : '')
            + '<div style="font-size:0.86rem; color:var(--text-muted); margin-top:4px;">' + escapeHtml(rangeTxt) + '</div>';
      }

      var resumeHtml = nextFmt
        ? '<div style="margin-top:14px; display:inline-block; background:rgba(183,144,46,0.16); border:1px solid rgba(183,144,46,0.35); color:var(--text-main); font-weight:800; font-size:0.86rem; padding:8px 14px; border-radius:12px;">'
            + escapeHtml(isAr ? 'تستأنف الحلقة يوم ' + nextFmt : 'Classes resume on ' + nextFmt)
          + '</div>'
        : '';

      var hint = isAr
        ? 'يمكنك اختيار يوم دراسي سابق من «اختر التاريخ» أعلاه لعرض أو تعديل سجل قديم.'
        : 'You can pick a previous regular class day in the date picker above to view or edit an earlier record.';

      if (offCard) {
        offCard.innerHTML = `
          <div style="font-size:2.4rem; margin-bottom:8px;">${isHol ? '🌙' : '🗓️'}</div>
          <div style="font-size:1.1rem; font-weight:900; color:var(--text-main);">${escapeHtml(title)}</div>
          ${sub}
          ${resumeHtml}
          <div style="font-size:0.78rem; color:var(--text-muted); margin-top:14px; line-height:1.6;">${escapeHtml(hint)}</div>
        `;
        offCard.style.display = 'block';
      }
      return true;
    }

    if (offCard)   offCard.style.display   = 'none';
    if (attCard)   attCard.style.display   = '';
    if (saveCard)  saveCard.style.display  = '';
    return false;
  }

  // --- Load record values into fields ---
  function loadRecord(rec) {
    tahfidhOn  = true;
    murajaahOn = true;

    if (applyOffDayState(currentDate)) {
      return;
    }

    renderLastReadBanners();

    if (!rec) {
      setAtt('present', false);
      if (course === 'hifdh') {
        if (qs('tSurahFrom')) qs('tSurahFrom').value = '';
        if (qs('tSurahTo'))   qs('tSurahTo').value   = '';
        if (qs('tAyahFrom'))  qs('tAyahFrom').value  = '';
        if (qs('tAyahTo'))    qs('tAyahTo').value    = '';
        if (qs('tNotes'))     qs('tNotes').value     = '';
        if (qs('tErrors'))    { qs('tErrors').textContent = '0'; updateGrade('tahfidh', 0); }
        var tb = qs('tahfidhToggleBtn');
        if (tb) { qs('tahfidhFields').style.display = ''; qs('tahfidhOffMsg').style.display = 'none'; tb.className = 'btn btn-primary'; tb.textContent = t('tahfidhToggle'); }
      }
      if (course === 'hifdh' || course === 'murajaah') {
        if (qs('mSurahFrom')) qs('mSurahFrom').value = '';
        if (qs('mSurahTo'))   qs('mSurahTo').value   = '';
        if (qs('mAyahFrom'))  qs('mAyahFrom').value  = '';
        if (qs('mAyahTo'))    qs('mAyahTo').value    = '';
        if (qs('mNotes'))     qs('mNotes').value     = '';
        if (qs('mErrors'))    { qs('mErrors').textContent = '0'; updateGrade('murajaah', 0); }
        var mb = qs('murajaahToggleBtn');
        if (mb) { qs('murajaahFields').style.display = ''; qs('murajaahOffMsg').style.display = 'none'; mb.className = 'btn btn-primary'; mb.textContent = t('murajaahToggle'); }
      }
      if (course === 'talqin') {
        if (qs('talqinFrom'))  qs('talqinFrom').value  = '';
        if (qs('talqinTo'))    qs('talqinTo').value    = '';
        if (qs('talqinNotes')) qs('talqinNotes').value = '';
      }
      if (course === 'qaida') {
        if (qs('qaidaBook'))  qs('qaidaBook').value  = '';
        if (qs('qaidaFrom'))  qs('qaidaFrom').value  = '';
        if (qs('qaidaTo'))    qs('qaidaTo').value    = '';
      }
      return;
    }

    setAtt(rec.attendance || 'present', Boolean(rec.autoAbsent));

    if (course === 'hifdh') {
      tahfidhOn = rec.tahfidhEnabled !== false && !rec.noHifdh;
      var tb2 = qs('tahfidhToggleBtn');
      if (tb2) {
        qs('tahfidhFields').style.display = tahfidhOn ? '' : 'none';
        qs('tahfidhOffMsg').style.display = tahfidhOn ? 'none' : 'block';
        tb2.className   = 'btn ' + (tahfidhOn ? 'btn-primary' : 'btn-secondary');
        tb2.textContent = tahfidhOn ? t('tahfidhToggle') : 'OFF';
      }
      if (rec.tahfidh) {
        if (qs('tSurahFrom')) qs('tSurahFrom').value  = rec.tahfidh.surahFrom || '';
        if (qs('tSurahTo'))   qs('tSurahTo').value    = rec.tahfidh.surahTo   || '';
        if (qs('tAyahFrom'))  qs('tAyahFrom').value   = rec.tahfidh.ayahFrom  || '';
        if (qs('tAyahTo'))    qs('tAyahTo').value     = rec.tahfidh.ayahTo    || '';
        var tErr = rec.tahfidh.errors || 0;
        if (qs('tErrors')) { qs('tErrors').textContent = tErr; updateGrade('tahfidh', tErr); }
        if (qs('tNotes'))  qs('tNotes').value = rec.tahfidh.notes || '';
      } else {
        if (qs('tNotes')) qs('tNotes').value = '';
      }
    }

    if (course === 'hifdh' || course === 'murajaah') {
      murajaahOn = rec.murajaahEnabled !== false;
      var mb2 = qs('murajaahToggleBtn');
      if (mb2) {
        qs('murajaahFields').style.display = murajaahOn ? '' : 'none';
        qs('murajaahOffMsg').style.display = murajaahOn ? 'none' : 'block';
        mb2.className   = 'btn ' + (murajaahOn ? 'btn-primary' : 'btn-secondary');
        mb2.textContent = murajaahOn ? t('murajaahToggle') : 'OFF';
      }
      if (rec.murajaah) {
        if (qs('mSurahFrom')) qs('mSurahFrom').value  = rec.murajaah.surahFrom || '';
        if (qs('mSurahTo'))   qs('mSurahTo').value    = rec.murajaah.surahTo   || '';
        if (qs('mAyahFrom'))  qs('mAyahFrom').value   = rec.murajaah.ayahFrom  || '';
        if (qs('mAyahTo'))    qs('mAyahTo').value     = rec.murajaah.ayahTo    || '';
        var mErr = rec.murajaah.errors || 0;
        if (qs('mErrors')) { qs('mErrors').textContent = mErr; updateGrade('murajaah', mErr); }
        if (qs('mNotes'))  qs('mNotes').value = rec.murajaah.notes || '';
      } else {
        if (qs('mNotes')) qs('mNotes').value = '';
      }
    }

    if (course === 'talqin' && rec.talqin) {
      if (qs('talqinFrom'))  qs('talqinFrom').value  = rec.talqin.startedFrom || '';
      if (qs('talqinTo'))    qs('talqinTo').value    = rec.talqin.endedAt     || '';
      if (qs('talqinNotes')) qs('talqinNotes').value = rec.talqin.notes       || '';
    }

    if (course === 'qaida' && rec.qaida) {
      if (qs('qaidaBook'))  qs('qaidaBook').value  = rec.qaida.bookName  || '';
      if (qs('qaidaFrom'))  qs('qaidaFrom').value  = rec.qaida.fromPage  || '';
      if (qs('qaidaTo'))    qs('qaidaTo').value    = rec.qaida.toPage    || '';
    }
  }

  // --- Date picker ---
  qs('recordDate').value = today;
  qs('recordDate').onchange = function() {
    currentDate = this.value;
    if (classId && typeof finalizeAutoAbsences === 'function') {
      finalizeAutoAbsences(classId, currentDate, currentDate);
    }
    loadRecord(getDailyRecord(studentId, currentDate));
  };

  // --- Init ---
  renderCourseSection();
  loadRecord(getDailyRecord(studentId, today));

  // --- Save ---
  qs('btnSave').onclick = function() {
    var existingRec       = getDailyRecord(studentId, currentDate);
    var isAway            = (currentAtt === 'absent' || currentAtt === 'excused');
    var effectiveTahfidh  = !isAway && course === 'hifdh' && tahfidhOn;
    var effectiveMurajaah = !isAway && (course === 'hifdh' || course === 'murajaah') && murajaahOn;

    var tErr = (effectiveTahfidh && qs('tErrors')) ? (parseInt(qs('tErrors').textContent, 10) || 0) : 0;
    var mErr = (effectiveMurajaah && qs('mErrors')) ? (parseInt(qs('mErrors').textContent, 10) || 0) : 0;

    var g_t = effectiveTahfidh  ? calcGrade(tErr) : { score: null, rating: '' };
    var g_m = effectiveMurajaah ? calcGrade(mErr) : { score: null, rating: '' };

    var record = {
      studentId:       studentId,
      classId:         classId,
      date:            currentDate,
      attendance:      currentAtt,
      autoAbsent:      false,
      // Preserve any historical standalone teacherComments without requiring the removed bottom field
      teacherComments: (existingRec && existingRec.teacherComments) ? existingRec.teacherComments : '',
      noHifdh:         !effectiveTahfidh,
      tahfidhEnabled:  effectiveTahfidh,
      murajaahEnabled: effectiveMurajaah
    };

    if (course === 'hifdh') {
      record.tahfidh = {
        surahFrom: effectiveTahfidh && qs('tSurahFrom') ? qs('tSurahFrom').value : '',
        ayahFrom:  effectiveTahfidh && qs('tAyahFrom')  ? qs('tAyahFrom').value  : '',
        surahTo:   effectiveTahfidh && qs('tSurahTo')   ? qs('tSurahTo').value   : '',
        ayahTo:    effectiveTahfidh && qs('tAyahTo')    ? qs('tAyahTo').value    : '',
        errors:    effectiveTahfidh ? tErr : 0,
        score:     g_t.score,
        rating:    g_t.rating,
        notes:     effectiveTahfidh && qs('tNotes') ? qs('tNotes').value : ''
      };
    }

    if (course === 'hifdh' || course === 'murajaah') {
      record.murajaah = {
        surahFrom: effectiveMurajaah && qs('mSurahFrom') ? qs('mSurahFrom').value : '',
        ayahFrom:  effectiveMurajaah && qs('mAyahFrom')  ? qs('mAyahFrom').value  : '',
        surahTo:   effectiveMurajaah && qs('mSurahTo')   ? qs('mSurahTo').value   : '',
        ayahTo:    effectiveMurajaah && qs('mAyahTo')    ? qs('mAyahTo').value    : '',
        errors:    effectiveMurajaah ? mErr : 0,
        score:     g_m.score,
        rating:    g_m.rating,
        notes:     effectiveMurajaah && qs('mNotes') ? qs('mNotes').value : ''
      };
    }

    if (course === 'talqin') {
      record.talqin = {
        startedFrom: !isAway && qs('talqinFrom')  ? qs('talqinFrom').value  : '',
        endedAt:     !isAway && qs('talqinTo')    ? qs('talqinTo').value    : '',
        notes:       !isAway && qs('talqinNotes') ? qs('talqinNotes').value : ''
      };
    }

    if (course === 'qaida') {
      record.qaida = {
        bookName: !isAway && qs('qaidaBook')  ? qs('qaidaBook').value          : '',
        fromPage: !isAway && qs('qaidaFrom')  ? (Number(qs('qaidaFrom').value) || 0) : 0,
        toPage:   !isAway && qs('qaidaTo')    ? (Number(qs('qaidaTo').value)   || 0) : 0
      };
    }

    if (!upsertDailyRecord(record)) return;
    alert(t('savedAlert'));
    history.back();
  };
})();
