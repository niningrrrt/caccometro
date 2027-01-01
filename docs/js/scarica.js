// Pagina unica da mandare agli amici: riconosce il telefono e mostra la strada giusta.
import { h, icon, poop, applyTheme } from './ui.js';
import { APK_URL, SITE_URL } from './config.js';
import { iosSteps, iOS, android, installed } from './installa.js';

applyTheme();
const code = (location.hash.match(/^#invito\/([A-Za-z0-9]{16})(?![A-Za-z0-9])/)?.[1] || '').toUpperCase();
const site = SITE_URL + (code ? '#invito/' + code : '');
if (installed) location.replace(site);
const apk = h('section.panel', null, h('h2', null, 'Android'), h('a.btn.wide', { href: APK_URL }, icon('download', 22), 'Scarica l’APK'),
  h('p.muted.small', null, 'Apri il file scaricato e conferma. Android avvisa perché l’app non viene dal Play Store: è normale.'),
  code && h('p.small', null, 'Nell’app ti servirà il codice ', h('b', null, code.replace(/(.{4})(?=.)/g, '$1 '))));
const ios = h('section.panel', null, h('h2', null, 'iPhone e iPad'), iosSteps(code));
document.getElementById('app').replaceChildren(h('main.page.sc-page', null,
  h('header.scene.sc-hero', null, poop('felice', 150), h('h1', null, 'Tronometro'), h('p', null, 'Il contatore di cacche da sfidarsi tra amici.')),
  iOS ? [ios] : android ? [apk] : [apk, ios],
  h('a.btn.soft.wide', { href: site }, 'Usa dal browser')));
