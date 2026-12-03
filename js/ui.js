// Small UI kit that mirrors the Figma components (Sambl UI Kit + local "ESC /" components).
// Every visual value comes from css/tokens.css through css/app.css.

export function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'style') el.style.cssText = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat(Infinity)) if (kid != null && kid !== false) el.append(kid instanceof Node ? kid : String(kid));
  return el;
}

export const icon = (name, cls = '') => h('span', { class: `ic ${cls}`, style: `-webkit-mask-image:url(icons/${name}.svg);mask-image:url(icons/${name}.svg)`, 'aria-hidden': 'true' });

export function navBar({ title, back, right }) {
  return h('header', { class: 'navbar' },
    back ? h('button', { class: 'icon-btn tinted', 'aria-label': 'Назад', onclick: back }, icon('chevron-left')) : h('span', { class: 'navbar-slot' }),
    h('h1', { class: 'navbar-title' }, title),
    right || h('span', { class: 'navbar-slot' }));
}

const TABS = [['chat', 'Чат', 'chat'], ['errors', 'Ошибки', 'errors'], ['words', 'Слова', 'words'], ['profile', 'Профиль', 'profile']];
export function tabBar(active, go) {
  return h('nav', { class: 'tabbar', 'aria-label': 'Разделы' },
    TABS.map(([id, label, ic]) => h('button', { class: 'tab' + (id === active ? ' active' : ''), 'aria-label': label, 'aria-current': id === active ? 'page' : null, onclick: () => go(id) }, icon(ic))));
}

export const board = (...kids) => h('section', { class: 'board' }, ...kids);
export const group = (title, ...kids) => h('div', { class: 'group' }, title ? h('h2', { class: 'group-title' }, title) : null, ...kids);

export function cell({ icon: ic, title, sub, value, valueSub, chevron = true, onClick, cls = '' }) {
  const tag = onClick ? 'button' : 'div';
  return h(tag, { class: 'cell ' + cls, onclick: onClick },
    ic ? h('span', { class: 'cell-icon' }, icon(ic)) : null,
    h('span', { class: 'cell-text' }, h('span', { class: 'cell-title' }, title), sub ? h('span', { class: 'cell-sub' }, sub) : null),
    value != null || valueSub ? h('span', { class: 'cell-value' }, value != null ? h('span', { class: 'cell-value-main' }, value) : null, valueSub ? h('span', { class: 'cell-sub' }, valueSub) : null) : null,
    chevron && onClick ? icon('chevron-right', 'cell-chevron') : null);
}

export function button(label, { kind = 'primary', ic, onClick, disabled, cls = '', full = false } = {}) {
  return h('button', { class: `btn btn-${kind}${full ? ' btn-full' : ''} ${cls}`, onclick: onClick, disabled }, ic ? icon(ic) : null, label);
}

export const badge = (sev) => sev === 'major' ? h('span', { class: 'badge badge-major' }, 'Грубая') : sev === 'notable' ? h('span', { class: 'badge badge-notable' }, 'Заметная') : h('span', { class: 'badge badge-minor' }, 'Мелкая');
export const pimple = (sev) => h('span', { class: `pimple pimple-${sev}`, 'aria-hidden': 'true' });

// "[-removed-]{+inserted+}" markup → strikethrough and bold green.
export function marked(text) {
  const frag = h('span', { class: 'marked' });
  const re = /\[-(.*?)-\]|\{\+(.*?)\+\}/g;
  let i = 0, m;
  while ((m = re.exec(text))) {
    if (m.index > i) frag.append(text.slice(i, m.index));
    frag.append(m[1] != null ? h('del', null, m[1]) : h('ins', null, m[2]));
    i = re.lastIndex;
  }
  if (i < text.length) frag.append(text.slice(i));
  return frag;
}
export const plain = (text) => String(text || '').replace(/\[-(.*?)-\]/g, '').replace(/\{\+(.*?)\+\}/g, '$1').replace(/\s{2,}/g, ' ').trim();
export const original = (text) => String(text || '').replace(/\{\+(.*?)\+\}/g, '').replace(/\[-(.*?)-\]/g, '$1').replace(/\s{2,}/g, ' ').trim();
// One correction shown inside its sentence: "If I [-will have-] {+have+} time…"
export function focusOn(markedText, c) {
  const sent = original(sentenceOf(markedText, c.sentence));
  const at = c.original ? sent.toLowerCase().indexOf(c.original.toLowerCase()) : -1;
  if (at < 0) return `[-${c.original}-] {+${c.fixed}+}`;
  return sent.slice(0, at) + `[-${sent.slice(at, at + c.original.length)}-] {+${c.fixed}+}` + sent.slice(at + c.original.length);
}
export function sentenceOf(text, i) {
  const parts = String(text || '').split(/(?<=[.!?])\s+(?![^[]*-\])(?![^{]*\+\})/);
  return parts[Math.min(parts.length - 1, Math.max(0, i | 0))] || text;
}

export function message({ side, meta, children, cls = '' }) {
  return h('div', { class: `msg msg-${side} ${cls}` }, meta ? h('div', { class: 'msg-meta' }, meta) : null, h('div', { class: 'msg-text' }, children));
}

export function correctionCard(markedText, extra) {
  return h('div', { class: 'correction' }, h('div', { class: 'correction-meta' }, 'Как лучше'), h('div', { class: 'msg-text' }, marked(markedText)), extra);
}

export function example({ sev, text, note }) {
  return h('div', { class: 'example' }, pimple(sev), h('div', { class: 'example-body' }, h('div', { class: 'example-text' }, marked(text)), note ? h('div', { class: 'example-note' }, note) : null));
}

export function chips(items, active, onPick) {
  return h('div', { class: 'chips', role: 'tablist' }, items.map(([id, label]) => h('button', { class: 'chip' + (id === active ? ' active' : ''), role: 'tab', 'aria-selected': id === active ? 'true' : 'false', onclick: () => onPick(id) }, label)));
}

export function segmented(items, active, onPick) {
  return h('div', { class: 'segmented', role: 'tablist' }, items.map(([id, label]) => h('button', { class: 'seg' + (id === active ? ' active' : ''), role: 'tab', 'aria-selected': id === active ? 'true' : 'false', onclick: () => onPick(id) }, label)));
}

export const progress = (value) => h('div', { class: 'progress', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.round(value * 100) }, h('i', { style: `width:${Math.max(0, Math.min(1, value)) * 100}%` }));

export function toggle(label, sub, checked, onChange) {
  const input = h('input', { type: 'checkbox', class: 'switch', role: 'switch', checked: checked || null, 'aria-label': label, onchange: (e) => onChange(e.target.checked) });
  return h('label', { class: 'cell cell-toggle' }, h('span', { class: 'cell-text' }, h('span', { class: 'cell-title' }, label), sub ? h('span', { class: 'cell-sub' }, sub) : null), input);
}

export const skeleton = (lines = 3, cls = '') => h('div', { class: 'skeleton ' + cls, 'aria-label': 'Загрузка' }, Array.from({ length: lines }, (_, i) => h('i', { style: i === lines - 1 ? 'width:60%' : '' })));
export const spinner = () => h('span', { class: 'spinner', 'aria-label': 'Загрузка' });

export function empty({ ic, title, text, action }) {
  return h('div', { class: 'empty' }, ic ? h('span', { class: 'empty-icon' }, icon(ic)) : null, h('h2', { class: 'empty-title' }, title), text ? h('p', { class: 'empty-text' }, text) : null, action);
}

export function lineChart(values, caption) {
  const pts = values.map((v, i) => [i, v]).filter(([, v]) => v != null);
  const w = 300, hgt = 64;
  const max = Math.max(1, ...pts.map(([, v]) => v)), min = Math.min(...pts.map(([, v]) => v), max);
  const span = Math.max(10, max - min);
  const xy = pts.map(([i, v]) => [i * (w / (values.length - 1 || 1)), 8 + (hgt - 16) * (1 - (v - min) / span)]);
  const svg = `<svg viewBox="0 0 ${w} ${hgt + 2}" preserveAspectRatio="none" class="chart-svg" aria-hidden="true">
    ${xy.length > 1 ? `<polyline points="${xy.map((p) => p.join(',')).join(' ')}" fill="none" vector-effect="non-scaling-stroke"/>` : xy.length ? `<circle cx="${xy[0][0]}" cy="${xy[0][1]}" r="3"/>` : ''}
    <line x1="0" x2="${w}" y1="${hgt + 1}" y2="${hgt + 1}" class="axis" vector-effect="non-scaling-stroke"/></svg>`;
  return h('div', { class: 'chart' }, pts.length ? h('div', { html: svg }) : h('div', { class: 'chart-empty' }, 'Пока мало данных'), h('div', { class: 'chart-caption' }, caption));
}

// ---------- Overlays: sheet (Popup), snackbar, toast ----------
export function sheet({ title, content, onClose }) {
  const close = () => { root.classList.add('closing'); setTimeout(() => root.remove(), 200); onClose?.(); document.removeEventListener('keydown', esc); };
  const esc = (e) => e.key === 'Escape' && close();
  const panel = h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
    h('div', { class: 'sheet-grip', 'aria-hidden': 'true' }),
    h('div', { class: 'sheet-head' }, h('h2', { class: 'sheet-title' }, title), h('button', { class: 'icon-btn tinted', 'aria-label': 'Закрыть', onclick: close }, icon('close'))),
    h('div', { class: 'sheet-body' }, typeof content === 'function' ? content(close) : content));
  const root = h('div', { class: 'scrim', onclick: (e) => e.target === root && close() }, panel);
  // swipe down to close
  let y0 = null;
  panel.addEventListener('touchstart', (e) => { if (panel.scrollTop <= 0) y0 = e.touches[0].clientY; }, { passive: true });
  panel.addEventListener('touchmove', (e) => { if (y0 != null) { const d = e.touches[0].clientY - y0; if (d > 0) panel.style.transform = `translateY(${d}px)`; } }, { passive: true });
  panel.addEventListener('touchend', (e) => { if (y0 != null) { const d = e.changedTouches[0].clientY - y0; y0 = null; if (d > 90) close(); else panel.style.transform = ''; } });
  document.addEventListener('keydown', esc);
  document.body.append(root);
  return close;
}

let snack = null;
export function snackbar(text, { action, onAction, persistent = false, timeout = 6000, ic = 'info' } = {}) {
  snack?.remove();
  const el = h('div', { class: 'snackbar', role: 'status' }, icon(ic), h('span', { class: 'snackbar-text' }, text),
    action ? h('button', { class: 'snackbar-action', onclick: () => { el.remove(); onAction?.(); } }, action) : null,
    h('button', { class: 'icon-btn', 'aria-label': 'Закрыть', onclick: () => el.remove() }, icon('close')));
  (document.querySelector('.snack-host') || document.querySelector('.bottom-stack') || document.body).prepend(el);
  snack = el;
  if (!persistent) setTimeout(() => el.remove(), timeout);
  return el;
}
export const hideSnackbar = () => { snack?.remove(); snack = null; };

export function toast(text) {
  const el = h('div', { class: 'toast', role: 'status' }, text);
  document.body.append(el);
  setTimeout(() => el.classList.add('closing'), 2200);
  setTimeout(() => el.remove(), 2600);
}

// ---------- Dates and numbers ----------
const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
export function day(ts) {
  const d = new Date(ts), now = new Date();
  const start = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((start(now) - start(d)) / 86400000);
  if (diff === 0) return 'Сегодня';
  if (diff === 1) return 'Вчера';
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
}
export const time = (ts) => new Date(ts).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
export const dur = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
export function plural(n, one, few, many) {
  const a = Math.abs(n) % 100, b = a % 10;
  return a > 10 && a < 20 ? many : b > 1 && b < 5 ? few : b === 1 ? one : many;
}
