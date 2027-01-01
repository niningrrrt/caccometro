// Magazzino di prova: tutto in localStorage, niente rete.
// ?demo        -> gia' entrato come "Ale" (password demo123), gruppo finto, invito TRPPA234PRVA5678
// ?demo=nuovo  -> da zero a ogni caricamento, solo in memoria; per provare "entra con codice" usa TRPPA234PRVA5678
import { emptyState, LOG_PAGE, report, cleanName, nameKey, checkPassword, cleanEmoji, newCode, cleanCode, colorFrom, cleanProfile, cleanLog, patchLog, delta, addDelta, normYear, normMember, normLog, heir } from './logic.js';

const KEY = 'demo.db', DAY = 864e5, CODE = 'TRPPA234', SECRET = 'PRVA5678';
const fresh = new URLSearchParams(location.search).get('demo') === 'nuovo';
let db, emit = () => {}, warned = false;

// --- Dati finti (sempre gli stessi: generatore a seme fisso per giorno e persona)
const PEOPLE = [
  { uid: 'io', name: 'Ale', color: 262, bio: 'Costanza prima di tutto', goal: 9, rate: 1.25, home: .6 },
  { uid: 'marta', name: 'Marta', color: 330, bio: 'Puntuale come un treno svizzero', goal: 7, rate: 1.05, home: .85 },
  { uid: 'tommi', name: 'Tommaso', color: 25, bio: 'Detentore del record di durata', goal: 12, rate: 1.55, home: .5 },
  { uid: 'giulia', name: 'Giulia', color: 165, bio: 'Fibre, acqua e pazienza', goal: 8, rate: 1.15, home: .75 },
  { uid: 'pietro', name: 'Pietro', color: 95, bio: 'Solo a casa mia, grazie', goal: 0, rate: .8, home: .96 },
];
const COMMENTS = ['Un capolavoro, peccato non poterlo esporre', 'Veloce e indolore', 'Ho finito tutti i video da guardare', 'Carta quasi finita, momento di tensione', 'Merito del kebab di ieri', 'Il caffè ha fatto il suo dovere', 'Mi sento un chilo in meno', 'Gambe addormentate', 'Tempismo perfetto, come sempre', 'Nuovo record personale', 'Poteva andare peggio', 'La pausa migliore della giornata', 'Esperienza da dimenticare', 'Le lenticchie non perdonano', 'Silenzio, concentrazione, risultato', 'Ho risolto un problema di fisica nel frattempo', 'Qualcuno ha bussato tre volte', 'Dieci minuti di pace', 'Oggi niente da segnalare', 'Troppa pizza, zero rimpianti', 'Sveglia naturale', 'Da raccontare ai nipoti', 'Mi hanno dato per disperso', 'Standard elevatissimo', 'Ci rivediamo domani'];
const EMOJI = ['👏', '😂', '👑', '🤢', '🔥', '🫡'];
function rng(a) { return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const pick = (r, pairs) => { let x = r() * pairs.reduce((s, p) => s + p[1], 0); for (const [v, w] of pairs) if ((x -= w) < 0) return v; return pairs[0][0]; };
const midnight = (off = 0) => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + off); };
const dayNo = d => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY);

function fillDays(g, from, people) {
  const today = dayNo(new Date()), ids = PEOPLE.map(p => p.uid).filter(u => g.members[u]);
  for (let n = from; n <= today; n++) {
    const day = midnight(n - today), md = day.getMonth() * 100 + day.getDate(), school = day.getDay() > 0 && day.getDay() < 6 && md > 6 && md < 1123 && !(md > 508 && md < 812); // niente scuola d'estate e a Natale
    for (const p of people) {
      const r = rng(n * 97 + p.uid.charCodeAt(0) * 7919 + p.uid.length * 31), x = r() * p.rate * 2;
      for (let i = 0, c = Math.min(4, Math.floor(x) + (r() < x % 1 ? 1 : 0)); i < c; i++) {
        const h = pick(r, [[7, 24], [8, 20], [9, 8], [10, 7], [11, 6], [13, 8], [14, 12], [15, 7], [17, 5], [19, 6], [21, 9], [22, 6], [23, 3], [1, 1]]);
        const at = new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, Math.floor(r() * 60), Math.floor(r() * 60)).getTime();
        const place = r() < .08 ? '' : school && h > 7 && h < 14 && r() > p.home ? 'scuola' : r() < p.home ? 'casa' : pick(r, [['amici', 5], ['fuori', 4], ['viaggio', 2], ['natura', 1], ['lavoro', 1]]);
        const type = pick(r, [[0, 1], [1, .6], [2, 1.4], [3, 3], [4, 6], [5, 1.6], [6, 1.2], [7, .5]]), rating = r() < .25 ? 0 : Math.max(1, Math.min(5, Math.round((type === 4 ? 4.4 : type === 3 ? 3.8 : 2.6) + r() * 1.6 - .8)));
        const secs = r() < .55 ? Math.round(90 + r() * r() * 1100) : 0, comment = r() < .3 ? COMMENTS[Math.floor(r() * COMMENTS.length)] : '', reactions = {};
        for (const u of ids) if (u !== p.uid && r() < (comment ? .35 : .1)) reactions[u] = EMOJI[Math.floor(r() * EMOJI.length)];
        if (at < Date.now()) put(g, { id: `d${n}${p.uid}${i}`, uid: p.uid, ...cleanLog({ at, type, rating, comment, place, secs }), reactions });
      }
    }
  }
  g.filled = today; sortLogs(g);
}
function seed() {
  const start = midnight(-243), d = { v: 2, me: fresh ? null : 'io', users: {}, groups: {} };
  const people = fresh ? PEOPLE.slice(1) : PEOPLE, g = d.groups[CODE] = { secret: SECRET, info: { name: 'I Regolari', owner: people[0].uid, createdAt: start.getTime(), banned: [], locked: false }, members: {}, years: {}, logs: [] };
  people.forEach((p, i) => {
    const prof = { name: p.name, photo: '', color: p.color, bio: p.bio, goal: p.goal };
    d.users[p.uid] = { ...prof, key: nameKey(p.name), pass: hash('demo123'), gid: CODE, saved: {} };
    g.members[p.uid] = { ...prof, joinedAt: start.getTime() + i * 36e5 };
  });
  fillDays(g, dayNo(start), people);
  return d;
}
function load() {
  if (fresh) return seed();
  try {
    const d = JSON.parse(localStorage.getItem(KEY));
    if (d?.v === 2 && d.users && d.groups && (!d.me || d.users[d.me])) {
      const g = d.groups[CODE], today = dayNo(new Date());
      if (g?.filled < today) fillDays(g, g.filled + 1, PEOPLE.filter(p => p.uid !== 'io' && g.members[p.uid]));
      return d;
    }
  } catch (e) { console.warn('Dati di prova rovinati: li rifaccio', e); }
  return seed();
}

// --- Attrezzi
const hash = s => { let a = 5381; for (const c of String(s)) a = Math.imul(a, 33) ^ c.codePointAt(0); return a & 0xffff; }; // solo 16 bit apposta: da qui non si risale alla password
const sortLogs = g => g.logs.sort((a, b) => b.at - a.at);
function bump(g, uid, inc) {
  for (const y in inc) { const id = `${uid}_${y}`, doc = addDelta(g.years[id] ?? normYear({ uid, year: +y }), inc[y]); if (doc.total > 0) g.years[id] = doc; else delete g.years[id]; }
}
function put(g, log) { g.logs.push(log); bump(g, log.uid, delta(null, log)); }
const user = () => db.users[db.me] ?? fail('Prima devi entrare');
const group = () => db.groups[user().gid] ?? fail('Prima entra in un gruppo');
const fail = m => { throw new Error(m); };
const profileOf = u => ({ name: u.name, photo: u.photo, color: u.color, bio: u.bio, goal: u.goal });
const check = (u, p) => { if (!u || u.pass !== hash(p)) fail('Nome o password sbagliati'); };
const byKey = k => Object.entries(db.users).find(([, u]) => u.key === k);
function ownLog(id) { const g = group(), l = g.logs.find(x => x.id === id); if (!l) fail('Questa cacca non esiste più'); if (l.uid !== db.me) fail('Puoi cambiare solo le tue'); return [g, l]; }

function build() {
  const s = { ...emptyState(), ready: true }, u = db.users[db.me];
  if (!u) return s;
  s.uid = db.me;
  const g = db.groups[u.gid];
  if (!g) { s.members[s.uid] = normMember(s.uid, u); return s; }
  s.gid = u.gid; s.group = structuredClone({ gid: u.gid, ...g.info, invite: u.gid + g.secret });
  for (const id in g.members) s.members[id] = normMember(id, g.members[id]);
  for (const id in g.years) if (s.members[g.years[id].uid]) s.years[id] = normYear(g.years[id]);
  s.logs = g.logs.filter(l => s.members[l.uid]).slice(0, LOG_PAGE).map(l => normLog(l.id, l));
  return s;
}
function save() {
  if (!fresh) try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { if (!warned) { warned = true; report('Memoria del telefono piena: la prova funziona, ma non viene salvata', e); } }
  emit(build());
}
/** Cambia gruppo (o esce, con gid null) portandosi dietro profilo e anni. */
function move(gid) {
  const uid = db.me, u = user(), g = db.groups[u.gid];
  if (g) {
    for (const id in g.years) if (g.years[id].uid === uid) { u.saved[g.years[id].year] = g.years[id]; delete g.years[id]; }
    delete g.members[uid];
    if (g.info.owner === uid) g.info.owner = heir(Object.entries(g.members).map(([id, m]) => ({ uid: id, ...m })))?.uid ?? uid;
  }
  u.gid = gid;
  if (gid) {
    const n = db.groups[gid];
    n.members[uid] = { ...profileOf(u), joinedAt: Date.now() };
    if (!n.members[n.info.owner]) n.info.owner = uid;
    for (const y in u.saved) n.years[`${uid}_${y}`] = u.saved[y];
    u.saved = {};
  }
}

export const store = {
  async init(cb) {
    emit = cb; db = load(); save();
    addEventListener('online', () => emit(build())); addEventListener('offline', () => emit(build()));
    if (!fresh) addEventListener('storage', e => { if (e.key === KEY && e.newValue) { db = load(); emit(build()); } });
  },
  signUp(name, password) {
    name = cleanName(name); const key = nameKey(name); checkPassword(password);
    if (byKey(key)) fail('Nome già preso: scegline un altro');
    const uid = 'u' + newCode().slice(8);
    db.users[uid] = { name, photo: '', color: colorFrom(name), bio: '', goal: 0, key, pass: hash(password), gid: null, saved: {} };
    db.me = uid; save();
  },
  signIn(name, password) { const e = byKey(nameKey(name)); check(e?.[1], password); db.me = e[0]; save(); },
  signOut() { db.me = null; save(); },
  changePassword(old, next) { const u = user(); if (u.pass !== hash(old)) fail('La vecchia password è sbagliata'); u.pass = hash(checkPassword(next)); save(); },
  deleteAccount(password) {
    const uid = db.me; if (user().pass !== hash(password)) fail('Password sbagliata');
    const gid = user().gid; move(null);
    for (const g of Object.values(db.groups)) { g.logs = g.logs.filter(l => l.uid !== uid); for (const l of g.logs) delete l.reactions[uid]; }
    if (gid && !Object.keys(db.groups[gid].members).length) delete db.groups[gid];
    delete db.users[uid]; db.me = null; save();
  },
  createGroup(name) {
    user(); name = cleanName(name, 'gruppo'); const code = newCode(), gid = code.slice(0, 8);
    db.groups[gid] = { secret: code.slice(8), info: { name, owner: db.me, createdAt: Date.now(), banned: [], locked: false }, members: {}, years: {}, logs: [] };
    move(gid); save(); return gid;
  },
  joinGroup(code) {
    code = cleanCode(code); const gid = code.slice(0, 8), u = user(), g = db.groups[gid];
    if (u.gid === gid) fail('Sei già in questo gruppo');
    if (!g) fail('Nessun gruppo con questo codice');
    if (g.secret !== code.slice(8)) fail('Codice sbagliato: ricontrolla le ultime 8 lettere');
    if (g.info.locked) fail('Il gruppo è chiuso: chiedi al capo di riaprirlo');
    if (g.info.banned.includes(db.me)) fail('Il capo del gruppo ti ha tolto: non puoi rientrare');
    move(gid); save(); return gid;
  },
  leaveGroup() { group(); move(null); save(); },
  renameGroup(name) { const g = group(); if (g.info.owner !== db.me) fail('Può farlo solo il capo del gruppo'); g.info.name = cleanName(name, 'gruppo'); save(); },
  setLocked(on) { const g = group(); if (g.info.owner !== db.me) fail('Può farlo solo il capo del gruppo'); g.info.locked = !!on; save(); },
  removeMember(uid) {
    const g = group(); if (g.info.owner !== db.me) fail('Può farlo solo il capo del gruppo');
    if (uid === db.me) fail('Per uscire usa "Esci dal gruppo"');
    if (!g.members[uid]) fail('Non è più nel gruppo');
    const me = db.me; db.me = uid; move(null); db.me = me; g.info.banned.push(uid); save();
  },
  addLog(data = {}) {
    const g = group(), log = { id: 'l' + newCode(), uid: db.me, ...cleanLog({ ...data, tz: undefined }), reactions: {} };
    put(g, log); sortLogs(g); save(); return log.id;
  },
  updateLog(id, patch) { const [g, l] = ownLog(id), n = patchLog(l, patch); bump(g, l.uid, delta(l, n)); Object.assign(l, n); sortLogs(g); save(); },
  deleteLog(id) { const [g, l] = ownLog(id); bump(g, l.uid, delta(l, null)); g.logs.splice(g.logs.indexOf(l), 1); save(); },
  react(id, emoji) { emoji = cleanEmoji(emoji); const l = group().logs.find(x => x.id === id); if (!l) fail('Questa cacca non esiste più'); if (emoji) l.reactions[db.me] = emoji; else delete l.reactions[db.me]; save(); },
  updateProfile(patch) { const u = user(), p = cleanProfile(patch), m = db.groups[u.gid]?.members[db.me]; Object.assign(u, p); if (m) Object.assign(m, p); save(); },
  loadLogs({ uid, before = Infinity, limit = 30 } = {}) { const g = group(); return g.logs.filter(l => g.members[l.uid] && (!uid || l.uid === uid) && l.at < (before ?? Infinity)).slice(0, limit).map(l => normLog(l.id, l)); },
};
