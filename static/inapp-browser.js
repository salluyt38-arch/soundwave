/* ==========================================================================
   SoundWave In-App Browser Engine (inapp-browser.js)
   iframe-based browser (web equivalent of Android WebView) with:
   URL/Google search, back/forward, reload/stop, multiple tabs, private tabs,
   desktop mode, fullscreen, bookmarks, history, tab switcher, home screen.
   Bookmarks/history persist in localStorage; private tabs are never recorded.
   Loaded after app.js; uses window.__swSwitchTab for bottom-nav routing.
   ========================================================================== */
(function () {
    'use strict';

    var STORE_BOOKMARKS = 'swb_bookmarks_v1';
    var STORE_HISTORY = 'swb_history_v1';
    var HISTORY_CAP = 120;
    var BLOCK_HINT_MS = 6000;
    var DESKTOP_W = 1280;
    var DESKTOP_H = 800;

    function $(id) { return document.getElementById(id); }
    function qsa(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
    function esc(s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    }
    function loadJSON(key, fallback) {
        try { var v = JSON.parse(localStorage.getItem(key)); return Array.isArray(v) ? v : fallback; }
        catch (e) { return fallback; }
    }
    function saveJSON(key, val) {
        try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) { /* storage unavailable */ }
    }
    function hostOf(url) {
        try { return new URL(url).hostname.replace(/^www\./, ''); } catch (e) { return url || 'New Tab'; }
    }
    function iconOf(url) {
        var h = hostOf(url).toLowerCase();
        if (h.indexOf('youtube') > -1) return '▶';
        if (h.indexOf('google') > -1) return 'G';
        if (h.indexOf('wikipedia') > -1) return 'W';
        if (h.indexOf('github') > -1) return 'GH';
        if (h.indexOf('amazon') > -1) return 'a';
        if (h.indexOf('x.com') > -1 || h.indexOf('twitter') > -1) return 'X';
        if (h.indexOf('facebook') > -1) return 'f';
        if (h.indexOf('instagram') > -1) return '◎';
        return (h.charAt(0) || '?').toUpperCase();
    }

    /* ---------------- State ---------------- */
    var tabs = [];
    var activeTabId = null;
    var nextTabId = 1;
    var desktopMode = false;

    var rootEl, viewportEl, homeEl, addressInput, backBtn, fwdBtn, reloadBtn,
        reloadIconWrap, tabsBtn, tabCountEl, menuBtn, menuEl, menuDesktopState,
        menuBookmarkState, blockedHint, blockedOpenBtn, loadingBar,
        tabSwitcherEl, tabsGridEl, historyPanelEl, bookmarksPanelEl,
        historyListEl, bookmarksListEl, recentListEl, homeBookmarksListEl;

    function activeTab() {
        for (var i = 0; i < tabs.length; i++) if (tabs[i].id === activeTabId) return tabs[i];
        return null;
    }
    function tabById(id) {
        for (var i = 0; i < tabs.length; i++) if (tabs[i].id === id) return tabs[i];
        return null;
    }

    /* ---------------- URL handling ---------------- */
    function normalizeUrl(input) {
        var s = String(input || '').trim();
        if (!s) return '';
        if (/^(https?:\/\/|about:)/i.test(s)) return s;
        // Looks like a domain (no spaces, contains a dot, valid TLD-ish)
        if (!/\s/.test(s) && /^[\w-]+(\.[\w-]+)+([/?#]\S*)?$/.test(s) && /\.[a-z]{2,}(\/|$|\?|#)/i.test(s)) {
            return 'https://' + s;
        }
        return 'https://www.google.com/search?q=' + encodeURIComponent(s);
    }

    /* ---------------- History / bookmarks stores ---------------- */
    function pushHistory(tab, url) {
        if (tab.isPrivate || !url || url === 'about:blank') return;
        var list = loadJSON(STORE_HISTORY, []);
        list = list.filter(function (h) { return h.url !== url; });
        list.unshift({ url: url, title: tab.title || hostOf(url), time: Date.now() });
        saveJSON(STORE_HISTORY, list.slice(0, HISTORY_CAP));
    }
    function getBookmarks() { return loadJSON(STORE_BOOKMARKS, []); }
    function isBookmarked(url) {
        return getBookmarks().some(function (b) { return b.url === url; });
    }
    function toggleBookmarkCurrent() {
        var t = activeTab();
        if (!t || !t.url) return;
        var list = getBookmarks();
        var i = list.findIndex(function (b) { return b.url === t.url; });
        if (i > -1) list.splice(i, 1);
        else list.unshift({ url: t.url, title: t.title || hostOf(t.url), time: Date.now() });
        saveJSON(STORE_BOOKMARKS, list);
        updateBookmarkMenuState();
        renderHomeLists();
    }
    function updateBookmarkMenuState() {
        var t = activeTab();
        if (menuBookmarkState) menuBookmarkState.textContent = (t && t.url && isBookmarked(t.url)) ? '★ Saved' : '';
    }

    /* ---------------- Tab lifecycle ---------------- */
    function createTab(opts) {
        opts = opts || {};
        var tab = {
            id: nextTabId++,
            url: '',
            title: 'New Tab',
            isPrivate: !!opts.isPrivate,
            iframe: null,
            wrap: null,
            loading: false,
            loadTimer: null,
            stack: []
        };
        var wrap = document.createElement('div');
        wrap.className = 'swb-frame-wrap hidden';
        var iframe = document.createElement('iframe');
        iframe.className = 'swb-frame';
        iframe.setAttribute('title', 'Web page');
        iframe.setAttribute('allow', 'autoplay; encrypted-media; fullscreen; picture-in-picture; camera; microphone; geolocation');
        iframe.setAttribute('allowfullscreen', '');
        iframe.setAttribute('loading', 'eager');
        wrap.appendChild(iframe);
        viewportEl.appendChild(wrap);
        tab.wrap = wrap;
        tab.iframe = iframe;
        bindIframe(tab);
        tabs.push(tab);
        return tab;
    }

    function showHint(tab, sticky) {
        if (!blockedHint || !tab || activeTab() !== tab || !tab.url) return;
        blockedHint.classList.remove('hidden');
        if (tab.hintTimer) { clearTimeout(tab.hintTimer); tab.hintTimer = null; }
        if (!sticky) tab.hintTimer = setTimeout(function () { if (blockedHint) blockedHint.classList.add('hidden'); }, 9000);
    }
    function hideHint(tab) {
        if (tab && tab.hintTimer) { clearTimeout(tab.hintTimer); tab.hintTimer = null; }
        if (blockedHint) blockedHint.classList.add('hidden');
    }

    function bindIframe(tab) {
        tab.iframe.addEventListener('load', function () {
            tab.loading = false;
            if (tab.loadTimer) { clearTimeout(tab.loadTimer); tab.loadTimer = null; }
            var sameOrigin = false;
            try {
                var doc = tab.iframe.contentDocument;
                if (doc) { sameOrigin = true; if (doc.title) tab.title = doc.title; }
                var loc = tab.iframe.contentWindow.location.href;
                if (loc && loc !== 'about:blank') tab.url = loc;
            } catch (e) { /* cross-origin: keep tracked url/title */ }
            if (sameOrigin) hideHint(tab); else showHint(tab);
            if (!tab.url) tab.title = 'New Tab';
            else if (tab.title === 'New Tab') tab.title = hostOf(tab.url);
            if (activeTab() === tab) refreshToolbar();
        });
    }

    function activateTab(id) {
        var t = tabById(id);
        if (!t) return;
        activeTabId = id;
        tabs.forEach(function (tb) {
            tb.wrap.classList.toggle('hidden', tb.id !== id || !tb.url);
        });
        var hasPage = !!t.url;
        if (homeEl) homeEl.classList.toggle('hidden', hasPage);
        if (hasPage) applyDesktopLayout(t);
        refreshToolbar();
        updateTabCount();
    }

    function closeTab(id) {
        var idx = tabs.findIndex(function (t) { return t.id === id; });
        if (idx < 0) return;
        var t = tabs[idx];
        try { t.iframe.src = 'about:blank'; } catch (e) {}
        if (t.loadTimer) clearTimeout(t.loadTimer);
        if (t.wrap.parentNode) t.wrap.parentNode.removeChild(t.wrap);
        tabs.splice(idx, 1);
        if (!tabs.length) {
            var fresh = createTab({});
            activateTab(fresh.id);
            return;
        }
        if (activeTabId === id) {
            var next = tabs[Math.min(idx, tabs.length - 1)];
            activateTab(next.id);
        }
        updateTabCount();
    }

    function newTab(opts) {
        var t = createTab(opts || {});
        activateTab(t.id);
        if (opts && opts.url) navigate(t, opts.url);
        return t;
    }

    /* ---------------- Navigation ---------------- */
    function setLoading(tab, on) {
        tab.loading = on;
        if (activeTab() === tab) {
            if (loadingBar) loadingBar.classList.toggle('hidden', !on);
            if (reloadIconWrap) reloadIconWrap.innerHTML = on
                ? '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>'
                : '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><polyline points="21 3 21 9 15 9"/></svg>';
            reloadBtn.title = on ? 'Stop' : 'Reload';
        }
    }

    function navigate(tab, rawInput, opts) {
        opts = opts || {};
        var url = normalizeUrl(rawInput);
        if (!url) { goHome(tab); return; }
        tab.url = url;
        tab.title = hostOf(url);
        if (!opts.skipStack) {
            if (tab.stack[tab.stack.length - 1] !== url) tab.stack.push(url);
        }
        if (window.SoundWaveNative && typeof window.SoundWaveNative.openBrowser === 'function') {
            // Native Android browser: top-level WebView navigation in
            // BrowserActivity. Sites that send X-Frame-Options / CSP
            // frame-ancestors (Google, YouTube, ...) refuse iframe embedding
            // with net::ERR_BLOCKED_BY_RESPONSE — no WebViewClient setting can
            // override response headers for a subframe. Top-level loads are
            // not framed, so they work. Iframe path below is web-only fallback.
            pushHistory(tab, url);
            try { window.SoundWaveNative.openBrowser(url); } catch (e) {}
            return;
        }
        tab.iframe.src = url;
        setLoading(tab, true);
        if (tab.loadTimer) clearTimeout(tab.loadTimer);
        tab.loadTimer = setTimeout(function () {
            if (activeTab() === tab && tab.url === url) {
                showHint(tab, true);
            }
        }, BLOCK_HINT_MS);
        if (homeEl) homeEl.classList.add('hidden');
        tab.wrap.classList.remove('hidden');
        pushHistory(tab, url);
        if (activeTab() === tab) { refreshToolbar(); applyDesktopLayout(tab); }
        maybePushState();
    }

    function reloadTab(tab) {
        if (!tab || !tab.url) return;
        setLoading(tab, true);
        try {
            tab.iframe.contentWindow.location.reload();
        } catch (e) {
            var u = tab.url;
            tab.iframe.src = 'about:blank';
            setTimeout(function () { tab.iframe.src = u; }, 60);
        }
    }

    function stopLoading(tab) {
        if (!tab) return;
        if (tab.loadTimer) { clearTimeout(tab.loadTimer); tab.loadTimer = null; }
        try { tab.iframe.src = 'about:blank'; } catch (e) {}
        setLoading(tab, false);
    }

    function goBack(tab) {
        if (!tab || !tab.url) return;
        try { tab.iframe.contentWindow.history.back(); } catch (e) {}
        if (tab.stack.length > 1) tab.stack.pop();
        // Address bar resyncs on iframe load when same-origin; otherwise keep last tracked URL.
        if (tab.stack.length && activeTab() === tab) {
            addressInput.value = tab.stack[tab.stack.length - 1];
        }
    }

    function goForward(tab) {
        if (!tab || !tab.url) return;
        try { tab.iframe.contentWindow.history.forward(); } catch (e) {}
    }

    function goHome(tab) {
        if (!tab) return;
        if (tab.loadTimer) { clearTimeout(tab.loadTimer); tab.loadTimer = null; }
        try { tab.iframe.src = 'about:blank'; } catch (e) {}
        tab.url = '';
        tab.title = 'New Tab';
        tab.stack = [];
        setLoading(tab, false);
        if (activeTab() === tab) {
            homeEl.classList.remove('hidden');
            tab.wrap.classList.add('hidden');
            hideHint(tab);
            refreshToolbar();
            renderHomeLists();
        }
    }

    /* ---------------- Toolbar / UI refresh ---------------- */
    function refreshToolbar() {
        var t = activeTab();
        if (!t) return;
        if (document.activeElement !== addressInput) {
            addressInput.value = t.url || '';
        }
        if (backBtn) backBtn.disabled = !t.url;
        if (fwdBtn) fwdBtn.disabled = !t.url;
        setLoading(t, !!t.loading);
        updateBookmarkMenuState();
    }
    function updateTabCount() {
        if (tabCountEl) tabCountEl.textContent = String(tabs.length);
    }

    /* ---------------- Desktop mode ---------------- */
    function applyDesktopLayout(tab) {
        if (!tab || !tab.iframe) return;
        var f = tab.iframe;
        if (desktopMode && tab.url) {
            var wrapW = tab.wrap.clientWidth || viewportEl.clientWidth || 360;
            var scale = wrapW / DESKTOP_W;
            f.style.position = 'absolute';
            f.style.inset = 'auto';
            f.style.top = '0'; f.style.left = '0';
            f.style.width = DESKTOP_W + 'px';
            f.style.height = DESKTOP_H + 'px';
            f.style.transformOrigin = 'top left';
            f.style.transform = 'scale(' + scale + ')';
            tab.wrap.style.height = Math.round(DESKTOP_H * scale) + 'px';
        } else {
            f.style.cssText = '';
            tab.wrap.style.height = '';
        }
    }
    function applyDesktopAll() { tabs.forEach(applyDesktopLayout); }

    /* ---------------- Home rendering ---------------- */
    function rowHtml(item, deletable, kind) {
        return '<button type="button" class="swb-home-row" data-swb-open="' + esc(item.url) + '">' +
            '<span class="swb-shortcut-icon" style="width:38px;height:38px;border-radius:10px;font-size:15px;">' + esc(iconOf(item.url)) + '</span>' +
            '<span class="swb-home-row-main"><span>' + esc(item.title || hostOf(item.url)) + '</span>' +
            '<span class="swb-row-url">' + esc(item.url) + '</span></span>' +
            (deletable ? '<span class="swb-home-row-del" data-swb-del="' + kind + ':' + esc(item.url) + '" title="Remove">✕</span>' : '') +
            '</button>';
    }
    function renderHomeLists() {
        var hist = loadJSON(STORE_HISTORY, []).slice(0, 8);
        var marks = getBookmarks().slice(0, 8);
        if (recentListEl) {
            recentListEl.innerHTML = hist.length
                ? hist.map(function (h) { return rowHtml(h, true, 'history'); }).join('')
                : '<div class="swb-home-empty">No recent websites yet. Browse something!</div>';
        }
        if (homeBookmarksListEl) {
            homeBookmarksListEl.innerHTML = marks.length
                ? marks.map(function (b) { return rowHtml(b, true, 'bookmark'); }).join('')
                : '<div class="swb-home-empty">No bookmarks yet. Use ⋮ → Bookmark this page.</div>';
        }
    }

    /* ---------------- Overlays ---------------- */
    function closeOverlays() {
        [tabSwitcherEl, historyPanelEl, bookmarksPanelEl].forEach(function (el) {
            if (el) el.classList.add('hidden');
        });
    }
    function renderTabSwitcher() {
        if (!tabsGridEl) return;
        tabsGridEl.innerHTML = tabs.map(function (t) {
            var title = t.isPrivate ? 'Private tab' : (t.title || 'New Tab');
            var url = t.url || 'about:blank — New tab';
            return '<div class="swb-tab-card' + (t.id === activeTabId ? ' active' : '') + '" data-swb-switch="' + t.id + '">' +
                '<button type="button" class="swb-tab-card-close" data-swb-close="' + t.id + '" title="Close tab">✕</button>' +
                '<div class="swb-tab-card-title">' + esc(title) + '</div>' +
                '<div class="swb-tab-card-url">' + esc(url) + '</div>' +
                (t.isPrivate ? '<div class="swb-tab-card-private">🕶 Private</div>' : '') +
                '</div>';
        }).join('');
    }
    function renderListPanel(kind) {
        var list = kind === 'history' ? loadJSON(STORE_HISTORY, []) : getBookmarks();
        var el = kind === 'history' ? historyListEl : bookmarksListEl;
        if (!el) return;
        el.innerHTML = list.length
            ? list.map(function (item) {
                return '<div class="swb-list-item">' +
                    '<button type="button" class="swb-list-item-main" data-swb-open="' + esc(item.url) + '">' +
                    '<span>' + esc(item.title || hostOf(item.url)) + '</span>' +
                    '<span class="swb-list-item-url">' + esc(item.url) + '</span></button>' +
                    '<button type="button" class="swb-home-row-del" data-swb-del="' + kind + ':' + esc(item.url) + '" title="Remove">✕</button>' +
                    '</div>';
            }).join('')
            : '<div class="swb-home-empty">' + (kind === 'history' ? 'No browsing history yet.' : 'No bookmarks yet.') + '</div>';
    }
    function openOverlay(el, renderFn) {
        closeOverlays();
        if (renderFn) renderFn();
        if (el) el.classList.remove('hidden');
    }

    /* ---------------- Menu ---------------- */
    function closeMenu() { if (menuEl) menuEl.classList.add('hidden'); }
    function toggleMenu() { if (menuEl) menuEl.classList.toggle('hidden'); }

    function maybePushState() {
        try { history.pushState({ swb: 1 }, ''); } catch (e) {}
    }


    /* ---------------- Shortcuts ---------------- */
    var SHORTCUTS = [
        { name: 'Google', url: 'https://www.google.com', glyph: 'G' },
        { name: 'YouTube', url: 'https://www.youtube.com', glyph: '\u25B6' },
        { name: 'Wikipedia', url: 'https://www.wikipedia.org', glyph: 'W' },
        { name: 'GitHub', url: 'https://github.com', glyph: 'GH' },
        { name: 'X', url: 'https://x.com', glyph: 'X' },
        { name: 'Amazon', url: 'https://www.amazon.in', glyph: 'a' }
    ];

    function renderShortcuts() {
        var wrap = $('swbShortcuts');
        if (!wrap) return;
        wrap.innerHTML = SHORTCUTS.map(function (s) {
            return '<button type="button" class="swb-shortcut" data-url="' + esc(s.url) + '">' +
                '<span class="swb-shortcut-icon">' + esc(s.glyph) + '</span>' +
                '<span>' + esc(s.name) + '</span></button>';
        }).join('');
        wrap.querySelectorAll('.swb-shortcut').forEach(function (b) {
            b.addEventListener('click', function () {
                var t = activeTab();
                if (t) navigate(t, b.getAttribute('data-url'));
            });
        });
    }

    /* ---------------- Init ---------------- */
    function init() {
        rootEl = $('swBrowser');
        if (!rootEl) return;
        viewportEl = $('swbViewport');
        homeEl = $('swbHomeScreen');
        addressInput = $('swbAddress');
        backBtn = $('swbBack');
        fwdBtn = $('swbForward');
        reloadBtn = $('swbReload');
        reloadIconWrap = $('swbReloadIcon');
        tabsBtn = $('swbTabsBtn');
        tabCountEl = $('swbTabCount');
        menuBtn = $('swbMenuBtn');
        menuEl = $('swbMenu');
        menuDesktopState = $('swbDesktopCheck');
        menuBookmarkState = $('swbMenuBookmarkState');
        blockedHint = $('swbHint');
        blockedOpenBtn = $('swbHintOpen');
        loadingBar = $('swbLoadingBar');
        tabSwitcherEl = $('swbTabSwitcher');
        tabsGridEl = $('swbTabsGrid');
        historyPanelEl = $('swbHistoryPanel');
        bookmarksPanelEl = $('swbBookmarksPanel');
        historyListEl = $('swbHistoryList');
        bookmarksListEl = $('swbBookmarksList');
        recentListEl = $('swbRecentList');
        homeBookmarksListEl = $('swbHomeBookmarks');

        // First tab (home)
        var first = createTab({});
        activateTab(first.id);
        renderHomeLists();
        renderShortcuts();

        // Address form
        var form = $('swbForm');
        if (form) form.addEventListener('submit', function (e) {
            e.preventDefault();
            var t = activeTab();
            if (t) navigate(t, addressInput.value);
            addressInput.blur();
        });
        if (addressInput) addressInput.addEventListener('focus', function () { addressInput.select(); });

        if (backBtn) backBtn.addEventListener('click', function () { goBack(activeTab()); });
        if (fwdBtn) fwdBtn.addEventListener('click', function () { goForward(activeTab()); });
        if (reloadBtn) reloadBtn.addEventListener('click', function () {
            var t = activeTab();
            if (!t) return;
            if (t.loading) stopLoading(t); else reloadTab(t);
        });
        var homeBtn = $('swbHomeBtn');
        if (homeBtn) homeBtn.addEventListener('click', function () { goHome(activeTab()); });

        if (tabsBtn) tabsBtn.addEventListener('click', function () {
            openOverlay(tabSwitcherEl, renderTabSwitcher);
        });
        if (menuBtn) menuBtn.addEventListener('click', function (e) {
            e.stopPropagation();
            updateBookmarkMenuState();
            if (menuDesktopState) menuDesktopState.textContent = desktopMode ? 'ON' : '';
            toggleMenu();
        });
        document.addEventListener('click', function (e) {
            if (menuEl && !menuEl.classList.contains('hidden')) {
                if (!menuEl.contains(e.target)) closeMenu();
            }
        });

        // Menu actions
        var actNew = $('swbMenuNewTab');
        var actPriv = $('swbMenuPrivateTab');
        var actDesk = $('swbMenuDesktop');
        var actFs = $('swbMenuFullscreen');
        var actMark = $('swbMenuBookmark');
        var actHist = $('swbMenuHistory');
        var actMarks = $('swbMenuBookmarks');
        var actExt = $('swbMenuExternal');
        var actClear = $('swbMenuClear');
        if (actNew) actNew.addEventListener('click', function () { closeMenu(); newTab({}); });
        if (actPriv) actPriv.addEventListener('click', function () { closeMenu(); newTab({ isPrivate: true }); });
        if (actDesk) actDesk.addEventListener('click', function () {
            desktopMode = !desktopMode;
            if (menuDesktopState) menuDesktopState.textContent = desktopMode ? 'ON' : '';
            applyDesktopAll();
            closeMenu();
        });
        if (actFs) actFs.addEventListener('click', function () {
            closeMenu();
            try {
                if (document.fullscreenElement) document.exitFullscreen();
                else if (rootEl.requestFullscreen) rootEl.requestFullscreen();
            } catch (e) {}
        });
        if (actMark) actMark.addEventListener('click', function () { toggleBookmarkCurrent(); closeMenu(); });
        if (actHist) actHist.addEventListener('click', function () {
            closeMenu();
            openOverlay(historyPanelEl, function () { renderListPanel('history'); });
        });
        if (actMarks) actMarks.addEventListener('click', function () {
            closeMenu();
            openOverlay(bookmarksPanelEl, function () { renderListPanel('bookmark'); });
        });
        if (actExt) actExt.addEventListener('click', function () {
            var t = activeTab();
            if (t && t.url) {
                if (window.SoundWaveNative && window.SoundWaveNative.openBrowser) window.SoundWaveNative.openBrowser(t.url);
                else window.open(t.url, '_blank', 'noopener');
            }
            closeMenu();
        });
        if (actClear) actClear.addEventListener('click', function () {
            saveJSON(STORE_HISTORY, []);
            saveJSON(STORE_BOOKMARKS, []);
            renderHomeLists();
            updateBookmarkMenuState();
            closeMenu();
        });

        if (blockedOpenBtn) blockedOpenBtn.addEventListener('click', function () {
            var t = activeTab();
            if (t && t.url) {
                if (window.SoundWaveNative && window.SoundWaveNative.openBrowser) window.SoundWaveNative.openBrowser(t.url);
                else window.open(t.url, '_blank', 'noopener');
            }
        });

        // Overlay close buttons
        var hintCloseBtn = $('swbHintClose');
        if (hintCloseBtn) hintCloseBtn.addEventListener('click', function () { if (blockedHint) blockedHint.classList.add('hidden'); });
        qsa('[data-swb-close-overlay]').forEach(function (btn) {
            btn.addEventListener('click', closeOverlays);
        });
        var newTabBtn = $('swbSwitcherNewTab');
        if (newTabBtn) newTabBtn.addEventListener('click', function () {
            closeOverlays();
            newTab({});
        });

        // Delegated clicks: open / delete / switch / close tabs
        document.addEventListener('click', function (e) {
            var del = e.target.closest('[data-swb-del]');
            if (del) {
                e.stopPropagation();
                var parts = del.getAttribute('data-swb-del').split(':');
                var kind = parts.shift();
                var url = parts.join(':');
                if (kind === 'history') {
                    saveJSON(STORE_HISTORY, loadJSON(STORE_HISTORY, []).filter(function (h) { return h.url !== url; }));
                } else {
                    saveJSON(STORE_BOOKMARKS, getBookmarks().filter(function (b) { return b.url !== url; }));
                    updateBookmarkMenuState();
                }
                renderHomeLists();
                renderListPanel('history');
                renderListPanel('bookmark');
                return;
            }
            var closeBtn = e.target.closest('[data-swb-close]');
            if (closeBtn) {
                e.stopPropagation();
                closeTab(parseInt(closeBtn.getAttribute('data-swb-close'), 10));
                renderTabSwitcher();
                return;
            }
            var sw = e.target.closest('[data-swb-switch]');
            if (sw) {
                activateTab(parseInt(sw.getAttribute('data-swb-switch'), 10));
                closeOverlays();
                return;
            }
            var open = e.target.closest('[data-swb-open]');
            if (open) {
                var url2 = open.getAttribute('data-swb-open');
                closeOverlays();
                var t = activeTab();
                if (!t || t.url) t = newTab({});
                if (t) navigate(t, url2);
            }
        });

        // Shortcuts (static HTML tiles)
        qsa('.swb-shortcut[data-url]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                var t = activeTab();
                if (!t) t = newTab({});
                navigate(t, btn.getAttribute('data-url'));
            });
        });

        // Re-layout desktop frames on resize
        var resizeTimer = null;
        window.addEventListener('resize', function () {
            if (!desktopMode) return;
            clearTimeout(resizeTimer);
            resizeTimer = setTimeout(applyDesktopAll, 120);
        });

        // Bottom navigation routing (mobile)
        qsa('.mob-tab-btn').forEach(function (btn) {
            btn.addEventListener('click', function () {
                var name = btn.getAttribute('data-tab');
                if (name && typeof window.__swSwitchTab === 'function') {
                    window.__swSwitchTab(name);
                }
            });
        });

        // Web/Android back: while Browser panel is active, go back in page history first.
        window.addEventListener('popstate', function () {
            var panel = $('tabBrowser');
            if (!panel || !panel.classList.contains('active')) return;
            var t = activeTab();
            if (t && t.url) {
                goBack(t);
                setTimeout(maybePushState, 0);
            } else if (typeof window.__swSwitchTab === 'function') {
                window.__swSwitchTab('home');
            }
        });

        updateTabCount();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
