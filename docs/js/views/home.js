// Home: il pulsante, i conteggi, gli amici di oggi, il cronometro.
import { h, icon, poop, poopMini, avatar, toast, vibrate, share, sheet, confirmSheet, fmtSecs, fmtTime, fmtDay } from '../ui.js';
import { countFor, ranking, streak, dayCount, startOfWeek } from '../stats.js';
import { openLogSheet } from './logsheet.js';
import { inviteText } from './onboarding.js';

const lastDay = ms => { const d = fmtDay(ms); return d === 'Oggi' || d === 'Ieri' ? d.toLowerCase() : new Date(ms).toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short' }); };
const GAP = 20000, MAX_SECS = 10800;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const QUIPS = [
  'Nessuna fretta. Anche Roma non fu fatta in un giorno.', 'Respira. Il trono è tuo.', 'Il telefono regge, le gambe un po’ meno.',
  'Schiena dritta, pensieri leggeri.', 'Intanto il gruppo aspetta notizie.', 'Ricontrolla la carta. Adesso, non dopo.',
  'Le grandi idee nascono qui.', 'Non forzare: la natura ha i suoi tempi.', 'Qualcuno ha già bussato?',
  'Piedi su uno sgabello: funziona davvero.', 'Silenzio in sala.', 'Bevi di più, domani andrà più liscia.',
  'Momento di raccoglimento.', 'Hai letto anche l’etichetta dello shampoo?',
];

// --- Cronometro: conta solo l'ora di partenza, quindi regge schermo spento e ricarica
const clock = {
  key: uid => 'cronometro:' + uid,
  get(uid) { try { return Number(localStorage.getItem(this.key(uid))) || 0; } catch { return 0; } },
  set(uid, t) { try { t ? localStorage.setItem(this.key(uid), t) : localStorage.removeItem(this.key(uid)); } catch {} },
};

export function mount(root, ctx) {
  const { store, go } = ctx;
  let state, me = '', lastAt = 0, mood = '', shown = {}, friendsSig = '', raceSig = '', lastLog = null, timer = null, first = true, moodLock = 0;

  // --- conteggi
  const big = h('span.hm-big.num', null, '0');
  const streakEl = h('p.hm-streak');
  const small = { settimana: 'settimana', mese: 'mese', anno: 'anno' };
  const cells = Object.keys(small).map(k => h('li', null, small[k] = h('span.num', null, '0'), h('span.hm-lab', null, k)));
  const groupName = h('h1.hm-group'), dateEl = h('p.muted.small');

  // --- il pulsante
  const face = h('span.hm-face', { 'aria-hidden': 'true' });
  // .hm-plate ha pointer-events:none: la mascotte cambia al tocco e, se fosse lei il bersaglio, il clic si perderebbe
  const push = h('button.hm-push', { 'aria-label': 'Registra una cacca, più uno', onclick: tap }, h('span.hm-plate', null, face));
  const setMood = m => { if (m === mood) return; mood = m; face.replaceChildren(poop(m, 200)); };
  const press = on => { push.classList.toggle('hm-down', on); if (on) { setMood('sforzo'); moodLock = Infinity; } else if (moodLock === Infinity) { moodLock = Date.now() + 260; setTimeout(rest, 280); } };
  push.addEventListener('pointerdown', e => { if (e.button === 0) press(true); });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) push.addEventListener(ev, () => press(false));

  const last = h('.hm-last'), week7 = h('ol.hm-week');
  const clockBtn = h('button.btn.soft', { onclick: () => openTimer() }, icon('timer', 22), h('span', null, 'Cronometro'));
  const addBtn = h('button.btn.soft', { onclick: () => openLogSheet(ctx) }, icon('plus', 22), 'Dimenticata');

  const race = h('.hm-race'), goal = h('.hm-goal', { hidden: true });
  const friends = h('ul.hm-friends'), friendsBox = h('section.hm-sec', { hidden: true }, h('h2', null, 'Gli altri, oggi'), friends);

  const page = h('.page.hm-page', null,
    h('.scene.hm-scene', null, h('header.hm-top', null, groupName, dateEl),
      h('.hm-today', { role: 'group', 'aria-label': 'Oggi' }, big, h('.hm-side', null, h('span.hm-oggi', null, 'oggi'), streakEl)),
      h('.hm-stage', null, h('.hm-seat', null, h('.hm-hole', null, push)), last)),
    h('.hm-acts', null, clockBtn, addBtn),
    h('section.panel.hm-count', { 'aria-label': 'I tuoi conteggi' }, h('ul.hm-rest', null, cells), week7, goal),
    race, friendsBox);
  root.append(page);

  function rest() {
    if (Date.now() < moodLock) return;
    const r = state ? ranking(state, 'settimana') : [], top = r.filter(x => x.rank === 1);
    setMood(!shown.oggi ? 'dorme' : r.length > 1 && top.length === 1 && top[0].uid === me ? 're' : 'felice');
  }

  function roll(el, key, n) {
    const old = shown[key]; shown[key] = n;
    if (old === n) return;
    if (first || calm.matches || old == null) { el.textContent = n; return; }
    const up = n > old ? 1 : -1, out = h('span.hm-out', { 'aria-hidden': 'true' }, String(old)), inn = h('span.hm-in', null, String(n));
    el.replaceChildren(inn, out);
    const o = { duration: 380, easing: 'cubic-bezier(.2,1.3,.4,1)' };
    inn.animate([{ transform: `translateY(${up * 60}%)`, opacity: 0 }, { transform: 'none', opacity: 1 }], o);
    out.animate([{ transform: 'none', opacity: 1 }, { transform: `translateY(${up * -60}%)`, opacity: 0 }], { ...o, easing: 'ease-out', fill: 'forwards' });
    setTimeout(() => out.remove(), 400);
  }

  // --- +1
  async function tap() {
    const now = Date.now();
    const mine = state.logs.find(l => l.uid === me);
    const prev = Math.max(lastAt, mine && mine.at <= now ? mine.at : 0), ago = now - prev;
    if (ago < GAP) {
      vibrate(15);
      push.animate?.([{ transform: 'translateX(0)' }, { transform: 'translateX(-7px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(0)' }], 220);
      toast(`Già contata ${ago < 2000 ? 'un attimo' : Math.round(ago / 1000) + ' secondi'} fa: questa non vale. Se è un’altra, riprova tra ${Math.ceil((GAP - ago) / 1000)} s.`, { ms: 4500 });
      return;
    }
    vibrate(35);
    await record({});
  }
  async function record(extra, text = 'Registrata') {
    const at = Date.now(), before = lastAt;
    lastAt = at; splash(); plusOne();
    try {
      const id = await store.addLog({ at, type: 0, rating: 0, comment: '', place: '', secs: 0, ...extra });
      toast(text, { ms: 7000, action: 'Annulla', onAction: async () => {
        try { await store.deleteLog(id); lastAt = 0; toast('Annullata', { ms: 2000 }); } catch (e) { toast(e.message || 'Non riesco ad annullare'); }
      } });
      return true;
    } catch (e) { lastAt = before; toast(e.message || 'Non riesco a registrare, riprova'); return false; }
  }

  function plusOne() {
    if (calm.matches) return;
    const p = h('span.hm-plus.num', { 'aria-hidden': 'true' }, '+1');
    push.parentElement.append(p);
    p.animate([{ transform: 'translate(-50%,0) scale(.4)', opacity: 0 }, { transform: 'translate(-50%,-70px) scale(1.15)', opacity: 1, offset: .35 }, { transform: 'translate(-50%,-150px) scale(1)', opacity: 0 }], { duration: 1000, easing: 'cubic-bezier(.2,.8,.3,1)' }).finished.finally(() => p.remove());
  }
  let weekSig = '';
  function drawWeek(now) {
    const from = startOfWeek(now), days = Array.from({ length: 7 }, (_, i) => new Date(from.getFullYear(), from.getMonth(), from.getDate() + i));
    const n = days.map(d => dayCount(state.years, me, d)), today = days.findIndex(d => d.toDateString() === now.toDateString()), sig = n.join() + today;
    if (sig === weekSig) return; weekSig = sig;
    week7.replaceChildren(...days.map((d, i) => h('li', { class: i === today ? 'hm-now' : i > today ? 'hm-next' : '', 'aria-label': `${d.toLocaleDateString('it-IT', { weekday: 'long' })}: ${n[i]}` },
      h('span.hm-wd', null, d.toLocaleDateString('it-IT', { weekday: 'narrow' })), h('span.hm-dot', { class: n[i] ? 'hm-full-dot' : '' }, n[i] > 0 && poopMini(28), n[i] > 1 && h('b.num', null, n[i])))));
  }

  // Pezzetti: una tela sopra tutto, creata al tocco e tolta alla fine
  function splash() {
    if (calm.matches) return;
    const r = push.getBoundingClientRect(), cv = h('canvas.hm-splash', { 'aria-hidden': 'true' }), dpr = Math.min(devicePixelRatio || 1, 2);
    const W = document.documentElement.clientWidth, H = innerHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    document.body.append(cv);
    const c = cv.getContext('2d'), css = getComputedStyle(push), col = ['--poop', '--poop-hi', '--poop-lo', '--sun'].map(x => css.getPropertyValue(x));
    const blob = new Path2D('M-3-9Q1-10 1-14Q6-11 4-6Z');
    for (const [y, rx, ry] of [[-5, 5, 4], [0.5, 8, 4.5], [6.5, 11, 5]]) { blob.moveTo(rx, y); blob.ellipse(0, y, rx, ry, 0, 0, 7); }
    const x0 = r.left + r.width / 2, y0 = r.top + r.height * .42;
    const bits = Array.from({ length: 30 }, (_, i) => {
      const a = -Math.PI / 2 + (Math.random() - .5) * 2.7, s = 300 + Math.random() * 420;
      return { x: x0 + Math.cos(a) * r.width * .4, y: y0 + Math.sin(a) * r.height * .36, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 90, k: .45 + Math.random() * .8, a: Math.random() * 6, va: (Math.random() - .5) * 11, c: col[i % 7 === 0 ? 3 : i % 3], round: i % 7 === 0 };
    });
    let t0 = performance.now(), t = 0;
    const frame = now => {
      const dt = Math.min(.034, (now - t0) / 1000); t0 = now; t += dt;
      c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
      c.globalAlpha = Math.max(0, Math.min(1, (1.25 - t) * 3));
      for (const b of bits) {
        b.vy += 1250 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.va * dt;
        const cos = Math.cos(b.a) * b.k * dpr, sin = Math.sin(b.a) * b.k * dpr;
        c.setTransform(cos, sin, -sin, cos, b.x * dpr, b.y * dpr); c.fillStyle = b.c;
        if (b.round) { c.beginPath(); c.arc(0, 0, 6, 0, 7); c.fill(); } else c.fill(blob);
      }
      t < 1.25 ? requestAnimationFrame(frame) : cv.remove();
    };
    requestAnimationFrame(frame);
    setTimeout(() => cv.remove(), 3000); // se la pagina va in secondo piano i fotogrammi si fermano
  }

  // --- cronometro a tutto foglio
  function openTimer() {
    if (timer) return;
    const uid = me;
    let start = clock.get(uid);
    if (!start || start > Date.now()) clock.set(uid, start = Date.now());
    const time = h('.hm-time.num', { role: 'timer' }), quip = h('p.hm-quip'), tip = h('p.hm-tip', { hidden: true }, 'Quindici minuti: meglio alzarsi. Se non arriva, tornerà da sola più tardi.');
    const marks = Array.from({ length: 15 }, () => h('i')), strip = h('.hm-strip', { 'aria-hidden': 'true' }, marks);
    let qi = -1, offset = Math.floor(Math.random() * QUIPS.length);
    const done = h('button.btn.wide', { onclick: finish }, 'Finito');
    const s = sheet('Cronometro', h('.hm-timer', null, h('.hm-masc', null, poop('sforzo', 170)), time, quip, h('.hm-paper', null, strip, h('p.muted.small', null, 'Uno strappo al minuto, quindici al massimo')), tip,
      h('.hm-timer-acts', null, done, h('button.btn.danger.wide', { onclick: cancel }, 'Lascia perdere'))), { onClose: () => { clearInterval(loop); timer = null; clockLabel(); } });
    s.el.classList.add('hm-full');
    timer = s;
    const draw = () => {
      const secs = Math.max(0, Math.floor((Date.now() - start) / 1000)), q = Math.floor(secs / 25);
      time.textContent = secs >= 3600 ? `${Math.floor(secs / 3600)}:${fmtSecs(secs % 3600).padStart(5, '0')}` : fmtSecs(secs);
      if (q !== qi) { qi = q; quip.textContent = QUIPS[(q + offset) % QUIPS.length]; quip.animate?.([{ opacity: 0 }, { opacity: 1 }], 350); }
      marks.forEach((m, i) => m.style.setProperty('--p', Math.min(1, Math.max(0, secs / 60 - i))));
      if (tip.hidden && secs >= 900) { tip.hidden = false; quip.hidden = true; vibrate(200); }
    };
    draw();
    const loop = setInterval(draw, 500);
    async function finish() {
      const secs = Math.round((Date.now() - start) / 1000), long = secs > MAX_SECS;
      done.disabled = true; clock.set(uid, 0); s.close(); vibrate(35);
      const ok = await record({ secs: long ? 0 : Math.max(1, secs) }, long ? 'Registrata senza durata: il cronometro era rimasto acceso' : `Registrata: ${fmtSecs(secs)}`);
      if (!ok) { clock.set(uid, start); clockLabel(); }
    }
    async function cancel() {
      if (Date.now() - start > 30000 && !await confirmSheet('Fermare il cronometro?', 'Il tempo si perde e non viene registrato niente.', 'Ferma')) return;
      clock.set(uid, 0); s.close();
    }
  }
  let clockLoop = 0;
  function clockLabel() {
    const start = me && clock.get(me), label = clockBtn.lastChild;
    clockBtn.classList.toggle('hm-running', !!start);
    label.textContent = start ? fmtSecs(Math.max(0, (Date.now() - start) / 1000)) : 'Cronometro';
    clockBtn.setAttribute('aria-label', start ? 'Cronometro in corso, apri' : 'Cronometro');
    if (start && !clockLoop) clockLoop = setInterval(clockLabel, 1000);
    if (!start && clockLoop) { clearInterval(clockLoop); clockLoop = 0; }
  }

  // --- pezzi sotto al pulsante
  function drawLast() {
    const l = state.logs.find(x => x.uid === me);
    lastLog = l;
    if (!l) return last.replaceChildren(h('p.muted', null, 'Premi quando hai fatto. Tutto qui.'));
    const full = l.type || l.rating || l.place || l.comment;
    last.replaceChildren(h('p.muted', null, `Ultima: ${lastDay(l.at)}, ${fmtTime(l.at)}`), h('button.hm-link', { onclick: () => lastLog && openLogSheet(ctx, { log: lastLog }) }, full ? 'Modifica' : 'Aggiungi dettagli'));
  }
  function drawRace(now) {
    const r = ranking(state, 'settimana', now).filter(x => state.members[x.uid]), mine = r.find(x => x.uid === me)?.count || 0;
    const others = r.filter(x => x.uid !== me).sort((a, b) => b.count - a.count), best = others[0], name = best && state.members[best.uid].name;
    let who = null, title, sub, act = () => go('#classifica');
    if (!best) { title = 'Da solo vinci facile'; sub = 'Invita gli amici con il codice'; act = () => share(inviteText(state.group?.invite || state.gid)); }
    else if (!best.count && !mine) { title = 'Settimana ancora a zero'; sub = 'Chi segna per primo va in testa'; }
    else if (mine > best.count) { who = state.members[me]; title = 'In testa ci sei tu'; sub = `${mine - best.count} sopra ${name}, questa settimana`; }
    else if (mine === best.count) { who = state.members[best.uid]; title = `Pari con ${name}`; sub = `${mine} a testa questa settimana`; }
    else { who = state.members[best.uid]; title = `In testa ${name} con ${best.count}`; sub = best.count - mine === 1 ? 'Sei sotto di una, questa settimana' : `Sei sotto di ${best.count - mine}, questa settimana`; }
    const sig = [title, sub, who?.uid, who?.color, who?.photo?.length].join('|');
    if (sig === raceSig) return; raceSig = sig;
    race.replaceChildren(h('button.hm-racebtn', { onclick: act }, who ? avatar(who, 44) : h('span.hm-ic', null, icon(best ? 'trophy' : 'share')), h('span.hm-txt', null, h('b', null, title), h('span.muted.small', null, sub)), icon('next', 20)));
  }
  function drawGoal(week) {
    const g = state.members[me]?.goal || 0;
    goal.hidden = !g; if (!g) return;
    const ok = week >= g;
    goal.replaceChildren(h('.hm-goalhead', null, h('b', null, ok ? 'Obiettivo della settimana raggiunto' : 'Obiettivo della settimana'), h('span.num', null, `${week} di ${g}`)),
      h('.hm-bar', { role: 'progressbar', 'aria-label': 'Obiettivo della settimana', 'aria-valuenow': Math.min(week, g), 'aria-valuemin': 0, 'aria-valuemax': g, class: ok ? 'hm-ok' : '' }, h('i', { style: { width: Math.min(100, week / g * 100) + '%' } })));
  }
  function drawFriends(now) {
    const list = Object.values(state.members).filter(m => m.uid !== me).map(m => ({ m, n: countFor(state.years, m.uid, 'giorno', now) })).sort((a, b) => b.n - a.n || a.m.name.localeCompare(b.m.name));
    const sig = list.map(({ m, n }) => [m.uid, n, m.name, m.color, m.photo?.length, m.photo?.slice(-24)].join()).join('|');
    if (sig === friendsSig) return; friendsSig = sig;
    friendsBox.hidden = !list.length;
    friends.replaceChildren(...list.map(({ m, n }) => h('li', null, h('a', { href: '#persona/' + encodeURIComponent(m.uid), 'aria-label': `${m.name}, oggi ${n}` }, h('span.hm-ava', null, avatar(m, 56), h('span.hm-n.num', { class: n ? '' : 'hm-zero' }, n)), h('span.hm-name', null, m.name)))));
  }

  return {
    update(s) {
      state = s;
      if (me !== s.uid) { me = s.uid; lastAt = 0; if (clock.get(me)) { if (Date.now() - clock.get(me) < MAX_SECS * 1000) openTimer(); } }
      const now = new Date(), n = p => countFor(s.years, me, p, now), week = n('settimana');
      groupName.textContent = s.group?.name || 'Tronometro';
      dateEl.textContent = now.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
      roll(big, 'oggi', n('giorno')); roll(small.settimana, 'settimana', week); roll(small.mese, 'mese', n('mese')); roll(small.anno, 'anno', n('anno'));
      const st = streak(s.years, me, now) || 0;
      const txt = st > 1 ? `${st} giorni di fila` : st === 1 ? '1 giorno di fila' : 'Serie da iniziare';
      if (streakEl.dataset.t !== txt) { streakEl.dataset.t = txt; streakEl.classList.toggle('hm-hot', st > 1); streakEl.replaceChildren(icon('flame', 20), txt); }
      drawLast(); drawWeek(now); drawRace(now); drawGoal(week); drawFriends(now); clockLabel(); rest();
      first = false;
    },
    destroy() { timer?.close(); clearInterval(clockLoop); page.remove(); },
  };
}
