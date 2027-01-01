// Regole comuni ai due magazzini: pulizia dei dati e contatori annuali.
import { ABC, randomCode } from './crypto.js';

export const emptyState = () => ({ ready: false, uid: null, gid: null, group: null, members: {}, years: {}, logs: [], online: navigator.onLine, pending: 0 });
export const LOG_PAGE = 60;
const PLACES = ['casa', 'scuola', 'lavoro', 'amici', 'fuori', 'viaggio', 'natura'];

/** In console va solo il codice: gli errori di Firebase si portano dietro indirizzi e risposte del server. */
export const errorCode = e => String(e?.code || e?.name || 'errore');
/** Errore nato fuori da un clic: evento `trono-errore` (detail.message). Se nessuno fa preventDefault, esce un toast. */
export function report(message, err) {
  if (err) console.error(message, errorCode(err));
  if (dispatchEvent(new CustomEvent('trono-errore', { detail: { message }, cancelable: true }))) import('./ui.js').then(u => u.toast(message)).catch(() => {});
}

// Via i caratteri invisibili che rovesciano o nascondono il testo (l'a capo resta).
const text = (s, max) => (typeof s === 'string' ? s : typeof s === 'number' ? String(s) : '').replace(/[\u0000-\u0009\u000B-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g, '').slice(0, max).replace(/[\uD800-\uDBFF]$/, '').trim();
const int = (v, lo, hi) => Math.min(hi, Math.max(lo, Math.round(Number(v)) || 0));
/** Identificativo sicuro come chiave di oggetto: niente __proto__, constructor e simili. */
export const okId = s => typeof s === 'string' && /^[A-Za-z0-9]{1,128}$/.test(s) && !(s in {});
export const okGid = s => typeof s === 'string' && s.length === 8 && [...s].every(c => ABC.includes(c));
const JPEG = /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/;
const okEmoji = e => typeof e === 'string' && e.length <= 16 && /^[\p{Extended_Pictographic}\p{Emoji_Component}\u200d\ufe0f]+$/u.test(e);
export function cleanEmoji(e) { if (e && !okEmoji(e)) throw new Error('Reazione non valida'); return e || null; }
export function cleanName(s, what = 'nome') {
  s = text(String(s ?? '').replace(/\s+/g, ' '), 1000);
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
export function checkPassword(p) { if (String(p ?? '').length < 8) throw new Error('La password deve avere almeno 8 caratteri'); return String(p); }
/** Codice invito: primi 8 = gid pubblico, ultimi 8 = segreto che non va mai al server. */
export const newCode = () => randomCode(16);
export function cleanCode(c) {
  c = String(c ?? ''); c = (/invito\/([^/?#&\s]+)/i.exec(c)?.[1] ?? c).toUpperCase().replace(/[^A-Z0-9]/g, ''); // va bene anche il link intero
  if (c.length !== 16 || [...c].some(x => !ABC.includes(x))) throw new Error('Codice non valido: sono 16 lettere e numeri');
  return c;
}
export const colorFrom = name => [...name].reduce((a, c) => (a * 31 + c.codePointAt(0)) % 360, 7);

/** Solo i campi presenti in patch, puliti. */
export function cleanProfile(p) {
  const r = {};
  if (p.name !== undefined) r.name = cleanName(p.name);
  if (p.photo !== undefined) {
    r.photo = p.photo || '';
    if (r.photo && !JPEG.test(r.photo)) throw new Error('Questa foto non va bene');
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
const KEYS = { days: /^(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])$/, types: /^[1-7]$/, hours: /^(\d|1\d|2[0-3])$/, places: new RegExp(`^(${PLACES.join('|')})$`) };
// --- Da qui in giu': dati che arrivano dal server, trattati come ostili. Esce solo cio' che ha tipo e limiti giusti.
/** YearDoc completo: campi mancanti a zero, caselle a zero o inventate tolte. */
export function normYear(d) {
  const r = { uid: d.uid, year: d.year };
  for (const k of NUMS) r[k] = int(d[k], 0, 1e9);
  for (const k of MAPS) r[k] = Object.fromEntries(Object.entries(d[k] && typeof d[k] === 'object' ? d[k] : {}).filter(([c, n]) => KEYS[k].test(c) && n > 0).map(([c, n]) => [c, int(n, 0, 1e6)]));
  return r;
}
export const okYear = (id, d) => okId(d?.uid) && Number.isInteger(d.year) && d.year >= 2000 && d.year <= 2300 && id === `${d.uid}_${d.year}`;
export function addDelta(doc, inc) {
  for (const k in inc) { const [a, b] = k.split('.'); if (b) { const m = doc[a] ??= {}; m[b] = (m[b] || 0) + inc[k]; if (m[b] <= 0) delete m[b]; } else doc[a] = Math.max(0, (doc[a] || 0) + inc[k]); }
  return doc;
}
const millis = t => int(t?.toMillis ? t.toMillis() : t, 0, 9e15);
export const normMember = (uid, d = {}) => ({ uid, name: text(d.name, 24) || 'Senza nome', photo: typeof d.photo === 'string' && d.photo.length < 60000 && JPEG.test(d.photo) ? d.photo : '', color: int(d.color ?? 50, 0, 360), bio: text(d.bio, 160), goal: int(d.goal, 0, 100), joinedAt: millis(d.joinedAt) });
export const normGroup = (gid, d, name) => ({ gid, name: text(name, 24) || 'Gruppo', owner: okId(d.owner) ? d.owner : '', createdAt: millis(d.createdAt), banned: Array.isArray(d.banned) ? d.banned.filter(okId) : [], locked: d.locked === true });
/** null se il log non e' valido. */
export function normLog(id, d) {
  if (!okId(id) || !okId(d?.uid) || !(d.at >= 1e12 && d.at < 1e13)) return null;
  const reactions = Object.fromEntries(Object.entries(d.reactions && typeof d.reactions === 'object' ? d.reactions : {}).filter(([u, e]) => okId(u) && okEmoji(e)));
  return { id, uid: d.uid, at: int(d.at, 1e12, 1e13), tz: int(d.tz, -900, 900) || 0, type: int(d.type, 0, 7), rating: int(d.rating, 0, 5), comment: text(d.comment, 280), place: PLACES.includes(d.place) ? d.place : '', secs: int(d.secs, 0, 86400), reactions };
}
export const heir = members => [...members].sort((a, b) => a.joinedAt - b.joinedAt || (a.uid < b.uid ? -1 : 1))[0];
