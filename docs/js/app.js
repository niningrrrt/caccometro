// Avvio: ingresso se manca account o gruppo, altrimenti le tre pagine (Conta, Bacheca, Profilo) con la barra in basso.
import { h, icon, poop, toast, applyTheme, closeTopSheet } from './ui.js';
import * as home from './home.js';
import * as bacheca from './bacheca.js';
import * as ingresso from './ingresso.js';
import { openGroup } from './gruppo.js';
import { newsroom } from './novita.js';
import * as profilo from './profilo.js';
import { pulse } from './vivi.js';
import { watcher, openMedals } from './vetrina.js';
import { openPost } from './post.js';
import { takeDraft, lostPhoto, shrink, decode, cover } from './foto.js';

applyTheme();
const app = document.getElementById('app'), status = h('.status', { hidden: true, role: 'status' }), main = h('main');
let store, state, view = null, kind = '', tab = 'conta', group = null;
const VIEWS = { conta: home, bacheca, profilo, ingresso }, scrolls = {};
const tabBtn = (id, ic, t, fn) => h('button', { type: 'button', 'data-tab': id, onclick: fn }, icon(ic, 25), h('span', null, t));
const news = newsroom(id => { show('bacheca'); requestAnimationFrame(() => view.jump?.(id)); });
const nav = h('nav.tabs', { 'aria-label': 'Pagine', hidden: true }, h('div', null, tabBtn('conta', 'plus', 'Conta', () => show('conta')), tabBtn('bacheca', 'feed', 'Bacheca', () => show('bacheca')), tabBtn('gruppo', 'users', 'Gruppo', () => { group = openGroup(store, () => state); }), tabBtn('profilo', 'user', 'Profilo', () => show('profilo'))));
let live = null, medals = null, resumed = false;
/** Il telefono ha chiuso l'app mentre si scattava: si riapre il racconto (o il profilo) con quello che c'era e la foto appena fatta. */
async function resume() {
  const d = takeDraft(state.uid), lost = lostPhoto(); if (!d) return; let photo = '';
  if (lost) try { photo = d.kind === 'post' ? await shrink(lost) : cover(await decode(lost), ...(profilo.SIZES[d.kind] ?? profilo.SIZES.photo)); } catch (e) { toast(e.message); }
  if (d.kind !== 'post') { profilo.resume(state.uid, d.kind, d.data, photo); return show('profilo'); }
  const log = [...state.logs, ...state.posts].find(l => l.id === d.data.id && l.uid === state.uid); if (!log) return;
  openPost(store, state, log, { isNew: !!d.data.isNew && !log.p, draft: d.data, photoNow: photo || undefined, onUndo: () => store.deleteLog(log.id).catch(e => toast(e.message)) }); toast('Eccoci, riprendi da qui');
}
function show(t) { if (t === tab) return scrollTo({ top: 0, behavior: 'smooth' }); scrolls[tab] = scrollY; tab = t; render(); scrollTo(0, scrolls[t] || 0); }
/** Tasto indietro di Android: prima chiude i fogli, poi dalla bacheca torna al contatore. */
window.tronoBack = () => closeTopSheet() || (!nav.hidden && tab !== 'conta' && (show('conta'), true));

function takeInvite() {
  const m = location.hash.match(/^#invito\/([A-Za-z0-9]{16})(?![A-Za-z0-9])/);
  if (!m) return;
  const code = m[1].toUpperCase();
  history.replaceState(null, '', location.pathname + location.search);
  if (state?.gid) { if (!code.startsWith(state.gid)) toast('Hai già un gruppo: esci da quello per usare questo invito.', { ms: 6000 }); return; }
  try { sessionStorage.invito = code; } catch {}
  if (kind === 'ingresso') { view.destroy(); view = null; kind = ''; render(); }
}
function render() {
  if (!state?.ready) return;
  const next = !state.uid || !state.gid || (kind === 'ingresso' && view.hold) ? 'ingresso' : tab + ':' + state.uid + state.gid, inside = next !== 'ingresso';
  if (next !== kind) {
    view?.destroy(); if (!inside || !kind.endsWith(':' + state.uid + state.gid)) { while (closeTopSheet()); scrollTo(0, 0); }
    if (!inside) tab = 'conta';
    kind = next; view = VIEWS[inside ? tab : 'ingresso'].mount(main, { store, refresh: render });
    nav.hidden = !inside; for (const b of nav.querySelectorAll('button')) b.setAttribute('aria-current', b.dataset.tab === tab ? 'page' : 'false');
  }
  if (inside) { news.update(state); live.update(state); medals.update(state); }
  view.update(state);
  const top = main.querySelector('.top'); if (inside && top && news.bell.parentNode !== top) top.append(news.bell);
  if (group?.open) group.draw();
  if (inside && !resumed) { resumed = true; resume(); }
}
function onState(s) {
  state = s;
  const text = s.online === false ? 'Senza rete: salvo appena torna' : store.mode === 'demo' ? 'Modalità di prova: dati finti' : '';
  status.hidden = !text; if (status.textContent !== text) status.textContent = text;
  render();
}
const tick = () => { if (!document.hidden) render(); };
document.addEventListener('visibilitychange', tick); setInterval(tick, 60000);
addEventListener('hashchange', takeInvite);

async function start() {
  takeInvite();
  try { ({ store } = await import('./store.js')); await store.init(); } catch (e) {
    console.error(e);
    return app.replaceChildren(h('.boot', null, poop(64), h('p', null, 'Non riesco ad avviarmi. Controlla la rete.'), h('button.btn', { onclick: () => location.reload() }, 'Riprova')));
  }
  live = pulse(store); medals = watcher(store, () => openMedals(store, () => state, state.uid)); app.replaceChildren(status, main, nav, live.box);
  store.subscribe(onState);
}
start();
if ('serviceWorker' in navigator && !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname))
  addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(e => console.warn('sw', e)));
