const COLORS = ['#ff3b30', '#ff9500', '#ffd60a', '#34c759', '#0a84ff'];
const MAX = 5;
const defName = (i) => `Bookmark ${i + 1}`;
let bookmarks = Array(MAX).fill(null);
let current = null;

const normalize = (a) => Array.from({ length: MAX }, (_, i) => (a && a[i]) || null);

function fmt(sec) {
  sec = Math.max(0, Math.floor(sec));
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  const p = (n) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${p(m)}:${p(s)}` : `${p(m)}:${p(s)}`;
}
function parseTime(str) {
  str = String(str).trim();
  if (/^\d+$/.test(str)) {
    const seconds = Number(str);
    return Number.isSafeInteger(seconds) ? seconds : null;
  }
  const parts = str.split(':');
  if (parts.length < 2 || parts.length > 3 || !parts.every((p) => /^\d+$/.test(p))) return null;
  const n = parts.map((p) => parseInt(p, 10));
  if (n.slice(1).some((v) => v > 59)) return null;
  const seconds = n.length === 3 ? n[0] * 3600 + n[1] * 60 + n[2] : n[0] * 60 + n[1];
  return Number.isSafeInteger(seconds) ? seconds : null;
}
function parseVideoId(str) {
  try {
    const u = new URL(str.trim());
    const host = u.hostname.replace(/^www\.|^m\./, '');
    if (host === 'youtu.be') return /^[\w-]{11}$/.test(u.pathname.slice(1, 12)) ? u.pathname.slice(1, 12) : null;
    if (host !== 'youtube.com') return null;
    if (u.pathname === '/watch') {
      const v = u.searchParams.get('v');
      return v && /^[\w-]{11}$/.test(v) ? v : null;
    }
    const m = u.pathname.match(/^\/(shorts|embed|live)\/([\w-]{11})/);
    return m ? m[2] : null;
  } catch { return null; }
}
const baseUrl = (id) => `https://www.youtube.com/watch?v=${id}`;
const fullUrl = (b) => `${baseUrl(b.videoId)}&t=${b.time}s`;

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

/* ---------- modal helpers ---------- */
function closeModal(instant) {
  if (!current) return;
  const o = current;
  current = null;
  if (instant) return o.remove();
  o.classList.remove('in');
  setTimeout(() => o.remove(), 200);
}
function openModal(build, closable = true) {
  closeModal(true);
  const o = el('div', 'overlay');
  const m = el('div', 'modal');
  if (closable) {
    const x = el('button', 'close', '\u2715');
    x.setAttribute('aria-label', 'Close');
    x.addEventListener('click', () => closeModal());
    m.appendChild(x);
  }
  build(m);
  o.appendChild(m);
  o.addEventListener('mousedown', (e) => { if (e.target === o) closeModal(); });
  document.body.appendChild(o);
  requestAnimationFrame(() => requestAnimationFrame(() => o.classList.add('in')));
  current = o;
  return o;
}

/* ---------- help ---------- */
function openHelp() {
  const BM = '<svg viewBox="0 0 24 24"><path d="M6 2h12a1 1 0 0 1 1 1v19l-7-4.5L5 22V3a1 1 0 0 1 1-1z"/></svg>';
  const dots = COLORS.map((c) => `<i style="background:${c}"></i>`).join('');
  const items = [
    [BM, 'Save a bookmark', 'Click the bookmark icon at the center of the YouTube player controls to mark the current time. Up to 5 bookmarks.'],
    ['<div class="tic">Added!</div>', 'Confirmation', 'A dark toast above the video says "Added to Bookmark!".'],
    ['<div class="tic">1 \u2192 5</div>', 'Replace a bookmark', 'When all 5 are used, pick which one the new mark replaces.'],
    [`<div class="dots">${dots}</div>`, 'Timeline marks', 'Colored lines on the video timeline: red, orange, yellow, green, blue for Bookmark 1 to 5.'],
    ['<div class="eic">Box</div>', 'Open a bookmark', 'Click a box here to jump to its video and time. Outside YouTube it opens a new tab.'],
    ['<div class="eic">Edit</div>', 'Edit', 'Change the name, URL or time mark of a bookmark.'],
    ['<div class="qic">?</div>', 'Help', 'This guide.'],
  ];
  openModal((m) => {
    m.classList.add('help-modal');
    m.appendChild(el('h2', '', 'How to use'));
    items.forEach(([icon, title, text]) => {
      const row = el('div', 'guide');
      const ic = el('div', 'ic');
      ic.innerHTML = icon;
      const t = el('div', 'txt');
      t.append(el('b', '', title), document.createTextNode(text));
      row.append(ic, t);
      m.appendChild(row);
    });
  });
}

/* ---------- edit ---------- */
function openEdit(i) {
  const b = bookmarks[i];
  openModal((m) => {
    m.appendChild(el('h2', '', `Edit ${defName(i)}`));
    const name = el('input'); name.placeholder = defName(i); name.value = (b && b.name) || '';
    const url = el('input'); url.placeholder = 'https://www.youtube.com/watch?v=...'; url.value = b ? baseUrl(b.videoId) : '';
    const time = el('input'); time.placeholder = 'mm:ss or hh:mm:ss'; time.value = b ? fmt(b.time) : '';
    const err = el('div', 'err');

    const save = el('button', 'btn save', 'Save');
    const cancel = el('button', 'btn cancel', 'Cancel');
    const remove = el('button', 'btn delete', 'Delete');
    remove.type = 'button';
    remove.disabled = !b;
    cancel.addEventListener('click', () => closeModal());
    remove.addEventListener('click', () => {
      if (!bookmarks[i]) return;
      const confirmLayer = el('div', 'confirm-overlay');
      const dialog = el('div', 'confirm-dialog');
      dialog.setAttribute('role', 'alertdialog');
      dialog.setAttribute('aria-modal', 'true');
      dialog.setAttribute('aria-labelledby', 'deleteConfirmTitle');
      const title = el('h2', '', 'Delete bookmark?');
      title.id = 'deleteConfirmTitle';
      const message = el('p', '', `Delete ${defName(i)}? This cannot be undone.`);
      const confirmError = el('div', 'err');
      const yes = el('button', 'btn confirm-yes', 'Yes');
      const no = el('button', 'btn confirm-no', 'No');
      yes.type = no.type = 'button';
      no.addEventListener('click', () => confirmLayer.remove());
      yes.addEventListener('click', async () => {
        const previous = bookmarks[i];
        bookmarks[i] = null;
        yes.disabled = no.disabled = true;
        try {
          await chrome.storage.local.set({ bookmarks });
          await notifyBookmarksChanged();
          closeModal();
          render();
        } catch (error) {
          bookmarks[i] = previous;
          console.error('YouTube Bookmark Marks: could not delete bookmark.', error);
          confirmError.textContent = 'Could not delete bookmark. Try again.';
          yes.disabled = no.disabled = false;
        }
      });
      const confirmActions = el('div', 'actions confirm-actions');
      confirmActions.append(yes, no);
      dialog.append(title, message, confirmError, confirmActions);
      confirmLayer.appendChild(dialog);
      confirmLayer.addEventListener('mousedown', (event) => {
        if (event.target === confirmLayer) confirmLayer.remove();
      });
      current.appendChild(confirmLayer);
      yes.focus();
    });
    save.addEventListener('click', async () => {
      const id = parseVideoId(url.value);
      const t = parseTime(time.value);
      if (!id) { err.textContent = 'Enter a valid YouTube video URL.'; return; }
      if (t === null) { err.textContent = 'Time must look like 1:23 or 1:02:03.'; return; }
      const keepTitle = b && b.videoId === id ? b.title : '';
      bookmarks[i] = { videoId: id, time: t, title: keepTitle, name: name.value.trim() };
      try {
        await chrome.storage.local.set({ bookmarks });
      } catch (error) {
        bookmarks[i] = b;
        console.error('YouTube Bookmark Marks: could not save bookmarks.', error);
        err.textContent = 'Could not save bookmark. Try again.';
        return;
      }
      closeModal();
      render();
    });
    m.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        const confirmLayer = m.querySelector('.confirm-overlay');
        if (confirmLayer) { confirmLayer.remove(); e.stopPropagation(); }
      } else if (e.key === 'Enter' && e.target.tagName === 'INPUT') {
        save.click();
      }
    });

    const l = (t) => el('label', '', t);
    m.append(l('Name:'), name, l('URL:'), url, l('Time marked:'), time, err);
    const actions = el('div', 'actions');
    actions.append(save, cancel, remove);
    m.appendChild(actions);
    setTimeout(() => name.focus(), 220);
  }, false);
}

/* ---------- open bookmark ---------- */
async function openBookmark(b) {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const onYT = tab && tab.url && /^https:\/\/(www\.|m\.)?youtube\.com\//.test(tab.url);
  if (onYT) {
    let same = false;
    try { same = new URL(tab.url).searchParams.get('v') === b.videoId; } catch {}
    if (same) {
      try {
        const r = await chrome.tabs.sendMessage(tab.id, { type: 'seek', time: b.time });
        if (r && r.ok) return window.close();
      } catch {}
    }
    await chrome.tabs.update(tab.id, { url: fullUrl(b) });
  } else {
    await chrome.tabs.create({ url: fullUrl(b) });
  }
  window.close();
}

async function notifyBookmarksChanged() {
  try {
    const tabs = await chrome.tabs.query({ url: 'https://www.youtube.com/*' });
    await Promise.all(tabs.map(async (tab) => {
      if (!Number.isInteger(tab.id)) return;
      try {
        await chrome.tabs.sendMessage(tab.id, { type: 'bookmarksUpdated', bookmarks });
      } catch {
        // The tab may not have the extension content script loaded yet.
      }
    }));
  } catch (error) {
    console.error('YouTube Bookmark Marks: could not refresh open videos.', error);
  }
}

/* ---------- list ---------- */
function render() {
  const list = document.getElementById('list');
  list.textContent = '';
  bookmarks.forEach((b, i) => {
    const box = el('div', 'box' + (b ? '' : ' empty'));
    box.style.setProperty('--c', COLORS[i]);
    const info = el('div', 'info');
    info.append(
      el('div', 'l1', `${(b && b.name) || defName(i)} | ${b ? fmt(b.time) : '--:--'}`),
      el('div', 'l2', b ? (b.title || baseUrl(b.videoId)) : 'Empty'));
    const edit = el('button', 'btn edit', 'Edit');
    edit.addEventListener('click', (e) => { e.stopPropagation(); openEdit(i); });
    box.append(info, edit);
    if (b) box.addEventListener('click', () => openBookmark(b));
    list.appendChild(box);
  });
}

document.getElementById('helpBtn').addEventListener('click', openHelp);
chrome.storage.local.get('bookmarks')
  .then((r) => { bookmarks = normalize(r.bookmarks); })
  .catch((error) => { console.error('YouTube Bookmark Marks: could not load bookmarks.', error); })
  .finally(render);
