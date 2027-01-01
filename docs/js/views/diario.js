// Diario: il feed del gruppo, dal piu' recente.
import { h, icon, poop, avatar, busy, toast, vibrate, TYPES, PLACES, REACTIONS, fmtSecs, fmtTime, fmtDay } from '../ui.js';
import { openLogSheet, typeArt } from './logsheet.js';

const WINDOW = 60, PAGE = 30, EX = { name: 'Ex membro', color: 60 };
const dayKey = ms => { const d = new Date(ms); return d.getFullYear() * 1e4 + d.getMonth() * 100 + d.getDate(); };
const newest = (a, b) => b.at - a.at || (a.id < b.id ? 1 : -1);
const isBare = l => !l.type && !l.rating && !l.comment && !l.place && !l.secs;
const hasReactions = l => Object.keys(l.reactions || {}).length > 0;

export function mount(root, ctx) {
  let st = null, gid, filter = 'tutti', openId = null, dead = false;
  let win = new Map();          // le ultime voci, tenute fresche dallo store
  const old = new Map();        // voci piu' vecchie, caricate a pagine
  let floor = {};               // fin dove abbiamo TUTTE le voci: {tutti: ms, [uid]: ms}
  const moved = new Map();      // voci mie a cui sto cambiando data: possono uscire dalla finestra
  const apart = new Set();      // voci vuote che l'utente ha voluto vedere una per una

  // Le modifiche alle voci vecchie non passano da state.logs: le riporto qui.
  const patchOld = (id, patch) => {
    if (win.has(id)) return;
    if (!patch) old.delete(id); else if (old.has(id)) old.set(id, { ...old.get(id), ...patch });
    draw();
  };
  const sheetStore = new Proxy(ctx.store, {
    get(s, k) {
      const v = s[k];
      if (typeof v !== 'function') return v;
      if (k === 'updateLog') return async (id, patch) => {
        const was = win.get(id); if (was) moved.set(id, { ...was, ...patch });
        try { const r = await s.updateLog(id, patch); patchOld(id, patch); return r; } catch (e) { moved.delete(id); throw e; }
      };
      if (k === 'deleteLog') return async id => { moved.delete(id); const r = await s.deleteLog(id); patchOld(id, null); return r; };
      if (k === 'addLog') return async log => { const id = await s.addLog(log); if (!win.has(id)) { old.set(id, { id, uid: st.uid, type: 0, rating: 0, comment: '', place: '', secs: 0, reactions: {}, ...log }); draw(); } return id; };
      return v.bind(s);
    },
  });

  const filters = h('.di-filters', { role: 'group', 'aria-label': 'Filtra il diario' });
  const feed = h('.di-feed');
  const more = h('button.btn.soft.wide', { hidden: true, onclick: () => busy(more, loadMore) }, 'Carica altre');
  const end = h('p.di-end.muted.small', { hidden: true }, 'Sei arrivato all’inizio del diario.');
  const page = h('.page.di-page', null, h('header.scene.di-scene', null, h('h1', null, 'Diario'), filters), feed, more, end);
  root.append(page);

  const who = uid => st.members?.[uid] || EX;
  const names = uids => uids.map(u => u === st.uid ? 'Tu' : who(u).name).join(', ');
  const floorOf = f => Math.min(floor.tutti ?? Infinity, (f !== 'commenti' && floor[f]) ?? Infinity);

  function visible() {
    const from = floorOf(filter === 'commenti' ? 'tutti' : filter);
    return [...win.values(), ...[...old.values()].filter(l => !win.has(l.id))]
      .filter(l => l.at >= from && (filter === 'tutti' || (filter === 'commenti' ? l.comment : l.uid === filter))).sort(newest);
  }

  async function loadMore() {
    const f = filter, key = f === 'commenti' ? 'tutti' : f, g = gid;
    // Coi commenti una pagina puo' non averne: ne provo qualcuna prima di fermarmi.
    for (let i = 0, found = 0; i < (f === 'commenti' ? 4 : 1) && !found && floorOf(key) > -Infinity; i++) {
      const from = floorOf(key);
      // +1: le voci nello stesso millisecondo del confine non vanno perse; i doppioni li toglie la Map.
      const list = await ctx.store.loadLogs({ ...(key !== 'tutti' && { uid: key }), before: from + 1, limit: PAGE });
      if (dead || g !== gid) return;
      for (const l of list) if (!win.has(l.id)) { if (!old.has(l.id) && l.comment) found++; old.set(l.id, l); }
      const last = Math.min(...list.map(l => l.at));
      if (key === 'tutti' && list.length < PAGE) floor.done = true;
      floor[key] = list.length < PAGE ? -Infinity : last < from ? last : from - 1;
    }
    draw();
  }

  async function react(log, emoji) {
    const mine = log.reactions?.[st.uid] === emoji ? null : emoji;
    openId = null; vibrate(12); draw();
    try {
      await ctx.store.react(log.id, mine);
      if (old.has(log.id)) { const r = { ...old.get(log.id).reactions }; if (mine) r[st.uid] = mine; else delete r[st.uid]; patchOld(log.id, { reactions: r }); }
    } catch (e) { toast(e.message || 'Reazione non salvata, riprova'); }
  }

  const face = (uid, size) => st.members?.[uid]
    ? h('a.di-face', { href: '#persona/' + uid, 'aria-label': 'Profilo di ' + who(uid).name }, avatar(who(uid), size))
    : h('span.di-face', null, avatar(EX, size));

  function details(l) {
    const d = [];
    if (l.type) d.push(h('span.di-type', null, typeArt(l.type, 34), TYPES[l.type]));
    if (l.rating) d.push(h('span.di-rate', { role: 'img', 'aria-label': `Voto ${l.rating} su 5` }, [1, 2, 3, 4, 5].map(n => h(n <= l.rating ? 'i.on' : 'i'))));
    if (l.place) d.push(h('span', null, PLACES[l.place] || l.place));
    if (l.secs) d.push(h('span.di-secs', null, icon('timer', 16), fmtSecs(l.secs)));
    return d.length ? h('span.di-details.small', null, d) : null;
  }

  function entry(l) {
    const mine = l.uid === st.uid, bare = isBare(l), open = openId === l.id, m = who(l.uid);
    const by = {};
    for (const [u, e] of Object.entries(l.reactions || {})) (by[e] ||= []).push(u);
    const groups = Object.entries(by).sort((a, b) => b[1].length - a[1].length);
    const text = [
      h('span.di-who', null, h('b', null, m.name), h('time.muted.small', { datetime: new Date(l.at).toISOString() }, fmtTime(l.at)), mine && h('span.di-pen', null, icon('edit', 15))),
      l.comment && h('span.di-comment', null, l.comment), details(l)];
    return h('li.di-entry', { class: bare ? 'bare' : '' },
      face(l.uid, bare ? 32 : 42),
      mine ? h('button.di-main', { 'data-f': 'm', 'aria-label': `Modifica la tua delle ${fmtTime(l.at)}`, onclick: () => openLogSheet({ ...ctx, store: sheetStore }, { log: win.get(l.id) || old.get(l.id) || l }) }, text)
        : h('div.di-main', null, text),
      h('button.icon-btn.di-add', { 'data-f': 'r', 'aria-label': 'Reazioni', 'aria-expanded': String(open), onclick: () => { openId = open ? null : l.id; draw(); } }, icon('smile', 22)),
      open ? h('.di-picker', null,
        h('.di-emojis', { role: 'group', 'aria-label': 'Scegli una reazione' }, REACTIONS.map(e => h('button', { 'data-f': e, 'aria-label': 'Reazione ' + e, 'aria-pressed': String(l.reactions?.[st.uid] === e), onclick: () => react(l, e) }, e))),
        groups.length > 0 && h('ul.di-by.small', null, groups.map(([e, u]) => h('li', null, h('span', null, e), h('span', null, names(u))))))
        : groups.length > 0 && h('.di-pills', null, groups.map(([e, u]) => h('button.di-pill', {
          'data-f': 'p' + e, title: names(u), 'aria-label': `${e} da ${names(u)}`, 'aria-pressed': String(u.includes(st.uid)), onclick: () => react(l, e),
        }, h('span', null, e), h('span.small', null, u.length > 1 ? String(u.length) : names(u))))));
  }

  const bunch = (ls) => h('li.di-entry.bare', null, face(ls[0].uid, 32),
    h('button.di-main', { 'data-f': 'b', 'aria-label': `${who(ls[0].uid).name}, ${ls.length} volte: mostra una per una`, onclick: () => { ls.forEach(l => apart.add(l.id)); draw(); } },
      h('span.di-who', null, h('b', null, who(ls[0].uid).name), h('span.small.di-n', null, ls.length + ' volte'),
        h('span.muted.small.di-times', null, fmtTime(ls.at(-1).at) + (ls.length > 2 ? '–' : ', ') + fmtTime(ls[0].at)))),
    h('span.di-chev', null, icon('next', 18)));

  /** Aggiorna i figli di box toccando solo quelli cambiati: scroll e fuoco restano dove sono. */
  function patch(box, items) {
    const have = new Map([...box.children].map(n => [n.dataset.k, n]));
    let at = box.firstElementChild;
    for (const { k, sig, make } of items) {
      let n = have.get(k); have.delete(k);
      if (!n || n._sig !== sig) {
        const f = n?.contains(document.activeElement) && document.activeElement.dataset.f, x = make();
        x.dataset.k = k; x._sig = sig;
        if (n) { if (at === n) at = x; n.replaceWith(x); if (f) [...x.querySelectorAll('[data-f]')].find(b => b.dataset.f === f)?.focus({ preventScroll: true }); }
        n = x;
      }
      if (n === at) at = at.nextElementSibling; else box.insertBefore(n, at);
    }
    have.forEach(n => n.remove());
  }

  function drawFilters() {
    const people = Object.values(st.members || {}).sort((a, b) => (b.uid === st.uid) - (a.uid === st.uid) || a.name.localeCompare(b.name, 'it'));
    if (!['tutti', 'commenti'].includes(filter) && !st.members?.[filter]) filter = 'tutti';
    const chip = (id, kids, sig) => ({ k: id, sig: sig + (filter === id), make: () => h('button.chip', { 'data-f': 'c', 'aria-pressed': String(filter === id), onclick: () => { filter = id; openId = null; draw(); } }, kids) });
    patch(filters, [chip('tutti', 'Tutti', ''), chip('commenti', 'Con commento', ''),
      ...people.map(m => chip(m.uid, [avatar(m, 26), m.uid === st.uid ? 'Io' : m.name], `${m.name}|${m.color}|${m.photo?.length}${m.photo?.slice(-24)}`))]);
  }

  function empty() {
    const some = win.size > 0;
    const [mood, t, p] = !some ? ['dorme', 'Qui dorme tutto', 'Quando qualcuno del gruppo ne registra una, la trovi in questa pagina.']
      : filter === 'commenti' ? ['felice', 'Nessun commento, per ora', 'Aggiungine uno alla prossima: il gruppo lo leggerà qui.']
        : ['dorme', filter === st.uid ? 'Non hai ancora voci' : `${who(filter).name} non ha ancora voci`, 'Il diario aspetta con pazienza.'];
    return h('.empty', null, poop(mood, 104), h('h3', null, t), h('p', null, p), !some && h('button.btn', { onclick: () => ctx.go('#home') }, 'Registra la prima'));
  }

  function draw() {
    if (!st || dead) return;
    drawFilters();
    const list = visible(), days = [];
    for (const l of list) {
      const k = dayKey(l.at);
      if (days.at(-1)?.k !== k) days.push({ k, at: l.at, rows: [] });
      const rows = days.at(-1).rows, loose = isBare(l) && !hasReactions(l) && !apart.has(l.id) && openId !== l.id, prev = rows.at(-1);
      if (loose && prev?.loose && prev.logs[0].uid === l.uid) prev.logs.push(l); else rows.push({ loose, logs: [l] });
    }
    const face = uid => { const m = who(uid); return [m.name, m.color, m.photo?.length, m.photo?.slice(-24)]; };
    const items = days.map(d => ({
      k: 'g' + d.k, sig: fmtDay(d.at), make: () => h('section.di-day', null, h('h2', null, fmtDay(d.at)), h('ul.di-list')),
    }));
    const more_ = floorOf(filter === 'commenti' ? 'tutti' : filter) > -Infinity;
    if (!list.length) items.push({ k: 'vuoto', sig: filter + win.size + more_, make: empty });
    patch(feed, items);
    for (const d of days) {
      const box = [...feed.children].find(n => n.dataset.k === 'g' + d.k).querySelector('.di-list');
      patch(box, d.rows.map(({ logs }) => logs.length > 1
        // la chiave e' la voce piu' vecchia: resta la stessa quando ne arrivano altre
        ? { k: 'b' + logs.at(-1).id, sig: JSON.stringify([logs.map(l => l.at), face(logs[0].uid)]), make: () => bunch(logs) }
        : { k: logs[0].id, sig: JSON.stringify([logs[0], face(logs[0].uid), openId === logs[0].id, Object.keys(logs[0].reactions || {}).map(u => who(u).name)]), make: () => entry(logs[0]) }));
    }
    more.hidden = !more_;
    end.hidden = more_ || list.length < 12;
  }

  const esc = e => { if (e.key === 'Escape' && openId) { openId = null; draw(); } };
  const away = e => { if (openId && !e.target.closest?.('.di-picker,.di-add,dialog,.toasts')) { openId = null; draw(); } };
  document.addEventListener('keydown', esc);
  page.addEventListener('click', away);

  return {
    update(state) {
      const left = Object.keys(st?.members || {}).filter(u => !state.members[u]);
      st = state;
      if (state.gid !== gid) { gid = state.gid; win = new Map(); old.clear(); moved.clear(); floor = {}; openId = null; }
      for (const [id, l] of old) if (left.includes(l.uid)) old.delete(id);   // come fa lo store con le ultime voci
      // Lo store puo' dare meno di 60 voci anche se ne esistono altre (salta chi e' uscito): chiedo ai totali.
      const logs = state.logs || [], total = Object.values(state.years || {}).reduce((n, y) => n + (y.total || 0), 0);
      const full = logs.length > 0 && (logs.length >= WINDOW || total > logs.length), oldest = full ? Math.min(...logs.map(l => l.at)) : -Infinity;
      const next = new Map(logs.map(l => [l.id, l]));
      const overlap = !win.size || [...win.keys()].some(id => next.has(id));
      if (!overlap) { old.clear(); floor = {}; }   // salto troppo lungo: in mezzo mancherebbero voci
      else {
        // Sparita dalla finestra: e' scivolata fuori solo se ne e' arrivata una piu' nuova, altrimenti e' cancellata.
        const fresh = Math.max(...logs.filter(l => !win.has(l.id)).map(l => l.at));
        for (const [id, l] of win) if (!next.has(id)) { if (moved.has(id)) old.set(id, moved.get(id)); else if (l.at < oldest && l.at < fresh && state.members[l.uid]) old.set(id, l); }
      }
      for (const [id, l] of next) { old.delete(id); if (moved.get(id)?.at === l.at) moved.delete(id); }
      win = next;
      floor.tutti = full ? Math.min(floor.tutti ?? Infinity, oldest) : -Infinity;
      if (full && floor.tutti === -Infinity && !floor.done) floor.tutti = oldest;
      draw();
    },
    destroy() { dead = true; document.removeEventListener('keydown', esc); page.remove(); },
  };
}
