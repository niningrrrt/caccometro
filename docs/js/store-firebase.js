// Magazzino vero: Firebase Auth + Firestore.
// Regole d'oro: le registrazioni NON aspettano la rete (batch in coda, anche a telefono offline);
// entrare/uscire da un gruppo invece usa transazioni, che offline falliscono subito senza lasciare code.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/12.14.0/firebase-app.js';
import { initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, updateProfile as updateAuth, updatePassword, reauthenticateWithCredential, EmailAuthProvider, deleteUser } from 'https://www.gstatic.com/firebasejs/12.14.0/firebase-auth.js';
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, collection, doc, query, where, orderBy, limit as max, onSnapshot, getDoc, getDocs, getDocFromServer, getDocsFromServer, setDoc, updateDoc, writeBatch, runTransaction, waitForPendingWrites, increment, deleteField, arrayUnion } from 'https://www.gstatic.com/firebasejs/12.14.0/firebase-firestore.js';
import { firebase } from './config.js';
import { emptyState, LOG_PAGE, report, cleanName, nameKey, checkPassword, newCode, cleanCode, colorFrom, cleanProfile, cleanLog, patchLog, delta, normYear, normMember, normLog, heir } from './logic.js';

let auth, db, emit = () => {}, state = emptyState();
let me = null;        // documento users/{uid} (con gid); null = non ancora letto
let g = null;         // gruppo ascoltato: {gid, stops, group, members, years, logs, late, ...}
let stopMe = () => {}, busy = false, flying = 0, newName = '', denied = 0;
const known = new Map(); // log gia' visti nello storico, per calcolare i contatori senza rileggerli

// --- Riferimenti
const uid = () => auth?.currentUser?.uid;
const rUser = (u = uid()) => doc(db, 'users', u);
const rGroup = gid => doc(db, 'groups', gid);
const rMember = (gid, u = uid()) => doc(db, 'groups', gid, 'members', u);
const rYear = (gid, y, u = uid()) => doc(db, 'groups', gid, 'years', `${u}_${y}`);
const cLogs = gid => collection(db, 'groups', gid, 'logs');
const email = name => `${nameKey(name)}@tronometro.local`; // indirizzo finto: nessuno ricevera' mai posta

// --- Errori in italiano
const SAY = {
  'auth/email-already-in-use': 'Nome già preso: scegline un altro',
  'auth/invalid-credential': 'Nome o password sbagliati', 'auth/wrong-password': 'Nome o password sbagliati', 'auth/user-not-found': 'Nome o password sbagliati', 'auth/invalid-login-credentials': 'Nome o password sbagliati',
  'auth/invalid-email': 'Usa un nome con lettere e numeri', 'auth/weak-password': 'Password troppo debole: almeno 6 caratteri',
  'auth/too-many-requests': 'Troppi tentativi: aspetta qualche minuto', 'auth/network-request-failed': 'Serve internet: controlla la connessione',
  'auth/operation-not-allowed': 'Su Firebase manca un passo: attiva Email/Password (vedi la guida)', 'auth/configuration-not-found': 'Su Firebase manca un passo: attiva Authentication (vedi la guida)',
  'auth/user-disabled': 'Questo account è stato bloccato', 'auth/user-token-expired': 'Devi entrare di nuovo', 'auth/requires-recent-login': 'Devi entrare di nuovo',
  'permission-denied': 'Operazione non permessa', 'unavailable': 'Serve internet: controlla la connessione', 'deadline-exceeded': 'Connessione troppo lenta, riprova',
  'resource-exhausted': 'Limite gratuito di oggi raggiunto: riprova domani', 'not-found': 'Questo dato non esiste più', 'aborted': 'Qualcuno ha cambiato i dati nello stesso momento, riprova', 'unauthenticated': 'Devi entrare di nuovo',
};
const codeOf = e => String(e?.code || '').replace('firestore/', '');
const say = e => e?.code ? SAY[codeOf(e)] || (/api-key/.test(e.code) ? 'La configurazione di Firebase è sbagliata (vedi la guida)' : /offline/.test(e.message) ? SAY.unavailable : 'Qualcosa non va, riprova') : e?.message || 'Qualcosa non va, riprova';
const fail = m => { throw new Error(m); };
async function ask(p) { try { return await p; } catch (e) { if (e?.code) console.error(e); throw new Error(say(e)); } }
const within = (p, ms = 10000) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('Connessione troppo lenta, riprova')), ms))]);
/** Scrittura in coda: non si aspetta. Se il server la rifiuta, l'ascolto rimette i dati veri da solo. */
function send(promise) {
  flying++; publish();
  promise.catch(e => { if (!busy) report(codeOf(e) === 'permission-denied' ? 'Modifica rifiutata dal server: annullata' : say(e), e); }).finally(() => { flying = Math.max(0, flying - 1); publish(); });
}
const waiting = new Set();
/** Aspetta che lo stato arrivi dove serve (al massimo ms). */
const until = (ok, ms = 10000) => new Promise(res => { const t = () => { if (ok()) { waiting.delete(t); res(); } }; waiting.add(t); setTimeout(() => { waiting.delete(t); res(); }, ms); t(); });

// --- Stato
const myProfile = () => ({ name: me?.name || auth.currentUser?.displayName || newName || 'Senza nome', photo: me?.photo || '', color: me?.color ?? colorFrom(me?.name || newName || 'x'), bio: me?.bio || '', goal: me?.goal || 0 });
const myDoc = () => ({ login: me?.login || auth.currentUser?.displayName || newName || 'x', ...myProfile(), gid: me?.gid ?? null, saved: me?.saved || {}, past: me?.past || [] });
const full = () => g && (g.late || (g.group && g.members && g.years && g.logs));
function publish() {
  const u = uid();
  if (u && !me) return;                       // profilo in arrivo
  if (u && me.gid && !busy && !full()) return; // gruppo in arrivo: resta lo stato di prima
  if (busy && u) return;
  const s = { ...emptyState(), ready: true, pending: flying };
  if (u) {
    s.uid = u;
    if (!me.gid) s.members[u] = normMember(u, myProfile());
    else {
      s.gid = me.gid; s.group = { gid: me.gid, name: 'Gruppo', owner: '', createdAt: 0, banned: [], ...g.group };
      s.members = { [u]: normMember(u, myProfile()), ...g.members };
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
  g.claimed = true; updateDoc(rGroup(g.gid), { owner: uid() }).catch(e => console.warn('Passaggio di proprietà non riuscito', e));
}
function detach() { if (g) { clearTimeout(g.timer); g.stops.forEach(f => f()); g = null; } }
function attach(gid) {
  detach();
  const c = g = { gid, stops: [], timer: setTimeout(() => { c.late = true; publish(); }, 12000) };
  setTimeout(() => { if (g === c && !c.lost) denied = 0; }, 60000); // un minuto senza rifiuti: tutto a posto
  const on = (ref, opt, fn) => c.stops.push(onSnapshot(ref, opt, s => { if (g !== c) return; fn(s); publish(); }, e => { if (g === c) lost(c, e); }));
  on(rGroup(gid), {}, s => { if (s.exists()) c.group = { gid, ...s.data() }; else if (!s.metadata.fromCache) setTimeout(() => g === c && kicked(gid)); });
  on(collection(db, 'groups', gid, 'members'), { includeMetadataChanges: true }, s => { c.sure = !s.metadata.fromCache && !s.metadata.hasPendingWrites; c.members = Object.fromEntries(s.docs.map(d => [d.id, normMember(d.id, d.data())])); });
  on(collection(db, 'groups', gid, 'years'), {}, s => { c.years = Object.fromEntries(s.docs.map(d => [d.id, normYear(d.data())])); });
  on(query(cLogs(gid), orderBy('at', 'desc'), max(LOG_PAGE)), { includeMetadataChanges: true }, s => { c.waiting = s.docs.filter(d => d.metadata.hasPendingWrites).length; c.logs = s.docs.map(d => normLog(d.id, d.data())); });
}
/** Allinea l'ascolto al gruppo scritto nel profilo. */
function sync() {
  if (busy) return;
  const gid = me?.gid ?? null;
  if (!gid) detach(); else if (g?.gid !== gid) attach(gid);
  publish();
}
/** Un ascolto si e' interrotto: capisce se sono stato tolto o se e' solo un guasto. */
async function lost(c, e) {
  if (c.lost) return;
  c.lost = true; if (busy) return; console.warn('Ascolto interrotto', e);
  const again = ms => setTimeout(() => { if (g === c && !busy) attach(c.gid); }, ms);
  if (codeOf(e) !== 'permission-denied') { c.late = true; publish(); report(say(e)); return again(60000); }
  try {
    if ((await getDocFromServer(rMember(c.gid))).exists()) {
      if (++denied === 3) report('Il database rifiuta la lettura: controlla le regole (vedi la guida)');
      return again(Math.min(60000, 3000 * denied));
    }
    const mine = await getDocFromServer(rUser());
    if (g !== c || busy) return;
    if (mine.data()?.gid !== c.gid) { me = mine.data() || {}; return sync(); } // uscito da un altro dispositivo
    kicked(c.gid);
  } catch (x) { if (g === c) { if (codeOf(x) === 'permission-denied') { report('Il database rifiuta la lettura: controlla le regole (vedi la guida)', x); again(60000); } else again(8000); } }
}
async function kicked(gid) {
  detach(); me = { ...me, gid: null }; publish();
  report('Non fai più parte di questo gruppo');
  try { await move(null); } catch (e) { console.warn('Pulizia dopo uscita rimandata', gid, e); }
}

/** Esegue un cambio grosso con gli ascolti del gruppo spenti, poi li riaccende. */
async function quiet(fn) {
  if (busy) fail('Un attimo, sto ancora finendo');
  if (!navigator.onLine) fail('Serve internet per farlo');
  busy = true;
  try {
    await ask(within(waitForPendingWrites(db)));
    detach();
    return await ask(fn());
  } finally { busy = false; if (g?.lost) detach(); if (uid()) sync(); }
}
/**
 * Cambia gruppo, esce (gid null) o cancella tutto (wipe). Una sola transazione:
 * membro + anni nel nuovo, via dal vecchio, eventuale passaggio di proprieta', profilo aggiornato.
 */
const move = (gid, opt = {}) => quiet(() => within(moveNow(gid, opt), 45000)); // mai bloccati per sempre: se arriva tardi, ci pensa l'ascolto
async function moveNow(gid, { create, wipe } = {}) {
  const u = uid(), snap = await getDocFromServer(rUser());
  me = snap.exists() ? snap.data() : myDoc();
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
    const fresh = await tx.get(rUser()), at = fresh.data()?.gid || null;
    if (fresh.exists()) me = fresh.data();
    if (at !== from) { if (at === gid && !wipe) return me; fail('I dati sono appena cambiati, riprova'); }
    const old = from && await tx.get(rGroup(from)), target = gid && !create && await tx.get(rGroup(gid));
    if (gid && !create) {
      if (!target.exists()) fail('Nessun gruppo con questo codice');
      if (target.data().banned.includes(u)) fail('Il capo del gruppo ti ha tolto: non puoi rientrare');
    }
    const years = { ...me.saved };
    const found = (await Promise.all(yearRefs.map(r => tx.get(r)))).filter(s => s.exists());
    for (const s of found) years[s.data().year] = normYear(s.data());
    const now = Date.now();
    if (create) tx.set(rGroup(gid), { name: create, owner: u, createdAt: now, banned: [] });
    if (gid) {
      tx.set(rMember(gid), { ...myProfile(), joinedAt: now });
      for (const y in years) tx.set(rYear(gid, y), years[y]);
    }
    if (from) {
      if (old.exists() && old.data().owner === u) { if (next) tx.update(rGroup(from), { owner: next.uid }); else if (wipe) tx.delete(rGroup(from)); }
      for (const s of found) tx.delete(s.ref);
      tx.delete(rMember(from));
    }
    const mine = { ...myDoc(), gid, saved: gid ? {} : years, past: [...new Set([...(me.past || []), ...(from ? [from] : [])])].slice(-200) };
    if (wipe) { if (fresh.exists()) tx.delete(rUser()); } else tx.set(rUser(), mine);
    return mine;
  });
  me = wipe ? {} : result;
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
async function ownLog(gid, id) {
  let l = g?.logs?.find(x => x.id === id) || known.get(id);
  if (!l) { const s = await ask(getDoc(doc(cLogs(gid), id))); if (s.exists()) l = normLog(id, s.data()); }
  if (!l) fail('Questa cacca non esiste più');
  if (l.uid !== uid()) fail('Puoi cambiare solo le tue');
  return l;
}
const sortKey = at => `${uid()}_${at}`; // per leggere lo storico di una persona senza creare indici a mano
async function reauth(password, wrong) {
  const u = auth.currentUser ?? fail('Prima devi entrare');
  try { await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, password)); }
  catch (e) { fail(say(e).startsWith('Nome o password') ? wrong : say(e)); }
  return u;
}

export const store = {
  async init(cb) {
    emit = cb;
    if (!auth) {
      const app = initializeApp(firebase);
      auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] });
      db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
    }
    addEventListener('online', publish); addEventListener('offline', publish);
    onAuthStateChanged(auth, user => {
      stopMe(); detach(); me = null; known.clear(); denied = flying = 0;
      if (!user) return publish();
      const slow = setTimeout(() => { if (!me) { me = {}; publish(); } }, 12000); // mai fermi sulla schermata iniziale
      let first = true, warned = false, stop = () => {}, again;
      const listen = () => { stop = onSnapshot(rUser(user.uid), s => {
        clearTimeout(slow); if (busy) return;
        me = s.data() || {};
        if (first && !s.exists() && !s.metadata.fromCache) { me = myDoc(); send(setDoc(rUser(user.uid), me)); } // account appena nato
        first = warned = false; sync();
      },
        e => { clearTimeout(slow); if (!warned) report(codeOf(e) === 'permission-denied' ? 'Il database rifiuta la lettura: controlla le regole (vedi la guida)' : say(e), e); warned = true; me ??= {}; sync(); again = setTimeout(listen, 60000); }); }; // un ascolto caduto non riparte da solo
      listen();
      stopMe = () => { clearTimeout(slow); clearTimeout(again); stop(); };
    });
  },
  async signUp(name, password) {
    name = cleanName(name); const mail = email(name); checkPassword(password); newName = name;
    const { user } = await ask(createUserWithEmailAndPassword(auth, mail, password));
    await updateAuth(user, { displayName: name }).catch(console.warn);
    await until(() => state.uid === user.uid); // il documento users/{uid} lo crea l'ascolto qui sopra
  },
  async signIn(name, password) {
    newName = '';
    const { user } = await ask(signInWithEmailAndPassword(auth, email(name), String(password ?? '')));
    await until(() => state.uid === user.uid, 15000);
  },
  async signOut() { stopMe(); detach(); await ask(signOut(auth)); await until(() => !state.uid, 3000); },
  async changePassword(old, next) { checkPassword(next); const u = await reauth(old, 'La vecchia password è sbagliata'); await ask(updatePassword(u, next)); },
  async deleteAccount(password) {
    const user = await reauth(password, 'Password sbagliata');
    await quiet(async () => {
      const s = await getDocFromServer(rUser()); if (s.exists()) me = s.data();
      for (const gid of new Set([...(me?.past || []), ...(me?.gid ? [me.gid] : [])])) {
        const mine = (await getDocsFromServer(query(cLogs(gid), where('uid', '==', user.uid)))).docs;
        for (let i = 0; i < mine.length; i += 50) { const b = writeBatch(db); mine.slice(i, i + 50).forEach(d => b.delete(d.ref)); await within(b.commit(), 30000); }
      }
      await moveNow(null, { wipe: true });
      stopMe(); await deleteUser(user);
    });
  },
  async createGroup(name) { if (!uid()) fail('Prima devi entrare'); name = cleanName(name, 'gruppo'); const gid = newCode(); await move(gid, { create: name }); await arrived(gid); return gid; },
  async joinGroup(code) { if (!uid()) fail('Prima devi entrare'); code = cleanCode(code); await move(code); await arrived(code); return code; },
  async leaveGroup() { needGroup(); await move(null); await arrived(null); },
  async renameGroup(name) {
    const gid = needGroup(); name = cleanName(name, 'gruppo'); if (g?.group?.owner !== uid()) fail('Può farlo solo il capo del gruppo');
    send(updateDoc(rGroup(gid), { name }));
  },
  async removeMember(who) {
    const gid = needGroup();
    if (g?.group?.owner !== uid()) fail('Può farlo solo il capo del gruppo');
    if (who === uid()) fail('Per uscire usa "Esci dal gruppo"');
    if (!navigator.onLine) fail('Serve internet per farlo');
    const b = writeBatch(db); b.update(rGroup(gid), { banned: arrayUnion(who) }); b.delete(rMember(gid, who));
    await ask(within(b.commit()));
  },
  async addLog(data = {}) {
    free();
    const gid = needGroup(), log = cleanLog({ ...data, tz: undefined }), ref = doc(cLogs(gid)), b = writeBatch(db);
    b.set(ref, { uid: uid(), ...log, k: sortKey(log.at), reactions: {} });
    countInto(b, gid, delta(null, log));
    send(b.commit()); return ref.id;
  },
  async updateLog(id, patch) {
    const gid = needGroup(), old = await ownLog(gid, id), log = patchLog(old, patch), b = writeBatch(db);
    free(); if (Object.keys(log).every(k => log[k] === old[k])) return; // niente da cambiare
    b.update(doc(cLogs(gid), id), { ...log, k: sortKey(log.at) });
    countInto(b, gid, delta(old, log));
    if (known.has(id)) known.set(id, { ...old, ...log });
    send(b.commit());
  },
  async deleteLog(id) {
    const gid = needGroup(), old = await ownLog(gid, id), b = writeBatch(db); free();
    b.delete(doc(cLogs(gid), id)); countInto(b, gid, delta(old, null)); known.delete(id);
    send(b.commit());
  },
  async react(id, emoji) { free(); send(updateDoc(doc(cLogs(needGroup()), id), { [`reactions.${uid()}`]: emoji || deleteField() })); },
  async updateProfile(patch) {
    if (!uid() || !me) fail('Prima devi entrare');
    free(); const p = cleanProfile(patch), b = writeBatch(db);
    if (!Object.keys(p).length) return;
    if (!me.login) fail('Il profilo non si è ancora caricato: riprova con internet');
    b.update(rUser(), p); if (me.gid) b.update(rMember(me.gid), p);
    send(b.commit());
  },
  async loadLogs({ uid: who, before, limit = 30 } = {}) {
    const gid = needGroup(), out = []; let end = Math.min(before ?? 9999999999999, 9999999999999);
    for (;;) { // salta i log di chi e' uscito, senza accorciare la pagina
      const q = who ? query(cLogs(gid), where('k', '>=', `${who}_`), where('k', '<', `${who}_${end}`), orderBy('k', 'desc'), max(limit)) : query(cLogs(gid), where('at', '<', end), orderBy('at', 'desc'), max(limit));
      const docs = (await ask(getDocs(q))).docs;
      for (const d of docs) { const l = normLog(d.id, d.data()); end = l.at; if (out.length < limit && state.members[l.uid]) { out.push(l); known.set(l.id, l); } }
      if (docs.length < limit || out.length >= limit) return out;
    }
  },
};
