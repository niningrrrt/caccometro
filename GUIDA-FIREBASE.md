# Accendere Firebase (5 minuti, gratis)

Firebase è il posto dove stanno i dati, così tu e i tuoi amici vedete gli stessi numeri.
Piano **Spark**: gratis, **senza carta**. Se ti chiede una carta, sei nel posto sbagliato: torna indietro.

## 1. Crea il progetto
1. Apri https://console.firebase.google.com ed entra con il tuo account Google.
2. Premi **Crea un progetto**. Nome: `caccometro`. Avanti.
3. Se propone **Google Analytics**, spegnilo. Crea e aspetta.

## 2. Accendi gli accessi
1. Nel menu a sinistra cerca **Authentication** e premi **Inizia**.
2. Scheda **Metodo di accesso** (Sign-in method): scegli **Email/Password**.
3. Accendi **solo il primo** interruttore e salva. L'app usa nome e password: l'email la inventa lei.

## 3. Crea il database
1. Nel menu cerca **Firestore Database** e premi **Crea database**.
2. Se chiede l'edizione: **Standard**.
3. Località: **eur3 (Europe)** o una `europe-west`. Dopo non si cambia più.
4. Scegli **modalità di produzione** e crea.

## 4. Incolla le regole
1. Sempre in Firestore, apri la scheda **Regole**.
2. Cancella tutto quello che c'è.
3. Apri il file `firestore.rules` del progetto, copia tutto, incolla.
4. Premi **Pubblica**. Senza questo passo l'app dice "controlla le regole".

## 5. Collega l'app
1. Premi l'ingranaggio in alto a sinistra, poi **Impostazioni progetto**.
2. In fondo, **Le tue app**: premi l'icona web `</>`.
3. Nome: `caccometro`. **Non** spuntare Firebase Hosting. Registra.
4. Compare un pezzo che inizia con `const firebaseConfig = {`. Copialo.
5. Apri `docs/js/config.js` e cambia `export const firebase = null;` così:

```js
export const firebase = {
  apiKey: "…",
  authDomain: "…",
  projectId: "…",
  storageBucket: "…",
  messagingSenderId: "…",
  appId: "…"
};
```

Oppure incolla quel pezzo nella chat con Claude e ci pensa lui.

**Non è un segreto**: questa configurazione dice solo dove sta il database; a proteggere i dati sono le regole del passo 4 e la cifratura sul telefono.

## Prova
Apri il sito, crea un account, crea un gruppo, premi il tasto. In Firestore, scheda **Dati**, deve comparire `groups`. Nomi e commenti devono essere sigle che iniziano con `1.`: vuol dire che la cifratura funziona.

## Da sapere
- Limiti gratis: 50.000 letture e 20.000 scritture al giorno. Per un gruppo di amici avanzano. Se finiscono, l'app riparte il giorno dopo.
- Password dimenticata: le email sono finte, quindi **non si recupera**. Sceglietene una di almeno 8 caratteri che ricordate.
- Chi ha il codice di 16 caratteri può entrare e leggere: mandalo solo agli amici. Chi viene tolto potrebbe rientrare con un account nuovo: in quel caso create un altro gruppo, i contatori vi seguono.
- Proteggi il tuo account Google e GitHub con la **verifica in due passaggi**: chi ci entra può cambiare app e regole.
- Se cambiano le regole nel progetto, ripeti il passo 4. Cosa è cifrato e cosa no: [SICUREZZA.md](SICUREZZA.md).
- Per vedere i dati finti anche dopo, aggiungi `?demo` all'indirizzo.
