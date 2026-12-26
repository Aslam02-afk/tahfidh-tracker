// js/nav.js — Unified Persistent Bottom Navigation & Smooth Tab Shell
// Single source of truth for bottom navigation across all pages.

(function initNavigationSystem() {
  const MAIN_TABS = {
    home: {
      url: 'index.html',
      script: 'js/home.js',
      titleAr: 'متتبع التحفيظ | Tahfidh Tracker',
      titleEn: 'Tahfidh Tracker'
    },
    quran: {
      url: 'quran.html',
      script: 'js/quran.js',
      titleAr: 'القرآن الكريم – Tahfidh Tracker',
      titleEn: 'Holy Quran – Tahfidh Tracker'
    },
    settings: {
      url: 'settings.html',
      script: 'js/settings.js',
      titleAr: 'الإعدادات – Tahfidh Tracker',
      titleEn: 'Settings – Tahfidh Tracker'
    }
  };

  const TAB_ORDER = ['home', 'quran', 'settings'];

  function detectTabFromPath(pathname) {
    const raw = (pathname || window.location.pathname).split('/').pop() || 'index.html';
    const clean = raw.replace(/\.html$/i, '').toLowerCase();
    if (clean === '' || clean === 'index') return 'home';
    if (clean === 'quran') return 'quran';
    if (clean === 'settings') return 'settings';
    return null;
  }

  const initialTab = detectTabFromPath(window.location.pathname);
  const stage = document.getElementById('appTabStage');
  const isShellEnabled = Boolean(initialTab && stage);

  let activeTab = initialTab;
  let switchSeq = 0;
  let scrollController = null;

  const mountedTabs = new Set(initialTab ? [initialTab] : []);
  const loadedScripts = new Set(initialTab && MAIN_TABS[initialTab] ? [MAIN_TABS[initialTab].script] : []);
  const tabHtmlCache = Object.create(null);
  const tabHtmlPending = Object.create(null);
  const tabScrollPos = { home: 0, quran: 0, settings: 0 };

  if (initialTab) {
    document.body.dataset.activeTab = initialTab;
  }

  const FULLSCREEN_NO_NAV_PAGES = new Set(['live-exam.html', 'privacy.html']);
  const currentFile = (window.location.pathname || '').split('/').pop().toLowerCase();

  // ── Mount single unified bottom nav bar ──────────────────────────────────
  function mountBottomNav() {
    // Remove any stray/legacy nav elements so there is strictly one instance
    document.querySelectorAll('.bottom-nav').forEach(el => el.remove());
    if (FULLSCREEN_NO_NAV_PAGES.has(currentFile)) {
      return null;
    }

    const nav = document.createElement('nav');
    nav.className = 'bottom-nav';
    nav.id = 'appBottomNav';
    nav.setAttribute('role', 'tablist');
    nav.setAttribute('aria-label', 'Main navigation');

    const homeSvg = typeof ttIcon === 'function' ? ttIcon('home', { size: 22 }) : '';
    const quranSvg = typeof ttIcon === 'function' ? ttIcon('quran', { size: 22 }) : '';
    const settingsSvg = typeof ttIcon === 'function' ? ttIcon('settings', { size: 22 }) : '';

    nav.innerHTML = `
      <span class="nav-indicator no-animate" id="navIndicator" aria-hidden="true"></span>
      <button type="button" class="nav-btn ${activeTab === 'home' ? 'active' : ''}" data-tab="home" role="tab" aria-selected="${activeTab === 'home' ? 'true' : 'false'}">
        <div class="nav-icon">${homeSvg}</div>
        <div class="nav-text" data-i18n="home">الرئيسية</div>
      </button>
      <button type="button" class="nav-btn ${activeTab === 'quran' ? 'active' : ''}" data-tab="quran" role="tab" aria-selected="${activeTab === 'quran' ? 'true' : 'false'}">
        <div class="nav-icon">${quranSvg}</div>
        <div class="nav-text" data-i18n="quran">القرآن</div>
      </button>
      <button type="button" class="nav-btn ${activeTab === 'settings' ? 'active' : ''}" data-tab="settings" role="tab" aria-selected="${activeTab === 'settings' ? 'true' : 'false'}">
        <div class="nav-icon">${settingsSvg}</div>
        <div class="nav-text" data-i18n="settings">الإعدادات</div>
      </button>
    `;

    document.body.appendChild(nav);

    nav.addEventListener('click', function(e) {
      const btn = e.target.closest('.nav-btn[data-tab]');
      if (!btn) return;
      const targetTab = btn.dataset.tab;
      if (!MAIN_TABS[targetTab]) return;
      navigateToTab(targetTab);
    });

    if (typeof applyLang === 'function') {
      applyLang();
    }

    requestAnimationFrame(function() {
      updateNavIndicator(false);
    });

    if (scrollController) {
      scrollController.destroy();
    }
    scrollController = createScrollAutoHideController(nav);

    return nav;
  }

  // ── Centralized Scroll-Aware Auto-Hide Controller (YouTube-style) ────────
  // Smoothly slides bottom nav out on downward scroll, reveals on upward scroll,
  // stays visible at page top, maintains state when scrolling stops, and ignores
  // small accidental jitter and overscroll rubber-banding.
  function createScrollAutoHideController(nav) {
    const TOP_SAFE_ZONE    = 24; // px from top where nav must always remain visible
    const MIN_HIDE_SCROLL  = 56; // px scrolled down before hiding is allowed
    const HIDE_THRESHOLD   = 18; // px continuous downward movement required to hide
    const SHOW_THRESHOLD   = 12; // px continuous upward movement required to reveal

    let isHidden = false;
    let lastWindowY = Math.max(0, window.pageYOffset || document.documentElement.scrollTop || 0);
    let lastDir = 0;      // 1 = down, -1 = up, 0 = neutral
    let accumDelta = 0;
    let rafPending = false;
    let suppressUntil = 0;

    // Per-container state for any nested scrollable containers
    const containerStates = new WeakMap();

    function showNav() {
      if (!isHidden) return;
      isHidden = false;
      nav.classList.remove('nav-hidden');
      nav.setAttribute('aria-hidden', 'false');
    }

    function hideNav() {
      if (isHidden) return;
      // Never hide while a focusable element inside the nav is actively focused
      if (document.activeElement && nav.contains(document.activeElement)) {
        document.activeElement.blur();
      }
      isHidden = true;
      nav.classList.add('nav-hidden');
      nav.setAttribute('aria-hidden', 'true');
    }

    function processScrollSample(rawY, maxScroll, state) {
      if (performance.now() < suppressUntil) {
        state.lastY = Math.max(0, rawY);
        state.accumDelta = 0;
        state.lastDir = 0;
        return;
      }

      // Non-scrollable page: always keep nav visible
      if (maxScroll <= 4) {
        showNav();
        state.lastY = 0;
        state.accumDelta = 0;
        state.lastDir = 0;
        return;
      }

      // Clamp to valid scroll range to ignore iOS/Android rubber-band overscroll
      const y = Math.max(0, Math.min(rawY, maxScroll));

      // Always keep visible at the very top of the page
      if (y <= TOP_SAFE_ZONE) {
        showNav();
        state.lastY = y;
        state.accumDelta = 0;
        state.lastDir = 0;
        return;
      }

      const delta = y - state.lastY;
      state.lastY = y;

      if (delta === 0) return;

      // Ignore tiny bottom-edge overscroll bounce-back
      if (rawY >= maxScroll - 2 && delta < 0) return;

      const dir = delta > 0 ? 1 : -1;
      if (dir !== state.lastDir) {
        state.accumDelta = 0;
        state.lastDir = dir;
      }
      state.accumDelta += delta;

      if (dir === 1 && y >= MIN_HIDE_SCROLL && state.accumDelta >= HIDE_THRESHOLD) {
        hideNav();
        state.accumDelta = 0;
      } else if (dir === -1 && state.accumDelta <= -SHOW_THRESHOLD) {
        showNav();
        state.accumDelta = 0;
      }
    }

    const windowState = {
      get lastY() { return lastWindowY; },
      set lastY(v) { lastWindowY = v; },
      get lastDir() { return lastDir; },
      set lastDir(v) { lastDir = v; },
      get accumDelta() { return accumDelta; },
      set accumDelta(v) { accumDelta = v; }
    };

    function onWindowScroll() {
      if (rafPending) return;
      rafPending = true;
      requestAnimationFrame(function() {
        rafPending = false;
        const rawY = window.pageYOffset || document.documentElement.scrollTop || document.body.scrollTop || 0;
        const docEl = document.documentElement;
        const maxScroll = Math.max(0, (docEl.scrollHeight || document.body.scrollHeight || 0) - window.innerHeight);
        processScrollSample(rawY, maxScroll, windowState);
      });
    }

    function onNestedScroll(e) {
      const target = e.target;
      if (!target || target === document || target === window || target === document.documentElement || target === document.body) {
        return;
      }
      if (target.tagName === 'TEXTAREA' || target.tagName === 'INPUT' || target.tagName === 'SELECT') return;
      if (typeof target.scrollTop !== 'number') return;
      const maxScroll = target.scrollHeight - target.clientHeight;
      if (maxScroll <= 4) return;
      // Ignore scrolling inside modals/overlays
      if (target.closest && target.closest('.surah-modal, .bk-modal, .tt-modal')) return;

      let st = containerStates.get(target);
      if (!st) {
        st = { lastY: Math.max(0, target.scrollTop), lastDir: 0, accumDelta: 0 };
        containerStates.set(target, st);
      }
      processScrollSample(target.scrollTop, maxScroll, st);
    }

    function onPageShow() {
      resetAndShow();
    }

    function resetAndShow(expectedY) {
      suppressUntil = performance.now() + 180;
      const y = typeof expectedY === 'number'
        ? Math.max(0, expectedY)
        : Math.max(0, window.pageYOffset || document.documentElement.scrollTop || 0);
      lastWindowY = y;
      lastDir = 0;
      accumDelta = 0;
      showNav();
    }

    window.addEventListener('scroll', onWindowScroll, { passive: true });
    document.addEventListener('scroll', onNestedScroll, { passive: true, capture: true });
    window.addEventListener('pageshow', onPageShow);

    return {
      show: showNav,
      hide: hideNav,
      isHidden: function() { return isHidden; },
      resetAndShow: resetAndShow,
      destroy: function() {
        window.removeEventListener('scroll', onWindowScroll, { passive: true });
        document.removeEventListener('scroll', onNestedScroll, { passive: true, capture: true });
        window.removeEventListener('pageshow', onPageShow);
      }
    };
  }

  function updateNavButtons(tab) {
    const nav = document.getElementById('appBottomNav');
    if (!nav) return;
    nav.querySelectorAll('.nav-btn[data-tab]').forEach(btn => {
      const isCurrent = btn.dataset.tab === tab;
      btn.classList.toggle('active', isCurrent);
      btn.setAttribute('aria-selected', isCurrent ? 'true' : 'false');
    });
  }

  function updateNavIndicator(animate) {
    const nav = document.getElementById('appBottomNav');
    const indicator = document.getElementById('navIndicator');
    if (!nav || !indicator) return;

    const activeBtn = nav.querySelector('.nav-btn.active');
    if (!activeBtn) {
      indicator.classList.remove('ready');
      return;
    }

    const btnWidth = activeBtn.offsetWidth;
    if (!btnWidth) return;

    const targetW = Math.min(44, Math.max(28, Math.round(btnWidth * 0.38)));
    const targetX = Math.round(activeBtn.offsetLeft + (btnWidth - targetW) / 2);

    if (!animate) {
      indicator.classList.add('no-animate');
    } else {
      indicator.classList.remove('no-animate');
    }

    indicator.style.width = targetW + 'px';
    indicator.style.transform = 'translate3d(' + targetX + 'px, 0, 0)';
    indicator.classList.add('ready');

    if (!animate) {
      // Force reflow before re-enabling transitions so future switches glide smoothly
      void indicator.offsetWidth;
      indicator.classList.remove('no-animate');
    }
  }

  // ── Prefetch & mount inactive tabs lazily ────────────────────────────────
  function fetchTabHtml(tab) {
    if (tabHtmlCache[tab]) return Promise.resolve(tabHtmlCache[tab]);
    if (tabHtmlPending[tab]) return tabHtmlPending[tab];

    const cfg = MAIN_TABS[tab];
    tabHtmlPending[tab] = fetch(cfg.url, { credentials: 'same-origin' })
      .then(res => {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.text();
      })
      .then(html => {
        tabHtmlCache[tab] = html;
        delete tabHtmlPending[tab];
        return html;
      })
      .catch(err => {
        delete tabHtmlPending[tab];
        throw err;
      });

    return tabHtmlPending[tab];
  }

  function loadScriptOnce(src) {
    if (loadedScripts.has(src)) return Promise.resolve();
    loadedScripts.add(src);
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = () => resolve();
      s.onerror = () => {
        loadedScripts.delete(src);
        reject(new Error('Failed to load ' + src));
      };
      document.body.appendChild(s);
    });
  }

  async function ensureTabMounted(tab) {
    if (mountedTabs.has(tab)) return;
    const cfg = MAIN_TABS[tab];
    const html = await fetchTabHtml(tab);
    if (mountedTabs.has(tab)) return;

    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');
    const view = doc.getElementById('tab-' + tab);
    if (!view) {
      throw new Error('Missing #tab-' + tab + ' in ' + cfg.url);
    }

    view.classList.remove('active', 'tab-enter-from-end', 'tab-enter-from-start', 'tab-enter-fade');
    const adopted = document.adoptNode(view);
    stage.appendChild(adopted);
    mountedTabs.add(tab);

    // Sync language, vector icons, dark mode icon, and theme highlights inside newly mounted view
    if (typeof hydrateIcons === 'function') hydrateIcons(adopted);
    if (typeof applyLang === 'function') applyLang();
    if (typeof updateDarkIcon === 'function') updateDarkIcon();
    if (typeof initTheme === 'function') initTheme();

    await loadScriptOnce(cfg.script);

    // Re-sync after script init (e.g., settings rate UI text)
    if (typeof hydrateIcons === 'function') hydrateIcons(adopted);
    if (typeof applyLang === 'function') applyLang();
    if (typeof updateDarkIcon === 'function') updateDarkIcon();
  }

  function updateDocumentTitle(tab) {
    const cfg = MAIN_TABS[tab];
    if (!cfg) return;
    const lang = typeof getLang === 'function' ? getLang() : 'ar';
    document.title = lang === 'en' ? cfg.titleEn : cfg.titleAr;
  }

  function clearEnterClasses(el) {
    if (!el) return;
    el.classList.remove('tab-enter-from-end', 'tab-enter-from-start', 'tab-enter-fade');
  }

  function runTabActivatedHook(tab, hash) {
    if (tab === 'home') {
      if (typeof window.onHomeTabActive === 'function') {
        window.onHomeTabActive();
      } else {
        if (typeof initDates === 'function') initDates();
        if (typeof renderClasses === 'function') renderClasses();
      }
    } else if (tab === 'settings') {
      if (typeof window.onSettingsTabActive === 'function') {
        window.onSettingsTabActive(hash);
      } else if (typeof initTheme === 'function') {
        initTheme();
      }
    } else if (tab === 'quran') {
      if (typeof window.onQuranTabActive === 'function') {
        window.onQuranTabActive();
      }
    }
  }

  // ── Core smooth tab switch ───────────────────────────────────────────────
  async function navigateToTab(nextTab, hash, options) {
    const opts = options || {};
    const cfg = MAIN_TABS[nextTab];
    if (!cfg) return;

    const cleanHash = hash ? (hash.startsWith('#') ? hash : '#' + hash) : '';

    // On sub-pages (class.html, record.html, etc.), navigate normally to the main tab URL
    if (!isShellEnabled) {
      window.location.href = cfg.url + cleanHash;
      return;
    }

    // Tapping the already active tab: scroll smoothly to top (YouTube behavior)
    if (nextTab === activeTab) {
      if (cleanHash && nextTab === 'settings' && typeof window.handleSettingsHash === 'function') {
        window.handleSettingsHash(cleanHash);
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      return;
    }

    const seq = ++switchSeq;
    const prevTab = activeTab;

    // Immediate visual feedback on the persistent bottom nav (0ms perceived lag)
    updateNavButtons(nextTab);
    updateNavIndicator(true);

    // Save current tab scroll position
    if (prevTab) {
      tabScrollPos[prevTab] = window.pageYOffset || document.documentElement.scrollTop || 0;
    }

    try {
      await ensureTabMounted(nextTab);
    } catch (err) {
      console.warn('[nav] Falling back to full navigation for', nextTab, err);
      window.location.href = cfg.url + cleanHash;
      return;
    }

    // If user rapidly tapped another tab while this one was mounting, abort stale switch
    if (seq !== switchSeq) return;

    const prevView = prevTab ? document.getElementById('tab-' + prevTab) : null;
    const nextView = document.getElementById('tab-' + nextTab);
    if (!nextView) {
      window.location.href = cfg.url + cleanHash;
      return;
    }

    // Close any open overlays/modals from the outgoing tab
    if (prevView) {
      prevView.querySelectorAll('.tt-modal.show, .surah-modal.show, .bk-modal.show, .quran-top-overlay.show, .quran-bottom-overlay.show, .quran-more-menu.show').forEach(m => m.classList.remove('show'));
      if (prevTab === 'quran') {
        if (typeof stopQuranAudio === 'function') stopQuranAudio();
        if (typeof window.onQuranTabInactive === 'function') window.onQuranTabInactive();
      }
      clearEnterClasses(prevView);
      prevView.classList.remove('active');
    }

    // Determine natural directional glide based on tab order & RTL/LTR reading direction
    const prevIdx = TAB_ORDER.indexOf(prevTab);
    const nextIdx = TAB_ORDER.indexOf(nextTab);
    const isRtl = document.documentElement.dir === 'rtl';
    let enterClass = 'tab-enter-fade';
    if (prevIdx !== -1 && nextIdx !== -1 && prevIdx !== nextIdx) {
      const movingForward = nextIdx > prevIdx;
      const enterFromRight = isRtl ? !movingForward : movingForward;
      enterClass = enterFromRight ? 'tab-enter-from-end' : 'tab-enter-from-start';
    }

    activeTab = nextTab;
    document.body.dataset.activeTab = nextTab;

    clearEnterClasses(nextView);
    nextView.classList.add('active', enterClass);

    // Clean up animation class immediately on finish so transform never persists on the tab container
    const cleanup = () => clearEnterClasses(nextView);
    nextView.addEventListener('animationend', cleanup, { once: true });
    setTimeout(cleanup, 280);

    // Update URL without reloading
    if (!opts.fromPopstate) {
      const targetUrl = cfg.url + cleanHash;
      try {
        window.history.pushState({ tab: nextTab, hash: cleanHash }, '', targetUrl);
      } catch (_) {}
    }

    updateDocumentTitle(nextTab);

    // Restore saved scroll position (or top if navigating to a hash)
    const targetScroll = cleanHash ? 0 : (tabScrollPos[nextTab] || 0);
    if (scrollController) {
      scrollController.resetAndShow(targetScroll);
    }
    window.scrollTo({ top: targetScroll, behavior: 'instant' });

    runTabActivatedHook(nextTab, cleanHash);
  }

  function navigateBackFromTab() {
    if (isShellEnabled && activeTab !== 'home') {
      navigateToTab('home');
    } else if (window.history.length > 1) {
      window.history.back();
    } else {
      window.location.href = 'index.html';
    }
  }

  // Expose public helpers
  window.navigateToTab = navigateToTab;
  window.navigateBackFromTab = navigateBackFromTab;
  window.updateNavIndicator = updateNavIndicator;
  window.getActiveTab = function() { return activeTab; };
  window.showBottomNav = function() { if (scrollController) scrollController.resetAndShow(); };

  // ── Mount nav immediately ────────────────────────────────────────────────
  mountBottomNav();

  // Seed initial history state so browser Back/Forward works cleanly
  if (isShellEnabled) {
    try {
      window.history.replaceState(
        { tab: initialTab, hash: window.location.hash || '' },
        '',
        window.location.pathname + window.location.search + window.location.hash
      );
    } catch (_) {}

    window.addEventListener('popstate', function(e) {
      if (typeof window.handleAndroidBackOverlay === 'function' && window.handleAndroidBackOverlay()) {
        return;
      }
      const tabFromState = e.state && e.state.tab;
      const targetTab = (tabFromState && MAIN_TABS[tabFromState])
        ? tabFromState
        : detectTabFromPath(window.location.pathname);

      if (targetTab && MAIN_TABS[targetTab]) {
        navigateToTab(targetTab, window.location.hash || '', { fromPopstate: true });
      }
    });

    // Warm up the other main tabs in the background so first tap is instantaneous
    const prefetchOthers = function() {
      TAB_ORDER.forEach(tab => {
        if (!mountedTabs.has(tab)) {
          fetchTabHtml(tab).catch(() => {});
        }
      });
    };

    if (typeof window.requestIdleCallback === 'function') {
      window.requestIdleCallback(prefetchOthers, { timeout: 1500 });
    } else {
      setTimeout(prefetchOthers, 500);
    }
  }

  // Keep active indicator aligned on resize / orientation change
  let resizeTimer = null;
  window.addEventListener('resize', function() {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function() {
      updateNavIndicator(false);
    }, 60);
  }, { passive: true });
})();
