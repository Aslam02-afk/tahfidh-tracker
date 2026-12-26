// js/fees.js
(function () {
  const rawClassId = getQueryParam('classId');
  const studentId  = getQueryParam('studentId');
  let resolvedClassId = rawClassId || '';

  let _student = null;
  let _halaqah = null;
  let _unpaidPeriods = [];
  let _initialScrolled = false;

  // Back button — return to Student Details when opened from there, otherwise Class page
  const backBtn = document.getElementById('backBtn');
  if (backBtn) {
    backBtn.onclick = () => {
      const targetClassId = resolvedClassId || (_student && _student.classId) || '';
      const cameFromDetail = typeof document !== 'undefined' && document.referrer && document.referrer.includes('student-detail.html');
      if (cameFromDetail && studentId) {
        location.href = `student-detail.html?classId=${encodeURIComponent(targetClassId)}&studentId=${encodeURIComponent(studentId)}`;
      } else if (targetClassId) {
        location.href = `class.html?classId=${encodeURIComponent(targetClassId)}`;
      } else if (window.history.length > 1) {
        window.history.back();
      } else {
        location.href = 'index.html';
      }
    };
  }

  // ── Period helpers ────────────────────────────────────────────────────────

  function getEffectiveFeePeriod(halaqah) {
    return (halaqah && halaqah.feePeriod) ? halaqah.feePeriod : 'monthly';
  }

  function getPeriodLabel(periodKey, feePeriod, isAr) {
    const mode = feePeriod || 'monthly';
    // periodKey format: '2026-01' for monthly, '2026-W04' for weekly, '2026-T1' for term
    if (mode === 'monthly' || mode === 'custom') {
      const [y, m] = periodKey.split('-');
      const date = new Date(Number(y), Number(m) - 1, 1);
      return date.toLocaleDateString(isAr ? 'ar-SA' : 'en-US', { month: 'long', year: 'numeric', calendar: 'gregory' });
    }
    if (mode === 'weekly') {
      return (isAr ? 'الأسبوع ' : 'Week ') + periodKey.split('-W')[1] + ' — ' + periodKey.split('-W')[0];
    }
    if (mode === 'term') {
      const [y, tNum] = periodKey.split('-T');
      return (isAr ? 'الفصل ' : 'Term ') + tNum + ' — ' + y;
    }
    return periodKey;
  }

  function getAllPeriods(startMonth, feePeriod) {
    return getFeePeriods(startMonth, feePeriod || 'monthly');
  }

  function getPaidPeriods(student) {
    const paid = new Set();
    (student.feePayments || []).forEach(p => {
      (p.months || []).forEach(m => paid.add(m));
    });
    return paid;
  }

  function getTotalBalance(student, halaqah, opts) {
    const mode = getEffectiveFeePeriod(halaqah);
    const startMonth = student.feeStartMonth || (opts && opts.fallbackCurrentMonth ? localMonthStr() : '');
    const periods   = getAllPeriods(startMonth, mode);
    const paid      = getPaidPeriods(student);
    const unpaid    = periods.filter(p => !paid.has(p));
    const feeAmount = student.feeAmount || 0;
    return {
      total:   periods.length * feeAmount,
      paid:    paid.size * feeAmount,
      balance: unpaid.length * feeAmount,
      unpaidPeriods: unpaid,
      allPeriods: periods,
      paidSet: paid,
    };
  }

  // ── Payment modal ─────────────────────────────────────────────────────────

  window.selectPaymentMethod = function(method) {
    qs('paymentMethod').value = method;
    ['bank','wallet','stc','cash'].forEach(m => {
      const btn = document.getElementById('method' + m.charAt(0).toUpperCase() + m.slice(1));
      if (btn) {
        const isActive = (m === method) || (method === 'wallet' && (m === 'wallet' || m === 'stc')) || (method === 'stc' && (m === 'wallet' || m === 'stc'));
        btn.className = 'btn ' + (isActive ? 'btn-primary' : 'btn-secondary');
      }
    });
  };

  window.autoCalculatePeriods = function() {
    const amount    = parseFloat(qs('paymentAmount').value) || 0;
    const feeAmount = _student.feeAmount || 0;
    const checkboxes = document.querySelectorAll('#periodCheckboxes input[type=checkbox]');
    checkboxes.forEach(cb => { cb.checked = false; });
    if (!feeAmount || !amount) {
      qs('autoCalcHint').style.display = 'none';
      return;
    }
    const count = Math.floor(amount / feeAmount);
    if (count > 0) {
      // Auto-check first N unpaid periods
      let checked = 0;
      checkboxes.forEach(cb => {
        if (checked < count && _unpaidPeriods.includes(cb.value)) {
          cb.checked = true;
          checked++;
        }
      });
      const isAr = getLang() === 'ar';
      qs('autoCalcHint').style.display = 'block';
      qs('autoCalcCount').textContent  = checked + ' ' + (isAr ? 'فترة' : 'periods');
    } else {
      qs('autoCalcHint').style.display = 'none';
    }
  };

  window.openPaymentModal = function() {
    if (!_student || !_halaqah) return;
    const isAr = getLang() === 'ar';

    // Set currency
    qs('paymentCurrency').textContent = _halaqah.feeCurrency || '';

    // Build period checkboxes — default to current month if feeStartMonth was not yet set
    const summary = getTotalBalance(_student, _halaqah, { fallbackCurrentMonth: true });
    const mode = getEffectiveFeePeriod(_halaqah);
    _unpaidPeriods = summary.unpaidPeriods;

    let html = '';
    if (_unpaidPeriods.length === 0) {
      const checkSvg = typeof ttIcon === 'function' ? ttIcon('check-circle', { size: 16 }) : '';
      html = `<div style="color:#16A34A; font-weight:700; text-align:center; padding:8px; display:flex; align-items:center; justify-content:center; gap:6px;">
        ${checkSvg}<span>${isAr ? 'جميع الفترات مدفوعة' : 'All periods paid'}</span>
      </div>`;
    } else {
      _unpaidPeriods.forEach(p => {
        const label = getPeriodLabel(p, mode, isAr);
        html += `
          <label style="display:flex; align-items:center; gap:10px; padding:8px; background:var(--surface-subtle); border:1px solid var(--color-border-subtle); border-radius:8px; cursor:pointer;">
            <input type="checkbox" value="${escapeHtml(p)}" style="width:18px; height:18px; cursor:pointer;" />
            <span style="font-size:0.88rem;">${escapeHtml(label)}</span>
            <span style="margin-right:auto; font-size:0.82rem; color:var(--text-muted); font-weight:700;">${escapeHtml(_student.feeAmount || 0)} ${escapeHtml(_halaqah.feeCurrency || '')}</span>
          </label>`;
      });
    }
    qs('periodCheckboxes').innerHTML = html;
    qs('paymentAmount').value = '';
    qs('autoCalcHint').style.display = 'none';
    selectPaymentMethod('bank');

    const modal = qs('paymentModal');
    modal.style.display = 'flex';
  };

  window.closePaymentModal = function() {
    qs('paymentModal').style.display = 'none';
  };

  window.saveQuickFeeSetup = function() {
    if (!_student || !_halaqah) return;
    const amtEl = document.getElementById('quickFeeAmount');
    const startEl = document.getElementById('quickFeeStartMonth');
    const curEl = document.getElementById('quickFeeCurrency');
    const amt = parseFloat(amtEl ? amtEl.value : '0') || 0;
    const startMonth = (startEl && /^\d{4}-\d{2}$/.test(startEl.value)) ? startEl.value : localMonthStr();
    const currency = curEl ? curEl.value.trim() : (_halaqah.feeCurrency || '');

    const data = dbLoad();
    const st = data.students.find(s => s.id === _student.id);
    const hl = data.halaqah.find(h => h.id === _halaqah.id);
    if (!st || !hl) return;

    st.feeAmount = amt;
    st.feeStartMonth = startMonth;
    if (!hl.feesEnabled) hl.feesEnabled = true;
    if (!hl.feePeriod) hl.feePeriod = 'monthly';
    if (currency) hl.feeCurrency = currency;

    if (!saveClass(hl)) return;
    if (!saveStudent(st)) return;

    showToast(t('feeSetupSavedMsg'), 'ok');
    renderFees();
  };

  window.savePayment = function() {
    const rawAmount = parseFloat(qs('paymentAmount').value);
    const method    = qs('paymentMethod').value;
    const checked   = [...document.querySelectorAll('#periodCheckboxes input[type=checkbox]:checked')].map(cb => cb.value);

    if (!checked.length) {
      showToast(getLang() === 'ar' ? 'يرجى اختيار فترة واحدة على الأقل' : 'Please select at least one period', 'warn');
      return;
    }

    const data    = dbLoad();
    const student = data.students.find(s => s.id === studentId);
    if (!student) return;

    const amount = (!Number.isNaN(rawAmount) && rawAmount > 0)
      ? rawAmount
      : (checked.length * (student.feeAmount || 0));

    if (!student.feeStartMonth) {
      student.feeStartMonth = localMonthStr();
    }
    if (!student.feePayments) student.feePayments = [];
    student.feePayments.push({
      id:     uid(),
      months: checked,
      amount: amount,
      method: method,
      date:   localDateStr(),
    });

    if (_halaqah && !_halaqah.feesEnabled) {
      const updatedH = Object.assign({}, _halaqah, {
        feesEnabled: true,
        feePeriod: _halaqah.feePeriod || 'monthly'
      });
      saveClass(updatedH);
    }

    if (!saveStudent(student)) return;
    closePaymentModal();

    // Send WhatsApp receipt
    sendPaymentReceipt(student, checked, amount, method);

    // Re-render fees page with updated data
    _student = dbLoad().students.find(s => s.id === studentId);
    renderFees();
  };

  // ── WhatsApp messages ─────────────────────────────────────────────────────

  function normalizePaymentMethod(method) {
    const clean = String(method || '').trim().toLowerCase();
    const compact = clean.replace(/[\s_-]+/g, '');
    if (compact === 'stc' || compact === 'stcpay' || compact === 'wallet') {
      return 'wallet';
    }
    return clean;
  }

  function getMethodLabel(method, isAr) {
    const norm = normalizePaymentMethod(method);
    const map = {
      bank: isAr ? 'تحويل بنكي' : 'Bank transfer',
      wallet: isAr ? 'المحفظة' : 'Wallet',
      cash: isAr ? 'نقداً' : 'Cash'
    };
    return map[norm] || method;
  }

  function _resolveStudentTerm(student, halaqah, isAr) {
    if (!isAr) return 'student';
    const GT = typeof window !== 'undefined' ? window.TahfidhGenderTerms : null;
    if (GT && typeof GT.resolveStudentGender === 'function' && typeof GT.getStudentTerms === 'function') {
      const sg = GT.resolveStudentGender(student, halaqah);
      return GT.getStudentTerms(sg).label;
    }
    const isFem = student && (student.gender === 'أنثى' || student.gender === 'female' || student.gender === 'Female');
    return isFem ? 'الطالبة' : 'الطالب';
  }

  function formatPaymentReceiptMessage(student, halaqah, months, amount, method, isAr) {
    const currency = (halaqah && halaqah.feeCurrency) || '';
    const periodLabels = (months || []).map(m => getPeriodLabel(m, halaqah && halaqah.feePeriod, isAr)).join('، ');
    const methodLabel  = getMethodLabel(method, isAr);
    const stLabel      = _resolveStudentTerm(student, halaqah, isAr);
    const className    = (halaqah && halaqah.name) || '';

    return isAr
      ? `السلام عليكم ورحمة الله،\n\nتم استلام مبلغ *${amount} ${currency}* من رسوم ${stLabel} *${student.name}*.\n\nالفترة: ${periodLabels}\nطريقة الدفع: ${methodLabel}\n\nشكراً لكم\n— ${className}`
      : `Assalamu Alaikum,\n\nPayment of *${amount} ${currency}* received for student *${student.name}*.\n\nCovers: ${periodLabels}\nMethod: ${methodLabel}\n\nThank you\n— ${className}`;
  }

  function formatFeeReminderMessage(student, halaqah, summary, isAr) {
    const currency     = (halaqah && halaqah.feeCurrency) || '';
    const periodLabels = (summary.unpaidPeriods || []).map(p => getPeriodLabel(p, halaqah && halaqah.feePeriod, isAr)).join('، ');
    const balance      = summary.balance;
    const stLabel      = _resolveStudentTerm(student, halaqah, isAr);
    const className    = (halaqah && halaqah.name) || '';

    let paymentDetails = '';
    if (halaqah && (halaqah.feeBankName || halaqah.feeBankAccount)) {
      paymentDetails += isAr
        ? `\nالبنك: ${halaqah.feeBankName || '—'}\nرقم الحساب: ${halaqah.feeBankAccount || '—'}`
        : `\nBank: ${halaqah.feeBankName || '—'}\nAccount: ${halaqah.feeBankAccount || '—'}`;
    }
    if (halaqah && halaqah.feeStcNumber) {
      paymentDetails += isAr
        ? `\nالمحفظة: ${halaqah.feeStcNumber}`
        : `\nWallet: ${halaqah.feeStcNumber}`;
    }

    return isAr
      ? `السلام عليكم ورحمة الله،\n\nنود تذكيركم بأن رسوم ${stLabel} *${student.name}* غير مسددة للفترات التالية:\n${periodLabels}\n\nالمبلغ المستحق: *${balance} ${currency}*${paymentDetails}\n\nيرجى التكرم بالسداد في أقرب وقت ممكن.\nجزاكم الله خيراً\n— ${className}`
      : `Assalamu Alaikum,\n\nThis is a reminder that fees for student *${student.name}* are outstanding for:\n${periodLabels}\n\nAmount due: *${balance} ${currency}*${paymentDetails}\n\nPlease arrange payment at your earliest convenience.\nJazakum Allah Khayran\n— ${className}`;
  }

  function sendPaymentReceipt(student, months, amount, method) {
    const phone = (student.phone || '').replace(/[^0-9]/g, '');
    if (!phone) return;
    const isAr = getLang() === 'ar';
    const msg  = formatPaymentReceiptMessage(student, _halaqah, months, amount, method, isAr);
    window.open(`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`, '_blank');
  }

  window.sendFeeReminder = function() {
    if (!_student || !_halaqah) return;
    const isAr  = getLang() === 'ar';
    const phone = (_student.phone || '').replace(/[^0-9]/g, '');
    if (!phone) {
      showToast(isAr ? 'لا يوجد رقم هاتف مسجل لولي الأمر لهذا الطالب' : 'No parent phone number registered for this student', 'warn');
      return;
    }
    const summary = getTotalBalance(_student, _halaqah);
    if (!summary.unpaidPeriods.length) {
      showToast(isAr ? 'لا توجد رسوم متأخرة لهذا الطالب' : 'No outstanding fees for this student', 'info');
      return;
    }

    const msg = formatFeeReminderMessage(_student, _halaqah, summary, isAr);
    window.open(`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`, '_blank');
  };

  if (typeof window !== 'undefined') {
    window.TahfidhFees = {
      normalizePaymentMethod,
      getMethodLabel,
      formatPaymentReceiptMessage,
      formatFeeReminderMessage
    };
  }

  // ── Render ────────────────────────────────────────────────────────────────

  window.deletePayment = async function(paymentId) {
    const isAr = getLang() === 'ar';
    const conf = await showConfirm(isAr ? 'هل أنت متأكد من حذف هذه الدفعة؟' : 'Are you sure you want to delete this payment record?', {
      title: isAr ? 'حذف الدفعة' : 'Delete Payment',
      confirmText: isAr ? 'حذف' : 'Delete',
      cancelText: isAr ? 'إلغاء' : 'Cancel',
      danger: true
    });
    if (!conf) return;

    const data = dbLoad();
    const student = data.students.find(s => s.id === studentId);
    if (!student || !student.feePayments) return;

    student.feePayments = student.feePayments.filter(p => p.id !== paymentId);
    saveStudent(student);

    _student = dbLoad().students.find(s => s.id === studentId);
    renderFees();
  };

  function renderFees() {
    const data    = dbLoad();
    _student      = studentId ? data.students.find(s => s.id === studentId) : null;
    resolvedClassId = rawClassId || (_student ? _student.classId : '') || '';
    _halaqah      = resolvedClassId ? data.halaqah.find(h => h.id === resolvedClassId) : null;
    const container = qs('feesContainer');
    if (!container) return;

    // If opened with classId only (no studentId), show class student picker for fees
    if (!studentId && _halaqah) {
      const isArList = getLang() !== 'en';
      const classStudents = typeof getStudentsByClass === 'function'
        ? getStudentsByClass(_halaqah.id)
        : data.students.filter(s => s.classId === _halaqah.id);
      qs('pageTitle').textContent = _halaqah.name;
      const chevSvg = typeof ttIcon === 'function' ? ttIcon('chevron-right', { size: 16 }) : '';
      const receiptSvg = typeof ttIcon === 'function' ? ttIcon('receipt', { size: 18 }) : '';
      if (!classStudents.length) {
        container.innerHTML = `<div class="card" style="text-align:center; padding:2rem; color:var(--text-muted);">${escapeHtml(t('noStudents'))}</div>`;
        return;
      }
      container.innerHTML = `<section class="card">
        <div style="font-size:0.95rem; font-weight:800; margin-bottom:10px; display:flex; align-items:center; gap:8px;">
          ${receiptSvg}<span>${escapeHtml(t('feesRecordTitle'))} — ${escapeHtml(_halaqah.name)}</span>
        </div>
        ${classStudents.map(st => {
          const bal = getTotalBalance(st, _halaqah);
          const href = `fees.html?studentId=${encodeURIComponent(st.id)}&classId=${encodeURIComponent(_halaqah.id)}`;
          return `<a href="${href}" style="display:flex; align-items:center; justify-content:space-between; gap:10px; padding:10px 4px; border-bottom:1px solid var(--border); color:inherit; text-decoration:none;">
            <span style="font-weight:800; font-size:0.92rem;">${escapeHtml(st.name)}</span>
            <span style="display:inline-flex; align-items:center; gap:6px; font-size:0.82rem; font-weight:800; color:${bal.balance > 0 ? 'var(--status-danger-fg)' : 'var(--status-success-fg)'};">
              <span>${escapeHtml(bal.balance)} ${escapeHtml(_halaqah.feeCurrency || '')}</span>
              ${chevSvg}
            </span>
          </a>`;
        }).join('')}
      </section>`;
      return;
    }

    if (!_student || !_halaqah) {
      const isArMissing = getLang() !== 'en';
      const backHref = resolvedClassId ? `class.html?classId=${encodeURIComponent(resolvedClassId)}` : 'index.html';
      container.innerHTML = `<div class="card" style="text-align:center; padding:2rem;">
        <div style="font-size:1.05rem; font-weight:900; margin-bottom:8px;">${escapeHtml(isArMissing ? 'الطالب غير موجود' : 'Student Not Found')}</div>
        <button type="button" class="btn btn-primary" onclick="location.href='${backHref}'">${escapeHtml(isArMissing ? 'العودة' : 'Go Back')}</button>
      </div>`;
      return;
    }

    // Update page title
    qs('pageTitle').textContent = _student.name;

    const isAr    = getLang() === 'ar';
    const mode    = getEffectiveFeePeriod(_halaqah);
    const summary = getTotalBalance(_student, _halaqah);
    const currency = _halaqah.feeCurrency || '';
    const hasBalance = summary.balance > 0;
    const walletSvg = typeof ttIcon === 'function' ? ttIcon('wallet', { size: 17 }) : '';
    const bellSvg   = typeof ttIcon === 'function' ? ttIcon('bell', { size: 17 }) : '';
    const saveSvg   = typeof ttIcon === 'function' ? ttIcon('save', { size: 16 }) : '';

    let html = '';

    // ── Summary card ──
    const safeCurrency = escapeHtml(currency);
    html += `
      <section id="feesStudentSummary" class="card" style="background:${hasBalance ? 'linear-gradient(135deg,#7F1D1D,#DC2626)' : 'var(--grad-navy-primary)'}; color:#fff; border:${hasBalance ? 'none' : '1px solid rgba(183,144,46,0.35)'};">
        <div style="font-size:0.85rem; opacity:0.9; margin-bottom:4px;">${isAr ? 'سجل رسوم' : 'Fee Record'} — ${escapeHtml(_student.name)}</div>
        <div style="font-size:0.82rem; opacity:0.8; margin-bottom:14px;">${escapeHtml(_halaqah.name)}</div>
        <div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:8px; text-align:center;">
          <div style="background:rgba(255,255,255,0.15); border-radius:10px; padding:10px;">
            <div style="font-size:1.3rem; font-weight:900;">${escapeHtml(summary.total)}</div>
            <div style="font-size:0.72rem; opacity:0.85;">${isAr ? 'الإجمالي' : 'Total'}<br>${safeCurrency}</div>
          </div>
          <div style="background:rgba(255,255,255,0.15); border-radius:10px; padding:10px;">
            <div style="font-size:1.3rem; font-weight:900;">${escapeHtml(summary.paid)}</div>
            <div style="font-size:0.72rem; opacity:0.85;">${isAr ? 'المدفوع' : 'Paid'}<br>${safeCurrency}</div>
          </div>
          <div style="background:rgba(255,255,255,0.25); border-radius:10px; padding:10px; border:2px solid rgba(255,255,255,0.4);">
            <div style="font-size:1.3rem; font-weight:900;">${escapeHtml(summary.balance)}</div>
            <div style="font-size:0.72rem; opacity:0.85;">${isAr ? 'المتبقي' : 'Balance'}<br>${safeCurrency}</div>
          </div>
        </div>
      </section>`;

    // ── Action buttons (unboxed directly on page background) ──
    html += `
      <div style="display:flex; gap:8px; margin-bottom:0.9rem;">
        <button class="btn btn-success" style="flex:1; padding:0.75rem; font-size:0.9rem; display:flex; align-items:center; justify-content:center; gap:6px;"
          onclick="openPaymentModal()">
          ${walletSvg} <span>${isAr ? 'تسجيل دفعة' : 'Record Payment'}</span>
        </button>
        <button class="btn btn-warn-soft" style="flex:1; padding:0.75rem; font-size:0.9rem; display:flex; align-items:center; justify-content:center; gap:6px;"
          onclick="sendFeeReminder()">
          ${bellSvg} <span>${isAr ? 'إرسال تذكير' : 'Send Reminder'}</span>
        </button>
      </div>`;

    // ── Quick Fee Setup when student has not had feeStartMonth configured yet ──
    if (!_student.feeStartMonth) {
      html += `
        <section class="card">
          <div style="font-size:0.95rem; font-weight:900; margin-bottom:4px;">${escapeHtml(t('setupStudentFeeTitle'))}</div>
          <div style="font-size:0.8rem; color:var(--text-muted); margin-bottom:12px;">${escapeHtml(t('setupStudentFeeDesc'))}</div>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-bottom:10px;">
            <div>
              <label class="form-label" for="quickFeeAmount">${escapeHtml(t('feeAmountStudentLabel'))}</label>
              <input id="quickFeeAmount" class="form-input" type="number" min="0" value="${escapeHtml(_student.feeAmount || '')}" placeholder="0" />
            </div>
            <div>
              <label class="form-label" for="quickFeeCurrency">${escapeHtml(t('feeCurrencyLabel'))}</label>
              <input id="quickFeeCurrency" class="form-input" type="text" value="${safeCurrency}" placeholder="${escapeHtml(t('feeCurrencyPh'))}" />
            </div>
          </div>
          <div class="form-group">
            <label class="form-label" for="quickFeeStartMonth">${escapeHtml(t('feeStartMonthLabel'))}</label>
            <input id="quickFeeStartMonth" class="form-input" type="month" value="${escapeHtml(localMonthStr())}" />
          </div>
          <button type="button" class="btn btn-primary btn-full" style="display:flex; align-items:center; justify-content:center; gap:6px;" onclick="saveQuickFeeSetup()">
            ${saveSvg}<span>${escapeHtml(t('saveFeeSetupBtn'))}</span>
          </button>
        </section>`;
    }

    // ── Periods list ──
    html += `<section class="card">
      <div style="font-size:0.95rem; font-weight:800; margin-bottom:12px;">
        ${isAr ? 'تفاصيل الفترات' : 'Period Details'}
      </div>`;

    if (!summary.allPeriods.length) {
      html += `<div style="text-align:center; color:var(--text-muted); padding:1rem;">${isAr ? 'لا توجد فترات بعد' : 'No periods yet'}</div>`;
    } else {
      [...summary.allPeriods].reverse().forEach(period => {
        const isPaid = summary.paidSet.has(period);
        const label  = getPeriodLabel(period, mode, isAr);

        // Find payment details if paid
        let paymentInfo = '';
        if (isPaid) {
          const payment = (_student.feePayments || []).find(p => (p.months || []).includes(period));
          if (payment) {
            const pGreg = new Date(payment.date + 'T00:00:00').toLocaleDateString(isAr ? 'ar-SA' : 'en-US', { year:'numeric', month:'short', day:'numeric', calendar: 'gregory' });
            const pHijri = typeof formatHijriDate === 'function' ? formatHijriDate(payment.date, { lang: isAr ? 'ar' : 'en' }) : '';
            paymentInfo = `<div style="font-size:0.75rem; color:var(--status-success-fg); margin-top:2px;">
              ${escapeHtml(pGreg)}${pHijri ? ' · ' + escapeHtml(pHijri) : ''}
              · ${escapeHtml(getMethodLabel(payment.method, isAr))}
              · ${escapeHtml(payment.amount)} ${safeCurrency}
            </div>`;
          }
        }

        const periodIconSvg = typeof ttIcon === 'function'
          ? ttIcon(isPaid ? 'check-circle' : 'x-circle', { size: 20 })
          : '';
        html += `
          <div style="display:flex; align-items:center; gap:10px; padding:10px 0; border-bottom:1px solid var(--border);">
            <div style="color:${isPaid ? 'var(--status-success-fg)' : 'var(--status-danger-fg)'}; display:inline-flex;">${periodIconSvg}</div>
            <div style="flex:1;">
              <div style="font-size:0.88rem; font-weight:700;">${escapeHtml(label)}</div>
              ${paymentInfo}
            </div>
            <div style="text-align:end;">
              <div style="font-size:0.85rem; font-weight:700; color:${isPaid ? 'var(--status-success-fg)' : 'var(--status-danger-fg)'};">
                ${escapeHtml(_student.feeAmount || 0)} ${safeCurrency}
              </div>
              <div style="font-size:0.75rem; font-weight:700; color:${isPaid ? 'var(--status-success-fg)' : 'var(--status-danger-fg)'};">
                ${isPaid ? (isAr ? 'مدفوع' : 'Paid') : (isAr ? 'غير مدفوع' : 'Unpaid')}
              </div>
            </div>
          </div>`;
      });
    }

    html += `</section>`;

    // ── Payment history ──
    const payments = (_student.feePayments || []).slice().reverse();
    if (payments.length) {
      const histReceiptSvg = typeof ttIcon === 'function' ? ttIcon('receipt', { size: 20 }) : '';
      const trashSvg = typeof ttIcon === 'function' ? ttIcon('trash', { size: 17 }) : '';
      html += `<section class="card">
        <div style="font-size:0.95rem; font-weight:800; margin-bottom:12px;">
          ${isAr ? 'سجل المدفوعات' : 'Payment History'}
        </div>`;
      payments.forEach(p => {
        const dateStr = new Date(p.date + 'T00:00:00').toLocaleDateString(isAr ? 'ar-SA' : 'en-US', { year:'numeric', month:'short', day:'numeric', calendar: 'gregory' });
        const hijriStr = typeof formatHijriDate === 'function' ? formatHijriDate(p.date, { lang: isAr ? 'ar' : 'en' }) : '';
        html += `
          <div style="display:flex; align-items:center; gap:10px; padding:10px 0; border-bottom:1px solid var(--border);">
            <div style="color:var(--text-muted); display:inline-flex;">${histReceiptSvg}</div>
            <div style="flex:1;">
              <div style="font-size:0.88rem; font-weight:700;">${escapeHtml(p.amount)} ${safeCurrency}</div>
              <div style="font-size:0.75rem; color:var(--text-muted);">${escapeHtml(dateStr)}${hijriStr ? ' · ' + escapeHtml(hijriStr) : ''} · ${escapeHtml(getMethodLabel(p.method, isAr))}</div>
              <div style="font-size:0.75rem; color:var(--text-muted);">${escapeHtml((p.months || []).map(m => getPeriodLabel(m, _halaqah.feePeriod, isAr)).join('، '))}</div>
            </div>
            <button type="button" class="btn btn-danger-soft fee-del-btn" data-delete-payment="${escapeHtml(p.id)}" aria-label="${isAr ? 'حذف الدفعة' : 'Delete payment'}" title="${isAr ? 'حذف' : 'Delete'}">
              ${trashSvg}
            </button>
          </div>`;
      });
      html += `</section>`;
    }

    container.innerHTML = html;

    if (!_initialScrolled && studentId) {
      _initialScrolled = true;
      const summaryEl = document.getElementById('feesStudentSummary');
      if (summaryEl && typeof summaryEl.scrollIntoView === 'function') {
        summaryEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      if (getQueryParam('action') === 'pay') {
        openPaymentModal();
      }
    }
  }

  const feesContainer = qs('feesContainer');
  if (feesContainer) {
    feesContainer.addEventListener('click', function(e) {
      const delBtn = e.target.closest('[data-delete-payment]');
      if (delBtn) {
        window.deletePayment(delBtn.dataset.deletePayment);
      }
    });
  }

  renderFees();
})();