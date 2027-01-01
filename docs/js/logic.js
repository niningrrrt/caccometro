// Regole comuni ai due magazzini: pulizia dei dati e contatori annuali.
import { ABC, randomCode } from './crypto.js';

export const emptyState = () => ({ ready: false, uid: null, gid: null, group: null, members: {}, years: {}, logs: [], posts: [], vibes: [], online: navigator.onLine, pending: 0 });
export const LOG_PAGE = 40, POST_PAGE = 100;
/** La bacheca in ascolto parte dal lunedi' della settimana scorsa: serve per la vincitrice appena passata. */
export const postsFrom = (now = new Date()) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - (now.getDay() + 6) % 7 - 7).getTime();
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

// --- Aspetto del profilo: viaggia cifrato in un campo solo. Gli id sconosciuti non fanno danni: semplicemente non hanno uno stile.
const id = s => typeof s === 'string' && /^[a-z]{1,12}$/.test(s) ? s : '';
export function cleanLook(l) {
  if (typeof l === 'string') try { l = JSON.parse(l); } catch { l = null; }
  l = l && typeof l === 'object' ? l : {}; const e = okEmoji(l.se) ? l.se : '', t = text((typeof l.st === 'string' ? l.st : '').replace(/\s+/g, ' '), 60);
  return { frame: id(l.frame), fx: id(l.fx), name: id(l.name), banner: id(l.banner), bt: l.banner === 'foto' ? int(l.bt, 0, 1e13) : 0, dot: int(l.dot, 0, 3), se: e, st: t, su: e || t ? int(l.su, 0, 1e13) : 0, hush: l.hush === true };
}
/** "" se e' tutto com'era all'inizio: cosi' chi non tocca niente non scrive il campo nuovo. */
export function packLook(l) { const c = Object.fromEntries(Object.entries(cleanLook(l)).filter(([, v]) => v)); return Object.keys(c).length ? JSON.stringify(c) : ''; }
/** Status ancora valido, o null. */
export const statusOf = (m, now = Date.now()) => { const l = m?.look; return l && (l.se || l.st) && (!l.su || l.su > now) ? { emoji: l.se, text: l.st } : null; };
// --- Achievement presi: {got: {id: giorno}, pin: [fino a 3 in vetrina]}. Giorno = giorni dal 1970. Gli id sconosciuti si tengono: possono venire da una versione piu' nuova.
const medal = s => typeof s === 'string' && /^[a-z]{1,16}$/.test(s) && !(s in {});
export function cleanMedals(m) {
  if (typeof m === 'string') try { m = JSON.parse(m); } catch { m = null; }
  m = m && typeof m === 'object' ? m : {}; const g = m.got && typeof m.got === 'object' ? m.got : {}, got = Object.fromEntries(Object.entries(g).filter(([k, d]) => medal(k) && d > 0).slice(0, 80).map(([k, d]) => [k, int(d, 1, 99999)]));
  return { got, pin: [...new Set(Array.isArray(m.pin) ? m.pin : [])].filter(k => medal(k) && k in got).slice(0, 3) };
}
export function packMedals(m) { const c = cleanMedals(m); return Object.keys(c.got).length ? JSON.stringify(c) : ''; }
/** Una volta presi non si perdono: unisce tutto, vale la data piu' vecchia. La vetrina e' quella di a, se dice qualcosa. */
export function mergeMedals(a, b) { a = cleanMedals(a); b = cleanMedals(b); const got = { ...b.got }; for (const k in a.got) got[k] = Math.min(a.got[k], got[k] ?? 99999); return cleanMedals({ got, pin: a.pin.length ? a.pin : b.pin }); }
/** Uscendo dal gruppo la foto del banner resta la' e viene cancellata: qui si torna a quello semplice. */
export const withoutShot = l => l?.banner === 'foto' ? { ...l, banner: '', bt: 0 } : l;
export function cleanBanner(s) { if (s && !(typeof s === 'string' && s.length <= 74000 && JPEG.test(s))) throw new Error('Questa foto non va bene'); return s || ''; }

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
  if (p.look !== undefined) r.look = cleanLook(p.look);
  return r;
}
// --- Il post: cio' che si racconta di una cacca. Potenza e consistenza 1-100, 0 = non detto.
/** Consistenza (1 liquida, 100 dura) -> scala di Bristol, quella dei contatori. */
export const bristol = c => !c ? 0 : c <= 12 ? 7 : c <= 30 ? 6 : c <= 45 ? 5 : c <= 60 ? 4 : c <= 78 ? 3 : c <= 92 ? 2 : 1;
export const cleanTag = t => text(String(t ?? '').replace(/[#@\s]+/g, ' '), 200).toLowerCase().slice(0, 24).trim();
const list = (v, clean, n) => [...new Set((Array.isArray(v) ? v : []).slice(0, 60).map(clean).filter(Boolean))].slice(0, n);
const more = l => ({ power: int(l.power, 0, 100), cons: int(l.cons, 0, 100), tags: list(l.tags, t => typeof t === 'string' ? cleanTag(t) : '', 8), pals: list(l.pals, u => okId(u) ? u : '', 20) });
/** I pezzi del post che viaggiano cifrati insieme, in un campo solo. "" se non c'e' niente. */
export function packMore(l) { const m = more(l); return m.power || m.cons || m.tags.length || m.pals.length ? JSON.stringify(m) : ''; }
export function openMore(s) { try { return more(JSON.parse(s) ?? {}); } catch { return more({}); } }
/** Vale come post (e va in bacheca) se racconta qualcosa. */
export const isPost = l => !!(l.comment || l.photo || packMore(l));
export function cleanVote(n) { if (n && !(Number.isInteger(n) && n >= 1 && n <= 10)) throw new Error('Il voto va da 1 a 10'); return n || 0; }
const SHOT = 150000; // lunghezza massima del data URL di una foto: circa 110 KB
export function cleanShot(s) { if (s && !(typeof s === 'string' && s.length <= SHOT && JPEG.test(s))) throw new Error('Questa foto non va bene'); return s || ''; }
/** Puo' dire se la foto e' vera: l'admin. Il capo solo se l'admin non c'e' o se la foto e' sua. Mai sulla propria. */
export const canCheck = (g, me, l) => !!l.photo && l.uid !== me && (g.admin === me || (g.owner === me && (!g.admin || g.admin === l.uid)));
export const canHide = (g, me, l) => !!l.photo && (g.admin === me || g.owner === me);

/** Log completo e valido (senza id, reazioni, voti e foto). tz = minuti di fuso di chi registra. */
export function cleanLog(l) {
  const at = Math.round(Number(l.at ?? Date.now()));
  if (!(at >= 1e12)) throw new Error('Data non valida');
  if (at > Date.now() + 6e4) throw new Error('Non puoi registrare una cacca nel futuro');
  return { at, tz: (Number.isInteger(l.tz) ? l.tz : -new Date(at).getTimezoneOffset()) || 0, /* mai -0: Firestore lo salva come decimale e le regole lo rifiutano */ type: bristol(int(l.cons, 0, 100)) || int(l.type, 0, 7), rating: int(l.rating, 0, 5), comment: text(l.comment, 280), place: PLACES.includes(l.place) ? l.place : '', secs: int(l.secs, 0, 86400), ...more(l) };
}
/** Modifica: se cambia la data si ricalcola il fuso. */
export const patchLog = (old, patch) => cleanLog({ ...old, ...(patch.cons === 0 && old.cons ? { type: 0 } : {}), ...patch, tz: patch.at !== undefined && patch.at !== old.at ? undefined : old.tz });

/** L'ora di chi ha registrato, da leggere con getUTC*. */
export const localDate = l => new Date(l.at + (l.tz ?? -new Date(l.at).getTimezoneOffset()) * 6e4);
// --- Messaggi vivi: freno alle scritture, per telefono. "Scrivo" al massimo ogni 5 minuti, "sono qui" ogni 30, 12 al giorno in tutto.
export function mayVibe(k, now = Date.now(), box = localStorage) {
  const day = Math.floor(now / 864e5); let s = {}; try { s = JSON.parse(box['trono-vivi']) || {}; } catch {}
  if (s.day !== day) s = { t: s.t || 0, day, n: 0 };
  if (s.n >= 12 || now - s.t < (k === 1 ? 3e5 : 18e5)) return false;
  try { box['trono-vivi'] = JSON.stringify({ t: now, day, n: s.n + 1 }); } catch {} return true;
}
// --- Contatori: cosa vale un log nel suo anno, come percorsi "days.0131"
function worth(l) {
  const d = localDate(l), p = n => String(n).padStart(2, '0');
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
export const normMember = (uid, d = {}) => ({ uid, name: text(d.name, 24) || 'Senza nome', photo: typeof d.photo === 'string' && d.photo.length < 60000 && JPEG.test(d.photo) ? d.photo : '', color: int(d.color ?? 50, 0, 360), bio: text(d.bio, 160), goal: int(d.goal, 0, 100), joinedAt: millis(d.joinedAt), look: cleanLook(d.look), medals: cleanMedals(d.medals) });
export const normGroup = (gid, d, name) => ({ gid, name: text(name, 24) || 'Gruppo', owner: okId(d.owner) ? d.owner : '', admin: okId(d.admin) ? d.admin : '', createdAt: millis(d.createdAt), banned: Array.isArray(d.banned) ? d.banned.filter(okId) : [], locked: d.locked === true });
/** null se il log non e' valido. */
export function normLog(id, d) {
  if (!okId(id) || !okId(d?.uid) || !(d.at >= 1e12 && d.at < 1e13)) return null;
  const reactions = Object.fromEntries(Object.entries(d.reactions && typeof d.reactions === 'object' ? d.reactions : {}).filter(([u, e]) => okId(u) && okEmoji(e)));
  const votes = Object.fromEntries(Object.entries(d.votes && typeof d.votes === 'object' ? d.votes : {}).filter(([u, n]) => okId(u) && u !== d.uid && Number.isInteger(n) && n >= 1 && n <= 10));
  return { id, uid: d.uid, at: int(d.at, 1e12, 1e13), tz: int(d.tz, -900, 900) || 0, type: int(d.type, 0, 7), rating: int(d.rating, 0, 5), comment: text(d.comment, 280), place: PLACES.includes(d.place) ? d.place : '', secs: int(d.secs, 0, 86400), reactions, ...more(d), p: d.p >= 1e12 && d.p < 1e13 ? int(d.p, 1e12, 1e13) : 0, photo: d.photo === true, votes, check: int(d.check, 0, 2), hide: d.hide === true };
}
export const heir = members => [...members].sort((a, b) => a.joinedAt - b.joinedAt || (a.uid < b.uid ? -1 : 1))[0];
