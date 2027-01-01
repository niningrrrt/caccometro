# Caccometro: contratto tecnico

> Dalla 3.0 l'app usa solo account, gruppo, +1 e conteggi (una pagina: `home.js`, `ingresso.js`, `gruppo.js`). Foto, bio, commenti, voti e reazioni restano possibili nello store ma non hanno piu' schermate. I nomi interni `trono*` e i sali della cifratura NON vanno cambiati.
Contatore di cacche per un gruppo di amici. Settimana, mese, anno, sempre. Testi in italiano, simpatici ma asciutti, mai volgari.
Pubblico: ragazzi, telefono in verticale (360-430 px), usabile anche su schermo largo (colonna max 560 px).

## Pezzi
- `docs/` sito statico servito da GitHub Pages (sottocartella: SOLO percorsi relativi). JS a moduli ES, nessuna compilazione, nessuna libreria tranne Firebase da gstatic.
- `android/` APK: WebView che apre il sito. Gli aggiornamenti del sito arrivano senza reinstallare.
- Dati: Firebase (Auth email/password con email finta ricavata dal nome + Firestore). Se `js/config.js` ha `firebase = null` oppure l'URL ha `?demo`, si usa il magazzino demo in localStorage.

## Store (`js/store.js` esporta `store`; stessa API in store-demo.js e store-firebase.js)
```
await store.init()
store.mode                       'demo' | 'firebase'
store.subscribe(cb) -> stop      cb(state) subito e a ogni cambio
signUp(nome, password) signIn(nome, password) signOut() changePassword(vecchia, nuova) deleteAccount(password)
createGroup(nome) -> gid   joinGroup(codice)   leaveGroup()   renameGroup(nome)   removeMember(uid)   setLocked(bool)  (ultime tre: solo owner)
addLog({at, type, rating, comment, place, secs}) -> id   (subito visibile, anche offline: NON aspetta la rete)
updateLog(id, patch)   deleteLog(id)   react(id, emoji|null)
updateProfile({name, photo, color, bio, goal})
loadLogs({uid, before, limit}) -> [Log]   (storico, pagine)
```
`joinGroup` accetta spazi, trattini, minuscole e il link intero. `setLocked(true)` = gruppo chiuso: il codice non fa entrare nessuno. Password minima 8 caratteri.
Errori: `throw new Error("frase in italiano mostrabile all'utente")`.

state = `{ ready, uid, gid, group, members:{uid:Member}, years:{"uid_2027":YearDoc}, logs:[Log], online, pending }`
- `uid` null = non entrato. `gid` null = entrato ma senza gruppo. `logs` = ultimi 60 del gruppo, dal piu' recente. `years` = TUTTI gli anni di tutti i membri.
- Member `{uid, name, photo, color, bio, goal, joinedAt}`; photo = data URL JPEG (solo `data:image/jpeg;base64,`) 256px max 40 KB oppure ""; color = tinta 0-360 (numero); goal = obiettivo settimanale (0 = nessuno)
- Group `{gid, name, owner, createdAt, banned:[uid], locked, invite}`; invite = codice invito, 16 caratteri A-Z2-9 senza 0 O 1 I L: i primi 8 sono il gid, gli ultimi 8 il segreto. "" se su questo telefono manca la chiave. **Mostrare e condividere `invite`, mai metterlo in localStorage, log o parametri di URL** (nel link solo dopo `#`)
- Log `{id, uid, at, type, rating, comment, place, secs, reactions:{uid:emoji}}`; at = ms; type 0-7 scala di Bristol (0 = non detto); rating 0-5; comment max 280; place in "" casa scuola lavoro amici fuori viaggio natura; secs 0 = non cronometrata
- YearDoc `{uid, year, total, days:{"0131":n}, types:{"4":n}, hours:{"8":n}, places:{"casa":n}, secs, timed, ratingSum, rated}`; giorno e ora in orario LOCALE di chi registra. Le classifiche si calcolano SOLO da qui, mai da logs. Aggiornato nello stesso batch del log con increment.

Firestore: `users/{uid}` (gid, profilo; privato), `groups/{gid}`, `groups/{gid}/members/{uid}`, `groups/{gid}/years/{uid_anno}`, `groups/{gid}/logs/{id}`, `groups/{gid}/door/key` (prova d'ingresso, illeggibile).
Chi cambia gruppo si porta dietro profilo e YearDoc, non i log.

## Cifratura (`js/crypto.js`, spiegata in SICUREZZA.md)
- Cifrati con la chiave del gruppo: group.name, member.name/bio/photo, log.comment. In `users/`: name/bio/photo/secret con la custodia (chiave dalla password). Il resto e' in chiaro perche' serve a regole e increment.
- Formato `1.` + base64url(IV 12 byte, dati, sigillo). Dati associati = JSON di ["tronometro/1", campo, gid, uid o id]: cambiarli rende illeggibile tutto il passato. Vuoto resta vuoto.
- Le viste ricevono solo testo gia' decifrato e dati gia' ripuliti da `logic.js` (norm*). Un campo che non si apre diventa "Membro" o "".
- Portachiavi: IndexedDB `tronometro-chiavi`, CryptoKey non estraibili. Cambio password: campo `next` in `users/` con la copia nuova, finche' non e' finito.
- Scritture in fila (`inLine`): cifrare e' asincrono ma l'ordine dei tocchi resta. Mai cancellare il documento di un gruppo: resta un guscio chiuso.
- `logic.js`: `cleanCode(testo)`; `config.js`: `VERSION`. Demo: nessuna cifratura, invito `TRPPA234PRVA5678`.
- Dopo ogni modifica a store, crypto o regole: `docs/prove-sicurezza.html` e, solo in locale, `python prove/sicurezza/server.py` poi http://127.0.0.1:8132/prove/sicurezza/index.html (regole vere con un finto Firebase).

## Viste (`js/views/*.js`)
`export function mount(root, ctx)` -> `{update(state), destroy()}`; ctx = `{store, go(hash)}`. `update` arriva a ogni cambio: non deve perdere scroll, testo in scrittura o animazioni.
Rotte: `#home #classifica #diario #profilo`, `#persona/<uid>` (pagina con tasto indietro). `logsheet.js`: `openLogSheet(ctx, {log?, at?, secs?})`.

## UI comune (`js/ui.js`, `css/base.css`): USARLA, non riscriverla
Ogni vista ha il suo `css/<vista>.css` con classi dal prefisso proprio (`hm- cl- pe- di- pr- on- lo-`). Colori solo dalle variabili di base.css. Area di tocco minima 44 px. Niente innerHTML con testo degli utenti: `h()` mette testo sicuro.
Ponte Android, se esiste `window.TronoApp`: `share(testo)`, `vibrate(ms)`, `save(nome, mime, base64)`, `theme(coloreHex, scuro)`.
