/* ============================================================
   WAVE SCROLLING — YouTube Shorts style vertical feed
   Data source (free, no key): Hugging Face datasets-server API
   Dataset: mxmprhd/youtube-shorts-dataset (1077 public Shorts)
   https://huggingface.co/datasets/mxmprhd/youtube-shorts-dataset
   Fallback IDs: scrapfly/scrapfly-scrapers + ChocoData-com
   GitHub repos se liye gaye sample Shorts.
   ============================================================ */
(function () {
  'use strict';

  var API = 'https://datasets-server.huggingface.co/rows'
    + '?dataset=mxmprhd/youtube-shorts-dataset&config=default&split=train';
  var PAGE = 20;
  var TOTAL = 682; // train split rows (API se verify kiya gaya)

  // GitHub repos se nikale gaye fallback Shorts (API down ho to ye chalenge)
  var FALLBACK = [
    { id: 'rZ2qqtNPSBk', title: 'How to find background requests a website makes', uploader: 'Scrapfly', view_count: 0, like_count: 0, category: 'tech' },
    { id: 'NShimEnXxNg', title: 'How to make good espresso', uploader: 'Tanner Colson', view_count: 25588560, like_count: 1216618, category: 'food' },
    { id: '-6yyP-agq9c', title: 'Lip Tutorial 101: My Paris Fashion Week Lips', uploader: 'Huda Beauty', view_count: 174083, like_count: 4761, category: 'beauty_fashion' },
    { id: '-EBn6efxP40', title: 'Kalamantina in the making', uploader: 'Huda Beauty', view_count: 253612, like_count: 0, category: 'beauty_fashion' },
    { id: '-G3sFkZB9Rs', title: 'LOVE YOU GUYS', uploader: 'Brent Rivera', view_count: 2637682, like_count: 0, category: 'comedy_sketch' }
  ];

  var wrap, statusEl, sentinel, offset, loading, muted, seen, started;
  offset = Math.floor(Math.random() * 200); // har baar alag jagah se start
  loading = false; muted = true; seen = {}; started = false;

  function fmt(n) {
    n = Number(n) || 0;
    if (n >= 1e6) return (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M';
    if (n >= 1e3) return (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'K';
    return String(n);
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function thumb(id) { return 'https://i.ytimg.com/vi/' + id + '/hq720.jpg'; }
  function embedUrl(id) {
    return 'https://www.youtube-nocookie.com/embed/' + id
      + '?autoplay=1&mute=' + (muted ? 1 : 0)
      + '&loop=1&playlist=' + id
      + '&controls=0&playsinline=1&rel=0&modestbranding=1';
  }

  function injectStyles() {
    if (document.getElementById('waveStyles')) return;
    var css = ''
      + '.wave-feed{scroll-snap-type:y mandatory;overflow-y:auto;height:78vh;max-height:760px;'
      + 'max-width:430px;margin:14px auto 6px;border-radius:20px;scrollbar-width:none;background:#000;'
      + 'border:1px solid rgba(255,255,255,.12);position:relative}'
      + '.wave-feed::-webkit-scrollbar{display:none}'
      + '.wave-card{scroll-snap-align:start;scroll-snap-stop:always;height:100%;position:relative;'
      + 'display:flex;align-items:center;justify-content:center;background:#000;overflow:hidden}'
      + '.wave-card img.wave-thumb{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:.92}'
      + '.wave-card iframe{position:absolute;inset:0;width:100%;height:100%;border:0}'
      + '.wave-grad{position:absolute;left:0;right:0;bottom:0;height:45%;pointer-events:none;'
      + 'background:linear-gradient(transparent,rgba(0,0,0,.85))}'
      + '.wave-meta{position:absolute;left:14px;right:74px;bottom:16px;color:#fff;z-index:3}'
      + '.wave-meta .wave-user{font-weight:800;font-size:14px;text-shadow:0 1px 6px #000}'
      + '.wave-meta .wave-title{font-size:13px;line-height:1.35;margin-top:4px;'
      + 'display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}'
      + '.wave-meta .wave-stats{font-size:11px;opacity:.85;margin-top:5px}'
      + '.wave-cat{display:inline-block;margin-top:6px;font-size:10px;font-weight:800;letter-spacing:.4px;'
      + 'padding:3px 9px;border-radius:99px;background:rgba(29,185,84,.22);color:#4ade80;'
      + 'border:1px solid rgba(29,185,84,.4)}'
      + '.wave-actions{position:absolute;right:10px;bottom:70px;display:flex;flex-direction:column;'
      + 'gap:14px;align-items:center;z-index:3}'
      + '.wave-btn{width:44px;height:44px;border-radius:50%;border:1px solid rgba(255,255,255,.35);'
      + 'background:rgba(0,0,0,.45);color:#fff;font-size:18px;cursor:pointer;display:flex;'
      + 'align-items:center;justify-content:center;backdrop-filter:blur(4px)}'
      + '.wave-btn.liked{background:#1db954;border-color:#1db954}'
      + '.wave-btn small{display:block}'
      + '.wave-like-count{font-size:10px;font-weight:800;color:#fff;text-align:center;margin-top:2px;'
      + 'text-shadow:0 1px 4px #000}'
      + '.wave-nav{position:absolute;right:14px;top:12px;z-index:4;display:flex;flex-direction:column;gap:8px}'
      + '.wave-nav button{width:36px;height:36px;border-radius:50%;border:1px solid rgba(255,255,255,.35);'
      + 'background:rgba(0,0,0,.5);color:#fff;font-size:16px;cursor:pointer}'
      + '.wave-status{text-align:center;color:#a7a7a7;font-size:13px;padding:12px 0 4px}'
      + '.wave-empty{height:100%;display:flex;flex-direction:column;gap:10px;align-items:center;'
      + 'justify-content:center;color:#a7a7a7;font-size:14px;padding:20px;text-align:center}';
    var st = document.createElement('style');
    st.id = 'waveStyles'; st.textContent = css;
    document.head.appendChild(st);
  }

  function makeCard(item) {
    var card = document.createElement('div');
    card.className = 'wave-card';
    card.dataset.vid = item.id;
    var likes = Number(item.like_count) || 0;
    card.innerHTML = ''
      + '<img class="wave-thumb" loading="lazy" alt="" src="' + thumb(item.id) + '" '
      + 'onerror="this.onerror=null;this.src=\'https://i.ytimg.com/vi/' + item.id + '/hqdefault.jpg\'">'
      + '<div class="wave-grad"></div>'
      + '<div class="wave-meta">'
      +   '<div class="wave-user">@' + esc(item.uploader || 'creator') + '</div>'
      +   '<div class="wave-title">' + esc(item.title || 'YouTube Short') + '</div>'
      +   '<div class="wave-stats">▶ ' + fmt(item.view_count) + ' views • ❤️ <span class="wl">' + fmt(likes) + '</span></div>'
      +   (item.category ? '<span class="wave-cat">' + esc(String(item.category).replace(/_/g, ' ')) + '</span>' : '')
      + '</div>'
      + '<div class="wave-actions">'
      +   '<div><button type="button" class="wave-btn wave-like" aria-label="Like">♥</button>'
      +   '<div class="wave-like-count">' + fmt(likes) + '</div></div>'
      +   '<a class="wave-btn" style="text-decoration:none" target="_blank" rel="noopener" '
      +     'href="https://www.youtube.com/shorts/' + item.id + '" aria-label="Open on YouTube">↗</a>'
      + '</div>';
    var likeBtn = card.querySelector('.wave-like');
    likeBtn.addEventListener('click', function () {
      var on = likeBtn.classList.toggle('liked');
      var cur = on ? likes + 1 : likes;
      card.querySelector('.wave-like-count').textContent = fmt(cur);
      card.querySelector('.wl').textContent = fmt(cur);
    });
    return card;
  }

  function setPlaying(card, play) {
    var vid = card.dataset.vid;
    var iframe = card.querySelector('iframe');
    if (play) {
      // Infinite-feed ka preview band karo taaki dono awaaz na bajein
      try { if (typeof window.__swStopPreview === 'function') window.__swStopPreview(); } catch (e) {}
      if (!iframe) {
        iframe = document.createElement('iframe');
        iframe.setAttribute('allow', 'autoplay; encrypted-media; picture-in-picture');
        iframe.setAttribute('allowfullscreen', '');
        iframe.src = embedUrl(vid);
        card.insertBefore(iframe, card.firstChild);
        var img = card.querySelector('.wave-thumb');
        if (img) img.style.opacity = '0';
      }
    } else if (iframe) {
      iframe.remove(); // src hatane se video ruk jayegi + bandwidth bachegi
      var img2 = card.querySelector('.wave-thumb');
      if (img2) img2.style.opacity = '.92';
    }
  }

  var playObserver = null; // init() me wrap milne ke baad banega (root sahi set hoga)

  function addItems(rows) {
    var added = 0;
    rows.forEach(function (r) {
      var item = r.row || r;
      if (!item.id || seen[item.id]) return;
      seen[item.id] = 1;
      var card = makeCard(item);
      wrap.insertBefore(card, sentinel);
      if (playObserver) playObserver.observe(card);
      added++;
    });
    return added;
  }

  function loadMore() {
    if (loading) return;
    loading = true;
    if (statusEl) statusEl.textContent = '🌊 Wave shorts load ho rahe hain…';
    if (offset >= TOTAL) { offset = 0; seen = {}; } // endless loop: wapas shuru se
    var url = API + '&offset=' + offset + '&length=' + PAGE;
    fetch(url).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    }).then(function (data) {
      loading = false;
      var rows = (data && data.rows) || [];
      offset += rows.length;
      if (TOTAL && data.num_rows_total) TOTAL = data.num_rows_total;
      var added = addItems(rows);
      if (statusEl) statusEl.textContent = added
        ? '🌊 Neeche scroll karo — ' + Object.keys(seen).length + ' shorts loaded • Source: Open Shorts Dataset (HF/GitHub)'
        : 'Aur shorts nahi mile — thodi der baad phir try karo.';
    }).catch(function (err) {
      loading = false;
      if (!started) { // pehli baar hi API fail -> GitHub fallback shorts
        addItems(FALLBACK.map(function (f) { return { row: f }; }));
        started = true;
      }
      if (statusEl) statusEl.textContent = '⚠️ Live API se load nahi hua (' + err.message + ') — backup shorts chal rahe hain.';
    });
  }

  function scrollByCard(dir) {
    var cards = wrap.querySelectorAll('.wave-card');
    if (!cards.length) return;
    var y = wrap.scrollTop, h = wrap.clientHeight, idx = Math.round(y / h);
    var next = Math.max(0, Math.min(cards.length - 1, idx + dir));
    wrap.scrollTo({ top: next * h, behavior: 'smooth' });
  }

  function init() {
    wrap = document.getElementById('waveFeed');
    statusEl = document.getElementById('waveStatus');
    sentinel = document.getElementById('waveSentinel');
    if (!wrap || !sentinel) return;
    injectStyles();

    if ('IntersectionObserver' in window) {
      playObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.intersectionRatio >= 0.6) setPlaying(en.target, true);
          else setPlaying(en.target, false);
        });
      }, { root: wrap, threshold: [0, 0.6, 1] });
    }

    var nav = document.createElement('div');
    nav.className = 'wave-nav';
    nav.innerHTML = '<button type="button" id="waveUp" aria-label="Previous short">▲</button>'
      + '<button type="button" id="waveDown" aria-label="Next short">▼</button>'
      + '<button type="button" id="waveMute" aria-label="Toggle sound" title="Sound on/off">🔇</button>';
    wrap.parentNode.style.position = 'relative';
    wrap.parentNode.appendChild(nav);
    nav.querySelector('#waveUp').addEventListener('click', function () { scrollByCard(-1); });
    nav.querySelector('#waveDown').addEventListener('click', function () { scrollByCard(1); });
    nav.querySelector('#waveMute').addEventListener('click', function (ev) {
      muted = !muted;
      ev.currentTarget.textContent = muted ? '🔇' : '🔊';
      // chal raha iframe reload karke mute state badlo
      var active = wrap.querySelector('.wave-card iframe');
      if (active) { var src = active.src.replace(/mute=[01]/, 'mute=' + (muted ? 1 : 0)); active.src = src; }
    });

    if ('IntersectionObserver' in window) {
      var sentObs = new IntersectionObserver(function (entries) {
        if (entries[0].isIntersecting) loadMore();
      }, { root: wrap, rootMargin: '600px' });
      sentObs.observe(sentinel);
    } else {
      wrap.addEventListener('scroll', function () {
        if (wrap.scrollTop + wrap.clientHeight >= wrap.scrollHeight - 600) loadMore();
      });
    }
    loadMore();
    started = true;
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
