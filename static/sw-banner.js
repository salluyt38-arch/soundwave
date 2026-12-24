/* SoundWave Adsterra chhota lamba (compact vertical) banner — har page par, free users only.
   Premium/VIP users ko ad bilkul nahi dikhta (script load hi nahi hota).
   Popunder bilkul nahi hai.
   Jab tak Adsterra container me visible ad fill na ho, ADVERTISEMENT label + khaali jagah nahi dikhti. */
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
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
  if (window.__swAdsterraBanner) return;
  window.__swAdsterraBanner = true;

  var style = document.createElement('style');
  style.textContent =
    '.sw-ad-banner{display:none;width:min(300px,calc(100vw - 32px));max-width:300px;margin:18px auto 96px;padding:8px 10px 12px;text-align:center;border-radius:14px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.1);box-sizing:border-box;overflow:hidden}' +
    '.sw-ad-banner.sw-ad-ready{display:block}' +
    '.sw-ad-banner .sw-ad-label{display:block;font:600 10px/1.4 system-ui,sans-serif;letter-spacing:.18em;text-transform:uppercase;opacity:.6;margin-bottom:6px}' +
    '.sw-ad-banner .sw-ad-box{width:100%;min-height:220px;display:flex;flex-direction:column;align-items:center;justify-content:center;overflow:hidden}' +
    '.sw-ad-banner .sw-ad-box iframe,.sw-ad-banner .sw-ad-box img{max-width:100%!important}' +
    '.sw-ad-slide{display:none;position:relative;height:100dvh;scroll-snap-align:start;scroll-snap-stop:always;align-items:center;justify-content:center;background:#0a0a0a}' +
    '.sw-ad-slide.sw-ad-ready{display:flex}' +
    '.sw-ad-slide .sw-ad-banner{display:block;width:min(300px,calc(100vw - 32px));max-width:300px;min-height:260px;margin:0;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.14);border-radius:18px;color:#fff}' +
    '.sw-ad-fixed{display:none;position:fixed;left:50%;transform:translateX(-50%);bottom:calc(8px + env(safe-area-inset-bottom,0px));z-index:9999;width:min(280px,calc(100vw - 24px));max-width:280px;margin:0;background:rgba(10,10,14,.94);border:1px solid rgba(255,255,255,.18);border-radius:12px;color:#fff}' +
    '.sw-ad-fixed.sw-ad-ready{display:block}' +
    '.sw-ad-fixed .sw-ad-box{min-height:120px}' +
    '.sw-ad-close{position:absolute;top:2px;right:4px;min-width:36px;min-height:36px;display:flex;align-items:center;justify-content:center;background:none;border:none;color:inherit;font-size:18px;line-height:1;cursor:pointer;opacity:.8;padding:4px;z-index:2}';
  document.head.appendChild(style);

  function hasVisibleFill(box) {
    if (!box) return false;
    if (box.querySelector('iframe, img, a, ins, div')) {
      var rect = box.getBoundingClientRect();
      if (rect.height >= 24 || box.innerHTML.replace(/<script[\s\S]*?<\/script>/gi, '').trim().length > 0) {
        return true;
      }
    }
    return false;
  }

  function watchFill(box, targetEl) {
    function check() {
      if (hasVisibleFill(box)) {
        targetEl.classList.add('sw-ad-ready');
        return true;
      }
      return false;
    }
    if (check()) return;
    if (window.MutationObserver) {
      var obs = new MutationObserver(function () {
        if (check()) obs.disconnect();
      });
      obs.observe(box, { childList: true, subtree: true, attributes: true });
    }
    var n = 0;
    var iv = setInterval(function () {
      n++;
      if (check() || n > 60) clearInterval(iv);
    }, 500);
  }

  function makeBanner(extraClass, revealTarget) {
    var wrap = document.createElement('section');
    wrap.className = 'sw-ad-banner' + (extraClass ? ' ' + extraClass : '');
    wrap.setAttribute('aria-label', 'Advertisement');
    var label = document.createElement('span');
    label.className = 'sw-ad-label';
    label.textContent = 'Advertisement';
    var box = document.createElement('div');
    box.id = CONTAINER_ID;
    box.className = 'sw-ad-box';
    var s = document.createElement('script');
    s.async = true;
    s.referrerPolicy = 'strict-origin-when-cross-origin';
    s.setAttribute('fetchpriority', 'high');
    s.setAttribute('data-cfasync', 'false');
    s.src = SCRIPT_SRC;
    wrap.appendChild(label);
    wrap.appendChild(box);
    wrap.appendChild(s);
    watchFill(box, revealTarget || wrap);
    return wrap;
  }

  var path = window.location.pathname || '';

  /* Shorts/Reels feed: feed ke andar ek compact lamba ad slide (3rd short ke baad),
     sirf tab dikhta hai jab Adsterra content fill kare. */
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
        slide.appendChild(makeBanner('', slide));
        var ref = cards[Math.min(2, cards.length - 1)];
        feed.insertBefore(slide, ref.nextSibling);
      } else if (tries > 40) {
        clearInterval(timer);
      }
    }, 500);
    return;
  }

  /* Homepage: main-view-scroll ke neeche ek hi compact lamba banner (DOM move nahi hota,
     isliye tab switch karne par ad iframe kabhi break nahi hota). */
  var mainScroll = document.querySelector('.main-view-scroll');
  if (mainScroll) {
    var oldSlot = document.getElementById('adsterraHomeBottom');
    if (oldSlot) oldSlot.remove();
    if (!document.getElementById(CONTAINER_ID)) {
      mainScroll.appendChild(makeBanner(''));
    }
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

  /* Baaki saare pages (services, tools, enhance, poster, khata, budget, games, ...):
     page ke neeche chhota lamba in-flow banner */
  if (document.getElementById(CONTAINER_ID)) return;
  document.body.appendChild(makeBanner(''));
})();
