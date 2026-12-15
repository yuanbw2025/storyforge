---
productId: upper.text-adventure
status: preview
lastVerified: 2026-12-02
---
<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->

# <span id="text-adventure" class="project-doc-anchor" aria-hidden="true"></span><span id="avventura-testuale" class="project-doc-anchor" aria-hidden="true"></span>Avventura testuale {#文字冒险}

Per il tuo primo gioco, inizia dal [tutorial pratico completo sulle avventure testuali](/it/guides/text-adventure-first-game) e segui passo dopo passo le fasi dedicate alle fonti, al brief, alla produzione, alla revisione delle immagini, alla prova di gioco, alla pubblicazione e a entrambi i tipi di esportazione del gioco.

## <span id="distinguish-four-objects-before-starting" class="project-doc-anchor" aria-hidden="true"></span><span id="per-iniziare-verifica-prima-questi-quattro-oggetti" class="project-doc-anchor" aria-hidden="true"></span>Per iniziare, verifica prima questi quattro oggetti {#新手先核对这四个对象}

| Oggetto | Come usarlo |
| --- | --- |
| Bozza di produzione | Salvare la fonte del mondo, la direzione, le regole e i contenuti non ancora consegnati |
| Proposta di produzione | Esaminare testi, regole e illustrazioni; confluiscono nel relativo risultato di produzione solo dopo la conferma |
| Versione del prodotto | Congelare la versione dopo che ha superato i controlli; usarla come riferimento per verificare le prove di gioco e le esportazioni |
| Salvataggio del giocatore | Registrare scelte, stato e progressi in quella versione e riprendere dal salvataggio originale |

Crea prima un obiettivo breve, come «Trova la chiave del faro prima che salga la marea». Pianifica i luoghi raggiungibili, i personaggi chiave, le azioni e le condizioni di fine. Durante la prova di gioco, completa un percorso dall’inizio e verifica che le azioni non consentite vengano effettivamente rifiutate e che quelle valide modifichino lo stato come previsto. Salva a metà percorso, esci e riprendi dallo stesso salvataggio. Controlla l’inventario e gli indizi noti.

Per rivedere contenuti pubblicati, seleziona la versione corretta dalla biblioteca delle opere, apri la revisione mirata e controlla i contenuti interessati. Non rigenerare senza motivo le illustrazioni già approvate. Per esportare una pagina web autonoma, usa il punto di accesso indicato più avanti in questa pagina. Dopo l’esportazione, verifica l’apertura del gioco e il salvataggio e il caricamento delle partite in un nuovo ambiente. Un pacchetto di backup non è un gioco web autonomo.


## <span id="choose-play-or-production" class="project-doc-anchor" aria-hidden="true"></span><span id="scegli-se-giocare-o-creare" class="project-doc-anchor" aria-hidden="true"></span>Scegli se giocare o creare {#选择体验或制作}

Per provare prima un’opera integrata, apri il [catalogo degli esempi](/it/guides/examples) da «Home → Opere di esempio». Tra queste c’è *Porto Nebbia: le campane della marea perduta*, un gioco d’avventura che non richiede API di modelli. Le avventure testuali usano il proprio pacchetto di gioco pubblicato e un lettore dedicato.

Accedi alla produzione da «Avventura testuale». La sezione comprende «Opere e prove di gioco», «Direzione del prodotto», «Produzione automatizzata», «Qualità e materiali», «Pubblicazione ed esportazione» e «Inizia l’avventura». Seleziona prima l’area di lavoro e l’opera corrette. La produzione vera e propria richiede un’autorizzazione esplicita e una fonte del mondo valida. Se una versione precedente offre solo l’accesso a un’anteprima di sviluppo, verifica prima la [versione](/it/updates/compatibility).

## <span id="from-sources-to-a-playable-version" class="project-doc-anchor" aria-hidden="true"></span><span id="dalla-fonte-alla-versione-giocabile" class="project-doc-anchor" aria-hidden="true"></span>Dalla fonte alla versione giocabile {#从来源到可玩版本}

1. In Orientamento del prodotto, seleziona una versione del mondo e descrivi l’esperienza che vuoi offrire, l’ambito della trama, la scala e il budget.
2. Verifica che le fonti siano sufficienti. Se ci sono lacune, integra i materiali o prendi una decisione esplicita secondo le modalità consentite prima di avviare la produzione.
3. In Produzione automatica, verifica gli elementi prodotti, tra cui i piani per la storia e i personaggi, le missioni, le scene e i dialoghi, e gestisci i punti in attesa di conferma.
4. In Qualità e risorse, rivedi la direzione visiva e le immagini di personaggi e scene. L’autore conferma i requisiti visivi e le immagini. Le immagini possono essere incluse nella consegna solo dopo aver superato una revisione indipendente.
5. Verifica i percorsi delle missioni, le conseguenze delle decisioni e i finali, quindi completa sia la partita automatizzata sia la prova di gioco effettiva. Nelle correzioni dai priorità agli elementi che non hanno superato le verifiche e alle dipendenze coinvolte. Se il budget si esaurisce, segui le indicazioni per concedere un’autorizzazione aggiuntiva.
6. In Pubblicazione ed esportazione, controlla la versione congelata e il pacchetto del prodotto, quindi avvia l’avventura dalla versione corrispondente. Dopo aver importato il pacchetto del prodotto, controlla le fonti, le risorse e il nuovo salvataggio. Il pacchetto ha uno scopo diverso dal backup JSON dell’intero progetto.

## <span id="workspace-library-and-save-navigation" class="project-doc-anchor" aria-hidden="true"></span><span id="navigazione-nell-area-di-lavoro-nella-biblioteca-delle-opere-e-negli-archivi" class="project-doc-anchor" aria-hidden="true"></span>Navigazione nell’area di lavoro, nella biblioteca delle opere e negli archivi {#工作区、作品库与存档导航}

Quando usi la scheda «Avventura testuale» in alto per passare dalla raccolta delle opere al banco di produzione o alla modalità di gioco, l’area di lavoro attuale viene mantenuta e convalidata di nuovo. Se il Work non è valido o non appartiene all’opera corrente, il lettore non viene caricato. Se la destinazione non esiste, torna alla raccolta delle opere e ripeti la selezione. Non occorre cancellare i dati del browser.

Quando cambi salvataggio o crei una diramazione nella stessa opera, la navigazione segue il salvataggio effettivamente selezionato e il pannello del giocatore rimane al suo posto. Dopo un cambio rapido o l’uscita dalla pagina, le letture asincrone precedenti non sovrascrivono più il nuovo elenco. Se una parte dei dati non viene caricata, usa l’opzione di ripristino nell’area dell’errore e verifica i nomi dell’opera e del salvataggio prima di continuare. Questa correzione non conferma la causa della chiusura occasionale dell’intera finestra. Riferimento: [PR #208](https://github.com/yuanbw2025/storyforge/pull/208).

## <span id="play-and-recovery" class="project-doc-anchor" aria-hidden="true"></span><span id="giocare-e-riprendere-la-partita" class="project-doc-anchor" aria-hidden="true"></span>Giocare e riprendere la partita {#游玩与恢复}

Il completamento delle missioni e l’assegnazione delle ricompense vengono risolti esplicitamente secondo le regole congelate. Ogni ramo prosegue solo a partire dalle proprie azioni e dal proprio testo narrativo già confermati, e i prompt d’azione non devono presentare come compiuto un finale non ancora raggiunto. Il pannello dei salvataggi mostra la versione verificata dell’opera e non cambia versione senza avviso quando si aggiorna la pagina o si riprende a giocare.

Il diario delle missioni mostra gli obiettivi per categoria. Inventario, equipaggiamento, punti abilità e suggerimenti sulle azioni ti aiutano a decidere il prossimo passo. Le scelte dipendono dai prerequisiti e dalle risorse disponibili. L’esito dipende da ciò che accade davvero durante la partita: il testo generato da solo non basta a stabilire che un obiettivo sia stato raggiunto.

I progressi di gioco sono legati alla versione congelata. Quando aggiorni o ripristini, controlla la versione corrente e il salvataggio della partita. Se compare un avviso di danneggiamento, segui una procedura di recupero supportata senza modificare a mano i dati congelati. Anche se la produzione fallisce o viene messa in pausa, controlla prima l’esecuzione corrente e gli elementi conservati, invece di rifare subito l’intera opera.

L’input di revisione dell’attività è ora protetto durante il primo caricamento dello stato di avanzamento, così il primo caricamento in background non cancella la revisione che l’autore sta scrivendo. Il passaggio a un’altra attività di produzione o un cambio di versione del controllo dell’esecuzione continua a reimpostare l’input interessato. Non è garantito che le bozze non inviate siano conservate dopo aver ricaricato la pagina. Per i dettagli, consulta [Candidati e input di recupero](/it/guides/ai-workflow).

## <span id="library-playtests-and-local-revisions" class="project-doc-anchor" aria-hidden="true"></span><span id="raccolta-delle-opere-prove-di-gioco-e-revisioni-mirate" class="project-doc-anchor" aria-hidden="true"></span>Raccolta delle opere, prove di gioco e revisioni mirate {#作品库、试玩与局部修订}

«Opere e prove di gioco» mostra ora una copertina per opera. Apri la scheda per iniziare, continuare o scegliere un salvataggio. Le versioni precedenti con lo stesso nome sono raggruppate nella scheda. Una build con una fonte valida ma non pubblicata ufficialmente è contrassegnata come «Prova di gioco non pubblicata» e non va considerata una pubblicazione autorizzata del prodotto. Se la build scelta cambia prima dell’avvio, aggiorna la libreria e conferma di nuovo la scelta.

Durante la lettura puoi usare la modalità immersiva e regolare il carattere, il contrasto e la riduzione delle animazioni. L’avvio, la ripresa, la ramificazione e il ripristino dopo il ricaricamento utilizzano ciascuno il salvataggio corrispondente. I personaggi compaiono nelle scene in base all’elenco bloccato delle apparizioni. Le scelte soggette a restrizioni indicano quali obiettivi, oggetti o risorse mancano, e anche le azioni completate ricevono un riscontro chiaro.

Durante la produzione puoi apportare revisioni mirate, nel rispetto dei vincoli di versione, a storia, personaggi, piani delle scene, testo principale, dialoghi e percorsi già confermati. Dopo aver verificato l’impatto, riesegui solo le dipendenze da aggiornare. La messa in pausa e la ripresa, il caricamento di immagini sostitutive e la verifica visiva continuano a seguire il flusso di produzione esistente, che conserva le build precedenti e i salvataggi. Se modifichi il tempo a disposizione, puoi solo alzare il limite, senza ridurre il tempo disponibile nelle versioni precedenti.

Le funzionalità indicate sopra sono state integrate nel branch principale con la [PR #100](https://github.com/yuanbw2025/storyforge/pull/100) il 4 ottobre 2026. *L’arcipelago delle campane di marea: L’ultima luce* resta una demo locale non pubblicata. L’integrazione del codice del progetto non significa che l’opera sia stata autorizzata per la pubblicazione ufficiale o che sia direttamente disponibile in una nuova installazione. Neppure le immagini locali e i salvataggi nel browser dell’autore vengono sincronizzati tramite Git. Per gli altri branch in sospeso, consulta il [registro degli sviluppi in attesa di integrazione](/it/updates/development-status).

## <span id="revise-final-text-while-retaining-illustrations" class="project-doc-anchor" aria-hidden="true"></span><span id="revisione-della-versione-definitiva-mantenendo-le-illustrazioni" class="project-doc-anchor" aria-hidden="true"></span>Revisione della versione definitiva mantenendo le illustrazioni {#保留插图的定稿修订}

Le operazioni seguenti sono state integrate in main con la [PR #119](https://github.com/yuanbw2025/storyforge/pull/119), dopo la pubblicazione del pacchetto v4.0.0. Prima di procedere, verifica la build in uso consultando le [note di compatibilità](/it/updates/compatibility).

1. Nella produzione dell’avventura testuale in corso, espandi «Rivedi la versione definitiva e mantieni le illustrazioni (avanzato)» e fai clic su «Scarica la versione definitiva attuale per modificarla».
2. Mantieni invariati nel JSON gli identificativi della versione e del testo originale. Modifica solo i testi, le attività o le scelte consentiti. Non si tratta di un backup dell’intero progetto né di una procedura per cambiare personaggi, luoghi o impostazione artistica.
3. Importa il file di revisione, verifica gli elementi modificati e il numero di immagini mantenute, quindi spunta le caselle per confermare che le immagini originali saranno mantenute e che restano necessari un controllo indipendente delle immagini e una convalida umana.
4. Fai clic su «Crea la versione rivista e ripeti la revisione». Il sistema genera una nuova build e verifica di nuovo il testo principale, i dialoghi, la continuità, i riferimenti visivi e la partita automatizzata. La versione precedente e i suoi salvataggi vengono conservati e non vengono trasferiti automaticamente alla nuova versione.

Se il manoscritto originale è cambiato, scarica di nuovo la versione corrente prima di modificarla. Non cambiare manualmente il numero di versione per aggirare la convalida. Quando ripeti la revisione o ripristini un backup, continua a verificare le autorizzazioni all’uso delle immagini, il loro contenuto e le fonti congelate. Se le prove mancano o non sono valide, il processo si blocca: conservare le immagini non significa poter pubblicare senza revisione. Una volta concluse le modifiche, è comunque necessaria la relativa approvazione da parte di una persona.

## <span id="export-a-standalone-web-game" class="project-doc-anchor" aria-hidden="true"></span><span id="esportare-un-gioco-web-autonomo" class="project-doc-anchor" aria-hidden="true"></span>Esportare un gioco web autonomo {#导出独立网页游戏}

Lo stesso aggiornamento del ramo principale aggiunge «Esporta gioco web autonomo» alla sezione dei pacchetti prodotto in «Pubblicazione ed esportazione». L’opzione si affianca al pacchetto prodotto completo esistente e richiede una ProductRelease approvata, risorse valide, una verifica umana già completata e l’idoneità alla candidatura per la comunità. Un Build di prova non approvato non può essere esportato direttamente come opera web pronta per la pubblicazione.

1. Seleziona una versione di rilascio che ha superato la verifica di idoneità e fai clic su «Esporta gioco web autonomo».
2. Scarica il file ZIP ed estrailo. Carica l’intera cartella su un sito HTTPS che serve file statici oppure aprila tramite un server HTTP locale. Non aprire `index.html` direttamente con un doppio clic. È possibile pubblicare il gioco in una sottocartella del sito.
3. I giocatori possono aprire la pagina di ingresso della cartella per giocare all’opera con la trama e le regole congelate. Non devono installare StoryForge e il gioco non si connette ai servizi di IA. Il pacchetto include le risorse e le licenze necessarie all’esecuzione, ma non l’intero spazio di lavoro creativo, le impostazioni private o la cronologia di produzione.
4. L’esportazione non carica l’opera online e non la rende pubblica. Prima della pubblicazione, verifica separatamente i diritti sui contenuti e sulle risorse. Se l’opera deve essere resa pubblica, è l’autore a scegliere come ospitarla.

I salvataggi web rimangono nello spazio di archiviazione del sito nel browser in uso e sono separati in base all’identità del pacchetto dell’opera. Cambiare indirizzo o browser, oppure esportare di nuovo una nuova versione, non trasferisce automaticamente i vecchi salvataggi. Conserva il vecchio pacchetto per continuare a usare la versione precedente. Se un messaggio segnala che il modello del lettore non è stato compilato, usa la build corrente che include il modello anziché modificare il pacchetto per aggirare il controllo. La consegna tecnica di questa funzionalità non dimostra che una specifica opera abbia superato le verifiche di qualità con un modello reale o i test di accettazione con giocatori in carne e ossa.

Riferimenti per la verifica: [flusso di produzione](https://github.com/yuanbw2025/storyforge/commit/237f1912) · [pacchetto del prodotto](https://github.com/yuanbw2025/storyforge/commit/ecc178b8) · [percorso di produzione sul ramo principale](https://github.com/yuanbw2025/storyforge/commit/fdc5b87c).

## <span id="november-25-search-layout-and-runtime-input" class="project-doc-anchor" aria-hidden="true"></span><span id="_25-novembre-ricerca-layout-e-input-di-esecuzione" class="project-doc-anchor" aria-hidden="true"></span>25 novembre: ricerca, layout e input di esecuzione {#_11月25日-搜索、布局与运行输入}

La raccolta di avventure testuali si può filtrare localmente per titolo. Puoi vedere il numero di corrispondenze, ricevere un avviso quando non ci sono risultati e cancellare la ricerca. La configurazione, la barra degli strumenti, le viste di copertina e di dettaglio e i riepiloghi dei salvataggi sono più compatti, ma i titoli lunghi e le descrizioni restano integrali. Il filtro non modifica opere, versioni o sessioni. Le azioni esistenti per avviare, consultare i dettagli e accedere ai salvataggi restano invariate. In base a #588.

Gli input delle attività in fase di esecuzione, tra cui quelle relative a intenzioni e dialoghi, sono dimensionati in base alla capacità verificata della connessione. Se la capacità è sconosciuta, 16k resta il riferimento. Continuano a essere verificati l’ammissione delle richieste, i permessi dei ruoli, lo stato di sola lettura del mondo e le regole di ripristino. Le nuove azioni non vengono eseguite automaticamente per conto del giocatore. In base a #641.

## <span id="november-19-draft-deletion-and-libraries" class="project-doc-anchor" aria-hidden="true"></span><span id="_19-novembre-eliminazione-delle-bozze-e-raccolta-delle-opere" class="project-doc-anchor" aria-hidden="true"></span>19 novembre: eliminazione delle bozze e raccolta delle opere {#_11月19日-草稿删除与作品库}

Le raccolte di opere di gioco di ruolo da tavolo e di AVG ora includono un’opzione di eliminazione con conferma. Nelle avventure testuali si possono eliminare solo le bozze di produzione non ancora eseguite. Prima esegui un backup e verifica l’elemento da eliminare: una volta confermata, l’eliminazione è irreversibile. Il mondo originale, il romanzo originale e le altre opere non verranno eliminati. L’eliminazione viene rifiutata se l’elemento è già stato eseguito, se la sua versione è cambiata o se non appartiene al record previsto. Aggiornare la pagina non aggira questi controlli. In base a #466.

## <span id="november-13-saving-recovery-and-usage-checks" class="project-doc-anchor" aria-hidden="true"></span><span id="_13-novembre-verifica-di-salvataggio-ripristino-e-utilizzo" class="project-doc-anchor" aria-hidden="true"></span>13 novembre: verifica di salvataggio, ripristino e utilizzo {#_11月13日-保存、恢复与使用核对}

Se avvii un’operazione nel salvataggio A e poi passi a B, ogni intento di A che arriva in ritardo resta associato ad A. L’interfaccia non torna ad A e i dati inseriti in B non vengono cancellati. Risolvi i conflitti relativi ai luoghi della trama principale in base all’attività originale e nell’ambito corretto. Prima di proseguire, verifica i personaggi e i luoghi già salvati. Dopo l’interruzione della produzione o il cambio di turno, il consumo già rilevato continua a essere conteggiato per l’attività originale. Se l’esito è sconosciuto, mantieni lo stato in attesa di conferma senza effettuare un nuovo invio automatico. Se il salvataggio delle preferenze non riesce, le selezioni correnti vengono mantenute. In base a [#315](https://github.com/yuanbw2025/storyforge/pull/315), [#320](https://github.com/yuanbw2025/storyforge/pull/320), [#362](https://github.com/yuanbw2025/storyforge/pull/362) e [#384](https://github.com/yuanbw2025/storyforge/pull/384).


> Questa è al momento un’anteprima. La produzione professionale, la revisione dei materiali, la pubblicazione e l’esecuzione deterministica sono già implementate. La qualità dei contenuti prodotti con modelli reali, i test di gioco con partecipanti umani e la prima opera finita consigliata dalla comunità richiedono ancora verifiche di accettazione dedicate.

Le avventure testuali ruotano attorno alla scelta delle azioni, alle risorse dell’inventario, allo stato delle abilità, alle missioni e ai finali. Ogni opera fa riferimento a una versione congelata del mondo e conserva i propri materiali di produzione, le immagini, le versioni pubblicate e i progressi di gioco.
