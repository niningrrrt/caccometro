// I conti del Bwrapped, senza schermate. I numeri vengono dai contatori (years), i racconti dai post dell'anno.
import { activeDays, dayDiff } from './stats.js';
import { localDate } from './logic.js';
import { best, score } from './social.js';

const num = v => Math.max(0, Number(v) || 0), sum = a => a.reduce((x, y) => x + y, 0);
/** Mezzanotte italiana tra il 31/12 e l'1/1 (d'inverno l'Italia e' un'ora avanti su UTC), uguale per tutti i telefoni. */
export const releaseAt = year => Date.UTC(year, 11, 31, 23);
export const lastReleased = now => new Date(+now + 36e5).getUTCFullYear() - 1;
const KG = .128; // stima scherzosa: 128 g l'una
const THINGS = [[1.2, 'un mattone'], [4, 'un gatto'], [9, 'un bassotto'], [14, 'una bici'], [22, 'una valigia piena'], [32, 'un labrador'], [50, 'un sacco di cemento'], [75, 'una lavatrice'], [110, 'un panda'], [180, 'un pianoforte'], [1e9, 'un frigorifero pieno']];
export const weight = n => { const kg = n * KG; return { kg, like: THINGS.reduce((a, b) => Math.abs(b[0] - kg) < Math.abs(a[0] - kg) ? b : a)[1] }; };

const hoursOf = y => Array.from({ length: 24 }, (_, h) => num(y?.hours?.[h]));
const share = (h, list) => { const t = sum(h); return t ? sum(list.map(i => h[i])) / t : 0; };
const NIGHT = [22, 23, 0, 1, 2, 3, 4], DAWN = [5, 6, 7, 8];
/** Quanto si somigliano gli orari di due persone, 0-1. */
export function alike(a, b) { const s = h => h.map((_, i) => h[(i + 23) % 24] * .5 + h[i] + h[(i + 1) % 24] * .5), x = s(a), y = s(b), n = Math.sqrt(sum(x.map(v => v * v)) * sum(y.map(v => v * v))); return n ? sum(x.map((v, i) => v * y[i])) / n : 0; }

const TYPES = {
  vulcano: ['Il Vulcano', 'Poche parole, tanta potenza. Quando tocca a te lo sa tutto il palazzo.'],
  compagnia: ['L’Anima della festa', 'Da soli è un dovere, in compagnia è un evento. E tu lo sai.'],
  collezionista: ['Il Collezionista', 'Ogni volta diversa. Non ne hai ripetuta una per sbaglio.'],
  gufo: ['Il Gufo', 'Quando gli altri dormono, tu lavori. Nel silenzio, con metodo.'],
  fabbrica: ['La Fabbrica', 'Produzione continua, turni pieni, nessuno sciopero.'],
  metronomo: ['Il Metronomo', 'Precisione svizzera. Con te si possono regolare gli orologi.'],
  gallo: ['Il Gallo', 'Sveglia, caffè, missione compiuta. Prima ancora di colazione.'],
  minimalista: ['Il Minimalista', 'Poche ma sentite. Ogni volta è un’occasione.'],
  classico: ['Il Classico', 'Né troppo né troppo poco. Una certezza per tutto il gruppo.'],
};
function typeOf(m) {
  const k = m.perDay >= 1.9 ? 'fabbrica' : m.powered >= 5 && m.avgPower >= 70 ? 'vulcano' : m.withPals >= 5 && m.withPals / m.posts.length >= .25 ? 'compagnia' : share(m.hours, NIGHT) >= .3 ? 'gufo' : m.regular >= .85 ? 'metronomo'
    : share(m.hours, DAWN) >= .5 ? 'gallo' : m.tags.length >= 13 ? 'collezionista' : m.perDay < .55 ? 'minimalista' : 'classico';
  return { key: k, name: TYPES[k][0], text: TYPES[k][1] };
}
const count = list => { const c = new Map(); for (const x of list) c.set(x, (c.get(x) || 0) + 1); return [...c].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)); };

function person(state, uid, year, posts, until) {
  const y = state.years[`${uid}_${year}`], days = activeDays(y ? { [`${uid}_${year}`]: y } : {}, uid), hours = hoursOf(y), total = sum(days.map(d => d.count));
  const first = days[0]?.date ?? null, span = first ? Math.max(1, dayDiff(first, until) + 1) : 0, months = Array(12).fill(0); let streak = 0, run = 0, prev = null, top = null;
  for (const d of days) { months[d.date.getMonth()] += d.count; run = prev && dayDiff(prev, d.date) === 1 ? run + 1 : 1; prev = d.date; streak = Math.max(streak, run); if (!top || d.count > top.count) top = d; }
  const mine = posts.filter(p => p.uid === uid), pow = mine.filter(p => p.power), tags = count(mine.flatMap(p => p.tags));
  const m = { uid, total, days: days.length, first, span, months, hours, streak, top, perDay: span ? total / span : 0, regular: span ? days.length / span : 0, posts: mine, powered: pow.length, avgPower: pow.length ? sum(pow.map(p => p.power)) / pow.length : 0, tags, withPals: mine.filter(p => p.pals.length).length, types: y?.types ?? {} };
  m.type = typeOf(m); return m;
}
/** Coppie: quante volte insieme, in qualunque dei due racconti. */
function pairs(posts, members) { return count(posts.flatMap(p => p.pals.filter(u => members[u] && u !== p.uid).map(u => [p.uid, u].sort().join('|')))).map(([k, n]) => ({ pair: k.split('|'), n })); }

/** Tutto il Bwrapped di `state.uid`. posts = quelli dell'anno di tutto il gruppo (anche vuoto: i numeri restano). */
export function bwrapped(state, year, posts, now = new Date()) {
  const me = state.uid, ids = Object.keys(state.members), ok = posts.filter(p => p.check !== 2 && state.members[p.uid] && localDate(p).getUTCFullYear() === year), end = new Date(year, 11, 31), until = now < end ? now : end;
  const all = ids.map(u => person(state, u, year, ok, until)), my = all.find(x => x.uid === me), group = [...all].sort((a, b) => b.total - a.total || (a.uid < b.uid ? -1 : 1)).filter(x => x.total), couples = pairs(ok, state.members);
  const bros = couples.filter(c => c.pair.includes(me)).map(c => ({ uid: c.pair.find(u => u !== me), n: c.n })), likes = all.filter(x => x.uid !== me && x.total >= 5).map(x => ({ uid: x.uid, v: alike(my.hours, x.hours) })).sort((a, b) => b.v - a.v);
  const given = {}; for (const p of ok) for (const [u, v] of Object.entries(p.votes)) (given[u] ??= []).push(v);
  const king = (list, val, min = 0) => { const r = list.map(x => [x, val(x)]).filter(([, v]) => v > min).sort((a, b) => b[1] - a[1])[0]; return r ? { uid: r[0].uid, v: r[1] } : null; };
  const strict = Object.entries(given).filter(([u, v]) => state.members[u] && v.length >= 5).map(([uid, v]) => ({ uid, v: sum(v) / v.length })).sort((a, b) => a.v - b.v)[0] ?? null;
  const tagged = [...my.posts].filter(p => p.tags.length + p.pals.length > 1).sort((a, b) => b.tags.length + b.pals.length - a.tags.length - a.pals.length || score(b) - score(a))[0] ?? null;
  return {
    year, my, group, rank: group.findIndex(x => x.uid === me) + 1, groupTotal: sum(group.map(x => x.total)), weight: weight(my.total), every: my.total ? my.span * 24 / my.total : 0,
    topMonth: my.total ? my.months.indexOf(Math.max(...my.months)) : -1, topHour: sum(my.hours) ? my.hours.indexOf(Math.max(...my.hours)) : -1,
    strong: [...my.posts].filter(p => p.power).sort((a, b) => b.power - a.power || score(b) - score(a)).slice(0, 3), loved: best(ok).slice(0, 3), crown: best(ok)[0] ?? null, tagged,
    bros: bros.slice(0, 3), couple: couples[0] ?? null, twin: likes[0]?.v > .5 ? likes[0] : null, shots: best(ok.filter(p => p.photo && !p.hide)).slice(0, 6),
    awards: group.length < 2 ? [] : [
      ['Re del gruppo', king(group, x => x.total), v => `${v} in un anno`], ['Più costante', king(group, x => x.days), v => `${v} giorni diversi`], ['Più potente', king(group.filter(x => x.powered >= 3), x => Math.round(x.avgPower)), v => `potenza media ${v}`],
      ['Più varia', king(group, x => x.tags.length, 1), v => `${v} tag diversi`], ['Gufo', king(group.filter(x => x.total >= 10), x => Math.round(share(x.hours, NIGHT) * 100), 4), v => `${v}% di notte`], ['Giudice severo', strict, v => `dà in media ${v.toLocaleString('it-IT', { maximumFractionDigits: 1 })}`],
    ].filter(a => a[1]).map(([title, w, text]) => ({ title, uid: w.uid, text: text(w.v) })),
  };
}
