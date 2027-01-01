// La bacheca: merda della settimana, racconti del gruppo, voti, verifica delle foto.
import { h, icon, avatar, sheet, toast, busy, vibrate } from './ui.js';
import { tagHue, powerWord, consWord, avgVote, nVotes, weekBest, when, dec } from './social.js';
import { canCheck, canHide } from './logic.js';
import { openPost, askDelete } from './post.js';
import { faceSig, statusLine } from './effetti.js';
import { openProfile } from './profilo.js';

const names = (st, ids) => ids.map(u => u === st.uid ? 'te' : st.members[u]?.name).filter(Boolean);
const joined = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' e ' + a.at(-1);
const meter = (label, v, word, kind) => h('.meter', null, h('span', null, label), h('b', null, word), h('span.num', null, v), h('.track', { class: kind }, h('i', { style: { '--v': v } })));
export const CHECKS = { 1: ['Vera', 'check'], 2: ['Falsa', 'close'] };

/** La foto: coperta finche' non la tocchi. Si scarica solo allora. */
export function shotBox(store, p, open, onOpen) {
  const box = h('.shot');
  const show = url => box.replaceChildren(h('img', { src: url, alt: 'Foto allegata', onclick: () => cover() }));
  const cover = (label = 'Tocca per guardare') => box.replaceChildren(h('button.cover', { onclick: async e => { const b = e.currentTarget; b.disabled = true; b.lastChild.textContent = 'Apro…'; try { const u = await store.loadShot(p.id); if (u) { onOpen?.(u); show(u); } else cover('Questa foto non c’è più'); } catch (x) { toast(x.message); cover(); } } }, icon('camera', 28), h('span', null, label)));
  open ? show(open) : cover(); return box;
}

export function mount(root, { store }) {
  let st, week = 0, extra = [], older = true;
  const seenShots = new Map(), cards = new Map(), voting = new Map(); // id -> voto che sto scegliendo
  const top = h('section.card.week'), feed = h('.feed'), more = h('button.btn.soft.wide', { onclick: () => busy(more, async () => {
    const last = all().at(-1), got = await store.loadPosts({ before: last ? last.p : undefined, limit: 20 }); extra.push(...got); older = got.length > 0; if (!older) toast('Non c’è altro'); draw();
  }) }, 'Mostra i più vecchi');
  const gname = h('p'), page = h('.page.board', null, h('header.top', null, h('.grow', null, h('h1', null, 'Bacheca'), gname)), top, feed, more); root.append(page);
  const all = () => { const ids = new Set(st.posts.map(p => p.id)); return [...st.posts, ...extra.filter(p => !ids.has(p.id))]; };
  /** I post vecchi non sono in ascolto: si aggiornano a mano. */
  const patch = (id, part) => { extra = extra.map(p => p.id === id ? { ...p, ...part } : p); draw(); };

  function votePanel(p) {
    const mine = p.votes[st.uid]; let v = voting.get(p.id) ?? mine ?? 6;
    const n = h('b.num', null, v), r = h('input.range.vote', { type: 'range', min: 1, max: 10, step: 1, value: v, 'aria-label': 'Il tuo voto', style: { '--v': (v - 1) / 9 * 100 } });
    r.addEventListener('input', () => { v = +r.value; voting.set(p.id, v); n.textContent = v; r.style.setProperty('--v', (v - 1) / 9 * 100); });
    const go = h('button.btn', { onclick: () => busy(go, async () => { await store.vote(p.id, v); vibrate(20); voting.delete(p.id); patch(p.id, { votes: { ...p.votes, [st.uid]: v } }); }) }, 'Vota');
    const off = mine && h('button.line-btn.center', { onclick: () => busy(off, async () => { await store.vote(p.id, null); voting.delete(p.id); const { [st.uid]: _, ...votes } = p.votes; patch(p.id, { votes }); }) }, 'Togli il mio voto');
    return h('.vote-panel', null, h('.vote-row', null, n, r, go), off);
  }
  function menu(p) {
    const me = st.uid, mine = p.uid === me, act = (ic, t, fn, red) => { const b = h('button.line-btn', { class: red ? 'red' : '', onclick: () => busy(b, async () => { s.close(); await fn(); }) }, icon(ic, 21), t); return b; };
    const s = sheet(mine ? 'Il tuo racconto' : `Di ${st.members[p.uid]?.name}`, [
      mine && act('pen', 'Modifica', () => openPost(store, st, p)),
      canCheck(st.group, me, p) && h('.judge', null, h('p', null, 'È vera?'), [1, 2].map(v => h('button.btn', { class: v === 1 ? '' : 'red', onclick: async () => { s.close(); await judge(p, v); } }, icon(CHECKS[v][1], 20), CHECKS[v][0]))),
      canCheck(st.group, me, p) && p.check > 0 && act('eyeoff', 'Togli la verifica', () => judge(p, 0)),
      canHide(st.group, me, p) && act('eyeoff', p.hide ? 'Rimetti la foto' : 'Nascondi la foto a tutti', async () => { await store.hidePhoto(p.id, !p.hide); patch(p.id, { hide: !p.hide }); }),
      mine && act('trash', 'Togli dalla bacheca e dal conteggio', async () => { if (await askDelete(store, p)) { extra = extra.filter(x => x.id !== p.id); draw(); } }, true)]);
  }
  async function judge(p, v) { try { await store.check(p.id, v); patch(p.id, { check: v }); toast(v === 1 ? 'Verificata: vera' : v ? 'Segnata come falsa: fuori dai premi' : 'Verifica tolta'); } catch (e) { toast(e.message); } }

  function card(p) {
    const m = st.members[p.uid], mine = p.uid === st.uid, n = nVotes(p), my = p.votes[st.uid], can = mine || canCheck(st.group, st.uid, p) || canHide(st.group, st.uid, p), pals = names(st, p.pals), open = voting.has(p.id);
    const showShot = p.photo && (!p.hide || mine || canHide(st.group, st.uid, p));
    return h('article.card.post', { id: 'p-' + p.id },
      h('header', null, h('button.who', { 'aria-label': `Profilo di ${m.name}`, onclick: () => openProfile(store, st, p.uid) }, avatar(m, 42), h('span.grow', null, h('b', null, mine ? `${m.name} (tu)` : m.name), statusLine(m), h('span.small.muted', null, when(p.at)))),
        p.check > 0 && h('span.badge', { class: p.check === 1 ? 'yes' : 'no' }, icon(CHECKS[p.check][1], 15), CHECKS[p.check][0]),
        can && h('button.icon-btn.muted', { 'aria-label': 'Altro', onclick: () => menu(p) }, icon('dots'))),
      p.comment && h('p.words', null, p.comment),
      pals.length > 0 && h('p.with', null, icon('users', 18), `Insieme a ${joined(pals)}`),
      (p.power > 0 || p.cons > 0) && h('.meters', null, p.power > 0 && meter('Potenza', p.power, powerWord(p.power), 'pow'), p.cons > 0 && meter('Consistenza', p.cons, consWord(p.cons), 'con')),
      p.tags.length > 0 && h('.pills', null, p.tags.map(t => h('span.pill', null, h('i.dot', { style: { '--h': tagHue(t) } }), t))),
      showShot && shotBox(store, p, seenShots.get(p.id), u => seenShots.set(p.id, u)),
      p.photo && p.hide && h('p.small.muted', null, 'Foto nascosta dall’admin.'),
      canCheck(st.group, st.uid, p) && !p.check && h('.ask', null, h('span.grow', null, 'Da verificare: è vera?'), [1, 2].map(v => h('button', { class: v === 1 ? 'yes' : 'no', onclick: () => judge(p, v) }, icon(CHECKS[v][1], 17), CHECKS[v][0]))),
      h('footer', null, h('button.avg', { disabled: !n, 'aria-label': n ? `Media ${dec(avgVote(p))}, ${n} voti. Vedi chi ha votato` : 'Ancora nessun voto', onclick: () => who(p) }, n > 0 && h('b.num', null, dec(avgVote(p))), h('span.small.muted', null, n ? n === 1 ? '1 voto' : `${n} voti` : 'Nessun voto')),
        !mine && h('button.btn.soft', { 'aria-expanded': String(open), onclick: () => { open ? voting.delete(p.id) : voting.set(p.id, my ?? 6); draw(); } }, open ? 'Chiudi' : my ? `Il tuo voto: ${my}` : 'Dai un voto')),
      open && !mine && votePanel(p));
  }
  function who(p) { sheet('Chi ha votato', h('ul.people', null, Object.entries(p.votes).filter(([u]) => st.members[u]).sort((a, b) => b[1] - a[1]).map(([u, v]) => h('li', null, avatar(st.members[u], 38), h('b.grow', null, st.members[u].name), h('b.num.big', null, v))))); }

  function drawWeek() {
    const w = weekBest(st.posts, week), sig = JSON.stringify([week, w, w && st.members[w.uid].name]); if (top._s === sig) return; top._s = sig;
    top.replaceChildren(h('.head', null, h('h2', null, 'Merda della settimana'), h('.seg.mini', { role: 'group', 'aria-label': 'Quale settimana' }, [[0, 'Questa'], [-1, 'Scorsa']].map(([v, t]) => h('button', { 'aria-pressed': String(week === v), onclick: () => { week = v; drawWeek(); } }, t)))),
      w ? h('button.winner', { onclick: () => jump(w.id) }, h('span.crown', null, icon('crown', 30)), h('span.grow', null, h('b', null, st.members[w.uid].name), h('span.w-words', null, w.comment || w.tags[0] || powerWord(w.power)), h('span.small', null, `${week ? 'Ha vinto' : 'In testa, per ora'}: ${nVotes(w) === 1 ? '1 voto' : nVotes(w) + ' voti'}`)), h('span.num', null, dec(avgVote(w))))
        : h('p.muted', null, week ? 'La scorsa settimana nessuno ha votato.' : 'Nessun voto ancora: vota le cacche degli amici e qui esce chi è in testa.'));
  }
  const jump = id => { const e = document.getElementById('p-' + id); if (e) { e.scrollIntoView({ behavior: 'smooth', block: 'center' }); e.animate([{ boxShadow: '0 0 0 3px var(--violet)' }, { boxShadow: '0 0 0 3px transparent' }], 1600); } };
  function draw() {
    gname.textContent = st.group?.name || ''; drawWeek();
    const list = all(), keep = new Set(list.map(p => p.id)); for (const id of cards.keys()) if (!keep.has(id)) cards.delete(id);
    const els = list.map(p => {
      const sig = JSON.stringify([p, voting.has(p.id), when(p.at), st.group.admin, st.group.owner, [p.uid, ...p.pals].map(u => faceSig(st.members[u]))]), old = cards.get(p.id);
      if (old?.sig === sig) return old.el; const el = card(p); cards.set(p.id, { sig, el }); return el;
    });
    // Si tocca solo cio' che cambia: scorrimento e cursori aperti restano dove sono.
    els.forEach((e, i) => { if (feed.children[i] !== e) feed.insertBefore(e, feed.children[i] || null); }); while (feed.children.length > els.length) feed.lastChild.remove();
    if (!els.length) feed.replaceChildren(h('.card.empty', null, h('b', null, 'Ancora nessun racconto'), h('p.muted', null, 'Premi +1 e scrivi com’è andata: lo leggono tutti qui.')));
    more.hidden = !older || !els.length;
  }
  return { update(s) { st = s; draw(); }, jump, destroy() { page.remove(); } };
}
