<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="make-your-first-avg-from-your-own-text-and-assets" class="project-doc-anchor" aria-hidden="true"></span><span id="crea-il-tuo-primo-avg-con-i-tuoi-testi-e-materiali" class="project-doc-anchor" aria-hidden="true"></span>Crea il tuo primo AVG con i tuoi testi e materiali {#用自己的文本和素材做第一个-avg}

## <span id="first-play-both-preset-paths-before-changing-them" class="project-doc-anchor" aria-hidden="true"></span><span id="prima-di-modificare-un-preset-per-la-prima-volta-prova-entrambi-i-percorsi-fino-alla-fine" class="project-doc-anchor" aria-hidden="true"></span>Prima di modificare un preset per la prima volta, prova entrambi i percorsi fino alla fine {#第一次改预设-先把这两条路线试玩通}

**«Lettura lineare e palcoscenico»:** Mantieni le regole predefinite per il primo assemblaggio. Lo stato iniziale è «Luci spente». Seleziona «Accendi le luci» per passare a «Luci accese». La variabile booleana `lit` passa da falso a vero e il palcoscenico assume una palette diurna al posto di quella notturna. Verifica questo percorso prima di modificare dialoghi, titolo e sfondo, così potrai capire se eventuali problemi dipendono dalle regole o dai nuovi materiali.

**«Scelte, conoscenze e oggetti»:** Davanti alla scrivania, apri lo zaino. Scegli prima «Esamina la busta», poi «Mostrala al custode» e infine «Conferma la consegna». Non puoi completare la consegna senza aver esaminato la busta. L’esame fa scoprire il sigillo al giocatore; mostrarlo permette anche al custode di venirne a conoscenza. Solo a quel punto le condizioni per la consegna sono soddisfatte. Esiste anche il finale «Continua a custodirla». Segui separatamente entrambi i percorsi e verifica i cambiamenti negli oggetti, nelle conoscenze e nelle relazioni.

### <span id="change-rules-not-only-choice-labels" class="project-doc-anchor" aria-hidden="true"></span><span id="modificare-la-regola-non-solo-il-testo-del-pulsante" class="project-doc-anchor" aria-hidden="true"></span>Modificare la regola, non solo il testo del pulsante {#修改规则而不是只改按钮文字}

In «Regole di sistema» puoi modificare i valori iniziali delle variabili, i limiti numerici minimi e massimi e i titoli delle scene. I valori iniziali si applicano alle nuove partite e non modificano automaticamente i salvataggi esistenti. Modificare il testo di un’opzione cambia solo ciò che viene visualizzato; transizioni, condizioni ed effetti continuano a essere determinati dalle regole.

Per aggiungere o rimuovere scene o modificare le condizioni, espandi «Configurazione avanzata: regole complete, script e messa in scena». Modifica un elemento alla volta nella configurazione valida esistente, mantenendo schema, version e gli identificatori usati nei riferimenti incrociati. Se modifichi il campo key di una scena, aggiorna anche i riferimenti a quella scena negli script, nei punti di ingresso o nelle azioni. Dopo aver applicato la configurazione avanzata, salvala prima di procedere. Se la convalida non riesce, rimani nella bozza e correggi gli errori senza avviare l’assemblaggio.

### <span id="make-media-actually-appear-on-stage" class="project-doc-anchor" aria-hidden="true"></span><span id="porta-davvero-immagini-e-suoni-in-scena" class="project-doc-anchor" aria-hidden="true"></span>Porta davvero immagini e suoni in scena {#让图片和声音真的出现在舞台上}

Importa prima le risorse in «Risorse» e indicane nome, uso, fonte e licenza. In «Messa in scena e doppiaggio» aggiungi poi sfondi, sprite dei personaggi, illustrazioni CG o suoni. Per ogni intervento scegli **il punto del dialogo, il momento (prima, durante o dopo la battuta), la risorsa e la durata**. Per gli sprite occorre indicare anche il personaggio e la posizione orizzontale. Se non ci sono risorse del tipo richiesto, il pulsante è disabilitato. Il solo caricamento non fa apparire automaticamente la risorsa.

Per iniziare, associa uno sfondo alla battuta iniziale. Assembla il tutto, verificalo con una prova di gioco, poi aggiungi gli elementi di messa in scena uno alla volta. Se devi generare il doppiaggio, consulta le effettive condizioni di accesso nella [Guida a immagini e suoni](/it/guides/avg-ai-media). Non modificare i dati per abilitare un pulsante e non aggirare un esperimento non ancora disponibile.


Questo tutorial segue il percorso «Assemblaggio di sistemi ed effetti (sperimentale)» per creare una versione che puoi provare, salvare e ripristinare in StoryForge. Inizia con il testo dell’autore e con risorse importate legalmente. Non è necessario attivare le fabbriche sperimentali di immagini e audio. AVG è ancora in anteprima. Questo tutorial non promette di generare con un clic un gioco commerciale o un pacchetto di installazione autonomo.

## <span id="expected-results" class="project-doc-anchor" aria-hidden="true"></span><span id="cosa-dovresti-ottenere-alla-fine" class="project-doc-anchor" aria-hidden="true"></span>Cosa dovresti ottenere alla fine {#做完后应当得到什么}

Avrai una bozza modificabile, un registro di produzione confermato voce per voce, un’anteprima giocabile e il tuo salvataggio di gioco. Sono registrazioni distinte: modificare la bozza non aggiorna automaticamente una vecchia anteprima e salvare i progressi di gioco non salva le modifiche dell’autore non ancora inviate.

## <span id="_1-prepare-and-select-a-world-version" class="project-doc-anchor" aria-hidden="true"></span><span id="_1-prepara-e-scegli-una-versione-del-mondo" class="project-doc-anchor" aria-hidden="true"></span>1. Prepara e scegli una versione del mondo {#_1-准备并选择世界版本}

1. Vai in «Motore dei mondi → I miei mondi», scegli o crea un mondo e inserisci i personaggi, i luoghi e il contesto necessari per questa scena. Non occorre scrivere prima un’intera enciclopedia.
2. In «Versioni e archiviazione», controlla e archivia la versione. Salvare una bozza del mondo non basta per usarla come fonte per la produzione effettiva di un AVG. Per la procedura dettagliata, vedi [Motore dei mondi](/it/features/world-engine).
3. Apri «AVG → Raccolta delle opere → Nuovo AVG». Nella pagina «Motore dei mondi», seleziona esattamente la versione appena archiviata e fai clic su «Seleziona questa versione». Se non ci sono versioni disponibili, torna alla pagina del mondo e completa l’archiviazione invece di continuare a creare nuovi AVG.

## <span id="_2-save-the-creative-direction" class="project-doc-anchor" aria-hidden="true"></span><span id="_2-salvare-la-direzione-della-produzione" class="project-doc-anchor" aria-hidden="true"></span>2. Salvare la direzione della produzione {#_2-保存制作方向}

Vai a «Banco di produzione → Storia ed esperienza» e inserisci il titolo dell’opera, il ruolo del giocatore o il protagonista, l’apertura e l’obiettivo principale, l’aspetto dell’esperienza da mettere in risalto, il rapporto d’aspetto e la durata prevista. Per iniziare, puoi creare una breve scena: per esempio, il protagonista decide se consegnare la busta al custode o continuare a tenerla con sé.

Apri «Percorsi e obiettivi dei finali» e definisci i limiti delle scelte e gli obiettivi dei finali. Fai clic su «Salva piano di produzione» o «Salva e continua». Il risultato atteso è che la scheda del piano sia stata salvata; in questa fase non vengono generati automaticamente tutti i dialoghi, le immagini o i contenuti audio. Usa «Discussione del piano» solo quando ti serve l’aiuto del modello per discutere il piano ed esamina le proposte prima di confermare. Neppure l’esito della discussione costituisce la versione ufficiale del gioco.

## <span id="_3-open-assembly-and-choose-a-preset" class="project-doc-anchor" aria-hidden="true"></span><span id="_3-apri-il-banco-di-assemblaggio-e-scegli-una-preimpostazione" class="project-doc-anchor" aria-hidden="true"></span>3. Apri il banco di assemblaggio e scegli una preimpostazione {#_3-打开组装工作台并选预设}

In «Flusso di produzione», nella sezione «Assemblaggio di sistemi ed effetti (sperimentale)», fai clic su «Apri il banco di lavoro per sistemi ed effetti». Per assemblarli come autore non è necessario selezionare l’opzione accanto, «Attiva la produzione automatica per quest’opera».

In «Configurazione del progetto», seleziona «Lettura lineare e palco» oppure «Scelte, conoscenze e oggetti». La prima opzione è adatta a far funzionare prima di tutto i dialoghi; la seconda consente di osservare come gli oggetti e le condizioni influiscano sulle scelte disponibili. Una preimpostazione è un punto di partenza per il progetto, non la tua opera originale finita. Decidi quale usare prima di rivedere la bozza: cambiare ripetutamente preimpostazione sostituisce il modello che stai modificando.

Fai clic su «Salva la bozza di revisione» e attendi il messaggio «Bozza salvata». «Carica la versione salvata» serve a recuperare una bozza esistente e non può essere usato per conservare dati inseriti ma non ancora salvati.

## <span id="_4-edit-dialogue-choices-and-rules" class="project-doc-anchor" aria-hidden="true"></span><span id="_4-modificare-dialoghi-scelte-e-regole" class="project-doc-anchor" aria-hidden="true"></span>4. Modificare dialoghi, scelte e regole {#_4-修改对白、选项和规则}

1. Apri «Dialoghi e scelte», seleziona una scena e modifica il testo e il parlante di ogni battuta. Per la narrazione, seleziona «Narratore». Usa «Aggiungi battuta» per aggiungere un dialogo e «Elimina questa battuta» per rimuovere una battuta che non serve.
2. Modifica il testo visualizzato delle scelte esistenti. Per cambiare la destinazione di una diramazione, una condizione o un effetto, modifica la struttura corrispondente in «Configurazione avanzata: regole complete, script e messa in scena», quindi fai clic su «Applica la configurazione avanzata alla bozza di modifica». Questo campo non è destinato all’inserimento di codice eseguibile; le strutture non valide verranno rifiutate.
3. Apri «Regole di sistema» e controlla i valori iniziali e gli intervalli numerici delle variabili. Se una scelta richiede un’informazione, un oggetto o una condizione, assicurati che il giocatore possa effettivamente ottenere l’informazione o l’oggetto, oppure soddisfare la condizione, prima di arrivare alla scelta. Cambiare solo il testo della scelta non ne modifica automaticamente le condizioni.
4. Salva la bozza. Per iniziare, mantieni gli identificatori stabili di scene, personaggi e battute della preimpostazione, per non lasciare destinazioni irraggiungibili cambiando solo i nomi dei riferimenti. Dopo aver modificato la struttura, segui le indicazioni del controllo completo nell’interfaccia. Non modificare manualmente le credenziali per aggirare gli errori.

## <span id="_5-import-assets-and-configure-staging" class="project-doc-anchor" aria-hidden="true"></span><span id="_5-importare-le-risorse-e-configurare-la-messa-in-scena" class="project-doc-anchor" aria-hidden="true"></span>5. Importare le risorse e configurare la messa in scena {#_5-导入素材并配置演出}

Apri «Risorse», seleziona un file, inserisci il nome della risorsa, l’uso previsto, i dettagli su provenienza e autorizzazione e il testo alternativo, poi usa il comando di importazione del pannello. Puoi selezionare esplicitamente una risorsa esistente da sostituire. Il solo caricamento del file non lo collega al palco.

Apri “Messa in scena e doppiaggio” e verifica i collegamenti e i tempi tra la scena e i dialoghi attuali, gli sfondi, i personaggi e l’audio. Le immagini usate come riferimento e quelle effettivamente impiegate nella messa in scena hanno funzioni diverse; per i suoni, controlla i punti di riproduzione e le sovrapposizioni. La prima volta puoi completare una configurazione predefinita che non dipenda da risorse generate e aggiungere poi i tuoi materiali uno alla volta: sarà più facile individuare i problemi. Per i passaggi di produzione con IA, consulta [Immagini e suoni per AVG](/it/guides/avg-ai-media).

## <span id="_6-prepare-start-and-adopt-individually" class="project-doc-anchor" aria-hidden="true"></span><span id="_6-preparare-avviare-e-accettare-gli-elementi-uno-per-uno" class="project-doc-anchor" aria-hidden="true"></span>6. Preparare, avviare e accettare gli elementi uno per uno {#_6-准备、开始并逐项采用}

1. In «Produzione e prova di gioco», salva tutte le modifiche e conferma la fonte del mondo e l’elenco delle scene e dei materiali. Compila la «Dichiarazione sui dati forniti dall’autore».
2. Fai clic su «Prepara il piano di produzione» e controlla «Piano di produzione attuale e limiti delle risorse da impiegare». Se il pulsante non è disponibile, occupati prima di eventuali dati non salvati, del mondo mancante o del record di produzione ancora aperto.
3. Fai clic su «Conferma il piano e avvia l’assemblaggio». Solo questo passaggio autorizza la produzione in corso. Non significa che tutti i contenuti siano stati accettati.
4. Occupati prima delle «Regole di sistema», poi dei copioni delle singole scene e infine di «Messa in scena e risorse multimediali». Per ciascun elemento, fai clic su «Salva la proposta», espandila per vederne il contenuto esatto, controllalo, spunta la casella della dichiarazione e poi fai clic su «Conferma l’accettazione». Se un pulsante successivo non è disponibile perché manca una conferma precedente, torna indietro e risolvi la dipendenza senza riavviare la produzione.
5. Una volta accettati tutti gli elementi obbligatori, fai clic su «Esegui l’assemblaggio e genera una nuova anteprima». Prosegui solo quando compare «La nuova anteprima è stata congelata. Puoi iniziare la prova di gioco». In caso di errore, i dati iniziali restano disponibili. Usa il messaggio di errore per correggere ciò che manca.

## <span id="_7-play-save-and-revise" class="project-doc-anchor" aria-hidden="true"></span><span id="_7-prove-di-gioco-salvataggi-e-revisioni" class="project-doc-anchor" aria-hidden="true"></span>7. Prove di gioco, salvataggi e revisioni {#_7-试玩、存档和返修}

Fai clic su «Gioca a questa anteprima». Controlla l’ordine dei testi, i personaggi e gli sfondi, le condizioni di ogni scelta, le scene di destinazione e i finali. Salva i progressi in «Gioca → Salvataggi e percorsi», poi carica il salvataggio per verificare che venga ripristinata la stessa versione.

Per modificare i dialoghi o le risorse, torna alla pagina di produzione e seleziona «Avvia la revisione da questa anteprima», quindi salva le modifiche e prepara una nuova versione. L’anteprima e il salvataggio precedenti vengono conservati. Se hai già iniziato ma devi cambiare piano, usa «Interrompi, mantieni l’assemblaggio attuale e prepara una nuova versione». Non alterare direttamente i registri di esecuzione.

## <span id="_8-preserve-results-and-understand-release-limits" class="project-doc-anchor" aria-hidden="true"></span><span id="_8-conservazione-dei-risultati-e-limiti-di-pubblicazione" class="project-doc-anchor" aria-hidden="true"></span>8. Conservazione dei risultati e limiti di pubblicazione {#_8-保留成果与发布边界}

Fai clic su «Esporta backup completo» e salva il file fuori dal browser. Un backup non è un lettore autonomo. Quando sono soddisfatti i requisiti, prosegui con «Pubblicazione e versioni» o «Accettazione della versione del prototipo locale». Alcuni flussi di lavoro professionali per immagini e audio non consentono ancora di pubblicare prototipi locali: puoi soltanto provarli e farne un backup. Segui le indicazioni visualizzate.

## <span id="troubleshoot-by-symptom" class="project-doc-anchor" aria-hidden="true"></span><span id="in-caso-di-blocco-cerca-la-causa-in-base-al-sintomo" class="project-doc-anchor" aria-hidden="true"></span>In caso di blocco, cerca la causa in base al sintomo {#卡住时按现象查}

| Sintomo | Cosa controllare prima | Passo successivo |
| --- | --- | --- |
| Nessuna versione del mondo | Hai salvato solo una bozza? | Torna al motore del mondo, sigilla il mondo e scegli una versione |
| Pulsante di avvio disabilitato | Bozza, mondo, record di produzione corrente e avvisi sulle funzionalità sperimentali | Salva e risolvi gli avvisi uno per uno senza creare duplicati |
| Pulsante di conferma della proposta disabilitato | Accettazione a monte e dichiarazione di verifica dell’autore | Esamina la proposta esatta e accettala esplicitamente |
| L’immagine esiste ma non appare sul palco | Uso previsto nella rappresentazione, associazioni a scene e personaggi e versione dell’anteprima corrente | Correggi le associazioni e genera una nuova anteprima |
| Dopo l’aggiornamento compare ancora il vecchio contenuto | Hai salvato una bozza, una proposta o una versione congelata? | Riprendi dal record corretto senza sovrascrivere il vecchio salvataggio |
| Nessun pulsante per esportare un gioco autonomo | Il percorso attuale supporta solo l’anteprima locale? | Conserva un backup completo; il pacchetto del progetto non è un programma di installazione |
