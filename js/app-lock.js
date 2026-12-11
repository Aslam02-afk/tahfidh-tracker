// js/app-lock.js — Device-Passcode-Only App Lock via WebAuthn Platform User Verification
// Uses strictly the phone's own screen lock (Passcode / PIN / Pattern / Fingerprint / Face ID).
// Zero custom in-app passwords, PIN pads, or recovery codes.
(function initTahfidhAppLock(globalScope) {
  'use strict';

  const ENABLED_KEY         = 'appLockEnabled';
  const CRED_ID_KEY         = 'tahfidh_applock_cred_id';
  const SESSION_UNLOCK_KEY  = 'tahfidh_unlocked';
  const HIDDEN_AT_KEY       = 'tahfidh_applock_hidden_at';
  const LEGACY_PIN_KEY      = 'tahfidh_app_pin_v1';
  const BG_LOCK_TIMEOUT_MS  = 60 * 1000; // 60 seconds in background

  let _hiddenAtMs = 0;
  let _verifying  = false;
  let _consecutiveGetFailures = 0;

  // Clean up any legacy 4-digit PIN storage so no custom PIN lock ever activates
  try {
    if (globalScope.localStorage && globalScope.localStorage.getItem(LEGACY_PIN_KEY)) {
      globalScope.localStorage.removeItem(LEGACY_PIN_KEY);
    }
  } catch (_) {}

  function isArLang() {
    return typeof globalScope.getLang === 'function' ? globalScope.getLang() !== 'en' : true;
  }

  function translate(key, arFallback, enFallback) {
    if (typeof globalScope.t === 'function') {
      const val = globalScope.t(key);
      if (val && val !== key) return val;
    }
    return isArLang() ? arFallback : enFallback;
  }

  function randomBytes(len) {
    const arr = new Uint8Array(len);
    if (globalScope.crypto && typeof globalScope.crypto.getRandomValues === 'function') {
      globalScope.crypto.getRandomValues(arr);
    } else {
      for (let i = 0; i < len; i++) arr[i] = Math.floor(Math.random() * 256);
    }
    return arr;
  }

  function bytesToBase64Url(bytes) {
    let bin = '';
    const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    for (let i = 0; i < u8.length; i++) bin += String.fromCharCode(u8[i]);
    if (typeof btoa === 'function') {
      return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
    }
    if (typeof Buffer !== 'undefined') {
      return Buffer.from(u8).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
    }
    return '';
  }

  function base64UrlToBytes(b64u) {
    if (!b64u || typeof b64u !== 'string') return null;
    const b64 = b64u.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64u.length + 3) % 4);
    try {
      if (typeof atob === 'function') {
        const bin = atob(b64);
        const out = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
        return out;
      }
      if (typeof Buffer !== 'undefined') {
        return new Uint8Array(Buffer.from(b64, 'base64'));
      }
    } catch (_) {}
    return null;
  }

  function getRpId() {
    try {
      const host = globalScope.location && globalScope.location.hostname ? globalScope.location.hostname : '';
      return host || undefined;
    } catch (_) {
      return undefined;
    }
  }

  function isEnabled() {
    try {
      return !!(globalScope.localStorage && globalScope.localStorage.getItem(ENABLED_KEY) === '1');
    } catch (_) {
      return false;
    }
  }

  function getStoredCredentialId() {
    try {
      return (globalScope.localStorage && globalScope.localStorage.getItem(CRED_ID_KEY)) || '';
    } catch (_) {
      return '';
    }
  }

  function saveStoredCredentialId(credIdB64u) {
    try {
      if (globalScope.localStorage && credIdB64u) {
        globalScope.localStorage.setItem(CRED_ID_KEY, String(credIdB64u));
      }
    } catch (_) {}
  }

  function isSessionUnlocked() {
    try {
      return !!(globalScope.sessionStorage && globalScope.sessionStorage.getItem(SESSION_UNLOCK_KEY) === '1');
    } catch (_) {
      return false;
    }
  }

  function markSessionUnlocked() {
    try {
      if (globalScope.sessionStorage) {
        globalScope.sessionStorage.setItem(SESSION_UNLOCK_KEY, '1');
        globalScope.sessionStorage.removeItem(HIDDEN_AT_KEY);
      }
    } catch (_) {}
    _hiddenAtMs = 0;
  }

  function clearSessionUnlocked() {
    try {
      if (globalScope.sessionStorage) {
        globalScope.sessionStorage.removeItem(SESSION_UNLOCK_KEY);
      }
    } catch (_) {}
  }

  async function isPlatformAuthenticatorAvailable() {
    const nav = globalScope.navigator;
    if (!nav || !nav.credentials || typeof nav.credentials.create !== 'function' || typeof nav.credentials.get !== 'function') {
      return false;
    }
    const pkc = globalScope.PublicKeyCredential;
    if (typeof pkc === 'undefined') return false;
    if (typeof pkc.isUserVerifyingPlatformAuthenticatorAvailable === 'function') {
      try {
        const avail = await pkc.isUserVerifyingPlatformAuthenticatorAvailable();
        return Boolean(avail);
      } catch (_) {
        return false;
      }
    }
    return true;
  }

  async function registerDeviceCredential() {
    const rp = { name: 'Tahfidh Tracker' };
    const rpId = getRpId();
    if (rpId && rpId !== 'localhost' && !/^\d+\.\d+\.\d+\.\d+$/.test(rpId)) {
      rp.id = rpId;
    } else if (rpId === 'localhost') {
      rp.id = 'localhost';
    }

    const cred = await globalScope.navigator.credentials.create({
      publicKey: {
        challenge: randomBytes(32),
        rp: rp,
        user: {
          id: randomBytes(16),
          name: 'tahfidh-tracker-device',
          displayName: 'Tahfidh Tracker'
        },
        pubKeyCredParams: [
          { type: 'public-key', alg: -7 },
          { type: 'public-key', alg: -257 }
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          userVerification: 'required',
          residentKey: 'discouraged'
        },
        timeout: 60000,
        attestation: 'none'
      }
    });

    if (!cred) throw new Error('credential_creation_cancelled');
    const rawIdBytes = cred.rawId ? new Uint8Array(cred.rawId) : null;
    const credId = (rawIdBytes && rawIdBytes.length)
      ? bytesToBase64Url(rawIdBytes)
      : (typeof cred.id === 'string' ? cred.id : '');
    if (credId) saveStoredCredentialId(credId);
    return credId;
  }

  function isCredentialStaleError(err) {
    if (!err) return false;
    const name = String(err.name || '');
    const msg  = String(err.message || '').toLowerCase();
    if (name === 'InvalidStateError' || name === 'NotFoundError' || name === 'UnknownError' || name === 'ConstraintError') {
      return true;
    }
    return (
      msg.includes('no credential') ||
      msg.includes('invalidated') ||
      msg.includes('not found') ||
      msg.includes('biometric')
    );
  }

  function isUnavailableError(err) {
    if (!err) return false;
    const name = String(err.name || '');
    const msg  = String(err.message || '').toLowerCase();
    return (
      name === 'NotSupportedError' ||
      name === 'SecurityError' ||
      msg.includes('not supported') ||
      msg.includes('unavailable') ||
      msg.includes('no authenticator')
    );
  }

  async function verifyDeviceLock() {
    const avail = await isPlatformAuthenticatorAvailable();
    if (!avail) {
      return { ok: false, reason: 'unavailable' };
    }

    const storedId = getStoredCredentialId();
    const rawIdBytes = storedId ? base64UrlToBytes(storedId) : null;

    // If a stored credential ID exists, verify against it first
    if (rawIdBytes && rawIdBytes.length) {
      try {
        const publicKey = {
          challenge: randomBytes(32),
          allowCredentials: [{
            type: 'public-key',
            id: rawIdBytes,
            transports: ['internal']
          }],
          userVerification: 'required',
          timeout: 60000
        };
        const rpId = getRpId();
        if (rpId && !/^\d+\.\d+\.\d+\.\d+$/.test(rpId)) {
          publicKey.rpId = rpId;
        }
        const assertion = await globalScope.navigator.credentials.get({ publicKey: publicKey });
        if (assertion) {
          _consecutiveGetFailures = 0;
          return { ok: true, method: 'get' };
        }
      } catch (err) {
        if (isUnavailableError(err)) {
          return { ok: false, reason: 'unavailable', error: err };
        }
        _consecutiveGetFailures++;
        // Automatic recovery if OS biometrics/passcode changed and invalidated the old credential ID
        if (isCredentialStaleError(err) || _consecutiveGetFailures >= 2) {
          try {
            const newCredId = await registerDeviceCredential();
            _consecutiveGetFailures = 0;
            return { ok: true, method: 're-registered', credId: newCredId };
          } catch (regErr) {
            return {
              ok: false,
              reason: isUnavailableError(regErr) ? 'unavailable' : 'cancelled',
              error: regErr
            };
          }
        }
        return { ok: false, reason: 'cancelled', error: err };
      }
    }

    // No stored credential yet -> trigger fresh platform userVerification: 'required' create prompt
    try {
      const credId = await registerDeviceCredential();
      _consecutiveGetFailures = 0;
      return { ok: true, method: 'create', credId: credId };
    } catch (err) {
      return {
        ok: false,
        reason: isUnavailableError(err) ? 'unavailable' : 'cancelled',
        error: err
      };
    }
  }

  async function enableAppLock() {
    const avail = await isPlatformAuthenticatorAvailable();
    if (!avail) {
      return { ok: false, reason: 'unavailable' };
    }
    try {
      const credId = await registerDeviceCredential();
      if (globalScope.localStorage) {
        globalScope.localStorage.setItem(ENABLED_KEY, '1');
      }
      markSessionUnlocked();
      return { ok: true, credId: credId };
    } catch (err) {
      return {
        ok: false,
        reason: isUnavailableError(err) ? 'unavailable' : 'cancelled',
        error: err
      };
    }
  }

  async function disableAppLock() {
    if (!isEnabled()) return { ok: true };
    const res = await verifyDeviceLock();
    if (!res.ok) return res;
    try {
      if (globalScope.localStorage) {
        globalScope.localStorage.setItem(ENABLED_KEY, '0');
        globalScope.localStorage.removeItem(CRED_ID_KEY);
      }
      clearSessionUnlocked();
      hideLockOverlay();
    } catch (_) {}
    return { ok: true };
  }

  function getUnavailableMessage() {
    return translate(
      'appLockUnavailableMsg',
      'يرجى تفعيل رمز قفل الهاتف أو البصمة في إعدادات الجهاز أولاً',
      'Please enable a phone passcode or fingerprint in your device settings first'
    );
  }

  function lockIconSvg(size) {
    if (typeof globalScope.ttIcon === 'function') {
      return globalScope.ttIcon('lock', { size: size || 26 });
    }
    const s = size || 26;
    return '<svg width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>';
  }

  function hideLockOverlay() {
    if (typeof document === 'undefined') return;
    const existing = document.getElementById('ttAppLockOverlay');
    if (existing && existing.parentNode) {
      existing.parentNode.removeChild(existing);
    }
    if (document.body) {
      document.body.style.overflow = '';
    }
  }

  async function attemptUnlockFromOverlay(statusEl, btnEl) {
    if (_verifying) return;
    _verifying = true;
    if (btnEl) btnEl.disabled = true;
    if (statusEl) statusEl.textContent = '';

    try {
      const res = await verifyDeviceLock();
      if (res.ok) {
        markSessionUnlocked();
        hideLockOverlay();
        return true;
      }
      if (statusEl) {
        statusEl.textContent = res.reason === 'unavailable'
          ? getUnavailableMessage()
          : translate(
              'appLockVerifyRetry',
              'تعذّر التحقق — اضغط للمحاولة مجدداً بقفل الهاتف',
              'Verification cancelled — tap to unlock with your phone passcode'
            );
      }
      return false;
    } finally {
      _verifying = false;
      if (btnEl) btnEl.disabled = false;
    }
  }

  function showLockOverlay(autoPrompt) {
    if (typeof document === 'undefined' || !document.body) return;
    if (!isEnabled()) return;

    let overlay = document.getElementById('ttAppLockOverlay');
    if (!overlay) {
      const titleTxt = translate('appLockedTitle', 'التطبيق مقفل', 'App Locked');
      const descTxt  = translate(
        'appLockedDesc',
        'استخدم رمز قفل الهاتف أو البصمة لفتح متتبع التحفيظ',
        'Use your phone passcode or biometrics to unlock Tahfidh Tracker'
      );
      const btnTxt   = translate('unlockWithPhoneBtn', 'فتح بقفل الهاتف', 'Unlock with Phone Passcode');

      overlay = document.createElement('div');
      overlay.id = 'ttAppLockOverlay';
      overlay.className = 'tt-applock-overlay show';
      overlay.setAttribute('role', 'dialog');
      overlay.setAttribute('aria-modal', 'true');
      overlay.setAttribute('aria-labelledby', 'ttAppLockTitle');
      overlay.setAttribute('aria-describedby', 'ttAppLockDesc');

      overlay.innerHTML =
        '<div class="tt-applock-card">' +
          '<img src="assets_icons/appicon.svg" alt="Alhudaa Program" class="tt-applock-logo" />' +
          '<div class="tt-applock-icon-ring">' + lockIconSvg(26) + '</div>' +
          '<h2 id="ttAppLockTitle" class="tt-applock-title">' + titleTxt + '</h2>' +
          '<p id="ttAppLockDesc" class="tt-applock-desc">' + descTxt + '</p>' +
          '<div id="ttAppLockStatus" class="tt-applock-status" role="alert"></div>' +
          '<button type="button" id="ttAppLockUnlockBtn" class="tt-applock-btn">' +
            lockIconSvg(18) +
            '<span>' + btnTxt + '</span>' +
          '</button>' +
        '</div>';

      document.body.appendChild(overlay);
      document.body.style.overflow = 'hidden';

      const unlockBtn = overlay.querySelector('#ttAppLockUnlockBtn');
      const statusEl  = overlay.querySelector('#ttAppLockStatus');
      if (unlockBtn) {
        unlockBtn.addEventListener('click', function () {
          attemptUnlockFromOverlay(statusEl, unlockBtn);
        });
      }
    } else {
      overlay.classList.add('show');
    }

    if (autoPrompt !== false) {
      const unlockBtn = overlay.querySelector('#ttAppLockUnlockBtn');
      const statusEl  = overlay.querySelector('#ttAppLockStatus');
      setTimeout(function () {
        if (isEnabled() && !isSessionUnlocked() && document.getElementById('ttAppLockOverlay')) {
          attemptUnlockFromOverlay(statusEl, unlockBtn);
        }
      }, 120);
    }
  }

  function handleVisibilityChange(visibilityState, nowMs) {
    const now = typeof nowMs === 'number' && Number.isFinite(nowMs) ? nowMs : Date.now();
    if (!isEnabled()) return { locked: false };

    if (visibilityState === 'hidden') {
      _hiddenAtMs = now;
      try {
        if (globalScope.sessionStorage) {
          globalScope.sessionStorage.setItem(HIDDEN_AT_KEY, String(now));
        }
      } catch (_) {}
      return { locked: false, hiddenAt: now };
    }

    if (visibilityState === 'visible') {
      let hiddenSince = _hiddenAtMs;
      if (!hiddenSince) {
        try {
          const stored = globalScope.sessionStorage && globalScope.sessionStorage.getItem(HIDDEN_AT_KEY);
          hiddenSince = stored ? Number(stored) : 0;
        } catch (_) {
          hiddenSince = 0;
        }
      }
      _hiddenAtMs = 0;
      try {
        if (globalScope.sessionStorage) {
          globalScope.sessionStorage.removeItem(HIDDEN_AT_KEY);
        }
      } catch (_) {}

      if (hiddenSince > 0 && (now - hiddenSince) > BG_LOCK_TIMEOUT_MS) {
        clearSessionUnlocked();
        showLockOverlay(true);
        return { locked: true, elapsedMs: now - hiddenSince };
      }
    }
    return { locked: false };
  }

  function checkAndLockOnOpen() {
    if (isEnabled() && !isSessionUnlocked()) {
      showLockOverlay(true);
      return true;
    }
    return false;
  }

  const api = {
    ENABLED_KEY: ENABLED_KEY,
    CRED_ID_KEY: CRED_ID_KEY,
    SESSION_UNLOCK_KEY: SESSION_UNLOCK_KEY,
    BG_LOCK_TIMEOUT_MS: BG_LOCK_TIMEOUT_MS,
    isEnabled: isEnabled,
    isSessionUnlocked: isSessionUnlocked,
    markSessionUnlocked: markSessionUnlocked,
    clearSessionUnlocked: clearSessionUnlocked,
    isPlatformAuthenticatorAvailable: isPlatformAuthenticatorAvailable,
    verifyDeviceLock: verifyDeviceLock,
    enableAppLock: enableAppLock,
    disableAppLock: disableAppLock,
    getUnavailableMessage: getUnavailableMessage,
    showLockOverlay: showLockOverlay,
    hideLockOverlay: hideLockOverlay,
    handleVisibilityChange: handleVisibilityChange,
    checkAndLockOnOpen: checkAndLockOnOpen
  };

  globalScope.TahfidhAppLock = api;

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', function () {
      handleVisibilityChange(document.visibilityState, Date.now());
    });
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', checkAndLockOnOpen);
    } else {
      checkAndLockOnOpen();
    }
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
