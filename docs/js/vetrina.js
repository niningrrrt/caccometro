// Achievement: avviso quando se ne sblocca uno, scheda nel Profilo, elenco completo, vetrina. I conti stanno in achievement.js.
import { h, icon, sheet, toast, vibrate } from './ui.js';
import { LIST, GROUPS, facts, fresh, taken, shown, nearest, reached } from './achievement.js';

const today = () => { const d = new Date(); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); };
const when = n => new Date(n * 864e5).toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const coin = (a, cls = '') => h('span.coin', { class: 'c-' + a.group + ' ' + cls, 'aria-hidden': 'true' }, a.emoji);
const bar = (v, max) => h('span.med-bar', { 'aria-hidden': 'true' }, h('i', { style: { width: Math.round(v / max * 100) + '%' } }));
let past = { who: '', posts: [] }; // i miei racconti vecchi, letti una volta per apertura
const factsOf = st => facts(st, past.who === st.uid + st.gid ? past.posts : []);

/** Guarda a ogni cambio se c'e' qualcosa di nuovo. Aspetta che i fogli siano chiusi: un +1 sbagliato si puo' ancora annullare. */
export function watcher(store, open) {
  let st, who = '', timer = null, told = new Set(), running = false, again = false;
  const soon = ms => { clearTimeout(timer); timer = setTimeout(run, ms); };
  async function run() {
    if (!st?.gid || !st.members[st.uid]) return; if (document.hidden || document.querySelector('dialog[open]')) return soon(3000);
    if (running) { again = true; return; } running = true; const key = who;
    try {
      if (past.who !== key) { const posts = await store.loadMine().catch(() => null); if (key !== who) return; past = { who: key, posts: posts ?? [] }; }
      const m = st.members[st.uid].medals, list = fresh(factsOf(st), m.got).filter(a => !told.has(a.id)); if (!list.length) return;
      if (!await store.saveMedals({ got: { ...m.got, ...Object.fromEntries(list.map(a => [a.id, today()])) }, pin: m.pin })) return soon(8000);
      for (const a of list) told.add(a.id); vibrate(30);
      const text = list.length === 1 ? `${list[0].emoji} Sbloccato: ${list[0].name}` : list.length < 4 ? `Sbloccati: ${list.map(a => a.name).join(', ')}` : `Hai già ${list.length} achievement`;
      toast(text, { ms: 7000, action: 'Vedi', onAction: open });
    } catch (e) { console.warn('Achievement', e?.name); } finally { running = false; if (again || key !== who) { again = false; soon(1500); } }
  }
  return { update(s) { const k = s.gid ? s.uid + s.gid : ''; st = s; if (k !== who) { who = k; told = new Set(); } soon(1800); } };
}

/** I tre in vetrina, sulla scheda del profilo. */
export function shelf(m, onclick) {
  const top = shown(m.medals), n = taken(m.medals).length; if (!n) return null;
  return h('button.shelf', { type: 'button', 'aria-label': `Achievement: ${n}. In vetrina ${top.map(a => a.name).join(', ')}`, onclick }, top.map(a => h('span.shelf-it', null, coin(a), h('span', null, a.name))));
}
/** La scheda nella pagina Profilo. */
export function medalCard(st, onclick) {
  const m = st.members[st.uid].medals, f = factsOf(st), n = taken(m).length, near = nearest(f, m.got);
  return [h('.head', null, h('h2', null, 'Achievement'), h('span.small.muted', null, `${n} di ${LIST.length}`)), bar(n, LIST.length),
    near.length > 0 && h('ul.med-near', null, near.map(a => h('li', null, coin(a, 'off'), h('span.grow', null, h('b', null, a.name), h('span.small.muted', null, a.text)), h('span.num', null, `${reached(a, f)}/${a.max}`)))),
    h('button.btn.soft.wide', { type: 'button', onclick }, 'Vedi tutti')];
}
/** Elenco completo. Per me: progressi e scelta della vetrina; per gli altri solo quelli presi. */
export function openMedals(store, getState, uid) {
  const own = () => uid === getState().uid, body = h('.med-list'), name = getState().members[uid]?.name; if (!name) return; let show = 'tutti', pin = null, wait = Promise.resolve();
  const s = sheet(own() ? 'Achievement' : `Achievement di ${name}`, body), FILTERS = [['tutti', 'Tutti'], ['presi', 'Presi'], ['mancano', 'Da prendere']];
  function toggle(a) {
    const m = getState().members[uid].medals, now = pin ?? shown(m).map(x => x.id), next = now.includes(a.id) ? now.filter(i => i !== a.id) : [...now, a.id];
    if (next.length > 3) return toast('In vetrina ce ne stanno 3: prima togline uno'); if (!next.length) return toast('Almeno uno resta in vetrina');
    pin = next; vibrate(10); draw(); const mine = next; wait = wait.then(async () => { if (pin !== mine) return; if (!await store.saveMedals({ got: getState().members[uid].medals.got, pin: mine })) { pin = null; draw(); toast('Non riesco a salvare, riprova tra poco'); } }).catch(e => toast(e.message));
  }
  function row(a, m, f, top) {
    const has = a.id in m.got, v = f && !has ? reached(a, f) : 0, on = top.includes(a.id);
    return h('li', { class: has ? '' : 'off' }, coin(a, has ? '' : 'off'), h('span.grow', null, h('b', null, a.name), h('span.small', null, a.text), has ? h('span.small.muted', null, 'Preso il ' + when(m.got[a.id])) : a.max > 1 && f && h('span.med-do', null, bar(v, a.max), h('span.small.muted', null, `${v} di ${a.max}`))),
      has && f && h('button.icon-btn.star', { type: 'button', 'aria-pressed': String(on), 'aria-label': `${a.name} in vetrina`, onclick: () => toggle(a) }, icon('star', 23)));
  }
  function draw() {
    const st = getState(), m = st.members[uid]?.medals; if (!m) return s.close(); const f = own() ? factsOf(st) : null, n = taken(m).length, top = pin ?? shown(m).map(a => a.id), y = s.el.scrollTop;
    const want = a => { const has = a.id in m.got; return f ? show === 'tutti' || has === (show === 'presi') : has; };
    body.replaceChildren(...[f && h('.seg', { role: 'group', 'aria-label': 'Quali mostrare' }, FILTERS.map(([id, t]) => h('button', { type: 'button', 'aria-pressed': String(show === id), onclick: () => { show = id; draw(); s.el.scrollTop = 0; } }, t))),
      h('p.small.muted', null, f ? `${n} di ${LIST.length}. La stella mette in vetrina sul profilo, fino a 3.` : n < LIST.length ? `${n} presi, ${LIST.length - n} da prendere.` : 'Li ha presi tutti.'),
      GROUPS.map(([id, t]) => { const list = LIST.filter(a => a.group === id && want(a)); return list.length > 0 && h('section', null, h('h3', null, t), h('ul', null, list.map(a => row(a, m, f, top)))); })].flat().filter(Boolean)); s.el.scrollTop = y;
  }
  draw(); return s;
}
