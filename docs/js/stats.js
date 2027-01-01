// Statistiche: funzioni pure, tutto da state.years (YearDoc), orario locale, settimana da lunedi'.
// offset: 0 = periodo in corso, -1 = precedente, -2... (sempre <= 0). range().to e' ESCLUSO (inizio del periodo dopo).
// Per un periodo passato: countFor/ranking con now = range(periodo, offset).from.
export const PERIODI = ['settimana', 'mese', 'anno', 'sempre'];
const p2 = n => String(n).padStart(2, '0');
const num = v => Math.max(0, Number(v) || 0);
const add = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const keyOf = d => p2(d.getMonth() + 1) + p2(d.getDate());
/** Numero progressivo del giorno: serve per contare i giorni senza inciampare nell'ora legale. */
const serial = d => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
export const dayDiff = (a, b) => serial(b) - serial(a);
export const startOfWeek = d => add(d, -((d.getDay() + 6) % 7));
const fmt = (d, o) => d.toLocaleDateString('it-IT', o);

const docsOf = (years, uid) => Object.entries(years || {}).filter(([k, d]) => d && (d.uid ?? k.slice(0, k.lastIndexOf('_'))) === uid).map(([k, d]) => ({ ...d, year: Number(d.year ?? k.slice(k.lastIndexOf('_') + 1)) })).sort((a, b) => a.year - b.year);

/** Giorni con almeno una registrazione, dal piu' vecchio: [{date,count}] */
export function activeDays(years, uid) {
  return docsOf(years, uid).flatMap(d => Object.entries(d.days || {}).filter(([, n]) => num(n) > 0).sort(([a], [b]) => a < b ? -1 : 1)
    .map(([k, n]) => ({ date: new Date(d.year, Number(k.slice(0, 2)) - 1, Number(k.slice(2))), count: num(n) })));
}
/** Primo giorno registrato da uid (o da chiunque, senza uid); null se non c'e' niente. */
export function firstDay(years, uid) {
  const ids = uid ? [uid] : [...new Set(Object.entries(years || {}).map(([k, d]) => d?.uid ?? k.slice(0, k.lastIndexOf('_'))))];
  return ids.map(u => activeDays(years, u)[0]?.date).filter(Boolean).sort((a, b) => a - b)[0] || null;
}
export const dayCount = (years, uid, date) => num(years?.[`${uid}_${date.getFullYear()}`]?.days?.[keyOf(date)]);

function weekLabel(from, last) {
  const a = { day: 'numeric' }, sameY = from.getFullYear() === last.getFullYear(), sameM = sameY && from.getMonth() === last.getMonth();
  if (!sameM) a.month = 'short';
  if (!sameY) a.year = 'numeric';
  return `${fmt(from, a)} – ${fmt(last, { day: 'numeric', month: 'short', year: 'numeric' })}`;
}
export function range(periodo, offset = 0, now = new Date()) {
  const y = now.getFullYear(), m = now.getMonth();
  if (periodo === 'giorno') { const from = add(now, offset); return { from, to: add(from, 1), label: fmt(from, { day: 'numeric', month: 'long', year: 'numeric' }) }; }
  if (periodo === 'settimana') { const from = add(startOfWeek(now), offset * 7); return { from, to: add(from, 7), label: weekLabel(from, add(from, 6)) }; }
  if (periodo === 'mese') { const from = new Date(y, m + offset, 1); return { from, to: new Date(y, m + offset + 1, 1), label: fmt(from, { month: 'long', year: 'numeric' }) }; }
  if (periodo === 'anno') return { from: new Date(y + offset, 0, 1), to: new Date(y + offset + 1, 0, 1), label: String(y + offset) };
  return { from: new Date(2000, 0, 1), to: add(now, 1), label: 'Da sempre' };
}
const sumRange = (years, uid, from, to) => { let n = 0; for (let d = from; d < to; d = add(d, 1)) n += dayCount(years, uid, d); return n; };

export function countFor(years, uid, periodo, now = new Date()) {
  if (periodo === 'sempre') return activeDays(years, uid).reduce((s, d) => s + d.count, 0);
  if (periodo === 'anno') return Object.values(years?.[`${uid}_${now.getFullYear()}`]?.days || {}).reduce((s, n) => s + num(n), 0);
  const r = range(periodo, 0, now);
  return sumRange(years, uid, r.from, r.to);
}
/** Classifica: pari merito = stesso posto (1, 1, 3). Membri a zero inclusi. */
export function ranking(state, periodo, now = new Date()) {
  const ms = state.members || {};
  const list = Object.keys(ms).map(uid => ({ uid, count: countFor(state.years, uid, periodo, now), rank: 0 }))
    .sort((a, b) => b.count - a.count || (ms[a.uid].name || '').localeCompare(ms[b.uid].name || '', 'it') || (a.uid < b.uid ? -1 : 1));
  list.forEach((r, i) => { r.rank = i && list[i - 1].count === r.count ? list[i - 1].rank : i + 1; });
  return list;
}
/** Giorni di fila. Se oggi e' ancora a zero vale la serie fino a ieri. */
export function streak(years, uid, now = new Date()) {
  let d = add(now, 0), n = 0;
  if (!dayCount(years, uid, d)) d = add(d, -1);
  while (dayCount(years, uid, d)) { n++; d = add(d, -1); }
  return n;
}
export function bestStreak(years, uid) {
  let best = 0, run = 0, prev = null;
  for (const { date } of activeDays(years, uid)) { const s = serial(date); run = prev !== null && s === prev + 1 ? run + 1 : 1; prev = s; best = Math.max(best, run); }
  return best;
}
/** Settimana piu' ricca di sempre (numero). */
export function bestWeek(years, uid) {
  const w = {};
  for (const { date, count } of activeDays(years, uid)) { const k = serial(startOfWeek(date)); w[k] = (w[k] || 0) + count; }
  return Math.max(0, ...Object.values(w));
}
/** Barre: settimana = 7 giorni, mese = giorni, anno = 12 mesi, sempre = mesi dal primo giorno registrato. */
export function series(years, uid, periodo, offset = 0, now = new Date()) {
  const out = [], month = d => ({ label: fmt(d, { month: 'short' }), date: d, count: countFor(years, uid, 'mese', d) });
  if (periodo === 'sempre') {
    const f = firstDay(years, uid) || now;
    for (let d = new Date(f.getFullYear(), f.getMonth(), 1); d <= now; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) out.push(month(d));
    return out;
  }
  const { from, to } = range(periodo, offset, now);
  if (periodo === 'anno') { for (let m = 0; m < 12; m++) out.push(month(new Date(from.getFullYear(), m, 1))); return out; }
  for (let d = from; d < to; d = add(d, 1)) out.push({ label: periodo === 'mese' ? String(d.getDate()) : fmt(d, { weekday: 'short' }), date: d, count: dayCount(years, uid, d) });
  return out;
}
/** types = 8 numeri (0-7), hours = 24, weekdays = 7 da lunedi', places = {casa:n}; bestDay = {date,count} o null. */
export function summary(years, uid, now = new Date()) {
  const s = { total: 0, avgPerDay: 0, types: Array(8).fill(0), hours: Array(24).fill(0), places: {}, avgSecs: 0, avgRating: 0, timed: 0, rated: 0, bestDay: null, weekdays: Array(7).fill(0), firstDay: null };
  let secs = 0, stars = 0;
  for (const d of docsOf(years, uid)) {
    for (const [k, n] of Object.entries(d.types || {})) if (k in s.types) s.types[k] += num(n);
    for (const [k, n] of Object.entries(d.hours || {})) if (Number(k) in s.hours) s.hours[Number(k)] += num(n);
    for (const [k, n] of Object.entries(d.places || {})) if (num(n)) s.places[k] = (s.places[k] || 0) + num(n);
    secs += num(d.secs); s.timed += num(d.timed); stars += num(d.ratingSum); s.rated += num(d.rated);
  }
  const days = activeDays(years, uid);
  for (const d of days) { s.total += d.count; s.weekdays[(d.date.getDay() + 6) % 7] += d.count; if (!s.bestDay || d.count > s.bestDay.count) s.bestDay = d; }
  if (days.length) { s.firstDay = days[0].date; s.avgPerDay = s.total / Math.max(1, dayDiff(s.firstDay, now) + 1); }
  if (s.timed) s.avgSecs = secs / s.timed;
  if (s.rated) s.avgRating = stars / s.rated;
  return s;
}
