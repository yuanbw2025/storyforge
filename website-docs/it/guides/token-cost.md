<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="costs-tokens-and-saving-money" class="project-doc-anchor" aria-hidden="true"></span><span id="costi-token-e-come-risparmiare" class="project-doc-anchor" aria-hidden="true"></span>Costi, token e come risparmiare {#费用、token-与省钱方法}

## <span id="inspect-an-actual-usage-record" class="project-doc-anchor" aria-hidden="true"></span><span id="consulta-in-pratica-il-registro-dei-consumi" class="project-doc-anchor" aria-hidden="true"></span>Consulta in pratica il registro dei consumi {#实际查一次消耗记录}

Apri «Narrativa lunga → Impostazioni generali → Statistiche di utilizzo» (titolo della pagina: «Statistiche di consumo»). Scegli se mostrare solo il progetto corrente o tutti i dati registrati, poi individua l’attività recente in base all’orario. Controlla il tipo di attività, i token di input e output, il modello e il costo registrato. Se non trovi l’attività, verifica prima l’ambito del filtro e se il modello è stato effettivamente chiamato. Consultare una proposta, copiare del testo o ripristinare una risposta originale esistente non genera una seconda chiamata identica.

L’interfaccia converte dollari statunitensi e yuan cinesi al tasso di cambio impostato. La conversione riguarda solo la visualizzazione, non l’addebito effettivo del fornitore. Se manca il prezzo o il consumo esatto, un valore pari a zero non indica che il servizio è gratuito. Conserva orari, dati del modello e registri di esecuzione fino al confronto con la fattura del fornitore. Per verificare i costi, non iniziare da «Cancella la cronologia dei consumi»: la cancellazione è irreversibile, non comporta rimborsi e non annulla le richieste remote.

Per ridurre i costi, limita prima l’attività a un paragrafo, un capitolo o un’inquadratura. Esamina il risultato della fase precedente prima di avviare la produzione nella fase successiva. Se l’attività si interrompe, supera il tempo limite o risulta in uno stato sconosciuto, controlla prima l’attività originale. L’invio di una nuova richiesta potrebbe comunque comportare un addebito separato.


## <span id="verificare-prima-il-numero-di-chiamate-per-il-task-dell-intero-libro" class="project-doc-anchor" aria-hidden="true"></span>Verificare prima il numero di chiamate per il task dell'intero libro {#全书任务先核对调用数}

La funzione "Narrativa lunga con un clic" di Lu Nüang è impostata di default su 1.000.000 caratteri di testo principale, 21 volumi e 334 capitoli. L'interfaccia prevede 691 chiamate al modello; le impostazioni, la pianificazione dei volumi e capitoli, il testo principale e la memoria di passaggio richiamano il modello, e la correzione del formato o la scrittura supplementare possono aumentare il conteggio. Riduci prima l'obiettivo nelle "Impostazioni di lunghezza" e usa campioni brevi per decidere se continuare. Vedi [Operazione del primo bozzetto completo del libro](/it/guides/assistant#one-click-book).

Dopo l'annullamento dell'intercettazione della capacità dei Token lato software, materiali completi potrebbero portare a costi di input più elevati. Le riserve di misurazione non sono limiti di output rigidi e le chiamate stimate non sono fatture finali; le autorizzazioni per costi e numero di chiamate, i vincoli di consumo espliciti dell'autore e i limiti effettivi del servizio rimangono in vigore. Il ripristino delle risposte originali esistenti non rimanda invio; se il risultato è sconosciuto, il compito originale viene conservato.

## <span id="which-operations-may-cost-money" class="project-doc-anchor" aria-hidden="true"></span><span id="quali-operazioni-possono-comportare-costi" class="project-doc-anchor" aria-hidden="true"></span>Quali operazioni possono comportare costi {#哪些操作可能产生费用}

| Operazione | Costo del modello |
| --- | --- |
| Modifica manuale e consultazione del testo principale esistente | Non richiedono chiamate al modello |
| Controllo delle differenze tra file, sincronizzazione, convalida della struttura e ripristino | Esecuzione locale, senza consumo di token di IA |
| Generazione con IA, continuazione del testo, estrazione, apprendimento dello stile di scrittura e revisione semantica | Richiedono chiamate al modello; i costi dipendono dal fornitore |
| Generazione di immagini, audio e contenuti simili | Addebito in base al servizio corrispondente; i soli token di testo non bastano per determinare il costo |
| Conversione deterministica dei formati e creazione di pacchetti con materiali esistenti | L’elaborazione locale non richiede di per sé un modello |

## <span id="understanding-tokens" class="project-doc-anchor" aria-hidden="true"></span><span id="come-interpretare-i-token" class="project-doc-anchor" aria-hidden="true"></span>Come interpretare i token {#token-应该怎样看}

L’input comprende i requisiti dell’attività e il materiale pertinente effettivamente letto. L’output è il contenuto generato dal modello. Non esiste un rapporto di conversione fisso tra caratteri cinesi e token valido per tutti i modelli.

Consulta nell’app le statistiche di utilizzo e il registro dei modelli effettivamente usati, poi confrontali con la fattura del fornitore. Se mancano dati precisi sull’utilizzo o sui prezzi, non considerare la stima come l’importo da pagare. Non calcolare i costi attuali in base a un vecchio listino.

## <span id="control-costs-in-this-order" class="project-doc-anchor" aria-hidden="true"></span><span id="ordine-dei-passaggi-per-controllare-i-costi" class="project-doc-anchor" aria-hidden="true"></span>Ordine dei passaggi per controllare i costi {#控制费用的顺序}

1. Prova il modello con un’attività di piccole dimensioni prima di passare a un intero capitolo o a un’opera completa.
2. Definisci l’ambito delle modifiche: per correggere un passaggio di dialogo non serve rigenerare tutto il capitolo.
3. Verifica che le fonti siano corrette e che il materiale sia sufficiente, così da ridurre i tentativi inutili.
4. Conferma le proposte a monte prima di generare i risultati a valle, per non continuare a spendere seguendo un approccio sbagliato.
5. Imposta budget separati per testo, immagini e audio e conferma lo storyboard prima di realizzare il fumetto.
6. In caso di errore, controlla prima l’autenticazione, il saldo, i limiti di frequenza e lo stato della rete.

Il flusso di lavoro creativo formale pone limiti alle correzioni e ai nuovi tentativi, ma un intero flusso di produzione può comprendere più attività. Questo non significa che il modello possa essere chiamato solo una o due volte per l’intera opera.

## <span id="models-and-context" class="project-doc-anchor" aria-hidden="true"></span><span id="modelli-e-contesto" class="project-doc-anchor" aria-hidden="true"></span>Modelli e contesto {#模型与上下文}

Una finestra di contesto più ampia non significa che ogni materiale debba essere inviato. Scegliere un modello adatto al compito, utilizzare assegnazioni di capitoli precise e materiali verificati; il recupero aiuta a trovare i riferimenti ma non sostituisce la verifica dell'autore.

I modelli locali potrebbero non comportare addebiti esterni per token, ma hanno comunque costi in termini di hardware, memoria, tempo ed elettricità.

I prezzi dei modelli e le note sulle esperienze d’uso del vecchio WPS sono conservati nella [guida storica ai costi](/it/archive/token-cost-2026-07-06) e non costituiscono consigli di acquisto attuali.

Continua a leggere: [Configurazione del modello](/it/getting-started/model-config) · [Risoluzione dei problemi](/it/guides/troubleshooting).

## <span id="november-27-follow-up-automatic-output-and-image-recovery-charges" class="project-doc-anchor" aria-hidden="true"></span><span id="integrazione-del-27-novembre-output-automatico-e-costi-di-recupero-delle-immagini" class="project-doc-anchor" aria-hidden="true"></span>Integrazione del 27 novembre: output automatico e costi di recupero delle immagini {#_11月27日追加-自动输出与图片恢复费用}

Con #681 sono state rimosse dal percorso condiviso per i contenuti lunghi le vecchie quote di testo e quantità e il limite fisso aggiuntivo per l’output. In base a #695, le nuove richieste ignorano anche i vecchi limiti di output dell’API globali, per preimpostazione e per singola richiesta. Restano validi la capacità effettiva del servizio, l’autorizzazione esplicita alla spesa, il saldo e i permessi. La lunghezza del contenuto prevista per un’attività e il limite di output dell’API sono impostazioni distinte. Una capacità sconosciuta non è illimitata: il servizio può comunque rifiutare la richiesta completa. L’utilizzo viene registrato in base alla risposta effettiva. Quando si ripristina una risposta della chat già restituita, si riutilizzano i dati di contabilizzazione originali senza inviare di nuovo la richiesta.

Ogni volta che selezioni «Genera» per la copertina di un’opera viene inviata al massimo una richiesta POST per l’immagine. «Recupera l’immagine restituita» e «Recupera l’immagine dalla risposta originale salvata» elaborano solo risultati già disponibili. Interrompere l’attesa o non conoscere l’esito non dimostra che non ci sia stato alcun addebito. «Genera una nuova immagine» invia un’altra richiesta, il cui costo è sconosciuto. Verifica prima l’attività e la proposta originali, poi decidi se inviare un’altra richiesta. In base a #681/#685.


## <span id="november-25-forecasts-limits-and-actual-usage" class="project-doc-anchor" aria-hidden="true"></span><span id="_25-novembre-previsione-limite-massimo-e-utilizzo-effettivo" class="project-doc-anchor" aria-hidden="true"></span>25 novembre: previsione, limite massimo e utilizzo effettivo {#_11月25日-预测、上限与实际用量}

Le riserve del team e le stime mostrate nell’interfaccia servono alla contabilizzazione e alla verifica preliminare delle autorizzazioni. Non diventano più automaticamente limiti di contenuto per ogni invio. Le richieste effettive restano soggette ai limiti espliciti stabiliti dall’autore o dal modello, ai vincoli della competenza o del protocollo, al saldo disponibile e alla capacità del servizio. Le attività lunghe possono consumare più token e anche le eventuali compressioni, revisioni e richieste suddivise in fasi generano un consumo effettivo. Le riserve per le revisioni dell’ambito sono stabilite dal contratto congelato. I budget non validi causano un errore esplicito. Non interpretare «automatico» o la rimozione dei vecchi valori fissi come sinonimo di gratuito o illimitato. In base a #604/#607/#614/#615.

L’IA di StoryForge usa il servizio di modelli che configuri tu. I costi dipendono dal fornitore, dal modello effettivamente utilizzato e dalla richiesta. Il progetto non offre una quota gratuita standard per l’uso dei modelli.
