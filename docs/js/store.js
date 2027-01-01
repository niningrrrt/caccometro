// Sceglie il magazzino dati. Firebase viene scaricato solo se serve davvero.
import { firebase } from './config.js';
import { emptyState } from './logic.js';

const demo = !firebase || new URLSearchParams(location.search).has('demo');
const subs = new Set();
let impl, loading, state = emptyState();

export const store = {
  mode: demo ? 'demo' : 'firebase',
  /** Si puo' richiamare se fallisce (es. primo avvio senza internet). */
  init() {
    return loading ??= (async () => {
      const mod = await import(demo ? './store-demo.js' : './store-firebase.js').catch(e => { console.error('Magazzino non caricato', e?.name); throw new Error("Non riesco a caricare l'app: controlla internet e riprova"); });
      await mod.store.init(s => { state = s; for (const cb of [...subs]) try { cb(s); } catch (e) { console.error(e); } });
      impl = mod.store;
    })().catch(e => { loading = null; throw e; });
  },
  subscribe(cb) { subs.add(cb); cb(state); return () => subs.delete(cb); },
};
for (const m of ['signUp', 'signIn', 'signOut', 'changePassword', 'deleteAccount', 'createGroup', 'joinGroup', 'leaveGroup', 'renameGroup', 'removeMember', 'addLog', 'updateLog', 'deleteLog', 'react', 'vote', 'check', 'hidePhoto', 'setAdmin', 'loadShot', 'loadPosts', 'loadYear', 'loadMine', 'saveMedals', 'loadBanner', 'vibe', 'setLocked', 'updateProfile', 'loadLogs'])
  store[m] = async (...a) => { if (!impl) throw new Error("L'app si sta ancora caricando, riprova tra un attimo"); return impl[m](...a); };
