// Foto profilo: scelta, ritaglio tondo, compressione. Esce un data URL JPEG 256x256 sotto i 40 KB.
import { h, icon, sheet, toast } from './ui.js';

const OUT = 256, MAX_OUT = 40000, MAX_FILE = 25 * 1024 * 1024, MAX_ZOOM = 6;

/** Apre la galleria. Va chiamata dentro un tocco. -> File | null */
const chooseFile = () => new Promise(res => {
  const i = h('input', { type: 'file', accept: 'image/*', hidden: true });
  const end = f => { i.remove(); res(f); };
  i.addEventListener('change', () => end(i.files[0] || null));
  i.addEventListener('cancel', () => end(null));
  document.body.append(i); i.click();
});

/** File -> canvas gia' raddrizzato (EXIF) e ridotto. */
async function load(file) {
  if (file.type && !file.type.startsWith('image/')) throw new Error('Questo file non è un’immagine. Scegli una foto.');
  if (file.size > MAX_FILE) throw new Error('Foto troppo pesante: il massimo è 25 MB.');
  let bmp;
  try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch {
    // Safari vecchi: stessa cosa passando da un'immagine normale
    const url = URL.createObjectURL(file), i = new Image();
    try { i.src = url; await i.decode(); bmp = await createImageBitmap(i); } catch { throw new Error('Non riesco ad aprire questa foto. Prova con un JPG o un PNG.'); } finally { URL.revokeObjectURL(url); }
  }
  const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const c = h('canvas', { width: Math.max(1, Math.round(bmp.width * k)), height: Math.max(1, Math.round(bmp.height * k)) });
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high';
  g.drawImage(bmp, 0, 0, c.width, c.height); bmp.close();
  return c;
}

function encode(c) {
  let url = '';
  for (let q = .9; q > .05; q -= .1) { url = c.toDataURL('image/jpeg', q); if (url.length <= MAX_OUT) return url; }
  throw new Error('Foto troppo complicata da comprimere, scegline un’altra.');
}

/** Ritaglio. -> data URL | null se chiuso. */
export async function cropPhoto(file) {
  const img = await load(file);
  return new Promise(res => {
    let result = null, zoom = 1, cx = img.width / 2, cy = img.height / 2, size = 300;
    const base = () => size / Math.min(img.width, img.height), k = () => base() * zoom;   // k = pixel a schermo per pixel della foto
    const view = h('canvas.pr-crop', { tabindex: 0, role: 'img', 'aria-label': 'Foto da ritagliare. Trascina o usa le frecce per spostarla.' });
    const mini = h('canvas.pr-crop-mini', { width: 128, height: 128, 'aria-hidden': 'true' });
    const range = h('input.pr-range', { type: 'range', min: 0, max: 100, step: 1, value: 0, 'aria-label': 'Ingrandimento', oninput: () => zoomAt(MAX_ZOOM ** (range.value / 100)) });

    const paint = (c, px) => {
      const g = c.getContext('2d'), side = size / k();
      g.imageSmoothingQuality = 'high'; g.drawImage(img, cx - side / 2, cy - side / 2, side, side, 0, 0, px, px);
      return g;
    };
    function draw() {
      const half = size / k() / 2;
      cx = Math.min(img.width - half, Math.max(half, cx)); cy = Math.min(img.height - half, Math.max(half, cy));
      const g = paint(view, view.width), w = view.width;
      g.fillStyle = 'rgba(0,0,0,.52)'; g.beginPath(); g.rect(0, 0, w, w); g.arc(w / 2, w / 2, w / 2 - 3, 0, 7); g.fill('evenodd');
      g.strokeStyle = '#fff'; g.lineWidth = w / 150; g.beginPath(); g.arc(w / 2, w / 2, w / 2 - 3, 0, 7); g.stroke();
      paint(mini, 128);
    }
    /** Zoom tenendo fermo il punto (x,y) del riquadro. */
    function zoomAt(z, x = size / 2, y = size / 2) {
      const a = k(); zoom = Math.min(MAX_ZOOM, Math.max(1, z)); const b = k();
      cx += (x - size / 2) * (1 / a - 1 / b); cy += (y - size / 2) * (1 / a - 1 / b);
      range.value = Math.log(zoom) / Math.log(MAX_ZOOM) * 100; draw();
    }
    const fingers = new Map(), pos = e => { const r = view.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    view.addEventListener('pointerdown', e => { if (fingers.size < 2) { try { view.setPointerCapture(e.pointerId); } catch {} fingers.set(e.pointerId, pos(e)); } });
    view.addEventListener('pointermove', e => {
      const was = fingers.get(e.pointerId); if (!was) return;
      const now = pos(e), other = [...fingers].find(([id]) => id !== e.pointerId)?.[1];
      fingers.set(e.pointerId, now);
      if (!other) { cx -= (now.x - was.x) / k(); cy -= (now.y - was.y) / k(); return draw(); }
      cx -= (now.x - was.x) / 2 / k(); cy -= (now.y - was.y) / 2 / k();
      const d = p => Math.hypot(p.x - other.x, p.y - other.y);
      zoomAt(zoom * d(now) / Math.max(1, d(was)), (now.x + other.x) / 2, (now.y + other.y) / 2);
    });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) view.addEventListener(t, e => fingers.delete(e.pointerId));
    view.addEventListener('wheel', e => { e.preventDefault(); const p = pos(e); zoomAt(zoom * Math.exp(-e.deltaY / 400), p.x, p.y); }, { passive: false });
    view.addEventListener('keydown', e => {
      const m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!m) return;
      e.preventDefault(); cx += m[0] * 12 / k(); cy += m[1] * 12 / k(); draw();
    });

    const s = sheet('Inquadra la foto', [view,
      h('.row', null, mini, h('label.grow.field', null, 'Ingrandisci', range)),
      h('button.btn.wide', { onclick: () => {
        const c = h('canvas', { width: OUT, height: OUT }); paint(c, OUT);
        try { result = encode(c); s.close(); } catch (e) { toast(e.message); }
      } }, icon('check', 20), 'Usa questa foto')], { onClose: () => { ro.disconnect(); res(result); } });
    const fit = () => { size = view.clientWidth || 300; const d = Math.min(3, devicePixelRatio || 1); view.width = view.height = Math.round(size * d); draw(); };
    const ro = new ResizeObserver(fit); ro.observe(view); fit();
  });
}

/** Scelta + ritaglio. -> data URL | null. Gli errori li mostra da se'. */
export async function pickPhoto() {
  const f = await chooseFile(); if (!f) return null;
  try { return await cropPhoto(f); } catch (e) { toast(e.message); return null; }
}

/** Tocco sulla foto: la sceglie, o chiede se cambiarla o toglierla. save('') = tolta. */
export async function editPhoto(current, save) {
  const pick = async () => { const p = await pickPhoto(); if (p) await save(p); };
  if (!current) return pick();
  const s = sheet('Foto profilo', [h('img.pr-photo-big', { src: current, alt: 'La tua foto attuale' }),
    h('button.btn.wide', { onclick: () => { s.close(); pick(); } }, icon('camera', 20), 'Scegli un’altra foto'),
    h('button.btn.danger.wide', { onclick: () => { s.close(); save(''); } }, 'Togli la foto')]);
}
