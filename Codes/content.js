(() => {
  const COLORS = ['#ff3b30', '#ff9500', '#ffd60a', '#34c759', '#0a84ff'];
  const MAX = 5;
  const defName = (i) => `Bookmark ${i + 1}`;
  let bookmarks = Array(MAX).fill(null);
  let overlay = null;
  let toastTimer = null;
  let storageReady = false;
  let storageChangeVersion = 0;

  const normalize = (arr) => Array.from({ length: MAX }, (_, i) => (arr && arr[i]) || null);
  const alive = () => { try { return !!chrome.runtime.id; } catch { return false; } };

  function fmt(sec) {
    sec = Math.max(0, Math.floor(sec));
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    const p = (n) => String(n).padStart(2, '0');
    return h > 0 ? `${h}:${p(m)}:${p(s)}` : `${p(m)}:${p(s)}`;
  }

  function getVideoId() {
    const u = new URL(location.href);
    return u.pathname === '/watch' ? u.searchParams.get('v') : null;
  }
  const getPlayer = () => document.querySelector('#movie_player');
  const getVideo = () => document.querySelector('#movie_player video') || document.querySelector('video');
  function getTitle() {
    const h = document.querySelector('h1.ytd-watch-metadata yt-formatted-string');
    return ((h && h.textContent) || document.title.replace(/ - YouTube$/, '')).trim();
  }

  async function load() {
    const loadVersion = storageChangeVersion;
    try {
      const r = await chrome.storage.local.get('bookmarks');
      if (storageChangeVersion === loadVersion) bookmarks = normalize(r.bookmarks);
    } catch (error) {
      console.error('YouTube Bookmark Marks: could not load bookmarks.', error);
    } finally {
      storageReady = true;
      refreshPlayerUI();
    }
  }
  async function persist() {
    try {
      await chrome.storage.local.set({ bookmarks });
      return true;
    } catch (error) {
      console.error('YouTube Bookmark Marks: could not save bookmarks.', error);
      return false;
    }
  }

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  /* ---------- toast ---------- */
  function toast(msg) {
    const player = getPlayer();
    if (!player) return;
    player.querySelectorAll('.ytbm-toast').forEach((t) => t.remove());
    const t = el('div', 'ytbm-toast', msg);
    player.appendChild(t);
    requestAnimationFrame(() => requestAnimationFrame(() => t.classList.add('in')));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      t.classList.remove('in');
      setTimeout(() => t.remove(), 220);
    }, 2000);
  }

  /* ---------- replace popup ---------- */
  function closeOverlay() {
    if (!overlay) return;
    const o = overlay;
    overlay = null;
    o.classList.remove('in');
    setTimeout(() => o.remove(), 200);
  }

  function openReplace(entry) {
    const player = getPlayer();
    if (!player) return;
    closeOverlay();
    const o = el('div', 'ytbm-overlay');
    const m = el('div', 'ytbm-modal');
    const x = el('button', 'ytbm-close', '\u2715');
    x.setAttribute('aria-label', 'Close');
    x.addEventListener('click', closeOverlay);
    m.append(x, el('div', 'ytbm-title', 'Select bookmark to be replaced:'),
      el('div', 'ytbm-sub', `New mark: ${fmt(entry.time)}`));

    bookmarks.forEach((b, i) => {
      const row = el('button', 'ytbm-row');
      const dot = el('div', 'ytbm-dot');
      dot.style.background = COLORS[i];
      const txt = el('div', 'ytbm-txt');
      txt.append(el('div', '', `${(b && b.name) || defName(i)} | ${fmt(b.time)}`),
        el('span', '', b.title || b.videoId));
      row.append(dot, txt);
      row.addEventListener('click', () => {
        const previous = bookmarks[i];
        bookmarks[i] = entry;
        persist().then((saved) => {
          closeOverlay();
          if (saved) toast('Added to Bookmark!');
          else {
            bookmarks[i] = previous;
            toast('Could not save bookmark.');
          }
        });
      });
      m.appendChild(row);
    });

    o.appendChild(m);
    ['click', 'dblclick', 'mousedown', 'mouseup', 'contextmenu'].forEach((ev) =>
      o.addEventListener(ev, (e) => {
        e.stopPropagation();
        if (ev === 'mousedown' && e.target === o) closeOverlay();
      }));
    player.appendChild(o);
    requestAnimationFrame(() => requestAnimationFrame(() => o.classList.add('in')));
    overlay = o;
  }

  /* ---------- bookmark action ---------- */
  async function onBookmarkClick(e) {
    e.preventDefault();
    e.stopPropagation();
    if (!storageReady) {
      toast('Bookmarks are still loading. Try again.');
      return;
    }
    const v = getVideo(), id = getVideoId();
    if (!v || !id) return;
    const entry = { videoId: id, time: Math.floor(v.currentTime), title: getTitle(), name: '' };
    const empty = bookmarks.findIndex((b) => !b);
    if (empty >= 0) {
      bookmarks[empty] = entry;
      if (await persist()) toast('Added to Bookmark!');
      else {
        bookmarks[empty] = null;
        toast('Could not save bookmark.');
      }
    } else {
      openReplace(entry);
    }
  }

  /* ---------- injected UI ---------- */
  function ensureButton() {
    const controls = document.querySelector('.ytp-chrome-controls');
    let b = controls && controls.querySelector('.ytbm-btn');
    const id = getVideoId();
    if (!id) { if (b) b.remove(); return; }
    if (!controls) return;
    const target = controls.querySelector('.ytp-right-controls') || controls;
    if (!b) {
      b = el('button', 'ytp-button ytbm-btn');
      b.type = 'button';
      b.innerHTML = '<svg viewBox="0 0 24 24"><path d="M6 3h12v18l-6-4.2L6 21z"/></svg>';
      b.addEventListener('click', onBookmarkClick);
      b.addEventListener('dblclick', (e) => e.stopPropagation());
      target.insertBefore(b, target.firstChild);
    } else if (b.parentElement !== target) {
      target.insertBefore(b, target.firstChild);
    }
    const used = bookmarks.filter(Boolean).length;
    const label = `Add bookmark (${used}/${MAX})`;
    if (b.title !== label) { b.title = label; b.setAttribute('aria-label', label); }
    b.classList.toggle('filled', bookmarks.some((x) => x && x.videoId === id));
  }

  function renderMarkers() {
    const bar = document.querySelector('.ytp-progress-bar');
    if (!bar) return;
    const v = getVideo(), id = getVideoId();
    const want = [];
    if (v && id && isFinite(v.duration) && v.duration > 0) {
      bookmarks.forEach((b, i) => {
        if (b && b.videoId === id) want.push([i, Math.min(100, (b.time / v.duration) * 100)]);
      });
    }
    const sig = want.map((w) => w.join(':')).join(',');
    if (bar.dataset.ytbm === sig && bar.querySelectorAll('.ytbm-marker').length === want.length) return;
    bar.querySelectorAll('.ytbm-marker').forEach((m) => m.remove());
    want.forEach(([i, pct]) => {
      const m = el('div', 'ytbm-marker');
      m.style.left = pct + '%';
      m.style.background = COLORS[i];
      bar.appendChild(m);
    });
    bar.dataset.ytbm = sig;
  }

  function refreshPlayerUI() {
    ensureButton();
    renderMarkers();
  }

  const timer = setInterval(() => {
    if (!alive()) return clearInterval(timer);
    refreshPlayerUI();
  }, 700);

  document.addEventListener('yt-navigate-start', closeOverlay);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeOverlay(); });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.bookmarks) {
      storageChangeVersion += 1;
      bookmarks = normalize(changes.bookmarks.newValue);
      refreshPlayerUI();
    }
  });
  chrome.runtime.onMessage.addListener((msg, _sender, send) => {
    if (msg && msg.type === 'bookmarksUpdated') {
      storageChangeVersion += 1;
      bookmarks = normalize(msg.bookmarks);
      refreshPlayerUI();
      send({ ok: true });
      return;
    }
    if (msg && msg.type === 'seek') {
      const v = getVideo();
      if (v) { v.currentTime = msg.time; v.play && v.play(); send({ ok: true }); }
      else send({ ok: false });
    }
  });

  load();
})();
