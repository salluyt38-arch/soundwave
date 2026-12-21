/* SoundWave Adsterra small banner - har page par, free users only.
   Premium/VIP users ko ad bilkul nahi dikhta (script load hi nahi hota).
   Ek hi Native Banner unit hai, isliye ek page par ek chhota banner;
   homepage par wahi banner har tab (Home/Search/Video/Library/...) me
   active tab ke neeche aa jata hai. Koi popunder nahi hai. */
(function () {
  'use strict';
  var CONTAINER_ID = 'container-017dd5d2a1e1720a279b74ead0093fba';
  var SCRIPT_SRC = 'https://bauval.org/21/017dd5d2a1e1720a279b74ead0093fba';

  function isPremiumUser() {
    try {
      var raw = localStorage.getItem('soundwave_subscription_data');
      if (raw) {
        var sub = JSON.parse(raw);
        if (sub && sub.active) return true;
      }
      if (localStorage.getItem('soundwave_vip_active') === 'true') {
        var expiry = localStorage.getItem('soundwave_vip_expiry');
        if (!expiry || new Date(expiry).getTime() > Date.now()) return true;
      }
    } catch (e) {}
    return false;
  }

  if (isPremiumUser()) return;
  if (window.__swAdsterraBanner) return;
  window.__swAdsterraBanner = true;

  var style = document.createElement('style');
  style.textContent =
    '.sw-ad-banner{max-width:468px;margin:24px auto 110px;padding:6px 10px 10px;text-align:center}' +
    '.sw-ad-banner .sw-ad-label{display:block;font:600 10px/1.4 system-ui,sans-serif;letter-spacing:.18em;text-transform:uppercase;opacity:.55;margin-bottom:4px}' +
    '.sw-ad-banner>div{min-height:50px}' +
    '.sw-ad-slide{position:relative;height:100dvh;scroll-snap-align:start;scroll-snap-stop:always;display:flex;align-items:center;justify-content:center;background:#0a0a0a}' +
    '.sw-ad-slide .sw-ad-banner{width:calc(100% - 32px);max-width:420px;margin:0;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.14);border-radius:18px;color:#fff}' +
    '.sw-ad-fixed{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(8px + env(safe-area-inset-bottom,0px));z-index:9999;width:min(320px,calc(100vw - 24px));margin:0;background:rgba(10,10,14,.92);border:1px solid rgba(255,255,255,.18);border-radius:12px;color:#fff}' +
    '.sw-ad-close{position:absolute;top:2px;right:6px;background:none;border:none;color:inherit;font-size:16px;line-height:1;cursor:pointer;opacity:.7;padding:4px}';
  document.head.appendChild(style);

  function makeBanner(extraClass) {
    var wrap = document.createElement('section');
    wrap.className = 'sw-ad-banner' + (extraClass ? ' ' + extraClass : '');
    wrap.setAttribute('aria-label', 'Advertisement');
    var label = document.createElement('span');
    label.className = 'sw-ad-label';
    label.textContent = 'Advertisement';
    var box = document.createElement('div');
    box.id = CONTAINER_ID;
    var s = document.createElement('script');
    s.async = true;
    s.setAttribute('fetchpriority', 'high');
    s.setAttribute('data-cfasync', 'false');
    s.src = SCRIPT_SRC;
    wrap.appendChild(label);
    wrap.appendChild(box);
    wrap.appendChild(s);
    return wrap;
  }

  var path = window.location.pathname || '';

  /* Shorts/Reels feed: feed ke andar ek ad slide (3rd short ke baad) */
  if (/shorts\.html$/.test(path)) {
    var feed = document.getElementById('feed');
    if (!feed) return;
    var tries = 0;
    var timer = setInterval(function () {
      tries++;
      var cards = feed.querySelectorAll('.short');
      if (cards.length >= 3 || (tries > 20 && cards.length >= 1)) {
        clearInterval(timer);
        if (document.getElementById(CONTAINER_ID)) return;
        var slide = document.createElement('div');
        slide.className = 'sw-ad-slide';
        slide.appendChild(makeBanner(''));
        var ref = cards[Math.min(2, cards.length - 1)];
        feed.insertBefore(slide, ref.nextSibling);
      } else if (tries > 40) {
        clearInterval(timer);
      }
    }, 500);
    return;
  }

  /* Homepage: pehle se laga home banner hi har tab me ghumta hai */
  var panels = document.querySelectorAll('.tab-panel');
  var existing = document.getElementById('adsterraHomeBottom');
  if (panels.length && existing) {
    existing.classList.add('sw-ad-banner');
    existing.style.maxWidth = '468px';
    var slots = {};
    panels.forEach(function (panel) {
      var slot = document.createElement('div');
      slot.className = 'sw-ad-slot';
      panel.appendChild(slot);
      slots[panel.id] = slot;
    });
    function placeInActive() {
      var active = document.querySelector('.tab-panel.active');
      if (!active || !slots[active.id]) return;
      if (existing.parentNode !== slots[active.id]) {
        slots[active.id].appendChild(existing);
      }
    }
    placeInActive();
    if (window.MutationObserver) {
      var obs = new MutationObserver(placeInActive);
      panels.forEach(function (panel) {
        obs.observe(panel, { attributes: true, attributeFilter: ['class'] });
      });
    }
    document.addEventListener('click', function () {
      setTimeout(placeInActive, 50);
    }, true);
    return;
  }

  /* Full-screen games: chhota dismissible banner neeche */
  if (/\/games\//.test(path)) {
    var fixed = makeBanner('sw-ad-fixed');
    var close = document.createElement('button');
    close.className = 'sw-ad-close';
    close.type = 'button';
    close.setAttribute('aria-label', 'Close ad');
    close.textContent = '×';
    close.addEventListener('click', function () { fixed.remove(); });
    fixed.appendChild(close);
    document.body.appendChild(fixed);
    return;
  }

  /* Baaki saare pages (services, tools, enhance, poster, khata, ...):
     page ke neeche chhota in-flow banner */
  if (document.getElementById(CONTAINER_ID)) return;
  document.body.appendChild(makeBanner(''));
})();
