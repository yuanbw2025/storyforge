<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="local-memory-workspace" class="project-doc-anchor" aria-hidden="true"></span><span id="area-di-lavoro-della-memoria-locale" class="project-doc-anchor" aria-hidden="true"></span>Area di lavoro della memoria locale {#本地记忆工作区}

## <span id="consentire-all-agente-di-usare-le-operazioni-native-del-progetto" class="project-doc-anchor" aria-hidden="true"></span>Consentire all’agente di usare le operazioni native del progetto {#让agent使用原生项目操作}

Per leggere capitoli, effettuare modifiche native, gestire proposte o ripristinare dati da una cartella, autorizza l’accesso all’area di lavoro corrente seguendo la [guida a MCP](/it/guides/local-agent-mcp). Le operazioni vengono eseguite nella finestra di StoryForge già aperta. Per modificare direttamente il file Markdown sincronizzato, segui la procedura sui file riportata sotto. Evita di sovrascrivere lo stesso capitolo con i due metodi in contemporanea e controlla il risultato salvato.

## <span id="a-safe-external-edit-example" class="project-doc-anchor" aria-hidden="true"></span><span id="esempio-di-modifica-esterna-sicura" class="project-doc-anchor" aria-hidden="true"></span>Esempio di modifica esterna sicura {#一次安全的外部修改示例}

Prima di chiedere a un agente locale di aiutarti a modificare un capitolo, esporta un backup completo, esegui una volta «Controlla la memoria e i file locali» e verifica che i contenuti del progetto siano stati scritti nella cartella selezionata. Chiedi all’agente di **modificare solo i file Markdown dei capitoli di quell’opera**, preservando i nomi dei file, l’identità dello spazio di lavoro, il manifesto e le prove di ripristino. Non consentirgli di apportare modifiche in blocco a `.storyforge`, al registro delle esecuzioni o agli hash.

Quando hai finito di apportare le modifiche, torna nell’app e controlla di nuovo. Se vedi modifiche locali, apri il confronto e verifica che si tratti del capitolo originale e dell’opera corretta. Esamina quindi la versione proposta e il piano d’impatto prima di accettare la proposta. Riapri il testo del capitolo per verificarlo. Se lo stesso capitolo è stato modificato sia nell’app sia sul disco, le due versioni sono in conflitto. Conserva prima entrambe le bozze, poi decidi consapevolmente quali contenuti scegliere o come conciliarli. Il fatto che «il file sul disco è più recente» non giustifica una sovrascrittura con un solo clic.

| Esito del controllo | Passaggio successivo |
| --- | --- |
| Modifiche solo nel progetto | Verifica le modifiche, poi conferma la scrittura su disco |
| Solo modifiche locali | Esamina la proposta e il piano d’impatto, poi adotta la proposta nel progetto |
| Modifiche in conflitto da entrambe le parti | Conserva entrambe le copie e decidi esplicitamente come conciliarle o quale versione tenere |
| File mancante o danneggiato | Controlla la cartella originale e la cronologia dei ripristini; non sincronizzare subito l’eliminazione |
| Nessun accesso alla cartella | Autorizza nuovamente l’accesso alla cartella originale, poi verifica le differenze |

La fine della verifica non significa che la sincronizzazione sia terminata. Il ciclo si conclude solo quando **è possibile rileggere i contenuti decisi in questo ciclo sia nel testo principale dell’applicazione sia nel file su disco**.


## <span id="identify-the-changed-side-before-synchronizing" class="project-doc-anchor" aria-hidden="true"></span><span id="prima-di-sincronizzare-individua-da-che-parte-e-avvenuta-la-modifica" class="project-doc-anchor" aria-hidden="true"></span>Prima di sincronizzare, individua da che parte è avvenuta la modifica {#同步前先分清哪一边发生变化}

1. Esporta prima un backup completo, poi collega la cartella locale del progetto. Quando il browser richiede l’autorizzazione, scegli la directory che appartiene effettivamente all’opera corrente. Non sovrascriverla con la cartella di un’altra opera.

2. Fai clic su «Controlla la memoria e i file locali». Verrà eseguito solo il controllo, senza chiamare automaticamente il modello. Esamina separatamente le modifiche al progetto, le modifiche locali, i conflitti tra le due, gli elementi mancanti e quelli danneggiati.

3. Le modifiche apportate nel progetto vengono scritte su disco solo dopo la tua conferma. Le modifiche ai file locali diventano prima proposte corredate da piani d’impatto; verificane l’ambito prima di adottarle nell’opera. In caso di conflitto, decidi esplicitamente quale versione prevale.

4. Al termine dell’operazione, esegui di nuovo il controllo e apri l’opera originale per verificarne il contenuto. Se l’autorizzazione è scaduta, rinnovala prima di procedere. Se il salvataggio è stato interrotto, usa prima l’opzione di ripristino. Non cercare di risolvere il problema modificando manualmente la versione o l’hash, né svuotando la directory.


## <span id="external-edits-and-interrupted-writes" class="project-doc-anchor" aria-hidden="true"></span><span id="modifiche-esterne-e-scritture-interrotte" class="project-doc-anchor" aria-hidden="true"></span>Modifiche esterne e scritture interrotte {#外部编辑与中断写入}

In Gestione dati, il contenuto effettivo del file viene verificato prima di esaminare o adottare un file esterno o di confermare la riscrittura su disco. Il fatto che le dimensioni e la data di modifica siano rimaste invariate non significa che il contenuto non sia cambiato. Quando prevale la versione del progetto, si conservano prima i byte originali della bozza su disco, poi si scrive la versione del progetto e la si rilegge per verificarla. Se un altro editor modifica il file contemporaneamente o se un’interruzione lascia una bozza parziale non vuota, il file e il suo collegamento originale vengono conservati. Prima si risolvono le differenze, senza forzare la sovrascrittura. Le operazioni che superano il limite di lettura di 64 MiB per file o di 256 MiB per ciclo vengono comunque rifiutate esplicitamente. In base a [#330](https://github.com/yuanbw2025/storyforge/pull/330).


Lo spazio di lavoro della memoria locale riproduce determinati contenuti dell’IndexedDB del browser in file leggibili sul disco rigido dell’utente. La copia può essere verificata e, entro i limiti di sicurezza, l’autore può modificare i contenuti supportati dal progetto o dal disco rigido.

## <span id="project-location" class="project-doc-anchor" aria-hidden="true"></span><span id="posizione-del-progetto" class="project-doc-anchor" aria-hidden="true"></span>Posizione del progetto {#项目位置}

- Quando crei un progetto puoi scegliere dove archiviarlo. In seguito, puoi collegare o cambiare la cartella oppure autorizzare di nuovo l’accesso in «Impostazioni → Area di lavoro per l’archiviazione dei progetti».
- La selezione di una cartella non comporta la scrittura immediata di file; è l’autore a verificare e confermare la sincronizzazione.
- Se non è collegata alcuna cartella, il progetto rimane utilizzabile nel database del browser.

Directory tipica:

```text
Il mio romanzo/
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

## <span id="routine-synchronization" class="project-doc-anchor" aria-hidden="true"></span><span id="sincronizzazione-ordinaria" class="project-doc-anchor" aria-hidden="true"></span>Sincronizzazione ordinaria {#日常同步}

1. Collega la cartella del progetto o autorizza nuovamente l’accesso.
2. Fai clic su «Verifica memoria e file locali». La verifica si limita a leggere i dati, analizzarli, calcolarne gli hash e controllare l’ambito e le dipendenze in locale. Non richiama il modello.
3. Esamina le modifiche al progetto, le modifiche locali, i conflitti tra le due parti e gli elementi mancanti, aggiuntivi o danneggiati.
4. L’autore conferma la scrittura su disco delle modifiche apportate al progetto. Dalle modifiche locali si ricavano prima proposte e un piano di impatto, poi l’autore ne conferma l’adozione.
5. In caso di conflitto, l’autore deve scegliere esplicitamente quale parte prevale. Conserva le evidenze necessarie al ripristino prima di sovrascrivere o eliminare elementi.

## <span id="editable-and-read-only-scope" class="project-doc-anchor" aria-hidden="true"></span><span id="cosa-e-modificabile-e-cosa-e-in-sola-lettura" class="project-doc-anchor" aria-hidden="true"></span>Cosa è modificabile e cosa è in sola lettura {#可编辑与只读范围}

Al momento puoi modificare direttamente le aree di lavoro, i mondi, le opere, il Markdown dei capitoli e i file `story-core.yaml` e `creative-rules.yaml` di ogni opera. La capsula di ripristino include i registri delle esecuzioni del framework, le proposte, le decisioni dell’autore, le sue accettazioni e le prove di verifica. I registri contabili e le ricevute ad alto rischio restano in sola lettura.

## <span id="recovery" class="project-doc-anchor" aria-hidden="true"></span><span id="ripristino" class="project-doc-anchor" aria-hidden="true"></span>Ripristino {#恢复}

- Se i dati del browser sono ancora presenti, autorizza di nuovo l’accesso alla directory originale. Controlla le differenze prima di sincronizzare.
- Se il database del browser è andato perso, puoi verificare identity, manifest, la capsula di ripristino e gli hash dei file dall’area di lavoro, quindi ricostruire i contenuti canonici e i riferimenti.
- Negli ambienti che non supportano File System Access API, usa l’esportazione e l’importazione dei pacchetti dell’area di lavoro.
- Prima di una migrazione o eliminazione importante, è comunque consigliabile conservare un backup JSON completo.

## <span id="privacy-and-cost" class="project-doc-anchor" aria-hidden="true"></span><span id="privacy-e-costi" class="project-doc-anchor" aria-hidden="true"></span>Privacy e costi {#隐私与费用}

La scansione dei file, il controllo delle differenze, la convalida della struttura, la pianificazione degli impatti, il calcolo degli hash, la sincronizzazione e il ripristino avvengono tutti in locale. Non richiedono chiamate al modello e quindi non consumano token IA. Il servizio del modello configurato dall’utente viene chiamato soltanto se l’autore avvia separatamente la generazione con IA, l’apprendimento dello stile di scrittura o la revisione semantica.

Al momento non sono inclusi la sincronizzazione cloud, la collaborazione tra più persone, i commit automatici di Git o l’hosting sui server di StoryForge.

## <span id="november-25-chapter-diverse-recall-and-source-checks" class="project-doc-anchor" aria-hidden="true"></span><span id="_25-novembre-richiamo-di-informazioni-tra-capitoli-e-verifica-delle-fonti" class="project-doc-anchor" aria-hidden="true"></span>25 novembre: richiamo di informazioni tra capitoli e verifica delle fonti {#_11月25日-跨章召回与来源校验}

Per la narrativa lunga, il recupero seleziona prima, a rotazione, i brani migliori dei capitoli con corrispondenze, poi riempie i posti rimanenti con altri brani degli stessi capitoli. Così un capitolo con molte corrispondenze non può occupare tutti i posti. A parità di punteggio effettivo, hanno la precedenza i capitoli successivi; il bonus di recenza non può superare una differenza reale di punteggio. I contenuti senza corrispondenze non entrano nei risultati per la sola recenza. Restano attivi i controlli sui capitoli in corso e futuri, sull’isolamento dei mondi e sulla scadenza delle fonti. Il recupero seleziona un insieme limitato di elementi a supporto; questo non significa che al modello venga inviato ogni volta l’intero testo originale. In base a #600/#601.

## <span id="november-19-automatic-local-retrieval-maintenance" class="project-doc-anchor" aria-hidden="true"></span><span id="_19-novembre-manutenzione-automatica-della-ricerca-locale" class="project-doc-anchor" aria-hidden="true"></span>19 novembre: manutenzione automatica della ricerca locale {#_11月19日-自动维护本机检索}

Quando legge il contesto di un’opera di narrativa lunga, il sistema completa e verifica i blocchi di parole chiave e i riassunti di capitoli e volumi in base all’opera corrente. Non occorre creare manualmente un indice. Il servizio vettoriale indipendente si trova nelle opzioni avanzate, compresse per impostazione predefinita. La richiesta corrente e i passaggi selezionati dalla cronologia vengono inviati solo dopo la sua attivazione. Se cambiano il testo, la fonte o le credenziali di connessione, i vecchi vettori non sono più validi. Questo non riscrive automaticamente il testo dell’autore né ricostruisce dall’opera corrente le fonti mancanti di un mondo congelato o di una sessione di gioco. Riferimento: [#478](https://github.com/yuanbw2025/storyforge/pull/478).
