// Generic UI pieces: popup menus, menu bar, modal dialogs, toast.

// ------------------------------------------------------------------ popup menu
let openPopups = [];
let onCloseAll = null;

export function closePopups() {
  for (const p of openPopups) p.remove();
  openPopups = [];
  if (onCloseAll) { const f = onCloseAll; onCloseAll = null; f(); }
}
export function popupOpen() { return openPopups.length > 0; }

/**
 * items: [{ label, key, action, checked, disabled, submenu: () => items } | { sep: true }]
 */
export function showPopup(items, x, y, { level = 0, onClose = null, anchorRight = null } = {}) {
  if (level === 0) { closePopups(); onCloseAll = onClose; }
  else openPopups.splice(level).forEach((p) => p.remove());

  const el = document.createElement('div');
  el.className = 'popup';
  el.setAttribute('role', 'menu');
  const rows = [];

  items.forEach((it) => {
    if (it.sep) { const s = document.createElement('div'); s.className = 'sep'; el.appendChild(s); return; }
    const row = document.createElement('div');
    row.className = 'mi' + (it.disabled ? ' disabled' : '');
    row.setAttribute('role', 'menuitem');
    row.innerHTML = '<span class="chk"></span><span class="lbl"></span><span class="key"></span>';
    row.querySelector('.chk').textContent = it.checked ? '\u2713' : (it.radio ? '' : '');
    row.querySelector('.lbl').textContent = it.label;
    row.querySelector('.key').textContent = it.submenu ? '' : (it.key || '');
    if (it.title) row.title = it.title;
    if (it.submenu) { const a = document.createElement('span'); a.className = 'arrow'; a.textContent = '\u203A'; row.appendChild(a); }

    const openSub = () => {
      if (!it.submenu || it.disabled) return;
      const r = row.getBoundingClientRect();
      showPopup(it.submenu(), r.right - 2, r.top - 5, { level: level + 1, anchorRight: r.left + 2 });
    };
    row.addEventListener('mouseenter', () => {
      rows.forEach((r) => r.classList.remove('focus'));
      row.classList.add('focus');
      if (it.submenu) openSub();
      else openPopups.splice(level + 1).forEach((p) => p.remove());
    });
    row.addEventListener('click', (e) => {
      e.stopPropagation();
      if (it.disabled) return;
      if (it.submenu) { openSub(); return; }
      closePopups();
      if (it.action) setTimeout(() => it.action(), 0);
    });
    row._item = it;
    row._openSub = openSub;
    rows.push(row);
    el.appendChild(row);
  });

  document.body.appendChild(el);
  openPopups.push(el);
  // keep on screen
  const w = el.offsetWidth, h = el.offsetHeight;
  const vw = window.innerWidth, vh = window.innerHeight;
  let px = x, py = y;
  if (px + w > vw - 4) px = anchorRight != null ? Math.max(4, anchorRight - w) : Math.max(4, vw - w - 4);
  if (py + h > vh - 4) py = Math.max(4, vh - h - 4);
  el.style.left = px + 'px';
  el.style.top = py + 'px';
  el._rows = rows;
  el._level = level;
  return el;
}

/** keyboard navigation inside the deepest popup; returns true if handled */
export function popupKey(e) {
  if (!openPopups.length) return false;
  const pop = openPopups[openPopups.length - 1];
  const rows = pop._rows.filter((r) => !r._item.disabled);
  const cur = rows.findIndex((r) => r.classList.contains('focus'));
  const focus = (i) => { pop._rows.forEach((r) => r.classList.remove('focus')); if (rows[i]) rows[i].classList.add('focus'); };
  switch (e.key) {
    case 'ArrowDown': focus(cur < 0 ? 0 : (cur + 1) % rows.length); return true;
    case 'ArrowUp': focus(cur <= 0 ? rows.length - 1 : cur - 1); return true;
    case 'ArrowRight':
      if (cur >= 0 && rows[cur]._item.submenu) { rows[cur]._openSub(); const sub = openPopups[openPopups.length - 1]; if (sub !== pop) { const r = sub._rows.find((x) => !x._item.disabled); if (r) r.classList.add('focus'); } return true; }
      if (pop._level === 0 && menuBarApi) { menuBarApi.step(1); return true; }
      return true;
    case 'ArrowLeft':
      if (pop._level > 0) { openPopups.pop().remove(); return true; }
      if (menuBarApi) { menuBarApi.step(-1); return true; }
      return true;
    case 'Enter': case ' ':
      if (cur >= 0) rows[cur].click();
      return true;
    case 'Escape':
      if (pop._level > 0) openPopups.pop().remove(); else closePopups();
      return true;
    default: return false;
  }
}

document.addEventListener('mousedown', (e) => {
  if (!openPopups.length) return;
  if (openPopups.some((p) => p.contains(e.target))) return;
  if (e.target.closest && e.target.closest('.menu-btn')) return;
  closePopups();
}, true);
window.addEventListener('blur', () => closePopups());
window.addEventListener('resize', () => closePopups());

// ------------------------------------------------------------------ menu bar
let menuBarApi = null;

/** menus: [{ id, label: () => string, accel: 'f', items: () => items }] */
export function createMenuBar(container, menus) {
  let current = -1;
  const buttons = menus.map((m, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'menu-btn';
    b.textContent = m.label();
    b.addEventListener('mousedown', (e) => {
      e.preventDefault();
      if (current === i) { closePopups(); return; }
      open(i);
    });
    b.addEventListener('mouseenter', () => { if (current >= 0 && current !== i) open(i); });
    container.appendChild(b);
    return b;
  });

  function open(i, focusFirst = false) {
    closePopups(); // run the previous onClose first, then mark the new menu as current
    const b = buttons[i];
    const r = b.getBoundingClientRect();
    current = i;
    buttons.forEach((x) => x.classList.toggle('open', x === b));
    const pop = showPopup(menus[i].items(), r.left, r.bottom + 2, {
      onClose: () => { current = -1; buttons.forEach((x) => x.classList.remove('open')); }
    });
    if (focusFirst) { const row = pop._rows.find((x) => !x._item.disabled); if (row) row.classList.add('focus'); }
  }

  menuBarApi = {
    open: (id) => { const i = menus.findIndex((m) => m.id === id); if (i >= 0) open(i, true); },
    openByAccel: (ch) => { const i = menus.findIndex((m) => m.accel === ch.toLowerCase()); if (i >= 0) { open(i, true); return true; } return false; },
    step: (d) => { if (current < 0) return; open((current + d + menus.length) % menus.length, true); },
    relabel: () => buttons.forEach((b, i) => { b.textContent = menus[i].label(); })
  };
  return menuBarApi;
}

// ------------------------------------------------------------------ dialogs
export function modal({ title, body, buttons = [] }) {
  const dlg = document.createElement('dialog');
  dlg.className = 'dlg';
  const head = document.createElement('div'); head.className = 'dlg-head'; head.textContent = title;
  const content = document.createElement('div'); content.className = 'dlg-body';
  if (typeof body === 'string') content.innerHTML = body; else content.appendChild(body);
  const foot = document.createElement('div'); foot.className = 'dlg-foot';
  return new Promise((resolve) => {
    for (const bt of buttons) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn' + (bt.primary ? ' primary' : '');
      b.textContent = bt.label;
      b.addEventListener('click', () => { dlg.close(bt.value); });
      foot.appendChild(b);
    }
    dlg.append(head, content, foot);
    document.body.appendChild(dlg);
    dlg.addEventListener('close', () => { resolve(dlg.returnValue); dlg.remove(); });
    dlg.showModal();
    const primary = foot.querySelector('.primary');
    if (primary) primary.focus();
  });
}

export function anyModalOpen() { return !!document.querySelector('dialog[open]'); }

// ------------------------------------------------------------------ toast
let toastEl = null, toastTimer = 0;
export function toast(msg) {
  if (!toastEl) { toastEl = document.createElement('div'); toastEl.className = 'toast'; document.body.appendChild(toastEl); }
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 1400);
}
