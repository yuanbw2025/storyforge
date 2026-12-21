# Area di lavoro della memoria locale: uso, ripristino e privacy

> Stato attuale: ✅ Completato nelle PR #66 e #71 e integrato in `main`. Questa guida descrive le funzionalità attualmente supportate, non una proposta per il futuro.

L’area di lavoro della memoria locale riproduce i contenuti definiti nell’IndexedDB del browser sotto forma di file leggibili sul disco rigido dell’utente. È una copia verificabile del database, non un backup passivo: l’autore può apportare modifiche nel progetto oppure modificare sul disco i file supportati. In entrambe le direzioni, l’autore deve tornare a «Gestione dati» per avviare manualmente la verifica e confermare le modifiche.

## Posizione del progetto

- Quando crei un progetto, puoi scegliere subito la «Posizione di archiviazione del progetto». La cartella selezionata è la directory radice locale del progetto. Se scegli, per esempio,
  `D:\StoryForge\我的小说\`, i contenuti leggibili del progetto, la sua memoria e le evidenze di ripristino si trovano tutti in quella cartella.
- Puoi anche creare prima il progetto e poi andare in «Impostazioni → Area di archiviazione del progetto» per scegliere o cambiare cartella su un’unità locale. La posizione si gestisce esclusivamente dalle impostazioni.
  «Gestione dati» serve solo per la verifica, la sincronizzazione e il ripristino.
- Le regole di sicurezza del browser richiedono che l’autore confermi l’autorizzazione alla prima selezione, al cambio di posizione o quando l’autorizzazione non è più valida. Il browser non espone alla pagina web il percorso completo, lettera dell’unità inclusa.
  Le impostazioni mostrano quindi il nome della cartella, mentre la finestra di selezione del sistema mostra la posizione effettiva.
- Scegliere o cambiare posizione salva solo il riferimento di autorizzazione. Il numero di scritture su file rimane pari a 0. La vecchia cartella non viene eliminata. Verifica le differenze in «Gestione dati» e conferma.
  Solo allora verrà creata un’immagine del progetto corrente nella nuova posizione.
- Se non selezioni una cartella, puoi comunque usare il progetto, che però esiste solo nel database del browser corrente. Nelle impostazioni compare chiaramente «Cartella del progetto non ancora impostata».

Ecco un esempio tipico di directory radice di un progetto:

```text
我的小说/
├─ storyforge.workspace.json
├─ worlds/
├─ works/
│  └─ <WORK-CODE>/
│     ├─ chapters/
│     └─ memory/
│        ├─ story-core.yaml
│        └─ creative-rules.yaml
└─ .storyforge/
   ├─ manifest.json
   ├─ recovery/
   ├─ runs/
   ├─ history/
   └─ trash/
```

## Uso quotidiano

1. Scegli la cartella del progetto al momento della creazione o imposta la posizione in «Impostazioni → Spazio di lavoro per l’archiviazione dei progetti». Né il collegamento né il rinnovo dell’autorizzazione scrivono file.
2. Fai clic su «Controlla la memoria e i file locali». Il sistema si limita a leggere e analizzare i dati, calcolare gli hash e verificare l’ambito e le dipendenze, tutto in locale. Non chiama alcun modello e non modifica nessuno dei due lati.
3. Esamina le categorie e l’impatto: modifiche nel progetto, modifiche locali, modifiche coincidenti su entrambi i lati, conflitti tra i due lati ed elementi mancanti, aggiuntivi o danneggiati.
4. Per le modifiche al progetto, seleziona «Conferma la scrittura delle modifiche al progetto». Per le modifiche locali, prepara prima le proposte di modifica dei campi e un piano d’impatto, poi seleziona «Conferma l’adozione delle modifiche locali».
5. In caso di conflitto, scegli esplicitamente la versione del progetto o quella locale. I vecchi file vengono prima collocati in `.storyforge/history`. I capitoli mancanti vengono eliminati solo dopo una conferma esplicita e, prima dell’eliminazione, vengono copiati in `.storyforge/trash`.

Si possono modificare direttamente i file degli spazi di lavoro, dei mondi e delle opere, i file Markdown dei capitoli e i due file semantici in cinese di ciascuna opera:

- `works/<WORK-CODE>/memory/story-core.yaml`: storia in una frase, concetto della storia, temi, conflitto centrale, schema della trama, trama principale e trame secondarie;
- `works/<WORK-CODE>/memory/creative-rules.yaml`: stile di scrittura, punto di vista narrativo, tono e atmosfera, divieti, regole di coerenza e requisiti speciali.

Questi file YAML non espongono ID numerici locali, marcature temporali o ID di riferimento. Le modifiche esterne diventano prima proposte per i campi registrati; l’autore può accettarle solo dopo i controlli sul CAS, sull’ambito dell’opera e sul piano d’impatto.
Se mancano il nucleo narrativo o le regole creative, i file possono essere ripristinati solo dal progetto. L’azione «Elimina capitolo» non consente di cancellare il significato canonico.
Gli altri dati confermati del progetto, insieme alle esecuzioni del framework, alle proposte, alle decisioni dell’autore e alle prove di accettazione e verifica, confluiscono in una capsula di ripristino di sola lettura.
Le modifiche alle prove di sola lettura vengono isolate e non possono essere riscritte nel progetto. I blocchi di recupero ricostruibili, lo stato temporaneo delle importazioni, le statistiche e gli handle locali non vengono trattati come memoria a lungo termine.

## Framework di esecuzione e coerenza a lungo termine

Nei flussi di lavoro formali con l’IA, Harness continua a registrare le versioni dei dati in ingresso, le proposte, le decisioni dell’autore, le adozioni e le verifiche. Quando un’esecuzione riesce, fallisce o viene annullata,
Harness aggiunge una voce esplicita di chiusura della memoria nella stessa transazione del database del browser: `settled` se l’esecuzione riesce e sono avvenute tutte le adozioni richieste, oppure `incomplete` se fallisce, viene annullata o manca un’adozione richiesta.
Questo passaggio scrive solo nel registro locale degli eventi e contrassegna lo spazio di lavoro come dirty; non scrive su disco senza un intervento dell’autore.
L’indice della memoria conserva solo i riferimenti al registro originale e ai record formali, senza copiarne il contenuto. Nessuna proposta entra nel canone senza la conferma dell’autore.
Solo dopo che l’autore ha completato la sincronizzazione manuale, l’indice dello spazio di lavoro mostra come clean lo stato attuale su disco.

Il contesto di generazione consulta in via prioritaria i fatti confermati, ciò che sanno i personaggi, gli stati, gli oggetti, le cronologie e le dipendenze. La ricerca locale per parole chiave nel testo integrale fornisce solo riscontri con un rimando alla fonte. Per impostazione predefinita, gli embedding non sono usati nei registri di memoria e non possono mai stabilire cosa costituisca un fatto. La revisione semantica generativa richiede un’autorizzazione distinta da parte dell’autore e deve avvenire nell’ambito di un’esecuzione fatturabile del Harness.

Anche Fast Guard / Deep Audit nella pagina di revisione del capitolo sono esecuzioni standard e persistenti dell’infrastruttura di esecuzione: ogni clic effettua al massimo una chiamata al modello. I report valgono solo come possibili elementi di prova e non modificano automaticamente il testo del capitolo. Quando il testo cambia, i report precedenti e gli eventi storici restano disponibili, ma l’attestazione corrente dello stato finale viene contrassegnata esplicitamente come stale. Un nuovo audit crea un record distinto senza sovrascrivere le prove precedenti.

## Ripristino

- I dati del browser sono ancora presenti: seleziona di nuovo la cartella originale, esegui prima il controllo e poi gestisci i risultati per categoria.
- Il database del browser è andato perso: seleziona «Ripristina i dati del browser dall’area di lavoro». StoryForge verifica prima l’identità dell’area di lavoro, il manifest, la capsula di ripristino e l’hash di ogni file, quindi crea il progetto e rimappa i riferimenti numerici. Se il ripristino non riesce, annulla la creazione del nuovo progetto.
- Se durante il ripristino una ricevuta con stato completed di una precedente esecuzione del framework è associata a una chiave primaria numerica del database originale del browser, StoryForge conserva tutti gli eventi e le proposte, aggiunge esplicitamente lo stato
  «Da riesaminare» e ricostruisce la capsula di ripristino e l’indice della memoria. I vecchi file vengono prima spostati in `.storyforge/history` e la pagina mostra quanti elementi sono interessati.
- Il browser non supporta la File System Access API: esporta o importa un pacchetto dell’area di lavoro con verifica di integrità integrata.
- La sincronizzazione si interrompe o l’autorizzazione viene revocata: concedi di nuovo l’accesso, quindi ripeti il controllo. Una transazione in stato pending completa solo la scrittura dei file rimasti, senza ripetere le chiamate al modello né applicare di nuovo al database gli elementi adottati.
- Si consiglia comunque di conservare un backup JSON completo separato prima di una migrazione importante o di un’eliminazione. JSON, cartelle e pacchetti dell’area di lavoro sono opzioni di ripristino complementari.

## Privacy, costi e limiti

- La lettura delle cartelle, il controllo delle differenze, la convalida della struttura, la pianificazione degli impatti, il calcolo degli hash e la sincronizzazione avvengono interamente in locale. Non viene caricato alcun contenuto e non viene effettuata alcuna chiamata al modello, quindi non si consumano token IA dell’utente.
- Il contesto registrato viene inviato al servizio del modello configurato dall’utente e conteggiato nel consumo di token solo se l’autore avvia separatamente una generazione con IA, l’apprendimento dello stile di scrittura o una verifica semantica.
- Fast Guard / Deep Audit comportano costi solo quando l’autore fa clic per avviarli, con al massimo una chiamata per esecuzione. Se viene rilevato un problema, non partono altre chiamate al modello e la bozza non viene modificata automaticamente.
- La scansione dell’area di lavoro ha un limite di 64 MiB per file e di 256 MiB complessivi per scansione o pacchetto dell’area di lavoro. I file che superano il limite vengono isolati senza leggerne il contenuto.
- Anche se le dimensioni e la data di modifica non sono cambiate, ogni controllo eseguibile legge i byte effettivi entro il budget. Il sistema distingue le modifiche al progetto da quelle ai file in base al loro significato e vincola la conferma corrente all’hash SHA-256 dei byte originali. Prima di scrivere salva una copia inalterata nella cronologia (compreso il BOM UTF-8) e ricontrolla il contenuto su disco prima e dopo aver predisposto la scrittura. Se rileva un’ulteriore modifica al file da parte dell’autore, la scrittura viene interrotta e occorre ripetere il controllo e la conferma.
- Non sono inclusi la sincronizzazione nel cloud, la collaborazione tra più utenti, i commit Git automatici o l’hosting lato server.

## Disattivazione e ripristino

Puoi «Disattivare» l’area di lavoro della memoria in qualsiasi momento dalla pagina di gestione dei dati. Quando è disattivata, le directory esistenti non vengono lette, verificate, ripristinate né riscritte; IndexedDB, il JSON completo, l’esportazione del testo principale e le istantanee JSON manuali restano disponibili. La riattivazione non avvia alcuna sincronizzazione automatica; l’autore deve comunque effettuare un controllo manuale. Il rollback di un rilascio chiude soltanto il nuovo punto d’accesso e non elimina le directory esistenti, il registro delle esecuzioni, i contenuti ufficiali o le evidenze di ripristino.
