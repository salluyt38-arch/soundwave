# SoundWave — Comprehensive 420-Problem Audit & Remediation Tracker

**Repository:** `salluyt38-arch/soundwave`  
**Live Frontend:** `https://soundwaveapp.pages.dev`  
**Backend:** `https://soundwave-5y5z.onrender.com`  
**Status Legend:** `[FIXED]` = Fixed in current batch | `[OPEN]` = Tracked for upcoming iterations

---

## 1. Ads & Monetization (Adsterra) — Problems #1–#25

1. `[FIXED]` **Adsterra empty space / label-only render (`static/sw-banner.js`):** When Adsterra has no fill or is slow/blocked, `.sw-ad-banner` displayed only the `ADVERTISEMENT` label above an empty 50px–180px void. Hidden by default until `#container-017dd5d2a1e1720a279b74ead0093fba` receives visible DOM content.
2. `[FIXED]` **Wide banner instead of compact long/vertical banner (`static/sw-banner.js`):** `.sw-ad-banner` used `max-width: 468px` (and `1100px` inline in `index.html`), stretching too wide on desktop/mobile instead of a compact vertical-friendly `max-width: 300px`.
3. `[FIXED]` **Duplicate Adsterra script in `index.html` & `sw-banner.js` (`static/index.html`):** `#adsterraHomeBottom` had its own inline `<script>` injecting `bauval.org` while `sw-banner.js` also managed it.
4. `[FIXED]` **Re-parenting live ad iframe across tabs (`static/sw-banner.js`):** Moving `#adsterraHomeBottom` between `.tab-panel`s on tab switch could unload or blank active ad iframes; moved to a single stable `.main-view-scroll` container.
5. `[FIXED]` **CSP blocking Adsterra sub-scripts (`static/_headers`):** `script-src` only listed `https://bauval.org`, blocking dynamic secondary CDN scripts loaded by Adsterra.
6. `[FIXED]` **Shorts ad slide shifting `feed.children` indices (`static/shorts.html`, `static/sw-banner.js`):** Inserting `.sw-ad-slide` into `#feed` shifted `feed.children` indices for tracks >= 3, breaking `.progress` and `setPlayingUI()`.
7. `[FIXED]` **Empty black ad slide in Shorts when unfilled (`static/sw-banner.js`):** `.sw-ad-slide` occupied `100dvh` even before Adsterra filled; now stays `display: none` until filled.
8. `[OPEN]` **No ad refresh on long single-page sessions (`static/sw-banner.js`):** Switching between many tracks/tabs never rotates or refreshes the native ad unit cleanly.
9. `[OPEN]` **Premium state change requires page reload to remove ad (`static/sw-banner.js`):** Activating VIP/Premium in `tabPremium` does not immediately hide an already-rendered `.sw-ad-banner` until reload.
10. `[OPEN]` **Adsterra banner absent on `apex.html` redirect fallback (`static/apex.html`):** Redirects to `photostudio.html`, which has `sw-banner.js`, but slow redirects show a blank screen.
11. `[OPEN]` **Game Zone fixed bottom banner can overlap touch controls on short landscape screens (`static/sw-banner.js`, `static/games/*.html`):** On phones in landscape (<420px height), `.sw-ad-fixed` sits near bottom touch buttons until dismissed.
12. `[OPEN]` **No impression/fill telemetry (`static/sw-banner.js`):** No client-side counter to measure Adsterra fill rate vs timeout rate across mobile carriers.
13. `[OPEN]` **Ad container `min-height: 220px` may cause minor CLS when revealed (`static/sw-banner.js`):** Revealing `.sw-ad-banner` below the fold is safe, but on short pages it can shift footer position.
14. `[OPEN]` **No separate ad slot for `tabLibrary` vs `tabMovies` (`static/sw-banner.js`):** Adsterra single-container unit ID only allows one instance per document.
15. `[FIXED]` **Ad close button (`×`) in `/games/` has 16px font with small hit area (`static/sw-banner.js`):** Needs at least 36x36px touch target for mobile fingers.
16. `[OPEN]` **In-app WebView ad links open inside same WebView (`static/sw-banner.js`, `android/`):** Clicking an ad inside Android WebView should open external browser intent rather than navigating away from SoundWave.
17. `[FIXED]` **Offline mode still attempts to fetch `bauval.org` (`static/sw-banner.js`):** Should skip script injection when `navigator.onLine === false`.
18. `[OPEN]` **Dark/light theme contrast on `.sw-ad-label` (`static/sw-banner.js`):** On light-themed subpages, `rgba(255,255,255,.04)` background blends in.
19. `[OPEN]` **Shorts ad slide lacks a subtle "Skip / Scroll down" hint (`static/sw-banner.js`):** Users on first-time Shorts might pause on the ad slide without realizing they can swipe past.
20. `[FIXED]` **Service Worker `fetch` listener intercepts `bauval.org` (`static/sw.js`):** Should bypass `bauval.org` directly in `sw.js` just like `/api/` and `saavncdn`.
21. `[FIXED]` **No `referrerPolicy` attribute on ad script tag (`static/sw-banner.js`):** Explicit `no-referrer-when-downgrade` or `strict-origin-when-cross-origin` helps ad-network attribution.
22. `[FIXED]` **Khata FAB button (`bottom: 22px`) can overlap bottom banner (`static/khata.html`):** Needs extra bottom margin on `.sw-ad-banner` or `padding-bottom: 120px` on `.wrap`.
23. `[FIXED]` **Budget Planner print stylesheet does not hide `.sw-ad-banner` (`static/budget.html`):** `@media print` should explicitly hide `.sw-ad-banner`.
24. `[OPEN]` **No unit test verifying `isPremiumUser()` across all VIP storage keys (`static/sw-banner.js`):** Both `soundwave_subscription_data` and `soundwave_vip_active` should be unit-tested.
25. `[OPEN]` **Fallback promotional SoundWave VIP card option (`static/sw-banner.js`):** If Adsterra returns zero fill after 15s, optionally show a sleek "Go Ad-Free with SoundWave Premium" promo or stay collapsed.

---

## 2. Shorts / Reels (`static/shorts.html`) — Problems #26–#55

26. `[FIXED]` **Index mismatch when `.sw-ad-slide` is in `#feed` (`static/shorts.html`):** `setPlayingUI()`, `timeupdate`, and `goTo()` used `feed.children[current]`; updated to `.short[data-i="..."]`.
27. `[FIXED]` **`share()` missing `execCommand('copy')` fallback (`static/shorts.html`):** Added textarea copy fallback when `navigator.clipboard` is unavailable/rejected.
28. `[OPEN]` **Category `.chips` bar overflows container width on 390px mobile (`static/shorts.html`):** Horizontal scroll works, but right-edge fade/padding is missing.
29. `[OPEN]` **Deep-link `#track-<id>` from shared URL is not parsed on load (`static/shorts.html`):** Sharing a Short appends `#track-...`, but `load(true)` always starts at index 0.
30. `[OPEN]` **Aggressive SW unregister script in `<head>` runs on every visit (`static/shorts.html`):** Unregistering all Service Workers on `shorts.html` also kills offline PWA caching for `index.html`.
31. `[FIXED]` **Rotating album art animation (`spinSlow`) runs even on low-power / `prefers-reduced-motion` devices (`static/shorts.html`):** Should respect `@media (prefers-reduced-motion: reduce)`.
32. `[OPEN]` **No seek bar / scrubbable progress on Shorts (`static/shorts.html`):** `.progress` is 4px read-only; users cannot scrub forward/backward.
33. `[OPEN]` **No volume / mute toggle button on Shorts rail (`static/shorts.html`):** Users must use hardware volume keys.
34. `[FIXED]` **Auto-skip on error (`setTimeout(..., 600)`) can cascade rapidly if offline (`static/shorts.html`):** Needs consecutive-error cap (e.g. pause after 3 failures).
35. `[OPEN]` **No "Open in Full Player" button on Shorts (`static/shorts.html`):** Users cannot transfer a liked Short into the main `index.html` queue.
36. `[OPEN]` **Liked Shorts (`sw_shorts_liked`) not synced with main `index.html` Liked Songs (`static/shorts.html`, `static/app.js`):** Separate `localStorage` keys.
37. `[OPEN]` **Thumbnail `loading="lazy"` on `.art` can delay visible art on fast swipe (`static/shorts.html`):** Preloading next 2 thumbnails improves perceived speed.
38. `[OPEN]` **Background `.bg` blur (`filter: blur(38px)`) is GPU-heavy on budget Android phones (`static/shorts.html`):** Lowering blur radius or using radial gradient fallback improves 60fps scrolling.
39. `[OPEN]` **No double-tap-to-like gesture on Short card (`static/shorts.html`):** Single tap toggles play/pause; double-tap heart animation is expected in Reels UIs.
40. `[OPEN]` **Header `← Home` link loses active category/play state (`static/shorts.html`):** Navigating back reloads `index.html` fresh.
41. `[OPEN]` **No search input inside Shorts (`static/shorts.html`):** Only 7 fixed `TERMS` chips are available.
42. `[OPEN]` **`preloadAudio` never aborts in-flight fetch on fast category switch (`static/shorts.html`):** Can waste mobile data.
43. `[OPEN]` **iTunes fallback only returns 30s previews (`static/shorts.html`):** Label still says `Poora gaana` on iTunes fallback cards (`cardHTML` line 135).
44. `[OPEN]` **No duration badge on iTunes fallback cards (`static/shorts.html`):** `t.duration` is empty string.
45. `[OPEN]` **MediaSession `artwork` hardcodes `type: 'image/jpeg'` even for PNG/WebP (`static/shorts.html`):** Should omit `type` or infer it.
46. `[FIXED]` **Keyboard `ArrowDown`/`ArrowUp` doesn't `preventDefault()` (`static/shorts.html`):** Can double-scroll on desktop browsers.
47. `[OPEN]` **No "Repeat / Loop Current Short" toggle (`static/shorts.html`):** `ended` always advances to next Short.
48. `[OPEN]` **Toast overlaps bottom `.meta` text on small 320px screens (`static/shorts.html`):** `bottom: 110px` can sit over song title on compact viewports.
49. `[OPEN]` **No error message distinction between Render cold-start (502/503) and offline (`static/shorts.html`):** Cold start could show "Server jag raha hai…".
50. `[OPEN]` **Share button doesn't copy if `navigator.share` throws non-AbortError (`static/shorts.html`):** `.catch(function(){})` silently swallows errors instead of falling back to copy.
51. `[OPEN]` **Accessibility: `.short` cards lack `aria-label` with song title (`static/shorts.html`):** Screen readers only announce generic section.
52. `[OPEN]` **Focus ring missing on `.rail button` and `.chip` (`static/shorts.html`):** Keyboard navigation lacks visible focus indicator.
53. `[OPEN]` **Long song titles > 3 lines can push `.meta` up over `.art` on short screens (`static/shorts.html`):** Needs `-webkit-line-clamp: 2`.
54. `[OPEN]` **No "Add to Playlist" action on Shorts rail (`static/shorts.html`):** Only Like, Share, Next exist.
55. `[OPEN]` **Memory growth on infinite scroll > 100 Shorts (`static/shorts.html`):** All `<section class="short">` nodes stay in DOM indefinitely.

---

## 3. AI Photo Enhance (`static/enhance.html`, `static/photostudio.html`) — Problems #56–#85

56. `[FIXED]` **WASM multi-threading failure without COOP/COEP (`static/enhance.html`):** `numThreads` forced >1 without checking `self.crossOriginIsolated`; fixed to `1` when not isolated.
57. `[FIXED]` **`URL.createObjectURL(f)` memory leak in `loadFile` fallback (`static/enhance.html`):** Added `URL.revokeObjectURL(url)` in `onload`/`onerror`.
58. `[FIXED]` **`target="_blank"` on `aiDlBtn` `blob:` link (`static/enhance.html`):** Removed `target="_blank"` so `download="soundwave-ai-hd.jpg"` triggers direct download.
59. `[OPEN]` **Input image capped at 512px (`var k=Math.min(1,512/Math.max(sourceW,sourceH))`) (`static/enhance.html`):** High-res 12MP photos get downscaled to 512px before 4x upscale (max 2048px).
60. `[OPEN]` **No cancellation button while AI inference is running (`static/enhance.html`):** Users must wait or close tab if tile loop is slow.
61. `[OPEN]` **HuggingFace model download (~4.9 MB) has no timeout or retry button (`static/enhance.html`):** Slow 3G can hang `fetchModel` indefinitely.
62. `[OPEN]` **PNG export option missing (`static/enhance.html`):** Only JPEG 0.92 is exported; lossless PNG option is useful for text/logos.
63. `[OPEN]` **No before/after zoom or pan on mobile (`static/enhance.html`):** Fine facial details are hard to inspect at fit-to-width.
64. `[OPEN]` **Two separate enhance pages (`enhance.html` and `photostudio.html`) (`static/enhance.html`, `static/photostudio.html`):** `photostudio.html` uses Tailwind + backend API, while `enhance.html` uses client-side ONNX; navigation only links `enhance.html`.
65. `[FIXED]` **`photostudio.html` contains `<img>` without `alt` attribute (`static/photostudio.html`):** Fails accessibility checks.
66. `[OPEN]` **`photostudio.html` lacks `<meta name="description">` (`static/photostudio.html`):** Hurts SEO.
67. `[OPEN]` **`enhance.html` `<script>` unregisters Service Worker on every load (`static/enhance.html`):** Same aggressive SW purge as `shorts.html`.
68. `[OPEN]` **HEIC/HEIF files pass `okType` regex but fail `createImageBitmap` in Chrome/Android (`static/enhance.html`):** Needs clearer message for iPhone HEIC photos.
69. `[OPEN]` **No face-enhance toggle or strength slider (`static/enhance.html`):** Single fixed pass only.
70. `[OPEN]` **Before/after divider handle (`⇔`) is 34px (`static/enhance.html`):** Slightly small for thumb dragging on mobile; 44px is ideal.
71. `[OPEN]` **Dragging divider near edges (`0%`/`100%`) doesn't prevent vertical page scroll on iOS (`static/enhance.html`):** `touch-action: none` is on `.stage`, good, but `pointercancel` isn't handled.
72. `[OPEN]` **Large `Float32Array` allocations (`OW*OH*3`) can OOM on 2GB RAM Android WebViews (`static/enhance.html`):** No `try/catch` specific to `RangeError` / OOM.
73. `[OPEN]` **No sample-photo variety (`static/enhance.html`):** Only 1 procedural landscape sample; portrait sample would showcase face restoration better.
74. `[OPEN]` **`resultImg` duplicates the canvas visually below the buttons (`static/enhance.html`):** Adds extra vertical scroll on mobile.
75. `[OPEN]` **No batch enhance support (`static/enhance.html`):** Users can only enhance 1 photo at a time.
76. `[OPEN]` **Backend GPU enhance endpoints in `app_backend.py` are unused by `enhance.html` (`app_backend.py`, `static/enhance.html`):** Dead/disconnected backend capability.
77. `[OPEN]` **NoEXIF metadata preservation note (`static/enhance.html`):** Canvas re-encoding strips GPS/camera EXIF (good for privacy, worth noting).
78. `[OPEN]` **CDN `cdn.jsdelivr.net` single point of failure (`static/enhance.html`):** No fallback CDN (e.g. `unpkg.com`) if jsDelivr is blocked.
79. `[OPEN]` **Cache `soundwave-ai-model-v1` never pruned (`static/enhance.html`):** Stores ~5MB permanently without version cleanup.
80. `[OPEN]` **`aiNote` remains visible after AI finishes (`static/enhance.html`):** Clutters the download area.
81. `[OPEN]` **Share button hidden if `navigator.canShare({files})` is false (`static/enhance.html`):** No fallback share-to-WhatsApp text/toast.
82. `[OPEN]` **Keyboard accessibility missing on divider (`static/enhance.html`):** Left/Right arrow keys don't move the before/after slider.
83. `[OPEN]` **No image dimensions / upscale factor badge on stage (`static/enhance.html`):** Only shown briefly in toast.
84. `[OPEN]` **`photostudio.html` Tailwind CDN script blocks initial render (`static/photostudio.html`):** Uses runtime `cdn.tailwindcss.com`.
85. `[FIXED]` **`apex.html` redirect page has no viewport meta (`static/apex.html`):** Minor mobile rendering quirk during redirect.

---

## 4. Poster Maker & WhatsApp Status Maker (`static/poster.html`, `static/status.html`) — Problems #86–#115

86. `[FIXED]` **`blob:` URL memory leak on photo upload & PNG download (`static/poster.html`):** Added `URL.revokeObjectURL` cleanup.
87. `[FIXED]` **Missing `null` check on `canvas.toBlob` (`static/poster.html`):** Added `toDataURL('image/png')` fallback if `toBlob` returns `null`.
88. `[FIXED]` **`createMediaElementSource(audio)` throws `InvalidStateError` on 2nd video export (`static/status.html`):** Cached `AudioContext`, `MediaElementAudioSourceNode`, and `MediaStreamDestination` per audio element.
89. `[FIXED]` **Double-click on `Preview` or `Status Video Banao` runs two `requestAnimationFrame` loops (`static/status.html`):** Added `recording` guard and `cancelAnimationFrame(rafId)`.
90. `[FIXED]` **No `MediaRecorder` / `captureStream` capability check (`static/status.html`):** Added clear Hindi error message if unsupported.
91. `[FIXED]` **Poster Maker has no `max-width` container on desktop (`static/poster.html`):** Inputs and canvas stretch full 1440px width on desktop.
92. `[OPEN]` **Poster Maker `sw-banner.js` missing? No, present, but `Status` & `Poster` lack Share button (`static/poster.html`, `static/status.html`):** Users must download first instead of direct `navigator.share({files})`.
93. `[OPEN]` **Poster text overflow if `title` has a single long word without spaces (`static/poster.html`):** `wrap()` splits only on `' '`, so a 25-char word overflows canvas edges.
94. `[OPEN]` **Poster `sub` text is not wrapped (`static/poster.html`):** Long subtitle gets clipped on 1080x1080 or 1080x1920.
95. `[OPEN]` **Poster `brand` text at `h-40` can collide with `sub` on short/wide sizes (`static/poster.html`):** Needs dynamic vertical spacing.
96. `[OPEN]` **Poster font choice is hardcoded to `Arial` (`static/poster.html`):** No font selector (Bold, Serif, Hindi/Devanagari-friendly).
97. `[OPEN]` **Poster has no text color picker (`static/poster.html`):** Title is always `#fff`, sub always `#ffe082`.
98. `[OPEN]` **Poster has no sticker/emoji or badge overlay (`static/poster.html`):** Limited to 3 text fields + 1 background photo.
99. `[OPEN]` **Poster `alert('Photo load nahi ho payi')` blocks UI (`static/poster.html`):** Should use non-blocking toast.
100. `[OPEN]` **Poster `label` elements lack `for` attributes (`static/poster.html`):** Screen readers don't associate labels with inputs.
101. `[FIXED]` **Status Maker `canvas` has no `max-width` wrapper for the form on desktop (`static/status.html`):** Form inputs stretch 1440px wide while canvas is 360px.
102. `[FIXED]` **Status Maker `audio` duration shorter than `len` (`15s`/`30s`) stops playing silently (`static/status.html`):** Should loop audio (`audio.loop = true`) if shorter than status duration.
103. `[OPEN]` **Status Maker `start.value` larger than `audio.duration` fails silently (`static/status.html`):** Needs clamp to `audio.duration - 1`.
104. `[OPEN]` **Status Maker `MediaRecorder` `video/mp4` in Chrome Android produces fragmented MP4 that some WhatsApp versions reject (`static/status.html`):** WebM/VP8 or explicit codec check is safer.
105. `[OPEN]` **Status Maker animation is only a slow zoom (`1 + t * 0.02`) (`static/status.html`):** No fade-in, beat pulse, or text slide options.
106. `[OPEN]` **Status Maker `line` wrapping uses `length > 18` instead of `measureText` (`static/status.html`):** Emoji/wide chars wrap unevenly.
107. `[OPEN]` **Status Maker has no Stop/Cancel button during 30s recording (`static/status.html`):** User has to wait full 30s or reload page.
108. `[FIXED]` **Status Maker `audio` keeps playing if user navigates away or switches tabs (`static/status.html`):** Should pause on `visibilitychange` when not recording.
109. `[OPEN]` **No Hindi/English font preload for Canvas in `poster.html` / `status.html`:** System fallback font varies across devices.
110. `[OPEN]` **No localStorage draft save in `poster.html` / `status.html`:** Accidental refresh loses typed text.
111. `[OPEN]` **Poster presets don't include festivals (Diwali, Eid, Holi, Good Morning) (`static/poster.html`):** Only 4 basic presets.
112. `[FIXED]` **Status Maker `start` input has no `min="0"` attribute (`static/status.html`):** Allows negative numbers in UI.
113. `[OPEN]` **Poster `photo` input has no reset button to remove background photo (`static/poster.html`):** Once uploaded, user cannot clear photo without reloading.
114. `[OPEN]` **Status Maker `photo`/`song` inputs have no clear/remove button (`static/status.html`):** Same issue.
115. `[OPEN]` **No `<meta name="theme-color">` on `poster.html` / `status.html`:** Browser address bar stays default light/dark.

---

## 5. Digital Khata (`static/khata.html`) & Budget Planner (`static/budget.html`) — Problems #116–#155

116. `[FIXED]` **Negative opening balance & `NaN` entry amount validation (`static/khata.html`):** Clamped opening balance >= 0 and validated `Number.isFinite(amount) && amount > 0`.
117. `[FIXED]` **Khata `window.open(url, "_blank")` for WhatsApp can be blocked in Android WebView (`static/khata.html`):** Needs `location.href = url` fallback if `window.open` returns `null`.
118. `[FIXED]` **Khata `.fab` (`＋ Graahak Jodo`) overlaps `.sw-ad-banner` at bottom on mobile (`static/khata.html`):** Needs extra bottom padding.
119. `[OPEN]` **Khata voice parser `parseAmount` doesn't handle "dedh sau" (150), "dhai sau" (250), "sadhe" (half) (`static/khata.html`):** Common Hindi spoken amounts fail to parse.
120. `[OPEN]` **Khata `confirm()` native dialogs break dark theme aesthetic (`static/khata.html`):** Should use custom in-page confirmation modal.
121. `[OPEN]` **Khata has no JSON backup/restore import (`static/khata.html`):** Only CSV export exists; users switching phones cannot re-import CSV back into Khata.
122. `[OPEN]` **Khata `localStorage` 5MB quota risk for thousands of entries (`static/khata.html`):** Unlike `budget.html` (which uses IndexedDB), Khata uses `localStorage`.
123. `[OPEN]` **Khata duplicate customer names allowed without warning (`static/khata.html`):** Two "Ramesh" customers are hard to distinguish if mobile is empty.
124. `[OPEN]` **Khata cannot edit an existing customer's name/mobile or edit a past entry (`static/khata.html`):** Must delete and re-add.
125. `[OPEN]` **Khata `csvOne` filename doesn't strip special characters (`/` `\` `:`) (`static/khata.html`):** Only replaces `\s+` with `-`.
126. `[OPEN]` **Khata `newMobile` slices last 10 digits, breaking international numbers (`static/khata.html`):** Assumes Indian 10-digit mobile.
127. `[OPEN]` **Khata `clearBtn` adds a synthetic entry instead of marking settled (`static/khata.html`):** Works, but inflates entry count.
128. `[OPEN]` **Khata `voiceEntry` regex strips "ka/ki/ke/aur" even inside customer/product names (`static/khata.html`):** e.g. "Kala" or "Aurat" safe via `\b`, but "Ka" initials get stripped.
129. `[OPEN]` **Khata has no PDF/print statement view (`static/khata.html`):** Shopkeepers often want printable monthly statement.
130. `[OPEN]` **Khata `due date` / payment reminder schedule missing (`static/khata.html`):** Only manual WhatsApp reminder button exists.
131. `[OPEN]` **Budget Planner `quickAdd()` has no keyboard Enter submit (`static/budget.html`):** Must tap Save button.
132. `[OPEN]` **Budget Planner `addWallet()` allows duplicate wallet names (`static/budget.html`):** Confusing in dropdowns.
133. `[OPEN]` **Budget Planner `transfer` between same wallet (`from === to`) is not blocked (`static/budget.html`):** Allows self-transfer no-op.
134. `[OPEN]` **Budget Planner `IndexedDB` fallback to `localStorage` if IDB fails in private mode (`static/budget.html`):** Check private browsing resilience.
135. `[FIXED]` **Budget Planner `@media print` doesn't hide `.sw-ad-banner` (`static/budget.html`):** Ad banner prints on paper/PDF.
136. `[OPEN]` **Budget Planner charts (`canvas`) don't re-render on window resize (`static/budget.html`):** Rotating phone leaves chart stretched/blurry.
137. `[OPEN]` **Budget Planner has no currency selector (hardcoded `₹`) (`static/budget.html`):** Non-INR users see `₹`.
138. `[OPEN]` **Budget Planner recurring transactions only process on page load (`static/budget.html`):** Background days missed if user doesn't open page, though caught up on next open.
139. `[OPEN]` **Budget Planner `delete` actions lack Undo toast (`static/budget.html`):** Accidental delete is permanent.
140. `[OPEN]` **Budget Planner `<meta name="robots">` & `<link rel="canonical">` present, but lacks `<meta property="og:title">` (`static/budget.html`):** Social previews lack OG tags.
141. `[OPEN]` **Khata & Budget Planner don't share Debt/Udhaar data (`static/khata.html`, `static/budget.html`):** Separate silos.
142. `[OPEN]` **Budget Planner `qDate` doesn't default to today if cleared (`static/budget.html`):** Empty date can sort unpredictably.
143. `[OPEN]` **Budget Planner `export JSON` backup filename lacks date stamp (`static/budget.html`):** Overwrites previous backups.
144. `[OPEN]` **Khata `voiceSheet` `watchdog` 12s timeout doesn't notify user why mic stopped (`static/khata.html`):** Just calls `stop()`.
145. `[OPEN]` **Khata `copyText` creates visible `<textarea>` momentarily (`static/khata.html`):** Should set `position:fixed;opacity:0` like `app.js`.
146. `[OPEN]` **Budget Planner `fSearch` doesn't debounce on large transaction lists (`static/budget.html`):** Re-renders full DOM on every keystroke.
147. `[OPEN]` **Budget Planner `bAmt` allows `0` budget limit (`static/budget.html`):** Division by zero guard needed in progress bar calculation.
148. `[OPEN]` **Khata `detailView` mobile number isn't clickable `tel:` link (`static/khata.html`):** Shopkeepers cannot tap to call directly.
149. `[OPEN]` **Khata `entryAmount` allows >2 decimal places (`static/khata.html`):** `inr()` rounds silently, causing minor discrepancy with raw stored float.
150. `[OPEN]` **Budget Planner `tab` state not persisted in URL hash (`static/budget.html`):** Refreshing always returns to Dashboard.
151. `[OPEN]` **Khata `filter` state not persisted (`static/khata.html`):** Refreshing resets to `all`.
152. `[OPEN]` **Budget Planner dark-only theme (`#000`) has no high-contrast daylight mode (`static/budget.html`):** Bright sunlight readability is low.
153. `[OPEN]` **Khata `detailView` has no "Call" or "SMS" fallback button (`static/khata.html`):** Only WhatsApp.
154. `[OPEN]` **Budget Planner `wOpen` allows negative initial balance without warning (`static/budget.html`):** Can confuse new users.
155. `[OPEN]` **Khata & Budget lack quick link to each other (`static/khata.html`, `static/budget.html`):** Users must go back to Home.

---

## 6. Home, Player, Search & Infinite Feed (`static/index.html`, `static/app.js`, `static/infinite-feed.js`, `static/style.css`) — Problems #156–#215

156. `[FIXED]` **Broken 404 thumbnail URLs on Home & Player fallback (`static/index.html`, `static/app.js`):** `vvN4bA_g3eI` and `K-cJzYptGR8` returned HTTP 404 from `i.ytimg.com`; replaced with valid working image URLs.
157. `[FIXED]` **Empty `src=""` on `#userAvatarImg` & `#profileBigPhoto` (`static/index.html`):** Triggered browser 404/broken-image requests for `index.html`; replaced with 1x1 transparent GIF data URI.
158. `[OPEN]` **Home `.bg-glow` extends to `right=578px` on 390px mobile (`static/style.css`):** Contained by `overflow-x: hidden` on `body`, but should be clipped inside `.sp-app-root`.
159. `[OPEN]` **Home `.sp-card` / `.card-art-box` in horizontal shelf extends past 390px without explicit `overflow-x: auto` wrapper padding (`static/style.css`):** Causes element bounding-box right > 390.
160. `[OPEN]` **Duplicate track IDs in `index.html` (`BddP6PYo2gs`, `sY45iA7PFS8`, `34Na4j8AVgA`, etc.) (`static/index.html`):** 8 duplicate `id="..."` attributes violate HTML spec.
161. `[OPEN]` **Massive `static/index.html` (3,720 lines) & `static/app.js` (6,319 lines) (`static/index.html`, `static/app.js`):** Monolithic files slow initial parse on low-end phones.
162. `[OPEN]` ** massive `static/style.css` (10,573 lines) (`static/style.css`):** Contains legacy/unused rules and repeated overrides.
163. `[OPEN]` **Player `audio` error auto-skip can loop if backend Render instance is sleeping (`static/app.js`):** Cold start takes 20–40s; player should show "Waking server…" instead of skipping 5 songs.
164. `[OPEN]` **Player bar cover image (`#playerCoverImg`) uses Unsplash fallback instead of SoundWave SVG when offline (`static/index.html`):** Offline PWA shows broken Unsplash image.
165. `[OPEN]` **Mini player (`#floatingMiniPlayer`) & bottom bar (`#playerBar`) overlap risk on small viewports (`static/style.css`):** Needs z-index and bottom offset coordination.
166. `[OPEN]` **Full-screen player modal (`#nowPlayingModal`) lacks swipe-down-to-close gesture (`static/app.js`):** Users must tap small close button.
167. `[OPEN]` **Player seek bar (`#seekSlider` / `#modalSeekSlider`) touch target is thin on mobile (`static/style.css`):** Hard to scrub accurately with thumb.
168. `[OPEN]` **Player queue (`#queueDrawerPanel`) sits off-screen at `right: 1780px` when closed (`static/style.css`):** Better to use `visibility: hidden` / `display: none` when closed so screen readers & bounding-box audits don't see off-screen nodes.
169. `[OPEN]` **Home "Quick Picks" & "Trending" sections have hardcoded static songs instead of dynamic API refresh (`static/index.html`):** Always shows same 6–12 songs at top.
170. `[OPEN]` **Infinite Feed (`static/infinite-feed.js`) falls back to 30s iTunes previews when `/api/search` fails (`static/infinite-feed.js`):** Users may think full song is broken when it stops at 30s.
171. `[OPEN]` **Search (`tabSearch`) doesn't show recent search history chips (`static/index.html`, `static/app.js`):** Users have to retype queries.
172. `[OPEN]` **Search voice mic button (`#btnVoiceSearch`) fails silently in WebViews without `SpeechRecognition` (`static/app.js`):** Needs clear toast explaining browser requirement.
173. `[OPEN]` **Header global search (`#globalSearchInput`) and `#searchPageViewInput` can get out of sync (`static/app.js`):** Typing in one doesn't always update the other.
174. `[OPEN]` **Search results have no filter tabs (Songs / Videos / Movies / Artists) (`static/index.html`):** Mixed results only.
175. `[OPEN]` **Search debounce / abort controller missing for rapid typing (`static/app.js`):** Earlier slow `/api/search` response can overwrite newer results.
176. `[OPEN]` **Player lyrics panel (`#lyricsContent`) doesn't auto-scroll or sync (`static/app.js`):** Static text only.
177. `[OPEN]` **Player equalizer / audio visualizer (`<canvas>`) runs `requestAnimationFrame` even when tab is hidden (`static/app.js`):** Drains battery in background.
178. `[OPEN]` **Player sleep timer UI missing or buried (`static/index.html`):** Popular music app feature.
179. `[OPEN]` **Player playback speed control (0.5x–2x) missing for podcasts/long mixes (`static/index.html`):** Only 1x playback.
180. `[OPEN]` **Home hero banner ("SoundWave by Sallu") takes excessive vertical space on 667px iPhone SE (`static/style.css`):** Pushes playable songs below fold.
181. `[OPEN]` **Card play hover overlay (`.card-play-hover`) is redundant on touch devices (`static/style.css`):** Can intercept first tap on iOS Safari.
182. `[OPEN]` **305 inline `onclick=` attributes across HTML files (`static/*.html`):** Violates clean separation and blocks strict CSP `script-src` without `'unsafe-inline'`.
183. `[OPEN]` **73 `.innerHTML` assignments in JS (`static/*.js`):** Any unescaped API field risks DOM XSS if `escapeHtml()` is missed.
184. `[OPEN]` **41 `localStorage` calls without unified quota/corruption wrapper (`static/*.js`):** Some places lack `try/catch`.
185. `[OPEN]` **12 `console.log` statements left in production JS (`static/*.js`):** Clutters browser console.
186. `[OPEN]` **Google Fonts (`Plus Jakarta Sans`, `Outfit`) external stylesheet blocks render if slow (`static/index.html`):** Should use `display=swap` + preconnect.
187. `[OPEN]` **`unrecognized feature: 'web-share'` & `'allowfullscreen'` console warnings (`static/index.html`):** Iframe `allow` attributes trigger browser warnings.
188. `[OPEN]` **No skeleton loading shimmer on Home feed before iTunes/API resolves (`static/index.html`):** Shows plain text `Loading songs…`.
189. `[OPEN]` **No "Pull to refresh" on mobile Home tab (`static/app.js`):** Users must reload page.
190. `[OPEN]` **Volume slider hidden/useless on iOS Safari (`static/app.js`):** iOS ignores `audio.volume` JS writes.
191. `[OPEN]` **Keyboard shortcuts (`Space`, `ArrowRight`, `M`) fire when typing inside `<textarea>` in modals (`static/app.js`):** Need `INPUT`/`TEXTAREA`/`SELECT` tag guard everywhere.
192. `[OPEN]` **Crossfade between tracks not implemented (`static/app.js`):** Hard cut between songs.
193. `[OPEN]` **Offline downloaded/cached songs indicator missing (`static/app.js`):** Users can't tell what plays offline.
194. `[OPEN]` **Playlist creation modal (`#createPlaylistModal`) doesn't validate duplicate playlist names (`static/app.js`):** Allows multiple identical playlists.
195. `[OPEN]` **No drag-to-reorder in Queue drawer (`static/app.js`):** Queue order is fixed.
196. `[OPEN]` **Song duration formatting (`0:00`) flickers `NaN:NaN` briefly on stream switch (`static/app.js`):** Needs `Number.isFinite(duration)` guard.
197. `[OPEN]` **Background audio notification artwork can fail if URL is relative (`static/app.js`):** `MediaMetadata` needs absolute URLs.
198. `[FIXED]` **iTunes feed (`static/infinite-feed.js`) loads `limit=200` on initial page load (`static/infinite-feed.js`):** Heavy JSON payload on slow mobile connections; `limit=40` + pagination is faster.
199. `[OPEN]` **Home category chips (`#feedChips`) don't remember last selected genre (`static/infinite-feed.js`):** Resets to `Lo-Fi` on every reload.
200. `[OPEN]` **Clicking a song while already playing doesn't show loading spinner on that card (`static/app.js`):** No immediate per-card feedback during `/api/stream` resolution.
201. `[OPEN]` **AI DJ (`tabAiDj`) voice loop can conflict with browser media playback focus (`static/app.js`):** Ducking audio volume while listening is missing.
202. `[OPEN]` **AI DJ prompt chips (`Honey Singh Millionaire`, `Shubh`) work, but custom mood input has no loading state (`static/app.js`):** Appears frozen briefly.
203. `[OPEN]` **App Store (`tabAppStore`) embeds external/local tool pages in `#appstoreViewerIframe` (`static/index.html`):** Some tools double-load `sw-banner.js` inside iframe.
204. `[OPEN]` **Browser (`tabBrowser`) still exists in DOM (`#tabBrowser`) even though removed from nav (`static/index.html`):** Dead HTML/JS weight (~100KB).
205. `[OPEN]` **`firebase-config.js` and `supabase-config.js` both loaded (`static/index.html`):** Redundant auth/sync backends increase bundle size.
206. `[OPEN]` **No global offline banner when internet disconnects (`static/app.js`):** API calls fail silently or show generic error.
207. `[OPEN]` **Font sizes < 12px on several mobile badges (`static/style.css`):** Hard to read on high-DPI phones.
208. `[OPEN]` **No "Clear Cache / Force Update" button in Profile modal (`static/index.html`):** Helpful when PWA updates.
209. `[OPEN]` **Hero section CTA buttons wrap awkwardly on 320px–360px screens (`static/style.css`):** Need `flex-wrap: wrap` with uniform gap.
210. `[OPEN]` **Trending cards lack explicit `aria-label` or `role="button"` (`static/index.html`):** `<div>` clickables aren't keyboard-focusable.
211. `[OPEN]` **No `prefers-color-scheme` or reduced-motion support in `style.css` (`static/style.css`):** Rotating cyan-emerald rim-light border runs continuously.
212. `[OPEN]` **Rotating rim-light CSS animation causes continuous GPU repaint (`static/style.css`):** Increases battery drain on mobile.
213. `[FIXED]` **DMCA modal email (`copyright@soundwave.app`) is hardcoded non-clickable text (`static/index.html`):** Should be `mailto:` link.
214. `[OPEN]` **Update APK modal (`#inappUpdateModal`) shows Render URL even on iOS/Desktop (`static/app.js`):** Should only target Android.
215. `[OPEN]` **No automated E2E test for audio playback state transitions (`tests/`):** Verified manually only.

---

## 7. Library, Movies, Sports, Premium, Sidebar & Copy — Problems #216–#275

216. `[FIXED]` **Library broken 404 artist bubble images (`TaubaTauba`, `Millionaire`, `Cheques`, `Diljit`) (`static/index.html`):** Replaced with valid working images.
217. `[FIXED]` **Movies broken 404 poster (`K-cJzYptGR8`) (`static/index.html`):** Replaced with valid movie poster fallback.
218. `[FIXED]` **Sports sidebar button (`#sideNavSports`) unbound & didn't filter Sports (`static/app.js`):** Bound `sideNavSports` and auto-selected Sports filter in `tabVideo`.
219. `[FIXED]` **Copy link failures in WebView/HTTP (`static/app.js`):** Added `.catch(fallback)` with `document.execCommand('copy')` for both `copyTextToClipboard` and video share.
220. `[OPEN]` **Library "Recently Played" & "Favorites" don't update live while `tabLibrary` is open (`static/app.js`):** Requires switching away and back.
221. `[OPEN]` **Library "Liked Songs" table rows lack Play/Queue context menu on mobile (`static/index.html`):** Only tap-to-play.
222. `[OPEN]` **Library "Create Playlist" button is easy to miss on mobile (`static/index.html`):** Buried below liked list.
223. `[OPEN]` **Library artist bubbles (`data-artist`) trigger search tab instead of dedicated artist view (`static/app.js`):** Basic search fallback.
224. `[OPEN]` **Library has no "Export / Import Playlists" JSON option (`static/app.js`):** Local playlists lost on browser clear.
225. `[OPEN]` **Movies tab (`tabMovies`) hardcoded spotlight poster (`tmdb.org`) can fail in regions blocking TMDB (`static/index.html`):** Needs `onerror` fallback.
226. `[OPEN]` **Movies tab (`loadMovies`) depends on external scraping/Render backend (`static/app.js`, `app_backend.py`):** Slow on Render cold start.
227. `[OPEN]` **Movies modal (`#movieDetailModal`) cast images lack `loading="lazy"` in some paths (`static/app.js`):** Adds network load.
228. `[OPEN]` **Movies embeds (YouTube trailers) show "Video unavailable" if embed-restricted (`static/index.html`):** No fallback message/link.
229. `[OPEN]` **Movies search/filter bar lacks genre chips (Action, Comedy, South Dubbed, Sci-Fi) (`static/index.html`):** Only basic search/category.
230. `[OPEN]` **Sports (`sideNavSports`) goes to YouTube Sports videos instead of linking directly to Live Cricket (`cricket.html`) (`static/app.js`):** Users looking for live scores expect `cricket.html` too.
231. `[OPEN]` **Sports page (`cricket.html`) mobile horizontal overflow `394/390` (`static/cricket.html`):** Fixed `html, body` overflow, but header flex items should also wrap (`flex-wrap`).
232. `[OPEN]` **Cricket (`cricket.html`) relies on simulated/static match data when live API is unavailable (`static/cricket.html`):** Should clearly badge "Demo / Cached Score" vs "Live".
233. `[OPEN]` **Premium (`tabPremium`) VIP activation uses client-side `localStorage` without server receipt verification (`static/app.js`):** Can be bypassed via DevTools.
234. `[OPEN]` **Premium (`tabPremium`) Cashfree payment form-action in `_headers` allows sandbox & prod (`static/_headers`):** Ensure prod keys/webhook validation on backend.
235. `[OPEN]` **Premium (`tabPremium`) plan cards stack tall on mobile without comparison table (`static/index.html`):** Hard to compare Free vs Pro vs VIP.
236. `[OPEN]` **Premium badge in topbar (`#btnTopPremium`) still says "Upgrade" even if user has active VIP (`static/app.js`):** Should show "👑 VIP Active".
237. `[OPEN]` **Sidebar (`#appSidebar`) on mobile has 19+ items causing long vertical scroll (`static/index.html`):** Should group Tools/Services into collapsible section.
238. `[FIXED]` **Sidebar (`#appSidebar`) desktop collapse state (`sidebar-collapsed`) not saved in `localStorage` (`static/app.js`):** Resets on page reload.
239. `[OPEN]` **Sidebar active highlight doesn't mark external `.html` pages when returning (`static/app.js`):** Always highlights `Home`.
240. `[OPEN]` **Sidebar mobile drawer backdrop (`#sidebarBackdrop`) doesn't trap focus (`static/app.js`):** Tab key can focus elements behind drawer.
241. `[OPEN]` **Sidebar swipe-to-open / swipe-to-close gesture missing on mobile (`static/app.js`):** Must tap hamburger icon.
242. `[OPEN]` **Copy buttons across tools (`tools.html`, `dictionary.html`, `currency.html`) lack unified toast feedback (`static/*.html`):** Inconsistent UX.
243. `[OPEN]` **Copy action in `index.html` (`btnCopyUpdateLink`) copies APK URL even on desktop (`static/app.js`):** Should mention Android APK.
244. `[OPEN]` **No "Copy Song Name & Artist" or "Copy Share Link" in main audio player modal (`static/index.html`, `static/app.js`):** Only video theater had copy link.
245. `[OPEN]` **Mobile bottom nav (`9 items` mentioned in git history) vs sidebar drawer (`static/index.html`):** Verify bottom nav items don't crowd on 320px–360px phones.
246. `[OPEN]` **3 `target="_blank"` links in `index.html` & `health.html` missing `rel="noopener noreferrer"` (`static/index.html`, `static/health.html`):** Minor tabnabbing/performance issue.
247. `[OPEN]` **Topbar history Back/Forward buttons (`#btnHistoryBack`, `#btnHistoryForward`) only track tabs, not sub-views (`static/app.js`):** Library sub-views aren't in history stack.
248. `[FIXED]` **Profile modal (`#userProfileModal`) "Go Premium" button doesn't close modal before switching tab (`static/app.js`):** Modal can stay open over `tabPremium`.
249. `[OPEN]` **Curated playlists in sidebar (`#curatedPlaylists`) use static `data-query` strings (`static/index.html`):** Some queries include outdated "2024" year.
250. `[OPEN]` **No "Recently Visited Tools" shortcut in sidebar (`static/index.html`):** Users have to scroll past all services.
251. `[OPEN]` **Hindi/Hinglish copy inconsistency across pages (`static/*.html`):** `index.html` is mostly English while `shorts.html`/`enhance.html`/`khata.html` are Hinglish.
252. `[OPEN]` **Typography: some Hinglish strings use mixed capitalization (`OWNER: SALLU`, `AI HD Karo`) (`static/shorts.html`, `static/enhance.html`):** Minor polish needed.
253. `[OPEN]` **No "Report Broken Song / Link" button (`static/index.html`):** Users cannot flag dead streams.
254. `[OPEN]` **Footer copyright year & version badge missing on standalone tool pages (`static/*.html`):** Hard to tell which build is live.
255. `[OPEN]` **Share URL `?v=<id>` in `app.js` doesn't auto-play shared track on `index.html` load for all IDs (`static/app.js`):** Needs deep-link handler verification.
256. `[OPEN]` **Library "Followed Artists" section has no Follow/Unfollow toggle (`static/index.html`):** Static 8 artists only.
257. `[OPEN]` **Movies "Watch Now" opens trailer/search instead of full playback indicator (`static/app.js`):** Misleading button text if only trailer is available.
258. `[OPEN]` **Premium FAQ accordion missing (`static/index.html`):** Users don't know if VIP works across devices.
259. `[OPEN]` **Sidebar `Services` icons use raw emojis with inconsistent baseline alignment (`static/index.html`):** SVG icons or fixed-width spans align cleaner.
260. `[OPEN]` **Copy-to-clipboard doesn't trim trailing whitespace on some inputs (`static/*.html`):** Minor UX quirk.
261. `[OPEN]` **No "Copy Lyrics" button in Lyrics tab (`static/index.html`):** Users often want to copy lyrics.
262. `[OPEN]` **Sports tab doesn't have Football/Kabaddi live scores (`static/cricket.html`):** Cricket-only currently.
263. `[OPEN]` **Sidebar close button (`#sidebarCloseBtn`) overlaps brand logo on 320px screens (`static/style.css`):** Needs tighter padding.
264. `[FIXED]` **Tab switching doesn't scroll `.main-view-scroll` back to top (`static/app.js`):** Switching from scrolled Home to Search leaves Search scrolled down.
265. `[FIXED]` **No keyboard shortcut (`/` or `Ctrl+K`) to focus Search (`static/app.js`):** Standard desktop web app expectation.
266. `[FIXED]` **Profile modal shows `user@example.com` placeholder briefly before auth loads (`static/index.html`):** Should show `Guest User`.
267. `[OPEN]` **Movies tab doesn't cache last fetched list in `sessionStorage` (`static/app.js`):** Re-fetches on reload.
268. `[OPEN]` **Library "Liked Songs" count badge (`#sideLikedBadge`) can desync if liked from Home card (`static/app.js`):** Needs unified event emitter.
269. `[OPEN]` **Topbar login button & profile badge flicker on initial load (`static/app.js`):** Auth state resolves asynchronously.
270. `[OPEN]` **No "Clear History" button for Recently Played (`static/index.html`):** Privacy feature missing.
271. `[OPEN]` **Shorts link in sidebar uses `?v=4` cache-buster (`static/index.html`):** Static cache-buster becomes stale over time.
272. `[OPEN]` **Enhance link in sidebar uses `?v=4` cache-buster (`static/index.html`):** Same issue.
273. `[OPEN]` **No tooltip/popover on collapsed desktop sidebar icons on touch tablets (`static/style.css`):** `:hover` tooltips stick on iPad.
274. `[OPEN]` **No "About / Legal / Privacy Policy" dedicated page (`static/`):** Only DMCA modal in `index.html`.
275. `[OPEN]` **Copy feedback toast duration (2–3s) too short for screen readers (`static/app.js`):** Needs `role="status"` + `aria-live="polite"`.

---

## 8. Game Zone 49 & Standalone Tools (`static/games.html`, `static/games/*`, `static/*.html`) — Problems #276–#335

276. `[FIXED]` **JS Syntax Error in `tools.html` (`static/tools.html`):** Missing backticks on template literals at lines 298–299 (`${measuredPing} ms`) broke the entire Speed Test / PDF / Tools script.
277. `[FIXED]` **JS ReferenceError in `recipes.html` (`static/recipes.html`):** `let currentActiveList` was declared after `renderRecipes()` call, crashing Recipes page on load.
278. `[FIXED]` **Mobile horizontal overflow on `cricket.html` (`394/390`), `weather.html` (`643/390`), `tools.html` (`405/390`), `dictionary.html` (`411/390`), `health.html` (`392/390`), `recipes.html` (`407/390`):** Added `html, body { overflow-x: hidden; max-width: 100vw; }`.
279. `[FIXED]` **Duplicate ID `#lvlInfo` in `static/games/turbo-race.html`:** Two elements share `id="lvlInfo"`.
280. `[OPEN]` **Game Zone 49 title says "49 games", but `GAMES` array in `games.html` only lists 7 items (3 Originals + 4 Collections) (`static/games.html`):** Misleading count vs actual cards rendered.
281. `[OPEN]` **External game collections (`moeketsims`, `sausi-7`, `TMHSDigital`, `dmoliveira`) may fail `iframe` loading due to CSP/X-Frame-Options (`static/games.html`):** Users see blank frame until clicking "Naye tab me khelo".
282. `[OPEN]` **External games cannot receive SoundWave `#touchUI` synthetic keyboard events (`static/games.html`):** Cross-origin browser restriction.
283. `[OPEN]` **`games/city-drive.html`, `arena-fps.html`, `turbo-race.html` lack `<meta name="description">` (`static/games/*.html`):** Missing SEO tags.
284. `[OPEN]` **3D Three.js/Canvas games don't pause automatically when `.sw-ad-fixed` close or tab switches (`static/games/*.html`):** Keeps running `requestAnimationFrame` in background.
285. `[OPEN]` **No high-score persistence leaderboard across Game Zone 49 (`static/games.html`):** Scores stay isolated per game.
286. `[OPEN]` **17 HTML pages missing `<meta name="description">` (`static/*.html`):** `cricket`, `currency`, `dictionary`, `finance`, `fitness`, `health`, `photostudio`, `pincode`, `recipes`, `sarkari`, `tools`, `trains`, `weather`, `apex`, and 3 `games/*.html`.
287. `[FIXED]` **`tools.html` has `<img>` without `alt` attribute (`static/tools.html`):** Fails accessibility check.
288. `[OPEN]` **`weather.html` flex header (`643px` wide on 390px phone) needs responsive `flex-wrap` (`static/weather.html`):** Currently clipped by `overflow-x: hidden`.
289. `[OPEN]` **`health.html` nav tabs (`#tab-firstaid`, `#tab-emergency`) overflow 390px (`static/health.html`):** Need `overflow-x: auto` on the `.nav-tabs` container itself.
290. `[OPEN]` **`dictionary.html` header flex row (`411/390`) needs `flex-wrap: wrap` (`static/dictionary.html`):** Currently clipped by `overflow-x: hidden`.
291. `[OPEN]` **`recipes.html` header flex row (`407/390`) needs `flex-wrap: wrap` (`static/recipes.html`):** Currently clipped by `overflow-x: hidden`.
292. `[OPEN]` **`tools.html` header flex row (`405/390`) needs `flex-wrap: wrap` (`static/tools.html`):** Currently clipped by `overflow-x: hidden`.
293. `[OPEN]` **`cricket.html` header flex row (`394/390`) needs `flex-wrap: wrap` (`static/cricket.html`):** Currently clipped by `overflow-x: hidden`.
294. `[OPEN]` **All 14 Tailwind tool pages load runtime `cdn.tailwindcss.com` JIT compiler (`static/*.html`):** ~300KB JS parse + flash of unstyled content on slow mobile.
295. `[OPEN]` **Standalone tool pages lack shared navigation bar back to other tools (`static/*.html`):** Only `← Home` link exists.
296. `[OPEN]` **`trains.html` live train status depends on external/backend API availability (`static/trains.html`):** Needs clear fallback state.
297. `[OPEN]` **`currency.html` exchange rates fallback if API rate-limited (`static/currency.html`):** Needs "Last updated" timestamp.
298. `[OPEN]` **`pincode.html` search lacks recent pincodes history (`static/pincode.html`):** Useful for repeat lookups.
299. `[OPEN]` **`sarkari.html` job links can become stale (`static/sarkari.html`):** Needs last-verified date or live feed.
300. `[OPEN]` **`islamic.html` & `sanatan.html` audio/prayer timings offline fallback (`static/islamic.html`, `static/sanatan.html`):** Should cache last fetched timings.
301. `[OPEN]` **`finance.html` EMI/SIP calculator lacks PDF/share summary (`static/finance.html`):** Users want to share EMI breakdown.
302. `[OPEN]` **`fitness.html` BMI/workout timer lacks sound chime (`static/fitness.html`):** Visual-only timer.
303. `[FIXED]` **`games.html` search doesn't match `note` text, only `name + category + group` (`static/games.html`):** Searching "touch" or "3D" misses descriptions.
304. `[FIXED]` **`games.html` `#touchUI` joystick (`#joy`) doesn't reset stick to center on `pointercancel` (`static/games.html`):** Stick can get stuck if notification interrupts touch.
305. `[OPEN]` **`games/arena-fps.html` mobile sensitivity slider missing (`static/games/arena-fps.html`):** Fixed aim speed.
306. `[OPEN]` **`games/city-drive.html` brake/reverse button placement on left vs right (`static/games/city-drive.html`):** No left-handed layout toggle.
307. `[OPEN]` **`games/turbo-race.html` lap counter & minimap contrast on bright sky (`static/games/turbo-race.html`):** Needs dark pill backdrop.
308. `[FIXED]` **No PWA `shortcuts` in `manifest.json` for Shorts, Enhance, Khata, Budget (`static/manifest.json`):** Android long-press app shortcuts missing.
309. `[OPEN]` **Service Worker `sw.js` does not precache `offline.html` (`static/sw.js`):** Completely offline first-load shows browser dinosaur.
310. `[OPEN]` **`robots.txt` & `sitemap.xml` don't list all 25+ tool HTML pages (`static/sitemap.xml`):** Only main pages listed.
311. `[OPEN]` **Some tool pages (`weather.html`, `cricket.html`) don't include `manifest.json` link (`static/*.html`):** Cannot install standalone.
312. `[OPEN]` **Font consistency: Tailwind pages use Inter/System while `index.html` uses Plus Jakarta Sans (`static/*.html`):** Minor visual mismatch.
313. `[OPEN]` **No dark/light toggle on tool pages (`static/*.html`):** Forced dark mode only.
314. `[OPEN]` **`tools.html` Speed Test is simulated (`targetSpeed`) rather than real download benchmark (`static/tools.html`):** Should label "Estimated / Simulated" or fetch real test chunk.
315. `[OPEN]` **`tools.html` PDF generator uses `window.open` `printWin` which popup blockers block on mobile (`static/tools.html`):** Should fall back to inline print or Blob download.
316. `[OPEN]` **`recipes.html` `window.event` usage in `setFilter()` (`static/recipes.html`):** `window.event` is deprecated and fails if called programmatically without click event.
317. `[OPEN]` **`health.html` emergency numbers should be clickable `tel:108` / `tel:112` links (`static/health.html`):** Faster in real emergencies.
318. `[OPEN]` **`dictionary.html` pronunciation audio fallback if SpeechSynthesis unavailable (`static/dictionary.html`):** Needs toast notice.
319. `[OPEN]` **No unified `soundwave-theme.css` shared across standalone tools (`static/`):** Each HTML file duplicates CSS reset and toast styles.
320. `[OPEN]` **No automated link-checker in CI for all `href=` across `static/*.html` (`tests/`):** Dead links can slip in.
321. `[OPEN]` **`static/video_cache/` & `static/*.zip` files committed inside `static/` (`static/`):** Large `.zip` archives (`Bawarchi-Recipe-Finder.zip`, `soundwave-app.zip`, `soundwave.apk`, etc.) bloat Cloudflare Pages deployment size (25MB/file limit risk!).
322. `[OPEN]` **`static/style.css.backup_20261210` untracked backup file in `static/` (`static/`):** Clutters repo.
323. `[OPEN]` **`static/Bawarchi-Recipe-Finder.zip` & 13 other zip files in `static/` (`static/`):** Unnecessary if web pages are served directly.
324. `[OPEN]` **`games.html` `ActiveGroup` filter chips include `Open World`, `RPG`, `Survival`, `Adventure`, `Arcade`, `Sports`, `Simulation` that currently have 0 items (`static/games.html`):** Clicking them always shows empty state.
325. `[OPEN]` **`games.html` `Play` button for external repos doesn't warn about data usage (`static/games.html`):** Some external 3D games download 10–30MB.
326. `[FIXED]` **`poster.html` & `status.html` lack `<link rel="icon" href="icon.svg">` (`static/poster.html`, `static/status.html`):** Missing favicon.
327. `[FIXED]` **`khata.html` & `budget.html` lack `<link rel="icon" href="icon.svg">` (`static/khata.html`, `static/budget.html`):** Missing favicon.
328. `[FIXED]` **`enhance.html` lacks `<link rel="icon" href="icon.svg">` (`static/enhance.html`):** Missing favicon.
329. `[OPEN]` **`tools.html` image-to-PDF doesn't revoke `URL.createObjectURL` (`static/tools.html`):** Minor memory leak.
330. `[OPEN]` **`currency.html` offline mode doesn't show last cached rate (`static/currency.html`):** Fails if offline.
331. `[OPEN]` **`weather.html` geolocation permission denied fallback UX (`static/weather.html`):** Should focus city search input automatically.
332. `[OPEN]` **`sarkari.html` search filter case-sensitivity/trimming check (`static/sarkari.html`):** Minor UX polish.
333. `[OPEN]` **`islamic.html` Qibla/Compass requires HTTPS + `DeviceOrientationEvent.requestPermission()` on iOS (`static/islamic.html`):** Verify iOS 13+ permission prompt button.
334. `[OPEN]` **`sanatan.html` audio bhajan player doesn't pause when switching bhajans (`static/sanatan.html`):** Verify single-audio lock.
335. `[FIXED]` **`games.html` `aria-modal="true"` missing on `#player` dialog (`static/games.html`):** Accessibility improvement.

---

## 9. Backend, Proxy, Security & Performance (`server.py`, `app_backend.py`, `functions/api/[[path]].js`, `static/_headers`) — Problems #336–#390

336. `[OPEN]` **Render free tier cold-start latency (30–50s) (`functions/api/[[path]].js`, `server.py`):** First `/api/search` or `/api/stream` after inactivity times out on mobile if client timeout is short.
337. `[FIXED]` **Cloudflare Pages Function `/api/*` proxy has no `AbortSignal.timeout` (`functions/api/[[path]].js`):** Hanging Render request can hold worker open until Cloudflare 524/1101 error.
338. `[FIXED]` **Cloudflare Pages Function forwards `POST` body blindly without max size check (`functions/api/[[path]].js`):** Should enforce reasonable payload cap.
339. `[OPEN]` **`server.py` and `app_backend.py` duplicate routing/backend logic (`server.py`, `app_backend.py`):** Maintenance burden across two large Python server files.
340. `[OPEN]` **Rate limiting in memory only (`app_backend.py` / `server.py`):** Resets on restart and doesn't share across workers.
341. `[OPEN]` **YouTube `yt-dlp` / `youtube-search-python` scraping breaks when YouTube rotates signatures (`app_backend.py`):** Needs regular dependency updates & JioSaavn-first fallback.
342. `[OPEN]` **Stream proxy caching headers (`Cache-Control`) missing on `/api/search` (`server.py`):** Identical search queries hit upstream repeatedly.
343. `[OPEN]` **CORS allowlist should be verified against `soundwave.duckdns.org` and `soundwaveapp.pages.dev` (`server.py`, `app_backend.py`):** Ensure custom domain works seamlessly.
344. `[OPEN]` **`_headers` CSP includes `'unsafe-inline'` and `'unsafe-eval'` (`static/_headers`):** Needed for legacy inline scripts/Tailwind CDN, but weakens XSS defense.
345. `[OPEN]` **`_headers` `script-src https:` is broad (`static/_headers`):** Needed for Adsterra dynamic CDNs, but should be narrowed if Adsterra domains are static.
346. `[FIXED]` **No `/api/health` lightweight ping on `index.html` load (`static/app.js`):** Waking Render early on page load reduces first-play latency!
347. `[OPEN]` **Large `static/app.js` (250KB+) is unminified and not gzip/brotli-split (`static/app.js`):** Slows mobile 3G parse.
348. `[OPEN]` **Large `static/style.css` (200KB+) is unminified (`static/style.css`):** Slows render-blocking CSS parse.
349. `[OPEN]` **Render-blocking `<script>` tags in `<head>` (`firebase-config.js`, `supabase-config.js`, `permissions-manager.js`) (`static/index.html`):** Should use `defer`.
350. `[FIXED]` **No `preconnect` hints for `soundwave-5y5z.onrender.com`, `itunes.apple.com`, `i.ytimg.com` (`static/index.html`):** Adds DNS/TLS handshake delay.
351. `[OPEN]` **34+ Markdown audit/report files in repo root (`PROJECT_AUDIT.md`, etc.) (`/`):** Clutters root directory.
352. `[OPEN]` **`uploads/` and `outputs/` directories in repo (`/`):** Should be gitignored and ephemeral.
353. `[FIXED]` **Dockerfile & `render.yaml` healthcheck path alignment (`Dockerfile`, `render.yaml`):** Verify `/api/health` returns 200 without heavy imports.
354. `[OPEN]` **No structured JSON logging in `server.py` (`server.py`):** Hard to debug production 500s on Render.
355. `[OPEN]` **`check_vegamovies.py` / movie scraper resilience (`check_vegamovies.py`, `app_backend.py`):** External movie sites change HTML structure frequently.
356. `[OPEN]` **`hadith_engine.py` & `weather_engine.py` lack unit tests (`hadith_engine.py`, `weather_engine.py`):** Unverified edge cases.
357. `[OPEN]` **`firestore_cache.py` credentials handling (`firestore_cache.py`):** Ensure graceful no-op when env vars are absent.
358. `[OPEN]` **`requirements.txt` lacks pinned exact versions for some ML/audio libs (`requirements.txt`):** Risk of breaking builds on Render.
359. `[OPEN]` **No `Content-Security-Policy` frame-ancestors check on `/games/*.html` (`static/_headers`):** `SAMEORIGIN` is good for `games.html` iframe.
360. `[FIXED]` **Service Worker `sw.js` deletes ALL caches on `activate` (`static/sw.js`):** Including `soundwave-ai-model-v1` (Real-ESRGAN 5MB model cache from `enhance.html`)! Users have to re-download the AI model every time SW updates!
361. `[OPEN]` **Duplicate `app.py` vs `server.py` vs `app_backend.py` entrypoints (`app.py`, `server.py`, `app_backend.py`):** Confusing which is authoritative for Render vs local.
362. `[OPEN]` **`_redirects` rules should be audited for SPA/404 handling (`static/_redirects`):** Ensure unknown routes don't mask `/api/*`.
363. `[OPEN]` **No HTTP `429` friendly retry UI in frontend (`static/app.js`):** Rate-limited users see generic error.
364. `[OPEN]` **Audio `/api/stream` URLs from JioSaavn/YouTube expire after a few hours (`static/app.js`):** Cached `streamUrl` in queue can 403 later if paused overnight.
365. `[OPEN]` **No `Range` header forwarding check in `/api/stream` proxy (`server.py`):** Seeking in proxied audio fails if `Range` / `206 Partial Content` isn't supported.
366. `[OPEN]` **Admin endpoints guard (`app_backend.py`):** Ensure admin token is required via env var with no default fallback.
367. `[OPEN]` **No automated `ruff` / `flake8` / `pytest` workflow in `.github/workflows` (`/`):** Syntax regressions aren't caught on PRs.
368. `[OPEN]` **Large binary `.apk` (`static/soundwave.apk`) inside `static/` (`static/`):** Exceeding Cloudflare Pages 25 MiB per-file limit will fail `pages` deploy if APK grows!
369. `[OPEN]` **No `integrity` (SRI) hashes on CDN scripts (`cdn.jsdelivr.net`, `unpkg.com`) (`static/*.html`):** Supply-chain hardening opportunity.
370. `[OPEN]` **SVG `icon.svg` is reused for all sizes in `manifest.json` (`static/manifest.json`):** Android adaptive icons / iOS `apple-touch-icon` prefer PNGs (192x192, 512x512).
371. `[FIXED]` **No `robots` `noindex` on redirect-only `apex.html` (`static/apex.html`):** Search engines might index redirect stub.
372. `[OPEN]` **No Brotli/gzip precompression check (`/`):** Handled by Cloudflare edge, but local `server.py` serves uncompressed.
373. `[OPEN]` **`gpu_infrastructure/` has heavy PIL/PyTorch imports (`gpu_infrastructure/`):** Ensure Render web process doesn't OOM importing unused GPU modules.
374. `[OPEN]` **No timeout on `fetch()` calls in `app.js` (`static/app.js`):** Hanging requests never reject cleanly.
375. `[OPEN]` **WebSocket / SSE live updates not used for AI DJ (`static/app.js`):** Uses polling/one-shot fetch.
376. `[OPEN]` **No `AbortController` on `infinite-feed.js` genre chip switch (`static/infinite-feed.js`):** Rapid chip clicks can interleave cards from previous genre.
377. `[FIXED]` **No `Cache-Control: no-store` on `sw.js` in `_headers` (`static/_headers`):** Browsers may cache `sw.js` up to 24h.
378. `[OPEN]` **No `X-XSS-Protection` / `Permissions-Policy` tuning for non-mic pages (`static/_headers`):** Global policy grants mic/cam to all pages.
379. `[FIXED]` **No `manifest.json` `id` or `scope` field (`static/manifest.json`):** Recommended for stable PWA install identity.
380. `[OPEN]` **Backend `yt-dlp` cache directory (`/tmp`) grows unbounded on long-lived containers (`app_backend.py`):** Needs periodic cleanup.
381. `[OPEN]` **No `404.html` custom page in `static/` (`static/`):** Broken URLs fall back to root or generic 404.
382. `[OPEN]` **No `error` boundary / global `window.onerror` telemetry (`static/app.js`):** Silent JS crashes in user browsers go unreported.
383. `[OPEN]` **No `ResizeObserver` cleanup on component teardown (`static/app.js`):** Minor memory overhead.
384. `[OPEN]` **Audio `crossOrigin="anonymous"` missing when connecting Web Audio visualizer (`static/app.js`):** Can taint analyzer on CORS-enabled streams.
385. `[OPEN]` **No `loading="eager"` + `fetchpriority="high"` on above-the-fold hero artwork (`static/index.html`):** Delays LCP.
386. `[OPEN]` **Missing `width` and `height` attributes on `<img loading="lazy">` cards (`static/index.html`):** Causes minor layout shift while images load.
387. `[FIXED]` **No `rel="preconnect"` for `bauval.org` (`static/index.html`):** Slightly delays Adsterra script fetch.
388. `[FIXED]` **No `aria-current="page"` on active sidebar nav button (`static/app.js`):** Screen readers only see visual `.active` class.
389. `[OPEN]` **Contrast ratio of `#7d7a70` muted text on `#050505` / `#141416` (`static/style.css`):** Borderline WCAG AA (< 4.5:1) on small labels.
390. `[OPEN]` **Focus-visible outline suppressed or subtle on dark buttons (`static/style.css`):** Keyboard-only users lose cursor position.

---

## 10. Android Native Wrapper, Accessibility & UX Polish (`android/`, `static/`) — Problems #391–#420

391. `[FIXED]` **Untracked `.gradle-home/`, `android-sdk/`, `android/.gradle/`, `android/app/build/` in repo working tree (`android/`):** Risk of accidentally committing build artifacts; verify `.gitignore`.
392. `[OPEN]` **`MainActivity.java` WebView `onShowFileChooser` compatibility across Android 10–15 (`android/`):** Verify photo upload in `enhance.html`, `poster.html`, `status.html` on scoped storage.
393. `[OPEN]` **`MainActivity.java` Blob/Data URL download bridge (`android/`):** Standard WebView `DownloadListener` fails on `blob:` URLs unless intercepted via JS bridge (`enhance.html`, `poster.html`, `khata.html`).
394. `[OPEN]` **`PlaybackService.java` notification channel & Android 14+ `foregroundServiceType="mediaPlayback"` (`android/`):** Verify no `ForegroundServiceStartNotAllowedException` on Android 14/15.
395. `[OPEN]` **Android WebView `SpeechRecognition` unavailable in many OEM WebViews (`static/khata.html`, `static/app.js`):** Voice entry must rely on native bridge or keyboard mic fallback.
396. `[OPEN]` **Android hardware Back button inside WebView (`android/MainActivity.java`):** Should close open modals/drawers or switch to Home tab instead of immediately exiting app.
397. `[OPEN]` **Android status bar / navigation bar edge-to-edge padding (`env(safe-area-inset-*)`) (`static/*.html`):** Tool pages (`poster.html`, `status.html`, `budget.html`) don't apply `safe-area-inset-top`.
398. `[OPEN]` **Android WebView `localStorage` persistence (`domStorageEnabled`) (`android/MainActivity.java`):** Must remain enabled for Khata/Budget/VIP state.
399. `[OPEN]` **Android WebView external links (`wa.me`, `tel:`, `mailto:`, Adsterra click) (`android/MainActivity.java`):** `shouldOverrideUrlLoading` must launch external `Intent.ACTION_VIEW` for non-SoundWave domains.
400. `[OPEN]` **Android WebView media autoplay (`setMediaPlaybackRequiresUserGesture(false)`) (`android/MainActivity.java`):** Required for seamless Shorts & queue auto-advance.
401. `[OPEN]` **In-app APK update checker (`#inappUpdateModal`) compares version strings naively (`static/app.js`):** Ensure semantic version comparison.
402. `[OPEN]` **No pinch-zoom disable / enable distinction (`static/index.html`):** Accessibility guidelines recommend allowing zoom (`user-scalable=yes`).
403. `[OPEN]` **Touch targets < 44x44px on mini-icon buttons (`.del` in Khata, `.sw-ad-close`, `.modal-close-btn`) (`static/*.html`):** Hard to tap accurately on phones.
404. `[OPEN]` **Color-only status indicators (`🔴`/`🟢`) in Khata without text-only screen-reader context (`static/khata.html`):** Good that text labels exist nearby, but `aria-label` on buttons helps.
405. `[OPEN]` **Form `<input>` missing `enterkeyhint` (`search`, `next`, `done`) (`static/*.html`):** Mobile soft keyboards show generic Return key.
406. `[OPEN]` **Number inputs (`type="number"`) allow `e`, `+`, `-` in Chrome (`static/khata.html`, `static/budget.html`):** Needs input sanitization.
407. `[OPEN]` **Horizontal chip strips (`.chips`, `.feed-chips`, `.yt-chips`) lack mouse-wheel / arrow-scroll buttons on desktop (`static/*.html`):** Desktop users without trackpad can't easily scroll overflowing chips.
408. `[OPEN]` **No empty-state illustration/action in `tabSearch` before typing (`static/index.html`):** Shows blank area until query entered.
409. `[OPEN]` **No "Clear Search" `×` button inside `#globalSearchInput` / `#searchPageViewInput` (`static/index.html`):** Must backspace manually.
410. `[OPEN]` **Poster & Status Maker `<canvas>` preview doesn't show safe-zone guides for WhatsApp/Instagram crop (`static/poster.html`, `static/status.html`):** Text near edges can be cropped by UI overlays.
411. `[OPEN]` **Shorts `IntersectionObserver` threshold `0.6` can miss rapid flick-scrolls on 120Hz phones (`static/shorts.html`):** Adding `scrollend` listener improves reliability.
412. `[FIXED]` **Shorts audio element doesn't release focus on `pagehide` (`static/shorts.html`):** Can keep playing briefly on iOS Safari tab close.
413. `[OPEN]` **Enhance page `beforeCanvas` / `afterCanvas` don't show loading placeholder if sample photo is clicked twice (`static/enhance.html`):** Instant, but `newBtn` reset should scroll to top.
414. `[OPEN]` **Budget Planner `delete` buttons in `walletList` / `catList` don't warn if transactions reference them (`static/budget.html`):** Orphaned category/wallet IDs show as "Unknown".
415. `[OPEN]` **Khata `search` doesn't highlight matched substring (`static/khata.html`):** Minor UX improvement.
416. `[OPEN]` **No onboarding / quick-tour tooltip for first-time SoundWave users (`static/index.html`):** Users may miss Shorts, Enhance, Khata, and Game Zone 49 in the sidebar.
417. `[OPEN]` **No multi-language switcher (English / Hinglish / Hindi) (`static/index.html`):** UI language varies across pages.
418. `[OPEN]` **No automated Lighthouse CI budget check (`/`):** Performance/accessibility regressions aren't gated.
419. `[OPEN]` **No automated Playwright mobile+desktop smoke test suite in repo (`tests/`):** Should run before every deploy.
420. `[OPEN]` **Live site `soundwaveapp.pages.dev` caching vs `sw.js` propagation (`static/sw.js`):** Users with old SW v41 need one reload after v42 deploy to see latest fixes.
