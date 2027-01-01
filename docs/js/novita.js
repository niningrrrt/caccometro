// Novita': campanella, elenco, avviso al volo mentre l'app e' aperta. Senza server non arriva niente ad app chiusa.
import { h, icon, avatar, sheet, toast, vibrate } from './ui.js';
import { notices, readSeen, writeSeen, avgVote, nVotes, when, dec } from './social.js';

const cut = (s, n = 90) => s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s;
const about = p => p.comment ? `«${cut(p.comment)}»` : p.tags.length ? p.tags.join(', ') : 'Guarda com’è andata';
function say(st, n) {
  const p = n.post, who = st.members[p.uid]?.name;
  if (n.kind === 'vote') return [`${nVotes(p) === 1 ? 'Un voto' : nVotes(p) + ' voti'} alla tua, media ${dec(avgVote(p))}`, about(p)];
  if (n.kind === 'check') return [p.check === 1 ? 'La tua foto è stata verificata: vera' : 'La tua foto è stata segnata come falsa', about(p)];
  return [n.kind === 'tag' ? `${who} ti ha taggato` : who, about(p)];
}
/** goto(id) porta al post in bacheca. */
export function newsroom(goto) {
  let st, seen = null, known = null, since = Date.now();
  const n = h('span.count'), bell = h('button.bell', { onclick: () => open() }, icon('bell', 24), n);
  const fresh = () => notices(st, seen).filter(x => x.fresh);
  function paint() { const k = fresh().length; n.textContent = k > 9 ? '9+' : k; n.hidden = !k; bell.setAttribute('aria-label', k ? `Novità: ${k} da vedere` : 'Novità'); }
  function open() {
    const list = notices(st, seen), s = sheet('Novità', [list.length ? h('ul.news', null, list.map(x => h('li', null, h('button', { class: x.fresh ? 'fresh' : '', onclick: () => { s.close(); goto(x.post.id); } },
      x.post.uid === st.uid ? h('span.news-ic', null, icon(x.kind === 'vote' ? 'crown' : 'check', 22)) : avatar(st.members[x.post.uid], 42), h('span.grow', null, h('b', null, say(st, x)[0]), h('span.news-t', null, say(st, x)[1]), h('span.small.muted', null, when(x.post.p))))))) : h('p.muted', null, 'Ancora niente. Quando un amico racconta una cacca, la trovi qui.'),
      h('p.small.muted', null, 'Gli avvisi arrivano mentre l’app è aperta. Ad app chiusa li ritrovi qui.')]);
    seen = writeSeen(st); paint();
  }
  return {
    bell,
    update(s) {
      if (st?.gid !== s.gid) { known = null; seen = readSeen(s.gid); } st = s;
      if (!seen) seen = writeSeen(s); // prima volta: non si parte con cento novita'
      const now = s.posts.filter(p => p.uid !== s.uid);
      if (known) { const arrived = now.filter(p => !known.has(p.id) && p.p > since - 6e4); if (arrived.length && !document.hidden) { const p = arrived[0]; vibrate(20); toast(`${s.members[p.uid]?.name}: ${about(p)}`, { ms: 7000, action: 'Vedi', onAction: () => goto(p.id) }); } }
      known = new Set(now.map(p => p.id)); paint();
    },
  };
}
