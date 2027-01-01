// L'immagine da condividere: 1080 x 1920, disegnata sul telefono. Dentro solo i numeri di chi la condivide.
import { GLYPH, toast } from './ui.js';
const MONTHS = ['Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno', 'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre'];

export async function drawCard(d, name, bro) {
  const W = 1080, H = 1920, c = document.createElement('canvas'), x = c.getContext('2d'), m = d.my; c.width = W; c.height = H;
  try { await Promise.all(['600 40px Poppins', '500 40px Poppins'].map(f => document.fonts.load(f))); } catch {}
  const g = x.createLinearGradient(0, 0, W * .5, H); g.addColorStop(0, '#6a38e0'); g.addColorStop(1, '#46209f'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  const glyph = (X, Y, s, color) => { const el = new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg">${GLYPH}</svg>`, 'image/svg+xml').documentElement; x.save(); x.translate(X, Y); x.scale(s / 64, s / 64); x.fillStyle = color; for (const e of el.children) { if (e.tagName === 'path') x.fill(new Path2D(e.getAttribute('d'))); else { const a = k => +e.getAttribute(k); x.beginPath(); x.roundRect(a('x'), a('y'), a('width'), a('height'), a('rx')); x.fill(); } } x.restore(); };
  glyph(560, 60, 620, 'rgba(255,255,255,.09)');
  const text = (t, X, Y, size, { w = 600, color = '#fff', align = 'left', max = W - 180 } = {}) => { x.textAlign = align; x.fillStyle = color; do { x.font = `${w} ${size}px Poppins, system-ui, sans-serif`; size -= 2; } while (x.measureText(t).width > max && size > 20); x.fillText(t, X, Y); };
  text('Bwrapped', 90, 200, 84); text(String(d.year), 90, 300, 84, { color: '#c9b6fb' });
  text(name, 90, 440, 48, { w: 500 }); text(String(m.total), 84, 780, 360); text('cacche in un anno', 90, 860, 50, { w: 500 });
  x.fillStyle = '#fff'; x.beginPath(); x.roundRect(60, 960, W - 120, 800, 48); x.fill();
  const rows = [['Carattere', m.type.name], ['Serie record', `${m.streak} giorni`], ['Mese migliore', MONTHS[d.topMonth] ?? '–'], m.powered ? ['Potenza media', `${Math.round(m.avgPower)} su 100`] : ['Giorni attivi', String(m.days)], m.tags[0] ? ['Tag preferito', m.tags[0][0]] : ['Ora preferita', `le ${Math.max(0, d.topHour)}`], bro ? ['Poop bro', bro] : ['Posto nel gruppo', `${d.rank}°`]];
  rows.forEach(([a, b], i) => { const y = 1070 + i * 122; text(a, 120, y, 38, { w: 500, color: '#6c697e' }); text(b, W - 120, y, 46, { color: '#1e1b2e', align: 'right', max: 500 }); if (i < rows.length - 1) { x.fillStyle = '#e7e6f0'; x.fillRect(120, y + 46, W - 240, 3); } });
  glyph(90, 1808, 56, '#fff'); text('Caccometro', 166, 1850, 42);
  return c;
}
export async function shareCard(d, name, group, bro) {
  const c = await drawCard(d, name, bro), file = `bwrapped-${d.year}`;
  if (window.TronoApp?.save) return window.TronoApp.save(file, 'image/png', c.toDataURL('image/png').split(',')[1]);
  const blob = await new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('vuota')), 'image/png')), f = new File([blob], file + '.png', { type: 'image/png' });
  if (navigator.canShare?.({ files: [f] })) return navigator.share({ files: [f] });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); toast('Immagine salvata nei download');
}
