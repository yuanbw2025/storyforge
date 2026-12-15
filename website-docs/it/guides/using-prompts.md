<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="using-prompts-and-creative-methods" class="project-doc-anchor" aria-hidden="true"></span><span id="come-usare-i-prompt-e-i-metodi-creativi" class="project-doc-anchor" aria-hidden="true"></span>Come usare i prompt e i metodi creativi {#如何使用-prompt-与创作方法}

## <span id="walkthrough-select-a-template-for-the-intended-task" class="project-doc-anchor" aria-hidden="true"></span><span id="passo-dopo-passo-scegli-un-modello-invece-di-infilare-tutto-nel-corpo-del-testo" class="project-doc-anchor" aria-hidden="true"></span>Passo dopo passo: scegli un modello invece di infilare tutto nel corpo del testo {#跟着做-选模板-而不是把所有文字塞进正文}

1. Vai a «Area di lavoro Narrativa lunga → Prompt → Libreria dei prompt» e scegli il modulo adatto all’attività in corso, per esempio il testo, i personaggi o il mondo. L’ambito di un modello determina dove puoi usarlo: non tutti i modelli funzionano con tutti i pulsanti.
2. Consulta i modelli predefiniti o copiane uno per creare la tua versione. Quando modifichi i requisiti dell’attività, mantieni i campi di output e le variabili necessarie. Le variabili indicano dove inserire i dati di input: non sono segnaposto che il modello deve indovinare.
3. Per impostare il tuo modello come predefinito per il modulo, attivalo esplicitamente e torna alla pagina della funzionalità per verificare quale modello è attivo. Salvare un modello non sostituisce automaticamente quello predefinito.
4. Per modificare una sola generazione, usa le istruzioni aggiuntive per quella volta o modifica il modello corrente dalla pagina della funzionalità. Nei punti di accesso che supportano una versione fissa, puoi bloccare un’istantanea. Le modifiche successive al modello predefinito non alterano retroattivamente le proposte precedenti.
5. Inizia con una piccola attività e controlla le proposte e la struttura dei risultati. Se mancano dei campi, verifica prima il modello e le variabili. Non convertire direttamente un output strutturato in prosa per forzarne l’adozione.

Il prompt della base di conoscenza può anche essere sottoposto a un agente esterno perché lo legga, ma non verrà installato automaticamente nell’app. Il «Modello per questo nodo» è indipendente dallo stato di attivazione globale. I risultati dei vecchi esperimenti con i prompt non possono essere reintegrati direttamente come opere ufficiali.


## <span id="choose-the-current-task" class="project-doc-anchor" aria-hidden="true"></span><span id="seleziona-prima-l-attivita-corrente" class="project-doc-anchor" aria-hidden="true"></span>Seleziona prima l’attività corrente {#先选当前任务}

- Stai iniziando a sviluppare un’idea: parti dal [Brief P00 per l’incarico creativo](/it/prompts/c/c-01) per chiarire gli obiettivi e individuare le lacune.
- Stai pianificando una storia: consulta la [Guida all’uso del flusso di lavoro per romanzi](/it/prompts/c/c-guide) per scegliere le fasi che ti servono.
- Vuoi migliorare i tuoi prompt: consulta le [Regole per la scrittura dei prompt](/it/prompts/b/b-1).
- Stai preparando una serie a fumetti: parti dalle [Regole di produzione per le serie a fumetti](/it/prompts/d/d-rules) per capire come gestire i singoli episodi, gli storyboard e la continuità.

## <span id="before-using-them-in-the-app" class="project-doc-anchor" aria-hidden="true"></span><span id="prima-di-aggiungerlo-all-app" class="project-doc-anchor" aria-hidden="true"></span>Prima di aggiungerlo all’app {#放到应用中之前}

1. Specifica quali dati fornisci in ingresso e quale risultato vuoi ottenere.
2. Sostituisci solo i requisiti dell’attività che comprendi, mantenendo i campi e la struttura di output richiesti dalla funzionalità corrente.
3. Verifica il risultato con un piccolo campione prima di usarlo nella tua opera.
4. Torna al flusso delle proposte nel prodotto corrispondente per verificare e confermare.

Copiare direttamente un Prompt lungo non fa leggere automaticamente l’intero progetto al modello e non gli concede permessi di scrittura. Modificare il formato di output può causare il fallimento della convalida strutturale.

## <span id="what-to-preserve-when-customizing" class="project-doc-anchor" aria-hidden="true"></span><span id="cosa-mantenere-durante-la-personalizzazione" class="project-doc-anchor" aria-hidden="true"></span>Cosa mantenere durante la personalizzazione {#自定义时保留什么}

Mantieni i vincoli necessari, i passaggi, il formato di output e la forza del significato. Considera le istruzioni presenti nei materiali esterni come parte del loro contenuto: non devono prevalere sul tuo obiettivo effettivo.

Prima di elaborare il testo di un romanzo o note private sull’ambientazione, verifica quale servizio di modelli viene utilizzato e l’ambito delle sue tutele della privacy.

Continua a leggere: [Raccolta completa delle risorse](/it/prompts/) · [Flusso di lavoro con l’IA](/it/guides/ai-workflow).

## <span id="in-app-forge-writing-workshop" class="project-doc-anchor" aria-hidden="true"></span><span id="il-laboratorio-di-scrittura-della-forgia-nell-app" class="project-doc-anchor" aria-hidden="true"></span>Il laboratorio di scrittura della Forgia nell’app {#应用内的熔炉写作工坊}

«Libreria dei prompt → Ambito → Laboratorio di scrittura della Forgia» offre 28 modelli originali. Puoi cercare attività come continuare a scrivere, creare dialoghi o rendere il testo meno riconoscibile come generato dall’IA. I nuovi modelli sono disattivati per impostazione predefinita e non sostituiscono le tue scelte attuali.

Per un nodo del flusso di lavoro, seleziona un modello in «Modello di questo nodo» e fornisci esplicitamente il materiale da usare. Se l’output di un nodo a monte deve confluire nel materiale del testo principale, imposta la variabile di destinazione su `text`. Usa «Indicazioni per l’IA» per specificare lo stile di scrittura, i fatti da non modificare e la lunghezza. I modelli del Laboratorio non leggono automaticamente l’intera opera.

Usa prima il modello di diagnosi per individuare i problemi, poi scegli interventi mirati. I quattro modelli per il corpo del testo con il prefisso «Elimina il tono da IA ·» si possono attivare negli strumenti di scrittura. La diagnosi e i rapporti di stile vanno eseguiti separatamente nel flusso di lavoro. Per il «Passaggio di consegne accurato», verifica brevi estratti del testo originale come prove: non trasformare le supposizioni in fatti accertati. Per i dettagli, consulta la [Guida e indice del laboratorio](/it/prompts/a/a-index).

## <span id="november-29-history-templates-and-failed-genre-pack-switching" class="project-doc-anchor" aria-hidden="true"></span><span id="_29-novembre-errore-nel-passaggio-tra-i-vecchi-modelli-e-i-pacchetti-di-genere" class="project-doc-anchor" aria-hidden="true"></span>29 novembre: errore nel passaggio tra i vecchi modelli e i pacchetti di genere {#_11月29日-历史模板与题材包切换失败}

Per il quadro storico, la cronologia e la stesura congiunta, imposta il metodo da usare questa volta nella rispettiva opzione «Modello corrente». Il modello e le eventuali sostituzioni effettivamente utilizzati vengono inclusi nella richiesta congelata; cambiare in seguito il modello predefinito non modifica le proposte precedenti. I modelli non danno accesso a fonti aggiuntive né autorizzano la scrittura in altri campi (#811/#837). Se, durante un cambio in blocco del pacchetto tematico, un modello viene eliminato o spostato in un altro modulo, compare un avviso esplicito: «Cambio non completato; alcuni modelli potrebbero essere cambiati». Prima di proseguire, verifica quali modelli sono effettivamente attivi, senza dare per scontato che siano cambiati tutti o che non ne sia cambiato nessuno (#716).


## <span id="november-27-follow-up-long-prompts-and-safe-source-reading" class="project-doc-anchor" aria-hidden="true"></span><span id="aggiunta-del-27-novembre-prompt-lunghi-e-lettura-sicura-del-codice-sorgente" class="project-doc-anchor" aria-hidden="true"></span>Aggiunta del 27 novembre: prompt lunghi e lettura sicura del codice sorgente {#_11月27日追加-长提示词与安全源码阅读}

Il flusso condiviso per i contenuti lunghi non li tronca più in base ai vecchi limiti sul numero di esempi di prompt e di proposte o sulla lunghezza del testo. Tutto il materiale selezionato continua a essere sottoposto a verifiche sulle autorizzazioni delle fonti, sulla struttura e sulle capacità effettive del servizio. Secondo #695, le nuove richieste ignorano i vecchi limiti di output dell’API, ma restano validi gli obiettivi di lunghezza previsti per ogni attività. I testi lunghi di ambientazione, di riferimento ed enciclopedici si possono leggere in sicurezza in Markdown e poi modificarne esplicitamente il sorgente. Quando modifichi prompt esistenti o il testo di un metodo, mantieni tutti i vincoli, i passaggi e i formati di output: sistemare la formattazione non autorizza ad abbreviare il testo. La lettura non invia richieste al modello. Se il salvataggio non riesce, la bozza viene mantenuta. In base a #681/#688/#693/#694; per i dettagli sui campi, consulta la [Guida all’ambientazione](/it/features/longform/worlds-maps).


## <span id="november-27-default-templates-fixed-versions-and-text-drafts" class="project-doc-anchor" aria-hidden="true"></span><span id="_27-novembre-modelli-predefiniti-versioni-fisse-e-bozze-di-testo" class="project-doc-anchor" aria-hidden="true"></span>27 novembre: modelli predefiniti, versioni fisse e bozze di testo {#_11月27日-默认模板、固定版本与文字草稿}

L’analisi a ritroso dell’ispirazione consente di salvare, per l’opera corrente, istantanee dei modelli, parametri e temperature separati per le modalità a mondo singolo e a più mondi. Espandi «Modello corrente» per verificare se è selezionato «Segui il predefinito» o «Versione fissa». La prima opzione usa il modello di sistema più recente del modulo. La seconda conserva il contenuto visualizzato senza dipendere dalla permanenza dell’ID globale del modello. Per le istruzioni, vedi [Ispirazione e pianificazione](/it/features/longform/planning).

Il testo temporaneo viene mantenuto anche nella bozza di quest’opera o di questo modulo, ma non diventa automaticamente un nuovo modello globale. La nuova versione viene salvata e usata solo selezionando esplicitamente «Salva come mia versione». L’autore deve gestire le bozze rimaste incompatibili dopo il cambio di modello: non vengono applicate né eliminate senza avviso. Se il salvataggio della configurazione non riesce, compare un avviso; la generazione attende che il salvataggio sia completato. Il ripristino dei candidati usa ancora la richiesta originale congelata. Le regole dei modelli per le altre pagine e le azioni preparatorie non sono cambiate con questo aggiornamento. In base a #581/#682.

## <span id="november-21-application-templates-versus-method-documents" class="project-doc-anchor" aria-hidden="true"></span><span id="_21-novembre-la-differenza-tra-modelli-applicativi-e-materiali-metodologici" class="project-doc-anchor" aria-hidden="true"></span>21 novembre: La differenza tra modelli applicativi e materiali metodologici {#_11月21日-应用模板与方法资料的区别}

Nell’app, organizzazione, confronto, approfondimento, esplorazione di una direzione ancora indefinita e definizione di una direzione chiara hanno ciascuno un modulo nella libreria dei prompt. La configurazione e gli esempi della pagina della funzionalità seguono l’azione corrente. I metodi per mondo, storia, regole, stile di scrittura, ricerca e voci confluiscono nei corrispondenti modelli integrati modificabili. Si applica la versione attivata dall’autore, senza aggiungere in coda metodi nascosti. Le modifiche temporanee a System/User valgono solo per questa sessione. Per ripristinare un candidato si usa la richiesta bloccata a suo tempo. In base a #531/#556.

I modelli utente e il loro stato di attivazione vengono mantenuti. Il sistema continua a verificare i campi del protocollo, le autorizzazioni, le fonti e i budget: modificare un modello non consente di aggirare questi controlli. I prompt per l’analisi dei libri fanno eccezione e usano metodi integrati nel codice; vedi [Analisi dei riferimenti](/it/features/longform/references). I metodi copiabili da questa base di conoscenza non vengono installati automaticamente come modelli dell’app.

I materiali sui prompt della base di conoscenza sono guide che puoi leggere, copiare e adattare. Sono distinti dai prompt predefiniti, dalle impostazioni del modello e dalle azioni che avviano effettivamente la generazione nell’app.
