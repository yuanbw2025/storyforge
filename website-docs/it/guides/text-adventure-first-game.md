<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="make-playtest-and-export-your-first-text-adventure" class="project-doc-anchor" aria-hidden="true"></span><span id="crea-prova-ed-esporta-la-tua-prima-avventura-testuale" class="project-doc-anchor" aria-hidden="true"></span>Crea, prova ed esporta la tua prima avventura testuale {#制作、试玩并导出第一款文字冒险}

Le schermate qui sotto sono state acquisite il 2 dicembre 2026 nella versione di sviluppo effettivamente in esecuzione in locale, usando uno spazio di lavoro dimostrativo fittizio e isolato e opere integrate. Fai clic su un’immagine per ingrandirla e usa la didascalia per trovare il pulsante corrispondente. Il piano dell’autore, i controlli preliminari e le sessioni di gioco con le opere integrate sono indicati separatamente. I nomi di dominio usati per la connessione sono stati oscurati.

Questo tutorial è rivolto agli autori: crea una breve avventura a partire da un mondo sigillato, con un’apertura, missioni, azioni e un finale, quindi verifica i salvataggi di gioco e i file da consegnare. Le avventure testuali sono attualmente in anteprima; completare il flusso di lavoro tecnico non fa sì che la tua avventura venga automaticamente consigliata dalla community.

Se vuoi provare prima una storia già pronta, consulta gli [esempi che non richiedono un’API](/it/guides/examples). Tra questi, «Porto della nebbia: la campana della marea perduta» è un AVG. Per giocare a un’avventura testuale, usa un pacchetto di gioco pubblicato che soddisfi i requisiti. «Recuperare la chiave del faro prima dell’alta marea», qui sotto, è solo un **esempio di obiettivo creativo**. Dovrai creare il gioco tu: non confondere il registro locale di sviluppo del progetto di punta con un gioco finito già incluso e scaricabile.

## <span id="_1-prepare-a-world-that-supports-a-short-adventure" class="project-doc-anchor" aria-hidden="true"></span><span id="_1-prepara-un-mondo-che-possa-fare-da-ambientazione-a-una-breve-avventura" class="project-doc-anchor" aria-hidden="true"></span>1. Prepara un mondo che possa fare da ambientazione a una breve avventura {#_1-准备一个能支撑短冒险的世界}

Vai a «Motore dei mondi → I miei mondi» e prepara pochi elementi collegati tra loro: chi ripara lampade e cerca una chiave, un custode, un molo e un faro, la marea che sale come sfondo e i fatti che l’IA non deve riscrivere. Dopo aver verificato tutto, vai a «Versioni e archiviazione» per archiviare il materiale.

L’autore può ricavare esplicitamente una bozza di mondo dal romanzo, quindi verificarla e sigillarla. Una bozza di romanzo non può essere usata direttamente come fonte formale del gioco. La derivazione non cambia l’appartenenza del romanzo originale e le modifiche che avvengono nel gioco non vengono riportate automaticamente nel mondo.

Verifica le chiamate ai modelli di testo e l’instradamento delle attività nelle [Impostazioni dei modelli](/it/getting-started/model-config). Se scegli di usare illustrazioni, verifica anche il servizio di immagini attualmente in uso e la provenienza dei diritti di utilizzo. Esegui prima un [backup completo](/it/guides/backup-restore) e prevedi un budget sostenibile per le chiamate. Consulta separatamente le stime dei modelli e le fatture dei fornitori.

[![In «Versioni e archiviazione», congela prima la revisione e pubblica una versione del mondo, poi passala a un prodotto specifico dalla sezione a destra. In questo passaggio non viene ancora creato alcun gioco.](/images/tutorials/it/interactive/shared-world-release.png)](/images/tutorials/it/interactive/shared-world-release.png)

*Figura 1: In «Versioni e archiviazione», congela prima la revisione e pubblica una versione del mondo, poi trasferiscila al prodotto specifico dal pannello di destra. A questo punto il gioco non è ancora stato creato.*

## <span id="_2-save-the-brief-under-product-direction" class="project-doc-anchor" aria-hidden="true"></span><span id="_2-apri-«orientamento-del-prodotto»-e-salva-il-brief-di-produzione" class="project-doc-anchor" aria-hidden="true"></span>2. Apri «Orientamento del prodotto» e salva il brief di produzione {#_2-进入-产品定向-保存制作简报}

Nella pagina delle versioni del mondo puoi fare clic su «Passa all’avventura testuale», oppure aprire «Avventura testuale → Orientamento del prodotto». Controlla prima l’«Area di lavoro di creazione». Se compare «La produzione automatica di giochi richiede l’autorizzazione del progetto», fai clic su «Attiva esplicitamente per il progetto corrente». Questa opzione apre l’accesso alla produzione per il progetto corrente; non sostituisce l’autorizzazione per questa attività. Quando crei una nuova produzione, seleziona la «WorldRelease congelata» corretta, poi indica l’obiettivo dell’opera, la portata e i requisiti per le risorse.

[![In «Direzione del prodotto», inserisci il titolo, il protagonista e l’obiettivo iniziale, poi verifica la qualità della produzione, la portata e gli obiettivi visivi.](/images/tutorials/it/interactive/adventure-direction.png)](/images/tutorials/it/interactive/adventure-direction.png)

*Figura 2: In «Orientamento del prodotto», inserisci il titolo, il protagonista e l’obiettivo iniziale, poi verifica la qualità della produzione, la portata e gli obiettivi visivi.*


La prima volta puoi formulare le istruzioni creative così:

> Crea un’avventura portuale di portata limitata. Il personaggio del giocatore ripara lampade e deve trovare la chiave prima che salga la marea e decidere come gestire il fatto che il fanale sia spento. Mantieni l’identità del custode e la disposizione delle banchine. Anche un fallimento deve far avanzare la storia verso una nuova situazione. Le scelte devono avere condizioni spiegabili, costi in risorse ed esiti diversi, non limitarsi a cambiare la frase finale.

Nel «Contratto di prodotto per l’avventura testuale», usa la «Procedura guidata rapida». Verifica prima che la portata predefinita sia adeguata, poi compila quanto segue:

| Impostazione | Come scegliere |
| --- | --- |
| Trattamento delle fonti | Se hai poco materiale, scegli «Amplia prima le fonti scarne»; se l’ambientazione è già dettagliata, scegli «Preserva la profondità delle fonti ricche». Se hai una scaletta d’autore completa, scegli l’opzione corrispondente. |
| Punto di vista narrativo | Scegli la prima o la seconda persona e mantienila per tutto il testo. |
| Visibilità delle conseguenze | Per iniziare, «Mostra esplicitamente» aiuta a capire condizioni, costi ed esiti. |
| Esperienza emotiva desiderata | Per esempio: «Avvertire subito l’urgenza, guadagnare fiducia indagando e infine assumersi la responsabilità delle proprie scelte». |
| Requisiti per le illustrazioni | Scegli inizialmente un livello sostenibile. Deve essere possibile completare il gioco anche con il solo testo. |

Quando servono quantità precise, passa a «Controlli avanzati» e verifica ogni voce: macroregioni, regioni, luoghi, scene, missioni secondarie, eventi regionali, numero minimo di percorsi praticabili e densità delle scelte. Quantità maggiori di solito comportano costi di produzione e revisione più alti; non impostare tutto al massimo solo per «completezza».

[![Scorri fino a «Contratto di prodotto dell’avventura testuale» per configurare la gestione delle fonti, il punto di vista, la trasparenza delle conseguenze e gli obiettivi emotivi.](/images/tutorials/it/interactive/adventure-wizard.png)](/images/tutorials/it/interactive/adventure-wizard.png)

*Figura 3: Scorri verso il basso fino a «Contratto di prodotto dell’avventura testuale» per configurare la gestione delle fonti, il punto di vista, la trasparenza delle conseguenze e gli obiettivi emotivi.*


1. Leggi e conferma i «Quattro limiti», verifica le regole, che la fonte sia in sola lettura e i diritti sui materiali, quindi fai clic su «Analizza il punto di partenza giocabile». L’operazione legge il mondo sigillato e fornisce suggerimenti tracciabili, senza creare una build né effettuare chiamate al modello per produrre contenuti.

[![Dopo aver compilato e confermato tutti e quattro i limiti, fai clic prima su «Analizza il punto di partenza giocabile». Questo non avvia ancora la produzione.](/images/tutorials/it/interactive/adventure-analysis-entry.png)](/images/tutorials/it/interactive/adventure-analysis-entry.png)

*Figura 4: Dopo aver indicato e confermato tutti e quattro i limiti, fai prima clic su «Analizza i punti di partenza giocabili». Questo non avvia ancora la produzione.*


2. In «Punto di partenza tracciabile», scegli un punto di partenza adatto all’opera: trama principale, sottotrama, personaggio o punto di partenza personalizzato. Verifica cosa verrà letto questa volta, cosa va conservato e cosa non deve essere modificato.

[![Dopo l’analisi, consulta «Punti di partenza tracciabili» e seleziona la proposta adatta all’opera. L’opzione attuale è evidenziata.](/images/tutorials/it/interactive/adventure-starting-points.png)](/images/tutorials/it/interactive/adventure-starting-points.png)

*Figura 5: Dopo l’analisi, consulta i «Punti di partenza tracciabili» e seleziona l’opzione adatta a quest’opera. L’opzione corrente è evidenziata.*


3. Fai clic su «Genera brief rigoroso» e controlla il riepilogo della revisione, le dimensioni del progetto, le risorse multimediali e le questioni in sospeso. Risolvi i blocchi, poi fai clic su «Salva revisione del brief». Questi passaggi preparano il brief in modo deterministico, senza produrre automaticamente contenuti. Prima di uscire, verifica che sia comparso il record di produzione. I dati del modulo non ancora salvati non equivalgono a un brief salvato.

[![Dopo l’analisi appaiono nell’ordine «Genera un brief rigoroso» e «Salva la revisione del brief»; controlla il riepilogo della revisione qui sotto prima di salvare.](/images/tutorials/it/interactive/adventure-brief-save.png)](/images/tutorials/it/interactive/adventure-brief-save.png)

*Figura 6: Dopo l’analisi compaiono nell’ordine «Genera brief rigoroso» e «Salva revisione del brief»; controlla il riepilogo della verifica qui sotto prima di salvare.*

**Il salvataggio del brief non ha ancora avviato la produzione automatica.**

## <span id="_3-authorize-separately-and-follow-production" class="project-doc-anchor" aria-hidden="true"></span><span id="_3-autorizzare-separatamente-e-monitorare-la-produzione-automatizzata" class="project-doc-anchor" aria-hidden="true"></span>3. Autorizzare separatamente e monitorare la produzione automatizzata {#_3-单独授权-跟踪自动制作}

Vai a «Produzione automatica» e controlla il record di produzione selezionato, il brief attuale, il modello e il budget. Dopo la conferma, fai clic su «Autorizza come autore e avvia la produzione automatica».

[![Dopo il salvataggio del brief compare l’azione separata «L’autore autorizza e avvia la produzione automatica». La schermata si ferma prima dell’avvio e non mostra progressi di produzione inventati.](/images/tutorials/it/interactive/adventure-production-start.png)](/images/tutorials/it/interactive/adventure-production-start.png)

*Figura 7: Dopo il salvataggio del brief compare l’opzione separata «L’autore autorizza e avvia la produzione automatizzata». La figura si ferma prima dell’avvio e non mostra progressi fittizi della produzione.*


La produzione suddivide il lavoro in attività dedicate a storia, personaggi, percorsi e finali, trama principale e trame secondarie, missioni, testi delle scene, dialoghi, risorse multimediali e altro. Controlla le dipendenze tra le attività, le risposte originali e gli artefatti effettivi. Una singola risposta del modello non significa che l’intero gioco sia finito.

- **In attesa dell’autore:** Apri la fonte, la proposta o il riferimento visivo del personaggio interessato e verificane il contenuto prima di inviare la conferma.
- **Operazione non riuscita:** Controlla l’errore dell’attività specifica e torna al punto di accesso originale per apportare modifiche, correggere o continuare. La revisione avanzata in JSON è riservata alle attività testuali non riuscite esplicitamente supportate dalla pagina. Mantieni il formato e gli identificatori stabili.
- **Budget insufficiente:** Conserva prima il ciclo precedente, poi modifica il budget o il brief per creare una produzione successiva. Non continuare a premere Continua sperando che funzioni.
- **Esito sconosciuto:** Controlla prima l’attività e la proposta originali. Non ripetere una chiamata a pagamento che potrebbe essere già stata completata.

Al tuo ritorno, seleziona il record di produzione originale per continuare. Non creare un altro gioco con lo stesso nome per riprendere l’attività.

## <span id="_4-check-playability-not-just-readable-prose" class="project-doc-anchor" aria-hidden="true"></span><span id="_4-verifica-che-il-contenuto-sia-giocabile-non-solo-leggibile" class="project-doc-anchor" aria-hidden="true"></span>4. Verifica che il contenuto sia giocabile, non solo leggibile {#_4-审查内容-确保-能玩-而不只是-能读}

Nel banco di revisione degli artefatti di «Produzione automatica», apri uno alla volta gli elementi della versione generata corrente e confrontali con «Luoghi e mappe», «Oggetti, abilità e azioni» e «Missioni e finali»:

1. **Inizia con l’azione.** I giocatori sanno chi sono, qual è il loro obiettivo attuale, dove possono andare e cosa fare per prima cosa.
2. **Dai alle missioni cause e conseguenze.** La missione principale, le missioni secondarie e gli eventi regionali non sono semplici ripetizioni con nomi diversi. Le missioni secondarie vanno accettate prima di essere affrontate e per completare una missione occorre soddisfare condizioni effettive.
3. **Rendi le scelte realmente diverse.** Per esempio, negoziare per ottenere una chiave e cercare un’alternativa devono comportare requisiti o conseguenze diversi. Non basta cambiare il testo dei pulsanti.
4. **Mantieni coerente il sistema dei personaggi.** Gli attributi, le abilità, le risorse, gli slot dell’equipaggiamento e gli oggetti richiesti dalle regole hanno dati corrispondenti. Dire nel testo che c’è un oggetto non significa che sia già nell’inventario.
5. **Fai in modo che i percorsi possano arrivare a una conclusione.** Verifica come si passa dall’apertura ai finali, come si procede dopo un fallimento e se è lo stato effettivo a determinare quali finali sono accessibili.

**Se il controllo segnala un luogo mancante**, apri la scena indicata e verifica il nome esatto nel titolo, nella sintesi o nei passaggi narrativi. Se il luogo si chiama “Porto Vecchio” e compare solo “il molo”, prova “il molo di Porto Vecchio” e ripeti il controllo. Usa il nome originale per ogni avviso anche dopo aver cambiato lingua.

Se occorre apportare modifiche, inviale dal punto di accesso alla revisione dell’artefatto corrente, poi ricontrolla le attività e i risultati dell’assemblaggio che ne dipendono. Non modificare direttamente i pacchetti di pubblicazione congelati o gli archivi precedenti.

## <span id="_5-review-images-under-quality-and-assets" class="project-doc-anchor" aria-hidden="true"></span><span id="_5-vai-a-«qualita-e-risorse»-e-rivedi-le-immagini-una-per-una" class="project-doc-anchor" aria-hidden="true"></span>5. Vai a «Qualità e risorse» e rivedi le immagini una per una {#_5-到-质量与素材-逐张审图}

Se ci sono immagini, controlla prima la direzione visiva e i riferimenti dei personaggi, poi esamina ogni immagine effettiva. Verifica l’identità dei personaggi, il luogo, il contenuto dell’immagine, la leggibilità del testo, la fonte e i diritti d’uso. Rimanda indietro ogni immagine non conforme e spiega chiaramente il problema. Accetta solo le immagini conformi.

Come autore, conferma ogni immagine singolarmente e completa l’attestazione di revisione richiesta nella pagina. Il superamento del controllo visivo automatico non significa che l’autore abbia visto l’immagine. Caricare, generare o accettare un’immagine non significa nemmeno che sia associata alla scena giusta: durante la prova di gioco verifica cosa viene effettivamente mostrato.

Esamina i problemi che bloccano l’approvazione di qualità, correggi in modo mirato le attività non riuscite e ricontrolla il lavoro a valle interessato. Se i personaggi o le mappe sono cambiati, non usare l’esito del controllo qualità della vecchia versione per approvare quella nuova.

## <span id="_6-play-the-current-build-before-recording-real-acceptance" class="project-doc-anchor" aria-hidden="true"></span><span id="_6-prova-la-build-corrente-in-gioco-prima-di-inserire-i-risultati-effettivi-della-verifica-di-accettazione" class="project-doc-anchor" aria-hidden="true"></span>6. Prova la build corrente in gioco prima di inserire i risultati effettivi della verifica di accettazione {#_6-先试玩当前-build-再填真实验收}

Usa la «build di prova non pubblicata» della scheda di produzione corrente e verifica che sia indicata come tale sullo schermo. Completa prima uno dei percorsi principali:

1. Leggi l’apertura, osserva il luogo, parla con i personaggi presenti e prosegui usando le azioni disponibili al momento.
2. Consulta il registro delle missioni, accetta una missione secondaria e verifica i passaggi da una fase all’altra. Prova azioni di cui non soddisfi i requisiti e assicurati che i messaggi siano comprensibili.
3. Apri i pannelli del personaggio, dell’inventario e dell’equipaggiamento e verifica cosa succede quando ottieni, consumi o equipaggi oggetti e quando migliori le abilità.
4. Salva prima di una scelta chiave, prosegui fino a un finale, poi verifica un percorso diverso a partire da una diramazione o da un salvataggio consentito.
5. Esci e riapri lo stesso salvataggio, quindi verifica posizione, missioni, oggetti e versione attuale. Un normale aggiornamento della pagina non equivale a un backup completo.

In un lettore che supporta l’inserimento di testo libero, descrivi cosa vuoi fare, nei confronti di chi e in che modo. Prima di confermare, verifica a quale azione è stato associato il testo. La narrazione dell’IA non può modificare direttamente lo stato regolato dalle meccaniche di gioco. Dopo aver cambiato salvataggio, torna a quello originale per recuperare la proposta iniziale. Non applicare i risultati tardivi ai nuovi progressi.

Torna a «Qualità e risorse» e completa le effettive verifiche di accettazione previste per questo livello di consegna. Il playtest del percorso principale da parte dell’autore deve essere collegato a una sessione effettiva e ai relativi risultati. Per l’«Accettazione della copertura dei playtest con giocatori umani» occorre indicare anche l’identità di chi ha effettivamente svolto i playtest, le relative sessioni e le corrispondenti dichiarazioni di indipendenza. **Non compilare registrazioni per playtest con giocatori umani che non si sono svolti.** Le consegne commerciali e le pubblicazioni formali destinate alla community devono soddisfare anche i requisiti indicati nella pagina per le prestazioni, il percorso principale, i playtest di entrambi i ruoli con giocatori umani e la conferma di ogni singola immagine. Il gioco automatizzato non può sostituirli.

## <span id="_7-publish-and-choose-the-right-export" class="project-doc-anchor" aria-hidden="true"></span><span id="_7-pubblicazione-ed-esportazione-scegli-prima-il-prodotto-da-consegnare" class="project-doc-anchor" aria-hidden="true"></span>7. Pubblicazione ed esportazione: scegli prima il prodotto da consegnare {#_7-发布和导出-先选对交付物}

Apri «Pubblicazione ed esportazione» e verifica le evidenze relative a questa versione, alla sua qualità e alle sue risorse multimediali. Una volta soddisfatti i requisiti, fai clic su «Verifica di nuovo e pubblica in modo atomico». Il congelamento crea un ProductRelease, che non cambia se modifichi la bozza. Scegli il file in base all’uso previsto:

| Cosa vuoi fare | Cosa usare |
| --- | --- |
| Fare una copia di sicurezza della tua opera, dei dati di produzione e dei progressi locali | Esegui un backup completo del progetto e conservalo separatamente in un luogo sicuro |
| Consentire ad altri utenti di StoryForge di installare la tua opera | Usa un pacchetto di gioco per la community o per la versione definitiva che sia esportabile alle condizioni attuali; usa i pacchetti prototipo solo per gli scopi previsti |
| Consentire ai giocatori di giocare direttamente nel browser senza installare StoryForge | Quando sono soddisfatti i requisiti per l’esportazione web autonoma, usa «Esporta gioco web autonomo» |

Il pacchetto completo del gioco include trame, personaggi, regole e immagini già pubblicati. Non include i tuoi salvataggi di gioco, la configurazione dell’API o l’intera documentazione di produzione. Le build non pubblicate non vengono presentate come pacchetti di rilascio ufficiali. Se il pulsante di esportazione non è disponibile, leggi prima le indicazioni su qualità, diritti e livello di consegna.

**Dopo l’esportazione del pacchetto della comunità**, il pannello mostra l’esito una sola volta. Controlla file e versione nella cartella dei download prima di condividerli. L’esportazione non pubblica automaticamente l’opera. In caso di errore, verifica i requisiti della versione indicati dal messaggio prima di riprovare.

L’esportazione web autonoma richiede una vera versione di rilascio, risorse multimediali valide e, a seconda del caso, l’accettazione da parte di una persona o l’idoneità come candidato per la community. Dopo aver scaricato lo ZIP, **estrai l’intera cartella e pubblicala su un server HTTP/HTTPS**; non inviare soltanto un file HTML e non considerare l’apertura con un doppio clic tramite `file://` il metodo standard di esecuzione. Il lettore usa contenuti e regole congelati, quindi chi gioca non deve inserire la tua chiave del modello. Il lettore non carica automaticamente il sito al posto tuo.

Prima della consegna, verifica di persona i file scaricati. Importa il pacchetto di gioco in uno spazio di lavoro separato e autorizzato oppure apri la versione web all’indirizzo in cui è ospitata, gioca dall’inizio alla fine e prova una volta a ripristinare un salvataggio. Cambiare indirizzo web, browser o versione può comportare l’uso di uno spazio di salvataggio diverso: conserva il vecchio pacchetto e il vecchio indirizzo.

[![I pulsanti per il pacchetto del prodotto e la pagina web autonoma in «Pubblica ed esporta». Nell’immagine non è ancora presente un rilascio formale, quindi i pulsanti restano disabilitati. Prima di esportare, soddisfa i requisiti di pubblicazione e consegna descritti sopra.](/images/tutorials/it/interactive/adventure-export-gates.png)](/images/tutorials/it/interactive/adventure-export-gates.png)

*Figura 8: i pulsanti del pacchetto del prodotto e della pagina web autonoma in «Pubblicazione ed esportazione». Nella figura non è ancora presente una Release ufficiale, quindi i pulsanti restano disabilitati. Prima di esportare, completare la verifica obbligatoria per la pubblicazione e la consegna descritta sopra.*

## <span id="_8-revise-content-while-preserving-the-old-release" class="project-doc-anchor" aria-hidden="true"></span><span id="_8-modifica-una-parte-e-conserva-la-versione-precedente" class="project-doc-anchor" aria-hidden="true"></span>8. Modifica una parte e conserva la versione precedente {#_8-修订一处内容-保留旧版}

Avvia una revisione mirata a partire dai contenuti confermati nel record di produzione originale. Indica cosa va modificato e il risultato atteso, quindi genera una proposta successiva da esaminare. Dopo l’approvazione, rifai solo le parti interessate, quindi ripeti la verifica di accettazione e pubblica di nuovo. Le build, le versioni pubblicate e i salvataggi precedenti vengono conservati. I vecchi salvataggi non passano automaticamente alla nuova versione.

Per modificare il testo con precisione mantenendo le illustrazioni esistenti, espandi «Rivedi la versione definitiva e mantieni le illustrazioni (avanzato)». Seleziona prima «Scarica la versione definitiva attuale in formato modificabile». Modifica solo i testi, le attività o le scelte consentiti e mantieni invariati gli ID stabili e le versioni. Dopo averla reimportata, confronta le modifiche e verifica quali immagini sono state mantenute. Dopo la conferma, seleziona «Crea una revisione e sottoponila a una nuova verifica». Se la fonte è cambiata, scarica di nuovo la versione definitiva attuale. Non modificare a mano il numero di versione per forzare l’importazione.

## <span id="common-blockers" class="project-doc-anchor" aria-hidden="true"></span><span id="ostacoli-frequenti" class="project-doc-anchor" aria-hidden="true"></span>Ostacoli frequenti {#常见卡点}

| Sintomo | Prima cosa da fare |
| --- | --- |
| Nessun mondo selezionabile | Sigillare e selezionare la versione esatta, quindi verificare a quale area di lavoro appartiene |
| Il brief si salva, ma la produzione non parte | Verificare i punti in sospeso, i quattro limiti, il modello e il budget |
| La produzione si ferma prima delle immagini | Verificare la direzione visiva e i riferimenti dei personaggi in attesa di revisione, insieme all’attività specifica |
| C’è del testo, ma nessuna scelta eseguibile | Verificare l’assemblaggio di missioni, scene e regole nella build corrente e gli eventuali blocchi; non modificare a mano i dati di esecuzione |
| Il test di gioco riesce, ma l’esportazione definitiva non è disponibile | Verificare la pubblicazione formale, la verifica umana, le prestazioni, le risorse multimediali e l’idoneità alla consegna; superare l’anteprima non equivale a superare tutti i controlli |
| L’esportazione web segnala che il modello del lettore non è stato compilato | Usare la build o la distribuzione corretta che include il modello. Conservare il progetto senza modificare i dati per aggirare il controllo |

**Verifica finale:** salva la fonte corretta e il brief; avvia esplicitamente il processo; apri e verifica il risultato effettivo; completa il percorso principale e il ripristino; soddisfa i requisiti del livello di consegna selezionato; assicurati di poter trovare la versione ufficiale e il file effettivamente scaricabile. Per maggiori informazioni sui limiti attuali e sui miglioramenti precedenti, consulta la [panoramica dell’avventura testuale](/it/features/interactive/text-adventure).
