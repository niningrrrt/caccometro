// Magazzino di prova: tutto in localStorage, niente rete.
// ?demo        -> gia' entrato come "Ale" (password demo123), gruppo finto, invito TRPPA234PRVA5678
// ?demo=nuovo  -> da zero a ogni caricamento, solo in memoria; per provare "entra con codice" usa TRPPA234PRVA5678
import { emptyState, mergeMedals, cleanMedals, cleanLook, withoutShot, cleanBanner, LOG_PAGE, POST_PAGE, postsFrom, isPost, cleanVote, cleanShot, canCheck, canHide, localDate, report, cleanName, nameKey, checkPassword, cleanEmoji, newCode, cleanCode, colorFrom, cleanProfile, cleanLog, patchLog, delta, addDelta, normYear, normMember, normLog, heir } from './logic.js';

const KEY = 'demo.db', DAY = 864e5, CODE = 'TRPPA234', SECRET = 'PRVA5678';
const fresh = new URLSearchParams(location.search).get('demo') === 'nuovo';
let db, emit = () => {}, warned = false, vibes = [];
const pretend = k => { const g = db.groups[db.users[db.me]?.gid], who = g && Object.keys(g.members).filter(u => u !== db.me); if (who?.length && !document.hidden) { vibes = [{ uid: who[Math.floor(Math.random() * who.length)], k, at: Date.now() }]; emit(build()); } };

// --- Dati finti (sempre gli stessi: generatore a seme fisso per giorno e persona)
const PEOPLE = [
  { uid: 'io', name: 'Ale', color: 262, bio: 'Costanza prima di tutto', goal: 9, rate: 1.25, home: .6, look: { banner: 'viola' } },
  { uid: 'marta', name: 'Marta', color: 330, bio: 'Puntuale come un treno svizzero', goal: 7, rate: 1.05, home: .85, medals: 'battesimo motore settegiorni primapagina scatto museo corona lode', look: { frame: 'arcobaleno', fx: 'coriandoli', banner: 'tramonto', name: 'sfumato', dot: 1, se: '🚽', st: 'In riunione' } },
  { uid: 'tommi', name: 'Tommaso', color: 25, bio: 'Detentore del record di durata', goal: 12, rate: 1.55, home: .5, medals: 'supersmerdato battesimo dieci fabbrica apocalisse notte poopbro podio pieta scatto paparazzo', look: { frame: 'fuoco', fx: 'gas', banner: 'notte', name: 'oro', dot: 2, se: '🌯', st: 'Conseguenze del kebab' } },
  { uid: 'giulia', name: 'Giulia', color: 165, bio: 'Fibre, acqua e pazienza', goal: 8, rate: 1.15, home: .75, medals: 'battesimo gallo chirurgo critico giuria', look: { frame: 'mosche', banner: 'piastrelle', dot: 3, st: 'Non disturbare prima delle 9' } },
  { uid: 'pietro', name: 'Pietro', color: 95, bio: 'Solo a casa mia, grazie', goal: 0, rate: .8, home: .96 },
];
const COMMENTS = ['Un capolavoro, peccato non poterlo esporre', 'Veloce e indolore', 'Ho finito tutti i video da guardare', 'Carta quasi finita, momento di tensione', 'Merito del kebab di ieri', 'Il caffè ha fatto il suo dovere', 'Mi sento un chilo in meno', 'Gambe addormentate', 'Tempismo perfetto, come sempre', 'Nuovo record personale', 'Poteva andare peggio', 'La pausa migliore della giornata', 'Esperienza da dimenticare', 'Le lenticchie non perdonano', 'Silenzio, concentrazione, risultato', 'Ho risolto un problema di fisica nel frattempo', 'Qualcuno ha bussato tre volte', 'Dieci minuti di pace', 'Oggi niente da segnalare', 'Troppa pizza, zero rimpianti', 'Sveglia naturale', 'Da raccontare ai nipoti', 'Mi hanno dato per disperso', 'Standard elevatissimo', 'Ci rivediamo domani'];
// Racconti finti: tag con quanto sono frequenti, e a quale consistenza stanno bene.
const TAGS = [['pasta e pesto', 5, 20, 55], ['bonbon', 4, 80, 100], ['cascata', 3, 1, 25], ['diarrea', 3, 1, 20], ['mattone', 3, 75, 100], ['serpente', 5, 40, 70], ['esplosiva', 3, 1, 50], ['fantasma', 3, 45, 75], ['doppietta', 2, 1, 100], ['piccante', 2, 1, 45], ['post kebab', 2, 1, 60], ['prima di uscire', 2, 1, 100]];
/** Racconto di un log: generatore a parte, cosi' i conteggi finti restano quelli di sempre. */
function tell(g, log, r) {
  if (!log.comment && r() > .35) return log;
  const ids = Object.keys(g.members).filter(u => u !== log.uid), cons = log.type ? Math.round([0, 96, 85, 70, 53, 38, 22, 7][log.type] + r() * 6 - 3) : 0;
  const fit = TAGS.filter(t => !cons || (cons >= t[2] && cons <= t[3])), tags = []; for (let n = r() < .75 ? 1 + Math.floor(r() * 3) : 0; n--;) tags.push(pick(r, fit));
  Object.assign(log, cleanLog({ ...log, power: r() < .85 ? Math.round(12 + 88 * Math.sqrt(r()) * (log.uid === 'tommi' ? 1 : .88)) : 0, cons, tags, pals: r() < .14 ? [ids[Math.floor(r() * r() * ids.length)]] : [] }));
  log.photo = r() < .3; log.p = log.at + 9e4; log.votes = {};
  for (const u of ids) if (r() < .6) log.votes[u] = Math.max(1, Math.min(10, Math.round(4 + (log.power || 50) / 25 + r() * 4 - (u === 'giulia' ? 2.5 : 1))));
  if (log.photo && r() < .6 && Date.now() - log.at > 2 * DAY) log.check = r() < .88 ? 1 : 2;
  return log;
}
/** Foto finta: un disegno diverso per ogni post, mai salvato. */
function drawShot(id) {
  const r = rng([...id].reduce((a, c) => Math.imul(a, 31) + c.charCodeAt(0) | 0, 7)), c = document.createElement('canvas'); c.width = 640; c.height = 640; const x = c.getContext('2d'), oval = (X, Y, a, b, f) => { x.fillStyle = f; x.beginPath(); x.ellipse(X, Y, a, b, 0, 0, 7); x.fill(); };
  x.fillStyle = `hsl(${Math.round(r() * 360)} 30% 82%)`; x.fillRect(0, 0, 640, 640); oval(320, 350, 260, 225, '#fff'); oval(320, 360, 205, 170, '#dfeaf2'); oval(320, 385, 175, 130, '#b9d5e6');
  const h = 24 + r() * 14, n = 2 + Math.floor(r() * 3), cx = 300 + r() * 40; for (let i = 0; i < n; i++) { const w = 120 - i * (80 / n); oval(cx, 430 - i * 48, w, 34, `hsl(${h} 45% ${26 + i * 5}%)`); oval(cx - w * .35, 420 - i * 48, w * .3, 8, `hsl(${h} 45% ${40 + i * 5}%)`); }
  return c.toDataURL('image/jpeg', .8);
}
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
        if (at < Date.now()) { const id = `d${n}${p.uid}${i}`; put(g, tell(g, { id, uid: p.uid, ...cleanLog({ at, type, rating, comment, place, secs }), reactions }, rng(n * 53 + p.uid.charCodeAt(1) * 977 + i * 11))); }
      }
    }
  }
  g.filled = today; sortLogs(g);
}
function seed() {
  const start = midnight(-243), d = { v: 5, shots: {}, me: fresh ? null : 'io', users: {}, groups: {} };
  const people = fresh ? PEOPLE.slice(1) : PEOPLE, g = d.groups[CODE] = { secret: SECRET, info: { name: 'I Regolari', owner: people[0].uid, createdAt: start.getTime(), banned: [], locked: false, admin: '' }, members: {}, years: {}, logs: [] };
  people.forEach((p, i) => {
    const prof = { name: p.name, photo: '', color: p.color, bio: p.bio, goal: p.goal, look: cleanLook(p.look), medals: cleanMedals(p.medals && { got: Object.fromEntries(p.medals.split(' ').map((k, j) => [k, dayNo(midnight(-9 * j - 2))])) }) };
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
    if (d?.v === 5 && d.users && d.groups && (!d.me || d.users[d.me])) {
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
const profileOf = u => ({ name: u.name, photo: u.photo, color: u.color, bio: u.bio, goal: u.goal, look: u.look, medals: u.medals });
const check = (u, p) => { if (!u || u.pass !== hash(p)) fail('Nome o password sbagliati'); };
const byKey = k => Object.entries(db.users).find(([, u]) => u.key === k);
function ownLog(id) { const g = group(), l = g.logs.find(x => x.id === id); if (!l) fail('Questa cacca non esiste più'); if (l.uid !== db.me) fail('Puoi cambiare solo le tue'); return [g, l]; }

const posts = g => g.logs.filter(l => l.p && g.members[l.uid]).sort((a, b) => b.p - a.p);
const anyLog = id => group().logs.find(x => x.id === id) ?? fail('Questa cacca non esiste più');
const drop = id => { const l = anyLog(id); delete db.shots[id]; l.photo = false; l.check = 0; };
function build() {
  const s = { ...emptyState(), ready: true, vibes }, u = db.users[db.me];
  if (!u) return s;
  s.uid = db.me;
  const g = db.groups[u.gid];
  if (!g) { s.members[s.uid] = normMember(s.uid, u); return s; }
  s.gid = u.gid; s.group = structuredClone({ gid: u.gid, ...g.info, invite: u.gid + g.secret });
  for (const id in g.members) s.members[id] = normMember(id, g.members[id]);
  for (const id in g.years) if (s.members[g.years[id].uid]) s.years[id] = normYear(g.years[id]);
  s.logs = g.logs.filter(l => s.members[l.uid]).slice(0, LOG_PAGE).map(l => normLog(l.id, l));
  s.posts = posts(g).filter(l => l.p >= postsFrom()).slice(0, POST_PAGE).map(l => normLog(l.id, l));
  return s;
}
function save() {
  if (!fresh) try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { if (!warned) { warned = true; report('Memoria del telefono piena: la prova funziona, ma non viene salvata', e); } }
  emit(build());
}
/** Cambia gruppo (o esce, con gid null) portandosi dietro profilo e anni. */
function move(gid) {
  const uid = db.me, u = user(), g = db.groups[u.gid];
  if (g && u.gid !== gid) { u.look = withoutShot(u.look); delete db.shots['b|' + uid]; }
  if (g) {
    for (const id in g.years) if (g.years[id].uid === uid) { u.saved[g.years[id].year] = g.years[id]; delete g.years[id]; }
    delete g.members[uid]; if (g.info.admin === uid) g.info.admin = '';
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
    emit = cb; db = load(); save(); let turn = 0; setTimeout(() => pretend(1), 25000); setInterval(() => pretend(1 + ++turn % 2), 42e4); // amici finti che si fanno sentire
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
    for (const g of Object.values(db.groups)) { g.logs = g.logs.filter(l => l.uid !== uid); for (const l of g.logs) { delete l.reactions[uid]; if (l.votes) delete l.votes[uid]; } }
    if (gid && !Object.keys(db.groups[gid].members).length) delete db.groups[gid];
    delete db.users[uid]; db.me = null; save();
  },
  createGroup(name) {
    user(); name = cleanName(name, 'gruppo'); const code = newCode(), gid = code.slice(0, 8);
    db.groups[gid] = { secret: code.slice(8), info: { name, owner: db.me, createdAt: Date.now(), banned: [], locked: false, admin: '' }, members: {}, years: {}, logs: [] };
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
    const g = group(), log = { id: 'l' + newCode(), uid: db.me, ...cleanLog({ ...data, tz: undefined }), reactions: {}, votes: {} };
    if (isPost(log)) log.p = Date.now();
    put(g, log); sortLogs(g); save(); return log.id;
  },
  updateLog(id, { shot, ...patch }) {
    const [g, l] = ownLog(id), n = patchLog(l, patch); if (shot !== undefined) { shot = cleanShot(shot); drop(id); if (shot) { db.shots[id] = shot; l.photo = true; } }
    bump(g, l.uid, delta(l, n)); Object.assign(l, n); if (!l.p && isPost(l)) l.p = Date.now(); sortLogs(g); save();
  },
  deleteLog(id) { const [g, l] = ownLog(id); bump(g, l.uid, delta(l, null)); g.logs.splice(g.logs.indexOf(l), 1); delete db.shots[id]; save(); },
  react(id, emoji) { emoji = cleanEmoji(emoji); const l = group().logs.find(x => x.id === id); if (!l) fail('Questa cacca non esiste più'); if (emoji) l.reactions[db.me] = emoji; else delete l.reactions[db.me]; save(); },
  vote(id, n) { const l = anyLog(id); n = cleanVote(n); if (l.uid === db.me) fail('La tua la votano gli altri'); l.votes ??= {}; if (n) l.votes[db.me] = n; else delete l.votes[db.me]; save(); },
  check(id, v) { const l = anyLog(id); if (!canCheck(group().info, db.me, l)) fail('Può farlo solo l’admin del gruppo'); l.check = v; save(); },
  hidePhoto(id, on) { const l = anyLog(id); if (!canHide(group().info, db.me, l)) fail('Può farlo solo l’admin del gruppo'); l.hide = !!on; save(); },
  setAdmin(who) { const g = group(); if (g.info.owner !== db.me) fail('Può farlo solo il capo del gruppo'); if (who && !g.members[who]) fail('Non è più nel gruppo'); g.info.admin = who || ''; save(); },
  async loadShot(id) { await new Promise(r => setTimeout(r, 250)); const l = anyLog(id); return !l.photo || (l.hide && l.uid !== db.me && !canHide(group().info, db.me, l)) ? null : db.shots[id] ?? drawShot(id); },
  loadPosts({ before = Infinity, limit = 20 } = {}) { return posts(group()).filter(l => l.p < before).slice(0, limit).map(l => normLog(l.id, l)); },
  loadYear(year) { return posts(group()).filter(l => localDate(l).getUTCFullYear() === year).map(l => normLog(l.id, l)); },
  loadMine() { return posts(group()).filter(l => l.uid === db.me).map(l => normLog(l.id, l)); },
  saveMedals(m) { const u = user(), g = db.groups[u.gid]; u.medals = { ...mergeMedals(m, u.medals), pin: cleanMedals(m).pin }; if (g) g.members[db.me].medals = u.medals; save(); return true; },
  loadBanner(uid) { return db.shots['b|' + uid] ?? null; },
  vibe() { return false; },
  updateProfile(patch) { const u = user(), p = cleanProfile(patch), shot = cleanBanner(patch.banner); if (shot) { db.shots['b|' + db.me] = shot; p.look = { ...(p.look ?? u.look), banner: 'foto', bt: Date.now() }; } else if (p.look && p.look.banner !== 'foto') delete db.shots['b|' + db.me];
    const m = db.groups[u.gid]?.members[db.me]; Object.assign(u, p); if (m) Object.assign(m, p); save(); },
  loadLogs({ uid, before = Infinity, limit = 30 } = {}) { const g = group(); return g.logs.filter(l => g.members[l.uid] && (!uid || l.uid === uid) && l.at < (before ?? Infinity)).slice(0, limit).map(l => normLog(l.id, l)); },
};
