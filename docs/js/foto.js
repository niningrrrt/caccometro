// Foto dei post: presa dal telefono, rimpicciolita qui. Ridisegnandola spariscono posizione e altri dati nascosti nel file.
import { h, icon, sheet, toast } from './ui.js';
import { APK_OUT } from './config.js';
const SIDE = 1000, LIMIT = 108000; // caratteri del data URL: circa 80 KB di foto

export async function decode(file) {
  const url = URL.createObjectURL(file), img = new Image();
  try { img.src = url; await img.decode(); return img; } catch { throw new Error('Non riesco ad aprire questa foto: prova con un’altra'); } finally { setTimeout(() => URL.revokeObjectURL(url), 5000); }
}
export async function shrink(file) {
  const img = await decode(file); if (!img.naturalWidth) throw new Error('Non riesco ad aprire questa foto: prova con un’altra');
  for (let side = SIDE; side >= 300; side *= .8) {
    const k = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
    for (const q of [.72, .6, .48]) { const u = c.toDataURL('image/jpeg', q); if (u.length <= LIMIT) return u; }
  }
  throw new Error('Questa foto è troppo pesante: prova con un’altra');
}
/** Foto per il profilo: tagliata al centro nella misura giusta. null se ci ripensa. */
export async function pickImage(w, h_, limit, capture) {
  const file = await pickFile(capture); if (!file) return null; return cover(await decode(file), w, h_, limit);
}
export function cover(img, w, h_, limit) {
  const c = document.createElement('canvas'), x = c.getContext('2d'), k = Math.max(w / img.naturalWidth, h_ / img.naturalHeight); c.width = w; c.height = h_; x.fillStyle = '#fff'; x.fillRect(0, 0, w, h_);
  x.drawImage(img, (w - img.naturalWidth * k) / 2, (h_ - img.naturalHeight * k) / 2, img.naturalWidth * k, img.naturalHeight * k);
  for (const q of [.85, .75, .62, .5, .38, .25]) { const u = c.toDataURL('image/jpeg', q); if (u.length <= limit) return u; }
  throw new Error('Questa foto è troppo pesante: prova con un’altra');
}
/** capture: 'environment' o 'user' = fotocamera subito; niente = galleria. */
const pickFile = capture => new Promise(res => { const i = h('input', { type: 'file', accept: 'image/*', capture, hidden: true }); i.addEventListener('change', () => res(i.files[0])); i.addEventListener('cancel', () => res(null)); document.body.append(i); i.click(); setTimeout(() => i.remove(), 6e5); });
// --- Scatta o Galleria
const old = () => !!window.TronoApp && !window.TronoApp.versione; // APK prima della 4.1: apre solo la galleria
const asked = () => { try { return localStorage.apkNuova === '1'; } catch { return true; } };
/** L'app Android va aggiornata per scattare da qui. */
export const oldApk = old;
export function askUpdate() {
  try { localStorage.apkNuova = '1'; } catch {}
  return sheet('Serve l’app nuova', [h('p', null, 'Per scattare da qui va aggiornata l’app Android. Si fa una volta: scarica, apri il file, conferma. Account e conteggi restano.'), h('a.btn.wide', { href: APK_OUT }, icon('download', 21), 'Scarica l’aggiornamento'), h('p.small.muted', null, 'Intanto puoi usare Galleria.')]);
}
/**
 * I due tasti. pick(capture) -> la foto pronta o null; done(foto). front = fotocamera davanti.
 * Con il mouse un tasto solo; con l'app vecchia "Scatta" propone l'aggiornamento una volta, poi sparisce.
 */
export function photoButtons({ pick, done, front = false }) {
  const touch = matchMedia('(pointer: coarse)').matches || !!window.TronoApp, box = h('.shoot');
  const btn = (cls, ic, t, run) => { const b = h('button.btn', { type: 'button', class: cls, onclick: async () => { b.disabled = true; try { await run(); } catch (e) { toast(e.message || 'Foto non riuscita, riprova'); } finally { b.disabled = false; } } }, icon(ic, 21), t); return b; };
  const go = capture => async () => { const u = await pick(capture); if (u) done(u); };
  const draw = () => box.replaceChildren(...(!touch ? [btn('soft', 'image', 'Scegli una foto', go())] : [!(old() && asked()) && btn('', 'camera', 'Scatta', old() ? () => { askUpdate(); draw(); } : go(front ? 'user' : 'environment')), btn('soft', 'image', 'Galleria', go())].filter(Boolean)));
  draw(); return box;
}
/** La foto scattata mentre Android chiudeva l'app, se c'e'. */
export function lostPhoto() {
  let s = ''; try { s = window.TronoApp?.fotoPersa?.() || ''; } catch {} if (!s) return null;
  const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new Blob([u], { type: 'image/jpeg' });
}
// --- Bozza: esiste solo mentre la fotocamera e' aperta. Se il telefono chiude l'app, al ritorno si riprende da qui.
const DRAFT = 'trono-bozza';
/** Tiene da parte data finche' fn non finisce (kind: 'post' | 'photo' | 'banner'). */
export async function guarded(kind, who, data, fn) {
  try { localStorage[DRAFT] = JSON.stringify({ kind, who, data, t: Date.now() }); } catch {}
  try { return await fn(); } finally { dropDraft(); }
}
export const dropDraft = () => { try { localStorage.removeItem(DRAFT); } catch {} };
/** La bozza rimasta, se e' mia e di meno di un'ora fa. Si legge una volta. */
export function takeDraft(who) { let d = null; try { d = JSON.parse(localStorage[DRAFT]); } catch {} dropDraft(); return d?.who === who && Date.now() - d.t < 36e5 && d.data && typeof d.data === 'object' ? d : null; }

/** Regola della casa, una volta sola per telefono. */
function houseRule() {
  try { if (localStorage.fotoRegola) return Promise.resolve(true); } catch {}
  return new Promise(res => {
    let ok = false; const s = sheet('Prima di scattare', [h('p', null, 'Solo la tazza. Mai persone, né pezzi di persone, nemmeno per scherzo.'), h('p.muted', null, 'La foto la vede solo il gruppo ed è cifrata. Puoi toglierla quando vuoi, ma chi la vede può farne uno screenshot.'),
      h('button.btn.wide', { onclick: () => { ok = true; try { localStorage.fotoRegola = '1'; } catch {} s.close(); } }, 'Ho capito')], { onClose: () => res(ok) });
  });
}
/** Chiede una foto. null se ci ripensa. */
export async function pickShot(capture) {
  if (!await houseRule()) return null;
  const file = await pickFile(capture);
  return file ? shrink(file) : null;
}
