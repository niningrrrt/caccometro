// Ingresso: account, poi crea un gruppo o entra col codice.
import { h, poop, toast, busy } from './ui.js';
import { installCard } from './installa.js';
import { codeBox } from './gruppo.js';

const invite = () => { try { return sessionStorage.invito || ''; } catch { return ''; } };
const forget = () => { try { sessionStorage.removeItem('invito'); } catch {} };
const clean = t => t.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 16), pretty = t => clean(t).replace(/(.{4})(?=.)/g, '$1 ');

export function mount(root, { store, refresh }) {
  let step = '', state, hold = false, isNew = true;
  const page = h('.page.enter'); root.append(page);
  const show = s => { if (s === step) return; step = s; page.replaceChildren(...({ account, gruppo, codice })[s]().filter(Boolean)); scrollTo(0, 0); };

  function account() {
    const name = h('input.input', { name: 'username', autocomplete: 'username', autocapitalize: 'words', maxlength: 24, spellcheck: 'false' });
    const pass = h('input.input', { type: 'password', id: 'pass', name: 'password', maxlength: 64 });
    const eye = h('button', { type: 'button', onclick: () => { const on = pass.type === 'password'; pass.type = on ? 'text' : 'password'; eye.textContent = on ? 'Nascondi' : 'Mostra'; } }, 'Mostra');
    const error = h('p.error', { role: 'alert', hidden: true }), hint = h('span.small.muted'), send = h('button.btn.wide', { type: 'submit' });
    const tabs = [[true, 'Nuovo account'], [false, 'Ho un account']].map(([v, t]) => h('button', { type: 'button', onclick: () => mode(v) }, t));
    const mode = v => {
      isNew = v; error.hidden = true; tabs.forEach((b, i) => b.setAttribute('aria-pressed', String(v === !i)));
      hint.textContent = v ? 'Almeno 8 caratteri. Segnatela: se la perdi non si recupera.' : 'Se l’hai persa serve un account nuovo.';
      pass.autocomplete = v ? 'new-password' : 'current-password'; send.textContent = v ? 'Continua' : 'Entra';
    };
    const fail = (t, el) => { error.textContent = t; error.hidden = false; el?.focus(); };
    mode(isNew);
    return [
      h('header.intro', null, h('span.logo', null, poop(48)), h('h1', null, 'Caccometro'), h('p', null, 'Un tocco, più uno. E vedi quanto fanno gli amici.')),
      installCard(invite),
      h('form.card.form', { novalidate: true, onsubmit: e => {
        e.preventDefault(); error.hidden = true; const n = name.value.trim();
        if (n.length < 2) return fail('Scrivi il tuo nome, almeno 2 lettere.', name);
        if (pass.value.length < 8) return fail('La password deve avere almeno 8 caratteri.', pass);
        busy(send, async () => { try { await (isNew ? store.signUp(n, pass.value) : store.signIn(n, pass.value)); } catch (x) { fail(x.message || 'Qualcosa non va, riprova.'); } });
      } }, h('.seg', { role: 'group', 'aria-label': 'Nuovo o già iscritto' }, tabs), h('label.field', null, 'Nome', name),
        h('.field', null, h('label', { for: 'pass' }, 'Password'), h('.pass', null, pass, eye), hint), error, send)];
  }

  function gruppo() {
    const code = h('input.input.code-in', { autocapitalize: 'characters', autocorrect: 'off', autocomplete: 'off', spellcheck: 'false', placeholder: '16 caratteri', value: pretty(invite()),
      oninput: () => { if (code.selectionStart === code.value.length) code.value = pretty(code.value); } });
    const title = h('input.input', { maxlength: 24, placeholder: 'Es. Quelli del calcetto', autocomplete: 'off' });
    const join = h('button.btn.wide', { type: 'submit' }, 'Entra'), create = h('button.btn.soft.wide', { type: 'submit' }, 'Crea');
    return [
      h('header.intro', null, h('h1', null, `Ciao ${state.members?.[state.uid]?.name || ''}`.trim()), h('p', null, 'Entra nel gruppo degli amici o creane uno.')),
      h('form.card.form', { onsubmit: e => {
        e.preventDefault(); const c = clean(code.value);
        if (c.length !== 16) { toast(`Il codice ha 16 caratteri, qui ce ne sono ${c.length}.`); return code.focus(); }
        busy(join, async () => { await store.joinGroup(c); forget(); });
      } }, h('label.field', null, 'Ho un codice', code), join),
      h('form.card.form', { onsubmit: e => {
        e.preventDefault(); const n = title.value.trim();
        if (n.length < 2) { toast('Dai un nome al gruppo.'); return title.focus(); }
        busy(create, async () => { hold = true; try { await store.createGroup(n); forget(); } catch (x) { hold = false; throw x; } if (state.gid) show('codice'); });
      } }, h('label.field', null, 'Nuovo gruppo', title), create),
      h('button.line-btn', { style: { 'justify-content': 'center' }, onclick: e => busy(e.currentTarget, () => store.signOut()) }, 'Esci dall’account')];
  }
  const codice = () => [
    h('header.intro', null, h('span.logo', null, poop(48)), h('h1', null, 'Gruppo creato'), h('p', null, 'Manda il codice agli amici: chi lo usa entra subito.')),
    codeBox(state.group, store.mode === 'demo'), h('button.btn.wide', { onclick: () => { hold = false; refresh(); } }, 'Inizia a contare')];

  return { get hold() { return hold; }, update(s) { state = s; show(!s.uid ? 'account' : hold && s.gid ? 'codice' : 'gruppo'); }, destroy() { page.remove(); } };
}
