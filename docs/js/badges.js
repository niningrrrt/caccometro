// Traguardi: si ricavano solo da YearDoc e Member, quindi non c'e' niente da salvare.
import { summary, bestStreak, bestWeek, dayCount } from './stats.js';

// [id, nome, descrizione, misura(s) -> valore, traguardo, disegno 24x24]
const DEF = [
  ['prima', 'Si comincia', 'Registra la prima', s => s.total, 1, '<path d="M7 20V4m0 1h10l-2.500 3.500L17 12H7"/>'],
  ['dieci', 'Ci prendo gusto', 'Arriva a 10', s => s.total, 10, '<path d="M6 8l2.500-2v12M13 9.500a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0z"/>'],
  ['cento', 'Tripla cifra', 'Arriva a 100', s => s.total, 100, '<path d="M3 8l2-1.500v11M8.500 9.500a2.500 2.500 0 0 1 5 0v5a2.500 2.500 0 0 1-5 0zM16 9.500a2.500 2.500 0 0 1 5 0v5a2.500 2.500 0 0 1-5 0z"/>'],
  ['anno', 'Un anno intero', 'Arriva a 365', s => s.total, 365, '<path d="M4 6h16v14H4zM4 10h16M8 3.500V7m8-3.500V7"/><path d="m9 15 2.200 2 4-4"/>'],
  ['serie7', 'Orologio svizzero', '7 giorni di fila', s => s.streak, 7, '<path d="M12 3c.5 3.500 5.500 5.500 5.500 10.500a5.500 5.500 0 0 1-11 0c0-2 1-3.500 2.200-4.500.3 1.500 1 2.300 2 2.500C10.500 8.500 10.700 5.500 12 3z"/>'],
  ['serie30', 'Mese perfetto', '30 giorni di fila', s => s.streak, 30, '<circle cx="12" cy="12" r="8"/><path d="M12 7v5l3.500 2M12 2v2m0 16v2M2 12h2m16 0h2"/>'],
  ['mattina', 'Mattiniero', '10 volte tra le 5 e le 8', s => s.hours[5] + s.hours[6] + s.hours[7], 10, '<path d="M3 18h18M7 18a5 5 0 0 1 10 0M12 5v4M4.500 10.500l2 2m13-2-2 2"/>'],
  ['gufo', 'Gufo', '10 volte tra le 23 e le 5', s => s.hours[23] + s.hours[0] + s.hours[1] + s.hours[2] + s.hours[3] + s.hours[4], 10, '<path d="M19 14.500A8 8 0 0 1 9.500 5a8 8 0 1 0 9.500 9.500zM16 4v4m-2-2h4"/>'],
  ['crono', 'Cronometrista', '20 sedute cronometrate', s => s.timed, 20, '<circle cx="12" cy="13.500" r="6.500"/><path d="M12 10v3.500l2.200 1.500M9.500 3.500h5"/>'],
  ['luoghi', 'Giramondo', '5 luoghi diversi', s => Object.keys(s.places).length, 5, '<path d="M12 21c4-5 6-8 6-11a6 6 0 0 0-12 0c0 3 2 6 6 11z"/><circle cx="12" cy="10" r="2.200"/>'],
  ['natura', 'Spirito libero', 'Una volta nella natura', s => s.places.natura || 0, 1, '<path d="M12 21v-7M12 3l5.500 7H15l4 5H5l4-5H6.500z"/>'],
  ['banco', 'Posso uscire?', '10 volte a scuola o al lavoro', s => (s.places.scuola || 0) + (s.places.lavoro || 0), 10, '<path d="M6 21V4h10v17M4 21h16M13 12.500v.1"/>'],
  ['perfetta', 'Da manuale', '20 perfette (tipo 4)', s => s.types[4], 20, '<path d="m12 3.500 2.600 5.400 5.900.8-4.300 4.100 1 5.900L12 16.900l-5.200 2.800 1-5.900L3.500 9.700l5.900-.8z"/>'],
  ['tipi', 'Collezionista', 'Tutti e 7 i tipi', s => s.types.slice(1).filter(Boolean).length, 7, '<circle cx="7" cy="7" r="2.500"/><circle cx="17" cy="7" r="2.500"/><circle cx="7" cy="17" r="2.500"/><circle cx="17" cy="17" r="2.500"/><path d="M12 10.500v3m-1.500-1.500h3"/>'],
  ['tripletta', 'Tripletta', '3 nello stesso giorno', s => s.bestDay?.count || 0, 3, '<path d="M5 19v-5m7 5V9m7 10V4"/>'],
  ['critico', 'Critico raffinato', '25 voti dati', s => s.rated, 25, '<path d="M4 5h16v11h-8.500L7 19.500V16H4zM8.500 10.500h7"/>'],
  ['obiettivo', 'Promessa mantenuta', 'Raggiungi il tuo obiettivo settimanale', s => s.goal ? s.week : 0, s => s.goal || 1, '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><path d="M12 12v.1"/>'],
  ['capodanno', 'Buon inizio', 'Registra il primo gennaio', s => s.newYear, 1, '<path d="M12 4v5m0 6v5M4 12h5m6 0h5M6.500 6.500l3 3m5 5 3 3m0-11-3 3m-5 5-3 3"/>'],
];

export function badges(state, uid, now = new Date()) {
  const y = state.years || {}, s = summary(y, uid, now);
  Object.assign(s, { streak: bestStreak(y, uid), week: bestWeek(y, uid), goal: Number(state.members?.[uid]?.goal) || 0 });
  s.newYear = Object.values(y).some(d => d?.uid === uid && dayCount(y, uid, new Date(d.year, 0, 1))) ? 1 : 0;
  return DEF.map(([id, name, desc, val, goal]) => {
    const g = typeof goal === 'function' ? goal(s) : goal, v = val(s) || 0;
    return { id, name, desc, got: v >= g, progress: Math.min(1, v / g), value: Math.min(v, g), goal: g };
  });
}
/** Disegno del distintivo: un rotolo visto di fronte (stessa forma per tutti) con il simbolo al centro. */
export function badgeIcon(id, got = true, size = 64) {
  const sym = DEF.find(d => d[0] === id)?.[5] || '';
  const fill = got ? 'var(--accent-soft)' : 'var(--sunken)', line = got ? 'var(--accent)' : 'var(--muted)';
  return new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size * 72 / 64}" viewBox="0 0 64 72" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
<path d="M58 30v36l-4.500-3.500L49 66l-4.500-3.500L40 66V40z" style="fill:${fill};stroke:${line}" stroke-width="2"${got ? '' : ' opacity=".55"'}/>
<circle cx="32" cy="30" r="26" style="fill:${fill};stroke:${line}" stroke-width="2"${got ? '' : ' stroke-dasharray="4 5"'}/>
<g transform="translate(15.200 13.200) scale(1.400)" style="stroke:${line}" stroke-width="1.700">${sym}</g></svg>`, 'image/svg+xml').documentElement;
}
