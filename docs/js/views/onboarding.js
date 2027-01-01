// Primo ingresso: account, poi gruppo, poi codice da girare agli amici.
import { h, icon, poop, share, toast, busy } from '../ui.js';
import { SITE_URL } from '../config.js';
import { installCard } from '../installa.js';

const invite = () => { try { return sessionStorage.invito || ''; } catch { return ''; } };
const clean = t => t.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 16), pretty = t => clean(t).replace(/(.{4})(?=.)/g, '$1 ');
const clearInvite = () => { try { sessionStorage.removeItem('invito'); } catch {} };
export const inviteText = gid => `Entra nel mio gruppo su Tronometro: ${SITE_URL}scarica.html#invito/${gid}\nCodice: ${gid}`;

export function mount(root, { store, go }) {
  let step = '', mode = 'nuovo', state, hold = false;
  const page = h('.page.on-page');
  root.append(page);

  function show(next) {
    if (next === step) return;
    step = next;
    page.replaceChildren(...({ account, gruppo, codice })[next]());
    scrollTo(0, 0);
  }

  function account() {
    const name = h('input.input', { name: 'username', autocomplete: 'username', autocapitalize: 'words', maxlength: 24, required: true, spellcheck: 'false' });
    const pass = h('input.input', { type: 'password', name: 'password', minlength: 8, maxlength: 64, required: true });
    const eye = h('button.on-eye', { type: 'button', 'aria-pressed': 'false', onclick: () => {
      const on = pass.type === 'password';
      pass.type = on ? 'text' : 'password'; eye.textContent = on ? 'Nascondi' : 'Mostra'; eye.setAttribute('aria-pressed', on);
    } }, 'Mostra');
    const error = h('p.on-error', { role: 'alert', hidden: true });
    const nameHint = h('span.on-hint'), passHint = h('span.on-hint');
    const send = h('button.btn.wide', { type: 'submit' });
    const tabs = [['nuovo', 'Crea account'], ['entra', 'Ho già un account']].map(([id, t]) =>
      h('button', { type: 'button', onclick: () => setMode(id), 'data-id': id }, t));
    function setMode(m) {
      mode = m; error.hidden = true;
      tabs.forEach(b => b.setAttribute('aria-pressed', b.dataset.id === m));
      const neu = m === 'nuovo';
      nameHint.textContent = neu ? 'È quello che vedranno gli amici.' : '';
      nameHint.hidden = !neu;
      passHint.textContent = neu ? 'Almeno 8 caratteri. È anche la chiave dei tuoi dati: segnatela, se la perdi non si recupera.' : 'Se l’hai dimenticata non si può recuperare: serve un account nuovo.';
      pass.autocomplete = neu ? 'new-password' : 'current-password';
      send.textContent = neu ? 'Crea account' : 'Entra';
    }
    const fail = t => { error.textContent = t; error.hidden = false; };
    const form = h('form.on-form', { novalidate: true, onsubmit: e => {
      e.preventDefault(); error.hidden = true;
      const n = name.value.trim();
      if (n.length < 2) { fail('Scrivi il tuo nome, almeno 2 lettere.'); return name.focus(); }
      if (pass.value.length < 8) { fail('La password deve avere almeno 8 caratteri.'); return pass.focus(); }
      busy(send, async () => { try { await (mode === 'nuovo' ? store.signUp(n, pass.value) : store.signIn(n, pass.value)); } catch (x) { fail(x.message || 'Qualcosa non va, riprova.'); } });
    } },
      h('.seg', { role: 'group', 'aria-label': 'Nuovo o già iscritto' }, tabs),
      h('label.field', null, 'Nome', name, nameHint),
      h('.field', null, h('label', { for: 'on-pass' }, 'Password'), h('.on-pass', null, pass, eye), passHint),
      error, send);
    pass.id = 'on-pass';
    setMode(mode);
    return [
      h('header.scene.on-hero', null, h('.on-masc', null, poop('felice', 150)), h('h1', null, 'Tronometro'),
        h('p', null, 'Tu premi il pulsante, lui tiene il conto. E si vede chi del gruppo è il più regolare.')),
      installCard(invite),
      invite() && h('p.on-invite', null, icon('check', 20), h('span', null, 'Invito pronto: dopo l’account entri nel gruppo ', h('b', null, invite().replace(/(.{4})(?=.)/g, '$1 ')), '.')),
      form,
    ].filter(Boolean);
  }

  function gruppo() {
    const code = h('input.input.on-code-in', { autocapitalize: 'characters', autocorrect: 'off', autocomplete: 'off', spellcheck: 'false', placeholder: '16 caratteri', value: pretty(invite()),
      oninput: () => { const end = code.selectionStart === code.value.length; if (end) code.value = pretty(code.value); } });
    const title = h('input.input', { maxlength: 24, placeholder: 'Es. Quelli del calcetto', autocomplete: 'off' });
    const join = h('button.btn.wide', { type: 'submit' }, 'Entra nel gruppo');
    const create = h('button.btn.soft.wide', { type: 'submit' }, 'Crea il gruppo');
    return [
      h('header.scene.on-hero.on-small', null, poop('felice', 96), h('h1', null, `Ciao ${state.members?.[state.uid]?.name || ''}`.trim() + ', con chi giochi?')),
      h('form.on-form', { onsubmit: e => {
        e.preventDefault();
        const c = clean(code.value);
        if (c.length !== 16) { toast(`Il codice ha 16 caratteri, qui ce ne sono ${c.length}.`); return code.focus(); }
        busy(join, async () => { await store.joinGroup(c); clearInvite(); });
      } }, h('h2', null, 'Hai un codice?'), h('label.field', null, 'Codice del gruppo', code), join),
      h('form.on-form.on-second', { onsubmit: e => {
        e.preventDefault();
        const n = title.value.trim();
        if (n.length < 2) { toast('Dai un nome al gruppo.'); return title.focus(); }
        busy(create, async () => {
          hold = true;
          try { await store.createGroup(n); clearInvite(); } catch (x) { hold = false; throw x; }
          if (state.gid) show('codice');
        });
      } }, h('h2', null, 'Oppure inizia tu'), h('label.field', null, 'Nome del gruppo', title), create),
      h('button.btn.ghost', { onclick: e => busy(e.currentTarget, () => store.signOut()) }, 'Esci da questo account'),
    ];
  }

  function codice() {
    const gid = state.group?.invite || state.gid;
    return [
      h('header.scene.on-hero', null, poop('re', 130), h('h1', null, 'Il gruppo c’è, mancano gli amici'), h('p', null, 'Manda questo codice: chi lo usa entra subito.')),
      h('.on-code', { 'aria-label': 'Codice ' + gid.split('').join(' ') }, gid.match(/.{1,4}/g).map(x => h('span', null, x))),
      h('.on-two', null,
        h('button.btn.soft', { onclick: async () => { try { await navigator.clipboard.writeText(gid); toast('Codice copiato'); } catch { toast('Non riesco a copiare: tieni premuto sul codice'); } } }, icon('copy', 20), 'Copia'),
        h('button.btn.soft', { onclick: () => share(inviteText(gid)) }, icon('share', 20), 'Condividi')),
      h('button.btn.wide', { onclick: () => { hold = false; go('#home'); } }, 'Vai al contatore'),
      h('p.muted.small.on-center', null, 'Lo ritrovi quando vuoi nel Profilo.'),
    ];
  }

  const view = {
    get hold() { return hold; },
    update(s) { state = s; show(!s.uid ? 'account' : hold && s.gid ? 'codice' : 'gruppo'); },
    destroy() { page.remove(); },
  };
  return view;
}
