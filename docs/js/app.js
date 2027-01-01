// Guscio dell'app: avvio, rotte, barra in basso, avvisi di stato.
import { h, icon, poop, toast, applyTheme, closeTopSheet } from './ui.js';

applyTheme();
const app = document.getElementById('app');
const TABS = [['home', 'Home', 'home'], ['classifica', 'Classifica', 'trophy'], ['diario', 'Diario', 'book'], ['profilo', 'Profilo', 'user']];
const status = h('.ap-status', { hidden: true, role: 'status' });
const views = h('main.ap-views');
const links = {};
const nav = h('nav.ap-nav', { hidden: true, 'aria-label': 'Sezioni' }, h('ul', null, h('li.ap-ind', { 'aria-hidden': 'true' }), TABS.map(([id, label, ic]) =>
  h('li', null, links[id] = h('a', { href: '#' + id, onclick: e => tapTab(e, id) }, h('span', null, icon(ic)), label)))));

let store, state, ctx;
let current = null;            // {key, root, view, dirty}
let currentHash = '';
const alive = new Map();       // schede montate, restano in memoria con il loro scroll
const scrolls = {};
let owner = '';                // uid+gid per cui le schede sono state montate
let turn = 0, retry = 0;

const failBox = (text, again) => h('.page', null, h('.empty.ap-fail', null, poop('triste', 96), h('h3', null, text), h('p', null, 'Spesso è solo la rete che fa i capricci.'), h('button.btn', { onclick: again }, 'Riprova')));

function parse() {
  const [name, arg] = location.hash.slice(1).split('/');
  if (name === 'persona' && arg) { let uid = arg; try { uid = decodeURIComponent(arg); } catch {} return { file: 'persona', key: 'persona/' + uid, uid }; }
  const tab = TABS.some(t => t[0] === name) ? name : 'home';
  return { file: tab, key: tab };
}
function takeInvite() {
  const m = location.hash.match(/^#invito\/([A-Za-z0-9]{16})(?![A-Za-z0-9])/);
  if (!m) return;
  const code = m[1].toUpperCase();
  history.replaceState(history.state, '', '#home');
  if (state?.gid) { if (!code.startsWith(state.gid)) toast('Hai già un gruppo. Per usare questo invito esci prima da quello attuale, dal Profilo.', { ms: 7000 }); return; }
  try { sessionStorage.invito = code; } catch {}
  if (current?.key === 'onboarding') { drop(current); current = null; }
}

function drop(v) { try { v.view?.destroy?.(); } catch (e) { console.error(e); } v.root.remove(); alive.delete(v.key); }
function dropAll() { if (current && !alive.has(current.key)) drop(current); for (const v of [...alive.values()]) drop(v); current = null; for (const k in scrolls) delete scrolls[k]; }

function refresh(v) {
  if (!v.view) return;
  try { v.view.update(state); } catch (e) { console.error(e); broken(v, 'Questa pagina si è inceppata'); }
}
function broken(v, text) {
  try { v.view?.destroy?.(); } catch {}
  v.view = null;
  v.root.replaceChildren(failBox(text, () => { retry++; drop(v); if (current === v) current = null; render(); }));
}

async function render() {
  if (!state?.ready) return;
  const onb = !state.uid || !state.gid || (current?.key === 'onboarding' && current.view?.hold);
  const who = onb ? '' : state.uid + '/' + state.gid;
  if (!onb && owner && owner !== who) dropAll();
  if (onb && owner) dropAll();
  owner = who;
  const r = onb ? { file: 'onboarding', key: 'onboarding' } : parse();
  nav.hidden = onb;
  for (const id in links) id === r.key || (r.file === 'persona' && id === 'classifica') ? links[id].setAttribute('aria-current', 'page') : links[id].removeAttribute('aria-current');
  nav.style.setProperty('--i', Math.max(0, TABS.findIndex(t => t[0] === (r.file === 'persona' ? 'classifica' : r.key))));
  currentHash = location.hash;
  if (current?.key === r.key) return refresh(current);

  const my = ++turn;
  if (current) {
    scrolls[current.key] = scrollY;
    if (alive.has(current.key)) current.root.hidden = true; else drop(current);
  }
  let v = alive.get(r.key);
  if (v) { v.root.hidden = false; current = v; refresh(v); scrollTo(0, scrolls[r.key] || 0); return; }

  v = current = { key: r.key, root: h('div'), view: null };
  views.append(v.root);
  if (TABS.some(t => t[0] === r.key)) alive.set(r.key, v);
  scrollTo(0, 0);
  try {
    const mod = await import(`./views/${r.file}.js${retry ? '?r=' + retry : ''}`);
    if (!v.root.isConnected) return;                       // nel frattempo buttata via
    v.view = mod.mount(v.root, { ...ctx, uid: r.uid });
    if (my === turn) refresh(v);
  } catch (e) { console.error(e); if (v.root.isConnected) broken(v, 'Non riesco ad aprire questa pagina'); }
}

function tapTab(e, id) {
  if (current?.key === id) { e.preventDefault(); scrollTo({ top: 0, behavior: 'smooth' }); }
}
function go(hash) {
  while (closeTopSheet());
  if (location.hash === hash) render(); else location.hash = hash;
}

function onState(s) {
  state = s;
  const off = s.online === false, demo = store.mode === 'demo';
  status.hidden = !off && !demo;
  status.classList.toggle('ap-off', off);
  const text = off ? 'Senza rete: salvo appena torna' : demo ? 'Modalità di prova: dati finti' : '';
  if (status.textContent !== text) status.textContent = text;
  render();
}

// --- Tasto indietro. Sotto la prima schermata c'e' una voce "base": cosi' il primo
// "indietro" arriva sempre qui e puo' chiudere il foglio aperto. L'app Android usa tronoBack.
let linkTap = 0;
document.addEventListener('click', e => {
  if (e.target.closest?.('a[href^="#"]')) linkTap = Date.now();
  if (!window.TronoApp && !armed) { armed = true; history.replaceState({ base: 1 }, ''); history.pushState({ app: 1 }, ''); }
}, true);
let armed = !!history.state?.app;
addEventListener('popstate', e => {
  const open = document.querySelector('dialog.sheet[open]');
  if (open && Date.now() - linkTap > 500) { closeTopSheet(); history.pushState({ app: 1 }, '', currentHash || '#home'); return; }
  while (closeTopSheet());
  if (e.state?.base) { armed = false; history.back(); return; }
  takeInvite(); render();
});

// Numeri giusti anche dopo mezzanotte o se l'app torna da sotto.
const tick = () => { if (!document.hidden && current) refresh(current); };
document.addEventListener('visibilitychange', tick);
setInterval(tick, 60000);

async function start() {
  history.scrollRestoration = 'manual';
  takeInvite();
  try {
    ({ store } = await import(`./store.js${retry ? '?r=' + retry : ''}`));
    ctx = { store, go };
    await store.init();
  } catch (e) {
    console.error(e);
    app.replaceChildren(failBox('Non riesco ad avviarmi', () => location.reload()));
    return;
  }
  app.replaceChildren(status, views, nav);
  store.subscribe(onState);
}
start();

if ('serviceWorker' in navigator && !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname))
  addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(e => console.warn('sw', e)));
