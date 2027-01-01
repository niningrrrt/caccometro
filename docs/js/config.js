// Collegamento al progetto Firebase. NON e' un segreto: dice solo quale progetto usare, i dati li proteggono firestore.rules.
// Con `null` l'app gira in modalita' prova (lo stesso aggiungendo ?demo all'indirizzo).
export const firebase = {
  apiKey: "AIzaSyCp_BlRuF-ivvB02oBx2_e-5IwbDwxoZT0",
  authDomain: "caccometro-d05de.firebaseapp.com",
  projectId: "caccometro-d05de",
  storageBucket: "caccometro-d05de.firebasestorage.app",
  messagingSenderId: "770073490634",
  appId: "1:770073490634:web:37fe3e7c7d3f51ad40f033"
};

export const VERSION = '4.2';

// Indirizzi ricavati da dove gira il sito (cartella docs/), cosi' valgono ovunque.
export const SITE_URL = new URL('../', import.meta.url).href;
export const APK_URL = new URL('Caccometro.apk', SITE_URL).href;
/** Dentro l'APK un link al sito resta nell'app e non scarica niente: questo invece si apre nel browser. */
export const APK_OUT = 'https://github.com/niningrrrt/caccometro/raw/main/docs/Caccometro.apk';
