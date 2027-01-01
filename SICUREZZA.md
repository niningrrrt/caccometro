# Sicurezza: cosa protegge Caccometro e cosa no

## In breve
- Nomi, foto, banner, descrizione, status, aspetto del profilo, achievement presi, racconti, tag, potenza, consistenza, "con chi" e nome del gruppo vengono cifrati **sul telefono** (AES-GCM 256) prima di partire. Nel database Firebase ci sono solo sigle illeggibili.
- Firebase non riceve mai la tua password, né la chiave del gruppo.
- I numeri invece **restano leggibili** per chi gestisce il database: vedi sotto.

## Le chiavi
| Cosa | Da dove viene | Dove sta |
|---|---|---|
| Codice invito, 16 caratteri | casuale | primi 8 = indirizzo pubblico del gruppo; ultimi 8 = segreto, mai inviato in chiaro. Nel link sta dopo `#`, parte che il browser non manda ai siti |
| Chiave del gruppo | segreto, 600.000 giri di PBKDF2-SHA256, poi HKDF | telefoni dei membri |
| Prova d'ingresso | stesso calcolo, etichetta diversa | database, in un documento che nessun utente può leggere; i membri ne hanno copia nel proprio |
| Password per Firebase | password, 600.000 giri, poi HKDF "accesso" | Firebase riceve solo questo derivato |
| Custodia | password, 600.000 giri, poi HKDF "custodia" | solo sul telefono, non estraibile; apre il tuo documento privato e il segreto del gruppo |

Ogni testo usa un numero casuale nuovo (IV) ed è legato al suo posto: copiato in un altro campo, log o gruppo non si apre.

## Cosa resta leggibile nel database
- Orari, fuso, tipo (sette gradi, ricavato dalla consistenza), luogo, durata, reazioni, conteggi, voti ricevuti e da chi, foto vera o falsa, foto nascosta, se c'è una foto, chi è l'admin, obiettivo e colore del profilo.
- Chi sta in quale gruppo, chi è il capo, chi è escluso, quando è entrato: con identificativi casuali, non con i nomi.
- Se un testo c'è o è vuoto, e la sua lunghezza a blocchi di 64 byte. Quanto pesa la foto.
- L'indirizzo finto di accesso è un hash lento del nome: un nome comune si può comunque indovinare provando.
- Google vede anche indirizzi IP e orari di accesso, come ogni servizio.

Questi dati servono in chiaro alle regole e ai contatori, che si sommano sul server. Li leggono i membri del gruppo, chi amministra il progetto Firebase e Google. Nessun altro.

**Messaggi vivi:** il database segna chi sta scrivendo un racconto o ha l'app aperta da qualche minuto, e quando. L'app mostra solo "qualcuno", ma un membro che sa programmare potrebbe vedere chi. Dal Profilo si spegne con "Fatti sentire".

## Cosa impediscono le regole (`firestore.rules`)
- Leggere gruppi altrui o l'elenco dei gruppi; leggere il documento privato di un altro.
- Entrare senza il segreto, anche conoscendo il gid; entrare se il gruppo è chiuso o se si è stati esclusi.
- Prendersi il gruppo mentre il capo c'è, falsificare la data di ingresso, toccare log, contatori o profilo di altri.
- Votare due volte, votare la propria, votare per un altro. Dire "vera" o "falsa" senza essere l'admin (o il capo, se l'admin manca o la foto è sua).
- Cambiare una foto già verificata tenendosi la verifica: togliendola si azzera.
- Aprire una foto nascosta, tranne autore, admin e capo. Aprire le foto di altri gruppi.
- Ricreare un gruppo morto per leggerne i resti. Scrivere nomi, bio e commenti non cifrati.
L'app inoltre ricontrolla tutto ciò che arriva: tipi, limiti, foto solo JPEG, identificativi pericolosi scartati.

## Limiti onesti
- **Le foto:** la regola "solo la tazza, mai persone" la ricorda l'app, non la può controllare. Chi vede una foto può farne uno screenshot. Posizione e dati nascosti nel file vengono tolti prima dell'invio.
- Mentre scatti, il racconto a metà resta in chiaro su questo telefono (serve se Android chiude l'app). Appena torni viene cancellato.
- Una foto nascosta dall'admin resta sul telefono di chi l'aveva già aperta, finché non chiude l'app o svuota i dati.
- L'immagine del Bwrapped da condividere non è cifrata: contiene i tuoi numeri e il nome del tuo poop bro.
- **Il codice invito è la chiave di casa.** Chi lo ha entra e legge. Non metterlo in posti pubblici. Il capo può chiudere il gruppo.
- Il segreto ha circa 40 bit. Chi ha il gid e un account, o una copia del database, può provare i segreti sul proprio computer: stima di circa un anno con una scheda grafica potente, molto meno con tante. Va bene per degli amici, non per segreti di stato.
- Una password debole si può tentare allo stesso modo da chi ha il database: usatene una lunga.
- **Espulsi:** non leggono e non rientrano con quell'account. Ma conoscono il codice: con un account nuovo entrano, se il gruppo è aperto. Rimedio: gruppo chiuso, oppure gruppo nuovo.
- Se il capo non c'è più, un membro qualunque può prendere il suo posto.
- Chi controlla il sito (account GitHub) o il progetto (account Google) può cambiare codice e regole: lì serve la **verifica in due passaggi**.
- Un telefono sbloccato in mano ad altri mostra tutto. Le chiavi non si possono esportare, ma l'app aperta le usa.
- Scritture a raffica: senza server non si possono fermare. Chi si crea un account può consumare la quota gratuita del giorno; non legge niente e non costa soldi, ma l'app si ferma fino al giorno dopo.
- Un membro può gonfiare i **propri** numeri, e quindi anche i propri achievement: li calcola il suo telefono.
- Password dimenticata = account perso: nessuno può recuperarla.
- "Elimina account" toglie profilo, racconti, foto e contatori. Restano voti e reazioni lasciati ai racconti di altri e l'identificativo casuale nell'elenco esclusi.

## Chiave web di Firebase
Non è un segreto: dice solo quale progetto usare. Si potrebbe limitare al dominio del sito, ma la documentazione di Firebase non garantisce che Auth e Firestore continuino a funzionare così dentro l'app Android, e non è stato provato. Per questo **non** è nella guida.

## Prove
Apri `prove-sicurezza.html` sul sito: controlla la cifratura sul tuo telefono.
