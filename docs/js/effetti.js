// Aspetto del profilo: elenchi fissi, avatar con cornice, scheda animata. Gli stili stanno in css/profilo.css.
import { h, icon, poop, avatar } from './ui.js';
import { statusOf } from './logic.js';

export const FRAMES = [['', 'Niente'], ['anello', 'Anello'], ['arcobaleno', 'Iride'], ['neon', 'Neon'], ['fuoco', 'Fuoco'], ['oro', 'Oro'], ['bolle', 'Bolle'], ['gas', 'Gas'], ['mosche', 'Mosche'], ['carta', 'Carta'], ['corona', 'Corona'], ['radar', 'Radar']];
export const EFFECTS = [['', 'Niente'], ['gas', 'Gas'], ['bolle', 'Bolle'], ['coriandoli', 'Coriandoli'], ['cacchine', 'Pioggia'], ['mosche', 'Mosche'], ['scintille', 'Scintille'], ['carta', 'Carta']];
export const NAMES = [['', 'Normale'], ['sfumato', 'Sfumato'], ['arcobaleno', 'Arcobaleno'], ['oro', 'Oro'], ['neon', 'Neon'], ['onda', 'Onda']];
export const BANNERS = [['', 'Il tuo colore'], ['viola', 'Viola'], ['tramonto', 'Tramonto'], ['menta', 'Menta'], ['notte', 'Notte'], ['piastrelle', 'Piastrelle'], ['puntini', 'Puntini'], ['onde', 'Onde'], ['caramello', 'Caramello'], ['oro', 'Oro'], ['aurora', 'Aurora']];
export const DOTS = ['Nessuno', 'Libero', 'In trattativa', 'Non disturbare'];

/** Cosa guardare per capire se una persona va ridisegnata. */
export const faceSig = m => m ? [m.name, m.color, m.photo.length + m.photo.slice(-24), m.look.frame, m.look.dot, statusOf(m)] : 0;
/** Status in una riga: emoji e testo. null se non c'e' o e' scaduto. */
export function statusLine(m, cls = '') { const s = statusOf(m); return s && h('span.st-line', { class: cls }, s.emoji && h('span', { 'aria-hidden': !!s.text }, s.emoji), s.text && h('span.st-t', null, s.text)); }

const BITS = { gas: 7, bolle: 12, coriandoli: 20, cacchine: 9, mosche: 5, scintille: 14, carta: 9 };
/** Pezzetti che si muovono sulla scheda: posizioni sempre uguali, cosi' non saltano quando si ridisegna. */
function bits(fx) {
  return h('.pf-fx', { class: 'fx-' + fx, 'aria-hidden': 'true' }, Array.from({ length: BITS[fx] || 0 }, (_, i) => h('i', { style: { '--x': (i * 61.8 + 7) % 100, '--y': (i * 37.3 + 11) % 100, '--d': (i * .73) % 4, '--z': .6 + (i * .37) % .7, '--h': (i * 67) % 360 } }, fx === 'cacchine' && poop(22))));
}
/** Nome con lo stile scelto. L'onda muove una lettera per volta: per chi legge con la voce resta una parola sola. */
function fancyName(m) {
  const n = m.look.name; if (n !== 'onda') return h('h2.pf-name', { class: n && 'n-' + n }, m.name);
  return h('h2.pf-name.n-onda', { 'aria-label': m.name }, [...m.name].map((c, i) => h('span', { 'aria-hidden': 'true', style: { '--i': i } }, c === ' ' ? '\u00a0' : c)));
}
/** La scheda. banner = data URL della foto, se c'e'; stats = [[numero, etichetta]]; medals = la vetrina gia' pronta. */
export function profileCard(m, { banner = '', stats = [], role = '', medals = null } = {}) {
  const s = statusOf(m), l = m.look;
  return h('article.pf', { style: { '--ah': m.color } }, h('.pf-banner', { class: 'b-' + (l.banner === 'foto' ? 'foto' : l.banner || 'colore') }, banner && l.banner === 'foto' && h('img', { src: banner, alt: '' })), l.fx && bits(l.fx),
    h('.pf-body', null, h('.pf-head', null, avatar(m, 92, { live: true }), s && h('.pf-cloud', null, s.emoji && h('span.pf-emo', null, s.emoji), s.text && h('span', null, s.text))),
      fancyName(m), (role || l.dot > 0) && h('p.pf-role', null, l.dot > 0 && h('i.dot-s', { class: 'd' + l.dot }), [l.dot > 0 && DOTS[l.dot], role].filter(Boolean).join(', ')),
      m.bio && h('p.pf-bio', null, m.bio), stats.length > 0 && h('ul.pf-stats', null, stats.map(([n, t]) => h('li', null, h('b.num', null, n), t))), medals));
}
