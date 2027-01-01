// La pagina: contatore, indicatori, classifica.
import { h, icon, poop, avatar, toast, vibrate, fmtTime } from './ui.js';
import { countFor, ranking, streak, bestStreak, dayCount, series, range, dayDiff, firstDay } from './stats.js';
import { openPost, askDelete } from './post.js';
import { bwCard } from './bwrapped.js';
import { faceSig, statusLine } from './effetti.js';
import { openProfile } from './profilo.js';

const GAP = 20000, NS = 'http://www.w3.org/2000/svg', calm = matchMedia('(prefers-reduced-motion: reduce)');
const svg = (t, a, ...k) => { const e = document.createElementNS(NS, t); for (const [x, v] of Object.entries(a)) if (v != null) e.setAttribute(x, v); e.append(...k.flat(4)); return e; };
const day = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n), cap = s => s[0].toUpperCase() + s.slice(1);
const memo = { rank: 'settimana' };
/** Curva morbida che non supera mai i valori veri. */
const curve = p => p.map(([x, y], i) => { if (!i) return `M${x} ${y}`; const [a, b] = p[i - 1], m = (a + x) / 2; return `C${m} ${b} ${m} ${y} ${x} ${y}`; }).join('');
let gid = 0;
function spark(v, color, w = 62, H = 30) {
  const max = Math.max(1, ...v), p = v.map((n, i) => [+(i * w / (v.length - 1)).toFixed(1), +(H - 2 - n / max * (H - 5)).toFixed(1)]), id = 'sp' + ++gid, d = curve(p);
  return svg('svg', { class: 'spark', width: w, height: H, viewBox: `0 0 ${w} ${H}`, 'aria-hidden': 'true' }, svg('defs', {}, svg('linearGradient', { id, x1: 0, y1: 0, x2: 0, y2: 1 }, svg('stop', { offset: 0, style: `stop-color:${color};stop-opacity:.35` }), svg('stop', { offset: 1, style: `stop-color:${color};stop-opacity:0` }))),
    svg('path', { d: `${d}V${H}H0Z`, fill: `url(#${id})` }), svg('path', { d, fill: 'none', style: `stroke:${color}`, 'stroke-width': 2, 'stroke-linecap': 'round' }));
}
/** Differenza col periodo prima, contando gli stessi giorni trascorsi: confronto alla pari. */
function diff(years, uid, periodo, now) {
  const r = range(periodo, 0, now), p = range(periodo, -1, now), n = dayDiff(r.from, now) + 1; let was = 0;
  for (let d = p.from, i = 0; i < n && d < p.to; i++, d = day(d, 1)) was += dayCount(years, uid, d);
  return countFor(years, uid, periodo, now) - was;
}
const delta = (n, than, even) => h('p.delta', { class: n > 0 ? 'up' : n < 0 ? 'down' : '' }, n ? h('b', null, `${n > 0 ? '▲' : '▼'} ${Math.abs(n)} `) : even, n ? than : '');

export function mount(root, { store }) {
  let st, lastAt = 0, shown = null;
  const part = (el, sig, make) => { if (el._s === sig) return; el._s = sig; el.replaceChildren(...[make()].flat(3).filter(Boolean)); };
  const hello = h('h1'), date = h('p'), gname = h('span');
  const n = h('span.hero-n.num', { 'aria-live': 'polite' }), run = h('p.streak'), last = h('.last');
  const add = h('button.add', { 'aria-label': 'Aggiungi una', onclick: tap }, poop(66), h('b', null, '+1'));
  const bw = h('.bw-slot'), month = h('section.card.stat'), serie = h('section.card.stat'), week = h('section.card'), year = h('section.card'), reg = h('section.card'), list = h('ol.rank');
  const pick = h('select.pick', { 'aria-label': 'Periodo della classifica', onchange: () => { memo.rank = pick.value; draw(); } }, ['settimana', 'mese', 'anno'].map(p => h('option', { value: p }, cap(p))));
  pick.value = memo.rank;
  const page = h('.page.dash', null,
    h('header.top', null, h('.grow', null, hello, date)), bw,
    h('.col', null, h('section.hero', null, h('div', null, h('h2', null, 'Oggi'), n, run), add, last), h('.two', null, month, serie), week),
    h('.col', null, h('section.card', null, h('.head', null, h('div', null, h('h2', null, 'Classifica'), gname), pick), list), year, reg));
  gname.className = 'small muted'; root.append(page);

  async function tap() {
    const now = Date.now(), mine = st.logs.find(l => l.uid === st.uid), ago = now - Math.max(lastAt, mine && mine.at <= now ? mine.at : 0);
    if (ago < GAP) { vibrate(15); return toast(`Già contata. Se è un’altra, riprova tra ${Math.ceil((GAP - ago) / 1000)} secondi.`); }
    const before = lastAt; lastAt = now; vibrate(35);
    if (!calm.matches) { const r = h('span.ring'); add.append(r); r.animate([{ transform: 'scale(1)', opacity: .9 }, { transform: 'scale(1.45)', opacity: 0 }], { duration: 550, easing: 'ease-out' }).finished.finally(() => r.remove()); }
    try {
      const id = await store.addLog({ at: now, type: 0, rating: 0, comment: '', place: '', secs: 0 });
      openPost(store, st, { id, uid: st.uid, at: now, type: 0, comment: '', power: 0, cons: 0, tags: [], pals: [], photo: false, p: 0 }, { isNew: true, onUndo: () => remove(id) });
    } catch (e) { lastAt = before; toast(e.message || 'Non riesco a registrare, riprova'); }
  }
  async function remove(id) { try { await store.deleteLog(id); lastAt = 0; toast('Tolta', { ms: 2000 }); } catch (e) { toast(e.message || 'Non riesco a toglierla'); } }

  function count(v) {
    if (shown === v) return; const old = shown; shown = v;
    if (old == null || calm.matches) return n.replaceChildren(h('span', null, v));
    const up = v > old ? 1 : -1, a = h('span', null, v), b = h('span.out', { 'aria-hidden': 'true' }, old), o = { duration: 320, easing: 'cubic-bezier(.2,.9,.3,1)' };
    n.replaceChildren(a, b); a.animate([{ transform: `translateY(${up * 50}%)`, opacity: 0 }, { transform: 'none', opacity: 1 }], o);
    b.animate([{ opacity: 1 }, { transform: `translateY(${up * -50}%)`, opacity: 0 }], { ...o, fill: 'forwards' }); setTimeout(() => b.remove(), 330);
  }

  function lines(mine, avg, labels, full) {
    const W = 320, H = 150, B = 24, L = 24, max = Math.max(4, ...mine, ...avg), x = i => L + 6 + i * (W - L - 14) / (mine.length - 1), y = v => H - B - v / max * (H - B - 10);
    const step = [1, 2, 5, 10, 20, 50, 100, 200, 500].find(s => max / s <= 4) || 1000, g = [], read = h('p.read', { 'aria-live': 'polite' }, 'Tocca il grafico per leggere un mese.');
    for (let v = 0; v <= max; v += step) g.push(svg('line', { x1: L, x2: W, y1: y(v), y2: y(v), style: 'stroke:var(--line)' }), svg('text', { x: L - 6, y: y(v) + 4, 'text-anchor': 'end' }, String(v)));
    labels.forEach((t, i) => { if (labels.length < 8 || i % 2) g.push(svg('text', { x: x(i), y: H - 4, 'text-anchor': 'middle' }, t)); });
    const path = (v, c, w) => svg('path', { d: curve(v.map((n, i) => [x(i), y(n)])), fill: 'none', style: `stroke:var(${c})`, 'stroke-width': w, 'stroke-linecap': 'round' });
    const rule = svg('line', { y1: 6, y2: H - B, style: 'stroke:var(--muted);display:none', 'stroke-dasharray': '3 4' }), dot = svg('circle', { r: 5, style: 'fill:var(--violet);stroke:var(--card);stroke-width:2.5;display:none' });
    const box = h('.line', { tabindex: 0, role: 'group', 'aria-label': 'Andamento mese per mese. Frecce per cambiare mese.' }, svg('svg', { viewBox: `0 0 ${W} ${H}`, width: '100%', 'aria-hidden': 'true' }, g, avg.length && path(avg, '--coral', 2) || '', path(mine, '--violet', 3), rule, dot));
    let sel = mine.length;
    const at = i => { sel = Math.max(0, Math.min(mine.length - 1, i)); rule.style.display = dot.style.display = ''; rule.setAttribute('x1', x(sel)); rule.setAttribute('x2', x(sel)); dot.setAttribute('cx', x(sel)); dot.setAttribute('cy', y(mine[sel])); read.textContent = `${cap(full[sel])}: tu ${mine[sel]}${avg.length ? `, media amici ${avg[sel].toLocaleString('it-IT', { maximumFractionDigits: 1 })}` : ''}`; };
    const move = e => { const r = box.getBoundingClientRect(); at(Math.round(((e.clientX - r.left) / r.width * W - L - 6) / (W - L - 14) * (mine.length - 1))); };
    box.addEventListener('pointerdown', move); box.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' || e.buttons) move(e); });
    box.addEventListener('keydown', e => { const s = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (s) { e.preventDefault(); at(sel + s); } });
    return [box, read];
  }
  function gauge(pct) {
    const arc = (a, b, c, o) => { const p = t => [110 - 88 * Math.cos(t * Math.PI), 104 - 88 * Math.sin(t * Math.PI)].map(v => v.toFixed(1)).join(' '); return svg('path', { d: `M${p(a)}A88 88 0 0 1 ${p(b)}`, fill: 'none', style: `stroke:var(${c})`, 'stroke-width': 20, opacity: o }); };
    const cuts = [[0, .24, '--coral'], [.26, .49, '--amber'], [.51, .74, '--violet-l'], [.76, 1, '--violet']], k = Math.max(.02, Math.min(.98, pct / 100)) * Math.PI;
    return svg('svg', { viewBox: '0 0 220 112', 'aria-hidden': 'true' }, cuts.map(([a, b, c]) => arc(a, b, c, pct / 100 >= a ? 1 : .22)), svg('circle', { cx: 110 - 88 * Math.cos(k), cy: 104 - 88 * Math.sin(k), r: 9, style: 'fill:var(--card);stroke:var(--ink);stroke-width:4' }));
  }

  function draw() {
    const now = new Date(), { years, uid: me, members } = st, c = p => countFor(years, me, p, now), today = now.toDateString(), mineY = JSON.stringify(Object.entries(years).filter(([, y]) => y.uid === me).map(([k, y]) => [k, y.days])) + today;
    const allY = JSON.stringify(Object.entries(years).map(([k, y]) => [k, y.days])) + today + JSON.stringify(Object.values(members).map(m => [m.uid, faceSig(m)]));
    hello.textContent = `Ciao ${members[me]?.name || ''}`.trim(); date.textContent = cap(now.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' })); gname.textContent = st.group?.name || '';
    count(c('giorno'));
    // Mese e settimana in corso sono a meta': nei grafici entrano solo se non c'e' ancora altro, se no sembrano un crollo.
    const from = firstDay(years), old = from && (from.getFullYear() * 12 + from.getMonth()) - (now.getFullYear() * 12 + now.getMonth()), end = old < 0 ? 1 : 0, wEnd = from && from < range('settimana', 0, now).from ? 1 : 0;
    const len = Math.max(6, Math.min(12, -old + 1 - end)), s = streak(years, me, now), months = Array.from({ length: len }, (_, i) => new Date(now.getFullYear(), now.getMonth() - len + 1 - end + i, 1)), perMonth = u => months.map(m => countFor(years, u, 'mese', m));
    part(run, String(s), () => s ? [icon('flame', 18), s === 1 ? '1 giorno di fila' : `${s} giorni di fila`] : 'Nessuna serie');
    const l = st.logs.find(x => x.uid === me), isToday = l && new Date(l.at).toDateString() === today;
    part(last, l ? l.id + l.at + l.p + today : '-', () => l ? [h('span', null, `Ultima: ${isToday ? 'oggi' : new Date(l.at).toLocaleDateString('it-IT', { day: 'numeric', month: 'long' })}, ${fmtTime(l.at)}`), h('span.last-do', null, h('button', { onclick: () => { const x = st.logs.find(y => y.id === l.id); if (x) openPost(store, st, x); } }, l.p ? 'Modifica' : 'Racconta'), h('button', { onclick: async () => { const x = st.logs.find(y => y.id === l.id); if (x && await askDelete(store, x)) lastAt = 0; } }, 'Togli'))] : h('span', null, 'Premi il pulsante quando hai fatto.'));
    const weeks = u => Array.from({ length: 8 }, (_, i) => countFor(years, u, 'settimana', day(now, (i - 7 - wEnd) * 7)));
    part(month, mineY, () => [h('h2', null, 'Questo mese'), h('.stat-row', null, h('span.num', null, c('mese')), spark(perMonth(me).slice(-6), 'var(--violet)')), delta(diff(years, me, 'mese', now), 'sul mese scorso', 'Pari col mese scorso')]);
    part(serie, mineY, () => { const t = firstDay(years, me), d = t ? dayDiff(t, now) + 1 : 1; return [h('h2', null, 'Media al giorno'), h('.stat-row', null, h('span.num', null, (c('sempre') / d).toLocaleString('it-IT', { maximumFractionDigits: 1 })), spark(weeks(me), 'var(--coral)')), h('p.delta', null, `Serie record: ${bestStreak(years, me)}`)]; });
    part(week, mineY, () => {
      const v = series(years, me, 'settimana', 0, now), max = Math.max(1, ...v.map(x => x.count));
      return [h('.head', null, h('div', null, h('h2', null, 'Questa settimana'), h('p.num', null, c('settimana'))), delta(diff(years, me, 'settimana', now), 'sulla scorsa', 'Pari con la scorsa')),
        h('ol.bars', null, v.map(x => h('li', { class: x.date.toDateString() === today ? 'today' : '', 'aria-label': `${x.date.toLocaleDateString('it-IT', { weekday: 'long' })}: ${x.count}` }, h('.bar', null, x.count > 0 && h('b', null, x.count), h('i', { class: x.count ? '' : 'zero', style: { height: x.count ? x.count / max * 88 + 'px' : '14px' } })), x.date.toLocaleDateString('it-IT', { weekday: 'narrow' }))))];
    });
    part(list, allY + memo.rank, () => ranking(st, memo.rank, now).map(r => { const m = members[r.uid], t = countFor(years, r.uid, 'giorno', now); return h('li', { class: r.uid === me ? 'me' : '' }, h('span.pos', null, r.rank), h('button.who.grow', { 'aria-label': `Profilo di ${m.name}`, onclick: () => openProfile(store, st, r.uid) }, avatar(m, 40), h('span.grow', null, h('b', null, r.uid === me ? `${m.name} (tu)` : m.name), statusLine(m, 'small') || h('span.small.muted', null, t ? `Oggi ${t}` : 'Oggi ancora niente'))), spark(weeks(r.uid), r.uid === me ? 'var(--violet)' : 'var(--coral)', 52, 26), h('span.num', null, r.count)); }));
    part(year, allY, () => {
      const others = Object.keys(members).filter(u => u !== me).map(perMonth), avg = others.length ? months.map((_, i) => others.reduce((a, v) => a + v[i], 0) / others.length) : [];
      return [h('.head', null, h('div', null, h('h2', null, 'Quest’anno'), h('p.num', null, c('anno'))), h('p.legend', null, h('span', null, h('i', { style: { background: 'var(--violet)' } }), 'Tu'), avg.length > 0 && h('span', null, h('i', { style: { background: 'var(--coral)' } }), 'Media amici'))),
        lines(perMonth(me), avg, months.map(m => cap(m.toLocaleDateString('it-IT', { month: 'short' }))), months.map(m => m.toLocaleDateString('it-IT', { month: 'long', year: 'numeric' })))];
    });
    part(reg, mineY, () => {
      const t = firstDay(years, me), span = t ? Math.min(30, dayDiff(t, now) + 1) : 0; let ok = 0; for (let i = 0; i < span; i++) if (dayCount(years, me, day(now, -i))) ok++;
      const pct = span ? Math.round(ok / span * 100) : 0;
      return [h('h2', null, 'Regolarità'), h('.gauge', null, gauge(pct), h('p.num', null, span ? pct + '%' : '–'), h('p', null, !span ? 'Ancora nessun dato' : pct >= 85 ? 'Orologio svizzero' : pct >= 60 ? 'Regolare' : pct >= 35 ? 'Altalenante' : 'Imprevedibile', h('span.small.muted', { style: { display: 'block' } }, span === 1 ? 'Conta i giorni con almeno una' : `${ok} giorni su ${span} con almeno una`)))];
    });
    part(bw, bwCard.sig(st, now, store.mode), () => bwCard(store, () => st, now));
  }
  return { update(s) { st = s; draw(); }, destroy() { page.remove(); } };
}
