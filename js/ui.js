// Small UI toolkit: element builder, icons, toasts, bottom sheets, confirm dialogs.
// Everything builds DOM nodes (never innerHTML with data), so names typed by the user can't inject HTML.

export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k === 'style') el.style.cssText = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'value') el.value = v;
    else if (k === 'checked') el.checked = !!v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  append(el, children);
  return el;
}

function append(el, children) {
  for (const c of children.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
}

const PATHS = {
  home: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  attendance: 'M9 4h6M8 4H6a1 1 0 0 0-1 1v15a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V5a1 1 0 0 0-1-1h-2M9 2h6v4H9zM8.5 13.5l2.5 2.5 4.5-5',
  racket: 'M14.5 3.5a5.5 5.5 0 0 1 0 7.8c-1.8 1.8-4.6 2.2-6.3 1l-4.7 4.7a1.4 1.4 0 0 1-2-2l4.7-4.7c-1.2-1.7-.8-4.5 1-6.3a5.5 5.5 0 0 1 7.3-.5zM20 17.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z',
  wallet: 'M3 7a2 2 0 0 1 2-2h13v4M3 7v11a2 2 0 0 0 2 2h15V9H5a2 2 0 0 1-2-2zM16 14.5h.01',
  users: 'M16 19v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 17.5V19M10 10.5a3.25 3.25 0 1 0 0-6.5 3.25 3.25 0 0 0 0 6.5zM20 19v-1.5a3.5 3.5 0 0 0-2.5-3.35M15.5 4.2a3.25 3.25 0 0 1 0 6.1',
  groups: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
  plus: 'M12 5v14M5 12h14',
  back: 'M9 18l6-6-6-6',
  next: 'M15 18l-6-6 6-6',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  x: 'M6 6l12 12M18 6 6 18',
  phone: 'M21 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 1.1 4.2 2 2 0 0 1 3.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L7.1 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z',
  chat: 'M21 11.5a8.4 8.4 0 0 1-12.3 7.5L3 21l2-5.7A8.5 8.5 0 1 1 21 11.5z',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM21 21l-4.35-4.35',
  archive: 'M3 4h18v4H3zM5 8v12h14V8M10 12h4',
  download: 'M12 3v12M7 10l5 5 5-5M4 21h16',
  logout: 'M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l-5-5 5-5M5 12h12',
  edit: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z',
  trash: 'M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14',
  note: 'M4 4h16v12l-4 4H4zM16 20v-4h4M8 9h8M8 13h5',
  alert: 'M12 9v4M12 17h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z',
  move: 'M5 9l-3 3 3 3M9 5l3-3 3 3M15 19l-3 3-3-3M19 9l3 3-3 3M2 12h20M12 2v20',
};

export function icon(name, size = 24) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', size);
  svg.setAttribute('height', size);
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', 'ico');
  const p = document.createElementNS(ns, 'path');
  p.setAttribute('d', PATHS[name] || '');
  svg.append(p);
  return svg;
}

/** The tennis-ball mark used in the header and login. */
export function ballMark(size = 44) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 48 48');
  svg.setAttribute('class', 'ballmark');
  svg.setAttribute('width', size);
  svg.setAttribute('height', size);
  svg.setAttribute('aria-hidden', 'true');
  const ball = document.createElementNS(ns, 'circle');
  Object.entries({ cx: 24, cy: 24, r: 22, fill: '#d9f23e' }).forEach(([k, v]) => ball.setAttribute(k, v));
  const seam = document.createElementNS(ns, 'path');
  Object.entries({
    d: 'M6.5 11.5C14 16 15.5 32 6.5 36.5M41.5 11.5C34 16 32.5 32 41.5 36.5',
    fill: 'none', stroke: '#fff', 'stroke-width': 3, 'stroke-linecap': 'round',
  }).forEach(([k, v]) => seam.setAttribute(k, v));
  svg.append(ball, seam);
  return svg;
}

// ---------- toasts ----------
let toastTimer;
export function toast(msg, kind = 'ok') {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.className = `toast show ${kind}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.className = 'toast'; }, kind === 'err' ? 5000 : 2400);
}

export function errorText(e) {
  const m = String(e?.message || e || '');
  if (/fetch|network|Failed to fetch|Load failed/i.test(m)) return 'אין חיבור לאינטרנט. הפעולה לא נשמרה, נסה שוב.';
  if (/JWT|session|not authenticated|401/i.test(m)) return 'החיבור פג. צריך להתחבר מחדש.';
  return 'הפעולה לא נשמרה: ' + m;
}

/** Run an async action with the button disabled; show an error toast if it fails. */
export async function busy(button, fn) {
  if (button) { button.disabled = true; button.setAttribute('aria-busy', 'true'); }
  try { return await fn(); } catch (e) { console.error(e); toast(errorText(e), 'err'); return undefined; } finally {
    if (button) { button.disabled = false; button.removeAttribute('aria-busy'); }
  }
}

// ---------- bottom sheets ----------
/** Open a bottom sheet. build(close) returns the content. Resolves with the value passed to close(). */
export function sheet(title, build) {
  return new Promise((resolve) => {
    const dlg = h('dialog', { class: 'sheet', 'aria-labelledby': 'sheet-title' });
    const close = (value) => { dlg.close(); dlg.remove(); resolve(value); };
    dlg.append(
      h('div', { class: 'sheet-head' },
        h('h2', { id: 'sheet-title', tabindex: '-1', autofocus: true }, title),
        h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'סגירה', onclick: () => close(undefined) }, icon('x'))),
      h('div', { class: 'sheet-body' }, build(close)),
    );
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(undefined); });
    dlg.addEventListener('click', (e) => { if (e.target === dlg) close(undefined); });
    document.body.append(dlg);
    dlg.showModal();
  });
}

export function confirmBox(text, okLabel = 'אישור', danger = false) {
  return sheet('לאשר?', (close) => [
    h('p', { class: 'confirm-text' }, text),
    h('div', { class: 'row-actions' },
      h('button', { class: danger ? 'btn danger' : 'btn primary', type: 'button', onclick: () => close(true) }, okLabel),
      h('button', { class: 'btn', type: 'button', onclick: () => close(false) }, 'ביטול')),
  ]).then((v) => v === true);
}

// ---------- form helpers ----------
let fieldSeq = 0;
export function field(label, input, hint) {
  const id = input.id || `f${++fieldSeq}`;
  input.id = id;
  const hintId = hint ? `${id}-hint` : null;
  if (hintId) input.setAttribute('aria-describedby', hintId);
  return h('div', { class: 'field' },
    h('label', { for: id }, label),
    hint && h('p', { class: 'hint', id: hintId }, hint),
    input);
}

export function switchRow(label, checked, onchange, hint) {
  const id = `s${++fieldSeq}`;
  const input = h('input', { type: 'checkbox', role: 'switch', id, checked, onchange });
  return h('div', { class: 'switch-row' },
    h('label', { for: id }, h('span', { class: 'sw-text' }, label, hint && h('small', {}, hint))),
    input);
}

export function segmented(name, options, value, onchange, label) {
  return h('fieldset', { class: 'seg' },
    h('legend', {}, label),
    h('div', { class: 'seg-opts' }, options.map(([v, text]) => h('label', {},
      h('input', { type: 'radio', name, value: v, checked: String(v) === String(value), onchange: () => onchange(v) }),
      h('span', {}, text)))));
}

export function emptyState(text, action) {
  return h('div', { class: 'empty' }, h('p', {}, text), action);
}
