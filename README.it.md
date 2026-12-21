<!-- Generated from README.md and i18n/translations.json; do not edit this language file directly. -->
<a id="storyforge-·-故事熔炉"></a>

<p align="center">
  <img src="./public/brand/storyforge-icon.png" alt="Logo di StoryForge" width="80" />
</p>

<h1 align="center">StoryForge · La fucina delle storie</h1>

<p align="center"><strong>Scrivi la storia ed entraci.</strong></p>

<!-- readme-languages:start -->
[Cinese semplificato](./README.md) · [Inglese](./README.en.md) · [Francese](./README.fr.md) · [Tedesco](./README.de.md) · [Italiano](./README.it.md) · [Spagnolo](./README.es.md) · [Portoghese](./README.pt.md) · [Giapponese](./README.ja.md) · [Coreano](./README.ko.md)
<!-- readme-languages:end -->

**Tutorial e community:** [Video tutorial su Bilibili](https://www.bilibili.com/video/BV1q37j6QExh/) · [Rubrica su Zhihu](https://zhuanlan.zhihu.com/p/2038714210188780594) · **Gruppo di discussione QQ: 1082374587** · [Altri modi per contattarci](#section-b87573b8d1fb68c0)

<p align="center">Uno strumento di IA open source che privilegia il funzionamento in locale per creare e vivere storie. Scrivi narrativa lunga e breve e adattala in sceneggiature, fumetti e materiali per fumetti animati. Combina plugin per assemblare i tuoi strumenti, crea mondi derivati e realizza esperienze interattive come sessioni di gioco di ruolo da tavolo.</p>

<p align="center">
  <a href="https://storyforge-lab.com/">Sito ufficiale</a> ·
  <a href="https://docs.storyforge-lab.com/it/">Base di conoscenza ufficiale</a> ·
  <a href="https://github.com/yuanbw2025/storyforge/releases/latest">Scarica l’ultima versione</a> ·
  <a href="#section-334c20e1a48091b9">Inizia a creare</a> ·
  <a href="#section-44af4a889131bb95">Scopri «Il porto delle nebbie»</a> ·
  <a href="#section-28fbf09dfe7c9c53">Esplora l’architettura tecnica</a>
</p>

<p align="center">
  <a href="https://github.com/yuanbw2025/storyforge/stargazers"><img src="https://img.shields.io/github/stars/yuanbw2025/storyforge?style=flat" alt="Stelle su GitHub" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-yellow" alt="Licenza MIT" /></a>
  <img src="https://img.shields.io/badge/Local--first-IndexedDB-967453" alt="Priorità al funzionamento in locale con IndexedDB" />
  <img src="https://img.shields.io/badge/AI-API_or_Local_Codex-32776B" alt="API del modello a scelta o Codex in locale" />
</p>

> Narrativa lunga, narrativa breve, sceneggiature, fumetti, materiali per serie animate in stile fumetto e motore dei mondi hanno punti di accesso standard; nodi e prodotti interattivi sono in anteprima. Il README è disponibile in nove lingue. Consulta direttamente l’interfaccia e la documentazione associata per verificare quali lingue sono disponibili.

<a id="section-5114455606b969cc"></a>
<a id="primo-utilizzo-scegli-il-download-e-fatti-aiutare-da-un-ia-locale"></a>

## È la prima volta? Scegli un metodo di download, poi lascia che la tua IA locale ti aiuti con l’installazione

**StoryForge offre due modalità di utilizzo. Scegli quella più adatta alle tue esigenze:**

- **Scarica il client o il pacchetto portatile**: Scarica dalla Release ufficiale il programma adatto al tuo dispositivo, poi installalo o estrailo prima di usarlo.
- **Scarica il codice sorgente tramite Git**: È un modo pratico per seguire gli aggiornamenti del progetto, consultare il codice, risolvere problemi in autonomia o sviluppare nuove funzionalità.

Se non sai come procedere con l’installazione, puoi usare un agente IA per desktop come Trae di ByteDance, WorkBuddy di Tencent, Tongyi Lingma di Alibaba o Google Antigravity. Per le installazioni di routine, il controllo del funzionamento e la risoluzione dei problemi di base, puoi iniziare con una versione gratuita o una quota di utilizzo gratuita.

**Scegli il prompt appropriato qui sotto, inserisci i dati del dispositivo e della cartella, quindi copia il testo e passalo all’agente.**

<a id="section-b963b2df79cf0cc2"></a>
<a id="opzione-1-—-scaricare-il-repository-con-git"></a>

### Metodo 1: scaricare il repository del progetto con Git

> Vorrei **scaricare il codice sorgente di StoryForge con Git ed eseguirlo in locale**. Il repository del progetto è https://github.com/yuanbw2025/storyforge e la destinazione è «inserisci il percorso della cartella che hai creato». Controlla prima il mio ambiente locale, installa Git se necessario, leggi il README e le istruzioni di sviluppo del progetto, installa l’ambiente di esecuzione e le dipendenze richiesti, avvia il progetto e dimmi dove aprirlo per usarlo. **Prima di intervenire, controlla i file esistenti e conserva le mie opere, la configurazione e le modifiche locali.** Quando hai finito, spiegami come aggiornare il progetto in futuro.

<a id="section-0c41214cbdceab41"></a>
<a id="opzione-2-—-scaricare-un-pacchetto-release-ufficiale"></a>

### Metodo 2: scaricare il pacchetto di installazione o il pacchetto portatile della versione ufficiale

> Vorrei **scaricare il pacchetto di StoryForge da una release ufficiale** per usarlo su «indicare Windows, macOS, Linux o Android». La destinazione del download è «indicare il percorso della cartella». La pagina ufficiale delle release è https://github.com/yuanbw2025/storyforge/releases/latest . Verifica qual è l’ultima versione stabile ufficiale e scegli un programma di installazione o un pacchetto portatile adatto al sistema operativo e all’architettura del processore del dispositivo di destinazione. Dopo il download, verifica il pacchetto usando le informazioni di verifica ufficiali e aiutami a installarlo oppure a estrarlo e avviarlo. Se il pacchetto è per uno smartphone, spiegami come trasferirlo sul telefono e installarlo. **Se ho già StoryForge, guidami prima nel backup delle opere e della configurazione, poi esegui l’aggiornamento secondo le istruzioni ufficiali.** Se non c’è un pacchetto compatibile con il mio dispositivo, spiegami quali opzioni sono disponibili.

**Guida all’uso, base di conoscenza del progetto e punto di accesso per segnalare bug, suggerire funzionalità o segnalare problemi nella documentazione:**

[Base di conoscenza ufficiale di StoryForge](https://docs.storyforge-lab.com/it/)

**Se vuoi, fai clic su Star in alto a destra nel repository per aggiungere il progetto ai preferiti, così potrai ritrovarlo facilmente, seguirlo e ricevere gli aggiornamenti.**

---

<a id="section-46b6ede200b47127"></a>
<a id="importante-—-usa-agent-locali-come-trae-di-bytedance-o-workbuddy-di-tencent-scaricali-dai-rispettivi-siti-ufficiali-e-accedi-per-ricevere-una-quota-gratuita-per-diagnosticare-problemi-e-inviare-segnalazioni"></a>

## Importante: il progetto è ancora in sviluppo. Usa un agente locale per diagnosticare i problemi e inviare segnalazioni, ad esempio Trae di ByteDance o WorkBuddy di Tencent. Scaricalo dal relativo sito ufficiale e accedi per ottenere una quota gratuita.

StoryForge è ancora in fase di sviluppo ed è **sviluppato e mantenuto da una sola persona**. Le funzionalità sono numerose, quindi è inevitabile imbattersi in qualche bug. Le segnalazioni sono benvenute.

**Che tu avvii StoryForge tramite Git o utilizzi il client scaricato, l’agente desktop locale può aiutarti a individuare i problemi.** Se un capitolo non si apre, la generazione non riesce, il salvataggio presenta anomalie o il programma si chiude, chiedi all’agente di esaminare i messaggi di errore e le informazioni diagnostiche disponibili, raccogliere i risultati e inviare direttamente una segnalazione di bug.

**Copia il testo qui sotto per l’agente e descrivi ciò che hai osservato:**

> Ho riscontrato un problema con StoryForge: «Descrivi il problema che hai riscontrato». Controlla la versione attuale, il messaggio di errore e le informazioni diagnostiche pertinenti. Raccogli i passaggi per riprodurre il problema, il risultato atteso, quello effettivo e i log pertinenti, quindi **invia la segnalazione del bug direttamente tramite il canale ufficiale del progetto**. Se lo stesso problema è già stato segnalato, aggiungi i dettagli al ticket esistente. Prima dell’invio rimuovi le chiavi API, i dati dell’account e i manoscritti privati; dopo l’invio, comunicami il numero o il link della segnalazione. **Mantieni intatte le mie opere, la configurazione e le modifiche locali, continua a indagare e proponi una soluzione.**

L’agente può analizzare il problema, organizzare i risultati e inviare la segnalazione in un’unica operazione. La versione, i passaggi per riprodurre il problema e i dettagli dell’errore aiutano chi cura la manutenzione a intervenire più rapidamente.

Se il problema è piuttosto semplice, puoi anche chiedere al tuo agente locale di aiutarti a risolverlo e continuare a usare l’app in attesa dei prossimi aggiornamenti. **Esegui un backup prima di elaborare i dati e conserva i file originali e le tue opere prima di apportare modifiche.**

Se vuoi sviluppare nuove funzionalità, puoi usare un agente locale per lavorare a partire da questo progetto, farne un progetto tuo o contribuire a StoryForge con miglioramenti tramite una PR.

---

<a id="section-645c5aebee859beb"></a>
<a id="sito-ufficiale-anteprima-e-documentazione"></a>

## Sito ufficiale, prova del prodotto e base di conoscenze ufficiale

Se è la prima volta che ti avvicini al progetto, leggi la presentazione sul sito ufficiale. Per vedere l’interfaccia effettiva, visita la pagina dimostrativa indipendente. Quando sei pronto a creare, scarica l’ultima versione portatile e configurala seguendo la base di conoscenza.

| Accesso | Cosa puoi fare |
|---|---|
| [Sito ufficiale](https://storyforge-lab.com/) | Scoprire il progetto e il prodotto, visitare il Laboratorio della comunità e trovare i recapiti |
| [Demo del progetto](https://storyforge-lab.com/storyforge/) | Esplorare l’interfaccia reale, leggere esempi, creare una copia dimostrativa e modificarla manualmente; la configurazione dell’API, la generazione tramite IA e i servizi esterni sono disattivati |
| [Laboratorio della comunità](https://storyforge-lab.com/workshop) | Scoprire plugin e pacchetti di contenuti della comunità, consultarne autori, dipendenze e funzionalità, quindi scaricarli e importarli nell’applicazione locale |
| [Base di conoscenza ufficiale](https://docs.storyforge-lab.com/it/) | Installazione, guida introduttiva in cinque minuti, uso del prodotto, configurazione dei modelli, backup e ripristino, tecniche per i prompt, sviluppo di plugin e risoluzione dei problemi |
| [Aggiornamenti e stato dello sviluppo](https://docs.storyforge-lab.com/it/updates/changelog) | Consultare separatamente le modifiche per gli utenti sul ramo principale, il lavoro di sviluppo non ancora integrato e le evidenze delle verifiche passate |

[Stato dello sviluppo](https://docs.storyforge-lab.com/it/updates/development-status) · [Versioni su GitHub](https://github.com/yuanbw2025/storyforge/releases)

La base di conoscenza è attualmente disponibile in cinese e in inglese. La versione di prova usa uno spazio di archiviazione separato nel browser; non condivide automaticamente i manoscritti con la versione locale completa né con altri domini o porte. Le release precedenti sono versioni storiche immutabili. Verifica separatamente le funzionalità del ramo principale, la distribuzione dell’app e la pubblicazione della base di conoscenza.

<a id="section-01955288eac37256"></a>
<a id="funzioni-recenti-e-utilizzo"></a>

## Funzionalità recenti e come usarle

Le informazioni seguenti sono state verificate rispetto al ramo remoto main il 2026-10-13. Narrativa lunga, narrativa breve, sceneggiature, fumetti, risorse per fumetti animati e motore dei mondi offrono punti di accesso in produzione. I nodi e i prodotti interattivi restano in anteprima; l’API 1 / l’SDK 0.1 dei plugin sono in anteprima per sviluppatori.

<a id="section-3f2180ec270ff361"></a>
<a id="preproduzione-di-serie-animate"></a>

### Preproduzione di un fumetto animato: dalla storia al pacchetto di consegna per ogni inquadratura

Parti da una frase o da un romanzo nella sezione «Materiali per fumetti animati» e sviluppa la bibbia della serie, la pianificazione degli episodi, i materiali per personaggi, costumi, scene, oggetti di scena e suoni, quindi i beat e la sceneggiatura di ogni episodio, gli storyboard e i fotogrammi di riferimento. I prompt visivi e quelli di movimento vengono gestiti separatamente. Il controllo qualità verifica la continuità, i diritti sui materiali e i vincoli dello strumento di destinazione prima di generare un pacchetto di adattamento per Seedance, Runway, LTX o strumenti generici. Si conservano le versioni dei materiali e dei contenuti consegnati e, dopo le revisioni, si controllano le inquadrature interessate. La consegna si ferma prima della generazione video esterna. La generazione video, il montaggio, il doppiaggio, il missaggio e la realizzazione del video finale si completano con strumenti a valle. I pacchetti di adattamento non garantiscono che i piani attuali dei fornitori terzi supportino tutte le funzionalità.

[Guida dettagliata all’uso](https://docs.storyforge-lab.com/it/features/motion-drama)

<a id="section-3946a5a61771d2ee"></a>
<a id="plugin-e-laboratorio-creativo"></a>

### Plugin e Laboratorio: combinare gli strumenti per ogni opera

Plugin funzionali installabili, pacchetti di contenuti senza codice e bundle con dipendenze bloccate si possono attivare per singola opera o mondo. Dodici pacchetti di riferimento mostrano appunti, schede, calendari, cronologie, bacheche della trama, flussi di lavoro a nodi, IA personalizzata e strumenti esterni. Le prime interfacce dedicate alla sostituzione riguardano la storia del mondo e la progressione narrativa.

Dopo aver aperto `/workshop/discover` nell’app e aver attivato esplicitamente l’anteprima per sviluppatori, puoi prima creare un’opera o un mondo autonomo per fare una prova, quindi confermare che ritieni attendibile il plugin e vuoi installarlo. La disattivazione o la disinstallazione conserva i dati del plugin. Reinstallando la versione corrispondente ripristini le sue interazioni dedicate.

Gli sviluppatori possono usare l’SDK pubblico per verificare e creare pacchetti `.sfplugin`, oppure affidare la scrittura del plugin alla propria IA fornendole le istruzioni e il pacchetto di materiali della skill dalla base di conoscenze. I plugin con interfaccia nativa vengono eseguiti con la stessa origine: occorre fidarsi sia dell’autore sia del codice. Una dichiarazione delle capacità non è una sandbox per il codice malevolo. Il Laboratorio del sito ufficiale e la gestione delle installazioni locali nell’app hanno ruoli distinti.

[Guida utente dettagliata](https://docs.storyforge-lab.com/it/workshop/)

<a id="section-a9132ce257411938"></a>
<a id="nodi-collegare-rivedere-e-riprendere"></a>

### Anteprima dei nodi: scomporre, collegare, rivedere e ripristinare

Aggiungi un nodo facendo clic su di esso nella libreria dei nodi o trascinandolo dalla libreria. Puoi anche cercarlo nell’area di lavoro per crearlo. Trascina un collegamento da una porta di ingresso o di uscita, scegli un nodo compatibile e ricollegalo dopo averlo scollegato. In un nodo di generazione puoi scegliere un modello di prompt integrato o personalizzato, associare variabili, aggiungere requisiti e regolare impostazioni come la temperatura, i token di output e il numero di proposte.

Le modifiche al template vengono salvate con il grafo corrente e non cambiano il template globale. «Esegui fino a questo nodo» elabora solo il nodo di destinazione e i nodi a monte necessari; gli altri rami possono rimanere in bozza. Una volta salvate le modifiche alle proposte e le scelte delle versioni, i nodi ufficiali autorizzati riscrivono le modifiche tramite lo stesso percorso di accettazione della narrativa lunga. Dopo aver ricaricato la pagina, puoi prima ripristinare i risultati salvati, ma per continuare la generazione serve ancora un’azione separata. La verifica di accettazione completa tra le modalità è ancora in corso.

[Guida dettagliata all’uso](https://docs.storyforge-lab.com/it/features/nodes)

<a id="section-2b8268254e27fd65"></a>
<a id="codex-locale-e-modelli-per-attivita"></a>

### Configurazione locale di Codex e delle attività con più modelli

Oltre alle API cloud e ai servizi compatibili come Ollama e LM Studio, la versione locale può usare Codex app-server per collegarsi a un account ChatGPT a cui hai già effettuato l’accesso. Nelle Impostazioni puoi verificare lo stato dell’accesso, scegliere tra i modelli effettivamente disponibili e assegnare preimpostazioni alle attività, senza inserire una chiave API per questo canale. Il canale supporta solo testo e output strutturati e non è disponibile nella versione online interamente statica. Immagini, audio ed embedding richiedono ancora una configurazione separata. L’abbonamento prevede limiti di accesso ai modelli e di utilizzo: non offre un uso gratuito e illimitato. Dopo una disconnessione puoi consultare le richieste recenti. Le richieste dall’esito sconosciuto non vengono reinviate automaticamente e l’app non passa automaticamente a un’altra API a pagamento.

[Guida dettagliata all’uso](https://docs.storyforge-lab.com/it/getting-started/model-config)

<a id="section-ffaac3a963f605b8"></a>
<a id="caratteristiche-tecniche"></a>

## Caratteristiche tecniche: quale problema risolve ciascun livello?

| Tecnologia e progettazione | Implementazione e vantaggi |
|---|---|
| React + TypeScript + Vite | Interfaccia del prodotto, tipi di dominio espliciti e build indipendente; Zustand gestisce lo stato delle interazioni, TipTap supporta la modifica del corpo del testo e Three.js gestisce le scene 3D integrate |
| Dexie e IndexedDB con gestione del ciclo di vita dei dati | Le opere e i salvataggi sono conservati localmente nel browser; PROJECT_TABLES uniforma backup, importazione, eliminazione e migrazione delle tabelle, oltre alla rimappatura dei riferimenti. L’esportazione del corpo del testo e il backup completo hanno funzioni distinte |
| Contesto e adozione tracciabili | CONTEXT_SOURCES e assembleContext() registrano gli accessi in lettura; il gateway del contesto recupera i contenuti su richiesta e ne conserva le fonti; FIELD_REGISTRY, AdoptionSchema e adopt() circoscrivono la scrittura formale dei dati |
| Framework di esecuzione durevole e protezione delle versioni | Competenze, contratti di esecuzione, eventi, punti di controllo, candidati e ricevute collegano gli input e i risultati di una singola attività; prima dell’adozione si verificano ambito e versione, e i candidati salvati possono essere recuperati |
| Prodotti indipendenti e mondi congelati | Il record dell’opera detiene i contenuti dell’opera; il sigillo del mondo ne fissa la semantica in forma versionabile. I prodotti derivati leggono secondo il proprio SourcePlan e detengono separatamente risorse multimediali, pubblicazioni e salvataggi, evitando che una partita riscriva l’opera originale |

Per i punti di ingresso e i confini del codice sorgente, consulta l’architettura, il catalogo del prodotto e i riscontri dei test di regressione qui sotto. I vincoli tecnici aiutano a conservare gli elementi su cui si basano le decisioni e a ripristinare lo stato, ma spetta ancora all’autore valutare l’effetto letterario, la resa dei personaggi e le capacità dei modelli di terze parti.

**Continua a leggere:** [Guida ai fumetti animati](https://docs.storyforge-lab.com/it/features/motion-drama) · [Installazione e sviluppo nel Laboratorio](https://docs.storyforge-lab.com/it/workshop/) · [Guida ai nodi](https://docs.storyforge-lab.com/it/features/nodes) · [Configurazione dei modelli](https://docs.storyforge-lab.com/it/getting-started/model-config) · [Backup e ripristino](https://docs.storyforge-lab.com/it/guides/backup-restore) · [Prompt e metodi creativi](https://docs.storyforge-lab.com/it/prompts/) · [Feedback e assistenza](https://docs.storyforge-lab.com/it/feedback/)

<a id="section-44af4a889131bb95"></a>
<a id="prova-una-storia-originale"></a>
<a id="try-a-story"></a>

## Inizia provando una storia

<a id="section-1a5858f95f233788"></a>

### Porto Nebbioso: Le campane della marea perduta · Un’opera integrata che non richiede API

Dopo aver avviato il progetto, fai clic su **Porto di Nebbia: le campane della marea perduta** nella pagina iniziale oppure apri `/storyforge/play/mist-harbor` sul sito locale. Scegli visual novel o avventura testuale, poi fai clic su «Inizia la storia» per giocare. Non serve un’API per il modello.

Ripristinata a partire dalla storia della presentazione originale, questa edizione comprende 18 nodi narrativi, 158 beat, tre finali e 17 risorse grafiche originali tra sfondi, sprite dei personaggi e illustrazioni CG. Nell’avventura testuale puoi osservare, dialogare e raccogliere prove. Nella visual novel puoi leggere una battuta alla volta, scegliere le diramazioni e salvare i progressi sulla scena. Al primo avvio vengono creati un mondo indipendente, Porto Nebbioso, e una pubblicazione del prodotto, senza modificare i progetti esistenti. «Continua a giocare» riprende i progressi; «Ricomincia» crea un nuovo salvataggio separato. Il backup completo del progetto include la sceneggiatura, le risorse multimediali del prodotto e i salvataggi.

Quest’opera, scritta in anticipo, è inclusa nell’app. Non contiene dialoghi generati dal modello durante l’esecuzione né doppiaggio. Questo non significa che la funzionalità di generazione di giochi testuali per uso generale sia completa. Dalla pagina dell’opera puoi aprire l’area di lavoro del mondo per consultare il manoscritto originale. Le modifiche al manoscritto non aggiornano automaticamente il gioco pubblicato.

<a id="section-c6a10ce14a2aa84f"></a>
<a id="fog-harbor-the-last-light-—-anteprima-comunitaria-di-gioco-di-ruolo"></a>

### «Porto della Nebbia: l’ultima luce» · Anteprima per la community di un gioco di ruolo da tavolo originale

> Il viaggio di ritorno di stanotte, la verità di dieci anni fa. L’ultima lanterna delle maree sta per spegnersi. Tu e i tuoi compagni dovete indagare su un vecchio naufragio e scegliere una via d’uscita per chi stanotte torna a casa via mare.

![Pagina delle avventure da tavolo: dove iniziare Porto Nebbia: L’ultima luce](./website-docs/public/assets/current/it/ttrpg-current.png)

Con un Custode IA a condurre la partita, tu e i tuoi compagni indagate su un vecchio naufragio, cercate indizi e decidete il finale. Il pacchetto di gioco è incluso nel repository. Configura la tua API del modello per iniziare. L’immagine sopra mostra da dove avviare la demo giocabile.

**Come si gioca:** proponi un’azione → risolvila secondo le regole → ricevi la risposta del Custode → consulta gli indizi → salva e continua.

[Avvio dell’app e configurazione dei modelli](#section-334c20e1a48091b9) · [Guida per i giocatori](./examples/ttrpg/README.md) · [Resoconto della produzione e delle prove di gioco effettive](./examples/ttrpg/fog-harbor/production-status.md)

<details>
<summary>Come provare il gioco e cosa è disponibile al momento</summary>

- **Conduzione affidata a un Custode IA**: gioca in solitaria con due compagni IA o in gruppo, passandovi lo stesso dispositivo.
- **Regole originali 2d6** con indagini, indizi, segreti dei personaggi e scelte finali che hanno un costo.
- 7 scene, 6 indizi e 3 finali. Puoi mettere in pausa, ricaricare e riprendere oppure caricare un punto di controllo.
- Il pacchetto di gioco, la copertina e le risorse multimediali incluse sono già nel repository. Non serve cercare un altro modulo.

**Per iniziare:** Avvia l’ultima versione del ramo principale → «Gioco di ruolo da tavolo» nella pagina iniziale → «Opere di gioco di ruolo» più in basso → «Inizia una nuova avventura». Puoi anche aprire `/storyforge/play` su questo sito. Configura la tua API del modello, poi scegli il personaggio e la modalità di partecipazione per iniziare.

Quest’opera è un’anteprima locale per la comunità. Il multigiocatore pubblico online non è ancora stato attivato. Nemmeno passarsi lo stesso dispositivo per giocare protegge i segreti dal suo proprietario. Per i dettagli, consulta la [guida per i giocatori](./examples/ttrpg/README.md) e il [resoconto della produzione e delle prove di gioco effettivamente svolte](./examples/ttrpg/fog-harbor/production-status.md).

</details>

<a id="section-1a0d2bc408a8322a"></a>

### Tre giochi narrativi in 3D · Vivili in un mondo aperto testuale

Dopo aver avviato l’applicazione dal codice sorgente più recente di `main`, vai a **Mondo aperto testuale → Giochi narrativi integrati**. Non servono API, modelli aggiuntivi o motori di gioco esterni. La pagina iniziale non mostra le schede di questi tre giochi.

| Opera | Contenuto | Percorso locale |
|---|---|---|
| Traccia di marea: Tra due suoni | Circa 4–5 minuti; indagine, strumenti, apertura delle paratoie nell’ordine previsto, due percorsi di salvataggio e un finale | `/storyforge/play/tidemark-echo` |
| Traccia di marea: L’ultima luce | Dieci capitoli di fantasy ambientato sulla costa, una trama principale di almeno 30.000 caratteri cinesi, almeno 500 battute distinte e quattro finali | `/storyforge/play/tidemark` |
| Afelio: Molo sette | Dieci capitoli di fantascienza nello spazio profondo, enigmi legati alle apparecchiature, trame secondarie e quattro finali; raggiunge anch’esso il minimo di contenuto per un’opera lunga | `/storyforge/play/aphelion` |

Ti consigliamo di iniziare con «Tra due suoni». Su computer puoi muoverti con WASD, con i tasti freccia o facendo clic; premi E per interagire con ciò che si trova nelle vicinanze. Su mobile usa i pulsanti sullo schermo. Le impostazioni offrono esplorazione testuale, grafica leggera e modalità di lettura. Al primo avvio esplicito verranno preparate una versione separata del mondo e una pubblicazione separata del gioco. I progressi vengono salvati nel browser in uso. I nuovi viaggi e le diramazioni dai checkpoint mantengono intatto il salvataggio originale; un backup completo del progetto permette di ripristinare i progressi di gioco. Per installare le dipendenze npm serve una connessione a Internet. Una volta completato il caricamento, puoi giocare la trama principale offline.

Le tre opere usano script congelati, senza dialoghi con l’IA a input libero né doppiaggio dei personaggi. Ciò non significa che tutte le funzionalità generali per la produzione di giochi siano complete. I vecchi archivi di rilascio non riceveranno automaticamente questi contenuti. Scarica preferibilmente la [versione portatile più recente](https://github.com/yuanbw2025/storyforge/releases/latest); puoi anche eseguire la versione più recente di `main`.

<a id="section-905473a352159370"></a>
<a id="perche-storyforge"></a>

## Perché scegliere StoryForge

- **La narrativa lunga ha una memoria tracciabile.** Il testo originale, i fatti, i riepiloghi e il recupero su richiesta aiutano a ritrovare gli indizi disseminati all’inizio. Il riordino a fine capitolo fa confluire le modifiche confermate nella scrittura successiva. [Scopri la narrativa lunga](#section-6c687a867b51f1f4)
- **Ogni tipo di opera ha un flusso di produzione dedicato.** Per la narrativa breve si verificano la lunghezza e la stesura finale; le sceneggiature conservano gli elementi alla base dell’adattamento; i fumetti gestiscono separatamente vignette, immagini e lettering. [Scopri i prodotti di creazione autonomi](#section-0fdaff4e29d42c06)
- **La generazione con l’IA è sotto il tuo controllo.** Il flusso di creazione formale produce prima delle proposte, che vengono riportate nell’opera solo dopo la conferma dell’autore. Harness offre protezione delle versioni, riscontri delle esecuzioni e meccanismi di ripristino. [Consulta l’architettura e i riscontri dei test](#section-28fbf09dfe7c9c53)

**In questa pagina:** [Avvio rapido](#section-334c20e1a48091b9) · [Scegli un prodotto](#section-e66f1d8f253abd43) · [La tua prima creazione](#section-8672f5bebf7c9963) · [Narrativa lunga e nodi](#section-6c687a867b51f1f4) · [Sceneggiature brevi e fumetti](#section-0fdaff4e29d42c06) · [Mondi ed esperienze interattive](#section-584ea2621d0d15bb) · [Harness](#section-28fbf09dfe7c9c53) · [Modelli e costi](#section-b3344a94fa0a17e0) · [Backup e privacy](#section-b6e483e47b929ed0) · [Community e assistenza](#section-b87573b8d1fb68c0)

<a id="section-334c20e1a48091b9"></a>
<a id="avvio-rapido"></a>
<a id="quick-start"></a>

## Guida rapida

> **Nota sulla versione**: Questo articolo è stato verificato rispetto al ramo main del 13/10/2026. Le schermate esistenti mostrano ancora l’interfaccia verde acqua del 15/09/2026. Narrativa lunga, narrativa breve, sceneggiature, fumetti, risorse per serie a fumetti animate e motore del mondo dispongono ora di punti di accesso ufficiali. Le avventure testuali e i mondi aperti testuali sono ancora in fase di sviluppo. Per i servizi online e le funzionalità specifiche di ciascun prodotto, fanno fede le descrizioni delle rispettive pagine. Le release precedenti sono versioni fisse e non includono tutte le funzionalità aggiunte in seguito al ramo principale. Il sito online potrebbe non essere ancora allineato a causa dei tempi di distribuzione. Per provare le nuove funzionalità descritte in questo articolo, si consiglia di usare il codice sorgente più recente del ramo principale.

<a id="section-0526f026473214d6"></a>

### Prova il progetto sul sito ufficiale

[Accedi alla versione dimostrativa sul sito ufficiale](https://storyforge-lab.com/storyforge/): esplora l’interfaccia reale del prodotto, le opere incluse e le copie di esempio, e prova a modificarle manualmente. La configurazione delle API, la generazione con IA e i servizi esterni sono disattivati. I dati della demo sono salvati in uno spazio separato nel browser in uso. Non vengono caricati online e la demo non legge i manoscritti né le chiavi della versione locale. Per le tue opere, usa la versione completa qui sotto e crea le tue copie di backup.

Gli sviluppatori possono usare `npm run build:showcase` per generare un pacchetto demo statico autonomo in `dist-showcase/`, da distribuire su `/storyforge/`. Condivide le pagine e la logica di dominio con la build ordinaria `npm run build`, ma usa un database e un prefisso di archiviazione separati. Non sostituire la build dimostrativa del sito ufficiale con quella ordinaria. Per la distribuzione occorre anche configurare le rotte statiche in sola lettura e la CSP; consulta `docs/WEBSITE-EXPERIENCE.md` nel repository platform.

<a id="section-8f2fd22ffd6cf2de"></a>

### Apri online

Accedi a **[StoryForge online](https://yuanbw.vercel.app/storyforge/)**. Nel codice sorgente attuale, la nuova interfaccia verde acqua è il punto di accesso ufficiale. Ogni prodotto ha una pagina dedicata alla creazione e alla gestione delle opere. La sezione «Opere di esempio» della pagina iniziale permette di leggere e provare le opere esistenti. Le avventure testuali e i mondi aperti testuali sono ancora indicati come funzionalità in sviluppo e non ufficiali.

Le funzioni essenziali di creazione in locale non richiedono un account StoryForge. Per generare contenuti con l’IA devi configurare un servizio di modelli. Al primo utilizzo, puoi creare un’opera e compilare a mano i dettagli dell’ambientazione prima di collegare l’IA.

Se l’interfaccia online è diversa da quella descritta qui o se le restrizioni tra origini del browser limitano l’accesso all’API del modello, usa il metodo locale illustrato sotto. Il sito e l’indirizzo locale hanno dati del browser separati: esporta un backup prima di passare dall’uno all’altro.

<a id="section-3929f5867ab6844b"></a>

### Esecuzione in locale

Si consigliano **Node.js 24** (la stessa versione usata nella CI) e npm. L’applicazione può essere eseguita dal codice sorgente su Windows, macOS e Linux.

```bash
git clone -c core.longpaths=true https://github.com/yuanbw2025/storyforge.git
cd storyforge
npm ci
npm run dev
```

Su Windows, usa Git for Windows e scegli un percorso più breve per la directory. Il comando di clonazione indicato sopra abilita i percorsi lunghi per questo repository prima del checkout. Se compare `Filename too long` o si verifica un errore fatale durante il checkout, fermati e non eseguire npm. Conserva la directory incompleta e le modifiche locali al suo interno, quindi clona il repository in una nuova directory per evitare di sovrascrivere i file. Ora `npm run dev` si rifiuta di avviare Vite se mancano file sorgente o di configurazione essenziali; questo controllo non garantisce che tutti i file siano integri. Consulta la [documentazione sulla configurazione della clonazione con Git](https://git-scm.com/docs/git-clone#Documentation/git-clone.txt--ckeyvalue).

Apri l’indirizzo mostrato nel terminale. Il percorso dell’applicazione è `/storyforge/`. La configurazione predefinita usa `http://localhost:1111/storyforge/`. Se l’avvio non riesce, controlla prima gli errori nel terminale. Lascia il terminale in esecuzione durante l’uso e premi `Ctrl+C` per uscire.

**Non vuoi installare un ambiente di sviluppo?** Apri la [pagina di download dell’ultima versione](https://github.com/yuanbw2025/storyforge/releases/latest), scegli lo ZIP portatile più recente per il tuo computer, estrai l’intera cartella e avvia `Start-StoryForge`. Il pacchetto include l’interfaccia attuale, le risorse multimediali integrate e Node.js: non occorre installare dipendenze npm. Su Windows fai doppio clic su `.cmd`, su Mac fai doppio clic su `.command`, su Linux esegui `.sh`. Per i passaggi dettagliati consulta la [guida all’installazione](https://docs.storyforge-lab.com/it/getting-started/install). Per creare con l’IA devi configurare personalmente il servizio del modello. I prodotti in anteprima mantengono il contrassegno di anteprima.

Anche senza Git puoi [scaricare il codice sorgente più recente di main in formato ZIP](https://github.com/yuanbw2025/storyforge/archive/refs/heads/main.zip). Estrai l’archivio, poi esegui `npm ci` e `npm run dev` nella directory del progetto.

[Ultima versione e download](https://github.com/yuanbw2025/storyforge/releases/latest) offre il pacchetto portatile attuale; [Tutte le versioni precedenti](https://github.com/yuanbw2025/storyforge/releases) mantiene disponibili le versioni meno recenti. **Lo ZIP «Source code» contiene ancora il codice sorgente e richiede i comandi sopra indicati; non confonderlo con lo ZIP portatile.**

<a id="section-c296531927f707a2"></a>

### Collegare Codex o un IDE a StoryForge

StoryForge MCP orientato ai progetti di creazione. Nella versione di sviluppo del codice, nella versione installata su desktop o nella versione portatile, nell'**Impostazioni → StoryForge MCP**, viene effettuata l'autorizzazione per il client locale. Da Impostazioni generali è possibile autorizzare l'elenco delle opere, richiedere la creazione di un workspace o importare un backup. Per leggere il testo o gestire un progetto già esistente, occorre effettuare l'autorizzazione all'interno delle impostazioni del workspace.

La libreria MCP consente di cercare i propri romanzi, racconti, adattamenti, progetti di fumetto animato, mondi indipendenti, campagne da tavolo, interazioni con i personaggi, città IA e progetti AVG. Il comando `storyforge_workspace_create` crea romanzi, racconti, mondi indipendenti, campagne da tavolo, interazioni con i personaggi, città IA e AVG. Le avventure testuali e i mondi aperti testuali mantengono i propri percorsi di produzione e le rispettive fonti. Le opere incluse nell’app e le relative azioni esclusive sono escluse dall’autorizzazione.

**Quando si collega al progetto**, tenere aperti i riquadri del browser o le finestre desktop autorizzati. Usare `storyforge_workspace_get` per confermare l'identità del progetto, del mondo e dell'opera, poi `storyforge_workspace_section_list` per visualizzare le pagine accessibili dal workbench. Dopo aver cambiato l'opera, effettuare nuovamente l'autorizzazione. L'aspetto, la configurazione dei modelli, i prompt, i flussi di lavoro, i laboratori, il backup in nuvola e l'account hanno ciascuno un'autorizzazione indipendente. L'autorizzazione all'aspetto locale supporta la lettura e il ripristino delle preferenze relative alla dimensione dei campi di input lunghi. L'interruttore del workspace memorizzato richiede un'autorizzazione separata. Usare `storyforge_device_memory_workspace_get` per ottenere lo stato e le revisioni, poi richiedere `storyforge_device_memory_workspace_set`. Questo interruttore influenza tutti i progetti eseguiti localmente; durante il cambio di progetto, non legge né scrive il directory. I passaggi riguardanti l'accesso, le chiavi, la selezione dei file e il conferimento dell'autore vengono completati all'interno dell'applicazione.

**Utilizza la libreria di prompt.** Nel contesto dell'autorizzazione ai prompt locali, utilizza `storyforge_device_prompt_genres` per visualizzare i pacchetti di tema e le revisioni, `storyforge_device_prompt_library_change` per cambiare pacchetto di tema o importare in bulk, `storyforge_device_prompt_export_all` per esportare l'intera libreria di template o di workflow. Per file grandi, è possibile trasmettere agli operazioni di importazione i file allegati non ancora rilasciati nella connessione attiva. L'importazione crea una copia personale; i template non sono attivati per impostazione predefinita.

**Avviso sui prompt di esperimento.** Prima utilizza `storyforge_device_workflow_list` per ottenere il numero del flusso di lavoro e il numero di revisione, poi autorizza l'operazione sul lungo racconto o sul mondo autonomo. `storyforge_node_workflow_experiment` viene eseguito ogni volta per un passo; l'autore deve attivare l'esperimento nel finestra originale e verificare l'input del modello. Attraverso `previousAttachmentId` è possibile procedere, modificare, saltare o ripetere; modifiche ai nodi precedenti annulleranno i successivi bozzi. Prima dell'iscrizione del documento, salvare separatamente i contenuti necessari. L'esperimento non verrà registrato nel lavoro finale.

**Creazione di opere interattive** deve iniziare con la verifica della versione e del permesso di utilizzo del piano salvato e del mondo selezionato. Come esempio, utilizzare `storyforge_ttrpg_authoring_get` per leggere la revisione attuale, richiedere la lettura o la modifica del piano, scegliere il mondo congelato, verificare il punto di partenza e i documenti, prevedere e salvare il piano di creazione. Le proposte di scenari e i progetti aperti utilizzano rispettivamente procedure di candidatura e conferma. L'attivazione del workspace per la creazione automatica, l'autorizzazione a una sessione di creazione, l'esecuzione e la pubblicazione vengono gestite separatamente. L'attivazione di un interruttore non invia automaticamente richieste al modello.

**Invio dell'opera alla comunità** richiede che l'ambiente attuale sia aperto per «Comunità e distribuzione». Nella sezione «Invio creatore», seleziona l'opera locale e autorizza la pagina corrente. `storyforge_community_creator_status` elenca le versioni ufficiali delle opere create e le richieste correlate al conto attivo. `storyforge_community_creator_preview` esegue un controllo locale del pacchetto di distribuzione. Utilizza l'hash del pacchetto restituito per richiedere `storyforge_community_creator_submit`; durante le revisioni è necessario fornire l'ID della richiesta ritornata e il tempo di aggiornamento. L'autore può inviare per revisione dopo aver verificato prezzo, licenza, materiale multimediale e diritti. Per annullare la richiesta usa `storyforge_community_creator_withdraw` e conferma nuovamente. In assenza di configurazione di servizi e credenziali, è possibile visualizzare e verificare localmente solo. Cambiare opera, servizio, credenziali o uscire dalla pagina di invio annulla l'autorizzazione. In caso di interruzione della connessione, leggi nuovamente l'operazione precedente per evitare invii duplicati.

**Revisione e controllo del piano del capitolo** Ottiene l'ID del volume e la versione tramite `storyforge_work_outline_list`. Utilizza `storyforge_work_outline_review` con `diagnose` per ottenere il rapporto, poi utilizza `rewrite` per specificare gli allegati e gli ID dei problemi. L'autore può accettare solamente le modifiche selezionate tramite `apply`. Ogni passo deve essere confermato separatamente. Conserva gli allegati del passo precedente nel collegamento originale fino al completamento del passo successivo. Dopo aver lasciato la finestra autorizzata o rilasciato gli allegati, il capitolo candidato non può essere utilizzato ulteriormente. Per la rassegna finale, se è necessario solo salvare le opzioni selezionate, usa `storyforge_work_chapter_organization_selection_save`; per cancellare le opzioni selezionate, l'adozione formale richiede una conferma aggiuntiva.

**Verifica delle interazioni tra personaggi durante l'intervista** viene eseguita utilizzando `storyforge_chat_author_build_get` per ottenere il numero di revisione e l'identificatore salvato `brief`. I campi dei tre campi `productionId`, `expectedStateRevision` e `brief` vengono trasmessi insieme al nuovo `requestKey` a `storyforge_chat_author_consultation_evidence_read`. Dopo che l'autore ha confermato, l'annesso fornisce i campi accettati nel piano, i motivi e le citazioni di riferimento. `total` rappresenta il numero di registri congelati, mentre `available` indica il numero di registri riconducibili. I testi originali mancanti non verranno rigenerati.

**Verifica il dialogo dei personaggi** quando si procede, prima utilizzare `storyforge_chat_player_narrative_context_list` per elencare le chiamate storiche dell'archivio. Usare `storyforge_chat_player_run_progress` per leggere il periodo, oppure `storyforge_chat_player_narrative_context_read` per richiedere il contenuto visibile al giocatore in quel momento. I record non verificabili non verranno sostituiti con la situazione attuale.

**Riscrivere i messaggi storici di un progetto personalizzato** prevede di ottenere il numero dei messaggi visibili tramite `storyforge_chat_player_history`. Successivamente, si esegue una verifica sull'impatto tramite `storyforge_chat_player_message_plan`, dopodiché si fornisce al sistema il versionamento originale e `planHash` a `storyforge_chat_player_message_change`. Si eseguono ricerche per escludere modifiche che riguardano solamente riferimenti ai dialoghi. Le varianti di riscrittura, di prosecuzione e di scelta alternativa nel passato vengono ciascuna create in branch separati. Dopo aver letto `pending` nel nuovo branch, si applica `storyforge_chat_player_edit_apply` al bozzetto. La riscrittura del personaggio genera e sottopone a revisione le varianti candidate; si utilizza `storyforge_chat_player_edit_run_get` per verificare l'esecuzione originale, `storyforge_chat_player_edit_run_read` per leggere le espressioni visibili, e `storyforge_chat_player_edit_run_decide` per confermare l'adozione, l'annullamento o il recupero della revisione originale. I messaggi del ramo originale vengono mantenuti.

**Visualizza il progresso nella creazione di un mondo aperto in forma testuale** quando invia `productionId` e `buildId` a `storyforge_open_world_creator_tracks` per esaminare le attività, i prodotti, i blocchi e le quantità utilizzate nelle tre linee di sviluppo. Per un'analisi dettagliata, aggiungi il ritorno di `reportHash` e un nuovo invio di `requestKey` che chiama `storyforge_open_world_creator_tracks_read`. Dopo un cambiamento di stato, è necessario leggere nuovamente il riassunto.

**Recupero del registro di editing di un mondo aperto** attiva `storyforge_open_world_creator_edit_target` che restituisce `relatedRuns`. Utilizza `exactTarget` per differenziare l'entry attuale da altri obiettivi nello stesso gruppo, poi verifica lo stato dei candidati o di interruzione in base all'ID di esecuzione. La query stessa non ripara né rinvia richieste. I progetti inizialmente basati su romanzi possono leggere il piano originale di produzione, prove di compiti e registri di produzione. Utilizza `storyforge_product_runtime_list` per ottenere l'ID dell'archivio storico, poi tramite `storyforge_open_world_player_archive_read` richiedi l'evento originale e i checkpoint. Per avviare una nuova produzione è comunque necessario prima conservare il mondo.

**Verifica delle immagini di un mondo aperto autocostruito** viene effettuata prima selezionando il slot con `storyforge_open_world_creator_media_workspace`. Successivamente, dopo aver attivato `storyforge_open_world_creator_media_stage`, l'autore sceglie l'immagine originale sul proprio dispositivo, verifica il slot e conferma l'importazione. L'cliente prepara il gruppo di sostituzione utilizzando l'ID di operazione e il hash del contenuto. L'importazione dell'immagine originale, l'autorizzazione alla sostituzione e la revisione dettagliata delle immagini sono procedure indipendenti. La revisione dettagliata deve avvenire apriendo singolarmente ciascun'immagine originale all'interno del periodo di autorizzazione attivo, dopodiché l'autore deve confermare.

**Dopo l'importazione di un mondo aperto personalmente creato**, riautorizza l'area di lavoro ottenuta tramite importazione, utilizzando `storyforge_product_production_list` e `storyforge_product_production_get` per individuare l'opera e la versione correnti. Utilizza `storyforge_product_production_progress` per verificare lo stato di controllo. Se `importedProofRecoveryRequired` è vero, estrai da record di produzione `stateRevision`, assegna `expectedStateRevision` a `storyforge_product_production_control`, selezionando l'operazione `revalidate-import`. Dopo aver ricevuto la conferma da parte dell'autore, esegui una verifica locale, poi leggi il progresso. Se viene segnalato che il consumo non è ancora chiuso o che i risultati devono essere verificati, procedi prima a confrontare le attività di consumo nel progetto originale, senza inviare nuovamente richieste di produzione.

**Verifica le condizioni di pubblicazione** quando si controlla il `storyforge_open_world_creator_quality`. Utilizzare il `snapshotHash` restituito per richiedere il `storyforge_open_world_creator_quality_read`, poi verificare il rapporto con il `blockers` dopo l'approvazione dell'autore. La valutazione delle immagini e dell'esperienza deve essere eseguita personalmente. Dopo aver verificato che le condizioni sono soddisfatte, utilizzare il `storyforge_open_world_creator_release_preview` per ottenere l'intento di pubblicazione, il pacchetto di esecuzione e il certificato di qualità in forma di hash. Quando viene chiamato il `storyforge_open_world_creator_publish`, l'autore deve comunque confermare, nel contesto attuale, i diritti, la versione e la qualità, l'immutabilità della versione e la pubblicazione immediata.

**Verificare l’anteprima di un mondo aperto creato dall’autore.** Per `storyforge_open_world_player_model_apply` l’autore deve confermare un’opzione specifica del candidato esistente. I valori `resultingSequence` e `resultingStateHash` della ricevuta si riferiscono a questa scelta. Altri eventi possono far avanzare il salvataggio. Il campo `observedSaveHead` riporta la versione del salvataggio letta mentre veniva generata la risposta. Prima di proseguire, leggi la versione più recente con `storyforge_open_world_player_view`.

**Aggiornato dal bozzetto originale di AVG** utilizza l'ID di creazione per attivare `storyforge_avg_revision_get`, poi usa il valore restituito da `expectedRevision` per richiedere `storyforge_avg_revision_read`. Inserisci gli elementi da modificare dal file allegato `fields` all'interno di `storyforge_avg_revision_save` sotto `change`; ogni array inviato verrà sostituito in modo globale. Dopo il salvataggio, richiama nuovamente `get` per verificare versione e struttura; `draftRevision` può essere utilizzato per importare i materiali di questo lavoro. Utilizza la versione di editing più recente per attivare `storyforge_avg_revision_prepare` e inviare il piano. L'autore confermerà separatamente `storyforge_product_production_authorize` e `storyforge_product_production_run`, dopo cui la nuova versione verrà generata tramite compito originale, senza richiamare modelli o fornitori di media. Le versioni precedenti e i backup rimangono conservati.

**Verifica la fonte visiva AVG** tramite il workbench delle immagini: la versione attiva del workbench delle immagini consente di eseguire una query `storyforge_avg_authoring_reference_list` per identificare le immagini utilizzate nell'opera. L'autore le esamina e le verifica, dopodiché `storyforge_avg_authoring_reference_read` restituisce l'immagine originale e la fonte. Il workbench visivo professionale permette di eseguire una query `storyforge_avg_authoring_visual_history_read` per visualizzare i documenti originali o le immagini di riferimento, `storyforge_avg_authoring_visual_plan_change` per modificare il modello delle immagini di progetto non ancora avviato, o utilizzare l'elenco completo `selection` o `reuseSource` per specificare gli elementi da adottare. I controlli storici non diventano automaticamente autorizzazioni attuali.

**Utilizzando il grafico di esecuzione professionale AVG già adottato** , leggi la versione di produzione da `storyforge_product_production_get` e `previewHash`, e da `storyforge_avg_authoring_get` leggi `expectedRevision`. Se la produzione è stata interrotta e non esiste un'immagine congelata, invia i risultati della query a `previewHash: null`. Dopo verifica da parte dell'autore, `storyforge_avg_authoring_visual_retain` conserva la fonte originale dell'immagine e prepara una soluzione per l'invocazione senza generazione. La produzione iniziale richiede comunque una conferma separata.

**Meeting AVG** Usare `storyforge_avg_authoring_consult_get` per visualizzare i record e la versione attuale. Domande, condivisione del testo originale del colloquio o della risposta, salvataggio di candidati e archiviazione vengono eseguiti rispettivamente tramite `generate`, `read`, `adopt` e `archive`. In caso di perdita del ricevuto, effettuare prima una ricerca con l'ID operativo originale. Per i workbench attivati con generazione di immagini è possibile utilizzare `storyforge_avg_authoring_image_draft` per salvare le richieste, creare bozze di elaborazione o progetti di famiglie di personaggi. I permessi e le dichiarazioni relative all'invio del disegno di riferimento del personaggio e al suo utilizzo in varianti vengono compilati direttamente dall'autore all'interno della finestra. Il salvataggio di bozze non invia richieste di immagini.

**Riconfigurazione del manuale di creazione di un gruppo di gioco autogenerato** quando si collega l'area di lavoro effettiva del gruppo o del mondo in cui è avvenuta la creazione. Usare `storyforge_product_production_get` per verificare la produzione e il turno. Ripristinare la risposta a partire da `storyforge_ttrpg_production_original_options`. Per turni sospesi e non ancora pubblicati, usare `storyforge_ttrpg_production_revision_options` per selezionare il testo, richiedere l'accesso a `revision_source`, verificare l'impatto e il riassunto di `revision_preview`, poi ottenere il riconoscimento dell'autore per `revision_apply`. È consentito citare solamente un mondo congelato senza ottenere i permessi di produzione per un'altra opera.

**Diagnosi per l'autore del gioco in gruppo** Elencare i record di prova per sessioni create utilizzando `storyforge_ttrpg_production_diagnostics` e l'ID di produzione, poi inviare l'ID del salvataggio per ottenere la versione di diagnosi. Usare `storyforge_ttrpg_production_diagnostics_read` per richiedere l'esportazione del JSON di diagnosi o un bozzetto per richieste di revisione. Solo il titolare del posto di moderatore o l'installazione del file non permettono di leggere la diagnosi dell'autore; l'esportazione non procederà per sessioni in gruppo.

**Raccolta aperta** richiede che venga attivato un periodo di prova sul proprio dispositivo. L'autore può confermare l'attivazione, attraverso le impostazioni relative all'aspetto, alla lettura e alla configurazione del gioco di gruppo, e successivamente autorizzare la creazione di un'area di lavoro, utilizzando `tabletopFormat: "open"`. Durante la sessione del proprio gruppo, è possibile utilizzare `storyforge_ttrpg_open_table_catalog` per leggere in modo reale le posizioni e le versioni. Dopo aver scelto la propria posizione, `storyforge_ttrpg_open_desk_read` può richiedere di visualizzare il pannello originale associato a tale posizione; `storyforge_ttrpg_open_desk_change` può invece richiedere il rilevamento di memoria, consultazioni, condivisione di indizi, conferma di fatti o creazione progressiva di entità. L'esportazione dei patch del mondo genera solo file da revisione; i prodotti già inclusi nel software non seguono questo percorso.

Quando si utilizza `storyforge_ttrpg_open_model_desk`, viene restituito lo `reviewHash` letto nell'ultima operazione. Nel caso di consultazione dei candidati storici, entrambe le operazioni devono specificare lo stesso `nativeRequestKey`. Richiedere un nuovo candidato, ripristinare la risposta precedente e il conferimento dell'autore sono operazioni indipendenti. In caso di risultato incerto, si deve prima verificare la risposta precedente e non si deve ripetere la richiesta. `storyforge_ttrpg_open_audio` continua a utilizzare il file di ascolto locale e il file scelto dall'autore. Dopo aver preparato i tracce o la lettura, si deve verificare con il destinatario originale nel finestra di autorizzazione originale, poi confermare con il token temporaneo restituito. L'audio dell'ascolto rimane sul dispositivo locale; il client riceve solamente il risultato di conferma e i record autorizzati.

**Database e mappa** utilizzano ciascuna la propria autorizzazione. Per verificare origine e versione di indice utilizza `storyforge_work_retrieval_status`. Dopo l'importazione dei fatti e l'adozione delle regole, i fatti devono comunque essere confermati dallo scrittore. I marcatori narrativi seguono l'ingresso di anteprima di sviluppo. Le mappe native possono essere generate direttamente; la connessione locale necessaria per l'ottimizzazione delle immagini può essere selezionata tramite `atlas-image` nelle impostazioni del modello. Questa scelta non genera immagini né invia credenziali.

Cerca i progetti locali per titolo, descrizione o numero del mondo indicato in «I miei mondi». Chiama `storyforge_library_open` con `destination: "versions"` per aprire la pagina delle versioni nell’app dopo la conferma dell’autore.

Durante il ripristino del backup completo, viene verificato l'identità del lavoro di controllo e l'opera attiva. Le opere e i documenti degli altri progetti dell'autore vengono conservati insieme al backup. I lavori completi integrati non possono essere acquisiti tramite importazione per ottenere i permessi di operazione.

Quando si importano più copie complete di backup in formato JSON da lo stesso cartella, utilizzare l'autorizzazione di importazione rappresentata da `storyforge_project_import_backup_folder`. L'autore seleziona la cartella all'interno di StoryForge e marca i file; ogni backup confermato viene ripristinato in un'area di lavoro indipendente. Se l'importazione viene interrotta, il codice `recoverOperationId` viene trasmesso alla richiesta successiva, per riprendere la selezione e confermare nuovamente i file rimanenti.

Quando si crea un copione o un fumetto direttamente dall'opera originale, utilizzare l'autorizzazione per un nuovo spazio di lavoro con `storyforge_workspace_create_adaptation_from_original`. L'applicazione può fornire il testo originale, oppure l'autore può scegliere all'interno di StoryForge il formato TXT, Markdown, DOCX o PDF. Dopo aver verificato il testo originale e il destinatario dell'adattamento, l'autore salva separatamente il romanzo originale e la versione adattata. Se l'opera originale è già salvata e l'adattamento viene interrotto, è possibile richiedere nuovamente l'autorizzazione con `resumeOperationId` per ottenere il riconoscimento dell'autore e proseguire nello stesso processo di adattamento. Se successivamente viene apportata una modifica all'opera originale, è necessario riconfermare e verificare nuovamente l'origine dell'adattamento all'interno dello spazio di lavoro dedicato all'opera originale.

- **Codex** Scegli **Copia configurazione Codex** e incollala nelle impostazioni utente di Codex.
- **VS Code** Scegli **Copia configurazione VS Code**, quindi apri **MCP: Open User Configuration** dalla tavolozza dei comandi. Se hai già una configurazione, integra la voce `storyforge`.
- Per **Copilot Global in VS Code**, scegli **Copia configurazione Copilot Global** e integra `mcpServers.storyforge` nel file personale di Copilot `mcp-config.json`. La cartella predefinita è `~/.copilot/`. [Configurazione di VS Code](https://code.visualstudio.com/docs/agents/reference/mcp-configuration)
- **Altri client MCP** Scegli **Copia JSON MCP** e registra il comando stdio nel formato previsto dalle impostazioni utente del client.

Configurare l'accesso con credenziali locali, mantenendo tali informazioni solo nelle impostazioni degli utenti del client. Mantenere il finestra di autorizzazione aperta e online; la connessione non ha un tempo di scadenza fisso. Se si chiude la finestra di autorizzazione, si annulla la connessione o si cambia account, è necessario riconfermare l'autorizzazione. I file sorgente ZIP e il clone Git di GitHub utilizzano lo stesso `npm ci` e `npm run dev`.

Se dopo l'invio non viene ricevuto un ID di operazione, è possibile utilizzare `storyforge_operation_find` per recuperare l'operazione esistente all'interno del range di autorizzazione originale, fornendo il nome completo dell'utile originale (`toolName`) e la chiave della richiesta originale (`originalRequestKey`). Dopo l'aggiornamento della versione del laboratorio, è possibile recuperare il documento precedente utilizzando il nome dell'utile originale.

Nel processo di pianificazione guidato dai personaggi, l'utente può elencare le proposte e le revisioni relative all'opera attuale, richiedere l'accesso al documento originale, modificare l'arco del personaggio o creare una versione aggiornata. L'utente può anche richiedere all'applicazione di generare candidati per capitoli, richiedendo separatamente l'accesso alla risposta originale del modello, alle revisioni e all'adozione. Quando una proposta è stata adottata e inserita nel piano generale, l'autore in StoryForge può verificare il capitolo selezionato; l'utente può poi recuperare il capitolo effettivamente salvato utilizzando l'ID operazione originale.

Nel caso di opere lunghe o di mondi indipendenti nella "linea narrativa → progresso dinamico e punti di incontro", l'utente può utilizzare `storyforge_work_storyline_progress_source` per selezionare capitoli già scritti e richiedere l'applicazione di generazione di proposte, che vengono poi verificate dall'autore, che può esaminare la risposta originale del modello, le modifiche apportate, l'adozione o il rifiuto. Utilizzando `storyforge_story_arc_read` è possibile effettuare un recupero delle fasi ufficiali di progresso, punti di incontro e delle prove del testo salvate.

Analisi della modifica del personaggio segue lo schema di revisione a tre livelli dell'applicazione. L'indicatore di protezione è determinato in base all'andamento effettivo della scrittura; l'autore può scegliere, dal primo livello, i capitoli non ancora scritti da modificare. Dopo un'interruzione formale della scrittura, il client può leggere nuovamente la versione corrente proposta, confermando nuovamente la scelta salvata.

Estrazione delle relazioni tra personaggi utilizza il modello nativo del workspace attuale. Nei workspace multiverso, prima si specifica un gruppo, poi l'autore può verificare, accettare o rifiutare le relazioni proposte. In caso di interruzione nell'iscrizione delle relazioni, il client continua l'operazione con l'ID operazione originale per le scelte già confermate. L'autore può inoltre condividere i nodi, le connessioni e la legenda del diagramma delle relazioni del gruppo attuale.

Generazione di nuovi personaggi utilizza i prompt e le dimensioni originali di StoryForge. L'autore può prima revisionare i candidati, poi confermare e salvare il nuovo personaggio nel gruppo di mondi selezionato. Per un completamento mirato è possibile scegliere le dimensioni da un archivio esistente di personaggi e decidere se riferirsi a storie già scritte. Dopo conferma, l'applicazione verificherà i campi revisionati e li salverà nel personaggio.

Verifica di coerenza del testo utilizza il Fast Guard e l'Analisi Profonda del Editor di capitoli. L'autore può leggere il rapporto originale con citazioni verificate e la risposta originale del modello. In caso di interruzione durante il salvataggio del rapporto, è possibile continuare dal punto di controllo in esecuzione; dopo modifiche al testo, è comunque possibile leggere i rapporti storici a partire dalla versione precedente.

Opere narrative di lunga durata e autonome possono essere cercate nel testo principale tramite `storyforge_work_manuscript_replace_preview`, oppure visualizzate in modo anticipato singole parti, singole capitoli o l'intero libro. L'applicativo client utilizza l'indicatore e i parametri originali per richiedere il prevedimento. Dopo aver ricevuto la conferma da parte dell'autore, viene prima salvato un punto di riferimento, poi scritto il testo principale. È possibile recuperare il punto di riferimento dal history di sostituzione e annullare l'operazione quando le frasi correlate rimangono uguali al risultato della sostituzione.

Supporto per il cambiamento di nome di entità intelligenti per personaggi, posti e termini. Il client può richiedere un anteprima delle influenze native; l'autore verifica successivamente i colpi nel testo, le citazioni strutturate e l'elenco di revisione manuale prima di confermare. L'applicazione salva prima un'immagine di riserva, poi modifica i campi correlati nel file principale del mondo e nell'opera attuale. L'istorico dei cambiamenti conserva il messaggio originale e permette di richiedere l'annullamento dopo un nuovo collegamento.

Durante l'attesa degli strumenti esterni al laboratorio, il client può utilizzare `storyforge_extension_tool_stop_wait` per interrompere l'attesa locale e recuperare lo stato originale della task. Se è presente un'identificazione per una task remota, è possibile richiedere separatamente la consultazione o l'annullamento della task remota.

Per eliminare un workspace o opere all'interno di un workspace, seleziona **autorizzazione all'eliminazione del workspace attuale o delle opere contenute**. Dopo aver visualizzato in anteprima l'ambito specifico, l'autore configura all'interno del kernel le opzioni di destinazione e di backup. Conserva l'ID dell'operazione restituito dal MCP. Entro 24 ore dalla spedizione della richiesta iniziale, lo stesso autore può riconfermare l'accesso alla lista delle opere per leggere nuovamente il certificato di eliminazione locale con tale ID.

<a id="section-2e0c064cdc86f916"></a>

#### Collegarsi da un altro dispositivo

Prima, nell'interfaccia di configurazione del dispositivo dati, accedi a **Impostazioni → StoryForge MCP** e autorizza il range necessario. Trasferisci localmente l'ambiente segreto i valori `STORYFORGE_MCP_ENDPOINT` e `STORYFORGE_MCP_TOKEN` della configurazione generata al processo remoto. Il client remoto utilizza l'URL HTTPS MCP del servizio e si autentica tramite il fornitore OAuth; l'identità del client deve corrispondere esattamente a `CLIENT_ID` impostato nel servizio. Una volta chiuso il finestra di autorizzazione originale o dopo che il client StoryForge ha revocato la connessione, il forwarding delle richieste remote viene interrotto.

Il codice sorgente può avviarsi tramite `npm run mcp:serve-remote`. La versione portatile può eseguire `scripts/storyforge-mcp/serve-remote.mjs` tramite il motore Node incluso nel pacchetto. Al momento dell'avvio vengono letti i seguenti variabili ambientali `STORYFORGE_MCP_REMOTE_`.

| Suffisso | Valore |
| --- | --- |
| `URL`, `TLS_CERT`, `TLS_KEY` | URL HTTPS di MCP usato dal client e percorsi dei file PEM del certificato e della chiave del dominio. |
| `ISSUER`, `INTROSPECTION_URL` | Emittente OAuth ed endpoint HTTPS di verifica conforme a RFC 7662. Il servizio verifica emittente, destinatario e validità temporale del token. |
| `INTROSPECTION_CLIENT`, `INTROSPECTION_SECRET` | Credenziali del server delle risorse per autenticarsi presso l’endpoint di introspezione OAuth. |
| `SUBJECT`, `CLIENT_ID` | Valori `sub` dell’utente OAuth e `client_id` dell’IDE autorizzati per questa connessione locale. Il client richiede `storyforge:connect`. |
| `BIND`, `PORT` | Facoltativo. Il servizio ascolta per impostazione predefinita su `127.0.0.1` e sulla porta dell’URL HTTPS. Scegli l’interfaccia in base alla distribuzione. |

L'autorizzazione originale viene verificata all'interno della finestra StoryForge autorizzata. Per operazioni lunghe viene eseguito un riacquisizione con l'ID operazione originale; in caso di disconnessione del dispositivo viene restituito uno stato non disponibile. Quando il token scade durante l'attesa di una risposta, il client può riconfermare l'autorizzazione e successivamente eseguire la query sull'operazione originale, oppure riprovare utilizzando la chiave richiesta originale. [Normativa MCP di trasmissione](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http) · [Normativa MCP di autorizzazione](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization)

<a id="section-f0a6e527b7f5bd51"></a>

##### Usare il sito HTTPS, la PWA o Android come dispositivo per i dati

Nella sezione **Impostazioni → StoryForge MCP** inserire l'indirizzo MCP remoto e il codice di coppia temporaneo, poi selezionare l'ambito di autorizzazione. Configurare l'IDE o l'agente utilizzando lo stesso indirizzo MCP HTTPS e far effettuare l'accesso OAuth dal client. Il codice di coppia rimane sul dispositivo dati.

Nel contesto di un servizio remoto gestito autonomamente, continua l'uso delle configurazioni TLS e OAuth indicate nella tabella precedente, impostando l'endpoint OAuth come l'indirizzo completo del MCP. Il modello di pairing web utilizza le seguenti impostazioni `STORYFORGE_MCP_REMOTE_`, in modo che il servizio riceva l'autorizzazione dal web page corrente.

| Suffisso | Valore |
| --- | --- |
| `BROWSER_ORIGIN` | Origine del dispositivo dei dati mostrata nelle impostazioni, ad esempio `https://storyforge.example`. |
| `BROWSER_PAIRING_CODE` | Codifica 32 byte casuali in Base64URL senza riempimento per ottenere 43 caratteri. Per l’ultimo segmento del percorso MCP usa i primi 32 caratteri esadecimali dello SHA-256 del codice. |
| `BROWSER_PAIRING_STATE_DIR` | Cartella privata persistente sul dispositivo che ospita il servizio. Contiene i contrassegni degli abbinamenti già usati. |

Quando si utilizza una coppia di pagine, rimuovi le configurazioni locali di stdio nel contesto di servizio, specificando i codici `STORYFORGE_MCP_ENDPOINT` e `STORYFORGE_MCP_TOKEN`. Il codice di coppia sarà disponibile entro 15 minuti dopo l'avvio del servizio. Ogni nuova coppia verrà assegnata a un nuovo codice e a un nuovo indirizzo; le connessioni esistenti rimarranno dirette soltanto al finestra originale dell'autore. L'approvazione, il ricevimento e i dati dell'opera verranno continuamente gestiti da tale finestra.

Durante l'importazione di un backup completo, in StoryForge seleziona il JSON originale, verifica il file e i risultati del controllo preliminare, poi conferma. Quando si crea o si aggiunge un lungo testo a partire da un file TXT o Markdown, l'applicazione mostra inizialmente il numero di capitoli riconosciuti nel testo originale. Dopo aver selezionato l'area di lavoro, è possibile cercare il testo principale, leggere i capitoli, esportare il pacchetto dell'area di lavoro e visualizzare lo stato originale delle attività di creazione.

È possibile aprire un capitolo specificato di un'opera lunga o breve all'interno della finestra di autorizzazione. Per aprire un capitolo breve, si utilizzano le revisioni presenti nell'elenco dei capitoli; per modificare un breve capitolo con stato di archiviazione, è necessario riaprirlo dallo schermo delle versioni per poterlo modificare. Dopo l'apertura del motore di editing, il client può leggere lo stato attuale del capitolo, il modo di editing e lo stato di annullamento. Se si seleziona un testo, è possibile verificare e approvare il testo condiviso all'interno di StoryForge; il rilevamento della selezione mantiene lo stato di salvataggio del draft attuale. Gli annullamenti e i ripristini richiedono conferma, vengono eseguiti secondo l'istoria originale del motore di editing e vengono salvati automaticamente; il client può verificare la versione finale del testo tramite l'ID operazione originale.

L'utente può anche richiedere di sostituire il testo selezionato. L'autore in StoryForge conferma il testo originale selezionato e il contenuto da sostituire. Il modulo a formattazione ricca accetta testo semplice, mentre i due modi in Markdown accettano Markdown. La sostituzione viene registrata nell'istoria di annullamento originale e nel processo di salvataggio del testo.

Dopo aver ottenuto l'autorizzazione all'operazione in un'area di lavoro a lungo raggio o in un'area breve ancora modificabile, l'autore può approvare la condivisione di un'area del testo salvata. L'applicazione verifica la posizione dell'area di editing nell'originale e restituisce un `savedTarget` richiedendo un'elaborazione locale, una riscrittura o un controllo. L'applicazione ripete la conferma del modello chiamato e accetta i candidati solo dopo che l'autore ha effettuato la conferma.

L'utente può modificare lo stato di un capitolo in risposta a richieste di revisione presenti nell'elenco dei capitoli. Dopo che l'autore ha confermato, l'applicazione salva prima le modifiche apportate dall'autore prima di verificare le revisioni del capitolo. Se le revisioni presentano variazioni, è necessario riconfermarle. Lo stato salvato viene poi utilizzato dal flusso originale di apprendimento dello stile narrativo.

In progetti a lungo o breve raggio, il cliente può richiedere all'autore di condividere il testo originale delle note o degli appunti per capitolo, oppure richiedere modifiche alle note, creare appunti per capitolo o per l'opera, cambiare colore, posizionare in primo piano o eliminarli. Dopo il salvataggio, è possibile recuperare il messaggio di conferma tramite l'ID dell'operazione originale. Per conservare un breve racconto, è necessario riaprire nuovamente il bozzetto dalla pagina delle versioni prima di poter modificare le note.

Durante il recupero dei pacchetti del workspace vengono verificati lo summary dei file, il capsule di recupero e il legame dei documenti. L'applicazione ricostruisce i progetti mancanti utilizzando l'identità originale del workspace; i progetti già esistenti possono essere aperti direttamente dal repository delle opere.

Nelle browser che supportano cartelle locali, l'autore può selezionare, cambiare o rimuovere il collegamento al percorso attuale del workspace in StoryForge. MCP può eseguire un'analisi delle differenze native e, dopo aver ottenuto l'approvazione dell'autore, scrive un'immagine completa o le modifiche del progetto verificate nel percorso. Dopo l'elaborazione, viene restituito il valore di verifica dell'immagine o il messaggio di sincronizzazione nativo. Se il browser revoca i permessi sul percorso collegato, il client può utilizzare il comando `storyforge_project_folder_reauthorize` per richiedere all'autore il ripristino dei permessi di lettura o di lettura/scrittura, e successivamente richiedere nuovamente il backup o la sincronizzazione.

Analisi di documenti lunghi disponibile in formato TXT, Markdown, CSV, PDF, Word o XLSX. L'applicazione verifica i risultati estratti, conserva l'originale e prepara un riferimento per l'opera o il progetto corrente. Ogni blocco viene inviato, vengono mostrati i candidati, vengono accettati e l'originale viene esportato con conferma. Lo stato e l'originale salvati possono essere letti dopo un riavvio.

L'autore di opere lunghe può all'interno dell'applicazione confrontare il testo originale con il contenuto da salvare, confermare poi sostituire il corpo del testo con un semplice testo o con Markdown di StoryForge. La sostituzione di testi in bulk riutilizza i campi sostituibili originali e la anteprima, ma solo i contenuti confermati vengono salvati. Prima di eseguire entrambe le operazioni, viene creato un'immagine di riserva originale.

Il documento di conferma della sostituzione bulk può essere ricercato nuovamente all'interno dello stesso spazio di lavoro dopo un nuovo autorizzazione. Dopo che l'autore ha confermato, è possibile revocare solamente i campi coinvolti nella sostituzione. L'applicazione verificherà prima il contenuto attuale di tali campi, preservando le modifiche successive aggiunte.

Dopo l'attivazione del multiverso, l'Agente può verificare il catalogo dei mondi o specificare un gruppo di mondi tramite `storyforge_world_structure_generation_source`, poi richiedere suggerimenti sui mondi nativi o un'espansione a sei campi. L'autore può leggere e verificare le proposte iniziali e la risposta originale del modello. I suggerimenti sui mondi vengono adottati in base agli elementi selezionati, mentre l'espansione a sei campi viene applicata al gruppo di mondi dopo che l'autore ha effettuato la conferma.

È possibile consultare le regole delle forze e i percorsi di perfezionamento in opere lunghe o monolitiche, e leggere il documento originale dopo aver ricevuto l'approvazione dell'autore. Per le opere lunghe è possibile generare candidati basati sulle regole originali, su singoli livelli di potere o su interi percorsi. L'aggiunta di un nuovo livello di potere utilizza un'identità preassegnata; per eliminare un livello di potere è necessario prima verificare le riferimenti coinvolte tramite l'applicazione, poi confermare l'adozione.

Ogni opera e mondo autonome possono essere salvati manualmente dopo la conferma dell'autore, per l'elenco delle forze o delle regole, per la creazione e l'editing di percorsi di perfezionamento, per l'aggiunta o la modifica di livelli, nonché per l'eliminazione di livelli o percorsi già verificati. StoryForge salva un'immagine del momento precedente le modifiche; dopo la submit, è possibile leggere nuovamente il record originale e le citazioni delle modifiche.

«Verità e Fantasia» supporta l'editing delle referenze reali, delle modifiche immaginate, delle priorità di conflitto, delle note aggiuntive e delle dimensioni personalizzate, raggruppate per mondo originale. Dopo aver confermato l'autore può leggere nuovamente le regole salvate, l'elenco generato dall'IA o il bozzetto attuale non salvato, oppure riprovare il salvataggio o abbandonare il bozzetto.

Dopo la correzione finale di un manoscritto a lungo raggio, è possibile generare proposte a partire da riassunti o eventi del calendario narrativo selezionati nel piano di influenza originale. L'autore può verificare la risposta modello e l'obiettivo originale, prima di confermare l'adozione o rifiutare. In caso di interruzione dopo l'adozione confermata, è possibile proseguire nel completamento della missione e recuperare il certificato di applicazione.

Storico delle versioni supporta la creazione di snapshot manuali, il confronto con un riassunto dell'originale, l'esportazione e il ripristino in un'area di lavoro indipendente. L'eliminazione di un snapshot specificato richiede una conferma all'interno dell'applicazione.

L'elaborazione del testo, le modifiche al materiale e al contesto mondiale, la generazione dei mappe, l'adozione e l'esportazione del materiale originale vengono confermate all'interno dell'applicazione. L'utente utilizza l'ID dell'operazione restituita per verificare lo stato, e per leggere il materiale originale in parti tramite riferimenti ai documenti e per verificare lo hash di controllo. Dopo aver salvato il file, è possibile richiamare `storyforge_attachment_release` per rilasciare i riferimenti temporanei.

All'interno del editor principale per opere lunghe o mondi indipendenti, è possibile utilizzare `storyforge_work_chapter_organization_focus_get` per verificare le carte di interesse attualmente associate e quelle aggiunte manualmente. Con `storyforge_work_chapter_organization_focus_change` è possibile richiedere l'aggiunta o la rimozione di una carta di interesse manualmente; dopo che l'autore ha confermato, la modifica viene rilevata nello stesso editor. Appena si apre un capitolo salvato, è possibile utilizzare `storyforge_work_chapter_organization_status` per ottenere le revisioni dell'editor, seguite da una richiesta di `storyforge_work_chapter_organization_start`. Dopo che l'autore ha effettuato la conferma e la verifica, StoryForge apre il testo originale o riorganizzato secondo le carte di interesse attuali. Il client può leggere, dopo ulteriore conferma, il testo originale e la risposta del modello, e successivamente utilizzare `storyforge_work_chapter_organization_adopt` per inviare l'elemento selezionato. Dopo che l'autore ha verificato e confermato, il testo viene registrato. In caso di interruzione del processo, è possibile richiedere il proseguimento utilizzando l'ID operazione originale, e infine leggere il risultato effettivamente registrato. È possibile utilizzare `storyforge_operation_cancel` per annullare una richiesta in attesa di conferma o per interrompere l'attesa di un'organizzazione avviata nello stesso collegamento. Quando la richiesta del modello è stata inviata ma non è disponibile la risposta originale, StoryForge restituisce lo stato di attesa di verifica, mantenendo la missione originale per un eventuale rileggimento.

L'autore può scegliere un layout di riferimento in formato JSON, verificare l'assetto e la versione mappa corrente, quindi importarlo. Quando esporta il catalogo in formato PNG è possibile specificare lo stile, il terreno di riferimento, i livelli e la dimensione del testo. L'immagine originale e il fondo accettato vengono esportati separatamente; i pacchetti di fondo sono basati sul terreno corrente e sul valore di verifica del fondo.

Dopo aver aperto l'insieme delle mappamondi in un mondo a lungo raggio o autonomo, `storyforge_world_map_view_status` può leggere il numero di punti isolati presenti nella disposizione attuale e il numero di revisioni. Utilizzando tale revisione, si richiede `storyforge_world_map_view_offshore_read`; dopo che l'autore ha confermato, è possibile leggere l'elenco originale presente nell'insieme "verifica dei punti isolati".

L'ottimizzazione grafica delle mappamondi utilizza immagini selezionate all'interno dell'applicazione o fornite dallo scrittore da una mappa locale. Le pagine mappali nello stesso finestra dello scrittore e quelle del MCP possono confrontarsi su un insieme comune di candidati. Il client utilizza `storyforge_world_map_paint_state` per individuare i candidati attuali per la mappa, il terreno e lo stile, che vengono poi letti dallo scrittore o accettati dopo la conferma. Lo scrittore può anche visualizzare e utilizzare candidati preparati dal MCP direttamente nella pagina mappa. Le mappe di riferimento precedenti sono visualizzate soltanto nella finestra attiva dello scrittore; il client può esportare in formato PNG un valore di verifica temporaneo della mappa base, oppure utilizzare `artworkState: "temporary"` per esportare il pacchetto originale della mappa.

I registri dei luoghi supportano la lettura, l'editing e il trasloco. Prima di eliminare un luogo, vengono elencati i riferimenti diretti e quelli che influiscono sullo stesso sottoalbero. I luoghi lunghi possono essere estratti dal testo salvato, con conferma separata delle chiamate al modello, della rivelazione delle risposte originali e dell'adozione per singola riga. I fatti generati durante la rassegna dei capitoli vengono inseriti nel registro dell'opera, e quando vengono confermati o negati, vengono conservati i documenti originali di riferimento.

Capitoli lunghi e mondi indipendenti possono essere utilizzati con il Laboratorio di Outline a cinque fasi all'interno del capitolo corrente. Usare `storyforge_work_chapter_open` per aprire il capitolo, poi `storyforge_work_scene_outline_workshop_get` per ottenere lo stato della finestra e le revisioni. L'autore può verificare la generazione progressiva, esaminare in anteprima e modificare il messaggio corrente, leggere la versione originale, scegliere tentativi storici e adottare la scena finale. I bozzi intermedi vengono gestiti attraverso la sessione della finestra del laboratorio, mentre la versione finale viene accettata e scritta indietro nel capitolo originale, insieme ai vincoli non modificabili.

I raccolti e i raccolti brevi possono essere derivati in mondi indipendenti dopo la verifica delle revisioni dell'originale. Per i mondi indipendenti, è possibile anticipare l'ambito dei dati da congelare, confermarlo e congelare, quindi pubblicare la versione locale. Per cercare risorse congelate, utilizzare l'ID di versione e il valore di controllo del contenuto; per leggere il testo originale è necessario confermarlo all'interno dell'applicazione. Dopo l'approvazione originale dei raccolti brevi, l'autore può confermare la versione locale di pubblicazione.

Nella pagina di autorizzazione del mondo indipendente per la versione di sviluppo del codice, l'uso di `narrative-preview=1` consente di connettersi al compilatore narrativo nativo. Utilizzare `storyforge_world_narrative_compile_preview` per verificare l'ambito semantico, la fonte dell'opera e il benchmark di riferimento, dopodiché avviare il processo dopo conferma da parte dell'autore. È possibile eseguire ricerche e continuare il compito attivo, leggere i certificati di compilazione e apportare modifiche agli effetti. Dopo completamento, è possibile confermare separatamente il salvataggio come versione locale modificata.

Prima dell'esportazione del pacchetto condiviso, viene mostrato il nome dell'autore, la licenza e l'uso specifico per ogni elemento. Dopo aver scelto un pacchetto condiviso localmente, è possibile confermare il salvataggio come fonte di sola lettura, oppure creare un mondo modificabile separato se il pacchetto originale permette le modifiche. Le fonti salvate possono essere esportate esattamente come dichiarato.

Un'area di lavoro per racconti può generare intenzioni creative, progettazione narrativa, carte di capitolo, testi completi, versioni di revisione o proposte di riscrittura mirate tramite richieste dell'MCP. Chiamate al modello, lettura delle versioni proposte e adozione o rifiuto avvengono rispettivamente confermati all'interno di StoryForge. Quando il manoscritto o la versione iniziale dell'autore subisce variazioni, è necessario verificare nuovamente l'area di lavoro per racconti.

Nel workspace della fiction è possibile prevedere l'intervallo originale adattato, creare opere di sceneggiatura, fumetti o drammaturgia dopo aver ricevuto la conferma dell'autore, e ripercorrere la versione originale e le impostazioni effettive di adattamento. Nel workspace di adattamento è possibile richiedere, in base a una versione precisa, la prova dell'opera originale. I fumetti possono essere esportati in PDF, PNG, WebP, CBZ, JSON, script e HTML per stampa a partire dalla versione pubblicata. L'importazione di immagini originali e l'approvazione delle immagini utilizzate vengono rispettivamente verificate.

Il bozzetto attuale del tavolo di lavoro per fumetti può essere esportato come script e struttura JSON tramite `storyforge_comic_draft_export`. Dopo che la verifica visiva QA sarà completata, è possibile esportare anche PNG ZIP, WebP ZIP, CBZ e HTML per stampa originale. L'autore verifica il nome del file e il formato all'interno di StoryForge prima della conferma.

<a id="section-c9d595f176898f8a"></a>

### Collegare l’IA per la prima volta

1. Fai clic su **«Modelli e impostazioni locali»** in alto a destra nella pagina iniziale, oppure apri **«Impostazioni»** a sinistra nell’area di lavoro Narrativa lunga.
2. Seleziona un fornitore. Per il canale API, inserisci la tua chiave API, l’URL di base e il nome del modello. Il canale Codex locale rileva l’accesso a ChatGPT e ti consente di selezionare un modello senza inserire una chiave. Il modello deve essere effettivamente utilizzabile dal tuo account.
3. Esegui il test di connessione per controllare la configurazione, poi prova una generazione su piccola scala per verificare il risultato dell’attività. Una connessione riuscita non garantisce che il saldo e la lunghezza dell’output siano sufficienti o che tutte le funzionalità necessarie per le attività siano disponibili.
4. In caso di errore tra origini diverse, segui le indicazioni nella pagina delle impostazioni per usare il proxy locale. Non inserire la chiave API nella descrizione di un’opera, in un prompt o in un commento pubblico.

Per maggiori dettagli, vedi [Modelli e costi](#section-b3344a94fa0a17e0) qui sotto.

<a id="section-e66f1d8f253abd43"></a>
<a id="scegli-da-dove-iniziare"></a>
<a id="products"></a>

## Parti dal tuo obiettivo

![Pagina iniziale attuale di StoryForge: accesso alle opere indipendenti, al motore del mondo e alle esperienze interattive](./website-docs/public/assets/current/it/home-current.png)

| Cosa vuoi fare | Da dove iniziare | Cosa ottieni |
|---|---|---|
| Scrivere un romanzo, un romanzo online o una serie di storie | Narrativa lunga → Biblioteca delle opere → Nuova opera di narrativa lunga | Dall’ambientazione, dai personaggi e dalle scalette di volumi e capitoli fino al manoscritto, con la gestione continua di anticipazioni, fatti e stati dei personaggi |
| Portare a termine una storia dalla struttura compatta | Narrativa breve → Biblioteca delle opere → Nuova opera di narrativa breve | Progettazione della storia, schede dei capitoli, scrittura capitolo per capitolo, revisione e correzione, ed esportazione del testo finale |
| Adattare un romanzo esistente in una sceneggiatura | Sceneggiatura → Biblioteca delle opere | Analisi della fonte, pianificazione dell’adattamento, scrittura delle scene ed esportazione in Fountain, in FDX o per la stampa |
| Adattare un romanzo esistente in un fumetto | Fumetto → Biblioteca delle opere | Suddivisione in pagine, storyboard, riferimenti visivi dei personaggi, immagini e lettering, ed esportazione della versione storyboard o della versione visiva |
| Preparare materiali di produzione video per fumetti animati o fiction brevi | Materiali per fumetti animati → Biblioteca delle opere → Studio di produzione di fumetti animati | Ambientazione della serie, sceneggiature per episodio, materiali con controllo delle versioni, storyboard, fotogrammi di riferimento e pacchetti di input per strumenti esterni |
| Costruire un mondo narrativo riutilizzabile | Motore dei mondi → I miei mondi → Nuovo mondo | Ambientazione, personaggi e regole indipendenti; dopo la conferma, il tutto viene fissato in una versione del mondo utilizzabile come riferimento |
| Combinare liberamente le fasi di creazione della narrativa lunga | Narrativa lunga → Area di lavoro della narrativa lunga → Creazione a nodi | Collega materiali e azioni di generazione in un grafo visivo a nodi e riutilizza i dati e le funzionalità della narrativa lunga |
| Giocare prima un tratto di una storia già pronta | Gioco di ruolo da tavolo → Biblioteca delle opere o Gioca | Porto nella nebbia: L’ultima luce, con un Custode IA, indagini, compagni, segreti e scelte sul finale |
| Creare interazioni con personaggi o giochi testuali | Chat con i personaggi, Città IA o AVG; le avventure testuali e i mondi aperti sono in sviluppo | Crea un’esperienza indipendente a partire da un mondo consolidato e prova ogni prodotto in base alla sua fase di sviluppo |

**Se vuoi solo scrivere narrativa, non è necessario creare prima un motore del mondo.** Dalla narrativa lunga o breve si può derivare un mondo dopo la conferma dell’autore; sceneggiature e fumetti hanno ciascuno un processo di adattamento indipendente. Non serve creare un mondo neppure per giocare a un gioco di ruolo da tavolo già incluso.

<a id="section-8672f5bebf7c9963"></a>
<a id="la-tua-prima-sessione-di-scrittura"></a>
<a id="first-session"></a>

## La tua prima creazione

![Biblioteca di narrativa lunga: crea un’opera nella pagina del prodotto](./website-docs/public/assets/current/it/longform-create-current.png)

Prendendo come esempio il formato lungo, puoi completare il primo round in questo modo:

1. **Crea un’opera**: apri «Narrativa lunga» in alto, fai clic su «Nuova opera di narrativa lunga» nella biblioteca e inserisci un nome. Puoi impostare la cartella del progetto in seguito.
2. **Descrivi cosa vuoi scrivere**: nell’area di lavoro di narrativa lunga, organizza obiettivi, riferimenti e requisiti nelle sezioni «Panoramica dell’opera», «Ispirazione e riferimenti» e «Progettazione della storia». Compila solo ciò che ti serve per quest’opera: non devi definire tutto in anticipo.
3. **Costruisci la struttura della storia**: definisci il conflitto, i personaggi e le motivazioni in «Progettazione della storia» e «Progettazione dei personaggi», poi apri «Scaletta» per organizzare volumi e capitoli. Puoi scrivere la scaletta di persona oppure chiedere proposte all’IA, modificarle e confermarle.
4. **Scrivi il primo capitolo**: apri «Capitoli» e sviluppa il testo a partire dalla scaletta generale e da quella dettagliata usando gli strumenti di generazione, continuazione o modifica. Esamina ogni proposta prima di decidere se accettarla.
5. **Tieni traccia delle conseguenze**: verifica cosa cambia con questo capitolo nei fatti, nello stato dei personaggi, nelle relazioni e nelle anticipazioni narrative. Conferma cosa conservare come base per il capitolo successivo.
6. **Porta con te l’opera**: apri «Versioni ed esportazione», esporta il testo in Markdown o TXT e salva una copia di sicurezza completa in JSON.

Le schermate usano l’opera isolata «Lettere dal faro · Demo dell’interfaccia» per mostrare l’interfaccia attuale così com’è; le opere integrate disponibili per la lettura si trovano in «Home → Opere di esempio».

<a id="section-f12c714325396bed"></a>
<a id="cosa-fa-ogni-prodotto-per-la-tua-opera"></a>

## Cos’altro fa StoryForge per aiutarti a creare

Quando una storia si allunga, occorre ritrovare gli indizi seminati molto tempo prima. Quando un romanzo diventa una sceneggiatura, bisogna riorganizzare conflitti e scene. Anche un fumetto con splendide immagini ha bisogno del giusto ordine di lettura, dei dialoghi e della continuità. Per rispondere a queste esigenze concrete, StoryForge ha creato flussi di produzione distinti per i vari prodotti, tutti basati su un’infrastruttura di esecuzione IA comune, tracciabile e ripristinabile.

<details>
<summary>Mostra le principali scelte progettuali e il valore pratico di ciascun prodotto</summary>

| Prodotto | Principali soluzioni progettuali implementate | Vantaggi per chi lo usa |
|---|---|---|
| Narrativa lunga | Testo sorgente, fatti strutturati, riepiloghi su più livelli e recupero su richiesta; riordino dopo ogni capitolo e analisi delle ricadute successive | Recuperare i riscontri precedenti per dare continuità a personaggi, anticipazioni, trame principali e secondarie; capire che cosa comporta ogni modifica |
| Nodi (anteprima) | Nodi visivi associati alle azioni formali della narrativa lunga, con opera, memoria e flusso di adozione delle proposte condivisi | Suddividere la generazione in passaggi, combinare i risultati intermedi e proseguire la creazione a partire da un’opera esistente |
| Narrativa breve | Contratti specifici per lunghezza e capitoli, conferma capitolo per capitolo, revisione con riscontri nel testo sorgente e verifica del manoscritto finale | Sviluppare un’idea in un racconto di lunghezza controllabile, in cui sia possibile individuare i problemi ed esportare le versioni |
| Sceneggiatura | Blocco del testo sorgente e collegamento tra fatti e nessi causali, decisioni di adattamento, beat, scene e testo strutturato della sceneggiatura | Risalire alla motivazione di ogni taglio o modifica e valutare separatamente la fedeltà all’originale e l’efficacia drammatica |
| Fumetto | Produzione per fasi dalla sceneggiatura alle vignette, schede visive dei personaggi, ordine di lettura esplicito e livello di lettering separato | Intervenire separatamente su narrazione, immagini e dialoghi; rifare una singola vignetta e verificare la leggibilità dell’intera pagina |
| Motore dei mondi | Istantanee semantiche con provenienza, versioni immutabili dei mondi e accesso in base alle esigenze del prodotto | Usare lo stesso mondo come riferimento per più opere e sapere quale versione dell’ambientazione è stata usata in ogni produzione |
| Prodotti interattivi (anteprima) | Regole, conoscenze dei personaggi, eventi, salvataggi e stati della messa in scena distinti | Far sì che le azioni abbiano conseguenze registrabili e che giocatori e rami diversi abbiano esperienze indipendenti |

Le sezioni seguenti illustrano, per ciascun prodotto, questi meccanismi, i punti da cui accedervi e i limiti attuali. Puoi anche consultare direttamente [l’architettura del framework di esecuzione Harness e il ciclo di verifica della coerenza a lungo termine](#section-28fbf09dfe7c9c53) e verificare l’implementazione nel codice sorgente e nei test di regressione.

</details>

<a id="section-6c687a867b51f1f4"></a>
<a id="romanzi-e-nodi"></a>

## Narrativa lunga e nodi

<a id="section-8faf3df0b8a9d806"></a>

### Scrivere passo dopo passo, dall’ambientazione al testo narrativo

![Narrativa lunga passo dopo passo: navigazione nell’ambientazione, struttura di volumi e capitoli e scaletta modificabile](./website-docs/public/assets/current/it/longform-outline-current.png)

Lo spazio di lavoro per la narrativa lunga riunisce i contenuti da consultare più volte durante la scrittura:

| Fase creativa | Strumenti principali | Utilità per l’autore |
|---|---|---|
| Idee e ricerca | Analisi a ritroso degli spunti, riferimenti del progetto, analisi dei documenti, archivio di materiali con ricerca | Trasformare idee sparse e riferimenti in una base per la scrittura successiva |
| Mondo e ambientazione | Origini del mondo, ambiente naturale e culturale, cronologia storica, mappa del mondo, luoghi importanti | Gestire l’ambientazione e le relazioni spaziali interne all’opera |
| Storia e personaggi | Progettazione della storia, trama principale e sottotrame, generazione e schede dei personaggi, rete di relazioni, narrazione guidata dai personaggi | Collegare le motivazioni dei personaggi, i conflitti e la pianificazione della trama |
| Scaletta e scrittura | Scalette dei volumi e dei capitoli, scalette dettagliate, modifica dei capitoli, continuazione, ampliamento, riscrittura e rifinitura | Alternare piano generale e scrittura capitolo per capitolo per adeguarli a vicenda |
| Gestione della continuità | Anticipazioni, archivio dei fatti, tabelle di stato, inventario, cronologia della storia, riordino dopo ogni capitolo | Seguire i fatti già narrati e i cambiamenti per ridurre omissioni e contraddizioni nella narrativa lunga |
| Stile e controllo | Apprendimento dello stile, regole di scrittura, raccolta di prompt, visualizzazione del contesto, assistente IA conversazionale | Precisare i propri requisiti di scrittura, verificare e scegliere gli input e i risultati dell’IA |
| Salvataggio e ripristino | Salvataggio automatico, cronologia delle versioni, backup completo, area di lavoro con memoria locale | Conservare l’opera e il processo creativo per facilitare il backup e la ripresa del lavoro |

<a id="section-924ef27efaf6d686"></a>

### Memoria per la narrativa lunga: gli indizi iniziali restano fondati e le modifiche successive sono tracciabili

**Crea un sistema di riferimento a quattro livelli per mantenere la continuità tra i capitoli.** Il manoscritto conserva le evidenze originali; fatti, relazioni tra i personaggi, eventi, trama principale e trame secondarie vengono registrati come stato strutturato; i riepiloghi dei capitoli, dei volumi e dell’intera opera aiutano a orientarsi; l’indice di ricerca recupera i passaggi pertinenti. Per le attività di generazione, Context Gateway consulta prima il catalogo, legge i dettagli quando servono e registra le fonti effettivamente utilizzate. I riepiloghi e gli indici vengono verificati mediante le impronte del testo originale. Se sono obsoleti o mancanti, resta possibile consultare il testo originale.

Per esempio, se un vecchio oggetto ricompare nella seconda metà di un’opera, il processo di ricerca può individuare il passaggio precedente e rileggere il testo originale per verificare chi ne fosse in possesso, cosa fosse stato concordato e quando fosse apparso. I risultati vengono filtrati anche in base all’opera e ai limiti temporali del capitolo, riducendo il rischio di mescolare contenuti di altre opere o di anticipare sviluppi successivi. L’autore può verificare quali riscontri siano stati trovati e cosa manchi ancora.

**Definisci un processo di conferma per decidere cosa fare dopo aver finito di scrivere un capitolo.** Una volta che l’autore ha accettato il testo del capitolo, il riesame propone modifiche a fatti, stati dei personaggi, relazioni, oggetti, cronologia, anticipazioni e trame principali e secondarie, tra le altre cose. Spetta poi all’autore confermarle. Gli scostamenti nelle trame e le modifiche all’ambientazione vengono analizzati per valutarne le conseguenze future: la storia già confermata resta invariata, i piani per il seguito che richiedono modifiche vengono contrassegnati come in sospeso e l’autore decide come rivederli.

Se, ad esempio, sveli un segreto in anticipo, puoi verificare quali scalette dei capitoli futuri e quali indizi narrativi vanno ritoccati, per poi intervenire su ciascuno. La versione viene controllata durante la generazione, la modifica e l’applicazione delle modifiche al testo originale. Se il testo cambia in attesa della conferma, la proposta non più aggiornata viene bloccata per evitare che sovrascriva le ultime modifiche.

Punti di accesso all’implementazione: [Recupero del contesto per la narrativa lunga](./src/lib/context-gateway/narrative-retrieval.ts), [Riordino dopo il capitolo](./src/lib/ai/chapter-memory/run-chapter-memory.ts) e [Contratto di prodotto e limiti di accettazione per la narrativa lunga](./docs/products/LONGFORM-AND-NODE.md).

Per la narrativa lunga sono state completate la validazione della pipeline tecnica principale attuale e le verifiche su 100.000, 300.000 e 1.000.000 di caratteri. Ciò conferma che i flussi di gestione e ricerca dei dati hanno le basi tecniche per scalare. La qualità letteraria effettiva, la coerenza sul lungo periodo e i costi dipendono ancora dall’opera, dal modello e dalla revisione dell’autore. Non significa che si possa «generare con un clic un’opera di qualità da un milione di caratteri».

<a id="section-2c8c7ee9ed5062ba"></a>

### Scrittura a nodi: disponi il flusso di lavoro della narrativa lunga sulla tela

La modalità a nodi consente di esaminare, scomporre e combinare i risultati intermedi: collega i materiali, le fasi di generazione e le elaborazioni successive e controlla gli input e gli output di ogni fase. Le azioni ufficiali dei nodi sono legate allo Skill formale del dominio Narrativa lunga e utilizzano la stessa opera, lo stesso contesto e lo stesso meccanismo di accettazione esplicita delle proposte. Chi sviluppa estensioni per i nodi rispetta gli stessi limiti.

Questa architettura permette a «Passaggi standard» e «Orchestrazione libera» di condividere funzionalità: gli autori possono organizzare flussi di lavoro più dettagliati intorno a personaggi, scene o capitoli, e i miglioramenti qualitativi apportati a un’azione di generazione formale possono essere riutilizzati da entrambi i punti di accesso. Le bozze dei nodi sperimentali non possono essere adottate direttamente come contenuti ufficiali dell’opera.

Questa è un’**anteprima**. L’interoperabilità completa tra le modalità è ancora in fase di verifica. Per la scrittura quotidiana, puoi iniziare dalla modalità passo passo ed esplorare i flussi di lavoro a nodi quando avrai preso dimestichezza.

<a id="section-0fdaff4e29d42c06"></a>

## Narrativa breve, sceneggiature e fumetti

Ciascuna delle tre tipologie di prodotto ha una voce dedicata in «Nuovo», con una propria struttura dell’opera e modalità specifiche di revisione ed esportazione.

<a id="section-8725d1357522a2ed"></a>
<a id="narrativa-breve-un-percorso-verificabile-fino-alla-conclusione"></a>

### Narrativa breve

La narrativa breve dispone di un processo di produzione dedicato alle storie autonome di **5.000–25.000 caratteri in 3–8 capitoli**. Comprende i requisiti creativi, la progettazione della storia, la pianificazione dei capitoli, la stesura, la revisione dell’intera storia e la riscrittura mirata.

- **Rendere la lunghezza prevista un requisito per il completamento.** Conferma prima i requisiti di scrittura e la progettazione della storia, poi genera, modifica e accetta esplicitamente i capitoli uno alla volta. Il controllo di completamento rileva la lunghezza effettiva del manoscritto e verifica che le schede dei capitoli e il testo siano completi. Mostra lo scostamento dal numero di caratteri previsto per aiutare l’autore a tenere sotto controllo la lunghezza dell’opera di narrativa breve.
- **Collegare le osservazioni editoriali al testo originale.** Ogni problema è accompagnato da un riferimento al capitolo e da elementi che lo documentano; le riscritture riguardano capitoli specifici. Il verbale di revisione è associato all’impronta del contenuto di questo manoscritto. Dopo aver modificato il testo occorre ripetere la revisione, così da non approvare una nuova bozza sulla base di un vecchio rapporto.
- **Conservare una versione definitiva pronta per la consegna.** Capitoli mancanti, proposte in sospeso e problemi gravi irrisolti bloccano la pubblicazione. Una volta superati i controlli, viene aggiunta una nuova versione congelata dell’opera. Puoi conservarla mentre prosegui con le revisioni ed esportare l’opera in **Markdown, TXT o JSON**.

Per chi scrive, lo spazio di lavoro risponde continuamente a tre domande: quale capitolo manca ancora, dove occorre intervenire e questa versione è già completa? Punti di accesso all’implementazione: [Produzione e verifica del completamento della narrativa breve](./src/lib/short-novel/service.ts), [Catena di esecuzione IA indipendente](./src/lib/agent/run/short-novel-durable.ts).

<a id="section-9661902c51dc1677"></a>
<a id="sceneggiature-adattamenti-tracciabili-e-scene-strutturate"></a>

### Adattare un romanzo in sceneggiatura

Dopo che hai selezionato la fonte da un romanzo locale, il sistema congela il contenuto e l’ambito di questo adattamento. Poi organizza il testo originale in fatti, nessi causali e decisioni di adattamento tracciabili, passando gradualmente agli snodi narrativi, alle schede delle scene e al testo completo delle scene.

- **Salva le scelte di adattamento in schede separate.** Collega al testo di partenza i fatti chiave, le motivazioni dei personaggi e i nessi di causa ed effetto. Mantieni le decisioni su tagli e modifiche collegate agli snodi narrativi e alle scene che seguono. L’autore può esaminare le ragioni per cui si sono accorpati dei personaggi o eliminato un evento prima di decidere se accettare la scelta.
- **Organizza le scene in una sceneggiatura strutturata.** Il testo delle scene usa un AST (albero sintattico astratto) per rappresentare i blocchi della sceneggiatura, con schede di scena per gestire azioni e dialoghi. Il formato è convalidato dal codice e la stessa struttura può essere esportata **in formato Fountain, in formato FDX o in versione stampabile** per proseguire il lavoro di sceneggiatura.
- **Valuta separatamente fedeltà e struttura drammatica.** La revisione della fedeltà alla fonte e quella della struttura drammatica registrano i problemi separatamente. Le patch di revisione specificano la scena, il problema e la versione prevista. Le scene bloccate vanno prima sbloccate e le revisioni obsolete non possono essere applicate direttamente. L’autore può così migliorare una scena alla volta lasciando intatto il resto.

Per esempio, trasformando un monologo interiore del romanzo in una scena di confronto, l’autore può seguire la corrispondenza tra fonte e scena per verificare che le informazioni siano rimaste, poi valutare se azione, conflitto e ritmo funzionano. La pubblicazione fissa la fonte, le scelte di adattamento e le scene: modificare il romanzo in seguito non cambierà di nascosto la sceneggiatura già esportata.

Punti di ingresso dell’implementazione: [Produzione e revisione mirata delle sceneggiature](./src/lib/screenplay/production.ts), [Archiviazione delle versioni](./src/lib/screenplay/release.ts) e [Rendering per formato](./src/lib/screenplay/renderers.ts).

<a id="section-854f5bfea3f80f9a"></a>
<a id="fumetti-immagini-e-lettering-su-livelli-distinti"></a>

### Adattare un romanzo a fumetti

La produzione del fumetto avviene per fasi: prima si adatta il romanzo in una sceneggiatura a fumetti con beat narrativi e una suddivisione in pagine e vignette. Poi si realizzano i materiali visivi e il lettering. L’autore può così verificare se lo storyboard si adatta alla storia prima di pagare per la generazione delle immagini.

- **Inserire l’ordine di lettura nella struttura dei dati.** Pagine e vignette hanno identificatori stabili, un’impaginazione e un ordine di lettura esplicito. Conservano inquadrature, azioni, dialoghi e collegamenti alle fonti. Il sistema controlla l’ordine di lettura e la struttura di pagine e vignette; la revisione narrativa verifica poi il ritmo e il modo in cui vengono comunicate le informazioni. I problemi si possono ricondurre a una pagina o a una vignetta precisa.
- **Creare schede visive per personaggi e scene.** Personaggi, luoghi e oggetti di scena hanno identità stabili, caratteristiche e materiali di riferimento selezionati. Per le immagini candidate si registrano il fornitore, la richiesta e le prove dell’effettiva trasmissione delle immagini di riferimento. L’autore può risalire all’origine di un’immagine e sceglierne o generarne un’altra per una vignetta in cui l’immagine non è adatta.
- **Realizzare immagini e testo su livelli separati.** Le richieste di generazione delle immagini lasciano spazio ai dialoghi. Balloon, didascalie e onomatopee sono resi su un livello di lettering SVG locale, così testo, carattere tipografico e posizione si possono modificare separatamente. Per correggere un refuso nel dialogo non occorre ridisegnare l’intera vignetta. Il controllo segnala problemi di spazio per il testo, sovrapposizioni e sconfinamenti; spetta ancora all’autore verificare che l’immagine non venga coperta.
- **Consegnare separatamente la versione storyboard e la versione visiva.** Le due versioni hanno controlli di completamento distinti. Per la versione visiva si verificano anche le immagini selezionate e il loro effettivo contenuto binario. Le versioni pubblicate mantengono riferimenti forti ai Blob delle immagini, così la semplice sostituzione di un’immagine nella bozza non causa la perdita delle risorse multimediali delle versioni precedenti. Una volta superati i controlli previsti, è possibile esportare in **PNG, WebP, CBZ o PDF**.

**Limiti attuali dell’integrazione delle immagini:** L’adattatore di immagini generico integrato, compatibile con OpenAI, al momento invia solo testo e non dichiara il supporto per immagini di riferimento, seed fisso o ritocco localizzato. Il sistema segnala questi limiti. Citare un’immagine di riferimento in un prompt non vale come prova che sia stata inviata. Per la produzione visiva occorre configurare un servizio di immagini separato oppure usare materiali forniti dall’autore che soddisfino i requisiti. La coerenza visiva dei personaggi richiede ancora la selezione e la revisione manuale delle immagini.

Punti di accesso all’implementazione: [Produzione di fumetti](./src/lib/comic/production.ts), [Risorse multimediali e prove di generazione](./src/lib/comic/media-service.ts), [Lettering locale](./src/lib/comic/renderers.ts), [Controllo qualità di entrambe le versioni](./src/lib/comic/qa.ts).

Per i tre prodotti sopra indicati il flusso tecnico è completo dall’inizio alla fine nel ramo principale attuale. Prosegue la valutazione della qualità dei contenuti e dei risultati effettivi dei diversi fornitori. Per le condizioni specifiche di impiego di ogni formato fa fede l’area di lavoro del prodotto.

<a id="section-584ea2621d0d15bb"></a>
<a id="mondi-e-prodotti-interattivi"></a>
<a id="worlds"></a>

## Mondi ed esperienze interattive

Il motore dei mondi riunisce ambientazione, personaggi, relazioni e regole in un mondo a cui puoi fare riferimento più volte. Puoi costruirlo da zero o derivarlo esplicitamente da un’opera di narrativa lunga o breve. Una volta sigillato il mondo, i prodotti interattivi ne utilizzano una versione definita.

```mermaid
flowchart LR
  A[Narrativa lunga] -->|L’autore sceglie di ricavarne un mondo| W[Bozza del mondo]
  B[Narrativa breve] -->|L’autore sceglie di ricavarne un mondo| W
  C[Creare un mondo da zero] --> W
  W -->|Confermare e sigillare| V[Versione del mondo]
  V --> P[Configurare in un prodotto specifico e avviare la produzione]
  P --> R[Pubblicare l’opera e giocare]
  N[Opera narrativa di partenza] --> S[Adattamento autonomo in forma di sceneggiatura]
  N --> M[Adattamento autonomo a fumetti]
```

Il romanzo è un’opera completa in sé; creare un mondo derivato è un passaggio facoltativo. Le modifiche successive all’opera originale non verranno sincronizzate automaticamente con il mondo derivato e i progressi di gioco non riscriveranno automaticamente il mondo condiviso.

<a id="section-599e54d004ec0116"></a>

### Motore del mondo: riutilizza le risorse narrative in modo affidabile

**Abbiamo dotato i mondi di un’identità propria, di registri di provenienza e di versioni immutabili.** Quando deriva un mondo da un romanzo, l’app salva l’ambito dei contenuti scelto dall’autore, la versione dell’opera e un’impronta del contenuto. Quando sigilla una versione, raccoglie solo contenuti semantici come ambientazione, personaggi e relazioni. Ogni prodotto gestisce le proprie immagini, sceneggiature definitive e partite salvate.

**Ogni prodotto legge i dati del mondo in base alle proprie esigenze.** Il gioco di ruolo da tavolo richiede regole e segreti, la chat con i personaggi richiede personaggi e relazioni, mentre una cittadina richiede abitanti e luoghi. Ogni prodotto dichiara quali contenuti deve leggere, quali può leggere e quali non può leggere, quindi congela il piano delle fonti (SourcePlan) prima di avviare la produzione. Legge i contenuti per gradi con `describe / search / read`, lasciando traccia di ogni lettura e un inventario finale delle fonti (SourceManifest). Queste registrazioni collegano «ciò che si prevedeva di usare» a «ciò che è stato effettivamente usato».

In questo modo l’autore può pubblicare una sessione di gioco di ruolo da tavolo usando la prima versione di un mondo, mentre continua a modificare l’ambientazione della seconda. Le partite esistenti continuano a fare riferimento alla prima versione, mentre un’altra opera può scegliere esplicitamente quella nuova. Gli sviluppatori possono inoltre integrare un nuovo prodotto narrativo senza che debba esplorare direttamente il database interno del motore del mondo.

Punti di ingresso dell’implementazione: [interfaccia di lettura delle versioni del mondo](./src/lib/context-gateway/world-release-client.ts) e [contratto del motore del mondo](./docs/products/WORLD-ENGINE.md).

<a id="section-9e0336b565da6a87"></a>

### Prodotti interattivi: creare meccanismi di esecuzione dedicati alle diverse esperienze

I meccanismi seguenti sono ora implementati nel ramo principale. **Tutti i prodotti sono ancora in anteprima.** Lo stato delle verifiche di accettazione è indicato separatamente per la struttura tecnica e per l’esperienza completa.

| Prodotto | Meccaniche già implementate | Benefici per l’esperienza e limiti attuali |
|---|---|---|
| Gioco di ruolo da tavolo / Custode IA | Pacchetti di regole, tiri di dado e risoluzione degli effetti; contesti distinti per Custode, giocatori e PNG; segreti filtrati per destinatario; registri degli eventi, punti di controllo e diramazioni | Le decisioni si basano su evidenze, i personaggi agiscono in base a ciò che possono sapere e la partita può riprendere dopo una pausa. Per Porto della Nebbia esistono registrazioni della produzione effettiva con un modello e delle partite di prova; il multigiocatore pubblico online non è stato distribuito |
| Chat con i personaggi | Schede dei personaggi e regole di tono congelate; obiettivi di scena; ricordi per categoria, come promesse, segreti e conflitti; stati relazionali come fiducia, vicinanza, diffidenza e rispetto | Le conversazioni possono lasciare ricordi e cambiamenti nelle relazioni riutilizzabili in seguito. Ogni sessione viene salvata separatamente. Il comportamento dei personaggi a lungo termine richiede ancora verifiche continue |
| Cittadina IA dell’epilogo | Programmi in sei fasce orarie, orari di apertura dei luoghi e regole di movimento; conoscenze, ricordi delle conversazioni e relazioni proprie di ogni abitante; gestione leggera, recupero del tempo trascorso offline, riproduzione degli eventi e punti di controllo | L’autore può osservare dove vivono i personaggi dopo il finale dell’opera originale, chi incontrano e cosa succede. È stata verificata una riproduzione di 14 giorni; le prestazioni del modello nel lungo periodo e la qualità delle risorse multimediali non di prova sono ancora in fase di verifica |
| Avventura testuale | Prerequisiti delle azioni, inventario e risorse, abilità e stati, obiettivi delle missioni; verifiche a soglia, casuali o basate sul consumo di risorse; risoluzione degli effetti e assegnazione delle ricompense | Ottenere una chiave, consumare risorse o completare un obiettivo può cambiare le azioni disponibili in seguito. L’esperienza completa continua a essere verificata opera per opera |
| AVG | Momenti narrativi associati a istruzioni dichiarative di messa in scena; livelli separati per sfondi, personaggi e audio; verifica dei riferimenti alle risorse multimediali e istantanee del palcoscenico | L’autore può associare una battuta a un ritratto del personaggio, a uno sfondo e a un suono, e ricostruire lo stato della messa in scena al ripristino. La consegna audiovisiva completa è ancora da validare |
| Mondo aperto testuale | Regioni e itinerari, risorse e influenza delle fazioni, programmi dei personaggi, schede e modelli di missione, avanzamento del tempo e propagazione dei cambiamenti regionali | L’esplorazione e le missioni possono essere collegate a uno stato regionale in continua evoluzione. Il flusso di produzione completo e la qualità del gioco a lungo termine sono ancora in sviluppo |

Prendiamo i segreti in una sessione di gioco di ruolo da tavolo: il sistema distingue i fatti noti al master dalle informazioni già apprese dai giocatori e organizza il contesto in base al destinatario. Le modifiche di stato consentite dalle regole vengono poi registrate nel salvataggio tramite eventi. Nella cittadina, invece, la vita quotidiana segue gli orari degli abitanti e le informazioni a cui hanno accesso. Questi meccanismi permettono di verificare perché un personaggio sa qualcosa e che cosa ha cambiato una determinata azione.

Punti di ingresso dell’implementazione: [Limiti informativi nel gioco di ruolo da tavolo](./src/lib/ttrpg/information-boundary.ts), [Interazione tra personaggi](./src/lib/character-interaction/runtime.ts), [Cittadina](./src/lib/ai-town/runtime.ts), [Avventura testuale](./src/lib/adventure/runtime.ts), [Messa in scena AVG](./src/lib/avg/runtime.ts) e [Mondo aperto](./src/lib/open-world/runtime.ts).

<details>
<summary>Visualizza i punti di accesso al prodotto e i livelli di maturità</summary>

| Prodotto | Tipo di esperienza | Fase attuale |
|---|---|---|
| Motore dei mondi | Modifica dell’ambientazione, identità dei mondi indipendenti, derivazione esplicita da parte dell’autore, versioni sigillate e interrogazioni | Accesso operativo; completata la base tecnica per la semantica e la gestione delle versioni |
| Gioco di ruolo da tavolo | Creazione di campagne, conduzione da parte dell’IA, applicazione delle regole, indizi e salvataggi | Anteprima; si può già provare *Porto della nebbia* mentre prosegue la verifica dell’esperienza multigiocatore completa |
| Chat con i personaggi | Dialogare con personaggi definiti in un mondo già delineato, mantenendo conversazioni e diramazioni separate | Anteprima; proseguono i test di accettazione della memoria a lungo termine, della resa dei personaggi e dell’esperienza completa |
| Cittadina IA dopo l’epilogo | Far sì che i personaggi continuino a vivere e incontrarsi dopo il finale dell’opera originale, sviluppando relazioni e nuove storie | Anteprima; sono disponibili agende, relazioni, gestione semplificata e procedure di ripristino; le prestazioni del modello a lungo termine e la qualità delle risorse multimediali sono ancora in verifica |
| Avventura testuale | Far avanzare trama, regole e finali attraverso azioni e scelte | Anteprima; il flusso completo viene verificato per ciascuna opera |
| AVG | Mettere in scena la narrazione combinando testo, sfondi, sprite dei personaggi e suono | Anteprima; prosegue la verifica della consegna audiovisiva completa |
| Mondo aperto testuale | Esplorare regioni, personaggi e missioni e far avanzare la storia in salvataggi indipendenti | Anteprima; l’esperienza completa di produzione e di gioco a lungo termine è ancora in sviluppo |

</details>

Le comunità online, gli scambi e i servizi commerciali su tutte le piattaforme restano prospettive future. Per lo stato aggiornato di ogni voce, consulta il [quadro delle funzionalità](./docs/roadmap/CAPABILITY-BASELINE.md); il [catalogo prodotti](./src/lib/product/product-catalog.ts) controlla i punti di accesso nell’interfaccia e le etichette di anteprima.

<a id="section-28fbf09dfe7c9c53"></a>
<a id="architettura-condivisa-e-coerenza-nel-lungo-periodo"></a>
<a id="architecture"></a>

## Base tecnica condivisa

<a id="section-310adc02bc1ed6d4"></a>

### Architettura del progetto: prodotto indipendente con capacità di esecuzione IA condivise e governate

I diversi prodotti hanno i propri servizi di dominio, capitoli, scene, pagine e vignette o stati di esecuzione. **L’Harness è il sistema di esecuzione e verifica che gestisce le chiamate al modello**: registra gli accordi relativi a un’attività, gli input effettivi, i candidati, le versioni, i punti di controllo e i risultati, quindi collega questi riscontri ai dati dell’opera.

```mermaid
flowchart TB
  subgraph PRODUCTS["Livello dei prodotti · Ogni prodotto ha servizi di dominio propri e detiene la titolarità dei propri dati"]
    L["Narrativa lunga e nodi"]
    C["Narrativa breve, sceneggiature, fumetti e materiali per fumetti animati"]
    W["Motore dei mondi"]
    I["Gioco di ruolo da tavolo, chat con i personaggi, cittadine e giochi testuali"]
  end
  L & C & W & I --> H["Harness condiviso · Attività formali dell’IA<br/>Skill + Run Contract · Budget · Versione · Ripristino"]
  H --> G["Context Gateway e memoria<br/>Registrazione delle fonti · Lettura su richiesta · Tracciabilità fino al testo originale"]
  H --> M["Adattatore del modello<br/>Generare proposte · Restituire le risposte grezze"]
  H --> A["Adozione formale nell’opera<br/>Conferma dell’autore · Convalida · adopt"]
  H -.-> E["Registro persistente delle esecuzioni<br/>Eventi · Punti di controllo · Ricevute di accettazione"]
  G -->|"Lettura entro l’ambito definito"| D["Dati e file locali<br/>IndexedDB e archiviazione di file e risorse multimediali<br/>PROJECT_TABLES governa il ciclo di vita"]
  A -->|"Scrittura e rilettura transazionali"| D
  E --> D
  classDef engine fill:#e8f0fa,stroke:#5279a4,color:#18324f
  classDef author fill:#fff2df,stroke:#b58a45,color:#593b16
  classDef data fill:#eaf4ee,stroke:#628b73,color:#254a34
  class H,M,E engine
  class A author
  class G,D data
```

Le frecce nel diagramma indicano dipendenze o accessi ai dati; i moduli sotto il framework di esecuzione Harness non sono disposti in ordine di esecuzione. La narrativa lunga e quella breve si scrivono in modo indipendente e non richiedono il motore dei mondi. Le esecuzioni interattive procedono secondo i comandi e le macchine a stati dei prodotti; le risorse multimediali e i salvataggi di gioco fanno capo ai rispettivi prodotti. Di seguito, il flusso formale di scrittura della narrativa lunga illustra l’ordine di esecuzione.

<a id="section-1c89ece64e99e282"></a>
<a id="come-mantenere-la-coerenza-tra-i-capitoli"></a>

### Come il framework di esecuzione mantiene la coerenza a lungo termine

**La coerenza a lungo termine dipende da un ciclo continuo: si può risalire agli elementi di riferimento, le modifiche vengono confermate e il passaggio successivo legge la versione corretta.** La generazione di un capitolo è solo un’esecuzione all’interno del ciclo; la memoria tra capitoli, la revisione, la riscrittura dei dati e la pianificazione di ciò che verrà chiudono il ciclo.

```mermaid
flowchart TB
  K["Materiale confermato<br/>Testo originale, fatti, stati e indizi sugli sviluppi futuri"]
  K --> R["1. Bloccare l’attività e consultare il materiale secondo necessità<br/>Registrare ambito, momento, versione ed elementi mancanti"]
  R --> C["2. Generare e verificare la proposta<br/>Struttura, limiti delle informazioni e verifica semantica secondo necessità"]
  C --> A["3. Conferma dell’autore e verifica della versione<br/>Accettare → Rileggere il risultato della scrittura → Emettere una ricevuta di convalida"]
  A --> P["4. Riordino dopo il capitolo e ripercussioni future<br/>Proporre modifiche → L’autore conferma"]
  P -->|"Aggiornare il materiale e gli indici · Per i capitoli successivi"| K
  R -. "I riscontri richiesti non sono sufficienti" .-> X["Sospendere o rifiutare la riscrittura dei dati<br/>Conservare i riscontri in attesa di una risoluzione"]
  A -. "L’origine o la destinazione non è più aggiornata" .-> X
  classDef engine fill:#e8f0fa,stroke:#5279a4,color:#18324f
  classDef author fill:#fff2df,stroke:#b58a45,color:#593b16
  classDef data fill:#eaf4ee,stroke:#628b73,color:#254a34
  classDef paused fill:#f7eaea,stroke:#b27a7a,color:#6a3030
  class R,C engine
  class A,P author
  class K data
  class X paused
```

Ogni esecuzione formale ha inoltre un proprio registro persistente e propri punti di ripristino. Il riordino dopo un capitolo e le revisioni future sono gestiti da esecuzioni separate e circoscritte, ciascuna con le proprie verifiche di versione e la propria conferma. Il ciclo mostrato nel diagramma può svilupparsi nell’arco di più sessioni di scrittura.

| Problema di coerenza | Come intervengono il framework di esecuzione e i meccanismi di dominio | Riscontri a disposizione dell’autore |
|---|---|---|
| Si dimenticano fatti o anticipazioni introdotti all’inizio | Fatti strutturati, riepiloghi a più livelli e ricerca di informazioni di coda lunga permettono di trovare le evidenze, poi verificate nel testo originale; se le fonti necessarie non bastano, non si procede | Il manifesto del contesto registra fonti, impronte dei contenuti, ciò che è stato effettivamente letto e ciò che manca |
| Si introduce l’opera sbagliata o si viene a conoscenza troppo presto di eventi successivi | Le fonti vengono filtrate per ambito dell’opera o del mondo e per limite temporale dell’attività; vengono verificati anche i limiti delle informazioni accessibili | Ambito delle fonti verificabile e riscontri sui limiti applicati |
| L’autore modifica l’ambientazione durante la generazione | Prima dell’adozione si ricontrollano il contesto chiave e la revisione di destinazione; le proposte precedenti vengono contrassegnate come stale e non possono sovrascrivere direttamente la destinazione | Versioni degli input associate alla proposta, motivo per cui non è più aggiornata e risultato originale |
| La scrittura riesce, ma non ha seguito | Dopo `adopt()` si rilegge lo stato effettivo; il riordino a fine capitolo collega memoria, ricerca e linee narrative, mentre l’autore gestisce le proposte di effetti futuri | Eventi di riscrittura, post-state, collegamenti alle esecuzioni successive e ricevute di accettazione |
| Le conclusioni della revisione non sono più aggiornate rispetto al manoscritto | Una verifica esplicita della coerenza è associata all’hash del testo narrativo; le modifiche al testo invalidano le attestazioni della verifica precedente | Proposte di verifica recuperabili, fonti utilizzate e registro dei problemi |
| Un aggiornamento della pagina o un’interruzione spezza il flusso creativo | Si riparte da un punto di controllo verificato e si ricontrollano le versioni; le proposte salvate sono riutilizzabili e le richieste esterne dall’esito ignoto non vengono reinviate alla cieca | run / attempt / checkpoint e registrazioni degli errori o del completamento |

Per esempio, nel capitolo 8 si stabilisce che un certo oggetto simbolico può essere detenuto da una sola persona, e nel capitolo 80 serve di nuovo. Il recupero delle informazioni fornisce il testo originale e lo stato di possesso confermato; l’attività in corso registra questi elementi. Se cambi chi detiene l’oggetto dopo la generazione di una proposta, il controllo delle versioni impedisce di accettare la vecchia proposta così com’è. Una volta accettato il nuovo capitolo, il cambio di possessore viene incluso nella rielaborazione di fine capitolo e, dopo la conferma, reso consultabile dai capitoli successivi. È un esempio di come funziona il meccanismo: la possibilità di individuare tutte le contraddizioni implicite dipende ancora dalla qualità della revisione e dal giudizio dell’autore.

<a id="section-597666346ce43792"></a>
<a id="evidenze-consultabili"></a>

### Quali elementi di prova si possono verificare?

Il diagramma dell’architettura riassume come sono distribuite le responsabilità nel codice, mentre i test di regressione verificano gli impegni specifici. I punti di ingresso riportati di seguito coprono sia i percorsi con esito positivo sia i casi di errore. Puoi consultarli ed eseguirli nel repository:

| Garanzia da verificare | Codice sorgente o test di regressione |
|---|---|
| A 100.000, 300.000 e 1.000.000 di caratteri, recuperare riscontri vicini, intermedi e lontani, isolando quelli relativi al futuro o al mondo sbagliato | [Verifica di scalabilità per la narrativa lunga](./tests/regression/R-PHASE4-long-form-scale-gate.test.ts) |
| Fermarsi se mancano riscontri obbligatori; l’individuazione esatta del punto da modificare non deve ripiegare sul troncamento del testo alla sua parte iniziale | [Esecuzione del Gateway e controllo dei riscontri mancanti](./tests/regression/R-CTXG7-gateway-execution.test.ts) |
| Dopo una modifica al testo narrativo o alle definizioni a monte dell’ambientazione, una vecchia proposta non può sovrascrivere le modifiche dell’autore | [Adozione del testo narrativo e controesempi di versionamento](./tests/regression/R-HARNESS7-prose-generation-durable.test.ts) |
| Riprendere l’elaborazione delle proposte di fine capitolo dopo un’interruzione; le proposte già presenti non richiedono un’altra chiamata al modello | [Riordino di fine capitolo e ripresa](./tests/regression/R-HARNESS20-chapter-post-adoption-durable.test.ts) |
| Le modifiche al testo narrativo invalidano l’audit di coerenza; non riprovare automaticamente se l’esito è sconosciuto | [Audit di coerenza esplicito](./tests/regression/R-MEMORY-CLOSE1-consistency-audit-durable.test.ts) |
| La storia già scritta resta stabile; le modifiche a monte invalidano i vecchi piani per il seguito | [Limiti dell’evoluzione futura](./tests/regression/R-FUTURE1-continuous-evolution.test.ts) |

Dettagli dell’implementazione: [Esecuzione in produzione della generazione del testo narrativo](./src/lib/agent/run/prose-generation-durable.ts), [Struttura della ricevuta di accettazione](./src/lib/agent/run/verification-receipt.ts), [Panoramica dell’architettura](./docs/ARCHITECTURE.md), [Standard di qualità del framework di esecuzione durevole](./docs/HARNESS-QUALITY-STANDARD.md).

**Ambito delle garanzie:** Il codice deterministico verifica versioni, ambito, struttura, transizioni di stato e regole di riscrittura dei dati. La revisione semantica si avvia secondo la configurazione dell’attività o su richiesta dell’autore; metafore, sottotesto, anticipazioni narrative non registrate ed effetti letterari richiedono ancora il giudizio del modello e dell’autore. I test di scalabilità usano dati di prova tecnici e non dimostrano che un vero romanzo di un milione di caratteri abbia raggiunto la coerenza letteraria. Il ripristino copre gli stati salvati in modo persistente. I punti di accesso ausiliari o sperimentali operano entro i rispettivi limiti registrati e non dispongono automaticamente dell’intero flusso illustrato nel diagramma.

<a id="section-b3344a94fa0a17e0"></a>
<a id="modelli-archiviazione-e-privacy"></a>

## Modelli e costi

StoryForge usa il tuo servizio di modelli e i costi dell’API sono addebitati dal relativo fornitore. Il codice open source e la gestione locale dei dati non rendono gratuita la generazione nel cloud.

| Metodo di connessione | Opzioni disponibili nelle impostazioni |
|---|---|
| Servizi di testo nel cloud | DeepSeek, Tongyi Qianwen, Doubao, MiniMax, Zhipu, Wenxin, Kimi, OpenAI, Claude, Gemini e altri |
| Aggregatori e API compatibili | Preimpostazioni come Poe, NVIDIA NIM e ModelScope, oltre a un Base URL personalizzato |
| Modelli locali | Servizi locali compatibili come Ollama e LM Studio |
| Connessione all’abbonamento su questo dispositivo | Codex app-server riutilizza l’accesso locale a ChatGPT per output testuali e strutturati; i limiti dell’abbonamento restano validi |
| Immagini e altre risorse multimediali | Configura il fornitore appropriato nel prodotto specifico e verificalo separatamente dalla generazione di testo |

Queste sono le opzioni di integrazione attuali. **Non tutti i modelli hanno superato i test di efficacia per tutti i prodotti**. I nomi dei modelli, le quote disponibili e le funzionalità dipendono dal tuo account presso il fornitore. Per l’implementazione completa delle impostazioni, consulta [AIConfigPanel](./src/components/settings/AIConfigPanel.tsx).

- **I prompt possono essere visualizzati e modificati**: usa la libreria di prompt, le regole di scrittura e i requisiti aggiuntivi per controllare l’attività.
- **Il contesto è organizzato per attività**: viene selezionato da fonti come l’ambientazione dell’opera, i personaggi, la scaletta, il testo principale e la memoria. Puoi esaminare il contesto e le evidenze dell’esecuzione.
- **I costi possono essere monitorati**: usa le statistiche di consumo per tenere traccia delle chiamate. Fai prima una prova con una piccola attività, poi aumenta la lunghezza del testo.
- **I modelli locali dipendono dal dispositivo e dalle capacità del modello**: non occorre acquistare un servizio cloud specifico, ma la pianificazione complessa, gli output strutturati e la velocità di generazione possono variare.

<a id="section-b6e483e47b929ed0"></a>
<a id="privacy"></a>

## Backup e privacy

![Gestione dei dati: backup completo, esportazione del manoscritto e area di lavoro locale](./website-docs/public/assets/current/it/data-current.png)

| Dati e operazioni | Posizione di salvataggio o destinazione |
|---|---|
| Opere, materiali di ambientazione e salvataggi locali | IndexedDB del browser per l’indirizzo corrente del sito |
| Chiave API del modello | Per impostazione predefinita viene conservata solo per la sessione corrente del browser; viene scritta in localStorage solo se selezioni esplicitamente «Ricorda su questo dispositivo» |
| Richieste all’IA nel cloud | I contenuti necessari per l’attività in corso vengono inviati al servizio del modello che hai configurato |
| Richieste al modello locale | Inviate all’indirizzo del servizio locale che hai configurato |
| Backup JSON ed esportazioni del manoscritto | Scaricati nella posizione che scegli; esportare il manoscritto non sostituisce un backup completo |
| Area di lavoro della memoria locale | Una cartella che autorizzi; verifica e conferma manualmente le operazioni di lettura e scrittura nell’interfaccia |
| Backup facoltativo su GitHub Gist | Il JSON completo del progetto viene caricato sul tuo Gist privato; non è uno spazio di archiviazione con crittografia end-to-end |

**Crea una copia di backup in JSON dopo la tua prima sessione di scrittura.** Nell’area di lavoro Narrativa lunga, apri «Gestione dati → Esporta / Importa → Esporta JSON». Prima di cambiare computer, dominio o porta locale, o di cancellare i dati del browser, assicurati che il backup sia stato salvato. Il salvataggio automatico dell’app non equivale alla sincronizzazione tra dispositivi.

Per configurare e ripristinare le cartelle locali, consulta la [Guida all’area di lavoro della memoria locale](./docs/MEMORY-WORKSPACE-GUIDE.md). Per le risorse multimediali, come quelle dei fumetti, usa l’esportazione completa offerta dal prodotto e dall’area di lavoro corrispondenti. Non basta salvare una copia del solo testo.

<a id="section-45a6d115fdfb29bf"></a>

## Domande frequenti

**Devo saper programmare per usarlo?**

Puoi aprire direttamente la versione online. Per usare la versione locale dal codice sorgente, devi installare Node.js ed eseguire alcuni comandi. Il lavoro creativo si svolge principalmente nell’interfaccia. I menu dei video meno recenti potrebbero essere diversi da quelli della versione attuale: consulta la sezione «La tua prima creazione» in questa pagina.

**Perché nella versione che ho scaricato non ci sono le nuove funzionalità mostrate qui?**

Scegli di preferenza lo ZIP portabile dell’[ultima versione pubblicata](https://github.com/yuanbw2025/storyforge/releases/latest). Le versioni precedenti non ricevono automaticamente le nuove funzionalità. Ogni versione pubblicata rimane legata al commit da cui è stata pubblicata. Gli sviluppi successivi sono disponibili nel codice sorgente più recente di main. Quando invii un riscontro, indica la versione pubblicata e l’identificativo del commit.

**Perché la connessione al modello non riesce o perché la generazione fallisce anche se il test ha esito positivo?**

Controlla la chiave API, la quota dell’account, l’URL di base, le autorizzazioni di accesso al modello e i limiti di contesto. In caso di problemi tra origini diverse, usa un proxy locale come indicato nella pagina Impostazioni. Un test di connessione non equivale a un’attività creativa vera e propria. Leggi prima i dettagli dell’errore, correggi la configurazione e poi scegli esplicitamente di continuare.

**Perché la mia opera è scomparsa dopo aver cambiato browser?**

I dati locali sono legati a uno specifico profilo del browser e a uno specifico indirizzo del sito. I dati non sono condivisi né tra `localhost` e `127.0.0.1` né tra porte diverse. Torna all’indirizzo originale per consultare i dati e usa un backup completo per trasferirli.

**Posso limitarmi a scrivere romanzi senza usare il motore del mondo o le funzionalità di gioco?**

Sì. La narrativa lunga, la narrativa breve e i due prodotti di adattamento funzionano in modo indipendente. I mondi e i percorsi interattivi sono funzionalità facoltative.

**L’IA sovrascriverà automaticamente il mio testo o gli elementi della mia ambientazione?**

Il flusso di lavoro formale di scrittura produce prima delle proposte che l’autore può modificare, adottare o rifiutare. Se le fonti cambiano, le proposte precedenti interessate vengono controllate per capire se sono ancora valide. Prima di apportare modifiche importanti è comunque consigliabile fare una copia di backup completa.

**Posso usarlo a fini commerciali?**

Il codice del repository è distribuito con licenza MIT. I servizi dei modelli, i materiali di terzi, le autorizzazioni relative all’opera originale e i contenuti generati sono soggetti alle rispettive condizioni. La licenza open source del codice non sostituisce le autorizzazioni a usare l’opera originale e i materiali.

<a id="section-b87573b8d1fb68c0"></a>
<a id="comunita-e-contributi"></a>
<a id="community"></a>

## Discussioni e assistenza

| Risorsa | A cosa serve |
|---|---|
| [Guida video al progetto su Bilibili](https://www.bilibili.com/video/BV1q37j6QExh/) | Tutorial video di una versione precedente per capire come creare passo dopo passo; consulta l’interfaccia attuale per trovare le funzioni nella nuova versione |
| [Presentazione del progetto su Zhihu](https://zhuanlan.zhihu.com/p/2038714210188780594) | Panoramica delle funzionalità precedenti e dell’approccio creativo |
| [Profilo Zhihu dello sviluppatore](https://www.zhihu.com/people/dan-ran-xing-yuan-59) | Contenuti sul progetto e sul suo sviluppo |
| [Xuanxiang · Pagina dei progetti dello sviluppatore](https://yuanbw.vercel.app/) | Link a StoryForge e ad altre opere |
| **Gruppo di discussione QQ: 1082374587** | Scambiare esperienze d’uso, segnalare problemi e condividere le proprie creazioni |
| [GitHub Issues](https://github.com/yuanbw2025/storyforge/issues) | Problemi riproducibili, richieste di funzionalità e suggerimenti di miglioramento |

Quando invii un feedback, indica la versione in uso, il browser e il sistema operativo, i passaggi esatti, il risultato atteso e quello effettivo. Per i problemi con un modello puoi aggiungere il nome del fornitore e quello del modello. Prima di condividere schermate o registri, rimuovi le chiavi API, i testi originali privati e le informazioni personali. Puoi anche mostrare gli estratti delle tue opere che desideri rendere pubblici e come hai usato l’applicazione.

Se questo progetto ti è utile, puoi **lasciare una stella, condividere tutorial, segnalare problemi o contribuire**.

<a id="section-f5e8a3b9a264b434"></a>

## Per chi sviluppa

StoryForge usa React, TypeScript, Vite, Zustand, TipTap e Dexie con IndexedDB. Per le attività formali di IA, Agent Skill, i contratti di esecuzione e il Harness durevole gestiscono il contesto, i candidati, il ripristino e l’accettazione da parte dell’autore.

| Punto di ingresso tecnico | Responsabilità |
|---|---|
| `CONTEXT_SOURCES` + `assembleContext()` | Da quali fonti registrate l’IA legge i contenuti |
| `FIELD_REGISTRY` + `AdoptionSchema` + `adopt()` | Come le proposte vengono convalidate e accettate nell’opera ufficiale |
| `PROJECT_TABLES` | Esportazione, importazione, eliminazione, ambito e ciclo di vita dei dati |

Il mondo memorizza solo contenuti semantici soggetti a controllo di versione. Le campagne di gioco di ruolo da tavolo, le chat e i giochi fanno riferimento a versioni congelate e dispongono ciascuno di risorse multimediali e dati di pubblicazione e di esecuzione propri. Una singola partita non riscrive automaticamente il mondo condiviso.

```bash
npm run ci       # Registro, architettura, documentazione, tipi, copertura e build di produzione
npm run ci:e2e   # Percorsi utente nel browser in uno snapshot isolato
```

Genera e visualizza in anteprima separatamente:

```bash
npm run build
npm run preview
```

Sono benvenuti i miglioramenti all’esperienza d’uso, alla compatibilità dei modelli, ai test di regressione, alla documentazione, alle traduzioni e alle opere di esempio. Prima di contribuire, leggi [AGENTS.md](./AGENTS.md), la [guida ai contributi](./CONTRIBUTING.md) e il [flusso di lavoro collaborativo](./docs/COLLAB-WORKFLOW.md). Lavora su un branch separato e invia le modifiche tramite una PR.

<details>
<summary>Architettura, contratti di prodotto e documentazione di manutenzione</summary>

| Documento | Scopo |
|---|---|
| [Carta del progetto](./docs/PROJECT-MASTER-CHARTER.md) | Relazioni tra i prodotti e direzione a lungo termine |
| [Quadro di riferimento delle funzionalità](./docs/roadmap/CAPABILITY-BASELINE.md) e [tabella di marcia](./docs/roadmap/README.md) | Implementazione attuale e prossimi passi |
| [Panoramica dell’architettura](./docs/ARCHITECTURE.md) | Architettura di codice, dati ed esecuzione |
| [Governance dei dati](./docs/DATA-GOVERNANCE.md) | I tre registri e il ciclo di vita dei dati |
| [Standard del framework di esecuzione](./docs/HARNESS-QUALITY-STANDARD.md) | Agenti, proposte, ripresa e contesto a lungo termine |
| [Standard di qualità ingegneristica](./docs/ENGINEERING-QUALITY-STANDARD.md) | Qualità di test, dati e rilasci |
| [Contratti dei prodotti](./docs/products/README.md) | Confini di ciascun prodotto autonomo |
| [Inventario dei comportamenti dell’IA](./docs/AI-FUNCTIONS-MANUAL.generated.it.md) | Resoconto fattuale dei comportamenti dell’IA generato a partire dal codice |
| [Autorità della documentazione](./docs/DOCUMENT-AUTHORITY.md) | Documenti in vigore e archivi storici |
| [Manutenzione dell’interfaccia multilingue](./docs/guides/I18N.md) | Regole di traduzione e manutenzione |

</details>

<a id="section-16d1e3ccb1480727"></a>
<a id="stelle-sostegno-e-licenza"></a>

## Andamento dei preferiti

[![Storico delle stelle di StoryForge](https://raw.githubusercontent.com/yuanbw2025/storyforge/readme-assets/storyforge-star-history.svg)](https://www.star-history.com/?repos=yuanbw2025%2Fstoryforge&type=date&legend=top-left)

Il grafico viene generato a partire dagli orari di assegnazione delle stelle su GitHub e aggiornato ogni 15 minuti nel ramo dedicato `readme-assets`. Per le modalità di manutenzione, vedi [star-history.yml](./.github/workflows/star-history.yml).

<a id="section-d24b0ae060826274"></a>

## Sostegno volontario

Tutte le funzionalità di StoryForge e gli aggiornamenti futuri sono disponibili alle stesse condizioni, indipendentemente dal sostegno economico al progetto. I contributi servono soprattutto ad alleggerire i costi degli abbonamenti dello sviluppatore ai modelli linguistici di grandi dimensioni e della manutenzione del progetto, e a sostenere lo sviluppo continuo.

Grazie per ogni gesto di sostegno. Speriamo che StoryForge aiuti più persone a trasformare le idee che hanno in mente in opere compiute e a dare vita ai mondi che racchiudono, perché si possano scoprire leggendo, esplorare giocando, creare insieme e far evolvere nel tempo.

[Visualizza il codice QR per sostenere StoryForge su Afdian (scheda originale in cinese)](./docs/assets/support/afdian-aloneone.jpeg)

<a id="section-310c625425f014d8"></a>

## Licenza

Il codice è distribuito con [licenza MIT](./LICENSE). I modelli, le risorse e gli output di terze parti devono rispettare le rispettive licenze. Per le citazioni dell’SRD del TTRPG, consulta le [note sulla licenza dell’SRD](./docs/ttrpg/licenses/SRD-5.2.1-CC-BY-4.0.md).
