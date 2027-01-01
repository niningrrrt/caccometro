// Pagina Profilo: la scheda come la vedono gli altri, e sotto tutto quello che si puo' cambiare. Anteprima dal vivo, poi Salva.
import { h, icon, avatar, sheet, toast, busy, vibrate } from './ui.js';
import { FRAMES, EFFECTS, NAMES, BANNERS, DOTS, profileCard } from './effetti.js';
import { cleanLook, cleanEmoji, statusOf } from './logic.js';
import { countFor, bestStreak } from './stats.js';
import { avgVote, nVotes, dec } from './social.js';
import { shelf, medalCard, openMedals } from './vetrina.js';
import { pickImage, photoButtons, guarded } from './foto.js';

export function statsOf(st, uid) {
  const mine = st.posts.filter(p => p.uid === uid && nVotes(p)), avg = mine.length ? mine.reduce((a, p) => a + avgVote(p), 0) / mine.length : 0;
  return [[countFor(st.years, uid, 'sempre'), 'in tutto'], [bestStreak(st.years, uid), 'serie record'], [avg ? dec(avg) : '–', 'voto recente']];
}
const roleOf = (st, uid) => [uid === st.group?.owner && 'Capo del gruppo', uid === st.group?.admin && 'Admin delle foto'].filter(Boolean).join(', ');
/** Il profilo di chiunque, da un tocco sulla faccia. */
export function openProfile(store, st, uid) {
  const m = st.members[uid]; if (!m) return; const box = h('.pf-slot'), draw = banner => box.replaceChildren(profileCard(m, { banner, stats: statsOf(st, uid), role: roleOf(st, uid), medals: shelf(m, () => openMedals(store, () => st, uid)) })); draw('');
  const s = sheet('Profilo', box); s.el.classList.add('pf-sheet'); if (m.look.banner === 'foto') store.loadBanner(uid).then(u => u && draw(u), () => {}); return s;
}

const EMOJI = ['🚽', '💩', '🧻', '💨', '🌯', '🍝', '🌶️', '☕', '🔥', '👑', '😴', '🤢', '😎', '🏃', '⏳', '📵'];
const READY = [['🚽', 'In riunione'], ['💨', 'Meglio stare alla larga'], ['🌯', 'Conseguenze del kebab'], ['⏳', 'Aspetto il momento giusto'], ['🏃', 'Corro, non fate domande'], ['☕', 'Il caffè sta agendo']];
const UNTIL = [['', 'Non scade'], ['30', '30 minuti'], ['60', '1 ora'], ['240', '4 ore'], ['oggi', 'Fino a stasera']];
const PARTS = [['tu', 'Tu'], ['status', 'Status'], ['cornice', 'Cornice'], ['banner', 'Banner'], ['effetti', 'Effetti']];
let memo = null; // modifiche non salvate: cambiare pagina non le perde
let part = 'tu';
/** Ripresa dopo che il telefono aveva chiuso l'app durante uno scatto. */
export function resume(uid, kind, p, photo) { memo = { uid, p: p && typeof p === 'object' ? p : {} }; part = kind === 'banner' ? 'banner' : 'tu'; if (photo && kind === 'photo') memo.p.photo = photo; if (photo && kind === 'banner') { memo.banner = photo; memo.p.look = { ...memo.p.look, banner: 'foto' }; } }
export const SIZES = { photo: [256, 256, 32000], banner: [900, 360, 72000] };

export function mount(root, { store }) {
  let st, drawn = '', banner = '';
  const slot = h('.pf-slot'), medals = h('section.card.med-card'), all = () => openMedals(store, () => st, st.uid), chips = h('.seg.pf-seg', { role: 'group', 'aria-label': 'Cosa cambiare' }), panel = h('section.card.pf-panel'), save = h('button.btn.wide', { onclick: () => store_() }, 'Salva'), undo = h('button.btn.soft', { onclick: () => { memo = null; redraw(); } }, 'Annulla');
  const bar = h('.pf-save', { hidden: true }, undo, save);
  const hush = h('button.switch', { role: 'switch', 'aria-label': 'Fatti sentire', onclick: () => busy(hush, async () => { const look = { ...st.members[st.uid].look, hush: !st.members[st.uid].look.hush }; await store.updateProfile({ look }); toast(look.hush ? 'Non ti segnalo più' : 'Ora ti fai sentire'); }) });
  const page = h('.page.profile', null, h('header.top', null, h('.grow', null, h('h1', null, 'Profilo'), h('p', null, 'Così ti vedono gli amici'))), slot, medals, chips, panel,
    h('section.card.row', null, h('span.grow', null, h('b.pf-b', null, 'Fatti sentire'), h('span.small.muted', null, 'Ogni tanto il gruppo legge «Qualcosa bolle in pentola». Senza il tuo nome.')), hush), bar); root.append(page);

  const mine = () => st.members[st.uid];
  /** Com'e' adesso con le modifiche sopra. */
  const now = () => { const m = mine(), p = memo?.p ?? {}; return { ...m, ...p, look: { ...m.look, ...p.look } }; };
  const set = (p, full = true) => { memo ??= { uid: st.uid, p: {} }; const { look, ...rest } = p; Object.assign(memo.p, rest); if (look) memo.p.look = { ...memo.p.look, ...look }; preview(); if (full) drawPanel(); };
  const look = l => { vibrate(8); set({ look: l }); };
  function preview() { const m = now(); slot.replaceChildren(profileCard({ ...m, name: m.name.trim() || 'Senza nome' }, { banner: memo?.banner || banner, stats: statsOf(st, st.uid), role: roleOf(st, st.uid), medals: shelf(m, all) })); bar.hidden = !memo; }
  async function store_() {
    const m = mine(), p = memo.p, out = {}; for (const k of ['name', 'bio', 'color', 'photo']) if (p[k] !== undefined && p[k] !== m[k]) out[k] = p[k];
    if (p.look) { const l = cleanLook({ ...m.look, ...p.look }); if (JSON.stringify(l) !== JSON.stringify(m.look)) out.look = l; }
    if (memo.banner) out.banner = memo.banner;
    await busy(save, async () => { if (Object.keys(out).length) await store.updateProfile(out); if (memo?.banner) banner = memo.banner; memo = null; vibrate(20); toast('Profilo salvato'); redraw(); });
  }
  const tiles = (list, sel, pick, face, cls = '') => h('.tiles', { class: cls }, list.map(([id, t]) => h('button.tile', { type: 'button', 'aria-pressed': String(sel === id), onclick: () => pick(id) }, face(id), h('span', null, t))));
  const PANELS = {
    tu() {
      const m = now(), name = h('input.input', { maxlength: 24, value: m.name, autocomplete: 'off', oninput: () => set({ name: name.value }, false) }), bio = h('textarea.input.story-in', { maxlength: 160, rows: 3, value: m.bio, placeholder: 'Due parole su di te', oninput: () => set({ bio: bio.value }, false) });
      const hue = h('input.range.hue', { type: 'range', min: 0, max: 360, value: m.color, 'aria-label': 'Il tuo colore', oninput: () => set({ color: +hue.value }, false) });
      const pic = photoButtons({ front: true, pick: c => guarded('photo', st.uid, memo?.p ?? {}, () => pickImage(...SIZES.photo, c)), done: u => set({ photo: u }) });
      return [h('.pf-pic', null, avatar(m, 64), pic, m.photo && h('button.icon-btn.muted', { type: 'button', 'aria-label': 'Togli la foto', onclick: () => set({ photo: '' }) }, icon('trash', 21))), h('label.field', null, 'Nome', name, h('span.small.muted', null, 'Cambia solo quello che leggono gli amici. Per entrare usi sempre il nome dell’iscrizione.')), h('label.field', null, 'Descrizione', bio), h('label.field', null, 'Il tuo colore', hue)];
    },
    status() {
      const m = now(), l = m.look, emo = h('input.input.emo-in', { value: l.se, maxlength: 16, placeholder: '🙂', 'aria-label': 'Emoji dello status', onchange: () => { const v = emo.value.trim(); try { cleanEmoji(v); look({ se: v }); } catch { toast('Qui ci va solo un’emoji'); emo.value = l.se; } } });
      const txt = h('input.input', { value: l.st, maxlength: 60, placeholder: 'Cosa stai facendo?', 'aria-label': 'Testo dello status', autocomplete: 'off', oninput: () => set({ look: { st: txt.value } }, false) });
      const until = h('select.input', { 'aria-label': 'Quando scade', onchange: () => { const v = until.value, d = new Date(); look({ su: !v ? 0 : v === 'oggi' ? new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime() : Date.now() + v * 6e4 }); } }, l.su > Date.now() && h('option', { value: 'ora', disabled: true, selected: true }, `Scade ${new Date(l.su).toLocaleString('it-IT', { weekday: 'short', hour: '2-digit', minute: '2-digit' })}`), UNTIL.map(([v, t]) => h('option', { value: v }, t)));
      return [h('.st-edit', null, emo, txt), h('.emos', null, EMOJI.map(e => h('button', { type: 'button', 'aria-label': 'Emoji ' + e, 'aria-pressed': String(l.se === e), onclick: () => look({ se: l.se === e ? '' : e }) }, e))), h('.pills', null, READY.map(([e, t]) => h('button.pill', { type: 'button', onclick: () => look({ se: e, st: t }) }, e, t))),
        h('label.field', null, 'Quando sparisce', until), h('.field', null, 'Disponibilità', h('.pills', null, DOTS.map((t, i) => h('button.pill', { type: 'button', 'aria-pressed': String(l.dot === i), onclick: () => look({ dot: i }) }, i > 0 && h('i.dot-s', { class: 'd' + i }), t)))),
        (l.se || l.st) && h('button.line-btn.center', { type: 'button', onclick: () => look({ se: '', st: '', su: 0 }) }, 'Togli lo status')];
    },
    cornice() { const m = now(); return [tiles(FRAMES, m.look.frame, frame => look({ frame }), id => avatar({ ...m, look: { ...m.look, frame: id, dot: 0 } }, 50, { live: id === m.look.frame }))]; },
    banner() {
      const m = now(), pic = photoButtons({ pick: c => guarded('banner', st.uid, memo?.p ?? {}, () => pickImage(...SIZES.banner, c)), done: u => { memo ??= { uid: st.uid, p: {} }; memo.banner = u; look({ banner: 'foto' }); } });
      return [tiles(BANNERS, m.look.banner, id => { if (memo) memo.banner = ''; look({ banner: id }); }, id => h('.pf-banner', { class: 'b-' + (id || 'colore'), style: { '--ah': m.color } }), 'wide'), h('h3', null, 'O una tua foto'), pic, h('p.small.muted', null, 'La foto del banner la vede solo questo gruppo: se cambi gruppo va rimessa.')];
    },
    effetti() { const m = now(); return [h('h3', null, 'Sulla scheda'), h('.pills', null, EFFECTS.map(([id, t]) => h('button.pill', { type: 'button', 'aria-pressed': String(m.look.fx === id), onclick: () => look({ fx: id }) }, t))), h('h3', null, 'Sul nome'), h('.pills', null, NAMES.map(([id, t]) => h('button.pill', { type: 'button', 'aria-pressed': String(m.look.name === id), onclick: () => look({ name: id }) }, h('span', { class: id && id !== 'onda' ? 'n-' + id : '' }, t))))]; },
  };
  function drawPanel() {
    chips.replaceChildren(...PARTS.map(([id, t]) => h('button', { type: 'button', 'aria-pressed': String(part === id), onclick: () => { part = id; drawPanel(); } }, t)));
    panel.replaceChildren(...PANELS[part]().flat(3).filter(Boolean));
  }
  function redraw() { preview(); drawPanel(); }
  return {
    update(s) {
      const first = !st; st = s; if (memo && memo.uid !== s.uid) memo = null; const m = mine(); if (!m) return;
      hush.setAttribute('aria-checked', String(!m.look.hush));
      const mc = h('div', null, medalCard(s, all)); if (mc.textContent !== medals.textContent) medals.replaceChildren(...mc.childNodes); const sig = JSON.stringify([m, statsOf(s, s.uid), roleOf(s, s.uid), !!statusOf(m)]); if (sig === drawn) return; drawn = sig;
      if (m.look.banner === 'foto') store.loadBanner(s.uid).then(u => { if (u && u !== banner) { banner = u; preview(); } }, () => {}); else banner = '';
      if (first || !memo) redraw(); else preview(); // con modifiche aperte il pannello non si tocca
    }, destroy() { page.remove(); },
  };
}
