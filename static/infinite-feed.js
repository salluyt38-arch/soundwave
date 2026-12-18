/*
 * SoundWave Infinite Scroll Feed
 * Gaane iTunes Search API se list hote hain, lekin play SoundWave backend
 * (/api/search + /api/stream, JioSaavn) se POORA gaana hota hai.
 * Full stream na mile tabhi 30-sec preview fallback chalta hai.
 * Scroll karne par IntersectionObserver auto next page load karta hai.
 */
(function () {
  'use strict';

  var TERMS = ['lofi', 'arijit singh', 'bollywood romantic', 'punjabi hits', 'pop hits 2024', 'sufi romantic', 'hip hop india', 'rock classics'];
  var LIMIT = 25;
  var grid, statusEl, sentinel, chips;
  var termIndex = 0, loading = false, ended = false;
  var cache = null, cursor = 0;
  var seen = {};
  var audio = new Audio();
  var preloadAudio = new Audio();
  preloadAudio.preload = 'auto';
  var preloadedTitle = null;
  var playingCardEl = null;
  var fullStreamCache = {};
  var API_BASE = (/(^|\.)(onrender\.com|pages\.dev)$/.test(location.hostname) || location.hostname === 'localhost' || location.hostname === '127.0.0.1')
    ? '' : 'https://soundwave-5y5z.onrender.com';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function injectCSS() {
    if (document.getElementById('apiFeedStyles')) return;
    var st = document.createElement('style');
    st.id = 'apiFeedStyles';
    st.textContent =
      '#viewportScroll{scroll-behavior:smooth}' +
      '.feed-chips{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0 16px}' +
      '.feed-chip{background:#2a2a2a;color:#fff;border:1px solid #3a3a3a;border-radius:999px;padding:7px 16px;font-size:13px;font-weight:700;cursor:pointer}' +
      '.feed-chip.active{background:#1db954;color:#000;border-color:#1db954}' +
      '.feed-card{background:#181818;border-radius:12px;padding:12px;cursor:pointer;transition:background .2s}' +
      '.feed-card:hover{background:#282828}' +
      '.feed-art{position:relative;border-radius:8px;overflow:hidden}' +
      '.feed-art img{width:100%;aspect-ratio:1;object-fit:cover;display:block}' +
      '.feed-badge{position:absolute;top:8px;left:8px;background:rgba(0,0,0,.75);color:#1db954;font-size:10px;font-weight:800;padding:4px 8px;border-radius:999px}' +
      '.feed-play{position:absolute;right:8px;bottom:8px;width:44px;height:44px;border-radius:50%;background:#1db954;color:#000;border:none;font-size:17px;cursor:pointer;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 14px rgba(0,0,0,.5)}' +
      '.feed-title{color:#fff;font-weight:700;font-size:14px;margin:10px 2px 2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '.feed-artist{color:#a7a7a7;font-size:12px;margin:0 2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '#apiFeedStatus{text-align:center;color:#a7a7a7;padding:18px;font-size:13px}';
    document.head.appendChild(st);
  }

  function bindFeedAudio(el) {
    if (!el || el.dataset.swBound) return;
    el.dataset.swBound = '1';
    el.addEventListener('ended', function () { if (el === audio) playNextCard(); });
    el.addEventListener('error', function () {
      if (el === audio && playingCardEl && el.src) setTimeout(playNextCard, 600);
    });
  }

  function stopPlaying() {
    try { audio.pause(); } catch (e) {}
    if (playingCardEl) {
      var b = playingCardEl.querySelector('.feed-play');
      if (b) b.textContent = '▶';
      playingCardEl = null;
    }
  }

  // Card ke gaane ka POORA stream backend se lao (JioSaavn).
  // Teen koshish: (1) backend search ke pehle 3 result ka stream,
  // (2) seedha title+artist se stream, (3) sirf title se stream.
  // Teeno fail hon tabhi preview fallback chalega aur status me sach dikhega.
  function fetchStream(params) {
    return fetch(API_BASE + '/api/stream?' + params)
      .then(function (r) { if (!r.ok) throw new Error('stream ' + r.status); return r.json(); })
      .then(function (data) {
        if (!data || !data.streamUrl) throw new Error('no streamUrl');
        return data.streamUrl.indexOf('http') === 0 ? data.streamUrl : API_BASE + data.streamUrl;
      });
  }

  function resolveFullStream(title, artist) {
    var key = (title + '|' + artist).toLowerCase();
    if (fullStreamCache[key]) return Promise.resolve(fullStreamCache[key]);
    var q = encodeURIComponent(title + ' ' + artist);
    var viaSearch = fetch(API_BASE + '/api/search?q=' + q + '&limit=5')
      .then(function (r) { if (!r.ok) throw new Error('search ' + r.status); return r.json(); })
      .then(function (data) {
        var hits = (data.results || []).slice(0, 3);
        if (!hits.length) throw new Error('no result');
        var chain = Promise.reject(new Error('start'));
        hits.forEach(function (hit) {
          chain = chain.catch(function () {
            return fetchStream('id=' + encodeURIComponent(hit.id) +
              '&title=' + encodeURIComponent(hit.title || title) +
              '&channel=' + encodeURIComponent(hit.channel || artist));
          });
        });
        return chain;
      });
    return viaSearch
      .catch(function () {
        return fetchStream('id=&title=' + encodeURIComponent(title) +
          '&channel=' + encodeURIComponent(artist));
      })
      .catch(function () {
        return fetchStream('id=&title=' + encodeURIComponent(title) + '&channel=');
      })
      .then(function (src) { fullStreamCache[key] = src; return src; });
  }

  function togglePreview(cardEl, previewUrl) {
    var btn = cardEl.querySelector('.feed-play');
    if (playingCardEl === cardEl && !audio.paused) { stopPlaying(); return; }
    if (playingCardEl === cardEl && audio.src) {
      audio.play().then(function () { if (btn) btn.textContent = '⏸'; }).catch(function () {});
      return;
    }
    stopPlaying();
    playingCardEl = cardEl;
    // Background-safe: agla gaana dusre element me load hai to wahi chalao
    if (preloadedTitle && preloadedTitle === (cardEl.getAttribute('data-title') || '') && preloadAudio.src) {
      var oldAudio = audio;
      audio = preloadAudio;
      preloadAudio = oldAudio;
      preloadedTitle = null;
      bindFeedAudio(audio);
      try { preloadAudio.pause(); preloadAudio.removeAttribute('src'); preloadAudio.load(); } catch (e) {}
      audio.play().then(function () {
        if (btn) btn.textContent = '⏸';
        setStatus('♪ Poora gaana chal raha hai • khatam hote hi agla apne aap chalega…');
        updateFeedMediaSession(cardEl);
        prefetchNextCard(cardEl);
      }).catch(function () { if (btn) btn.textContent = '▶'; });
      return;
    }
    if (btn) btn.textContent = '⏳';
    setStatus('🎵 Poora gaana load ho raha hai…');
    var usedPreview = false;
    resolveFullStream(cardEl.getAttribute('data-title') || '', cardEl.getAttribute('data-artist') || '')
      .catch(function (err) {
        usedPreview = true;
        if (window.console) console.warn('SoundWave feed full stream fail:', err && err.message);
        return previewUrl;
      })
      .then(function (src) {
        if (playingCardEl !== cardEl) return;
        audio.src = src;
        return audio.play();
      })
      .then(function () {
        if (playingCardEl === cardEl && btn) btn.textContent = '⏸';
        setStatus(usedPreview
          ? '⚠️ Poora gaana nahi mila — sirf 30s preview chal raha hai.'
          : '♪ Poora gaana chal raha hai • khatam hote hi agla apne aap chalega…');
        updateFeedMediaSession(cardEl);
        prefetchNextCard(cardEl);
      })
      .catch(function () {
        if (btn) btn.textContent = '▶';
        if (playingCardEl === cardEl) playingCardEl = null;
        setStatus('⚠️ Ye gaana play nahi hua — dusra card try karo.');
      });
  }

  // Background / lock-screen controls + agla gaana pehle se taiyaar rakho,
  // taaki gaana khatam hote hi background me bhi next apne aap chale.
  function updateFeedMediaSession(cardEl) {
    if (!('mediaSession' in navigator) || !cardEl) return;
    try {
      var img = cardEl.querySelector('.feed-art img');
      navigator.mediaSession.metadata = new MediaMetadata({
        title: cardEl.getAttribute('data-title') || 'SoundWave',
        artist: cardEl.getAttribute('data-artist') || 'SoundWave',
        album: 'SoundWave',
        artwork: img && img.src ? [{ src: img.src, sizes: '600x600', type: 'image/jpeg' }] : []
      });
      navigator.mediaSession.playbackState = 'playing';
      navigator.mediaSession.setActionHandler('play', function () { audio.play().catch(function () {}); });
      navigator.mediaSession.setActionHandler('pause', function () { audio.pause(); });
      navigator.mediaSession.setActionHandler('nexttrack', function () { playNextCard(); });
      navigator.mediaSession.setActionHandler('previoustrack', function () { playPrevCard(); });
    } catch (e) {}
  }

  function prefetchNextCard(cardEl) {
    var next = cardEl && cardEl.nextElementSibling;
    if (!next || !next.classList.contains('feed-card')) return;
    var nt = next.getAttribute('data-title') || '';
    resolveFullStream(nt, next.getAttribute('data-artist') || '')
      .then(function (src) {
        preloadedTitle = nt;
        preloadAudio.src = src;
        preloadAudio.load();
      })
      .catch(function () {});
  }

  function playCardEl(cardEl) {
    if (!cardEl) return;
    togglePreview(cardEl, cardEl.getAttribute('data-preview'));
    if (cardEl.scrollIntoView) cardEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function playNextCard() {
    var next = playingCardEl && playingCardEl.nextElementSibling;
    if (next && next.classList.contains('feed-card')) { playCardEl(next); return; }
    // Cards khatam: aur load karo, phir naye pehle card se chalao
    var before = grid ? grid.children.length : 0;
    loadMore();
    setTimeout(function () {
      var card = grid && grid.children[before];
      if (card) playCardEl(card);
      else if (grid && grid.children[0]) playCardEl(grid.children[0]);
    }, 1200);
  }

  function playPrevCard() {
    var prev = playingCardEl && playingCardEl.previousElementSibling;
    if (prev && prev.classList.contains('feed-card')) playCardEl(prev);
  }

  function cardHTML(t) {
    var art = (t.artworkUrl100 || '').replace('100x100bb.jpg', '600x600bb.jpg');
    return '<div class="feed-card" data-preview="' + esc(t.previewUrl) + '" data-title="' + esc(t.trackName) + '" data-artist="' + esc(t.artistName) + '">' +
      '<div class="feed-art"><img loading="lazy" src="' + esc(art) + '" alt="' + esc(t.trackName) + '">' +
      '<span class="feed-badge">FULL SONG</span>' +
      '<button class="feed-play" title="Poora gaana chalao">▶</button></div>' +
      '<div class="feed-title" title="' + esc(t.trackName) + '">' + esc(t.trackName) + '</div>' +
      '<div class="feed-artist" title="' + esc(t.artistName) + '">' + esc(t.artistName) + '</div></div>';
  }

  function setStatus(msg) { if (statusEl) statusEl.textContent = msg; }

  function appendSlice() {
    var slice = cache.slice(cursor, cursor + LIMIT);
    cursor += slice.length;
    var added = 0;
    slice.forEach(function (t) {
      if (seen[t.trackId]) return;
      seen[t.trackId] = true;
      grid.insertAdjacentHTML('beforeend', cardHTML(t));
      added++;
    });
    return added;
  }

  function loadMore() {
    if (loading) return;
    // Cache me gaane baki hain to andar se next page dikhao (no extra API call)
    if (cache && cursor < cache.length) {
      appendSlice();
      setStatus('♪ ' + Object.keys(seen).length + ' gaane loaded • card dabao, poora gaana chalega…');
      return;
    }
    // Cache khatam: next category ka 200-song batch API se lao
    loading = true;
    setStatus('⏳ Loading more songs from API…');
    var term = TERMS[termIndex % TERMS.length];
    var url = 'https://itunes.apple.com/search?term=' + encodeURIComponent(term) +
      '&media=music&entity=song&limit=200&country=IN';
    fetch(url).then(function (r) { return r.json(); }).then(function (data) {
      cache = ((data && data.results) || []).filter(function (t) { return t.previewUrl && t.trackId; });
      cursor = 0;
      loading = false;
      if (!cache.length) {
        termIndex++;
        setStatus('⚠️ Is category me gaane nahi mile — next category try kar raha hoon…');
        loadMore();
        return;
      }
      termIndex++; // cache khatam hone par next category auto-load hogi
      appendSlice();
      setStatus('♪ ' + Object.keys(seen).length + ' gaane loaded • card dabao, poora gaana chalega…');
    }).catch(function () {
      loading = false;
      setStatus('⚠️ API load fail hua — dobara scroll karo ya chip dabao.');
    });
  }

  function resetFeed(newIndex) {
    termIndex = newIndex;
    ended = false; seen = {}; cache = null; cursor = 0;
    stopPlaying();
    grid.innerHTML = '';
    Array.prototype.forEach.call(chips, function (c, i) { c.classList.toggle('active', i === newIndex % chips.length); });
    loadMore();
  }

  function init() {
    grid = document.getElementById('apiFeedGrid');
    statusEl = document.getElementById('apiFeedStatus');
    sentinel = document.getElementById('apiFeedSentinel');
    if (!grid || !sentinel) return;
    injectCSS();
    chips = document.querySelectorAll('.feed-chip');
    Array.prototype.forEach.call(chips, function (chip, i) {
      chip.addEventListener('click', function () { resetFeed(i); });
    });
    grid.addEventListener('click', function (e) {
      var card = e.target.closest ? e.target.closest('.feed-card') : null;
      if (card) togglePreview(card, card.getAttribute('data-preview'));
    });
    bindFeedAudio(audio);

    var rootEl = document.getElementById('viewportScroll');
    if ('IntersectionObserver' in window) {
      var obs = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) { if (en.isIntersecting) loadMore(); });
      }, { root: rootEl || null, rootMargin: '600px' });
      obs.observe(sentinel);
    } else if (rootEl) {
      rootEl.addEventListener('scroll', function () {
        if (rootEl.scrollTop + rootEl.clientHeight > rootEl.scrollHeight - 600) loadMore();
      });
    }
    loadMore();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
