<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="using-fiction-prompts-in-storyforge" class="project-doc-anchor" aria-hidden="true"></span><span id="come-vengono-usati-i-prompt-per-romanzi-in-storyforge" class="project-doc-anchor" aria-hidden="true"></span>Come vengono usati i prompt per romanzi in StoryForge {#小说-prompt-在-storyforge-中的调用方式}
::: tip Origine della migrazione
Questa pagina è stata convertita in Markdown a partire dai prompt originali in formato Word, conservando il più possibile struttura, terminologia, tabelle ed esempi. I prompt qui presentati sono risorse creative e materiali di riferimento sui metodi di scrittura, non gli unici modelli eseguiti dal codice attuale di StoryForge. Per il comportamento effettivo del prodotto fanno fede il repository e l’interfaccia attuali.
:::




Questa guida spiega come usare il sistema di prompt per romanzi nel flusso di lavoro creativo di StoryForge. Ogni fase segue il processo «prepara il materiale → esegui il prompt → controlla i risultati → scegli cosa adottare», per evitare che una sola generazione scavalchi tutte le decisioni creative.

## <span id="_1-three-project-parameters" class="project-doc-anchor" aria-hidden="true"></span><span id="_1-definire-tre-parametri-del-progetto-prima-di-iniziare" class="project-doc-anchor" aria-hidden="true"></span>1. Definire tre parametri del progetto prima di iniziare {#一、开始前确定三个项目参数}

1.  **Formato per lunghezza**: narrativa lunga, narrativa breve o narrativa di lunghezza medio-breve.

2.  **Modalità di consegna**: manoscritto completo, stesura per volumi o pubblicazione continuativa a puntate.

3.  **Impegno su un genere principale**: Scegli un genere principale e usa gli altri come supporto, senza caricare tutte le regole contemporaneamente.

Questi tre parametri determinano quali prompt richiamare in seguito, quanto contesto preparare e quali regole non includere nell’opera corrente.

## <span id="_2-stages-and-workspaces" class="project-doc-anchor" aria-hidden="true"></span><span id="_2-corrispondenza-tra-fasi-e-spazi-di-lavoro" class="project-doc-anchor" aria-hidden="true"></span>2. Corrispondenza tra fasi e spazi di lavoro {#二、阶段与工作区对应}

|                 |                                |                                |                                |
|-----------------|--------------------------------|--------------------------------|--------------------------------|
| **Fase** | **Da preparare in StoryForge** | **Risultati principali del prompt** | **Da verificare prima dell’adozione** |
| P00 Brief creativo | Idea del progetto, lunghezza, genere, argomenti da escludere | Brief dell’incarico creativo, questioni da decidere | Il brief esprime con precisione gli obiettivi dell’autore? |
| P01 Organizzazione delle ispirazioni | Appunti d’ispirazione, materiali di riferimento, immagini e frammenti | Schede di idee originali, piste per combinare le idee | I meccanismi sono preservati e i tratti distintivi delle fonti rimossi? |
| P02 Posizionamento dell’opera | Genere, pubblico di riferimento, esperienza desiderata | Promessa al lettore, meccanismi di differenziazione | La promessa è concreta e può essere mantenuta? |
| P03 Nucleo della storia | Concetti candidati, idee per i personaggi e per il mondo | Conflitto centrale, premessa narrativa, domanda tematica | Può continuare a generare scelte e conseguenze? |
| P04 Ricerca per la scrittura | Domande di ricerca, regole del mondo, requisiti fattuali | Limiti fattuali, condizioni utilizzabili, effetti sulla trama | I fatti accertati sono distinti dalle ipotesi creative? |
| P05 Costruzione del mondo | Nucleo della storia, geografia, istituzioni, regole delle capacità | Catene di causa ed effetto nel mondo, dettagli della vita quotidiana, vincoli | L’ambientazione influisce davvero sulle scelte dei personaggi? |
| P06 Sistema dei personaggi | Nucleo della storia, pressioni del mondo, bozze dei personaggi | Motivazioni, relazioni, archi e stati dei personaggi nelle varie fasi | Il comportamento dei personaggi dà riscontro alla loro caratterizzazione? |
| P07 Motore della trama | Obiettivi dei personaggi, condizioni del conflitto, filoni narrativi | Scala di escalation, matrice delle informazioni, scontri tra filoni narrativi | L’escalation nasce dalle scelte anziché dalle coincidenze? |
| P08 Struttura dell’intero libro | Nucleo della storia, archi dei personaggi, direzione del finale | Svolte dell’intero libro, culmine e percorso verso il compimento delle attese | La struttura è al servizio di questa specifica storia? |
| P09 Pianificazione per lunghezza | Struttura dell’intero libro, modalità di consegna | Scaletta dei volumi per la narrativa lunga, condensazione per la narrativa breve o piano di pubblicazione a puntate | Sono attive solo le regole per la lunghezza corrispondente? |
| P10 Pianificazione di capitoli e scene | Funzione del capitolo, stati dei personaggi, anticipazioni ed emozioni | Obiettivi dei capitoli, schede delle scene, titoli dei capitoli | Ogni scena produce un cambiamento chiaro? |
| P11 Stesura del testo | Scaletta del capitolo, scaletta dettagliata, informazioni di continuità e stile | Primo capitolo, continuazione, dialoghi, azioni e narrazione | La stesura rispetta i fatti stabiliti nel testo e gli stati dei personaggi? |
| P12 Gestione della continuità | Testo del capitolo e fatti già stabiliti | Riassunto, passaggio di consegne, cambiamenti di stato, cronologia | Ogni cambiamento trova riscontro nel testo? |
| P13 Revisione strutturale | Scaletta dell’intero libro, riassunti, testo e fatti | Diagnosi strutturale, priorità e piano di ristrutturazione | I problemi vengono confermati prima di riscrivere? |
| P14 Revisione linguistica | Testo selezionato, obiettivi della revisione, regole di stile | Riscrittura di scene, dialoghi, punto di vista e ritmo | Le modifiche superano i limiti consentiti? |
| P15 Validazione con i lettori | Primo capitolo, estratti, promessa di genere | Evoluzione della comprensione, scarti rispetto alle aspettative e rischi di lettura | Le valutazioni simulate sono trattate come rischi e non come fatti? |
| P16 Presentazione e consegna | Nucleo della storia, scaletta e riassunti dei capitoli | Titolo del libro, presentazione, sinossi, etichette | La presentazione fa una promessa fedele all’opera e limita gli spoiler? |
| P17 Gestione dei prompt | Prompt, dati in ingresso e in uscita, bozze adottate e feedback | Analisi delle esecuzioni, confronti tra versioni e test | L’aggiornamento di versione è sostenuto da più tipi di esempi? |

## <span id="_3-minimum-prose-context" class="project-doc-anchor" aria-hidden="true"></span><span id="iii-pacchetto-minimo-di-informazioni-per-scrivere-il-testo-principale" class="project-doc-anchor" aria-hidden="true"></span>III. Pacchetto minimo di informazioni per scrivere il testo principale {#三、正文写作需要的最小信息包}

Quando generi il testo del capitolo, prepara prima i contenuti direttamente pertinenti a questo capitolo:

1.  Obiettivi e scaletta dettagliata di questo capitolo.

2.  Verifica che il finale del capitolo precedente e il raccordo tra i capitoli siano coerenti con il piano del capitolo precedente.

3.  Riassunti dei capitoli recenti e brani di parti distanti del manoscritto pertinenti a questo capitolo.

4.  Personaggi che compaiono, relazioni, stato attuale e fatti confermati.

5.  Regole del mondo, luoghi, oggetti e limiti delle capacità pertinenti a questo capitolo.

6.  Anticipazioni e fili narrativi da sviluppare o da non risolvere troppo presto.

7.  Collocazione temporale, ordine delle azioni e possesso degli oggetti importanti.

8.  I requisiti dell’autore per lo stile di scrittura e gli esempi necessari di come parlano i personaggi.

Se le informazioni sono troppe, ordinale per pertinenza al capitolo in corso, certezza dei fatti e conseguenze di un errore. Non limitarti a conservare il testo più recente e non inserire indiscriminatamente l’intera opera in una sola chiamata.

## <span id="_4-four-prompt-types" class="project-doc-anchor" aria-hidden="true"></span><span id="_4-come-gestire-i-quattro-tipi-di-prompt" class="project-doc-anchor" aria-hidden="true"></span>4. Come gestire i quattro tipi di prompt {#四、四类-prompt-的处理方式}

### <span id="generation" class="project-doc-anchor" aria-hidden="true"></span><span id="tipo-generativo" class="project-doc-anchor" aria-hidden="true"></span>Tipo generativo {#生成型}

Prima si generano le proposte, poi se ne verificano la struttura, i fatti e il formato. Infine l’autore sceglie quali accettare. Vale per il nucleo della storia, la costruzione del mondo, i personaggi, la scaletta e il testo narrativo.

### <span id="extraction" class="project-doc-anchor" aria-hidden="true"></span><span id="tipo-estrattivo" class="project-doc-anchor" aria-hidden="true"></span>Tipo estrattivo {#抽取型}

Richiedi che ogni risultato sia riconducibile a un riscontro nel testo principale ed elenca a parte le incongruenze. Si applica ai riassunti dei capitoli, agli stati dei personaggi, agli oggetti, alle cronologie e agli indizi anticipatori.

### <span id="diagnosis" class="project-doc-anchor" aria-hidden="true"></span><span id="tipo-diagnostico" class="project-doc-anchor" aria-hidden="true"></span>Tipo diagnostico {#诊断型}

Per impostazione predefinita, il risultato riporta solo problemi, evidenze, impatto e possibili correzioni, senza modificare direttamente i fatti della storia. È adatto alla revisione strutturale, ai controlli di continuità e alla validazione da parte dei lettori.

### <span id="revision" class="project-doc-anchor" aria-hidden="true"></span><span id="tipo-di-revisione" class="project-doc-anchor" aria-hidden="true"></span>Tipo di revisione {#修订型}

Conserva la bozza originale, definisci gli obiettivi della revisione e l’ambito delle modifiche consentite, quindi confronta le versioni prima e dopo la revisione prima di confermare l’applicazione delle modifiche al testo. Adatto a ristrutturazioni complessive, riscritture di scene e revisioni linguistiche.

## <span id="_5-recommended-routes" class="project-doc-anchor" aria-hidden="true"></span><span id="_5-sequenza-di-chiamate-consigliata" class="project-doc-anchor" aria-hidden="true"></span>5. Sequenza di chiamate consigliata {#五、推荐调用路线}

### <span id="new-longform" class="project-doc-anchor" aria-hidden="true"></span><span id="crea-un-progetto-di-narrativa-lunga" class="project-doc-anchor" aria-hidden="true"></span>Crea un progetto di narrativa lunga {#新建长篇}

P00 → P02 → P03 → P05/P06/P07 in ciclo → P08 → P09L → P10/P11/P12 in ciclo → P13/P14/P15 → P16

### <span id="serial-longform" class="project-doc-anchor" aria-hidden="true"></span><span id="narrativa-lunga-a-puntate" class="project-doc-anchor" aria-hidden="true"></span>Narrativa lunga a puntate {#连载长篇}

Attiva P09R nel percorso di narrativa lunga. I parametri della pubblicazione a puntate influiscono solo sulle gratificazioni per chi legge, sui punti di interruzione e sul ritmo di produzione. Non prevalgono sulla logica dei personaggi, sulle regole del mondo o sui fatti stabiliti nel testo principale.

### <span id="short-fiction" class="project-doc-anchor" aria-hidden="true"></span><span id="narrativa-breve" class="project-doc-anchor" aria-hidden="true"></span>Narrativa breve {#短篇}

P00 → P01/P03 → P09S → P10 (versione ridotta) → P11 → P14/P15 → P16

### <span id="existing-prose-revision" class="project-doc-anchor" aria-hidden="true"></span><span id="revisione-del-testo-esistente" class="project-doc-anchor" aria-hidden="true"></span>Revisione del testo esistente {#已有正文修订}

P13 Diagnosi d’insieme → P12 Verifica della continuità → P14 Revisione mirata → P15 Validazione tramite lettura → P16 Preparazione del pacchetto finale

## <span id="_6-adoption-principles" class="project-doc-anchor" aria-hidden="true"></span><span id="_6-principi-per-l-accettazione-dei-risultati" class="project-doc-anchor" aria-hidden="true"></span>6. Principi per l’accettazione dei risultati {#六、结果采纳原则}

1.  I fatti confermati nel testo principale hanno la precedenza sui piani precedenti e sulle convenzioni di genere.

2.  Le decisioni esplicite dell’autore hanno la precedenza sulle proposte dell’IA.

3.  Conferma i risultati strutturati separatamente per ciascun ambito, come personaggi, relazioni, anticipazioni narrative o cronologia, senza usare un unico blocco di testo libero per modificare più ambiti contemporaneamente.

4.  Gli elementi in conflitto, mancanti o incerti vanno prima verificati; non vanno completati automaticamente e presentati come fatti.

5.  Conserva le versioni originali del testo principale e degli elementi chiave dell’ambientazione prima di riportarvi le modifiche, così da poter confrontare le versioni e annullare le modifiche.

6.  Nelle opere con più mondi, linee temporali o punti di vista, devi verificare che il risultato rientri nell’ambito corretto per mondo, periodo e personaggi.

## <span id="_7-common-mistakes" class="project-doc-anchor" aria-hidden="true"></span><span id="_7-errori-comuni" class="project-doc-anchor" aria-hidden="true"></span>7. Errori comuni {#七、常见错误}

- Generare subito capitoli in blocco prima che il nucleo della storia sia stabile.

- Infilare indiscriminatamente tutto il materiale sull’ambientazione, sui personaggi e sulla storia in ogni chiamata per generare il testo del manoscritto.

- Eseguire contemporaneamente più attività che modificano lo stesso personaggio o lo stesso capitolo.

- Riporta direttamente nel progetto le raccomandazioni diagnostiche come se fossero fatti.

- Le regole per la narrativa lunga, la narrativa breve e la narrativa a puntate sono attive contemporaneamente.

- Verificare solo che il testo sia ben scritto, senza controllare la causalità, la continuità o a quali record appartengano i campi.

- Non aggiornare lo stato dei personaggi, la cronologia e i piani per il seguito dopo aver revisionato il testo principale.

## <span id="_8-completion-standard" class="project-doc-anchor" aria-hidden="true"></span><span id="_8-criteri-di-completamento" class="project-doc-anchor" aria-hidden="true"></span>8. Criteri di completamento {#八、完成标准}

Una chiamata al prompt è completa solo quando l’ambito dell’input è chiaro, il formato di output è completo, nessun fatto è stato modificato senza autorizzazione, i conflitti sono segnalati, il risultato rientra nell’ambito corretto del progetto, l’autore ha deciso se accettarlo o scartarlo e le informazioni da cui dipende il lavoro successivo sono state aggiornate di conseguenza.
