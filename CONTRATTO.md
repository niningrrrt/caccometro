# Caccometro: contratto tecnico

> Dalla 4.1: tre pagine con barra in basso, Conta (`home.js`), Bacheca (`bacheca.js`) e Profilo (`profilo.js`), piu' il foglio Gruppo. Il +1 conta subito, il racconto e' facoltativo. `goal`, `rating` e reazioni restano nello store senza schermate. I nomi interni `trono*` e i sali della cifratura NON vanno cambiati.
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
updateLog(id, patch)   deleteLog(id)   react(id, emoji|null)      patch: anche power, cons, tags, pals, shot (data URL JPEG, '' = togli)
vote(id, 1-10|null)   check(id, 1 vera|2 falsa|0)   hidePhoto(id, bool)   setAdmin(uid|'')  (solo capo)
loadShot(id) -> data URL o null   loadPosts({before, limit}) -> [Log]   loadYear(anno) -> [Log] dei post
updateProfile({name, photo, color, bio, goal, look, banner})   banner = data URL JPEG   loadBanner(uid) -> data URL o null
vibe(1 sto scrivendo | 2 sono qui da un po') -> bool   silenzioso: se non va, pazienza
loadMine() -> [Log] i miei racconti di sempre   saveMedals({got, pin}) -> bool   silenzioso: false = riprova piu' tardi
loadLogs({uid, before, limit}) -> [Log]   (storico, pagine)
```
`joinGroup` accetta spazi, trattini, minuscole e il link intero. `setLocked(true)` = gruppo chiuso: il codice non fa entrare nessuno. Password minima 8 caratteri.
Errori: `throw new Error("frase in italiano mostrabile all'utente")`.

state = `{ ready, uid, gid, group, members:{uid:Member}, years:{"uid_2027":YearDoc}, logs:[Log], posts:[Log], vibes:[{uid, k, at}], online, pending }`
- `uid` null = non entrato. `gid` null = entrato ma senza gruppo. `logs` = ultimi 40 del gruppo, dal piu' recente. `posts` = solo i racconti, da lunedi' della settimana scorsa, massimo 100, ordinati per `p`. `years` = TUTTI gli anni di tutti i membri.
- Member `{uid, name, photo, color, bio, goal, joinedAt, look, medals}`; medals = `{got: {id: giorni dal 1970}, pin: [fino a 3 id]}`; look = `{frame, fx, name, banner, bt, dot 0-3, se emoji, st testo, su scadenza ms, hush}` (elenchi in `effetti.js`; id sconosciuto = nessuno stile). Status da leggere SOLO con `statusOf(m)`, che guarda la scadenza; photo = data URL JPEG (solo `data:image/jpeg;base64,`) 256px max 40 KB oppure ""; color = tinta 0-360 (numero); goal = obiettivo settimanale (0 = nessuno)
- Group `{gid, name, owner, admin, createdAt, banned:[uid], locked, invite}`; invite = codice invito, 16 caratteri A-Z2-9 senza 0 O 1 I L: i primi 8 sono il gid, gli ultimi 8 il segreto. "" se su questo telefono manca la chiave. **Mostrare e condividere `invite`, mai metterlo in localStorage, log o parametri di URL** (nel link solo dopo `#`)
- Log `{id, uid, at, type, rating, comment, place, secs, reactions:{uid:emoji}}`; at = ms; type 0-7 scala di Bristol (0 = non detto); rating 0-5; comment max 280; place in "" casa scuola lavoro amici fuori viaggio natura; secs 0 = non cronometrata
- Un **post** e' un Log che racconta qualcosa. In piu' ha: `power` e `cons` 1-100 (0 = non detto; cons 1 liquida, 100 dura, e decide `type`), `tags` (max 8, minuscoli, 24 caratteri), `pals` [uid], `photo` bool, `p` = ms di pubblicazione (non cambia mai piu'), `votes` {uid:1-10}, `check` 0|1 vera|2 falsa, `hide` bool. Le `check` 2 sono fuori da premi e Bwrapped.
- Sul server power, cons, tags e pals stanno insieme nel campo cifrato `more`. Un +1 senza racconto NON scrive campi nuovi: funziona anche con le regole della 3.1.
- Admin: uid scelto dal capo, "" = ci pensa il capo. Verifica le foto degli altri, mai le sue (quelle le verifica il capo).
- YearDoc `{uid, year, total, days:{"0131":n}, types:{"4":n}, hours:{"8":n}, places:{"casa":n}, secs, timed, ratingSum, rated}`; giorno e ora in orario LOCALE di chi registra. Le classifiche si calcolano SOLO da qui, mai da logs. Aggiornato nello stesso batch del log con increment.

Firestore: `users/{uid}` (gid, profilo; privato), `groups/{gid}`, `groups/{gid}/members/{uid}`, `groups/{gid}/years/{uid_anno}`, `groups/{gid}/logs/{id}`, `groups/{gid}/photos/{id del log}` ({uid, data cifrata}), `groups/{gid}/banners/{uid}` ({t, data cifrata}), `groups/{gid}/vibes/{uid}` ({k, at}), `groups/{gid}/door/key` (prova d'ingresso, illeggibile).
Chi cambia gruppo si porta dietro profilo e YearDoc, non i log.

## Cifratura (`js/crypto.js`, spiegata in SICUREZZA.md)
- Cifrati con la chiave del gruppo: group.name, member.name/bio/photo/look/medals/banner, log.comment, log.more, log.foto. In `users/`: name/bio/photo/look/medals/secret con la custodia (chiave dalla password). Il resto e' in chiaro perche' serve a regole e increment.
- Formato `1.` + base64url(IV 12 byte, dati, sigillo). Dati associati = JSON di ["tronometro/1", campo, gid, uid o id]: cambiarli rende illeggibile tutto il passato. Vuoto resta vuoto.
- Le viste ricevono solo testo gia' decifrato e dati gia' ripuliti da `logic.js` (norm*). Un campo che non si apre diventa "Membro" o "".
- Portachiavi: IndexedDB `tronometro-chiavi`, CryptoKey non estraibili. Cambio password: campo `next` in `users/` con la copia nuova, finche' non e' finito.
- Scritture in fila (`inLine`): cifrare e' asincrono ma l'ordine dei tocchi resta. Mai cancellare il documento di un gruppo: resta un guscio chiuso.
- `logic.js`: `cleanCode(testo)`; `config.js`: `VERSION`. Demo: nessuna cifratura, invito `TRPPA234PRVA5678`.
- Dopo ogni modifica a store, crypto o regole: `docs/prove-sicurezza.html` e, solo in locale, `python prove/sicurezza/server.py` poi http://127.0.0.1:8132/prove/sicurezza/index.html (regole vere con un finto Firebase).

## Foto e quote (piano Spark: 50.000 letture e 20.000 scritture al giorno, 1 GiB)
- Foto: ridisegnata sul telefono (lato 1000 px, circa 80 KB, niente posizione), cifrata, in un documento a parte. 1 GiB = circa 9.000 foto. Non si sostituisce: si toglie (la verifica si azzera) e si rimette.
- Si scarica solo toccandola: circa 3 letture, la seconda volta dalla copia locale.
- Aprire l'app costa fino a circa 150 letture. Bwrapped: una lettura per ogni post dell'anno del gruppo, poi copia locale.

- Messaggi vivi: una scrittura per segnale, al massimo 12 al giorno a persona e uno ogni 4 minuti (regole); costa una lettura a chi ha l'app aperta in quel momento, una in piu' a ogni apertura. Dieci persone: meno di 120 scritture al giorno.
- Foto profilo sta nel documento del membro (256 px, massimo 24 KB): si scarica con la lista. Il banner (900x360, massimo 54 KB) no: 2 letture quando si apre un profilo.

## Scatto dall'app (`foto.js`)
- `photoButtons({pick, done, front})`: "Scatta" (`capture`) e "Galleria"; col mouse un tasto solo. APK prima della 4.1 (manca `TronoApp.versione`): "Scatta" propone una volta l'aggiornamento, poi resta Galleria; il link fisso sta nel foglio Gruppo.
- APK 4.1 (versionCode 4): apre l'app fotocamera di sistema, nessun permesso nuovo; lo scatto passa da `Scatti.kt` (cartella privata, mai in galleria). Ponte nuovo: `versione()`, `fotoPersa()` -> base64 o "".
- Bozza `trono-bozza` in localStorage: esiste solo mentre la fotocamera e' aperta; se Android chiude l'app, `resume()` in `app.js` riapre il racconto con testo e foto.

## Achievement (`achievement.js` conti puri, `vetrina.js` schermate e avvisi)
- 43 voci in `LIST`. Un `id` non si cambia e non si riusa mai: sta nei dati salvati. Aggiungerne e' libero (massimo 80 salvati, solo lettere minuscole). I nomi "Super smerdato", "Gassy Boy" e "How did we get here?" li ha scelti l'utente.
- I numeri escono da `years`; foto, voti, tag e amici da `posts` piu' `loadMine()`. Foto false (`check` 2) o oscurate non valgono. Cio' che riguarda i racconti degli altri (voti dati, tag ricevuti) si vede solo nelle due settimane in ascolto.
- "Gassy Boy" vuole due giorni interi vuoti, "How did we get here?" una settimana intera, finita e dopo la prima cacca: se no scattano a chi e' appena entrato.
- Presi = per sempre: `mergeMedals` unisce profilo privato e membro e tiene la data piu' vecchia. La data e' quella in cui l'app se n'e' accorta. Ognuno calcola e scrive solo i propri; chi ha una versione vecchia non ne mostra.
- Costo: una scrittura doppia quando se ne sblocca uno. `loadMine` legge una volta al mese per telefono tutte le mie registrazioni, poi usa la copia locale (`storia|gid|uid` in localStorage, solo numeri).
- L'avviso aspetta che i fogli siano chiusi: un +1 annullato subito non sblocca niente.

## Messaggi vivi (`vivi.js`)
Frasi in `LINES`, ritmo in `PACE`. Mai nei primi 20 secondi, mai due in 6 minuti, mai sopra un foglio aperto o un avviso. Nascono da: +1 di un altro (nessuna scrittura in piu'), foglio del racconto aperto da 8 secondi (`trono-scrive`, k 1), app aperta da 4 minuti (k 2, una volta per apertura), app aperta da 7 minuti (solo per me, niente rete).

## Viste
`export function mount(root, {store, refresh})` -> `{update(state), destroy()}`. `update` arriva a ogni cambio: non deve perdere scroll, testo in scrittura o animazioni.
- `app.js` barra e campanella; `post.js` foglio del racconto; `foto.js` scelta e riduzione; `novita.js` avvisi; `social.js` tag, parole, punteggi, settimana (solo conti).
- `bwrapped-dati.js` conti (puri, provati in prove-stats), `bwrapped.js` schermate, `bwrapped-carta.js` immagine da condividere. Esce alle 23:00 UTC del 31/12 (`releaseAt`), la scheda in home resta tutto gennaio, poi si riapre dal foglio Gruppo.
- Avvisi: solo ad app aperta. Cosa ho gia' visto sta in localStorage `trono-visto` (numeri, niente testi).

## UI comune (`js/ui.js`, `css/base.css`): USARLA, non riscriverla
`css/app.css` per contatore, gruppo e ingresso; `css/social.css` per bacheca, racconto e Bwrapped; `css/profilo.css` per facce, cornici, scheda ed effetti; `css/achievement.css` per gettoni ed elenco (animati solo con `avatar(m, n, {live: true})`, fermi negli elenchi e con `prefers-reduced-motion`). Colori solo dalle variabili di base.css. Area di tocco minima 44 px. Niente innerHTML con testo degli utenti: `h()` mette testo sicuro.
Ponte Android, se esiste `window.TronoApp`: `share(testo)`, `vibrate(ms)`, `save(nome, mime, base64)`, `theme(coloreHex, scuro)`.
