// Il lato sociale: parole per i cursori, tag, punteggi, merda della settimana, novita'. Solo conti, niente schermate.
import { startOfWeek } from './stats.js';
import { colorFrom } from './logic.js';

const word = (v, steps) => steps.find(([max]) => v <= max)[1];
export const powerWord = v => !v ? 'Non detto' : word(v, [[15, 'Un sussurro'], [35, 'Brezza'], [55, 'Onesta'], [75, 'Potente'], [90, 'Terremoto'], [100, 'Apocalisse']]);
/** Stesse soglie di bristol() in logic.js. */
export const consWord = v => !v ? 'Non detto' : word(v, [[12, 'Acqua'], [30, 'Molle'], [45, 'Morbida'], [60, 'Perfetta'], [78, 'Soda'], [92, 'Dura'], [100, 'Marmo']]);

/** Tag pronti: [nome, tinta del pallino, spiegazione]. */
export const TAGS = [
  ['diarrea', 30, 'Emergenza. Solidarietà.'],
  ['pasta e pesto', 135, 'Verdina e cremosa.'],
  ['bonbon', 340, 'Tante palline separate.'],
  ['cascata', 225, 'Tutta insieme, liquida.'],
  ['mattone', 20, 'Un blocco unico.'],
  ['serpente', 100, 'Lunga e continua.'],
  ['esplosiva', 50, 'Il vicino ha sentito.'],
  ['fantasma', 280, 'Carta pulita al primo colpo.'],
  ['doppietta', 195, 'Ne è arrivata subito un’altra.'],
  ['piccante', 5, 'Brucia anche all’uscita.'],
];
export const tagHue = t => TAGS.find(x => x[0] === t)?.[1] ?? colorFrom(t);
export const tagHint = t => TAGS.find(x => x[0] === t)?.[2] ?? '';
/** Tag inventati dal gruppo, dal piu' usato. */
export function groupTags(posts, n = 6) {
  const c = {}; for (const p of posts) for (const t of p.tags) if (!TAGS.some(x => x[0] === t)) c['#' + t] = (c['#' + t] || 0) + 1;
  return Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, n).map(([t]) => t.slice(1));
}

export const nVotes = p => Object.keys(p.votes).length;
export const avgVote = p => { const v = Object.values(p.votes); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0; };
/** Punteggio: media dei voti tirata verso 6 quando i voti sono pochi, cosi' un 10 solo non batte cinque 9. */
export const score = p => { const v = Object.values(p.votes); return v.length ? (v.reduce((a, b) => a + b, 0) + 6) / (v.length + 1) : 0; };
/** Le piu' votate, senza quelle dichiarate false. */
export const best = posts => posts.filter(p => p.check !== 2 && nVotes(p)).sort((a, b) => score(b) - score(a) || nVotes(b) - nVotes(a) || b.power - a.power || a.at - b.at);
/** Merda della settimana: off 0 = questa (chi e' in testa), -1 = la scorsa (vincitrice). null se nessuno ha votato. */
export function weekBest(posts, off = 0, now = new Date()) {
  const m = startOfWeek(now), from = new Date(m.getFullYear(), m.getMonth(), m.getDate() + off * 7).getTime(), to = new Date(m.getFullYear(), m.getMonth(), m.getDate() + off * 7 + 7).getTime();
  return best(posts.filter(p => p.at >= from && p.at < to))[0] ?? null;
}

// --- Novita': cosa e' successo da quando ho guardato l'ultima volta. Su questo telefono, senza testi: solo numeri.
const KEY = 'trono-visto';
const mark = p => `${nVotes(p)}|${p.check}`;
export function readSeen(gid) { try { const s = JSON.parse(localStorage[KEY]); if (s.gid === gid && s.t > 0) return s; } catch {} return null; }
export function writeSeen(state, now = Date.now()) {
  const s = { gid: state.gid, t: now, mine: Object.fromEntries(state.posts.filter(p => p.uid === state.uid).map(p => [p.id, mark(p)])) };
  try { localStorage[KEY] = JSON.stringify(s); } catch {} return s;
}
/** [{post, kind: 'post'|'tag'|'vote'|'check', at, fresh}] dal piu' recente, massimo 40. */
export function notices(state, seen) {
  const out = [], me = state.uid;
  for (const p of state.posts) {
    if (p.uid !== me) out.push({ post: p, kind: p.pals.includes(me) ? 'tag' : 'post', at: p.p, fresh: !!seen && p.p > seen.t });
    else {
      const [n, c] = (seen?.mine?.[p.id] ?? '0|0').split('|').map(Number);
      if (nVotes(p)) out.push({ post: p, kind: 'vote', at: p.p + 1, fresh: !!seen && nVotes(p) > n });
      if (p.check) out.push({ post: p, kind: 'check', at: p.p + 2, fresh: !!seen && p.check !== c });
    }
  }
  return out.sort((a, b) => b.fresh - a.fresh || b.at - a.at).slice(0, 40);
}
export const dec = (n, d = 1) => n.toLocaleString('it-IT', { maximumFractionDigits: d, minimumFractionDigits: n % 1 ? d : 0 });
export function when(ms, now = new Date()) {
  const d = new Date(ms), t = d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }), days = Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5);
  return days === 0 ? `oggi, ${t}` : days === 1 ? `ieri, ${t}` : days > 1 && days < 7 ? `${d.toLocaleDateString('it-IT', { weekday: 'long' })}, ${t}` : d.toLocaleDateString('it-IT', { day: 'numeric', month: 'long', ...(d.getFullYear() !== now.getFullYear() ? { year: 'numeric' } : {}) });
}
