// Bwrapped: l'anno del gruppo raccontato a schermate. Esce a mezzanotte (ora italiana) del 31 dicembre.
import { h, icon, poop, avatar, toast, vibrate, applyTheme } from './ui.js';
import { bwrapped, lastReleased, releaseAt } from './bwrapped-dati.js';
import { avgVote, nVotes, dec, powerWord, tagHue } from './social.js';
import { shareCard } from './bwrapped-carta.js';

const has = (st, y) => Object.values(st.years).some(d => d.year === y && d.total > 0);
/** Anni gia' usciti e con qualcosa dentro, dal piu' recente. In demo anche l'anteprima dell'anno in corso se non c'e' altro. */
export function bwYears(st, demo, now = new Date()) {
  const last = lastReleased(now), r = [...new Set(Object.values(st.years).filter(d => d.total > 0 && d.year <= last).map(d => d.year))].sort((a, b) => b - a);
  return !r.length && demo && has(st, last + 1) ? [last + 1] : r;
}
const opened = y => { try { return localStorage['bwrapped-visto'] === String(y); } catch { return false; } };
/** In home: a dicembre l'attesa, a gennaio la scheda grande. */
export function bwCard(store, getState, now = new Date()) {
  const k = bwCard.kind(getState(), now, store.mode); if (!k) return null;
  if (k[0] === 'wait') return h('.card.bw-wait', null, icon('gift', 24), h('span', null, h('b', null, 'Il Bwrapped sta arrivando'), h('span.small.muted', null, k[2] <= 1 ? 'Esce stanotte a mezzanotte.' : `Mancano ${k[2]} giorni: esce a mezzanotte del 31.`)));
  return h('button.bw-card', { onclick: () => openBwrapped(store, getState, k[1]) }, h('span.grow', null, h('span.small', null, opened(k[1]) ? 'Riguardalo quando vuoi' : 'È uscito'), h('b', null, `Il tuo Bwrapped ${k[1]}`)), h('span.bw-go', null, icon('play', 24)), poop(120));
}
bwCard.kind = (st, now, mode) => {
  const y = bwYears(st, mode === 'demo', now)[0], left = releaseAt(now.getFullYear()) - now;
  if (y && (now.getMonth() === 0 || y > lastReleased(now))) return ['out', y];
  return now.getMonth() === 11 && left > 0 && has(st, now.getFullYear()) ? ['wait', now.getFullYear(), Math.ceil(left / 864e5)] : null;
};
bwCard.sig = (st, now, mode) => { const k = bwCard.kind(st, now, mode); return k ? k.join() + opened(k[1]) : '-'; };

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const MONTHS = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'], cap = s => s[0].toUpperCase() + s.slice(1);
const span = h => h >= 36 ? `Una ogni ${dec(h / 24)} giorni` : `Una ogni ${Math.max(1, Math.round(h))} ore`;
const day = p => new Date(p.at).toLocaleDateString('it-IT', { day: 'numeric', month: 'long' });

/** Le schermate: {tone, still (non va avanti da sola), make() -> elementi}. Chi non ha dati salta. */
function slides(store, st, d, stage) {
  const { my } = d, who = u => u === st.uid ? 'Tu' : st.members[u]?.name ?? 'Qualcuno', name = st.members[st.uid].name, out = [], add = (ok, tone, make, still) => { if (ok) out.push({ tone, make, still }); };
  const quote = (p, big, votes) => h('li.bw-post', null, h('b.num', null, big), h('span', null, h('b', null, p.comment ? `«${p.comment}»` : p.tags.join(', ') || powerWord(p.power)), h('span', null, `${p.uid === st.uid ? '' : who(p.uid) + ', '}${day(p)}${votes ? `, ${nVotes(p) === 1 ? '1 voto' : nVotes(p) + ' voti'}` : ''}`)));
  add(true, 'violet', () => [h('.bw-mark', null, poop(150)), h('h1.bw-title', null, 'Bwrapped', h('span', null, d.year)), h('p', null, `${name}, hai fatto tanto. Guardiamolo insieme.`)]);
  add(my.total > 4, 'lilac', () => {
    const max = Math.max(20, Math.ceil(my.total * 1.9 / 10) * 10); let v = Math.round(max / 2); const n = h('b.bw-huge.num', null, v), r = h('input.range.bw-range', { type: 'range', min: 1, max, value: v, 'aria-label': 'Quante ne hai fatte?', style: { '--v': 50 } });
    r.addEventListener('input', () => { v = +r.value; n.textContent = v; r.style.setProperty('--v', (v - 1) / (max - 1) * 100); });
    return [h('h2', null, `Secondo te, quante ne hai fatte nel ${d.year}?`), n, r, h('button.btn.wide', { onclick: () => { d.guess = v; stage.next(); } }, 'Scopri')];
  }, true);
  add(my.total > 0, 'violet', () => { const g = d.guess, off = g && Math.abs(g - my.total); return [h('p', null, g ? off === 0 ? 'Esatto. Le contavi di nascosto?' : off <= my.total * .1 ? `Avevi detto ${g}: quasi.` : g < my.total ? `Avevi detto ${g}. Ti sottovaluti.` : `Avevi detto ${g}. Ottimista.` : `Nel ${d.year} ne hai fatte`), h('b.bw-huge.num', { 'data-count': my.total }, my.total), h('p.bw-big', null, `${span(d.every)}.`), h('p', null, `Circa ${dec(d.weight.kg, d.weight.kg < 10 ? 1 : 0)} kg in tutto: come ${d.weight.like}. Stima nostra, senza bilancia.`)]; });
  add(my.total > 9 && my.months.filter(Boolean).length > 1, 'coral', () => { const max = Math.max(...my.months); return [h('h2', null, `${cap(MONTHS[d.topMonth])} è stato il tuo mese`), h('p', null, `${max} in un mese solo. Il giorno record: ${my.top.date.toLocaleDateString('it-IT', { day: 'numeric', month: 'long' })}, con ${my.top.count}.`), h('ol.bw-bars', null, my.months.map((n, i) => h('li', { class: i === d.topMonth ? 'on' : '', 'aria-label': `${MONTHS[i]}: ${n}` }, h('span', null, n || ''), h('i', { style: { height: `calc((100% - 48px) * ${(n / max).toFixed(3)})`, '--i': i } }), h('em', null, MONTHS[i][0].toUpperCase()))))]; });
  add(d.topHour >= 0 && my.total > 9, 'ink', () => { const max = Math.max(...my.hours), k = d.twin; return [h('h2', null, `La tua ora: le ${d.topHour}`), h('.bw-clock', { 'aria-hidden': 'true' }, my.hours.map((n, i) => h('i', { class: i === d.topHour ? 'on' : '', style: { '--a': `${i * 15}deg`, '--l': .12 + n / max * .88 } })), h('b', null, String(d.topHour).padStart(2, '0') + ':00')), k && h('p', null, 'Il tuo gemello d’intestino è ', h('b', null, who(k.uid)), `: orari simili al ${Math.min(99, Math.round(k.v * 100))}%.`)]; });
  add(my.streak > 1, 'amber', () => [h('p', null, 'La serie più lunga'), h('b.bw-huge.num', { 'data-count': my.streak }, my.streak), h('p.bw-big', null, 'giorni di fila'), h('p', null, `E in ${my.days} giorni su ${my.span} ce n’è stata almeno una.`)]);
  add(my.total > 9, 'violet', () => [h('p', null, 'Il tuo carattere'), h('.bw-mark.small', null, poop(110)), h('h1.bw-title', null, my.type.name), h('p.bw-big', null, my.type.text)]);
  add(d.strong.length, 'coral', () => [h('h2', null, 'Le più potenti'), h('ol.bw-list', null, d.strong.map(p => quote(p, p.power))), h('p', null, `Potenza media dell’anno: ${Math.round(my.avgPower)}, cioè «${powerWord(Math.round(my.avgPower)).toLowerCase()}».`)]);
  add(d.loved.length, 'lilac', () => [h('h2', null, 'Le più affascinanti del gruppo'), h('p', null, 'Le avete votate voi.'), h('ol.bw-list', null, d.loved.map(p => quote(p, dec(avgVote(p)), true)))]);
  add(my.tags.length > 2, 'ink', () => [h('h2', null, my.tags.length === 1 ? 'Un tag solo' : `${my.tags.length} tipi diversi in un anno`), h('.bw-tags', null, my.tags.slice(0, 9).map(([t, n], i) => h('span', { style: { '--h': tagHue(t), '--s': `${1.5 - i * .08}em` } }, h('i.dot', { style: { '--h': tagHue(t) } }), t, h('em', null, n)))), d.tagged && h('p', null, `La più variegata, il ${day(d.tagged)}: ${[...d.tagged.tags, ...d.tagged.pals.map(u => 'con ' + who(u))].join(', ')}.`)]);
  add(d.bros.length, 'amber', () => { const b = d.bros[0]; return [h('p', null, 'I tuoi poop bros'), h('.bw-duo', null, avatar(st.members[st.uid], 104), avatar(st.members[b.uid], 104)), h('h1.bw-title', null, who(b.uid)), h('p.bw-big', null, b.n === 1 ? 'Una volta insieme. Non si scorda.' : `${b.n} volte insieme.`), d.bros.length > 1 && h('p', null, `Poi ${d.bros.slice(1).map(x => `${who(x.uid)} (${x.n})`).join(' e ')}.`)]; });
  add(d.shots.length, 'ink', () => [h('h2', null, 'La galleria'), h('p', null, 'Tocca una foto per scoprirla.'), h('.bw-gallery', null, d.shots.map(p => { const b = h('button', { 'aria-label': `Foto di ${who(p.uid)}, ${day(p)}`, onclick: async () => { b.disabled = true; try { const u = await store.loadShot(p.id); b.replaceChildren(u ? h('img', { src: u, alt: '' }) : h('span', null, 'Non c’è più')); b.append(h('em', null, `${who(p.uid)}, ${dec(avgVote(p))}`)); } catch (e) { toast(e.message); } b.disabled = false; } }, poop(40)); return b; }))], true);
  add(d.awards.length, 'violet', () => [h('h2', null, 'I premi del gruppo'), h('ul.bw-awards', null, d.awards.map(a => h('li', null, avatar(st.members[a.uid], 44), h('span', null, h('span', null, a.title), h('b', null, who(a.uid))), h('em', null, a.text))))]);
  add(d.crown, 'coral', () => [h('span.bw-crown', null, icon('crown', 84)), h('p', null, `Merda dell’anno ${d.year}`), h('h1.bw-title', null, who(d.crown.uid)), h('p.bw-big', null, d.crown.comment ? `«${d.crown.comment}»` : d.crown.tags.join(', ') || powerWord(d.crown.power)), h('p', null, `Media ${dec(avgVote(d.crown))}, il ${day(d.crown)}.`)]);
  add(true, 'lilac', () => {
    const row = (a, b) => h('li', null, h('span', null, a), h('i'), h('b', null, b)), go = h('button.btn.wide', { onclick: async () => { go.disabled = true; try { await shareCard(d, name, st.group.name, d.bros[0] && who(d.bros[0].uid)); } catch (e) { if (e.name !== 'AbortError') toast('Non riesco a creare l’immagine'); } go.disabled = false; } }, icon('share', 20), 'Condividi');
    return [h('.receipt', null, h('b', null, 'Caccometro'), h('span', null, `Scontrino ${d.year} di ${name}`), h('ul', null, row('Totale', my.total), row('Giorni attivi', my.days), row('Serie record', my.streak), my.total > 0 && row('Mese migliore', cap(MONTHS[d.topMonth])), my.powered > 0 && row('Potenza media', Math.round(my.avgPower)), my.tags[0] && row('Tag preferito', my.tags[0][0]), d.bros[0] && row('Poop bro', who(d.bros[0].uid)), d.rank > 0 && row('Posto nel gruppo', `${d.rank}° su ${d.group.length}`)), h('b', null, my.type.name), h('span', null, 'Grazie e a presto')), go, h('button.line-btn.center', { onclick: () => stage.go(0) }, 'Rivedi dall’inizio')];
  }, true);
  return out;
}

export async function openBwrapped(store, getState, year) {
  const bars = h('.bw-steps', { 'aria-hidden': 'true' }), box = h('.bw-slide', { 'aria-live': 'polite' }), hold = h('button.icon-btn', { 'aria-label': 'Pausa', onclick: () => pause(!paused) }, icon('pause')), shut = h('button.icon-btn', { 'aria-label': 'Chiudi', onclick: () => end() }, icon('close'));
  const dlg = h('dialog.bw', { 'aria-label': `Bwrapped ${year}` }, h('.bw-frame', null, bars, h('.bw-top', null, h('b', null, 'Bwrapped'), h('span.grow'), hold, shut), box));
  let list = [], at = 0, timer = 0, paused = calm.matches, pressed = 0, anim = null;
  const stage = { next: () => stage.go(at + 1), go(i) {
    if (i >= list.length) return end(); at = Math.max(0, i); const s = list[at]; dlg.dataset.tone = s.tone; box.replaceChildren(...s.make().flat(3).filter(Boolean)); box.scrollTop = 0;
    if (!calm.matches) { [...box.children].forEach((e, n) => e.animate([{ opacity: 0, transform: 'translateY(26px)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: 70 * n, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' })); for (const e of box.querySelectorAll('[data-count]')) roll(e, +e.dataset.count); }
    [...bars.children].forEach((b, n) => { b.className = n < at ? 'done' : n === at ? 'now' : ''; }); hold.hidden = !!s.still; run();
  } };
  function roll(e, n) { const t0 = performance.now(), f = t => { const k = Math.min(1, (t - t0) / 1100); e.textContent = Math.round(n * (1 - (1 - k) ** 3)); if (k < 1 && e.isConnected) requestAnimationFrame(f); }; requestAnimationFrame(f); }
  function run() {
    clearTimeout(timer); anim?.cancel(); anim = null; const s = list[at], fill = bars.children[at]?.firstChild; if (!s || !fill) return;
    if (s.still || paused) { fill.style.transform = 'scaleX(1)'; return; }
    fill.style.transform = ''; anim = fill.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 8000, fill: 'forwards' }); timer = setTimeout(stage.next, 8000);
  }
  function pause(on) { paused = on; hold.replaceChildren(icon(on ? 'play' : 'pause')); hold.setAttribute('aria-label', on ? 'Riprendi' : 'Pausa'); run(); }
  const tool = e => e.target.closest('button,input,a');
  box.addEventListener('pointerdown', e => { if (tool(e)) return; pressed = Date.now(); clearTimeout(timer); anim?.pause(); }); // dito premuto = fermo
  box.addEventListener('pointercancel', () => { pressed = 0; run(); });
  box.addEventListener('click', e => { if (tool(e) || !list.length) return; const long = pressed && Date.now() - pressed > 450; pressed = 0; if (long) return run(); const r = box.getBoundingClientRect(); stage.go(at + ((e.clientX - r.left) / r.width < .3 ? -1 : 1)); });
  dlg.addEventListener('keydown', e => { if (e.target.matches('input')) return; if (e.key === 'ArrowRight') stage.next(); if (e.key === 'ArrowLeft') stage.go(at - 1); });
  // Si chiude subito da soli: l'evento "close" del browser puo' arrivare tardi.
  let over = false; const end = () => { if (over) return; over = true; clearTimeout(timer); anim?.cancel(); if (dlg.open) dlg.close(); dlg.remove(); applyTheme(); };
  dlg.addEventListener('close', end); dlg.shut = end;
  dlg.dataset.tone = 'violet'; box.append(h('.bw-mark', null, poop(150)), h('p', null, 'Sto riordinando l’anno…')); document.body.append(dlg); dlg.showModal();
  try { window.TronoApp?.barre?.('#46209f', '#46209f', true); } catch {}
  let posts = []; try { posts = await store.loadYear(year); } catch (e) { toast(`${e.message}. Intanto ecco i numeri.`); }
  if (!dlg.isConnected) return; const st = getState(); list = slides(store, st, bwrapped(st, year, posts), stage);
  bars.replaceChildren(...list.map(() => h('span', null, h('i')))); try { localStorage['bwrapped-visto'] = year; } catch {} vibrate(25); stage.go(0);
}
