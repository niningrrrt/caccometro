// Foglio "Gruppo": codice, membri, uscita.
import { h, icon, avatar, sheet, confirmSheet, toast, share, busy, isDark, setDark } from './ui.js';
import { installCard, copyText } from './installa.js';
import { oldApk, askUpdate } from './foto.js';
import { SITE_URL, VERSION } from './config.js';
import { faceSig, statusLine } from './effetti.js';
import { openProfile } from './profilo.js';
import { bwYears, openBwrapped } from './bwrapped.js';

const text = g => `Entra nel mio gruppo su Caccometro: ${SITE_URL}scarica.html#invito/${g.invite}\nCodice: ${g.invite}`;
export const codeBox = (g, demo) => h('.code-box', null, h('p.small', null, demo ? 'Codice di prova: quello vero farà entrare gli amici' : g.locked ? 'Gruppo chiuso: per ora non entra nessuno' : 'Chi ha questo codice può entrare'),
  h('p.code', { 'aria-label': 'Codice ' + g.invite.split('').join(' ') }, g.invite.match(/.{1,4}/g).map(x => h('span', null, x))),
  h('.btns', null, h('button.btn.soft', { type: 'button', onclick: () => copyText(g.invite, 'Codice copiato') }, icon('copy', 20), 'Copia'), h('button.btn', { type: 'button', onclick: () => share(text(g)) }, icon('share', 20), 'Invita')));

export function openGroup(store, getState) {
  const body = h('.form'), s = sheet(getState().group.name, body);
  let sig = '';
  async function removeMember(m, btn) {
    if (await confirmSheet(`Togliere ${m.name}?`, 'Esce dal gruppo e non rientra con questo account.', 'Togli')) busy(btn, async () => { await store.removeMember(m.uid); toast(`${m.name} non è più nel gruppo`); });
  }
  async function leave(btn) { if (await confirmSheet('Uscire dal gruppo?', 'I tuoi conteggi restano con te. Per rientrare serve il codice: copialo prima.', 'Esci dal gruppo')) busy(btn, () => store.leaveGroup()); }
  async function signOut(btn) {
    const st = getState();
    if (await confirmSheet('Uscire dall’account?', st.pending ? 'Ci sono dati non ancora inviati: aspetta di avere rete, o potresti perderli.' : 'Per rientrare servono nome e password.', 'Esci', { danger: !!st.pending })) busy(btn, () => store.signOut());
  }
  function deleteAccount() {
    const pass = h('input.input', { type: 'password', autocomplete: 'current-password', required: true }), go = h('button.btn.wide.red', { type: 'submit' }, 'Elimina per sempre');
    const d = sheet('Elimina account', h('form.form', { onsubmit: e => { e.preventDefault(); busy(go, async () => { await store.deleteAccount(pass.value); d.close(); toast('Account eliminato'); }); } },
      h('p', null, 'Spariscono profilo e conteggi. Non si può annullare.'), h('label.field', null, 'La tua password', pass), go));
  }
  function draw() {
    const st = getState(), g = st.group, demo = store.mode === 'demo'; if (!g || !s.el.isConnected) return;
    const list = Object.values(st.members).sort((a, b) => (b.uid === g.owner) - (a.uid === g.owner) || a.name.localeCompare(b.name, 'it')), boss = g.owner === st.uid;
    const now = JSON.stringify([g, list.map(m => [m.uid, faceSig(m)]), isDark()]); if (now === sig) return; sig = now;
    const line = (ic, t, fn, red) => { const b = h('button.line-btn', { class: red ? 'red' : '', onclick: () => fn(b) }, icon(ic, 21), t); return b; };
    const judge = h('select.pick', { 'aria-label': 'Admin delle foto', onchange: async () => { judge.disabled = true; try { await store.setAdmin(judge.value); toast(judge.value ? `${st.members[judge.value].name} ora controlla le foto` : 'Le foto le controlli tu'); } catch (e) { toast(e.message); } judge.disabled = false; } }, h('option', { value: '' }, 'Io, il capo'), list.filter(m => m.uid !== st.uid).map(m => h('option', { value: m.uid }, m.name))); judge.value = g.admin === st.uid ? '' : g.admin;
    const lock = h('button.switch', { role: 'switch', 'aria-checked': String(!!g.locked), 'aria-label': 'Chiudi il gruppo', onclick: () => busy(lock, async () => { await store.setLocked(!g.locked); toast(g.locked ? 'Gruppo aperto' : 'Gruppo chiuso: non entra più nessuno'); }) });
    body.replaceChildren(...[codeBox(g, demo),
      h('ul.people', null, list.map(m => { const x = boss && m.uid !== st.uid && h('button.icon-btn.muted', { 'aria-label': 'Togli ' + m.name, onclick: () => removeMember(m, x) }, icon('close', 19)); return h('li', null, h('button.who.grow', { 'aria-label': `Profilo di ${m.name}`, onclick: () => openProfile(store, getState(), m.uid) }, avatar(m, 38), h('span.grow', null, h('b', { style: { 'font-weight': 500 } }, m.name, m.uid === st.uid && ' (tu)'), statusLine(m, 'small'))), (m.uid === g.owner || m.uid === g.admin) && h('span.small.muted', null, [m.uid === g.owner && 'Capo', m.uid === g.admin && 'Admin'].filter(Boolean).join(', ')), x); })),
      boss && h('.row', null, h('span.grow', null, 'Admin delle foto', h('span.small.muted', { style: { display: 'block' } }, 'Dice se le cacche sono vere o false')), judge),
      boss && h('.row', null, h('span.grow', null, 'Chiudi il gruppo', h('span.small.muted', { style: { display: 'block' } }, 'Accendilo quando siete tutti dentro')), lock),
      h('.seg', { role: 'group', 'aria-label': 'Aspetto' }, [[false, 'sun', 'Chiaro'], [true, 'moon', 'Scuro']].map(([v, ic, t]) => h('button', { 'aria-pressed': String(isDark() === v), onclick: () => { setDark(v); draw(); } }, icon(ic, 20), t))),
      bwYears(st, demo).length > 0 && h('.links', null, bwYears(st, demo).map(y => line('gift', `Bwrapped ${y}`, () => openBwrapped(store, getState, y)))),
      oldApk() && h('.links', null, line('download', 'Aggiorna l’app Android', () => askUpdate())),
      installCard(() => g.invite),
      h('.links', null, line('exit', 'Esci dal gruppo', leave), !demo && line('exit', 'Esci dall’account', signOut), !demo && line('trash', 'Elimina account', deleteAccount, true)),
      h('p.small.muted', { style: { 'text-align': 'center' } }, `Caccometro ${VERSION}. Nomi, racconti e foto sono cifrati: li legge solo il gruppo.`)].filter(Boolean));
  }
  draw(); return { draw, get open() { return s.el.isConnected; } };
}
