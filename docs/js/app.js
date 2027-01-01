// Avvio: ingresso se manca account o gruppo, altrimenti la pagina unica.
import { h, poop, toast, applyTheme, closeTopSheet } from './ui.js';
import * as home from './home.js';
import * as ingresso from './ingresso.js';

applyTheme();
const app = document.getElementById('app'), status = h('.status', { hidden: true, role: 'status' }), main = h('main');
let store, state, view = null, kind = '';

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
  const next = !state.uid || !state.gid || (kind === 'ingresso' && view.hold) ? 'ingresso' : 'home:' + state.uid + state.gid;
  if (next !== kind) {
    view?.destroy(); while (closeTopSheet());
    kind = next; view = (next === 'ingresso' ? ingresso : home).mount(main, { store, refresh: render }); scrollTo(0, 0);
  }
  view.update(state);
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
  app.replaceChildren(status, main);
  store.subscribe(onState);
}
start();
if ('serviceWorker' in navigator && !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname))
  addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(e => console.warn('sw', e)));
