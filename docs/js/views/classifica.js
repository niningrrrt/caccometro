// Classifica: podio, elenco, corsa tra i membri, record.
import { h, icon, poop, avatar, share, fmtSecs } from '../ui.js';
import { ranking, range, dayCount, dayDiff, firstDay, streak, bestStreak, summary } from '../stats.js';

const NS = 'http://www.w3.org/2000/svg';
const svg = (tag, attrs, ...kids) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs || {})) if (v != null) e.setAttribute(k, v); e.append(...kids.flat(5).filter(x => x != null && x !== false)); return e; };
const NOMI = { settimana: 'Settimana', mese: 'Mese', anno: 'Anno', sempre: 'Sempre' };
const ORA = { settimana: ['Questa settimana', 'Settimana scorsa'], mese: ['Questo mese', 'Mese scorso'], anno: ["Quest'anno", "L'anno scorso"], sempre: ['Da sempre'] };
const DASH = [null, '7 5', '1.5 5', '11 4 1.5 4'];
const MAX_LINES = 6;
const gg = n => n === 1 ? '1 giorno' : `${n} giorni`;
const dateShort = d => d.toLocaleDateString('it-IT', { day: 'numeric', month: 'short' });
const memo = { periodo: 'settimana', offset: 0 }; // resta quando si torna da una persona

/** Ridisegna el solo se sig e' cambiata: niente lampeggi. */
function part(el, sig, build) { if (el._sig === sig) return; el._sig = sig; el.replaceChildren(...[build()].flat(3).filter(Boolean)); }

/** Tratteggio per chi ha una tinta vicina (meno di 30 gradi) a quella di un membro arrivato prima. */
function dashes(members) {
  const out = {}, seen = [];
  for (const m of Object.values(members).sort((a, b) => (a.joinedAt || 0) - (b.joinedAt || 0) || (a.uid < b.uid ? -1 : 1))) {
    const near = seen.filter(s => { const d = Math.abs((s.color ?? 50) - (m.color ?? 50)) % 360; return Math.min(d, 360 - d) < 30; }).map(s => out[s.uid]);
    const free = DASH.findIndex((_, i) => !near.includes(i));
    out[m.uid] = free < 0 ? near.length % DASH.length : free; seen.push(m);
  }
  return out;
}

export function mount(root, ctx) {
  let state = null, cursor = null, chart = null;
  const title = h('h2.cl-when'), sub = h('p.muted.small');
  const prev = h('button.icon-btn', { 'aria-label': 'Periodo precedente', onclick: () => move(-1) }, icon('back'));
  const next = h('button.icon-btn', { 'aria-label': 'Periodo successivo', onclick: () => move(1) }, icon('next'));
  const seg = h('.seg', { role: 'group', 'aria-label': 'Periodo' }, Object.entries(NOMI).map(([id, n]) => h('button', { 'data-p': id, onclick: () => { memo.periodo = id; memo.offset = 0; cursor = null; draw(); } }, n)));
  const podium = h('.cl-podium-box'), list = h('ol.cl-list'), race = h('section.panel.cl-race'), recs = h('section.panel');
  const page = h('.page.cl-page', null,
    h('.scene.cl-scene', null, h('header.row', null, h('h1.grow', null, 'Classifica'), h('button.icon-btn', { 'aria-label': 'Condividi la classifica', onclick: shareIt }, icon('share'))),
    seg, h('.cl-nav', null, prev, h('.cl-nav-text', { 'aria-live': 'polite' }, title, sub), next), podium), list, race, recs);
  root.replaceChildren(page);
  const ro = new ResizeObserver(() => chart?.resize());
  ro.observe(race);

  function move(n) { memo.offset = Math.min(0, memo.offset + n); cursor = null; draw(); }
  const period = now => { const r = range(memo.periodo, memo.offset, now); return { ...r, at: memo.offset ? r.from : now, name: ORA[memo.periodo][-memo.offset] || r.label }; };
  function shareIt() {
    if (!state) return;
    const r = period(new Date()), rows = ranking(state, memo.periodo, r.at);
    share([`Tronometro, ${state.group?.name || 'classifica'}`, r.name === r.label ? r.label : `${r.name} (${r.label})`, '', ...rows.map(x => `${x.count ? x.rank + '.' : '–'} ${state.members[x.uid].name}: ${x.count}`)].join('\n'));
  }

  function draw() {
    if (!state || state.ready === false) return;
    const now = new Date(), { periodo, offset } = memo, r = period(now), { members, years, uid: me } = state;
    for (const b of seg.children) b.setAttribute('aria-pressed', String(b.dataset.p === periodo));
    title.textContent = r.name; sub.textContent = r.name === r.label ? '' : r.label; sub.hidden = !sub.textContent;
    const first = firstDay(years);
    prev.style.visibility = next.style.visibility = periodo === 'sempre' ? 'hidden' : '';
    prev.disabled = !first || r.from <= first; next.disabled = offset >= 0;

    const rows = ranking(state, periodo, r.at), people = Object.values(members).map(m => [m.uid, m.name, m.color, m.photo?.length, m.photo?.slice(-24)]);
    const sig = JSON.stringify([periodo, offset, now.toDateString(), rows, people, me]);
    const streaks = Object.fromEntries(rows.map(x => [x.uid, offset ? 0 : streak(years, x.uid, now)]));
    part(podium, sig, () => drawPodium(rows, members));
    part(list, sig + JSON.stringify(streaks), () => rows.map(x => row(x, members[x.uid], rows[0].count, streaks[x.uid], me)));

    // Corsa: totale progressivo giorno per giorno
    const total = rows.reduce((s, x) => s + x.count, 0);
    race.hidden = !total;
    if (total) {
      const from = periodo === 'sempre' ? firstDay(years) : r.from;
      const end = offset ? dayDiff(r.from, r.to) : dayDiff(from, now) + 1;
      const daily = rows.map(x => { let n = 0; return Array.from({ length: end }, (_, i) => n += dayCount(years, x.uid, new Date(from.getFullYear(), from.getMonth(), from.getDate() + i))); });
      part(race, sig + JSON.stringify(daily), () => {
        chart = raceChart({ rows, daily, from, end, span: periodo === 'settimana' ? 7 : Math.max(7, end), members, me, periodo, dash: dashes(members), cursor, onCursor: i => { cursor = i; } });
        queueMicrotask(() => chart?.resize());
        return [h('h2', null, "L'andamento"), h('p.muted.small', null, 'Totale che cresce giorno dopo giorno. Scorri sul grafico per i dettagli.'), chart.el];
      });
    } else chart = null;

    const rec = records(state, now);
    recs.hidden = !rec.length;
    part(recs, JSON.stringify([rec, people]), () => [h('h2', null, 'Record del gruppo'), h('ul.cl-recs', null, rec.map(x => h('li', null, h('a.cl-rec', { href: '#persona/' + encodeURIComponent(x.uid) },
      icon(x.icon, 26), h('span.grow', null, h('b', null, x.name), h('span.muted.small', null, `${members[x.uid].name}${x.extra ? ', ' + x.extra : ''}`)), h('span.num', null, x.value)))))]);
  }
  return { update(s) { state = s; draw(); }, destroy() { ro.disconnect(); chart = null; } };
}

function drawPodium(rows, members) {
  const top = rows.filter(x => x.count > 0).slice(0, 3);
  if (!top.length) return h('.empty', null, poop('dorme', 104), h('h3', null, 'Tutto fermo'), h('p', null, 'Nessuno ha ancora registrato niente in questo periodo.'));
  const order = top.length === 3 ? [top[1], top[0], top[2]] : top;
  const winners = top.filter(x => x.rank === 1).length;
  const left = rows.filter(x => x.count > 0 && !top.includes(x) && x.rank <= 3), nomi = left.map(x => members[x.uid].name);
  return [h('.cl-podium', null, order.map(x => h('a.cl-step', { class: 'cl-r' + x.rank, href: '#persona/' + encodeURIComponent(x.uid), 'aria-label': `${x.rank}º posto: ${members[x.uid].name}, ${x.count}` },
    x.rank === 1 && poop('re', winners > 1 ? 62 : 84), avatar(members[x.uid], x.rank === 1 ? 60 : 50), h('span.cl-pname', null, members[x.uid].name),
    h('span.cl-block', null, h('span.num', { class: x.count > 999 ? 'cl-long' : '' }, x.count), h('span.cl-place', null, x.rank + 'º'))))),
    left.length > 0 && h('p.cl-also.small.muted', null, `A pari merito, ${left[0].rank}º posto anche per ${new Intl.ListFormat('it').format(nomi)}.`)];
}
function row(x, m, max, st, me) {
  const mine = x.uid === me;
  return h('li', null, h('a.cl-row', { class: mine ? 'cl-me' : '', href: '#persona/' + encodeURIComponent(x.uid), style: { '--mh': m.color ?? 50 } },
    h('span.cl-rank.num', null, x.count ? x.rank : '–'), avatar(m, 40),
    h('span.cl-mid', null, h('span.cl-line', null, h('span.cl-name', null, m.name), mine && h('span.cl-you', null, 'tu'), st > 1 && h('span.cl-streak', { 'aria-label': `${st} giorni di fila`, title: `${st} giorni di fila` }, icon('flame', 16), st)),
      h('span.cl-bar', null, h('span', { style: { width: (max ? x.count / max * 100 : 0) + '%' } }))),
    h('span.cl-count.num', null, x.count)));
}

function records({ members, years }, now) {
  const all = Object.keys(members).map(uid => ({ uid, s: summary(years, uid, now), best: bestStreak(years, uid) })), out = [];
  const top = f => all.reduce((a, b) => f(b) > (a ? f(a) : 0) ? b : a, null);
  const d = top(x => x.s.bestDay?.count || 0), k = top(x => x.best), t = top(x => x.s.avgSecs);
  if (d) out.push({ uid: d.uid, icon: 'trophy', name: 'Giorno più intenso', value: d.s.bestDay.count, extra: d.s.bestDay.date.toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' }) });
  if (k) out.push({ uid: k.uid, icon: 'flame', name: 'Serie più lunga', value: gg(k.best) });
  if (t) out.push({ uid: t.uid, icon: 'timer', name: 'Seduta media più lunga', value: fmtSecs(t.s.avgSecs), extra: t.s.timed === 1 ? '1 cronometrata' : `${t.s.timed} cronometrate` });
  return out;
}

function raceChart({ rows, daily, from, end, span, members, me, periodo, dash, cursor, onCursor }) {
  let shown = rows.map((x, i) => ({ ...x, v: daily[i], m: members[x.uid] }));
  const extra = shown.length - MAX_LINES;
  if (extra > 0) { const mine = shown.find(x => x.uid === me), a = shown.slice(0, MAX_LINES); if (mine && !a.includes(mine)) a[MAX_LINES - 1] = mine; shown = a; }
  const max = Math.max(1, ...shown.map(x => x.v[end - 1])), dateAt = i => new Date(from.getFullYear(), from.getMonth(), from.getDate() + i);
  const box = h('.cl-plot', { tabindex: 0, role: 'group', 'aria-label': 'Grafico del totale progressivo. Usa le frecce per cambiare giorno.' }), read = h('.cl-read', { 'aria-live': 'polite' });
  const H = 210, T = 10, B = 26, L = 28;
  let X, W = 0, rule, dots;
  const swatch = x => svg('svg', { width: 22, height: 10, 'aria-hidden': 'true' }, svg('line', { x1: 1, x2: 21, y1: 5, y2: 5, class: 'cl-ln', 'stroke-dasharray': DASH[dash[x.uid]], style: `--mh:${x.m.color ?? 50}` }));

  function pick(i) {
    const live = i != null, k = live ? i : end - 1; onCursor(live ? i : null); cursor = live ? i : null;
    const d = dateAt(k);
    read.replaceChildren(h('b.cl-read-day', null, d.toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short', ...(periodo === 'sempre' && { year: 'numeric' }) })),
      h('ul', null, [...shown].sort((a, b) => b.v[k] - a.v[k]).map(x => h('li', null, swatch(x), h('span', null, x.uid === me ? 'Tu' : x.m.name), h('b', null, x.v[k])))),
      extra > 0 && h('p.muted.small', null, `Nel grafico i primi ${MAX_LINES}${shown.some((x, i) => x.uid === me && i === MAX_LINES - 1) ? ', te compreso' : ''}.`) || '');
    if (!rule) return;
    rule.style.display = live ? '' : 'none'; rule.setAttribute('x1', X(k + 1)); rule.setAttribute('x2', X(k + 1));
    dots.forEach((c, n) => { c.setAttribute('cx', X(k + 1)); c.setAttribute('cy', c._y(shown[n].v[k])); });
  }
  function resize() {
    const w = Math.round(box.clientWidth); if (!w || w === W) return; W = w;
    const full = end >= span * .72, R = full ? 86 : 12;
    X = d => L + d / span * (w - L - R);
    const Y = v => H - B - v / max * (H - B - T);
    const step = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000].find(s => max / s <= 4) || Math.ceil(max / 4);
    const g = svg('g'), jump = Math.max(1, Math.ceil(end / 200));
    for (let v = 0; v <= max; v += step) g.append(svg('line', { x1: L, x2: w - R, y1: Y(v), y2: Y(v), class: 'cl-grid' }), svg('text', { x: L - 7, y: Y(v) + 4, 'text-anchor': 'end' }, String(v)));
    const n = periodo === 'settimana' ? 7 : Math.min(span, w > 420 ? 5 : 4);
    for (let t = 0; t < n; t++) { const i = Math.floor((t + (n === 7 ? 0 : .5)) * span / n), d = dateAt(i); g.append(svg('text', { x: X(i + .5), y: H - 7, 'text-anchor': 'middle' }, periodo === 'settimana' ? d.toLocaleDateString('it-IT', { weekday: 'short' }) : span > 300 ? d.toLocaleDateString('it-IT', { month: 'short', ...(periodo === 'sempre' && { year: '2-digit' }) }) : dateShort(d))); }
    // Linee: la mia per ultima, sopra le altre
    const lines = shown.map(x => { let p = `M${X(0)} ${Y(0)}`; for (let i = jump - 1; i < end; i += jump) p += `L${X(i + 1).toFixed(1)} ${Y(x.v[i]).toFixed(1)}`; p += `L${X(end)} ${Y(x.v[end - 1])}`; return [x, svg('path', { d: p, class: 'cl-ln' + (x.uid === me ? ' cl-mine' : ''), 'stroke-dasharray': DASH[dash[x.uid]], style: `--mh:${x.m.color ?? 50}` })]; }).sort((a, b) => (a[0].uid === me) - (b[0].uid === me)).map(a => a[1]);
    // Etichette a fine linea, distanziate se si toccano
    const lab = shown.map(x => ({ x, y: Y(x.v[end - 1]) })).sort((a, b) => a.y - b.y);
    lab.forEach((l, i) => { l.ly = Math.max(l.y, i ? lab[i - 1].ly + 16 : T + 2); });
    for (let i = lab.length - 1, lim = H - B; i >= 0; i--) { lab[i].ly = Math.min(lab[i].ly, lim); lim = lab[i].ly - 16; }
    const names = lab.map(l => { const nm = l.x.uid === me ? 'Tu' : l.x.m.name; return [svg('path', { d: `M${X(end) + 7} ${l.y}L${X(end) + 15} ${l.ly}`, class: 'cl-lead' }), svg('text', { x: X(end) + 18, y: l.ly + 4, class: 'cl-lab' }, nm.length > 9 ? nm.slice(0, 8) + '…' : nm)]; });
    rule = svg('line', { y1: T, y2: H - B, class: 'cl-rule' });
    dots = shown.map(x => { const c = svg('circle', { r: 4.5, class: 'cl-dot', style: `--mh:${x.m.color ?? 50}` }); c._y = Y; return c; });
    box.replaceChildren(svg('svg', { width: w, height: H, viewBox: `0 0 ${w} ${H}`, 'aria-hidden': 'true' }, g, rule, lines, names, dots));
    pick(cursor);
  }
  const at = e => { const r = box.getBoundingClientRect(), i = Math.floor((e.clientX - r.left - X(0)) / (X(1) - X(0))); pick(Math.max(0, Math.min(end - 1, i))); };
  box.addEventListener('pointerdown', at);
  box.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' || e.buttons) at(e); });
  box.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') pick(null); });
  box.addEventListener('keydown', e => { const s = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (s) { e.preventDefault(); pick(Math.max(0, Math.min(end - 1, (cursor ?? end - 1) + s))); } else if (e.key === 'Escape') pick(null); });
  if (cursor != null && cursor >= end) cursor = null;
  pick(cursor);
  return { el: h('figure', null, box, read), resize };
}
