// Cifratura: solo WebCrypto, nessuna libreria. Funziona su Safari/iOS 16.4+ e WebView Android.
// Formato di un testo cifrato: "1." + base64url(IV di 12 byte + dati AES-GCM + sigillo di 16 byte).
export const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // 31 simboli, senza 0 O 1 I L
export const ROUNDS = 600000;
const enc = new TextEncoder(), dec = new TextDecoder('utf-8', { fatal: true });
const JPEG = 'data:image/jpeg;base64,', MAX_SEALED = 60100, BLOCK = 64;
const subtle = () => globalThis.crypto?.subtle ?? (() => { throw new Error('Questo browser non può cifrare i dati: aggiornalo e riapri il sito con https'); })();

/** Codice casuale. Si scartano i byte da 248 in su: 248 = 31 x 8, cosi' ogni simbolo ha la stessa probabilita'. */
export function randomCode(n = 16) {
  let s = '';
  while (s.length < n) for (const b of crypto.getRandomValues(new Uint8Array(Math.min(n * 2, 4096)))) if (b < 248 && s.length < n) s += ABC[b % 31];
  return s;
}
export function toB64(bytes) {
  let s = ''; for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(s);
}
export const toB64url = b => toB64(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export function fromB64(s) { const b = atob(s.replace(/-/g, '+').replace(/_/g, '/')), r = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) r[i] = b.charCodeAt(i); return r; }

// --- Chiavi
async function stretch(secret, salt, rounds = ROUNDS) {
  const base = await subtle().importKey('raw', enc.encode(secret), 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await subtle().deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: rounds }, base, 256));
}
/** Da una chiave madre ricava pezzi indipendenti: da uno non si risale agli altri. */
async function split(master, label, asKey) {
  const base = await subtle().importKey('raw', master, 'HKDF', false, ['deriveBits', 'deriveKey']);
  const how = { name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info: enc.encode('tronometro/' + label) };
  return asKey ? subtle().deriveKey(how, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']) : toB64url(new Uint8Array(await subtle().deriveBits(how, base, 256)));
}
/** Nome normalizzato -> indirizzo finto. Hash lento: risalire al nome costa, ma un nome comune si puo' sempre tentare. */
export async function mailFor(nameKey) {
  return [...(await stretch(nameKey, 'tronometro/nome', 100000)).subarray(0, 20)].map(b => b.toString(16).padStart(2, '0')).join('') + '@tronometro.local';
}
/** access = cio' che vede Firebase al posto della password; custody = chiave privata, non esce mai da qui. */
export async function passwordKeys(mail, password) {
  const m = await stretch(String(password).normalize('NFC'), 'tronometro/password/' + mail);
  try { return { access: await split(m, 'accesso'), custody: await split(m, 'custodia', true) }; } finally { m.fill(0); }
}
/** key = cifra i testi del gruppo; proof = prova di conoscere il segreto, la controllano le regole quando si entra. */
export async function groupKeys(gid, secret) {
  const m = await stretch(secret, 'tronometro/gruppo/' + gid);
  try { return { key: await split(m, 'cifra', true), proof: await split(m, 'porta') }; } finally { m.fill(0); }
}

// --- Cifrare e decifrare. `where` = [tipo di campo, gid, uid...]: un testo spostato altrove non si apre piu'.
const caches = new WeakMap(); // chiave -> Map(testo cifrato -> promessa); sparisce insieme alla chiave
const aad = where => enc.encode(JSON.stringify(['tronometro/1', ...where]));
function remember(key, id, value) {
  let m = caches.get(key); if (!m) caches.set(key, m = new Map());
  m.set(id, value); if (m.size > 2000) m.delete(m.keys().next().value);
  return value;
}
const slot = (kind, where, sealed) => kind + JSON.stringify(where) + sealed;
async function seal(key, bytes, where) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const c = new Uint8Array(await subtle().encrypt({ name: 'AES-GCM', iv, additionalData: aad(where) }, key, bytes));
  const all = new Uint8Array(12 + c.length); all.set(iv); all.set(c, 12);
  return '1.' + toB64url(all);
}
const unseal = async (key, sealed, where) => { const all = fromB64(sealed.slice(2)); return new Uint8Array(await subtle().decrypt({ name: 'AES-GCM', iv: all.subarray(0, 12), additionalData: aad(where) }, key, all.subarray(12))); };
function open(kind, key, sealed, where, decode) {
  if (sealed === '') return Promise.resolve('');
  if (!key || typeof sealed !== 'string' || sealed.length > MAX_SEALED) return Promise.resolve(null);
  const id = slot(kind, where, sealed);
  return caches.get(key)?.get(id) ?? remember(key, id, (async () => {
    try {
      if (!/^1\.[A-Za-z0-9_-]{38,}$/.test(sealed)) return null;
      return decode(await unseal(key, sealed, where));
    } catch { return null; }
  })());
}
/** Testo vuoto resta vuoto. Gli altri sono allungati a blocchi di 64 byte: la lunghezza vera non si vede. */
export async function sealText(key, text, where) {
  if (!text) return '';
  const t = enc.encode(text), p = new Uint8Array(Math.ceil((t.length + 1) / BLOCK) * BLOCK); p.set(t); p[t.length] = 0x80;
  const s = await seal(key, p, where); remember(key, slot('t', where, s), Promise.resolve(text));
  return s;
}
/** Il testo, oppure null se non si apre (chiave sbagliata, spostato, rovinato). Non lancia mai. */
export const openText = (key, sealed, where) => open('t', key, sealed, where, b => { let n = b.length; while (n && !b[n - 1]) n--; return b[n - 1] === 0x80 ? dec.decode(b.subarray(0, n - 1)) : null; });
const isJpeg = b => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
/** Si cifrano i byte della foto, non il data URL: pesa un quarto in meno e in uscita puo' essere solo una JPEG. */
const jpegBytes = url => { const b = url.startsWith(JPEG) ? fromB64(url.slice(JPEG.length)) : []; if (!isJpeg(b)) throw new Error('Questa foto non va bene'); return b; };
/** Foto dei post: piu' grandi di quelle del profilo, quindi MAI nella memoria dei testi gia' aperti (riempirebbero la RAM). */
export const sealShot = async (key, url, where) => seal(key, jpegBytes(url), where);
export async function openShot(key, sealed, where) {
  if (!key || typeof sealed !== 'string' || sealed.length > 200100 || !/^1\.[A-Za-z0-9_-]{38,}$/.test(sealed)) return null;
  try { const b = await unseal(key, sealed, where); return isJpeg(b) ? JPEG + toB64(b) : null; } catch { return null; }
}
export async function sealPhoto(key, url, where) {
  if (!url) return '';
  const b = jpegBytes(url);
  const s = await seal(key, b, where); remember(key, slot('f', where, s), Promise.resolve(url));
  return s;
}
export const openPhoto = (key, sealed, where) => open('f', key, sealed, where, b => isJpeg(b) ? JPEG + toB64(b) : null);

// --- Portachiavi del telefono: CryptoKey NON estraibili in IndexedDB. Se IndexedDB non va, solo in memoria.
const spare = new Map();
let box;
function openBox() {
  return box ??= new Promise((ok, no) => {
    const r = indexedDB.open('tronometro-chiavi', 1), t = setTimeout(() => no(new Error('IndexedDB non risponde')), 5000);
    r.onupgradeneeded = () => r.result.createObjectStore('chiavi');
    r.onerror = () => { clearTimeout(t); no(r.error); };
    r.onsuccess = () => { clearTimeout(t); const d = r.result; d.onversionchange = () => { d.close(); box = null; }; d.onclose = () => { box = null; }; ok(d); };
  }).catch(e => { box = null; throw e; });
}
async function inBox(mode, fn) {
  const d = await openBox();
  return new Promise((ok, no) => { const t = d.transaction('chiavi', mode), r = fn(t.objectStore('chiavi')); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error); });
}
export const vault = {
  async get(id) { try { return await inBox('readonly', s => s.get(id)) ?? spare.get(id); } catch { return spare.get(id); } },
  async put(id, value) { spare.set(id, value); try { await inBox('readwrite', s => s.put(value, id)); } catch { /* resta in memoria: alla riapertura si rientra con la password */ } },
  /** Cancella tutte le chiavi che iniziano cosi'. */
  async drop(prefix) {
    for (const k of [...spare.keys()]) if (k.startsWith(prefix)) spare.delete(k);
    try { await inBox('readwrite', s => s.delete(IDBKeyRange.bound(prefix, prefix + '\uffff'))); } catch { /* niente da cancellare */ }
  },
};
