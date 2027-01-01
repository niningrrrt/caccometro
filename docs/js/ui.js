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
  close: '<path d="m6.5 6.5 11 11m0-11-11 11"/>', share: '<path d="M12 15V4m0 0L8 8m4-4 4 4M5 13v6h14v-6"/>',
  copy: '<path d="M9 9h10v10H9zM15 9V5H5v10h4"/>', check: '<path d="m5.5 12.5 4.3 4.3 8.7-9.3"/>', next: '<path d="M9.5 5.5 16 12l-6.5 6.5"/>',
  download: '<path d="M12 4v11m0 0-4-4m4 4 4-4M5 19.500h14"/>', exit: '<path d="M13 5H5v14h8M10 12h10m0 0-3.5-3.500M20 12l-3.5 3.5"/>',
  trash: '<path d="M5 7h14M9.5 7V4.500h5V7M7 7l.8 12.500h8.400L17 7"/>', users: '<circle cx="9" cy="8.5" r="3.3"/><path d="M3 19c.5-3.5 2.8-5 6-5s5.5 1.5 6 5M15.5 5.500a3.3 3.3 0 0 1 0 6M17.5 14.300c2 .7 3.2 2.2 3.5 4.7"/>',
  flame: '<path d="M12 3c.5 3.5 5.5 5.5 5.5 10.500a5.5 5.5 0 0 1-11 0c0-2 1-3.5 2.2-4.5.3 1.5 1 2.3 2 2.500C10.5 8.5 10.7 5.5 12 3z"/>',
  sun: '<circle cx="12" cy="12" r="3.8"/><path d="M12 3.500v2M12 18.500v2M3.5 12h2M18.5 12h2M6 6l1.4 1.400M16.6 16.6 18 18M18 6l-1.4 1.400M7.4 16.6 6 18"/>', moon: '<path d="M19.5 14.500A8 8 0 0 1 9.5 4.500a8 8 0 1 0 10 10z"/>',
};
export const icon = (n, size = 24) => fromSvg(`<svg xmlns="${SVG}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ''}</svg>`);

/** Il simbolo: tre strati e un ricciolo, un colore solo (currentColor). */
export const GLYPH = '<path d="M34 3c10 3.5 14 10 11.5 16.5-1.2 3.6-4 6-7.7 6H25c-8.5 0-9.5-11.5-1.3-13.2C30 11 34.5 9 34 3z"/><rect x="11" y="27.5" width="42" height="14.5" rx="7.25"/><rect x="4" y="44" width="56" height="15.5" rx="7.75"/>';
export const poop = (size = 48) => fromSvg(`<svg xmlns="${SVG}" width="${size}" height="${size}" viewBox="0 0 64 64" fill="currentColor" aria-hidden="true">${GLYPH}</svg>`);

export const avatar = (m, size = 40) => h('span.avatar', { style: { width: size + 'px', height: size + 'px', 'font-size': size * .4 + 'px', '--ah': m?.color ?? 300 }, 'aria-hidden': 'true' }, (m?.name || '?').trim().slice(0, 1).toUpperCase());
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
