// Magazzino vero: Firebase Auth + Firestore.
// Regole d'oro: le registrazioni NON aspettano la rete (batch in coda, anche a telefono offline);
// entrare/uscire da un gruppo invece usa transazioni, che offline falliscono subito senza lasciare code.
// Cifratura (vedi SICUREZZA.md): custodia = chiave ricavata dalla password, cifra il mio documento privato;
// chiave di gruppo = ricavata dal segreto del codice invito, cifra nomi, bio, foto e commenti.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/12.14.0/firebase-app.js';
import { initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, updatePassword, reauthenticateWithCredential, EmailAuthProvider, deleteUser } from 'https://www.gstatic.com/firebasejs/12.14.0/firebase-auth.js';
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, collection, doc, query, where, orderBy, limit as max, onSnapshot, getDoc, getDocs, getDocFromServer, getDocsFromServer, setDoc, updateDoc, writeBatch, runTransaction, waitForPendingWrites, increment, deleteField, arrayUnion, serverTimestamp, terminate, clearIndexedDbPersistence } from 'https://www.gstatic.com/firebasejs/12.14.0/firebase-firestore.js';
import { firebase } from './config.js';
import { emptyState, LOG_PAGE, report, errorCode, cleanName, nameKey, checkPassword, newCode, cleanCode, cleanEmoji, colorFrom, cleanProfile, cleanLog, patchLog, delta, okId, okGid, okYear, normYear, normMember, normGroup, normLog, heir } from './logic.js';
import { mailFor, passwordKeys, groupKeys, sealText, openText, sealPhoto, openPhoto, vault } from './crypto.js';

let app, auth, db, emit = () => {}, state = emptyState();
let me = null;        // il mio documento users/{uid} gia' decifrato (con gid e secret); null = non ancora letto
let g = null;         // gruppo ascoltato: {gid, ready, keys:{key, proof}, stops, group, members, years, logs, late, ...}
let custody = null;   // chiave privata di chi e' entrato
let fresh = null;     // {mail, custody, name}: password appena scritta, prima che Firebase risponda
let stopMe = () => {}, busy = false, flying = 0, denied = 0, session = 0, typed = '', warnedText = false;
const known = new Map();  // log gia' visti nello storico, per calcolare i contatori senza rileggerli
const drafts = new Map(); // id -> {log, n}: mie scritture non ancora tornate dall'ascolto (log null = cancellato)
const rings = new Map();  // gid -> {key, proof}

// --- Riferimenti
const uid = () => auth?.currentUser?.uid;
const rUser = (u = uid()) => doc(db, 'users', u);
const rGroup = gid => doc(db, 'groups', gid);
const rMember = (gid, u = uid()) => doc(db, 'groups', gid, 'members', u);
const rDoor = gid => doc(db, 'groups', gid, 'door', 'key'); // prova d'ingresso: nessuno la legge, la confrontano le regole
const rYear = (gid, y, u = uid()) => doc(db, 'groups', gid, 'years', `${u}_${y}`);
const cLogs = gid => collection(db, 'groups', gid, 'logs');
const openDb = () => initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });

// --- Errori in italiano
const SAY = {
  'auth/email-already-in-use': 'Nome già preso: scegline un altro',
  'auth/invalid-credential': 'Nome o password sbagliati', 'auth/wrong-password': 'Nome o password sbagliati', 'auth/user-not-found': 'Nome o password sbagliati', 'auth/invalid-login-credentials': 'Nome o password sbagliati',
  'auth/invalid-email': 'Usa un nome con lettere e numeri', 'auth/weak-password': 'Password troppo debole: almeno 8 caratteri',
  'auth/too-many-requests': 'Troppi tentativi: aspetta qualche minuto', 'auth/network-request-failed': 'Serve internet: controlla la connessione',
  'auth/operation-not-allowed': 'Su Firebase manca un passo: attiva Email/Password (vedi la guida)', 'auth/configuration-not-found': 'Su Firebase manca un passo: attiva Authentication (vedi la guida)',
  'auth/user-disabled': 'Questo account è stato bloccato', 'auth/user-token-expired': 'Devi entrare di nuovo', 'auth/requires-recent-login': 'Devi entrare di nuovo',
  'permission-denied': 'Operazione non permessa', 'unavailable': 'Serve internet: controlla la connessione', 'deadline-exceeded': 'Connessione troppo lenta, riprova',
  'resource-exhausted': 'Limite gratuito di oggi raggiunto: riprova domani', 'not-found': 'Questo dato non esiste più', 'aborted': 'Qualcuno ha cambiato i dati nello stesso momento, riprova', 'unauthenticated': 'Devi entrare di nuovo',
};
const codeOf = e => String(e?.code || '').replace('firestore/', '');
const say = e => e?.code ? SAY[codeOf(e)] || (/api-key/.test(e.code) ? 'La configurazione di Firebase è sbagliata (vedi la guida)' : /offline/.test(e.message) ? SAY.unavailable : 'Qualcosa non va, riprova') : e?.message || 'Qualcosa non va, riprova';
const fail = m => { throw new Error(m); };
async function ask(p) { try { return await p; } catch (e) { if (e?.code) console.warn('Firebase:', e.code); throw new Error(say(e)); } }
const within = (p, ms = 10000) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('Connessione troppo lenta, riprova')), ms))]);
/** Scrittura in coda: non si aspetta. Se il server la rifiuta, l'ascolto rimette i dati veri da solo. */
function send(promise) {
  flying++; publish();
  promise.catch(e => { if (!busy) report(codeOf(e) === 'permission-denied' ? 'Modifica rifiutata dal server: annullata' : say(e), e); }).finally(() => { flying = Math.max(0, flying - 1); publish(); });
}
const waiting = new Set();
/** Aspetta che lo stato arrivi dove serve (al massimo ms). */
const until = (ok, ms = 10000) => new Promise(res => { const t = () => { if (ok()) { waiting.delete(t); res(); } }; waiting.add(t); setTimeout(() => { waiting.delete(t); res(); }, ms); t(); });


// --- Cifrati. Il primo pezzo di ogni posizione dice che campo e': un testo copiato altrove non si apre.
const FIELDS = ['name', 'bio', 'photo'];
const sealAs = (key, kind, ids, p) => Promise.all(FIELDS.filter(f => p[f] !== undefined).map(async f => [f, await (f === 'photo' ? sealPhoto : sealText)(key, p[f], [`${kind}.${f}`, ...ids])])).then(Object.fromEntries);
const openAs = (key, kind, ids, d) => Promise.all(FIELDS.map(async f => [f, await (f === 'photo' ? openPhoto : openText)(key, d?.[f], [`${kind}.${f}`, ...ids])])).then(Object.fromEntries);
/** Campi del profilo pronti da scrivere: testi cifrati, numeri in chiaro. */
async function sealProfile(key, kind, ids, p) {
  const r = await sealAs(key, kind, ids, p);
  for (const f of ['color', 'goal']) if (p[f] !== undefined) r[f] = p[f];
  return r;
}
const sealSecret = (key, m) => sealText(key, m.gid ? m.secret : '', ['mio.segreto', uid(), m.gid]);
/** Il mio documento privato, tutto intero, cifrato con la custodia. */
const sealMe = async (m, key = custody) => ({ ...await sealProfile(key, 'mio', [uid()], profileOf(m)), secret: await sealSecret(key, m), gid: m.gid, saved: m.saved, past: m.past });
/** sure = la custodia viene da una password appena accettata da Firebase, quindi e' quella giusta. */
async function openMe(d, { sure = true, key = custody } = {}) {
  d ??= {};
  const u = uid(), gid = okGid(d.gid) ? d.gid : null, secretOf = x => openText(key, x?.secret, ['mio.segreto', u, gid]);
  let p = await openAs(key, 'mio', [u], d), secret = await secretOf(d), renew = false;
  if (d.name && !p.name && d.next) { // cambio password rimasto a meta': la copia nuova e' gia' qui
    const q = await openAs(key, 'mio', [u], d.next);
    if (q.name) { p = q; secret = await secretOf(d.next); renew = true; }
  }
  if (d.name && !p.name && !sure) throw new Error('stale');
  const name = p.name || typed || me?.name || 'Senza nome', m = normMember(u, { ...p, name, color: d.color ?? colorFrom(name), goal: d.goal });
  const saved = {}; for (const y in d.saved || {}) if (/^2\d{3}$/.test(y)) saved[y] = normYear({ ...d.saved[y], uid: u, year: +y });
  return { ...profileOf(m), gid, secret: gid && /^[A-Z2-9]{8}$/.test(secret || '') ? secret : '', saved, past: Array.isArray(d.past) ? d.past.filter(okGid) : [], loaded: !!d.name, damaged: !!d.name && !p.name, renew };
}
const profileOf = m => ({ name: m.name, photo: m.photo, color: m.color, bio: m.bio, goal: m.goal });
const newMe = () => openMe({});
/** Chiavi del gruppo: memoria, portachiavi del telefono, e solo alla fine il calcolo lungo. */
async function ring(gid, secret) {
  if (!secret) return null;
  const mail = auth.currentUser?.email, r = rings.get(gid) ?? await vault.get(`g|${mail}|${gid}`);
  return r ?? keep(gid, await groupKeys(gid, secret), mail);
}
async function keep(gid, keys, mail = auth.currentUser?.email) { rings.set(gid, keys); await vault.put(`g|${mail}|${gid}`, keys); return keys; }
function cannotRead(c) {
  if (warnedText) return; warnedText = true;
  report(c.keys ? 'Un testo del gruppo è rovinato e non si può leggere' : 'Manca la chiave del gruppo: esci dal gruppo e rientra con il codice completo');
}
/** Testo del gruppo: se non si apre avvisa una volta sola e usa il ripiego. */
async function clear(c, sealed, where, other = '', how = openText) {
  const t = await how(c.keys?.key, sealed ?? '', where); if (t === null) cannotRead(c);
  return t || other;
}

// --- Stato
const full = () => g && (g.late || (g.group && g.members && g.years && g.logs));
function publish() {
  const u = uid();
  if (u && !me) return;                       // profilo in arrivo
  if (u && me.gid && !busy && !full()) return; // gruppo in arrivo: resta lo stato di prima
  if (busy && u) return;
  const s = { ...emptyState(), ready: true, pending: flying };
  if (u) {
    s.uid = u;
    if (!me.gid) s.members[u] = normMember(u, me);
    else {
      s.gid = me.gid; s.group = { ...normGroup(me.gid, {}), ...g.group, invite: me.secret ? me.gid + me.secret : '' };
      s.members = { ...g.members, [u]: normMember(u, { ...g.members?.[u], ...profileOf(me) }) };
      for (const id in g.years) { const y = g.years[id]; if (s.members[y.uid] && y.total > 0) s.years[id] = y; }
      s.logs = (g.logs || []).filter(l => s.members[l.uid]);
      s.pending = Math.max(flying, g.waiting || 0);
      claim();
    }
  }
  state = s; emit(s); for (const t of [...waiting]) t();
}
/** Se il capo non c'e' piu' (account cancellato), il piu' anziano prende il posto. */
function claim() {
  if (g.claimed || !g.sure || !g.group || !g.members || g.members[g.group.owner] || heir(Object.values(g.members))?.uid !== uid()) return;
  g.claimed = true; updateDoc(rGroup(g.gid), { owner: uid() }).catch(e => console.warn('Passaggio di proprietà non riuscito', errorCode(e)));
}
function detach() { if (g) { clearTimeout(g.timer); g.stops.forEach(f => f()); g = null; } }
function attach(gid) {
  detach();
  const c = g = { gid, secret: me.secret, stops: [], timer: setTimeout(() => { c.late = true; publish(); }, 12000) };
  c.ready = ring(gid, me.secret).then(k => { c.keys = k; }, e => console.warn('Chiave del gruppo', errorCode(e)));
  setTimeout(() => { if (g === c && !c.lost) denied = 0; }, 60000); // un minuto senza rifiuti: tutto a posto
  // build decifra e torna la funzione che applica; se una fotografia piu' nuova e' gia' applicata, la vecchia si butta.
  const on = (ref, opt, build) => {
    let last = 0, done = 0;
    c.stops.push(onSnapshot(ref, opt, async s => {
      const my = ++last, settled = [...drafts].filter(([, d]) => !d.n);
      try { await c.ready; const apply = await build(s); if (g !== c || my < done) return; done = my; apply(settled); publish(); }
      catch (e) { console.warn('Lettura', errorCode(e)); }
    }, e => { if (g === c) lost(c, e); }));
  };
  on(rGroup(gid), {}, async s => {
    if (!s.exists()) return () => { if (!s.metadata.fromCache) setTimeout(() => g === c && kicked(gid)); };
    const d = s.data(), name = await clear(c, d.name, ['gruppo.name', gid], 'Gruppo');
    return () => { c.group = normGroup(gid, d, name); };
  });
  on(collection(db, 'groups', gid, 'members'), { includeMetadataChanges: true }, async s => {
    const all = await Promise.all(s.docs.filter(d => okId(d.id)).map(async x => {
      const d = x.data({ serverTimestamps: 'estimate' }), at = f => [`membro.${f}`, gid, x.id];
      return [x.id, normMember(x.id, { ...d, name: await clear(c, d.name, at('name'), 'Membro'), bio: await clear(c, d.bio, at('bio')), photo: await clear(c, d.photo, at('photo'), '', openPhoto) })];
    }));
    return () => { c.sure = !s.metadata.fromCache && !s.metadata.hasPendingWrites; c.members = Object.fromEntries(all); };
  });
  on(collection(db, 'groups', gid, 'years'), {}, async s => () => { c.years = Object.fromEntries(s.docs.filter(d => okYear(d.id, d.data())).map(d => [d.id, normYear(d.data())])); });
  on(query(cLogs(gid), orderBy('at', 'desc'), max(LOG_PAGE)), { includeMetadataChanges: true }, async s => {
    const logs = await Promise.all(s.docs.map(d => readLog(c, d)));
    return settled => {
      c.waiting = s.docs.filter(d => d.metadata.hasPendingWrites).length; c.logs = logs.filter(Boolean);
      for (const [id, d] of settled) if (drafts.get(id) === d && !d.n) drafts.delete(id);
    };
  });
}
async function readLog(c, s) { const d = s.data(); return normLog(s.id, { ...d, comment: await clear(c, d.comment, ['log.comment', c.gid, s.id, d.uid]) }); }
/** Allinea l'ascolto al gruppo scritto nel profilo. */
function sync() {
  if (busy) return;
  const gid = me?.gid ?? null;
  if (!gid) detach(); else if (g?.gid !== gid || g.secret !== me.secret) attach(gid);
  publish();
}
/** Un ascolto si e' interrotto: capisce se sono stato tolto o se e' solo un guasto. */
async function lost(c, e) {
  if (c.lost) return;
  c.lost = true; if (busy) return; console.warn('Ascolto interrotto', errorCode(e));
  const again = ms => setTimeout(() => { if (g === c && !busy) attach(c.gid); }, ms);
  if (codeOf(e) !== 'permission-denied') { c.late = true; publish(); report(say(e)); return again(60000); }
  try {
    if ((await getDocFromServer(rMember(c.gid))).exists()) {
      if (++denied === 3) report('Il database rifiuta la lettura: controlla le regole (vedi la guida)');
      return again(Math.min(60000, 3000 * denied));
    }
    const mine = await getDocFromServer(rUser());
    if (g !== c || busy) return;
    if (mine.data()?.gid !== c.gid) { me = await openMe(mine.data()); return sync(); } // uscito da un altro dispositivo
    kicked(c.gid);
  } catch (x) { if (g === c) { if (codeOf(x) === 'permission-denied') { report('Il database rifiuta la lettura: controlla le regole (vedi la guida)', x); again(60000); } else again(8000); } }
}
async function kicked(gid) {
  detach(); me = { ...me, gid: null, secret: '' }; publish();
  report('Non fai più parte di questo gruppo');
  try { await move(null); } catch (e) { console.warn('Pulizia dopo uscita rimandata', errorCode(e)); }
}

/** Esegue un cambio grosso con gli ascolti del gruppo spenti, poi li riaccende. */
async function quiet(fn) {
  if (busy) fail('Un attimo, sto ancora finendo');
  if (!navigator.onLine) fail('Serve internet per farlo');
  busy = true;
  try {
    await ask(within(tail.then(() => waitForPendingWrites(db))));
    detach();
    return await ask(fn());
  } finally { busy = false; if (g?.lost) detach(); if (uid()) sync(); }
}
/**
 * Cambia gruppo, esce (gid null) o cancella tutto (wipe). Una sola transazione:
 * membro + anni nel nuovo, via dal vecchio, eventuale passaggio di proprieta', profilo aggiornato.
 * to = {gid, secret, keys, create?: nome del gruppo nuovo}
 */
const move = to => quiet(() => within(moveNow(to), 45000)); // mai bloccati per sempre: se arriva tardi, ci pensa l'ascolto
async function moveNow(to, { wipe } = {}) {
  const u = uid(), gid = to?.gid ?? null, create = to?.create, snap = await getDocFromServer(rUser());
  me = await openMe(snap.data());
  const from = me.gid || null;
  if (from && from === gid) fail('Sei già in questo gruppo');
  let yearRefs = [], next = null;
  if (from) {
    yearRefs = (await getDocsFromServer(query(collection(db, 'groups', from, 'years'), where('uid', '==', u)))).docs.map(d => d.ref);
    try { next = heir((await getDocsFromServer(collection(db, 'groups', from, 'members'))).docs.filter(d => d.id !== u).map(d => normMember(d.id, d.data()))); }
    catch (e) { if (codeOf(e) !== 'permission-denied') throw e; } // gia' tolto: niente eredi da cercare
  }
  const result = await runTransaction(db, async tx => {
    // Il profilo si rilegge qui dentro: due schede o telefoni insieme non devono cancellarsi i contatori messi da parte.
    const mineNow = await tx.get(rUser()); me = await openMe(mineNow.data());
    const at = me.gid;
    if (at !== from) { if (at === gid && !wipe) return me; fail('I dati sono appena cambiati, riprova'); }
    const old = from && await tx.get(rGroup(from)), target = gid && !create && await tx.get(rGroup(gid));
    if (gid && !create) {
      if (!target.exists()) fail('Nessun gruppo con questo codice');
      canEnter(target.data());
    }
    const years = { ...me.saved };
    const found = (await Promise.all(yearRefs.map(r => tx.get(r)))).filter(s => s.exists());
    for (const s of found) if (okYear(s.id, s.data())) years[s.data().year] = normYear(s.data());
    if (create) {
      tx.set(rGroup(gid), { name: await sealText(to.keys.key, create, ['gruppo.name', gid]), owner: u, createdAt: Date.now(), banned: [], locked: false });
      tx.set(rDoor(gid), { proof: to.keys.proof });
    }
    if (gid) {
      tx.set(rMember(gid), { ...await sealProfile(to.keys.key, 'membro', [gid, u], profileOf(me)), joinedAt: serverTimestamp(), proof: to.keys.proof });
      for (const y in years) tx.set(rYear(gid, y), years[y]);
    }
    if (from) {
      if (old.exists() && old.data().owner === u) { if (next) tx.update(rGroup(from), { owner: next.uid }); else if (wipe) tx.update(rGroup(from), { name: '', banned: [], locked: true }); } // resta un guscio vuoto e chiuso: cosi' nessuno puo' ricreare il gruppo e leggerne i resti
      for (const s of found) tx.delete(s.ref);
      tx.delete(rMember(from));
    }
    const mine = { ...me, gid, secret: to?.secret ?? '', renew: false, damaged: false, loaded: true, saved: gid ? {} : years, past: [...new Set([...(me.past || []), ...(from ? [from] : [])])].slice(-200) };
    if (wipe) { if (mineNow.exists()) tx.delete(rUser()); } else tx.set(rUser(), await sealMe(mine));
    return mine;
  });
  me = wipe ? { ...result, gid: null } : result;
  if (gid) await keep(gid, to.keys);
  if (from && from !== gid) { rings.delete(from); await vault.drop(`g|${auth.currentUser?.email}|${from}`); }
}
function canEnter(d) {
  if (!d.name) fail('Questo gruppo non esiste più');
  if (Array.isArray(d.banned) && d.banned.includes(uid())) fail('Il capo del gruppo ti ha tolto: non puoi rientrare');
  if (d.locked) fail('Il gruppo è chiuso: chiedi al capo di riaprirlo');
}
const arrived = gid => until(() => state.gid === gid);

const needGroup = () => { if (!uid()) fail('Prima devi entrare'); if (!me?.gid) fail('Prima entra in un gruppo'); return me.gid; };
/** Durante un cambio di gruppo le scritture finirebbero nel gruppo vecchio e andrebbero perse. */
const free = () => { if (busy) fail('Un attimo, sto ancora finendo'); };
function countInto(batch, gid, inc) {
  for (const y in inc) {
    const d = { uid: uid(), year: +y, total: increment(0) };
    for (const k in inc[y]) { const [a, b] = k.split('.'), n = increment(inc[y][k]); if (b) (d[a] ??= {})[b] = n; else d[a] = n; }
    batch.set(rYear(gid, y), d, { merge: true });
  }
}
async function ownLog(c, id) {
  const d = drafts.get(id);
  let l = d ? d.log : c.logs?.find(x => x.id === id) || known.get(id);
  if (!l && !d) { const s = await ask(getDoc(doc(cLogs(c.gid), id))); if (s.exists()) l = await readLog(c, s); }
  if (!l) fail('Questa cacca non esiste più');
  if (l.uid !== uid()) fail('Puoi cambiare solo le tue');
  return l;
}
/** Una scrittura per volta, nell'ordine dei tocchi: cifrare richiede un attimo e non deve scambiarle. */
let tail = Promise.resolve();
const inLine = fn => { const p = tail.then(fn); tail = p.catch(() => {}); return p; };
/** Gruppo in cui scrivere, fissato al momento del tocco. */
function writing() { free(); needGroup(); return g ?? fail('Un attimo, il gruppo si sta caricando'); }
async function sealed(c, comment, id) {
  if (!comment) return '';
  await c.ready; if (!c.keys) fail('Manca la chiave del gruppo: esci dal gruppo e rientra con il codice completo');
  return sealText(c.keys.key, comment, ['log.comment', c.gid, id, uid()]);
}
function commit(batch, id, log) {
  const d = drafts.get(id) ?? { n: 0 }; d.log = log; d.n++; drafts.set(id, d);
  if (log) { if (known.has(id)) known.set(id, log); } else known.delete(id);
  const p = batch.commit(); send(p);
  p.then(() => d.n--, () => { if (drafts.get(id) === d) drafts.delete(id); known.delete(id); });
}
const sortKey = at => `${uid()}_${at}`; // per leggere lo storico di una persona senza creare indici a mano
async function reauth(password, wrong) {
  const u = auth.currentUser ?? fail('Prima devi entrare'), k = await passwordKeys(u.email, password);
  try { await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, k.access)); }
  catch (e) { fail(say(e).startsWith('Nome o password') ? wrong : say(e)); }
  return [u, k.custody];
}
/** Entra o si iscrive: la custodia va nel portachiavi PRIMA, cosi' anche le altre schede aperte la trovano. */
async function enter(name, password, how, ms) {
  const mail = await mailFor(nameKey(name)), k = await passwordKeys(mail, password), before = await vault.get('c|' + mail);
  fresh = { mail, name, custody: k.custody }; await vault.put('c|' + mail, k.custody);
  try {
    const { user } = await ask(how(auth, mail, k.access));
    await until(() => state.uid === user.uid, ms);
  } catch (e) { if (before) await vault.put('c|' + mail, before); else await vault.drop('c|' + mail); throw e; }
  finally { fresh = null; }
}
/** Via le chiavi dal telefono e, se tutto e' gia' stato inviato, anche la copia locale del database. */
async function forget(mail, cache) {
  custody = null; rings.clear(); drafts.clear(); known.clear();
  await vault.drop('c|' + mail); await vault.drop('g|' + mail);
  if (!cache) return;
  const old = db;
  try { await within(terminate(old), 5000); await within(clearIndexedDbPersistence(old), 5000); } catch (e) { console.warn('Copia locale non cancellata', errorCode(e)); } // capita con un'altra scheda aperta
  db = openDb();
}
async function relogin(message) { report(message); stopMe(); detach(); const mail = auth.currentUser?.email; await signOut(auth).catch(() => {}); if (mail) await forget(mail, false); }

export const store = {
  async init(cb) {
    emit = cb;
    if (!auth) {
      app = initializeApp(firebase);
      auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] });
      db = openDb();
    }
    addEventListener('online', publish); addEventListener('offline', publish);
    onAuthStateChanged(auth, async user => {
      const my = ++session, here = () => my === session;
      stopMe(); detach(); me = custody = null; known.clear(); drafts.clear(); rings.clear(); denied = flying = 0; warnedText = false;
      if (!user) return publish();
      let sure = fresh?.mail === user.email; // vale fino alla prima lettura riuscita
      const key = sure ? fresh.custody : await vault.get('c|' + user.email);
      if (!here()) return;
      if (!key) return relogin('Questo telefono ha perso la tua chiave: entra di nuovo con nome e password');
      custody = key; typed = sure ? fresh.name : ''; let broken = null; // documento che non si apre: si usa solo se dal server non arriva di meglio
      const slow = setTimeout(async () => { if (!me) { const m = broken ?? await newMe(); if (here() && !me) { me = m; sync(); } } }, 12000); // mai fermi sulla schermata iniziale
      let first = true, warned = false, stop = () => {}, again, last = 0, done = 0;
      const read = async s => {
        const n = ++last; if (busy) return;
        let m;
        try {
          m = await openMe(s.data(), { sure }).catch(async () => { // password cambiata in un'altra scheda: la chiave nuova e' gia' nel portachiavi
            const k = await vault.get('c|' + user.email), x = await openMe(s.data(), { sure: false, key: k }); custody = k; return x;
          });
        } catch { if (here() && !busy) relogin('La password è cambiata su un altro dispositivo: entra di nuovo'); return; }
        if (!here() || busy || n < done) return; done = n;
        if (m.damaged && s.metadata.fromCache && !me) { broken = m; return; }
        clearTimeout(slow); me = m; if (m.loaded && !m.damaged) sure = false;
        if (m.renew || (first && !s.exists() && !s.metadata.fromCache)) { // cambio password da finire, oppure account appena nato
          me = { ...m, loaded: true, renew: false }; const d = await sealMe(me); if (!here() || busy) return;
          send(setDoc(rUser(user.uid), d));
        }
        first = warned = false; sync();
      };
      const listen = () => { stop = onSnapshot(rUser(user.uid), read, async e => { // un ascolto caduto non riparte da solo
        clearTimeout(slow); if (!here()) return;
        if (!warned) report(codeOf(e) === 'permission-denied' ? 'Il database rifiuta la lettura: controlla le regole (vedi la guida)' : say(e), e);
        warned = true; again = setTimeout(listen, 60000); me ??= await newMe(); if (here()) sync();
      }); };
      listen();
      stopMe = () => { clearTimeout(slow); clearTimeout(again); stop(); };
    });
  },
  async signUp(name, password) { name = cleanName(name); checkPassword(password); await enter(name, password, createUserWithEmailAndPassword, 15000); }, // il documento users/{uid} lo crea l'ascolto qui sopra
  async signIn(name, password) { await enter(cleanName(name), String(password ?? ''), signInWithEmailAndPassword, 15000); },
  async signOut() {
    const mail = auth.currentUser?.email; if (!mail) return;
    const sent = navigator.onLine && await within(tail.then(() => waitForPendingWrites(db)), 4000).then(() => true, () => false);
    session++; stopMe(); detach(); await ask(signOut(auth)); await until(() => !state.uid, 3000); await forget(mail, sent);
  },
  /** Ordine: 1) copia con la chiave nuova accanto alla vecchia, 2) password su Firebase, 3) via la vecchia. Interrotto ovunque, una delle due copie si apre. */
  async changePassword(old, next) {
    checkPassword(next); if (busy) fail('Un attimo, sto ancora finendo');
    const [u, oldKey] = await reauth(old, 'La vecchia password è sbagliata'), k = await passwordKeys(u.email, next);
    await quiet(async () => {
      const now = await openMe((await getDocFromServer(rUser())).data(), { key: oldKey }), { name, bio, photo, secret } = await sealMe(now, k.custody);
      await within(updateDoc(rUser(), { next: { name, bio, photo, secret } }), 20000);
      try { await updatePassword(u, k.access); }
      catch (e) { if (codeOf(e) !== 'auth/network-request-failed') updateDoc(rUser(), { next: deleteField() }).catch(() => {}); throw e; } // se e' caduta la rete non si sa se e' cambiata: si tengono entrambe
      custody = k.custody; await vault.put('c|' + u.email, custody); me = now;
      await within(runTransaction(db, async tx => { const m = await openMe((await tx.get(rUser())).data(), { key: oldKey }); tx.set(rUser(), await sealMe(m, k.custody)); me = m; }), 20000)
        .catch(e => console.warn('Ricifratura da finire alla prossima apertura', errorCode(e)));
    });
  },
  async deleteAccount(password) {
    const [user] = await reauth(password, 'Password sbagliata'), mail = user.email;
    await quiet(async () => {
      me = await openMe((await getDocFromServer(rUser())).data());
      for (const gid of new Set([...me.past, ...(me.gid ? [me.gid] : [])])) {
        const mine = (await getDocsFromServer(query(cLogs(gid), where('uid', '==', user.uid)))).docs;
        for (let i = 0; i < mine.length; i += 50) { const b = writeBatch(db); mine.slice(i, i + 50).forEach(d => b.delete(d.ref)); await within(b.commit(), 30000); }
      }
      await moveNow(null, { wipe: true });
      stopMe(); await deleteUser(user);
    });
    await until(() => !state.uid, 3000); await forget(mail, true);
  },
  async createGroup(name) {
    if (!uid()) fail('Prima devi entrare'); name = cleanName(name, 'gruppo');
    const code = newCode(), gid = code.slice(0, 8), secret = code.slice(8);
    await move({ gid, secret, keys: await groupKeys(gid, secret), create: name }); await arrived(gid); return gid;
  },
  async joinGroup(code) {
    if (!uid()) fail('Prima devi entrare'); code = cleanCode(code);
    const gid = code.slice(0, 8), secret = code.slice(8);
    if (me?.gid === gid) fail('Sei già in questo gruppo');
    if (!navigator.onLine) fail('Serve internet per farlo');
    const [keys, s] = await Promise.all([groupKeys(gid, secret), ask(within(getDocFromServer(rGroup(gid))))]);
    if (!s.exists()) fail('Nessun gruppo con questo codice');
    canEnter(s.data());
    if (!await openText(keys.key, s.data().name, ['gruppo.name', gid])) fail('Codice sbagliato: ricontrolla le ultime 8 lettere');
    await move({ gid, secret, keys }); await arrived(gid); return gid;
  },
  async leaveGroup() { needGroup(); await move(null); await arrived(null); },
  async renameGroup(name) {
    const gid = needGroup(); name = cleanName(name, 'gruppo'); if (g?.group?.owner !== uid()) fail('Può farlo solo il capo del gruppo');
    const c = writing();
    await inLine(async () => { await c.ready; if (!c.keys) return cannotRead(c); const t = await sealText(c.keys.key, name, ['gruppo.name', gid]); send(updateDoc(rGroup(gid), { name: t })); });
  },
  /** Gruppo chiuso: il codice invito smette di funzionare finche' il capo non riapre. */
  async setLocked(on) { const gid = needGroup(); free(); if (g?.group?.owner !== uid()) fail('Può farlo solo il capo del gruppo'); send(updateDoc(rGroup(gid), { locked: !!on })); },
  async removeMember(who) {
    const gid = needGroup(); free();
    if (g?.group?.owner !== uid()) fail('Può farlo solo il capo del gruppo');
    if (who === uid()) fail('Per uscire usa "Esci dal gruppo"');
    if (!navigator.onLine) fail('Serve internet per farlo');
    const b = writeBatch(db); b.update(rGroup(gid), { banned: arrayUnion(who) }); b.delete(rMember(gid, who));
    await ask(within(b.commit()));
  },
  async addLog(data = {}) {
    const c = writing(), log = cleanLog({ ...data, tz: undefined }), ref = doc(cLogs(c.gid)), u = uid();
    return inLine(async () => {
      const comment = await sealed(c, log.comment, ref.id), b = writeBatch(db);
      b.set(ref, { uid: u, ...log, comment, k: sortKey(log.at), reactions: {} });
      countInto(b, c.gid, delta(null, log));
      commit(b, ref.id, { id: ref.id, uid: u, ...log, reactions: {} }); return ref.id;
    });
  },
  async updateLog(id, patch) {
    const c = writing(); patch = { ...patch };
    return inLine(async () => {
      const old = await ownLog(c, id), log = patchLog(old, patch), diff = {}, b = writeBatch(db);
      for (const k in log) if (log[k] !== old[k]) diff[k] = log[k];
      if (!Object.keys(diff).length) return; // niente da cambiare
      if ('comment' in diff) diff.comment = await sealed(c, log.comment, id);
      if ('at' in diff) diff.k = sortKey(log.at);
      b.update(doc(cLogs(c.gid), id), diff); countInto(b, c.gid, delta(old, log));
      commit(b, id, { ...old, ...log });
    });
  },
  async deleteLog(id) {
    const c = writing();
    return inLine(async () => { const old = await ownLog(c, id), b = writeBatch(db); b.delete(doc(cLogs(c.gid), id)); countInto(b, c.gid, delta(old, null)); commit(b, id, null); });
  },
  async react(id, emoji) { const c = writing(), e = cleanEmoji(emoji); return inLine(async () => send(updateDoc(doc(cLogs(c.gid), id), { [`reactions.${uid()}`]: e || deleteField() }))); },
  async updateProfile(patch) {
    if (!uid() || !me) fail('Prima devi entrare');
    free(); const p = cleanProfile(patch), gid = me.gid, c = g, u = uid();
    if (!Object.keys(p).length) return;
    if (!me.loaded) fail('Il profilo non si è ancora caricato: riprova con internet');
    return inLine(async () => {
      const mine = await sealProfile(custody, 'mio', [u], p), b = writeBatch(db); b.update(rUser(), mine);
      if (gid) { await c?.ready; if (c?.keys) b.update(rMember(gid), await sealProfile(c.keys.key, 'membro', [gid, u], p)); else fail('Manca la chiave del gruppo: esci dal gruppo e rientra con il codice completo'); }
      send(b.commit());
    });
  },
  async loadLogs({ uid: who, before, limit = 30 } = {}) {
    const gid = needGroup(), c = g ?? fail('Un attimo, il gruppo si sta caricando'), out = []; await c.ready; let end = Math.min(before ?? 9999999999999, 9999999999999);
    for (;;) { // salta i log di chi e' uscito, senza accorciare la pagina
      const q = who ? query(cLogs(gid), where('k', '>=', `${who}_`), where('k', '<', `${who}_${end}`), orderBy('k', 'desc'), max(limit)) : query(cLogs(gid), where('at', '<', end), orderBy('at', 'desc'), max(limit));
      const docs = (await ask(getDocs(q))).docs;
      const logs = await Promise.all(docs.map(d => readLog(c, d))), was = end;
      for (const l of logs) if (l) { end = l.at; if (out.length < limit && state.members[l.uid]) { out.push(l); known.set(l.id, l); } }
      if (docs.length < limit || out.length >= limit || end >= was) return out;
    }
  },
};
