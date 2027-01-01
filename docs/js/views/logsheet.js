// Foglio "dettagli": aggiunge o modifica una registrazione. Tutto facoltativo tranne il quando.
import { h, icon, sheet, toast, confirmSheet, TYPES, PLACES } from '../ui.js';

const svg = (box, size, body) => new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" width="${size}" height="${size * .75}" aria-hidden="true">${body}</svg>`, 'image/svg+xml').documentElement;
const P = 'fill="var(--poop)"', LO = 'fill="none" stroke="var(--poop-lo)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"', HI = 'fill="none" stroke="var(--poop-hi)" stroke-width="2.6" stroke-linecap="round"';
const ball = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" ${P}/><path d="M${x - r * .5} ${y - r * .25}q${r * .15}-${r * .35} ${r * .5}-${r * .4}" ${HI}/>`;
const ART = [
  '<circle cx="32" cy="24" r="13" fill="none" stroke="var(--muted)" stroke-width="2.4" stroke-dasharray="4 5" stroke-linecap="round"/>',
  ball(14, 15, 6.5) + ball(32, 11, 5.5) + ball(49, 17, 7) + ball(22, 34, 7.5) + ball(41, 35, 6.5),
  `<path d="M9 27c-2-7 4-12 10-9 2-6 10-7 13-2 4-5 11-3 12 2 7-3 13 2 11 9 2 6-4 11-10 8-3 5-10 5-13 1-4 4-10 3-12-1-6 2-11-2-11-8z" ${P}/><path d="M21 19c-2 3-1 6 1 8M33 17c2 3 2 7-1 10M44 19c-2 3-2 6 0 9M27 35c0-2 1-4 3-5" ${LO}/><path d="M12 23c1-2 3-3 5-2.500" ${HI}/>`,
  `<rect x="5" y="15" width="54" height="19" rx="9.500" ${P}/><path d="m18 15 2 6-3 4M31 34l-2-6 3-4M43 15l-2 5 4 4-2 4" ${LO}/><path d="M11 21q1-2 3-2.300M50 20h2" ${HI}/>`,
  `<path d="M8 33c9 6 17 1 22-7s13-14 25-10" fill="none" stroke="var(--poop)" stroke-width="14" stroke-linecap="round"/><path d="M10 29c6 3 11 0 15-6 5-8 12-14 23-13" ${HI}/>`,
  `<path d="M7 17c1-6 9-8 14-5 5 3 4 10-1 12s-14 0-13-7zM35 13c3-5 13-5 17 0s0 10-6 11-14-5-11-11zM17 36c1-5 9-7 14-4s4 9-2 10-13-1-12-6zM41 35c2-4 10-4 12 0s-2 7-6 7-8-3-6-7z" ${P}/><path d="M12 15q2-2 4-1.500M40 13q3-2 5-1M22 34q2-1.500 4-1" ${HI}/>`,
  `<path d="M6 35c-3-5 3-8 6-7-1-6 6-8 9-5 0-7 9-10 13-4 5-4 12 0 10 5 6-2 10 3 7 6 6 0 9 5 5 8-4 4-46 4-50-3z" ${P}/><path d="M20 31c2-2 5-2 7 0M35 27c2-2 5-1 6 1M31 36c2-1 5-1 7 0" ${LO}/><path d="M25 20c1-2 3-3 5-2.500M14 27l2-1" ${HI}/><circle cx="9" cy="20" r="2.500" ${P}/><circle cx="55" cy="21" r="2" ${P}/>`,
  `<path d="M4 34c0-5 9-6 14-7s7-4 15-3 7 3 14 3 14 3 13 8-12 8-27 8S4 40 4 34z" ${P}/><path d="M15 33c5-3 11-3 15-3M38 32h5" ${HI}/><path d="M20 6c4 5 5 7 5 9a5 5 0 0 1-10 0c0-2 1-4 5-9zM40 9c3 4 4 5.500 4 7.500a4 4 0 0 1-8 0c0-2 1-3.500 4-7.500z" ${P}/>`,
];
/** Disegno della scala di Bristol (0 = non detto). */
export const typeArt = (n, size = 56) => svg('0 0 64 48', size, ART[n] || ART[0]);

const ROLL = '<path d="M5 7.500C5 5.600 7.700 4 11 4s6 1.600 6 3.500v9c0 1.900-2.700 3.500-6 3.500s-6-1.600-6-3.500z" fill="var(--roll)" stroke="currentColor" stroke-width="1.700"/><path d="M17 9h3.500v10.500H16" fill="var(--roll)" stroke="currentColor" stroke-width="1.700" stroke-linejoin="round"/><ellipse cx="11" cy="7.500" rx="2.300" ry="1.200" fill="currentColor"/>';
const VOTES = ['Nessun voto', 'Da dimenticare', 'Così così', 'Onesta', 'Ottima', 'Da incorniciare'];

const local = ms => { const d = new Date(ms); return new Date(ms - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };
const lazy = (p, ms = 1500) => Promise.race([p, new Promise(r => setTimeout(r, ms))]); // senza rete non si resta bloccati

export function openLogSheet(ctx, { log, at, secs } = {}) {
  const { store } = ctx;
  const startAt = log?.at ?? at ?? Date.now(), startSecs = log?.secs ?? secs ?? 0;
  const v = { type: log?.type || 0, rating: log?.rating || 0, place: log?.place || '' };

  const when = h('input.input', { type: 'datetime-local', value: local(startAt), max: local(Date.now()), required: true });

  const types = TYPES.map((name, i) => h('button.lo-type', { type: 'button', 'aria-pressed': 'false', onclick: () => pickType(v.type === i ? 0 : i) }, typeArt(i, 54), h('span', null, name)));
  const pickType = n => { v.type = n; types.forEach((b, i) => b.setAttribute('aria-pressed', i === n)); };
  pickType(v.type);

  const voteText = h('span.lo-side');
  const votes = [1, 2, 3, 4, 5].map(n => h('button.lo-vote', { type: 'button', 'aria-label': `${n} su 5, ${VOTES[n]}`, onclick: () => pickVote(v.rating === n ? 0 : n) }, svg('3 2 20 20', 34, ROLL)));
  votes.forEach(b => b.firstChild.setAttribute('height', 34));
  const pickVote = n => { v.rating = n; voteText.textContent = VOTES[n]; votes.forEach((b, i) => { b.classList.toggle('lo-on', i < n); b.setAttribute('aria-pressed', i + 1 === n); }); };
  pickVote(v.rating);

  const places = Object.entries(PLACES).map(([id, name]) => h('button.chip', { type: 'button', 'data-id': id, onclick: () => pickPlace(v.place === id ? '' : id) }, name));
  const pickPlace = id => { v.place = id; places.forEach(b => b.setAttribute('aria-pressed', b.dataset.id === id)); };
  pickPlace(v.place);

  const count = h('span.lo-side');
  const comment = h('textarea.input', { rows: 3, maxlength: 280, placeholder: 'Com’è andata?', value: log?.comment || '', oninput: () => tell() });
  const tell = () => { count.textContent = `${comment.value.length} di 280`; };
  tell();

  const num = (val, max, label) => h('input.input', { type: 'number', inputmode: 'numeric', min: 0, max, value: val, placeholder: '0', 'aria-label': label });
  const min = num(startSecs ? Math.floor(startSecs / 60) : '', 180, 'Minuti'), sec = num(startSecs ? Math.floor(startSecs % 60) : '', 59, 'Secondi');

  const error = h('p.lo-error', { role: 'alert', hidden: true });
  const fail = (t, el) => { error.textContent = t; error.hidden = false; el.focus(); };

  const save = h('button.btn.grow', { type: 'submit' }, log ? 'Salva' : 'Registra');
  const del = log && h('button.icon-btn.lo-del', { type: 'button', 'aria-label': 'Elimina', onclick: remove }, icon('trash'));
  const block = (title, side, ...kids) => h('section.lo-block', null, h('.lo-head', null, h('h3', null, title), side), kids);

  const form = h('form.lo-form', { novalidate: true, onsubmit },
    h('label.field', null, 'Quando', when),
    block('Che tipo era?', null, h('.lo-types', null, types.slice(1), types[0])),
    block('Voto', voteText, h('.lo-votes', null, votes)),
    block('Dove', null, h('.chips', null, places)),
    block('Commento', count, comment),
    block('Durata', null, h('.lo-time', null, min, h('span', null, 'min'), sec, h('span', null, 'sec'))),
    h('.lo-foot', null, error, h('.row', null, del, save)));
  const s = sheet(log ? 'Dettagli' : 'Aggiungi una dimenticata', form);
  s.el.classList.add('lo-sheet');

  async function onsubmit(e) {
    e.preventDefault(); error.hidden = true;
    const t = new Date(when.value).getTime();
    if (!when.value || Number.isNaN(t)) return fail('Scegli il giorno e l’ora.', when);
    if (t > Date.now()) return fail('Questa è nel futuro: si contano solo quelle già fatte.', when);
    const m = Number(min.value || 0), sc = Number(sec.value || 0), tot = Math.round(m * 60 + sc);
    if (!(m >= 0 && sc >= 0 && tot <= 10800)) return fail('La durata va da 0 a 180 minuti.', min);
    // Se l'ora non e' stata toccata si tengono anche i secondi originali.
    const data = { at: when.value === local(startAt) ? startAt : t, type: v.type, rating: v.rating, place: v.place, comment: comment.value.trim(), secs: tot };
    save.disabled = true;
    try {
      await lazy(log ? store.updateLog(log.id, data) : store.addLog(data));
      s.close(); toast(log ? 'Dettagli salvati' : 'Aggiunta al conto');
    } catch (x) { fail(x.message || 'Non riesco a salvare, riprova.', save); } finally { save.disabled = false; }
  }
  async function remove() {
    if (!await confirmSheet('Eliminare questa registrazione?', 'Sparisce dal diario e dai conteggi, anche per gli amici.', 'Elimina')) return;
    try { await lazy(store.deleteLog(log.id)); s.close(); toast('Eliminata'); } catch (x) { fail(x.message || 'Non riesco a eliminare, riprova.', save); }
  }
  return s;
}
