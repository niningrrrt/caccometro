// Foto dei post: presa dal telefono, rimpicciolita qui. Ridisegnandola spariscono posizione e altri dati nascosti nel file.
import { h, sheet } from './ui.js';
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
export async function pickImage(w, h_, limit) {
  const file = await pickFile(); if (!file) return null; return cover(await decode(file), w, h_, limit);
}
export function cover(img, w, h_, limit) {
  const c = document.createElement('canvas'), x = c.getContext('2d'), k = Math.max(w / img.naturalWidth, h_ / img.naturalHeight); c.width = w; c.height = h_; x.fillStyle = '#fff'; x.fillRect(0, 0, w, h_);
  x.drawImage(img, (w - img.naturalWidth * k) / 2, (h_ - img.naturalHeight * k) / 2, img.naturalWidth * k, img.naturalHeight * k);
  for (const q of [.85, .75, .62, .5, .38, .25]) { const u = c.toDataURL('image/jpeg', q); if (u.length <= limit) return u; }
  throw new Error('Questa foto è troppo pesante: prova con un’altra');
}
const pickFile = () => new Promise(res => { const i = h('input', { type: 'file', accept: 'image/*', hidden: true }); i.addEventListener('change', () => res(i.files[0])); i.addEventListener('cancel', () => res(null)); document.body.append(i); i.click(); setTimeout(() => i.remove(), 6e5); });
/** Regola della casa, una volta sola per telefono. */
function houseRule() {
  try { if (localStorage.fotoRegola) return Promise.resolve(true); } catch {}
  return new Promise(res => {
    let ok = false; const s = sheet('Prima di scattare', [h('p', null, 'Solo la tazza. Mai persone, né pezzi di persone, nemmeno per scherzo.'), h('p.muted', null, 'La foto la vede solo il gruppo ed è cifrata. Puoi toglierla quando vuoi, ma chi la vede può farne uno screenshot.'),
      h('button.btn.wide', { onclick: () => { ok = true; try { localStorage.fotoRegola = '1'; } catch {} s.close(); } }, 'Ho capito, scelgo la foto')], { onClose: () => res(ok) });
  });
}
/** Chiede una foto. null se ci ripensa. */
export async function pickShot() {
  if (!await houseRule()) return null;
  const file = await pickFile();
  return file ? shrink(file) : null;
}
