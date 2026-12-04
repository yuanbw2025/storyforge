<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="current-capabilities-and-maturity" class="project-doc-anchor" aria-hidden="true"></span><span id="funzionalita-e-maturita-attuali-del-prodotto" class="project-doc-anchor" aria-hidden="true"></span>Funzionalità e maturità attuali del prodotto {#当前产品能力与成熟度}

## <span id="choose-an-entry-using-current-status" class="project-doc-anchor" aria-hidden="true"></span><span id="come-scegliere-da-dove-iniziare-adesso" class="project-doc-anchor" aria-hidden="true"></span>Come scegliere da dove iniziare adesso {#当前怎么选入口}

Riferimento per la verifica: 2026-12-02, ramo principale `b3676f7b`; lo stato è stato verificato rispetto al [catalogo prodotti attuale](https://github.com/yuanbw2025/storyforge/blob/b3676f7bcbf882d390f6813717a0c715484be677/src/lib/product/product-catalog.ts). Consulta prima la tabella dei prodotti qui sotto, poi segui i [tutorial per attività](/it/guides/tutorials) per passare alla pratica.

Il catalogo indica come pubblicati Narrativa lunga, Narrativa breve, Sceneggiatura, Fumetto, Fumetto animato e il Motore dei mondi. I prodotti a nodi e quelli interattivi sono in anteprima; gli esperimenti del marketplace sono nascosti per impostazione predefinita. In AVG, verifica separatamente se lo storico delle risorse multimediali è consultabile, se l’assemblaggio manuale è disponibile e quali pulsanti di produzione sono effettivamente attivi. La presenza di un pannello non indica che gli esperimenti di produzione di immagini, doppiaggio o suoni siano abilitati. Anche l’accesso con un account della community e l’invio di contributi sono separati dai plugin sperimentali e dal marketplace commerciale.


## <span id="examples-are-not-general-purpose-capability" class="project-doc-anchor" aria-hidden="true"></span><span id="considerare-separatamente-gli-esempi-e-le-funzionalita-generali" class="project-doc-anchor" aria-hidden="true"></span>Considerare separatamente gli esempi e le funzionalità generali {#示例与通用能力分开看}

[Porto della nebbia: Le campane della marea perduta](/it/guides/examples) è un’opera pronta da giocare che non richiede un’API e offre meccaniche da avventura testuale e da AVG. Si può giocare dall’inizio alla fine, ma ciò non significa che tutte le funzionalità generali di creazione di videogiochi siano complete.

| Prodotto | Stato | Risultati attuali e limiti |
| --- | --- | --- |
| [Narrativa lunga passo dopo passo](/it/features/longform/) | Pubblicato | Dall’impostazione al manoscritto, con organizzazione dopo ogni capitolo, memoria ed effetti delle revisioni; la qualità letteraria resta da valutare da parte dell’autore |
| [Narrativa breve](/it/features/shortform) | Pubblicato | Dall’intento creativo alla revisione editoriale, con riscrittura mirata, congelamento delle versioni ed esportazione |
| [Dal romanzo alla sceneggiatura](/it/features/screenplay) | Pubblicato | Congelamento della fonte, adattamento professionale, doppia revisione ed esportazione in formato sceneggiatura |
| [Dal romanzo al fumetto](/it/features/comic) | Pubblicato | Sceneggiatura, impaginazione e vignette, lettering, elementi visivi e versioni; le funzionalità per le immagini dipendono dal servizio in uso |
| [Materiali per fumetti animati](/it/features/motion-drama) | Pubblicato | Suddivisione in episodi, storyboard, materiali e strumenti per singola inquadratura; non include la generazione di video né il filmato finale |
| [Motore dei mondi](/it/features/world-engine) | Pubblicato | Modifica semantica autonoma, derivazione, archiviazione delle versioni e accesso neutrale in lettura |
| [Creazione a nodi](/it/features/nodes) | Anteprima | Riutilizza le funzioni della narrativa lunga; l’interoperabilità completa tra le modalità è ancora in fase di verifica |
| [Gioco di ruolo da tavolo](/it/features/interactive/ttrpg) | Anteprima | Creazione, prove aperte, conduzione di gioco con IA, regole, salvataggi e narrazione; il multigiocatore pubblico online non è stato attivato |
| [Chat con un personaggio](/it/features/interactive/character-chat) | Anteprima | Anteprima tecnica con testo e immagini per un singolo personaggio, memoria delle relazioni, pacchetti di esperienze e diramazioni; restano da convalidare la stabilità delle conversazioni su più turni e la coerenza del personaggio tra le immagini |
| [Cittadina IA](/it/features/interactive/ai-town) | Anteprima | Vita degli abitanti, orari, relazioni e riproduzione; restano da verificare il funzionamento del modello a lungo termine e la qualità dei materiali |
| [Avventura testuale](/it/features/interactive/text-adventure) | Anteprima / In sviluppo | Produzione professionale, revisione dei materiali, pubblicazione ed esecuzione sono collegate lungo tutto il flusso; restano da convalidare i modelli effettivi e l’esperienza con giocatori reali |
| [AVG](/it/features/interactive/avg) | Anteprima | Assemblaggio manuale, messa in scena, prova di gioco e ripresa; la produzione di immagini, doppiaggio e suoni è accessibile tramite opzioni sperimentali e la qualità professionale va convalidata per ogni opera |
| [Mondo aperto testuale](/it/features/interactive/open-world) | Anteprima / In sviluppo | Strumenti di creazione dedicati, interfaccia di gioco, IA in fase di esecuzione e demo della Cresta Salina sono integrati; restano da completare la calibrazione con modelli effettivi e la convalida di entrambi i finali con giocatori reali |
| Mercato della comunità | Sperimentale | Il mercato è nascosto per impostazione predefinita ed è separato dall’accesso all’account e dall’invio di contributi della comunità. La sua presenza non implica la sincronizzazione cloud né servizi commerciali |

## <span id="shared-boundaries" class="project-doc-anchor" aria-hidden="true"></span><span id="limiti-comuni-a-tutti-i-prodotti" class="project-doc-anchor" aria-hidden="true"></span>Limiti comuni a tutti i prodotti {#所有产品共同的边界}

- I dati creativi essenziali sono conservati principalmente in locale. Esegui un backup prima di cambiare ambiente.
- L’IA usa il tuo servizio di modelli, che può comportare costi. L’autore verifica e conferma i candidati.
- I riferimenti tra mondi e opere hanno versioni esplicite. Le modifiche successive non vengono sincronizzate automaticamente ovunque.
- Al momento non si garantisce che l’IA non dimentichi mai nulla, che le opere siano prive di contraddizioni o che venga prodotto automaticamente un risultato finito di qualità commerciale.

Riferimenti per le verifiche iniziali: [Catalogo prodotti](https://github.com/yuanbw2025/storyforge/blob/c101170c/src/lib/product/product-catalog.ts) · [Base di riferimento delle funzionalità](https://github.com/yuanbw2025/storyforge/blob/c101170c/docs/roadmap/CAPABILITY-BASELINE.md).

In questa tornata sono stati verificati anche tutti i rami locali. I lavori non ancora integrati, conservati solo in locale o la cui equivalenza storica resta da verificare sono elencati nel [registro degli sviluppi in attesa di integrazione](/it/updates/development-status). Non sono inclusi nelle funzionalità del ramo principale indicate sopra.

## <span id="november-27-follow-up-covers-complete-materials-and-source-editing" class="project-doc-anchor" aria-hidden="true"></span><span id="aggiornamento-del-27-novembre-copertina-materiali-completi-lettura-e-modifica" class="project-doc-anchor" aria-hidden="true"></span>Aggiornamento del 27 novembre: copertina, materiali completi, lettura e modifica {#_11月27日追加-封面、完整资料与阅读编辑}

Dalle schede delle opere di narrativa lunga ora si può generare una singola copertina con l’IA, vederla in anteprima e adottarla esplicitamente, oltre a recuperarla da un’immagine restituita o dalla risposta originale salvata. Per le connessioni attuali ai servizi di immagini e i limiti di spesa, consulta [Copertine delle opere](/it/features/longform/planning). Le vecchie quote per i contenuti lunghi condivisi, i nodi e la revisione editoriale sono state rimosse. Per i risultati automatici, la capacità non nota dei servizi e le attività passate, continua a fare riferimento a [Configurazione dei modelli](/it/getting-started/model-config). I campi lunghi di ambientazione, riferimenti ed enciclopedia offrono ora un supporto più ampio per la visualizzazione sicura del Markdown e la modifica del testo sorgente. L’importazione dei riferimenti di progetto segnala i duplicati all’interno dell’opera e «I miei feedback» aggiorna tempestivamente lo stato offline. #695 rimuove le vecchie impostazioni di output dell’API e i limiti residui della revisione. In #696, la proposta si può consultare solo dopo che la bozza è stata effettivamente salvata (#681/#685/#688/#689/#691/#692/#693/#694/#695/#696).

La verifica è arrivata fino a `27d3dffc`. Nessuno stato nel catalogo dei prodotti (pubblicato, in anteprima o sperimentale) è stato promosso. Le prove del ripristino del progetto di copertina, l’effettiva generazione di immagini online, la qualità artistica, lo 037 completo e la qualità nelle esecuzioni prolungate sono soggetti a verifiche di accettazione separate. Per le attività di sviluppo locale rimanenti, consulta il [Registro di sviluppo](/it/updates/development-status).


## <span id="november-13-current-capability-review" class="project-doc-anchor" aria-hidden="true"></span><span id="_13-novembre-verifica-delle-funzionalita-attuali" class="project-doc-anchor" aria-hidden="true"></span>13 novembre: verifica delle funzionalità attuali {#_11月13日-当前能力核对}

L’accesso alle funzioni sperimentali della comunità e del commercio abilitate esplicitamente in locale resta regolato dalle impostazioni esistenti. Dopo un cambio di account o servizio viene letta prima la relazione corrente; uno stato dei preferiti ricevuto in ritardo non può inviare una modifica per conto del nuovo account. I nuovi tentativi di invio dei moduli lunghi in cinese riutilizzano l’identificativo dell’invio originale. In caso di riacquisto dopo un rimborso, viene letto il diritto attualmente valido e viene conservato lo storico dei rimborsi. Queste funzioni sperimentali sono nascoste per impostazione predefinita; il loro stato nel catalogo prodotti non è stato promosso. Riferimenti: [#313](https://github.com/yuanbw2025/storyforge/pull/313) e [#338](https://github.com/yuanbw2025/storyforge/pull/338).

Questa verifica è arrivata fino a `c101170c`: il gruppo di correzioni non ha innalzato i livelli di maturità del catalogo prodotti. Le guide corrispondenti sono state aggiornate per rispecchiare il salvataggio, l’adozione e il ripristino per narrativa lunga e nodi, importazione di riferimenti, fonti dei mondi, backup, fumetti e fumetti animati, prodotti interattivi e configurazione dei modelli. La qualità dei contenuti generati dai modelli, le prestazioni nelle esecuzioni prolungate e l’accettazione manuale di ogni opera continuano a essere verificate separatamente. L’accesso dai punti di ingresso segue i canali attuali e le opzioni sperimentali del catalogo prodotti; la navigazione manuale non può aggirare i requisiti relativi alla fonte, alla conferma dell’autore o al budget.


> Data dei precedenti registri di verifica riportati qui sotto: 13 novembre 2026 · Riferimento di main all’epoca: c101170c. La release ufficiale, il ramo main attuale e la versione online possono differire; consulta le [note di versione](/it/updates/compatibility).

«Rilasciato» riprende lo stato del catalogo prodotti attuale: è possibile accedere al flusso principale dichiarato per il prodotto. Non indica un nuovo numero di versione semantica né garantisce la qualità del modello. «Anteprima» indica che esiste un’implementazione utilizzabile, ma l’esperienza completa resta da verificare. «Sperimentale» non implica un impegno a supportare l’uso quotidiano.
