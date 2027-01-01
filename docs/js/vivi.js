// Messaggi vivi: "Qualcosa bolle in pentola…". Rari, senza nomi, solo ad app aperta. Mai appena entrati.
import { h } from './ui.js';

export const LINES = {
  pentola: [['🍲', 'Qualcosa bolle in pentola'], ['✍️', 'Qualcuno sta cercando le parole giuste'], ['🎨', 'Silenzio, artista al lavoro'], ['📢', 'Sta arrivando un comunicato ufficiale'], ['🚧', 'Grandi manovre in corso'], ['🥁', 'Rullo di tamburi dal bagno'], ['📝', 'Qualcuno sta scrivendo la storia'], ['🛬', 'Atterraggio imminente']],
  gas: [['💨', 'C’è qualcuno che sta facendo un po’ di gas'], ['🌬️', 'Il vento sta cambiando'], ['👃', 'Tira un’arietta sospetta'], ['🎈', 'La pressione sta salendo'], ['🧭', 'Qualcuno gira intorno al bagno'], ['🌋', 'Il vulcano borbotta'], ['🕯️', 'Forse è il caso di accendere una candela'], ['🤫', 'Non è stato nessuno, dicono']],
  fatta: [['😮‍💨', 'Il gas sta essendo effettivamente delizioso'], ['🪶', 'Qualcuno adesso pesa un po’ meno'], ['🏁', 'Missione compiuta, da qualche parte'], ['🌊', 'Lo sciacquone ha parlato'], ['🧻', 'Un rotolo ha fatto il suo dovere'], ['🎺', 'Il gruppo saluta un nuovo arrivo']],
  solo: [['🦵', 'Le gambe si stanno addormentando'], ['📱', 'Sei qui da un po’. Tutto bene lì dentro'], ['🪑', 'La tavoletta inizia a conoscerti'], ['🚪', 'Qualcuno tra poco bussa'], ['🧘', 'Respira. Non c’è fretta'], ['🐌', 'Con calma, arriverà']],
};
/** Ritmo in millisecondi. Un oggetto, cosi' le prove possono accorciarlo. */
export const PACE = { start: 2e4, gap: 36e4, show: 8000, wait: 12000, gas: 24e4, solo: 42e4 };
const recent = [];
/** Una frase a caso, mai una delle ultime otto. */
export function pickLine(kind, rnd = Math.random) {
  const all = LINES[kind], free = all.filter(l => !recent.includes(l[1])), l = (free.length ? free : all)[Math.floor(rnd() * (free.length || all.length))];
  recent.push(l[1]); if (recent.length > 8) recent.shift(); return l;
}
/** Decide se e' il momento: non appena entrati, non troppo vicini, non sopra un foglio aperto. */
export const mayShow = (now, { opened, last, covered }) => !covered && now - opened >= PACE.start && (!last || now - last >= PACE.gap);

export function pulse(store) {
  const opened = Date.now(), box = h('.vivo', { role: 'status', hidden: true }), known = { logs: null, vibes: new Set() }; let st, last = 0, seen = 0, tick = Date.now(), hideAt = 0, later = null, queued = null, sentGas = false, soloAt = PACE.solo;
  const covered = () => document.hidden || !!document.querySelector('dialog[open], .toast');
  function show(kind) {
    const now = Date.now(); if (!mayShow(now, { opened, last, covered: covered() })) return false; last = now;
    const [e, t] = pickLine(kind); box.replaceChildren(h('span.vivo-e', { 'aria-hidden': 'true' }, e), h('span', null, t, h('span.dots', { 'aria-hidden': 'true' }, h('i'), h('i'), h('i')))); box.hidden = false; box.classList.remove('via');
    clearTimeout(hideAt); hideAt = setTimeout(() => { box.classList.add('via'); hideAt = setTimeout(() => { box.hidden = true; }, 350); }, PACE.show); return true;
  }
  /** Un segnale arrivato troppo presto si riprova una volta, poi si lascia perdere. */
  function soon(kind) { if (show(kind)) return; clearTimeout(queued); queued = setTimeout(() => show(kind), Math.max(3000, PACE.start - (Date.now() - opened) + 500)); }
  setInterval(() => {
    const now = Date.now(); if (!document.hidden) seen += Math.min(now - tick, 2e4); tick = now; if (!st?.gid) return;
    if (!sentGas && seen >= PACE.gas) { sentGas = true; store.vibe(2).catch(() => {}); }
    if (seen >= soloAt) { soloAt = seen + PACE.solo * 2; show('solo'); }
  }, 1e4);
  addEventListener('trono-scrive', () => store.vibe(1).catch(() => {}));
  return {
    box,
    update(s) {
      if (st?.gid !== s.gid) { known.logs = null; known.vibes.clear(); } st = s; const now = Date.now();
      // Chi preme +1 di solito poi racconta: si aspetta un attimo, e se arriva "sta scrivendo" vince quello.
      for (const v of s.vibes) { const k = v.uid + v.at; if (known.vibes.has(k) || !v.at) continue; known.vibes.add(k); if (now - v.at > 18e4) continue; if (v.k === 1) { clearTimeout(later); soon('pentola'); } else soon('gas'); }
      const ids = new Set(s.logs.filter(l => l.uid !== s.uid).map(l => l.id));
      if (known.logs && s.logs.some(l => l.uid !== s.uid && !known.logs.has(l.id) && now - l.at < 3e5)) { clearTimeout(later); later = setTimeout(() => show('fatta'), PACE.wait); }
      known.logs = ids;
    },
  };
}
