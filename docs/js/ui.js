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
    else if (k === 'value' && tag.startsWith('input.range')) el.setAttribute('value', v);
    else if (k === 'value') el.value = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(9).filter(x => x != null && x !== false));
  return el;
}
const fromSvg = s => new DOMParser().parseFromString(s, 'image/svg+xml').documentElement;

const ICONS = {
  addhome: '<rect x="4.5" y="4.5" width="15" height="15" rx="3.5"/><path d="M12 8.5v7M8.5 12h7"/>',
  close: '<path d="m6.5 6.5 11 11m0-11-11 11"/>', share: '<path d="M12 15V4m0 0L8 8m4-4 4 4M5 13v6h14v-6"/>',
  copy: '<path d="M9 9h10v10H9zM15 9V5H5v10h4"/>', check: '<path d="m5.5 12.5 4.3 4.3 8.7-9.3"/>', next: '<path d="M9.5 5.5 16 12l-6.5 6.5"/>',
  download: '<path d="M12 4v11m0 0-4-4m4 4 4-4M5 19.500h14"/>', exit: '<path d="M13 5H5v14h8M10 12h10m0 0-3.5-3.500M20 12l-3.5 3.5"/>',
  trash: '<path d="M5 7h14M9.5 7V4.500h5V7M7 7l.8 12.500h8.400L17 7"/>', users: '<circle cx="9" cy="8.5" r="3.3"/><path d="M3 19c.5-3.5 2.8-5 6-5s5.5 1.5 6 5M15.5 5.500a3.3 3.3 0 0 1 0 6M17.5 14.300c2 .7 3.2 2.2 3.5 4.7"/>',
  user: '<circle cx="12" cy="8.500" r="3.800"/><path d="M4.5 20c.6-4 3.500-6 7.500-6s6.900 2 7.500 6"/>',
  plus: '<circle cx="12" cy="12" r="8.500"/><path d="M12 8.500v7M8.5 12h7"/>',
  image: '<rect x="4" y="5" width="16" height="14" rx="2.500"/><circle cx="9" cy="10" r="1.600"/><path d="m5 17 4.500-4 3 2.500L16 12l4 4"/>',
  camera: '<path d="M4 8.500h3.200L9 6h6l1.800 2.500H20V19H4z"/><circle cx="12" cy="13.3" r="3.4"/>', bell: '<path d="M6.5 16.500v-5.500a5.5 5.5 0 0 1 11 0v5.500l1.500 1.500H5zM10 20.500h4"/>', dots: '<path d="M5.5 12h.01M12 12h.01M18.5 12h.01" stroke-width="3"/>',
  feed: '<rect x="4" y="4.5" width="16" height="6.500" rx="2"/><rect x="4" y="13.5" width="16" height="6.500" rx="2"/>', crown: '<path d="M4.5 17.500 3.5 7.500l5 4L12 5l3.5 6.500 5-4-1 10zM5 20.500h14"/>', eyeoff: '<path d="M4 4l16 16M9.5 6.300A9 9 0 0 1 12 6c5 0 8 4 9 6a14 14 0 0 1-2.700 3.500M6.3 8A14 14 0 0 0 3 12c1 2 4 6 9 6a9 9 0 0 0 3.700-.8"/>',
  star: '<path d="M12 4l2.450 5.100 5.550.750-4.050 3.900 1 5.550L12 16.600 7.050 19.300l1-5.550L4 9.850l5.550-.750z"/>',
  pen: '<path d="M5 19l.8-3.800L16 5l3 3L8.800 18.200z"/>', pause: '<path d="M9 6v12M15 6v12"/>', play: '<path d="M8 5.500v13l10-6.500z"/>', gift: '<path d="M4.5 10h15v10h-15zM3.5 6.500h17V10h-17zM12 6.500V20M12 6.500C10 2 6 3.500 8 6.500M12 6.500c2-4.500 6-3 4 0"/>',
  flame: '<path d="M12 3c.5 3.5 5.5 5.5 5.5 10.500a5.5 5.5 0 0 1-11 0c0-2 1-3.5 2.2-4.5.3 1.5 1 2.3 2 2.500C10.5 8.5 10.7 5.5 12 3z"/>',
  sun: '<circle cx="12" cy="12" r="3.8"/><path d="M12 3.500v2M12 18.500v2M3.5 12h2M18.5 12h2M6 6l1.4 1.400M16.6 16.6 18 18M18 6l-1.4 1.400M7.4 16.6 6 18"/>', moon: '<path d="M19.5 14.500A8 8 0 0 1 9.5 4.500a8 8 0 1 0 10 10z"/>',
};
export const icon = (n, size = 24) => fromSvg(`<svg xmlns="${SVG}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ''}</svg>`);

/** Il simbolo: tre strati e un ricciolo, un colore solo (currentColor). */
export const GLYPH = '<path d="M34 3c10 3.5 14 10 11.5 16.5-1.2 3.6-4 6-7.7 6H25c-8.5 0-9.5-11.5-1.3-13.2C30 11 34.5 9 34 3z"/><rect x="11" y="27.5" width="42" height="14.5" rx="7.25"/><rect x="4" y="44" width="56" height="15.5" rx="7.75"/>';
export const poop = (size = 48) => fromSvg(`<svg xmlns="${SVG}" width="${size}" height="${size}" viewBox="0 0 64 64" fill="currentColor" aria-hidden="true">${GLYPH}</svg>`);

/** Faccia: foto o iniziale, cornice e pallino. Si muove solo con live: in elenco restano ferme, per non pesare. */
export function avatar(m, size = 40, { live = false } = {}) {
  const l = m?.look ?? {};
  return h('span.avatar', { class: live ? 'live' : '', style: { width: size + 'px', height: size + 'px', 'font-size': size * .4 + 'px', '--ah': m?.color ?? 300, '--s': size + 'px' }, 'aria-hidden': 'true' }, m?.photo ? h('img', { src: m.photo, alt: '' }) : [...(m?.name || '?').trim()][0]?.toUpperCase(),
    l.frame && h('i.fr', { class: 'fr-' + l.frame }, l.frame === 'corona' && icon('crown', size * .5), l.frame === 'mosche' && [h('b'), h('b')]), l.dot > 0 && h('i.dot-s', { class: 'd' + l.dot }));
}
/** Foglio dal basso. Torna {close, body}. Si chiude con X, sfondo, tasto indietro. */
export function sheet(title, content, { onClose } = {}) {
  const body = h('.sheet-body', null, content);
  const d = h('dialog.sheet', { 'aria-label': title }, h('.sheet-head', null, h('h2', null, title), h('button.icon-btn', { 'aria-label': 'Chiudi', onclick: () => close() }, icon('close'))), body);
  let done = false;
  const close = () => { if (done) return; done = true; if (d.open) d.close(); d.remove(); onClose?.(); };
  d.addEventListener('close', close); d.shut = close;
  d.addEventListener('click', e => { if (e.target === d) close(); });
  document.body.append(d); d.showModal();
  return { close, body, el: d };
}
/** Chiude il foglio in cima; true se ce n'era uno (tasto indietro Android). */
export function closeTopSheet() { const a = document.querySelectorAll('dialog[open]'); if (!a.length) return false; const d = a[a.length - 1]; d.shut ? d.shut() : d.close(); return true; }

export function confirmSheet(title, text, yes, { danger = true } = {}) {
  return new Promise(res => {
    let ok = false;
    const s = sheet(title, [h('p', null, text), h('button.btn.wide', { class: danger ? 'red' : '', onclick: () => { ok = true; s.close(); } }, yes), h('button.btn.soft.wide', { onclick: () => s.close() }, 'Annulla')], { onClose: () => res(ok) });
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

// --- Chiaro o scuro, salvato su questo dispositivo
export const isDark = () => document.documentElement.dataset.mode === 'dark';
export function setDark(on) { try { localStorage.aspetto = on ? 'scuro' : 'chiaro'; } catch {} document.documentElement.dataset.mode = on ? 'dark' : 'light'; applyTheme(); }
export function applyTheme() {
  const bg = isDark() ? '#121119' : '#f4f5fa', m = document.querySelector('meta[name=theme-color]'); if (m) m.content = bg;
  try { const T = window.TronoApp; if (T?.barre) T.barre(bg, bg, isDark()); else T?.theme(bg, isDark()); } catch {}
}
export const fmtTime = ms => new Date(ms).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
