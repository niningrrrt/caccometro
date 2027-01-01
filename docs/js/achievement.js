// Achievement: elenco e conti. Solo funzioni pure, niente schermate e niente rete (provate in prove-stats.html).
// I numeri escono da `years`; foto, voti, tag e amici dai post. Le foto false o oscurate non valgono.
import { activeDays, bestStreak, bestWeek, startOfWeek, dayDiff } from './stats.js';
import { TAGS, nVotes, avgVote, weekBest } from './social.js';

const ZERO = new Date(2000, 0, 1), serial = d => dayDiff(ZERO, d);
/** Giorno (numero progressivo) e ora di chi ha registrato. */
const clock = l => { const t = l.at + (l.tz ?? 0) * 6e4; return { day: Math.floor(t / 864e5), hour: Math.floor(t % 864e5 / 36e5) }; };
/** Lunghezza della fila piu' lunga di numeri consecutivi. */
const run = days => { let best = 0, n = 0, prev = null; for (const d of [...new Set(days)].sort((a, b) => a - b)) { n = prev !== null && d === prev + 1 ? n + 1 : 1; prev = d; best = Math.max(best, n); } return best; };
/** Il gruppo piu' numeroso, contando per settimana di pubblicazione. */
const topWeek = posts => { const c = {}; for (const p of posts) { const k = +startOfWeek(new Date(p.p)); c[k] = (c[k] || 0) + 1; } return Math.max(0, ...Object.values(c)); };
const perWeek = (years, uid) => { const w = new Map(); for (const { date, count } of activeDays(years, uid)) { const k = serial(startOfWeek(date)); w.set(k, (w.get(k) || 0) + count); } return w; };

/** Tutto quello che serve a decidere. st = stato del magazzino, mine = i miei post piu' vecchi di quelli in ascolto. */
export function facts(st, mine = [], now = new Date()) {
  const me = st.uid, days = activeDays(st.years, me).map(d => ({ n: serial(d.date), count: d.count, date: d.date })), today = serial(now), monday = serial(startOfWeek(now));
  const f = { total: 0, maxDay: 0, gap: 0, two: 0, ones: 0, newYear: 0, streak: bestStreak(st.years, me), week: bestWeek(st.years, me), top: 0, hours: new Set(), types: new Set(), perfect: 0 };
  days.forEach((d, i) => { f.total += d.count; f.maxDay = Math.max(f.maxDay, d.count); if (d.date.getMonth() === 0 && d.date.getDate() === 1) f.newYear = 1; if ((days[i + 1]?.n ?? today) - d.n > 2) f.gap = 1; });
  f.ones = run(days.filter(d => d.count === 1 && d.n < today).map(d => d.n)); // oggi puo' ancora diventare due
  for (const [k, y] of Object.entries(st.years)) if (k.slice(0, k.lastIndexOf('_')) === me) { for (const h in y.hours) f.hours.add(+h); for (const t in y.types) f.types.add(+t); f.perfect += y.types?.[4] || 0; }
  if (days.length) { // settimane intere e finite, dopo la prima cacca
    const mineW = perWeek(st.years, me), others = Object.keys(st.members).filter(u => u !== me).map(u => perWeek(st.years, u)), first = serial(startOfWeek(days[0].date));
    for (let w = first; w < monday; w += 7) {
      const n = mineW.get(w) || 0, rivals = others.map(o => o.get(w) || 0).filter(Boolean);
      if (n === 2 && w >= days[0].n) f.two = 1;
      if (n && rivals.length > 1 && rivals.every(r => r <= n)) f.top = 1;
    }
  }
  const all = new Map(); for (const p of [...mine, ...st.posts.filter(p => p.uid === me), ...st.logs.filter(l => l.uid === me && l.p)]) all.set(p.id, p);
  const posts = [...all.values()].filter(p => p.check !== 2), shots = posts.filter(p => p.photo && !p.hide), tags = new Set(posts.flatMap(p => p.tags)), theirs = st.posts.filter(p => p.uid !== me && p.check !== 2), voted = theirs.filter(p => p.votes[me]);
  const m = st.members[me];
  return Object.assign(f, {
    posts: posts.length, long: Math.max(0, ...posts.map(p => p.comment.length)), power: Math.max(0, ...posts.map(p => p.power)), tags: tags.size, own: [...tags].some(t => !TAGS.some(x => x[0] === t)),
    shots: shots.length, roll: run(shots.map(p => clock(p).day)), real: shots.some(p => p.check === 1), museum: shots.some(p => nVotes(p) > 1 && avgVote(p) >= 8), full: shots.some(p => p.comment && p.power && p.cons && p.tags.length), flash: shots.some(p => { const { hour } = clock(p); return hour >= 22 || hour < 5; }), group: shots.some(p => p.pals.length), critic: topWeek(voted.filter(p => p.photo)),
    bro: posts.some(p => p.pals.length), named: theirs.some(p => p.pals.includes(me)), jury: topWeek(voted), harsh: voted.some(p => p.votes[me] <= 2), ten: posts.some(p => Object.values(p.votes).includes(10)), crown: weekBest(st.posts, -1, now)?.uid === me,
    sync: st.logs.some(a => a.uid === me && st.logs.some(b => b.uid !== me && Math.abs(a.at - b.at) <= 6e5)), dressed: !!(m?.photo && m.look.frame && m.look.banner),
  });
}

export const GROUPS = [['ritmo', 'Ritmo'], ['forma', 'Orari e forma'], ['racconti', 'Racconti'], ['foto', 'Foto'], ['amici', 'Amici']];
const A = (group, id, emoji, name, text, max, value) => ({ group, id, emoji, name, text, max, value });
/** Gli id finiscono nei dati salvati: si possono aggiungere voci, mai cambiare un id. I primi tre nomi li ha scelti l'utente. */
export const LIST = [
  A('ritmo', 'supersmerdato', '💥', 'Super smerdato', '3 cacche nello stesso giorno', 3, f => f.maxDay),
  A('ritmo', 'gassyboy', '💨', 'Gassy Boy', 'Niente cacca per 2 giorni interi', 1, f => f.gap),
  A('ritmo', 'howdid', '🤨', 'How did we get here?', 'Solo 2 cacche in tutta la settimana', 1, f => f.two),
  A('ritmo', 'battesimo', '🚽', 'Battesimo', 'Conta la prima', 1, f => f.total),
  A('ritmo', 'dieci', '😌', 'Ci stai prendendo gusto', '10 in tutto', 10, f => f.total),
  A('ritmo', 'cento', '💯', 'Tripla cifra', '100 in tutto', 100, f => f.total),
  A('ritmo', 'guardia', '🎖️', 'Vecchia guardia', '250 in tutto', 250, f => f.total),
  A('ritmo', 'motore', '⚙️', 'Motore acceso', '3 giorni di fila', 3, f => f.streak),
  A('ritmo', 'settegiorni', '📅', 'Settimana perfetta', '7 giorni di fila', 7, f => f.streak),
  A('ritmo', 'metronomo', '⏱️', 'Metronomo', '14 giorni di fila', 14, f => f.streak),
  A('ritmo', 'treno', '🚂', 'Inarrestabile', '21 giorni di fila', 21, f => f.streak),
  A('ritmo', 'fabbrica', '🏭', 'Alta produzione', '10 in una settimana', 10, f => f.week),
  A('ritmo', 'chirurgo', '🎯', 'Precisione chirurgica', 'Una sola al giorno, per 5 giorni di fila', 5, f => f.ones),
  A('ritmo', 'capodanno', '🎆', 'Botto di Capodanno', 'Contane una il 1° gennaio', 1, f => f.newYear),
  A('forma', 'gallo', '🐓', 'Gallo del bagno', 'Una tra le 5 e le 7 del mattino', 1, f => f.hours.has(5) || f.hours.has(6)),
  A('forma', 'notte', '🦉', 'Turno di notte', 'Una tra mezzanotte e le 5', 1, f => [0, 1, 2, 3, 4].some(h => f.hours.has(h))),
  A('forma', 'orologio', '🕰️', 'Giro dell’orologio', 'In 10 ore diverse del giorno', 10, f => f.hours.size),
  A('forma', 'campionario', '🧪', 'Campionario', '5 consistenze diverse', 5, f => f.types.size),
  A('forma', 'manuale', '👌', 'Da manuale', '5 di consistenza Perfetta', 5, f => f.perfect),
  A('racconti', 'primapagina', '🖊️', 'Prima pagina', 'Pubblica il primo racconto', 1, f => f.posts),
  A('racconti', 'romanzo', '📖', 'Romanzo breve', 'Una descrizione di almeno 200 caratteri', 200, f => f.long),
  A('racconti', 'cronaca', '📰', 'Cronaca nera', '20 racconti pubblicati', 20, f => f.posts),
  A('racconti', 'apocalisse', '🌋', 'Apocalisse', 'Una di potenza 91 o più', 1, f => f.power > 90),
  A('racconti', 'catalogo', '🏷️', 'Catalogo', 'Usa 6 tag diversi', 6, f => f.tags),
  A('racconti', 'neologismo', '💡', 'Neologismo', 'Usa un tag inventato', 1, f => f.own),
  A('foto', 'scatto', '📸', 'Primo scatto', 'Allega una foto', 1, f => f.shots),
  A('foto', 'paparazzo', '🎞️', 'Paparazzo', '10 foto in tutto', 10, f => f.shots),
  A('foto', 'rullino', '🗓️', 'Rullino', 'Una foto al giorno, per 3 giorni di fila', 3, f => f.roll),
  A('foto', 'autentica', '🔏', 'Autentica', 'Una tua foto verificata come vera', 1, f => f.real),
  A('foto', 'museo', '🖼️', 'Da museo', 'Una foto con media 8 e almeno 2 voti', 1, f => f.museum),
  A('foto', 'completo', '🍽️', 'Servizio completo', 'Testo, cursori, tag e foto in un solo racconto', 1, f => f.full),
  A('foto', 'flash', '🔦', 'Flash notturno', 'Una foto tra le 22 e le 5', 1, f => f.flash),
  A('foto', 'collettiva', '🎪', 'Mostra collettiva', 'Una foto con un amico taggato', 1, f => f.group),
  A('foto', 'critico', '🧐', 'Critico d’arte', 'Vota 5 foto uscite nella stessa settimana', 5, f => f.critic),
  A('amici', 'poopbro', '🤝', 'Poop bro', 'Tagga un amico', 1, f => f.bro),
  A('amici', 'nome', '🔔', 'Hanno fatto il tuo nome', 'Un amico ti tagga', 1, f => f.named),
  A('amici', 'sincronia', '👯', 'In sincronia', 'Tu e un amico a meno di 10 minuti', 1, f => f.sync),
  A('amici', 'giuria', '⚖️', 'Giuria popolare', 'Vota 10 racconti usciti nella stessa settimana', 10, f => f.jury),
  A('amici', 'pieta', '🧊', 'Senza pietà', 'Dai un 1 o un 2', 1, f => f.harsh),
  A('amici', 'lode', '🌟', 'Dieci e lode', 'Ricevi un 10', 1, f => f.ten),
  A('amici', 'corona', '👑', 'Merda della settimana', 'Vinci la settimana in Bacheca', 1, f => f.crown),
  A('amici', 'podio', '🏆', 'In testa', 'Chiudi una settimana al primo posto, almeno in 3', 1, f => f.top),
  A('amici', 'presenza', '🎩', 'Bella presenza', 'Metti foto profilo, cornice e banner', 1, f => f.dressed),
];
const byId = Object.fromEntries(LIST.map(a => [a.id, a]));
/** A che punto e': numero da 0 a max. */
export const reached = (a, f) => Math.min(a.max, Number(a.value(f)) || 0);
/** Quelli raggiunti adesso e non ancora presi. */
export const fresh = (f, got) => LIST.filter(a => !(a.id in got) && reached(a, f) >= a.max);
/** Presi, dal piu' recente; quelli di versioni future, che qui non esistono, si saltano. */
export const taken = m => LIST.filter(a => a.id in m.got).sort((a, b) => m.got[b.id] - m.got[a.id]);
/** I tre in vetrina: quelli scelti, se no gli ultimi presi. */
export const shown = m => { const p = m.pin.filter(i => byId[i] && i in m.got).map(i => byId[i]); return p.length ? p : taken(m).slice(0, 3); };
/** I piu' vicini tra quelli da prendere, solo se gia' cominciati. */
export const nearest = (f, got, n = 2) => LIST.filter(a => a.max > 1 && !(a.id in got) && reached(a, f) > 0).sort((a, b) => reached(b, f) / b.max - reached(a, f) / a.max).slice(0, n);
