// Regole comuni ai due magazzini: pulizia dei dati e contatori annuali.
export const emptyState = () => ({ ready: false, uid: null, gid: null, group: null, members: {}, years: {}, logs: [], online: navigator.onLine, pending: 0 });
export const LOG_PAGE = 60;
const PLACES = ['casa', 'scuola', 'lavoro', 'amici', 'fuori', 'viaggio', 'natura'];
const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

/** Errore nato fuori da un clic: evento `trono-errore` (detail.message). Se nessuno fa preventDefault, esce un toast. */
export function report(message, err) {
  if (err) console.error(message, err);
  if (dispatchEvent(new CustomEvent('trono-errore', { detail: { message }, cancelable: true }))) import('./ui.js').then(u => u.toast(message)).catch(() => {});
}

const text = (s, max) => String(s ?? '').slice(0, max).replace(/[\uD800-\uDBFF]$/, '').trim();
const int = (v, lo, hi) => Math.min(hi, Math.max(lo, Math.round(Number(v)) || 0));
export function cleanName(s, what = 'nome') {
  s = String(s ?? '').replace(/\s+/g, ' ').trim();
  if (!s) throw new Error(what === 'nome' ? 'Scrivi un nome' : 'Scrivi il nome del gruppo');
  if (s.length > 24) throw new Error('Nome troppo lungo: massimo 24 caratteri');
  return s;
}
/** Nome di accesso: "Nicolò R" e "nicolo r" sono la stessa persona; gli altri simboli restano distinti. */
export function nameKey(name) {
  const k = [...cleanName(name).normalize('NFD').replace(/[\u0300-\u036f\s]/g, '').toLowerCase()].map(c => /[a-z0-9]/.test(c) ? c : `_${c.codePointAt(0).toString(16)}_`).join('');
  if (!k || k.length > 60) throw new Error('Usa un nome con lettere e numeri');
  return k;
}
export function checkPassword(p) { if (String(p ?? '').length < 6) throw new Error('La password deve avere almeno 6 caratteri'); return String(p); }
export const newCode = () => [...crypto.getRandomValues(new Uint32Array(8))].map(n => ABC[n % ABC.length]).join('');
export function cleanCode(c) {
  c = String(c ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (c.length !== 8 || [...c].some(x => !ABC.includes(x))) throw new Error('Codice non valido: sono 8 lettere e numeri');
  return c;
}
export const colorFrom = name => [...name].reduce((a, c) => (a * 31 + c.codePointAt(0)) % 360, 7);

/** Solo i campi presenti in patch, puliti. */
export function cleanProfile(p) {
  const r = {};
  if (p.name !== undefined) r.name = cleanName(p.name);
  if (p.photo !== undefined) {
    r.photo = p.photo || '';
    if (r.photo && !/^data:image\/(jpeg|png|webp);base64,/.test(r.photo)) throw new Error('Questa foto non va bene');
    if (r.photo.length >= 60000) throw new Error('Foto troppo grande');
  }
  if (p.color !== undefined) r.color = int(p.color, 0, 360);
  if (p.bio !== undefined) r.bio = text(p.bio, 160);
  if (p.goal !== undefined) r.goal = int(p.goal, 0, 100);
  return r;
}
/** Log completo e valido (senza id e reazioni). tz = minuti di fuso di chi registra. */
export function cleanLog(l) {
  const at = Math.round(Number(l.at ?? Date.now()));
  if (!(at >= 1e12)) throw new Error('Data non valida');
  if (at > Date.now() + 6e4) throw new Error('Non puoi registrare una cacca nel futuro');
  return { at, tz: (Number.isInteger(l.tz) ? l.tz : -new Date(at).getTimezoneOffset()) || 0, /* mai -0: Firestore lo salva come decimale e le regole lo rifiutano */ type: int(l.type, 0, 7), rating: int(l.rating, 0, 5), comment: text(l.comment, 280), place: PLACES.includes(l.place) ? l.place : '', secs: int(l.secs, 0, 86400) };
}
/** Modifica: se cambia la data si ricalcola il fuso. */
export const patchLog = (old, patch) => cleanLog({ ...old, ...patch, tz: patch.at !== undefined && patch.at !== old.at ? undefined : old.tz });

// --- Contatori: cosa vale un log nel suo anno, come percorsi "days.0131"
function worth(l) {
  const d = new Date(l.at + (l.tz ?? -new Date(l.at).getTimezoneOffset()) * 6e4), p = n => String(n).padStart(2, '0');
  const w = { total: 1, secs: l.secs, timed: l.secs ? 1 : 0, ratingSum: l.rating, rated: l.rating ? 1 : 0, ['days.' + p(d.getUTCMonth() + 1) + p(d.getUTCDate())]: 1, ['hours.' + d.getUTCHours()]: 1 };
  if (l.type) w['types.' + l.type] = 1;
  if (l.place) w['places.' + l.place] = 1;
  return [d.getUTCFullYear(), w];
}
/** Differenza tra due log (uno puo' mancare): { anno: { percorso: n } }, solo cio' che cambia. */
export function delta(before, after) {
  const r = {};
  for (const [l, s] of [[before, -1], [after, 1]]) if (l) { const [y, w] = worth(l); r[y] ??= {}; for (const k in w) r[y][k] = (r[y][k] || 0) + s * w[k]; }
  for (const y in r) { for (const k in r[y]) if (!r[y][k]) delete r[y][k]; if (!Object.keys(r[y]).length) delete r[y]; }
  return r;
}
const MAPS = ['days', 'types', 'hours', 'places'], NUMS = ['total', 'secs', 'timed', 'ratingSum', 'rated'];
/** YearDoc completo: campi mancanti a zero, caselle a zero tolte. */
export function normYear(d) {
  const r = { uid: d.uid, year: d.year };
  for (const k of NUMS) r[k] = Math.max(0, d[k] || 0);
  for (const k of MAPS) r[k] = Object.fromEntries(Object.entries(d[k] || {}).filter(([, n]) => n > 0));
  return r;
}
export function addDelta(doc, inc) {
  for (const k in inc) { const [a, b] = k.split('.'); if (b) { const m = doc[a] ??= {}; m[b] = (m[b] || 0) + inc[k]; if (m[b] <= 0) delete m[b]; } else doc[a] = Math.max(0, (doc[a] || 0) + inc[k]); }
  return doc;
}
export const normMember = (uid, d = {}) => ({ uid, name: d.name || 'Senza nome', photo: d.photo || '', color: d.color ?? 50, bio: d.bio || '', goal: d.goal || 0, joinedAt: d.joinedAt || 0 });
export const normLog = (id, d) => ({ id, uid: d.uid, at: d.at, tz: d.tz, type: d.type || 0, rating: d.rating || 0, comment: d.comment || '', place: d.place || '', secs: d.secs || 0, reactions: { ...d.reactions } });
export const heir = members => [...members].sort((a, b) => a.joinedAt - b.joinedAt || (a.uid < b.uid ? -1 : 1))[0];
