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
  addhome: '<rect x="4.5" y="4.5" width="15" height="15" rx="3.5"/><path d="M12 8.5v7M8.5 12h7"/>',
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

let serial = 0;
/** Mascotte. mood: felice | dorme | re | sforzo | triste */
export function poop(mood = 'felice', size = 120) {
  const k = 'po' + ++serial, D = '#2b1710', ink = `fill="none" stroke="${D}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"`;
  const eye = (x, d) => mood === 'dorme' ? `<path d="M${x - 8} 68q8 7 16 0" ${ink}/>`
    : mood === 'sforzo' ? `<path d="${d < 0 ? `M${x - 7} 62l13 6-13 6` : `M${x + 7} 62l-13 6 13 6`}" ${ink}/>`
    : `<g class="po-eye"><ellipse cx="${x}" cy="67" rx="11" ry="12.5" fill="#fff"/><circle cx="${x - d * 1.5}" cy="${mood === 'triste' ? 71 : 68}" r="7.2" fill="${D}"/><circle cx="${x - d * 1.5 + 2.6}" cy="${mood === 'triste' ? 68 : 65}" r="2.6" fill="#fff"/><circle cx="${x - d * 1.5 - 2.6}" cy="${mood === 'triste' ? 74 : 71}" r="1.3" fill="#fff"/></g>${mood === 'triste' ? `<path d="M${x - 9 * -d} 50l${-d * 13} 4" ${ink}/>` : ''}`;
  const smile = `<path d="M47 85q13 3 26 0c1 9-5 15-13 15s-14-6-13-15z" fill="${D}"/><path d="M52 95q8-6 16 0c-2 3-5 5-8 5s-6-2-8-5z" fill="#ff7d76"/>`;
  const mouth = { felice: smile, re: smile, dorme: `<ellipse cx="60" cy="90" rx="4.5" ry="5.5" fill="${D}"/>`, sforzo: `<path d="M48 92q4-6 8 0t8 0 8 0" ${ink}/>`, triste: `<path d="M50 95q10-9 20 0" ${ink}/>` }[mood] || smile;
  const more = mood === 're' ? `<path d="M38 26 33 3l14 9L60-4l13 16 14-9-5 23q-22 7-44 0z" fill="url(#${k}g)" stroke="var(--sun-lo)" stroke-width="1.5" stroke-linejoin="round"/><circle cx="60" cy="18" r="3.6" fill="#ef5964"/><circle cx="46" cy="18.5" r="2.3" fill="#fff"/><circle cx="74" cy="18.5" r="2.3" fill="#fff"/>`
    : mood === 'dorme' ? `<g fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path class="po-z" d="M90 34h9l-9 11h9"/><path class="po-z" d="M103 15h11l-11 13h11"/></g>`
    : mood === 'sforzo' ? '<path d="M96 42c5 7 7 10 7 14a7 7 0 0 1-14 0c0-4 2-7 7-14z" fill="#8fd6ff"/><path d="M93 56a3 3 0 0 0 3 3" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/>' : '';
  const grad = (n, a, b) => `<linearGradient id="${k}${n}" x1=".25" y1="0" x2=".7" y2="1"><stop offset="0" style="stop-color:var(${a})"/><stop offset="1" style="stop-color:var(${b})"/></linearGradient>`;
  const f = `fill="url(#${k}a)"`, sh = 'fill="var(--poop-lo)" opacity=".5"';
  return fromSvg(`<svg xmlns="${SVG}" width="${size}" height="${size}" viewBox="0 0 120 120" overflow="visible" role="img" aria-label="Mascotte"><defs>${grad('a', '--poop-hi', '--poop')}${grad('g', '--sun-hi', '--sun')}</defs>
<path d="M30 70C14 70 6 82 7 95c1 12 12 19 27 19h52c15 0 26-7 27-19 1-13-7-25-23-25z" ${f}/><path d="M7.500 91c-.8 14 11 23 26.500 23h52c15.500 0 27.300-9 26.500-23-4 9-13 13-26.500 13H34C20.500 104 11.500 100 7.500 91z" ${sh}/>
<path d="M20 75c10 10 70 10 80 0 4 4-8 13-40 13S16 79 20 75z" ${sh}/><path d="M36 41c-14 0-21 11-18 22 3 11 16 17 42 17s39-6 42-17c3-11-4-22-18-22z" ${f}/>
<path d="M33 48c8 9 46 9 54 0 4 3-5 11-27 11S29 51 33 48z" ${sh}/><path d="M60 7c13 5 22 15 18 27 9 3 11 12 4 17-8 5-36 5-44 0-8-6-2-17 8-19C57 30 64 20 60 7z" ${f}/>
<path d="M45 41c6-4 15-6 20-13M26 58c0-4 2-7 5-9M15 90c0-4 2-7 5-9" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".34"/>
<ellipse cx="29" cy="85" rx="7.5" ry="4.5" fill="#ff7d76" opacity=".55"/><ellipse cx="91" cy="85" rx="7.5" ry="4.5" fill="#ff7d76" opacity=".55"/>${eye(43, -1)}${eye(77, 1)}${mouth}${more}</svg>`);
}
/** Sagoma piccola, senza faccia. */
export const poopMini = (size = 28) => fromSvg(`<svg xmlns="${SVG}" width="${size}" height="${size}" viewBox="0 0 120 120" aria-hidden="true"><path d="M30 70C14 70 6 82 7 95c1 12 12 19 27 19h52c15 0 26-7 27-19 1-13-7-25-23-25z" fill="var(--poop)"/><path d="M36 41c-14 0-21 11-18 22 3 11 16 17 42 17s39-6 42-17c3-11-4-22-18-22z" fill="var(--poop-hi)"/><path d="M60 7c13 5 22 15 18 27 9 3 11 12 4 17-8 5-36 5-44 0-8-6-2-17 8-19C57 30 64 20 60 7z" fill="var(--poop)"/></svg>`);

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
  const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const hex = css => { c.fillStyle = css; c.fillRect(0, 0, 1, 1); return '#' + [...c.getImageData(0, 0, 1, 1).data].slice(0, 3).map(x => x.toString(16).padStart(2, '0')).join(''); };
  const top = hex(getComputedStyle(r).backgroundColor), low = hex(getComputedStyle(document.body).backgroundColor);
  let m = document.querySelector('meta[name=theme-color]'); if (!m) document.head.append(m = h('meta', { name: 'theme-color' })); m.content = top;
  try { const T = window.TronoApp; if (T?.barre) T.barre(top, low, isDark); else T?.theme(low, isDark); } catch {}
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
