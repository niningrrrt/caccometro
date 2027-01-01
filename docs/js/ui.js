// Componenti comuni. h() crea elementi: il testo e' sempre sicuro (textContent).
const SVG = 'http://www.w3.org/2000/svg';
export function h(tag, props, ...kids) {
  const [name, ...cls] = tag.split('.');
  const el = document.createElement(name || 'div');
  if (cls.length) el.className = cls.join(' ');
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'class') el.className += ' ' + v;
    else if (k === 'style' && typeof v === 'object') for (const [p, x] of Object.entries(v)) el.style.setProperty(p, x);
    else if (k === 'value') el.value = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(9).filter(x => x != null && x !== false));
  return el;
}
const fromSvg = s => new DOMParser().parseFromString(s, 'image/svg+xml').documentElement;

const ICONS = {
  home: '<path d="M4 11.5 12 5l8 6.5V19a1 1 0 0 1-1 1h-4v-5H9v5H5a1 1 0 0 1-1-1z"/>',
  trophy: '<path d="M8 4h8v6a4 4 0 0 1-8 0zM8 6H4.5c0 3 1.2 4.6 3.7 5M16 6h3.500c0 3-1.2 4.6-3.7 5M12 14v4M8.5 20h7"/>',
  book: '<path d="M5 5.500A1.5 1.5 0 0 1 6.5 4H19v13H6.500A1.5 1.5 0 0 0 5 18.500zM5 18.500A1.5 1.5 0 0 0 6.5 20H19M9 8.500h6"/>',
  user: '<circle cx="12" cy="8.5" r="3.7"/><path d="M5 20c.6-4 3.3-5.7 7-5.700s6.4 1.7 7 5.7"/>',
  back: '<path d="M14.5 5.5 8 12l6.5 6.5"/>', close: '<path d="m6.5 6.5 11 11m0-11-11 11"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', edit: '<path d="m5 19 1-4L16 5l3 3L9 18z"/>',
  trash: '<path d="M5 7h14M9.5 7V4.500h5V7M7 7l.8 12.500h8.400L17 7M10.3 10.500v5.500m3.4-5.500v5.5"/>',
  share: '<path d="M12 15V4m0 0L8 8m4-4 4 4M5 13v6h14v-6"/>', timer: '<circle cx="12" cy="13.5" r="6.5"/><path d="M12 10v3.500l2.2 1.500M9.5 3.500h5"/>',
  camera: '<path d="M4 8h3.500L9 5.500h6L16.5 8H20v11H4z"/><circle cx="12" cy="13" r="3.3"/>',
  flame: '<path d="M12 3c.5 3.5 5.5 5.5 5.5 10.500a5.5 5.5 0 0 1-11 0c0-2 1-3.5 2.2-4.5.3 1.5 1 2.3 2 2.500C10.5 8.5 10.7 5.5 12 3z"/>',
  chat: '<path d="M4 5h16v11h-8.500L7 19.500V16H4z"/>', smile: '<circle cx="12" cy="12" r="8"/><path d="M8.5 14c1.8 2.3 5.2 2.3 7 0M9.3 9.700v.1m5.4-.1v.1"/>',
  copy: '<path d="M9 9h10v10H9zM15 9V5H5v10h4"/>', gear: '<path d="M5 8h8m4 0h2M5 16h2m4 0h8"/><circle cx="15" cy="8" r="2"/><circle cx="9" cy="16" r="2"/>',
  download: '<path d="M12 4v11m0 0-4-4m4 4 4-4M5 19.500h14"/>', check: '<path d="m5.5 12.5 4.3 4.3 8.7-9.3"/>', next: '<path d="M9.5 5.5 16 12l-6.5 6.5"/>',
  exit: '<path d="M13 5H5v14h8M10 12h10m0 0-3.5-3.500M20 12l-3.5 3.5"/>', crown: '<path d="m4 8 4 3.500L12 5l4 6.500L20 8l-1.5 10h-13z"/>',
};
export const icon = (n, size = 24) => fromSvg(`<svg xmlns="${SVG}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ''}</svg>`);

/** Mascotte. mood: felice | dorme | re | sforzo | triste */
export function poop(mood = 'felice', size = 120) {
  const eye = (x) => mood === 'dorme' ? `<path d="M${x - 7} 79q7 6 14 0" class="l"/>` : mood === 'sforzo' ? `<path d="M${x - 6} ${x < 60 ? 73 : 79}l12 ${x < 60 ? 6 : -6}M${x - 6} ${x < 60 ? 85 : 79}l12 ${x < 60 ? -6 : 6}" class="l"/>`
    : `<ellipse cx="${x}" cy="78" rx="8" ry="9.5" fill="#fff"/><circle cx="${x + 1}" cy="${mood === 'triste' ? 81 : 78}" r="4.5" fill="#2b1a12"/><circle cx="${x + 2.6}" cy="${mood === 'triste' ? 79 : 76}" r="1.5" fill="#fff"/>`;
  const mouth = { felice: '<path d="M49 92q11 13 22 0z" fill="#2b1a12"/>', re: '<path d="M49 92q11 13 22 0z" fill="#2b1a12"/>', dorme: '<ellipse cx="60" cy="95" rx="3.5" ry="4.5" fill="#2b1a12"/>', sforzo: '<path d="M50 96q3-5 6 0t6 0 6 0" class="l"/>', triste: '<path d="M52 98q8-8 16 0" class="l"/>' }[mood] || '';
  const crown = mood === 're' ? '<path d="m42 24-4-20 12 9L60 0l10 13 12-9-4 20z" fill="var(--gold)"/>' : '';
  return fromSvg(`<svg xmlns="${SVG}" width="${size}" height="${size}" viewBox="0 0 120 120" role="img" aria-label="Mascotte"><style>.l{fill:none;stroke:#2b1a12;stroke-width:3.5;stroke-linecap:round;stroke-linejoin:round}</style>
<path d="M62 12c10 5 17 13 14 23 10 2 16 11 12 21 11 3 16 12 13 21 9 4 12 11 11 18-1 11-12 17-26 17H34C20 112 9 106 8 95c-1-8 4-15 12-18-3-10 3-19 13-21-3-10 3-18 13-20 9-3 18-10 16-24z" fill="var(--poop)"/>
<path d="M33 56c10 7 34 8 55 0 1 3 1 6-1 9-18 7-38 6-52-1-2-2-3-5-2-8zM20 77c6 5 12 7 19 8-9 3-17 1-21-3zM101 77c-5 5-12 7-19 8 9 3 17 1 21-3z" fill="var(--poop-lo)" opacity=".55"/>
<path d="M46 42c5-4 13-6 18-12M21 93c1-4 3-6 6-8" fill="none" stroke="var(--poop-hi)" stroke-width="5" stroke-linecap="round"/>${eye(46)}${eye(74)}${mouth}${crown}</svg>`);
}

export function avatar(m, size = 44) {
  const a = h('span.avatar', { style: { width: size + 'px', height: size + 'px', 'font-size': size * .42 + 'px', '--ah': m?.color ?? 50 }, 'aria-hidden': 'true' });
  if (m?.photo?.startsWith('data:image/')) a.append(h('img', { src: m.photo, alt: '' })); else a.append((m?.name || '?').trim().slice(0, 1).toUpperCase());
  return a;
}
/** Foglio dal basso. Torna {close, body}. Si chiude con X, sfondo, tasto indietro. */
export function sheet(title, content, { onClose } = {}) {
  const body = h('.sheet-body', null, content);
  const d = h('dialog.sheet', { 'aria-label': title }, h('.sheet-head', null, h('h2', null, title), h('button.icon-btn', { 'aria-label': 'Chiudi', onclick: () => close() }, icon('close'))), body);
  let done = false;
  const close = () => { if (done) return; done = true; if (d.open) d.close(); d.remove(); onClose?.(); };
  d.addEventListener('close', close);
  d.addEventListener('click', e => { if (e.target === d) close(); });
  document.body.append(d); d.showModal();
  return { close, body, el: d };
}
/** Chiude il foglio in cima; true se ce n'era uno (tasto indietro Android). */
export function closeTopSheet() { const a = document.querySelectorAll('dialog.sheet[open]'); if (!a.length) return false; a[a.length - 1].close(); return true; }
window.tronoBack = () => closeTopSheet();

export function confirmSheet(title, text, yes, { danger = true } = {}) {
  return new Promise(res => {
    let ok = false;
    const s = sheet(title, [h('p', null, text), h('button.btn.wide', { style: danger ? { background: 'var(--danger)' } : {}, onclick: () => { ok = true; s.close(); } }, yes), h('button.btn.soft.wide', { onclick: () => s.close() }, 'Annulla')], { onClose: () => res(ok) });
  });
}
let toastBox;
export function toast(text, { action, onAction, ms = 4000 } = {}) {
  if (!toastBox?.isConnected) document.body.append(toastBox = h('.toasts', { role: 'status', popover: 'manual' }));
  try { toastBox.hidePopover(); } catch {} try { toastBox.showPopover(); } catch {}
  const t = h('.toast', null, h('span', { style: { 'padding-right': action ? 0 : '8px' } }, text), action && h('button', { onclick: () => { t.remove(); onAction(); } }, action));
  toastBox.replaceChildren(t); setTimeout(() => t.remove(), ms);
}
export const vibrate = ms => { try { if (localStorage.vibra === '0') return; window.TronoApp ? window.TronoApp.vibrate(ms) : navigator.vibrate?.(ms); } catch {} };
export async function share(text) {
  if (window.TronoApp) return window.TronoApp.share(text);
  try { if (navigator.share) return await navigator.share({ text }); await navigator.clipboard.writeText(text); toast('Copiato: incollalo dove vuoi'); } catch (e) { if (e.name !== 'AbortError') toast('Condivisione non riuscita'); }
}
/** Esegue un'azione asincrona su un pulsante: lo blocca e mostra l'errore. */
export async function busy(btn, fn) { btn.disabled = true; try { return await fn(); } catch (e) { toast(e.message || 'Qualcosa non va, riprova'); } finally { btn.disabled = false; } }

// --- Tema: salvato su questo dispositivo
export const THEMES = [
  { id: 'porcellana', name: 'Porcellana', h: 262, c: .17 }, { id: 'cacao', name: 'Cacao', h: 52, c: .1 }, { id: 'menta', name: 'Menta', h: 165, c: .11 }, { id: 'lavanda', name: 'Lavanda', h: 300, c: .15 },
  { id: 'pesca', name: 'Pesca', h: 38, c: .15 }, { id: 'bosco', name: 'Bosco', h: 140, c: .11 }, { id: 'ciliegia', name: 'Ciliegia', h: 12, c: .17 }, { id: 'grafite', name: 'Grafite', h: 260, c: .015 },
];
const dark = matchMedia('(prefers-color-scheme: dark)');
export const getTheme = () => { try { return { id: 'porcellana', h: 262, c: .17, mode: 'auto', ...JSON.parse(localStorage.tema || '{}') }; } catch { return { id: 'porcellana', h: 262, c: .17, mode: 'auto' }; } };
/** patch: {id,h,c,mode:'auto'|'light'|'dark'}; id 'mio' = colore scelto a mano */
export function setTheme(patch) { localStorage.tema = JSON.stringify({ ...getTheme(), ...patch }); applyTheme(); }
export function applyTheme() {
  const t = getTheme(), r = document.documentElement, isDark = t.mode === 'dark' || (t.mode === 'auto' && dark.matches);
  r.style.setProperty('--h', t.h); r.style.setProperty('--c', t.c); r.dataset.mode = isDark ? 'dark' : 'light';
  const c = document.createElement('canvas').getContext('2d'); c.fillStyle = getComputedStyle(r).backgroundColor; c.fillRect(0, 0, 1, 1);
  const hex = '#' + [...c.getImageData(0, 0, 1, 1).data].slice(0, 3).map(x => x.toString(16).padStart(2, '0')).join('');
  let m = document.querySelector('meta[name=theme-color]'); if (!m) document.head.append(m = h('meta', { name: 'theme-color' })); m.content = hex;
  try { window.TronoApp?.theme(hex, isDark); } catch {}
}
dark.addEventListener('change', applyTheme);

// --- Parole
export const TYPES = ['Non detto', 'Palline', 'Salsiccia bitorzoluta', 'Salsiccia crepata', 'Perfetta', 'Bocconcini', 'Poltiglia', 'Liquida'];
export const PLACES = { casa: 'Casa', scuola: 'Scuola', lavoro: 'Lavoro', amici: 'Da amici', fuori: 'Bagno pubblico', viaggio: 'In viaggio', natura: 'Nella natura' };
export const REACTIONS = ['👏', '😂', '👑', '🤢', '🔥', '🫡'];
export const fmtSecs = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export const fmtTime = ms => new Date(ms).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
export function fmtDay(ms) {
  const d = new Date(ms), n = new Date(), k = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()), diff = Math.round((k(n) - k(d)) / 864e5);
  return diff === 0 ? 'Oggi' : diff === 1 ? 'Ieri' : d.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', ...(d.getFullYear() !== n.getFullYear() && { year: 'numeric' }) });
}
