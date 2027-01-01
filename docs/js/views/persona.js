// Scheda di una persona: numeri, grafici, distintivi, ultime registrazioni.
import { h, icon, poop, avatar, TYPES, PLACES, fmtSecs, fmtTime, fmtDay } from '../ui.js';
import { countFor, streak, bestStreak, series, range, summary, dayCount, dayDiff, startOfWeek, firstDay } from '../stats.js';
import { badges, badgeIcon } from '../badges.js';

const PAGE = 10, WD = ['lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato', 'domenica'];
const gg = n => n === 1 ? '1 giorno' : `${n} giorni`, volte = n => n === 1 ? '1 volta' : `${n} volte`;
const dec = n => n.toLocaleString('it-IT', { maximumFractionDigits: 1 }), longDay = d => d.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const NS = 'http://www.w3.org/2000/svg';
const svg = (tag, attrs, ...kids) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs || {})) if (v != null) e.setAttribute(k, v); e.append(...kids.flat(5)); return e; };
function part(el, sig, build) { if (el._sig === sig) return; el._sig = sig; el.replaceChildren(...[build()].flat(3).filter(Boolean)); }

/** Barre verticali con lettura al tocco. items: [{count, tick, full}] ; idle = testo senza selezione. */
function bars(items, { idle, label, values = false, height = 120 }) {
  const max = Math.max(1, ...items.map(x => x.count)), read = h('p.pe-read', { 'aria-live': 'polite' }, idle);
  const cols = items.map(x => h('.pe-col', null, values && x.count > 0 && h('span.pe-val', null, x.count), h('.pe-fill', { style: { height: x.count / max * 100 + '%' } })));
  const plot = h('.pe-plot', { style: { height: height + 'px' } }, cols);
  const box = h('.pe-bars', { tabindex: 0, role: 'group', 'aria-label': label + '. Usa le frecce per leggere le barre.' }, !values && h('span.pe-max', null, 'max ' + max), plot, h('.pe-ticks', { 'aria-hidden': 'true' }, items.map(x => h('span', null, x.tick && h('i', null, x.tick)))));
  let sel = null;
  const pick = i => { if (i === sel) return; cols[sel]?.classList.remove('pe-on'); sel = i; cols[i]?.classList.add('pe-on'); plot.classList.toggle('pe-picked', i != null); read.textContent = i == null ? idle : `${items[i].full}: ${items[i].count}`; };
  const at = e => { const r = plot.getBoundingClientRect(); pick(Math.max(0, Math.min(items.length - 1, Math.floor((e.clientX - r.left) / r.width * items.length)))); };
  box.addEventListener('pointerdown', at);
  box.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' || e.buttons) at(e); });
  box.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') pick(null); });
  box.addEventListener('keydown', e => { const s = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (s) { e.preventDefault(); pick(Math.max(0, Math.min(items.length - 1, (sel ?? (s > 0 ? -1 : items.length)) + s))); } });
  return [read, box];
}
/** Barre orizzontali con nome e valore sempre visibili. */
function hbars(items) {
  const max = Math.max(1, ...items.map(x => x.count));
  return h('ul.pe-hbars', null, items.map(x => h('li', { class: x.count ? '' : 'pe-zero' }, h('span.pe-hname', null, x.name), h('span.pe-htrack', null, h('span', { style: { width: x.count / max * 100 + '%' } })), h('b', null, x.count))));
}

export function mount(root, ctx) {
  let uid = ctx.uid || ''; if (!uid) try { uid = decodeURIComponent(location.hash.split('/').slice(1).join('/')); } catch {}
  let state = null, periodo = 'settimana', offset = 0, logs = [], more = true, loading = false, failed = '', alive = true, asked = false, loaded = false;
  const goBack = () => history.length > 1 ? history.back() : ctx.go('#classifica');
  const sec = c => h('section' + (c || '')), head = sec('.pe-head'), nums = sec(), versus = h('p.pe-versus'), year = sec('.panel'), when = sec('.panel'), what = sec('.panel'), prize = sec('.panel'), last = sec('.panel'), none = h('div');
  // Andamento: comandi fissi, cambia solo il grafico
  const seg = h('.seg', { role: 'group', 'aria-label': 'Periodo del grafico' }, ['settimana', 'mese', 'anno'].map(p => h('button', { 'data-p': p, onclick: () => { periodo = p; offset = 0; draw(); } }, p[0].toUpperCase() + p.slice(1))));
  const prev = h('button.icon-btn', { 'aria-label': 'Periodo precedente', onclick: () => { offset--; draw(); } }, icon('back')), next = h('button.icon-btn', { 'aria-label': 'Periodo successivo', onclick: () => { offset = Math.min(0, offset + 1); draw(); } }, icon('next'));
  const label = h('b', { 'aria-live': 'polite' }), plot = h('div'), trend = h('section.panel', null, h('h2', null, 'Andamento'), h('.pe-controls', null, seg, h('.pe-nav', null, prev, label, next)), plot);
  const body = h('.pe-body', null, versus, none, trend, year, when, what, prize, last);
  root.replaceChildren(h('.page.pe-page', null, h('header.scene.pe-scene', null, h('button.icon-btn.pe-back', { 'aria-label': 'Indietro', onclick: goBack }, icon('back')), head, nums), body));

  function draw() {
    if (!state || state.ready === false) return;
    const now = new Date(), { members, years, uid: me } = state, m = members?.[uid], today = now.toDateString();
    head.hidden = nums.hidden = !m;
    if (!m) { part(body, 'manca', () => h('.empty', null, poop('triste', 110), h('h3', null, 'Qui non c’è nessuno'), h('p', null, 'Questa persona non fa più parte del gruppo.'), h('button.btn', { onclick: () => ctx.go('#classifica') }, 'Vai alla classifica'))); return; }
    if (body._sig === 'manca') { body._sig = ''; body.replaceChildren(versus, none, trend, year, when, what, prize, last); }
    const mine = uid === me, docs = JSON.stringify(Object.entries(years).filter(([, d]) => d?.uid === uid)) + today;
    const c = Object.fromEntries(['settimana', 'mese', 'anno', 'sempre'].map(p => [p, countFor(years, uid, p, now)])), s = summary(years, uid, now), some = s.total > 0;

    part(head, JSON.stringify([m, mine]), () => [avatar(m, 92), h('h1', null, m.name), m.bio && h('p.pe-bio', null, m.bio),
      m.joinedAt && h('p.muted.small', null, 'Nel gruppo da ' + new Date(m.joinedAt).toLocaleDateString('it-IT', { month: 'long', year: 'numeric' })), mine && h('a.btn.soft', { href: '#profilo' }, icon('edit', 20), 'Modifica profilo')]);
    part(nums, docs + m.goal, () => { const st = streak(years, uid, now), best = bestStreak(years, uid); return [h('.pe-nums', null, h('.pe-big', null, h('span.num', null, c.settimana), h('span', null, 'questa settimana')),
      h('dl', null, [['Questo mese', c.mese], ["Quest'anno", c.anno], ['Da sempre', c.sempre]].map(([k, v]) => h('div', null, h('dt', null, k), h('dd.num', null, v))))),
      m.goal > 0 && h('.pe-goal', null, h('.pe-meter', null, h('span', { style: { width: Math.min(100, c.settimana / m.goal * 100) + '%' } })), h('p.small', null, c.settimana >= m.goal ? `Obiettivo di ${m.goal} a settimana raggiunto` : `${c.settimana} su ${m.goal} per l'obiettivo della settimana`)),
      some && h('p.pe-streak', null, icon('flame', 22), h('span', null, h('b', null, st ? `${gg(st)} di fila` : 'Serie da ricominciare'), h('span.muted', null, st && st === best ? ', il suo massimo'.replace('suo', mine ? 'tuo' : 'suo') : `, record ${gg(best)}`)))]; });
    const my = members[me] && !mine ? countFor(years, me, 'settimana', now) : null;
    versus.hidden = my == null || !(my || c.settimana);
    if (my != null) versus.textContent = `Tu contro ${m.name}, questa settimana: ${my}\u00a0a\u00a0${c.settimana}. ` + (my > c.settimana ? 'Sei in vantaggio.' : my < c.settimana ? 'Ti tocca recuperare.' : 'Pari e patta.');

    for (const el of [trend, year, when, what]) el.hidden = !some;
    none.hidden = some;
    part(none, 'v' + mine, () => h('.empty', null, poop('dorme', 110), h('h3', null, 'Ancora tutto da scrivere'), h('p', null, mine ? 'Registra la prima dalla Home: qui compariranno grafici e abitudini.' : `${m.name} non ha ancora registrato niente.`), mine && h('a.btn', { href: '#home' }, 'Vai alla Home')));
    if (some) {
      const r = range(periodo, offset, now);
      for (const b of seg.children) b.setAttribute('aria-pressed', String(b.dataset.p === periodo));
      label.textContent = r.label; prev.disabled = r.from <= s.firstDay; next.disabled = offset >= 0;
      part(plot, docs + periodo + offset, () => {
        const it = series(years, uid, periodo, offset, now), tot = it.reduce((a, x) => a + x.count, 0);
        const opt = { weekday: 'long', day: 'numeric', month: 'long' };
        return bars(it.map((x, i) => ({ count: x.count, tick: periodo === 'mese' ? (i % 5 === 0 && i < 30 ? x.label : '') : periodo === 'anno' ? x.label.slice(0, 1).toUpperCase() : x.label, full: periodo === 'anno' ? x.date.toLocaleDateString('it-IT', { month: 'long' }) : x.date.toLocaleDateString('it-IT', opt) })),
          { idle: tot ? `${tot} in tutto. Tocca una barra per i dettagli.` : 'Niente in questo periodo.', label: 'Andamento ' + r.label, values: periodo !== 'mese', height: 130 });
      });
      part(year, docs, () => [h('h2', null, 'Ultimi dodici mesi'), heat(years, uid, now)]);
      part(when, docs, () => {
        const top = s.hours.indexOf(Math.max(...s.hours)), wd = s.weekdays.indexOf(Math.max(...s.weekdays)), hasH = s.hours.some(Boolean);
        return [h('h2', null, 'Quando'), h('p', null, hasH && `L'ora preferita è ${top === 1 ? "l'una" : top === 0 ? 'mezzanotte' : 'le ' + top}, il giorno ${WD[wd]}. `, `In media ${dec(s.avgPerDay)} al giorno.`),
          hasH && h('.pe-sub', null, h('h3', null, 'Ore del giorno'), bars(s.hours.map((n, i) => ({ count: n, tick: i % 6 === 0 ? String(i) : '', full: `Dalle ${i} alle ${i + 1}` })), { idle: 'Tocca una barra per i dettagli.', label: 'Ore del giorno', height: 90 })),
          h('.pe-sub', null, h('h3', null, 'Giorni della settimana'), bars(s.weekdays.map((n, i) => ({ count: n, tick: WD[i].slice(0, 3), full: WD[i][0].toUpperCase() + WD[i].slice(1) })), { idle: '', label: 'Giorni della settimana', values: true, height: 90 }))];
      });
      const types = s.types.slice(1), known = types.some(Boolean), pl = Object.entries(s.places).filter(([k]) => PLACES[k]).sort((a, b) => b[1] - a[1]);
      what.hidden = !known && !pl.length && !s.timed && !s.rated;
      part(what, docs, () => [h('h2', null, 'Come e dove'), (s.timed > 0 || s.rated > 0) && h('p', null, [s.timed > 0 && `Seduta media di ${fmtSecs(s.avgSecs)} minuti`, s.rated > 0 && `${s.timed ? 'voto' : 'Voto'} medio ${dec(s.avgRating)} su 5`].filter(Boolean).join(', ') + '.'),
        known && h('.pe-sub', null, h('h3', null, 'Scala di Bristol'), hbars(types.map((n, i) => ({ name: TYPES[i + 1], count: n }))), s.types[0] > 0 && h('p.muted.small', null, `Senza tipo: ${s.types[0]}`)),
        pl.length > 0 && h('.pe-sub', null, h('h3', null, 'Luoghi'), hbars(pl.map(([k, n]) => ({ name: PLACES[k], count: n }))))]);
    }
    part(prize, docs + m.goal, () => { const b = badges(state, uid, now), got = b.filter(x => x.got), miss = b.filter(x => !x.got).sort((a, z) => z.progress - a.progress);
      return [h('.row', null, h('h2.grow', null, 'Distintivi'), h('span.muted', null, `${got.length} su ${b.length}`)), h('ul.pe-badges', null, [...got, ...miss].map(x => h('li', { class: x.got ? '' : 'pe-miss' }, badgeIcon(x.id, x.got, 60), h('b', null, x.name), h('span.small.muted', null, x.desc),
        !x.got && x.goal > 1 && h('span.pe-prog', { role: 'img', 'aria-label': `${x.value} su ${x.goal}` }, h('span.pe-meter', null, h('span', { style: { width: x.progress * 100 + '%' } })), h('span.small', null, `${x.value}/${x.goal}`)))))]; });
    merge(); drawLogs();
    if (!asked && some) { asked = true; load(); }
  }

  // --- Ultime registrazioni: pagine dallo storico + novita' in diretta da state.logs
  function merge() {
    const all = state.logs || [];
    if (!loaded || !all.length) return;
    // state.logs copre tutto cio' che e' piu' recente del suo ultimo elemento (o tutto, se non e' pieno):
    // li' dentro comanda lui, cosi' spariscono anche le registrazioni cancellate.
    const edge = all.length >= 60 ? all[all.length - 1].at : -Infinity, old = more && logs.length ? logs[logs.length - 1].at : -Infinity;
    const live = all.filter(l => l.uid === uid && l.at >= old), ids = new Set(live.map(l => l.id));
    logs = [...live, ...logs.filter(l => l.at < edge && !ids.has(l.id))].sort((a, b) => b.at - a.at);
  }
  async function load() {
    if (loading) return; loading = true; failed = ''; drawLogs();
    const before = loaded && logs.length ? logs[logs.length - 1].at : undefined;
    try {
      const got = await ctx.store.loadLogs({ uid, before, limit: PAGE }), ids = new Set(got.map(l => l.id));
      logs = [...(before ? logs : []).filter(l => !ids.has(l.id)), ...got].sort((a, b) => b.at - a.at); more = got.length >= PAGE; loaded = true;
    } catch (e) { failed = e.message || 'Non riesco a caricare lo storico.'; }
    loading = false; if (alive) drawLogs();
  }
  function drawLogs() {
    last.hidden = !logs.length && !loading && !failed;
    part(last, JSON.stringify([logs, loading, failed, more, new Date().toDateString()]), () => [h('h2', null, 'Ultime registrazioni'), h('ul.pe-logs', null, logs.map(l => {
      const bits = [l.type > 0 && TYPES[l.type], PLACES[l.place], l.secs > 0 && fmtSecs(l.secs) + ' min', l.rating > 0 && `voto ${l.rating} su 5`].filter(Boolean), re = Object.values(l.reactions || {}).filter(Boolean).join(' ');
      return h('li', null, h('.pe-logtop', null, h('b', null, fmtDay(l.at)), h('span.muted', null, fmtTime(l.at))), bits.length > 0 && h('p.small.muted', null, bits.join(', ')), l.comment && h('p', null, l.comment), re && h('p.pe-re', { 'aria-label': 'Reazioni' }, re));
    })), failed && h('p.muted', null, failed), (more || failed) && h('button.btn.soft.wide', { disabled: loading, onclick: load }, loading ? 'Un attimo…' : failed ? 'Riprova' : 'Carica altre')]);
  }
  return { update(s) { state = s; draw(); }, destroy() { alive = false; } };
}

/** Mappa di calore: 53 settimane, colonna = settimana, riga = giorno. Si apre su oggi. */
function heat(years, uid, now) {
  const C = 15, G = 3, S = C + G, TOP = 20, W = 53, start = startOfWeek(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 52 * 7)), lvl = n => Math.min(4, n);
  const day = i => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i), n = dayDiff(start, now) + 1, cells = [], months = [];
  let total = 0, sel = null;
  for (let i = 0; i < n; i++) {
    const d = day(i), c = dayCount(years, uid, d); total += c;
    cells.push(svg('rect', { x: Math.floor(i / 7) * S + 1, y: TOP + i % 7 * S + 1, width: C, height: C, rx: 4, class: 'pe-l' + lvl(c) }));
    if (d.getDate() === 1 && i / 7 < W - 1.5) months.push(svg('text', { x: Math.floor(i / 7) * S + 1, y: 12 }, d.toLocaleDateString('it-IT', { month: 'short' })));
  }
  const idle = `${volte(total)} in un anno. Tocca un giorno per i dettagli.`, read = h('p.pe-read', { 'aria-live': 'polite' }, idle);
  const pic = svg('svg', { width: W * S + 2, height: TOP + 7 * S, 'aria-hidden': 'true' }, months, cells);
  const box = h('.pe-heat', { tabindex: 0, role: 'group', 'aria-label': 'Calendario degli ultimi dodici mesi. Usa le frecce per cambiare giorno.' }, pic);
  const pick = i => { if (i < 0 || i >= n) return; cells[sel]?.classList.remove('pe-sel'); sel = i; cells[i].classList.add('pe-sel'); const c = dayCount(years, uid, day(i)), t = longDay(day(i)); read.textContent = `${t[0].toUpperCase()}${t.slice(1)}: ${c || 'niente'}`; };
  pic.addEventListener('click', e => { const r = pic.getBoundingClientRect(), y = Math.floor((e.clientY - r.top - TOP) / S); if (y >= 0 && y < 7) pick(Math.floor((e.clientX - r.left) / S) * 7 + y); });
  box.addEventListener('keydown', e => { const s = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1 }[e.key]; if (!s) return; e.preventDefault(); pick(sel == null ? n - 1 : sel + s); const x = Math.floor(sel / 7) * S; if (x < box.scrollLeft || x > box.scrollLeft + box.clientWidth - S) box.scrollLeft = x - box.clientWidth / 2; });
  // Parte da oggi appena il riquadro ha una larghezza
  const ro = new ResizeObserver(() => { if (box.clientWidth) { box.scrollLeft = box.scrollWidth; ro.disconnect(); } }); ro.observe(box);
  return [read, h('.pe-heatrow', null, h('.pe-days', { 'aria-hidden': 'true' }, ['L', 'M', 'M', 'G', 'V', 'S', 'D'].map(x => h('span', null, x))), box),
    h('.pe-key.small.muted', { 'aria-hidden': 'true' }, [0, 1, 2, 3, 4].map(i => h('span', null, svg('svg', { width: 15, height: 15 }, svg('rect', { width: 15, height: 15, rx: 4, class: 'pe-l' + i })), i === 4 ? '4 o più' : String(i))))];
}
