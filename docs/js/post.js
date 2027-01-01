// Il foglio "Racconta": descrizione, due cursori, tag, amici, foto. Tutto facoltativo.
import { h, icon, avatar, sheet, toast, busy, vibrate, confirmSheet } from './ui.js';
import { TAGS, tagHue, tagHint, groupTags, powerWord, consWord } from './social.js';
import { cleanTag, openMore } from './logic.js';
import { pickShot, photoButtons, guarded } from './foto.js';

/** Cursore da 1 a 100 con i tasti per il punto preciso. Parte "non detto" finche' non lo tocchi. */
function slider(title, value, words, ends, kind) {
  const name = h('b'), num = h('span.num'), r = h('input.range', { type: 'range', min: 1, max: 100, step: 1, value: value || 50, 'aria-label': title, class: kind });
  const show = () => { name.textContent = words(value); num.textContent = value || ''; r.classList.toggle('off', !value); r.style.setProperty('--v', value || 50); r.setAttribute('aria-valuetext', value ? `${value}, ${words(value)}` : 'non detto'); };
  const set = v => { value = Math.max(1, Math.min(100, v)); r.value = value; show(); };
  r.addEventListener('input', () => set(+r.value)); r.addEventListener('pointerup', () => { if (!value) set(+r.value); });
  const step = (n, t) => h('button.step', { type: 'button', 'aria-label': `${title}: ${n > 0 ? 'più' : 'meno'} uno`, onclick: () => set((value || 50) + n) }, t);
  show();
  return { el: h('.slider', null, h('.slider-top', null, h('span', null, title), name, num), h('.slider-row', null, step(-1, '−'), r, step(1, '+')), h('.slider-ends', null, h('span', null, ends[0]), h('span', null, ends[1]))), get value() { return value; } };
}
const cleanDraft = d => ({ ...openMore(JSON.stringify(d)), comment: String(d.comment ?? '').slice(0, 280) });
const dot = t => h('i.dot', { style: { '--h': tagHue(t) } });

/** log = quello da raccontare; isNew = appena contata col +1 (si puo' annullare). */
export function openPost(store, state, log, { isNew = false, onUndo, draft, photoNow } = {}) {
  const was = log; if (draft) log = { ...log, ...cleanDraft(draft) }; // ripresa dopo che il telefono aveva chiuso l'app
  const friends = Object.values(state.members).filter(m => m.uid !== state.uid).sort((a, b) => a.name.localeCompare(b.name, 'it'));
  const tags = new Set(log.tags), pals = new Set(log.pals), known = [...new Set([...TAGS.map(t => t[0]), ...groupTags(state.posts), ...log.tags])];
  let shot = photoNow, preview = photoNow || ''; // shot: undefined = come prima, '' = togli, altrimenti la foto nuova
  const left = h('span.small.muted'), text = h('textarea.input.story-in', { maxlength: 280, rows: 3, placeholder: 'Com’è andata? Gli amici lo leggono nell’avviso.', value: log.comment, 'aria-label': 'Descrizione', oninput: () => { left.textContent = text.value.length > 200 ? `${280 - text.value.length} rimasti` : ''; } });
  const power = slider('Potenza', log.power, powerWord, ['Sussurro', 'Apocalisse'], 'pow'), cons = slider('Consistenza', log.cons, consWord, ['Molle', 'Dura'], 'con');
  const hint = h('p.small.muted', { 'aria-live': 'polite' }), tagBox = h('.pills'), palBox = h('.pills');
  const toggle = (set, v, max) => { if (set.has(v)) set.delete(v); else if (set.size >= max) { toast(`Al massimo ${max}`); return false; } else set.add(v); vibrate(10); return set.has(v); };
  const pills = new Map();
  function drawTags() {
    for (const t of known) if (!pills.has(t)) { const b = h('button.pill', { type: 'button', onclick: () => { hint.textContent = toggle(tags, t, 8) ? tagHint(t) : ''; drawTags(); } }, dot(t), t); pills.set(t, b); own.before(b); }
    for (const [t, b] of pills) b.setAttribute('aria-pressed', String(tags.has(t)));
  }
  const ownIn = h('input', { maxlength: 24, placeholder: 'Un tag tuo', 'aria-label': 'Tag inventato', autocomplete: 'off', enterkeyhint: 'done', onkeydown: e => { if (e.key === 'Enter') { e.preventDefault(); addOwn(); } }, onblur: () => addOwn() });
  const own = h('label.pill.own', null, h('span', { 'aria-hidden': 'true' }, '+'), ownIn);
  function addOwn() { const t = cleanTag(ownIn.value); ownIn.value = ''; if (!t) return; if (!known.includes(t)) known.push(t); if (!tags.has(t)) toggle(tags, t, 8); drawTags(); }
  tagBox.append(own);
  const drawPals = () => palBox.replaceChildren(...friends.map(m => h('button.pill.pal', { type: 'button', 'aria-pressed': String(pals.has(m.uid)), onclick: () => { toggle(pals, m.uid, 20); drawPals(); } }, avatar(m, 28), m.name)));
  const photo = h('.shot-in');
  function drawPhoto() {
    const has = shot || (shot === undefined && log.photo);
    photo.replaceChildren(...(has ? [preview ? h('img', { src: preview, alt: 'La tua foto' }) : h('span.shot-wait', null, icon('camera', 26), 'Foto già allegata'), h('button.btn.soft', { type: 'button', onclick: () => { shot = was.photo ? '' : undefined; preview = ''; drawPhoto(); } }, icon('trash', 20), 'Togli')]
      : [h('h3', null, 'Foto ', h('span.small.muted', null, 'facoltativa, solo la tazza')), photoButtons({ pick: c => guarded('post', state.uid, { id: log.id, isNew, ...values() }, () => pickShot(c)), done: p => { shot = preview = p; drawPhoto(); } })]));
  }
  const values = () => ({ comment: text.value, power: power.value, cons: cons.value, tags: [...tags], pals: [...pals] });
  drawTags(); drawPals(); drawPhoto();
  const go = h('button.btn.wide', { type: 'button', onclick: () => busy(go, async () => {
    addOwn(); const patch = values(); if (shot !== undefined) patch.shot = shot;
    const empty = !text.value.trim() && !power.value && !cons.value && !tags.size && !pals.size && !shot;
    if (!(isNew && empty)) await store.updateLog(log.id, patch);
    s.close(); toast(isNew && empty ? 'Contata, senza racconto' : log.p ? 'Salvata' : 'Pubblicata in bacheca');
  }) }, log.p ? 'Salva' : 'Pubblica');
  const s = sheet(isNew ? 'Contata! Racconta' : log.p ? 'Modifica' : 'Racconta', [
    h('.field', null, text, left), power.el, cons.el,
    h('section.block', null, h('h3', null, 'Di che tipo?'), tagBox, hint),
    friends.length > 0 && h('section.block', null, h('h3', null, 'Con chi?'), palBox), photo,
    h('.post-go', null, go, isNew && h('button.line-btn.center', { type: 'button', onclick: () => { s.close(); onUndo?.(); } }, 'Ho sbagliato, non contarla'))]);
  setTimeout(() => { if (s.el.isConnected && !document.hidden) dispatchEvent(new Event('trono-scrive')); }, 8000); // ci sta pensando: agli altri bolle in pentola
  return s;
}
export async function askDelete(store, log) {
  if (!await confirmSheet('Togliere questa?', 'Sparisce dalla bacheca e dal tuo conteggio.', 'Togli')) return false;
  await store.deleteLog(log.id); toast('Tolta', { ms: 2000 }); return true;
}
