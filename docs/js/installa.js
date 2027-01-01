// Installazione: su iPhone dalla schermata Home, su Android con l'APK.
import { h, icon, sheet, toast } from './ui.js';
import { APK_URL } from './config.js';

const ua = navigator.userAgent;
export const iOS = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
export const android = /Android/.test(ua);
/** Gia' aperta come app (icona sulla Home o APK). */
export const installed = !!window.TronoApp || navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
/** Browser dentro altre app (Instagram, Facebook...): li' non si puo' installare. */
export const boxed = iOS && /FBAN|FBAV|Instagram|Line\/|TikTok|musical_ly|Snapchat/.test(ua);
const pretty = c => c.replace(/(.{4})(?=.)/g, '$1 ');

export async function copyText(text, done = 'Copiato') {
  try { await navigator.clipboard.writeText(text); toast(done); } catch { toast('Copia non riuscita: tieni premuto sul testo'); }
}
/** Passi per iPhone. code = codice invito da ritrovare dopo (l'app installata non vede i dati del browser). */
export function iosSteps(code) {
  const step = (ic, title, text) => h('li', null, h('span.in-ic', null, icon(ic, 26)), h('span.grow', null, h('b', null, title), h('span.muted.small', null, text)));
  return [
    boxed && h('p.in-note', null, 'Sei dentro un’altra app: apri prima questa pagina in Safari.'),
    h('ol.in-steps', null,
      step('share', 'Tocca Condividi', 'È il quadrato con la freccia. Se non lo vedi, sta dentro il tasto con i tre puntini.'),
      step('addhome', 'Aggiungi alla schermata Home', 'Scorri l’elenco finché lo trovi.'),
      step('check', 'Conferma con Aggiungi', 'Se c’è «Apri come app web», lascialo acceso. Poi apri Caccometro dalla nuova icona.')),
    code && h('.in-code', null, h('span', null, h('span.muted.small', null, 'Nell’app ti servirà il codice'), h('b.num', null, pretty(code))), h('button.btn.soft', { type: 'button', onclick: () => copyText(code, 'Codice copiato') }, icon('copy', 20), 'Copia')),
  ];
}
/** Invito a installare, solo se ha senso su questo dispositivo. getCode() -> codice o ''. */
export function installCard(getCode) {
  if (installed || !(iOS || android)) return null;
  const open = () => sheet('Metti l’app sull’iPhone', iosSteps(getCode?.() || ''));
  const body = [h('img', { src: 'icons/icon-192.png', width: 52, height: 52, alt: '' }), h('span.grow', null, h('b', null, iOS ? 'Installa prima l’app' : 'Scarica l’app Android'), h('span.muted.small', null, iOS ? 'Gratis, tre tocchi. Poi crea l’account da lì.' : 'Gratis, si installa in un attimo.')), icon(iOS ? 'next' : 'download', 22)];
  return iOS ? h('button.in-card', { type: 'button', onclick: open }, body) : h('a.in-card', { href: APK_URL }, body);
}
