// Profilo: chi sono, aspetto dell'app, gruppo, account.
import { h, icon, avatar, sheet, confirmSheet, toast, share, busy, vibrate, THEMES, getTheme, setTheme, TYPES, PLACES } from '../ui.js';
import { editPhoto } from '../photo.js';
import * as config from '../config.js';
import { installCard, iOS } from '../installa.js';

const SITE = config.SITE_URL || location.href.split(/[?#]/)[0], MAX_C = .2;
const photoSig = p => (p || '').length + (p || '').slice(-32);
const hueTrack = () => `linear-gradient(90deg,${Array.from({ length: 13 }, (_, i) => `oklch(.68 .15 ${i * 30})`).join(',')})`;
const invite = g => [`Entra nel mio gruppo «${g.name}» su Tronometro, il contatore di cacche tra amici.`, `Scarica l’app (Android e iPhone): ${SITE}scarica.html#invito/${g.invite || g.gid}`, `Codice invito: ${g.invite || g.gid}`].join('\n');

async function copy(text) {
  try { await navigator.clipboard.writeText(text); } catch {
    const t = h('textarea', { value: text, readonly: true, style: { position: 'fixed', opacity: 0 } });
    (document.querySelector('dialog[open]') || document.body).append(t); t.select(); const ok = document.execCommand('copy'); t.remove();
    if (!ok) return toast('Copia non riuscita: tieni premuto sul codice');
  }
  toast('Codice copiato');
}

// --- CSV per Excel italiano
const cell = v => { let s = String(v ?? ''); if (/^[\s]*[=+\-@]/.test(s) || /^[\t\r]/.test(s)) s = "'" + s; return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
export const toCsv = logs => '\ufeff' + [['Data', 'Ora', 'Tipo', 'Voto', 'Luogo', 'Durata (secondi)', 'Commento', 'Reazioni ricevute'],
  ...logs.map(l => { const d = new Date(l.at); return [d.toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric' }), d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }), l.type ? TYPES[l.type] : '', l.rating || '', PLACES[l.place] || '', l.secs || '', l.comment, Object.values(l.reactions || {}).join(' ')]; }),
].map(r => r.map(cell).join(';')).join('\r\n') + '\r\n';

async function allMyLogs(store, uid) {
  const all = new Map(), LIMIT = 100;
  for (let before = Date.now() + 864e5; ;) {
    const page = await store.loadLogs({ uid, before, limit: LIMIT }), had = all.size;
    page.forEach(l => all.set(l.id, l));
    if (page.length < LIMIT) break;
    const last = Math.min(...page.map(l => l.at));
    before = all.size > had && last + 1 < before ? last + 1 : last;   // +1: niente buchi se due voci hanno lo stesso istante
  }
  return [...all.values()].sort((a, b) => a.at - b.at);
}

function saveFile(name, mime, text) {
  const bytes = new TextEncoder().encode(text);
  if (window.TronoApp?.save) { let s = ''; for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192)); return window.TronoApp.save(name, mime, btoa(s)); }
  // iPhone: dall'icona sulla Home il download classico non va, si passa dal foglio Condividi.
  const file = iOS && new File([bytes], name, { type: mime });
  if (file && navigator.canShare?.({ files: [file] })) return navigator.share({ files: [file] }).then(() => true, e => { if (e.name !== 'AbortError') throw new Error('Tocca di nuovo Esporta per salvare il file'); return false; });
  const url = URL.createObjectURL(new Blob([bytes], { type: mime })), a = h('a', { href: url, download: name });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export function mount(root, ctx) {
  const { store } = ctx, demo = store.mode === 'demo';
  let st = null, sigs = {};
  const me = () => st?.members?.[st.uid] || { uid: st?.uid, name: '', color: 50, photo: '', bio: '', goal: 0 };
  const owner = () => st.group?.owner === st.uid;

  // ---------- Fogli
  /** Foglio con un modulo: submit(btn) puo' lanciare errori, il foglio si chiude solo se riesce. */
  function formSheet(title, fields, label, submit, { danger } = {}) {
    const btn = h('button.btn.wide', { type: 'submit', style: danger ? { background: 'var(--danger)' } : {} }, label);
    const s = sheet(title, h('form.pr-form', { onsubmit: e => { e.preventDefault(); if (!btn.disabled) busy(btn, async () => { await submit(); s.close(); }); } }, fields, btn));
    return s;
  }
  const password = (label, auto, extra = {}) => { const i = h('input.input', { type: 'password', autocomplete: auto, required: true, ...extra }); return [h('label.field', null, label, i), i]; };

  function editProfile() {
    const m = me();
    let color = m.color ?? 50, goal = m.goal || 0;
    const name = h('input.input', { maxlength: 24, required: true, autocomplete: 'off', value: m.name, oninput: () => face() });
    const left = h('span.muted');
    const bio = h('textarea.input', { maxlength: 80, rows: 2, placeholder: 'Due parole su di te', value: m.bio || '', oninput: () => count() });
    const count = () => { left.textContent = `${bio.value.length}/80`; };
    const preview = h('.pr-color-face', { 'aria-hidden': 'true' });
    const face = () => preview.replaceChildren(avatar({ name: name.value, color }, 56));
    const hue = h('input.pr-range', { type: 'range', min: 0, max: 360, step: 1, value: color, style: { '--track': hueTrack() }, 'aria-label': 'Colore personale', oninput: () => { color = +hue.value; face(); } });
    const num = h('output.num.pr-goal-n'), hint = h('span.small.muted');
    const less = h('button.pr-step', { type: 'button', 'aria-label': 'Uno in meno', onclick: () => setGoal(goal - 1) }, '−');
    const plus = h('button.pr-step', { type: 'button', 'aria-label': 'Uno in più', onclick: () => setGoal(goal + 1) }, '+');
    const setGoal = g => { goal = Math.min(50, Math.max(0, g)); num.textContent = goal || '–'; hint.textContent = goal ? (goal === 1 ? 'volta a settimana' : 'volte a settimana') : 'nessun obiettivo'; less.disabled = !goal; plus.disabled = goal === 50; };
    face(); count(); setGoal(goal);
    formSheet('Modifica profilo', [
      h('label.field', null, 'Nome', name, h('span.small.muted.pr-note', null, 'Per entrare nell’app resta valido il nome con cui ti sei iscritto.')),
      h('label.field', null, h('span.pr-split', null, 'Bio', left), bio),
      h('.field', null, 'Il tuo colore', h('.row', null, preview, h('.grow', null, hue)), h('span.small.muted.pr-note', null, 'Gli altri ti riconoscono da questo nei grafici e quando non hai una foto.')),
      h('.field', null, 'Obiettivo', h('.row', null, less, h('.pr-goal.grow', { 'aria-live': 'polite' }, num, hint), plus)),
    ], 'Salva', async () => {
      const n = name.value.trim().replace(/\s+/g, ' ');
      if (!n) throw new Error('Il nome non può essere vuoto');
      await store.updateProfile({ name: n, bio: bio.value.trim().replace(/\s*\n\s*/g, ' '), color, goal });
      toast('Profilo aggiornato');
    });
  }

  const savePhoto = async photo => {
    try { await store.updateProfile({ photo }); toast(photo ? 'Foto aggiornata' : 'Foto tolta'); } catch (e) { toast(e.message || 'Foto non salvata, riprova'); }
  };

  function renameGroup() {
    const i = h('input.input', { maxlength: 24, required: true, autocomplete: 'off', value: st.group.name });
    formSheet('Rinomina il gruppo', h('label.field', null, 'Nome del gruppo', i), 'Salva', async () => {
      if (!i.value.trim()) throw new Error('Il nome non può essere vuoto');
      await store.renameGroup(i.value.trim()); toast('Gruppo rinominato');
    });
  }
  async function removeMember(m, btn) {
    if (await confirmSheet(`Togliere ${m.name}?`, `${m.name} esce dal gruppo e non potrà rientrare con questo codice. Le sue voci spariscono dal diario e dalla classifica.`, 'Togli dal gruppo'))
      busy(btn, async () => { await store.removeMember(m.uid); toast(`${m.name} non è più nel gruppo`); });
  }
  async function leave(btn) {
    const g = st.group, others = Object.keys(st.members).length > 1;
    if (await confirmSheet(`Uscire da «${g.name}»?`, `Profilo e conteggi vengono con te. Le tue voci non si vedono più nel diario del gruppo; se rientri, tornano.${owner() && others ? ' Il gruppo passa a chi ne fa parte da più tempo.' : ''} Per rientrare serve il codice ${g.invite || g.gid}: copialo prima di uscire.`, 'Esci dal gruppo'))
      busy(btn, () => store.leaveGroup());
  }

  function changePassword() {
    const [a, old] = password('Password attuale', 'current-password'), [b, p1] = password('Nuova password', 'new-password', { minlength: 8 }), [c, p2] = password('Ripeti la nuova', 'new-password');
    formSheet('Cambia password', [a, b, c], 'Cambia password', async () => {
      if (p1.value.length < 8) throw new Error('La nuova password deve avere almeno 8 caratteri');
      if (p1.value !== p2.value) throw new Error('Le due password nuove non sono uguali');
      await store.changePassword(old.value, p1.value); toast('Password cambiata');
    });
  }
  function deleteAccount() {
    const [f, p] = password('La tua password', 'current-password');
    const sure = h('input', { type: 'checkbox', required: true });
    formSheet('Elimina account', [
      h('p', null, 'Spariscono per sempre profilo, foto, voci del diario e conteggi. Non si può annullare in nessun modo.'),
      h('p.muted.small', null, 'Se vuoi tenere una copia, chiudi e usa prima «Esporta i miei dati».'),
      f, h('label.pr-sure', null, sure, h('span', null, 'Ho capito: è definitivo')),
    ], 'Elimina per sempre', async () => { await store.deleteAccount(p.value); toast('Account eliminato'); }, { danger: true });
  }
  async function signOut(btn) {
    const text = st.pending ? 'Ci sono voci non ancora inviate: aspetta di essere online, o potresti perderle.' : 'Per rientrare ti servono la password e il nome con cui ti sei iscritto.';
    if (await confirmSheet('Uscire dall’account?', text, 'Esci', { danger: !!st.pending })) busy(btn, () => store.signOut());
  }
  const exportCsv = btn => busy(btn, async () => {
    const logs = await allMyLogs(store, st.uid);
    if (!logs.length) return toast('Non hai ancora niente da esportare');
    if (await saveFile(`tronometro-${new Date().toLocaleDateString('sv-SE')}.csv`, 'text/csv', toCsv(logs)) === false) return;
    toast(logs.length === 1 ? 'Esportata 1 voce' : `Esportate ${logs.length} voci`);
  });

  // ---------- Pagina
  const head = h('header.pr-head'), group = h('section.pr-sec');

  const tiles = THEMES.map(t => h('button.pr-theme', { 'data-id': t.id, onclick: () => { setTheme({ id: t.id, h: t.h, c: t.c }); vibrate(8); syncTheme(); } },
    h('span.pr-mini', { style: { '--h': t.h, '--c': t.c }, 'aria-hidden': 'true' }, h('span.pr-mini-n.num', null, '7'), h('span.pr-mini-l'), h('span.pr-mini-b')), h('span.small', null, t.name)));
  const mineMini = h('span.pr-mini.wide', { 'aria-hidden': 'true' }, h('span.pr-mini-n.num', null, '7'), h('span.pr-mini-l'), h('span.pr-mini-b'));
  const hue = h('input.pr-range', { type: 'range', min: 0, max: 360, step: 1, style: { '--track': hueTrack() }, 'aria-label': 'Tinta', oninput: () => custom() });
  const chroma = h('input.pr-range', { type: 'range', min: 0, max: 100, step: 1, 'aria-label': 'Intensità', oninput: () => custom() });
  let frame = 0;
  const custom = () => { frame ||= requestAnimationFrame(() => { frame = 0; setTheme({ id: 'mio', h: +hue.value, c: +(chroma.value / 100 * MAX_C).toFixed(3) }); syncTheme(); }); };
  const mineBtn = h('button.pr-mine-btn', { 'data-id': 'mio', onclick: () => custom() }, mineMini, h('span', null, 'Il mio colore'));
  const modes = [['auto', 'Automatico'], ['light', 'Chiaro'], ['dark', 'Scuro']].map(([id, t]) => h('button', { 'data-mode-id': id, onclick: () => { setTheme({ mode: id }); syncTheme(); } }, t));
  function syncTheme() {
    const t = getTheme();
    for (const b of [...tiles, mineBtn]) b.setAttribute('aria-pressed', String(b.dataset.id === t.id));
    for (const b of modes) b.setAttribute('aria-pressed', String(b.dataset.modeId === t.mode));
    if (!frame && document.activeElement !== hue) hue.value = t.h;
    if (!frame && document.activeElement !== chroma) chroma.value = Math.min(100, t.c / MAX_C * 100);
    const c = chroma.value / 100 * MAX_C;
    mineMini.style.setProperty('--h', hue.value); mineMini.style.setProperty('--c', c);
    chroma.style.setProperty('--track', `linear-gradient(90deg,oklch(.68 0 ${hue.value}),oklch(.68 ${MAX_C} ${hue.value}))`);
  }

  const vibraOn = () => { try { return localStorage.vibra !== '0'; } catch { return true; } };
  const vibra = h('button.switch', { role: 'switch', 'aria-checked': String(vibraOn()), 'aria-labelledby': 'pr-vibra', onclick: () => {
    const on = !vibraOn(); localStorage.vibra = on ? '1' : '0'; vibra.setAttribute('aria-checked', String(on)); if (on) vibrate(30);
  } });
  const line = (text, fn, cls = '') => { const b = h('button.pr-line', { class: cls, onclick: () => fn(b) }, h('span.grow', null, text), icon('next', 18)); return b; };
  const page = h('.page.pr-page', null, h('.scene.pr-scene', null, h('h1', null, 'Profilo'), head), installCard(() => st?.group?.invite),
    h('section.pr-sec', null, h('h2', null, 'Aspetto'), h('.pr-themes', { role: 'group', 'aria-label': 'Tema' }, tiles),
      h('.pr-mine', null, mineBtn, h('.pr-sliders', null, h('label.field', null, 'Tinta', hue), h('label.field', null, 'Intensità', chroma))),
      h('.seg', { role: 'group', 'aria-label': 'Chiaro o scuro' }, modes)),
    group,
    h('section.pr-sec', null, h('h2', null, 'App'), h('.panel.pr-lines', null,
      (window.TronoApp || navigator.vibrate) && h('.pr-line', { onclick: e => { if (e.target !== vibra) vibra.click(); } }, h('span.grow', { id: 'pr-vibra' }, 'Vibrazione'), vibra),
      line('Esporta i miei dati', exportCsv),
      !demo && line('Cambia password', changePassword), !demo && line('Esci dall’account', signOut), !demo && line('Elimina account', deleteAccount, 'danger'))),
    h('p.small.muted.pr-ver', null, `Tronometro ${config.VERSION || config.APP_VERSION || '1.0'}${demo ? ', versione di prova: i dati restano in questo browser' : '. Nomi, foto e commenti sono cifrati: li legge solo il gruppo.'}`));
  root.append(page); syncTheme();

  function drawHead() {
    const m = me();
    head.replaceChildren(
      h('.pr-top', null,
        h('button.pr-photo', { 'aria-label': m.photo ? 'Cambia o togli la foto' : 'Aggiungi una foto', onclick: () => editPhoto(m.photo, savePhoto) }, avatar(m, 104), h('span.pr-cam', null, icon('camera', 20))),
        h('.pr-id', null, h('p.pr-name', null, m.name), h('p', { class: m.bio ? '' : 'muted' }, m.bio || 'Ancora nessuna bio'))),
      h('.pr-actions', null, h('a.btn.soft', { href: '#persona/' + st.uid }, 'Le mie statistiche'), h('button.btn.soft', { onclick: editProfile }, icon('edit', 20), 'Modifica')));
  }

  function drawGroup() {
    const g = st.group; if (!g) return group.replaceChildren();
    const boss = owner(), list = Object.values(st.members).sort((a, b) => (b.uid === g.owner) - (a.uid === g.owner) || a.name.localeCompare(b.name, 'it'));
    const out = h('button.btn.danger', { onclick: () => leave(out) }, icon('exit', 20), 'Esci dal gruppo');
    group.replaceChildren(
      h('.row', null, h('h2.grow', null, g.name), boss && h('button.icon-btn', { 'aria-label': 'Rinomina il gruppo', onclick: renameGroup }, icon('edit', 20))),
      h('.pr-invite', null, h('p.small', { id: 'pr-code-l' }, demo ? 'Gruppo di prova: con quello vero questo codice fa entrare gli amici' : 'Chi ha questo codice può entrare'),
        h('p.pr-code.num', { 'aria-labelledby': 'pr-code-l' }, (g.invite || g.gid).replace(/(.{4})(?=.)/g, '$1 ')),
        !demo && h('.row', null, h('button.btn.grow', { onclick: () => share(invite(g)) }, icon('share', 20), 'Invita amici'), h('button.btn.soft', { onclick: () => copy(g.invite || g.gid) }, icon('copy', 20), 'Copia'))),
      boss && (() => {
        const sw = h('button.switch', { role: 'switch', 'aria-checked': String(!!g.locked), 'aria-labelledby': 'pr-lock', onclick: () => busy(sw, async () => { const on = !g.locked; await store.setLocked(on); toast(on ? 'Gruppo chiuso: non entra più nessuno' : 'Gruppo aperto a chi ha il codice'); }) });
        return h('.pr-line', { onclick: e => { if (e.target !== sw) sw.click(); } }, h('span.grow', { id: 'pr-lock' }, 'Chiudi il gruppo', h('span.small.muted.pr-one', null, 'Accendilo quando siete tutti dentro')), sw);
      })(),
      h('ul.pr-members', null, list.map(m => {
        const x = boss && m.uid !== st.uid && h('button.icon-btn.muted', { 'aria-label': 'Togli ' + m.name, onclick: () => removeMember(m, x) }, icon('close', 20));
        return h('li', null, h('a', { href: '#persona/' + m.uid }, avatar(m, 42), h('span.grow', null, h('b', null, m.name, m.uid === st.uid && h('span.muted', null, ' (tu)')), m.bio && h('span.small.muted.pr-one', null, m.bio)),
          m.uid === g.owner && h('span.pr-own.small', null, icon('crown', 17), 'Capo')), x);
      })), h('div', null, out));
  }

  const once = (k, sig, fn) => { if (sigs[k] !== sig) { sigs[k] = sig; fn(); } };
  return {
    update(state) {
      st = state; if (!st.uid || !st.gid) return;
      const m = me(), key = x => [x.uid, x.name, x.bio, x.color, photoSig(x.photo)];
      once('head', JSON.stringify(key(m)), drawHead);
      once('group', JSON.stringify([st.group?.locked, st.group?.invite, st.group?.gid, st.group?.name, st.group?.owner, st.uid, Object.values(st.members || {}).map(key)]), drawGroup);
    },
    destroy() { cancelAnimationFrame(frame); page.remove(); },
  };
}
