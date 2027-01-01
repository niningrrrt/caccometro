// Finche' qui c'e' `null` l'app gira in modalita' prova, con dati finti salvati solo sul telefono.
// Per farla funzionare davvero (vedi GUIDA-FIREBASE.md) metti al posto di null le righe che ti da' Firebase:
// export const firebase = {
//   apiKey: "...",
//   authDomain: "...",
//   projectId: "...",
//   storageBucket: "...",
//   messagingSenderId: "...",
//   appId: "..."
// };
export const firebase = null;

export const VERSION = '2.0';

// Indirizzi ricavati da dove gira il sito (cartella docs/), cosi' valgono ovunque.
export const SITE_URL = new URL('../', import.meta.url).href;
export const APK_URL = new URL('Tronometro.apk', SITE_URL).href;
