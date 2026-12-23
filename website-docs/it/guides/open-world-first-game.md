<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="make-and-verify-your-first-text-open-world" class="project-doc-anchor" aria-hidden="true"></span><span id="crea-e-valida-il-tuo-primo-mondo-aperto-testuale" class="project-doc-anchor" aria-hidden="true"></span>Crea e valida il tuo primo mondo aperto testuale {#制作并验证第一个文字开放世界}

Le schermate qui sotto sono state acquisite il 2 dicembre 2026 nella versione di sviluppo effettivamente in esecuzione in locale, usando uno spazio di lavoro dimostrativo fittizio e isolato e opere integrate. Fai clic su un’immagine per ingrandirla e usa la didascalia per trovare il pulsante corrispondente. Il piano dell’autore, i controlli preliminari e le sessioni di gioco con le opere integrate sono indicati separatamente. I nomi di dominio usati per la connessione sono stati oscurati.

Questo tutorial parte da un mondo e da obiettivi di portata limitata, poi ti guida attraverso la produzione, i controlli, la pubblicazione, i salvataggi dei giocatori e l’approvazione da parte di una persona dopo la pubblicazione. I mondi aperti testuali sono attualmente in anteprima. «Aperto» non significa che la generazione sia illimitata, né che l’IA possa aggirare le regole per modificare lo stato del giocatore.

Se vuoi solo prendere confidenza con l’interfaccia di gioco, apri la pagina del giocatore in «Mondo aperto testuale» e scegli «Prova Cresta di sale: La notte in cui l’acqua smise di scorrere» oppure «Giochi narrativi integrati». Per queste opere già pronte non occorre configurare prima un modello e i progressi vengono salvati separatamente. Questo non significa che la tua opera sia stata completata o approvata.

## <span id="_1-limit-the-goal-to-one-checkable-region" class="project-doc-anchor" aria-hidden="true"></span><span id="_1-per-prima-cosa-circoscrivi-l-obiettivo-a-un-ambito-verificabile" class="project-doc-anchor" aria-hidden="true"></span>1. Per prima cosa, circoscrivi l’obiettivo a un ambito verificabile {#_1-先把目标缩到一个可检查的区域}

Quello che segue è un **esempio di input**, non un prodotto finito integrato: «Il giocatore ripara le lampade del porto e deve rimettere in funzione il faro prima che salga la marea. Può ispezionare i moli, negoziare con il custode o cercare materiali sostitutivi. Le sue scelte effettive determinano il finale: mantenere aperto il canale di navigazione o evacuare prima gli abitanti.»

Inizia con pochi luoghi e personaggi e un ciclo di gioco di base completo. Devi sapere perché i giocatori agiscono, che cosa possono fare come prima mossa, come l’esplorazione e le trattative cambiano la missione, come procedere dopo un fallimento e come arrivare a finali diversi. Una mole di informazioni enciclopediche irrilevanti non può sostituire questi elementi.

Scarica prima un [backup completo](/it/guides/backup-restore), prepara il modello di testo e il servizio immagini e leggi la [guida ai costi](/it/guides/token-cost). Verifica separatamente le chiamate all’IA per la produzione, per le risorse multimediali e durante l’esecuzione. Una stima non equivale alla fattura effettiva.

## <span id="_2-select-a-sealed-world-derive-novels-first" class="project-doc-anchor" aria-hidden="true"></span><span id="_2-seleziona-un-mondo-sigillato-se-parti-da-un-romanzo-deriva-prima-il-mondo" class="project-doc-anchor" aria-hidden="true"></span>2. Seleziona un mondo sigillato; se parti da un romanzo, deriva prima il mondo {#_2-选择封存世界-小说先派生}

### <span id="existing-world" class="project-doc-anchor" aria-hidden="true"></span><span id="mondi-esistenti" class="project-doc-anchor" aria-hidden="true"></span>Mondi esistenti {#已有世界}

Vai a «Motore dei mondi → I miei mondi» per verificare personaggi, luoghi, contesto e regole, poi completa «Versioni e archiviazione». Vai a «Mondo aperto testuale → Produzione», seleziona lo spazio di lavoro corrente e questa WorldRelease, quindi controlla l’anteprima delle fonti e le eventuali lacune.

### <span id="starting-with-a-novel" class="project-doc-anchor" aria-hidden="true"></span><span id="prima-il-romanzo" class="project-doc-anchor" aria-hidden="true"></span>Prima il romanzo {#先有小说}

Apri un’opera autonoma di narrativa lunga o breve e seleziona «Deriva prima una bozza del mondo dal romanzo». Verifica l’ambito della derivazione, che comprende tutti i contenuti semantici confermati finora, e confermalo esplicitamente. Nella pagina del mondo, controlla la bozza generata, poi sigillala e seleziona una versione. Da quel momento il romanzo originale e il mondo vengono gestiti separatamente e non si sincronizzano in automatico.

Selezionare una fonte non avvia la produzione. I record precedenti che usano direttamente un romanzo come fonte possono essere conservati per verifiche e tracciabilità. Non usarli per avviare una nuova produzione aggirando l’attuale requisito di un mondo sigillato.

[![In «Versioni e archiviazione», congela prima la revisione e pubblica una versione del mondo, poi passala a un prodotto specifico dalla sezione a destra. In questo passaggio non viene ancora creato alcun gioco.](/images/tutorials/it/interactive/shared-world-release.png)](/images/tutorials/it/interactive/shared-world-release.png)

*Figura 1: In «Versioni e archiviazione», congela prima la revisione e pubblica una versione del mondo, poi trasferiscila al prodotto specifico dal pannello di destra. A questo punto il gioco non è ancora stato creato.*


[![Verifica la versione e le lacune nella pagina di conferma delle fonti. In fondo alla pagina, «Continua alla conversazione con l’agente principale» apre il briefing senza avviare la produzione.](/images/tutorials/it/interactive/openworld-source.png)](/images/tutorials/it/interactive/openworld-source.png)

*Figura 2: Controlla la versione e le eventuali lacune nella pagina di conferma delle fonti. In fondo alla pagina, «Prosegui con la discussione con l’agente principale» apre il briefing senza avviare la produzione.*

## <span id="_3-complete-and-confirm-the-brief" class="project-doc-anchor" aria-hidden="true"></span><span id="_3-compila-il-brief-punto-per-punto-e-confermalo" class="project-doc-anchor" aria-hidden="true"></span>3. Compila il brief punto per punto e confermalo {#_3-逐项填写并确认-brief}

Apri la pagina di conversazione e briefing dell’agente principale. Anche senza una chiave puoi compilare, salvare e confermare il briefing manualmente. Chiedere suggerimenti all’agente comporta una chiamata aggiuntiva; una volta integrati nel modulo, i suggerimenti restano modificabili.

1. **Esperienza centrale e protagonista:** Il giocatore interpreta una persona che ripara i fanali di navigazione. L’obiettivo principale è ripristinare la rotta navigabile; all’inizio si ispeziona il luogo in cui il fanale si è spento. Da evitare: offrire solo un retroscena, senza un primo compito concreto.

2. **Uso della fonte e limiti creativi:** Mantieni invariati l’identità del custode e la geografia. Puoi approfondire i personaggi minori, ma non riscrivere i fatti fondamentali già confermati. Evita che l’IA presenti le proprie supposizioni come fatti già stabiliti nella fonte.

3. **Scala, risorse multimediali e condizioni di completamento:** Fissa obiettivi contenuti per regioni, luoghi e trama principale. Definisci finali distinti e una durata di gioco effettiva a cui puntare. Evita di gonfiare le quantità o di usare il numero totale di caratteri al posto dei contenuti giocabili.

4. **Comprensione dell’agente principale e questioni aperte:** Verifica come interpreta l’obiettivo, quindi rispondi alle domande aperte o accetta esplicitamente le sue ipotesi. Evita di avviare una produzione di lunga durata prima di aver affrontato le domande aperte.

5. **Limiti inderogabili attuali del prodotto:** verifica le dichiarazioni sull’identità della fonte, sui diritti e sul processo di pubblicazione. Non considerare un playtest completato solo perché è stata spuntata la casella di una dichiarazione.

Se come fonte del protagonista scegli un personaggio di un mondo archiviato, seleziona esplicitamente la relativa scheda. Se la fonte non contiene personaggi disponibili, passa a un protagonista originale o cambia fonte. Non tirare a indovinare in base a una corrispondenza di nome. Il «Numero di finali principali» deve attualmente essere compreso tra **2 e 12**. Le schede precedenti con un solo finale restano consultabili, ma vanno riviste e confermate di nuovo prima di avviare una nuova operazione correlata.

A seconda delle opzioni disponibili, «Audio della prima versione» può essere impostato come non richiesto o facoltativo. La dotazione multimediale minima fissa comprende mappe procedurali, ritratti dei personaggi e sfondi delle scene. Non dare per scontato che scegliere di non includere l’audio renda superflua la verifica delle immagini.

Seleziona prima «Salva bozza», poi riaprila per verificare che sia ancora disponibile e completa «Conferma il brief». Una conferma riuscita comporta solo il passaggio allo stato in attesa di autorizzazione; **non è stata ancora creata una nuova build e il ciclo completo di produzione a pagamento non è partito automaticamente**.

[![Sezione del brief dedicata all’esperienza centrale: inserisci protagonista, obiettivo, conflitto e missione iniziale, poi salva la bozza in basso a destra.](/images/tutorials/it/interactive/openworld-brief.png)](/images/tutorials/it/interactive/openworld-brief.png)

*Figura 3: Area centrale dell'esperienza di briefing: compila protagonista, obiettivo, conflitto e compito iniziale, quindi salva la bozza nell'angolo in basso a destra.*


[![«Scala, risorse multimediali e condizioni di completamento» riunisce le impostazioni di regioni, luoghi, trama principale e finali; nell’immagine i finali principali sono 2.](/images/tutorials/it/interactive/openworld-scale.png)](/images/tutorials/it/interactive/openworld-scale.png)

*Figura 4: «Scala, risorse multimediali e condizioni di completamento» riunisce le impostazioni per regioni, luoghi, trame principali e finali. Nella figura sono impostati 2 finali principali.*


[![I limiti inderogabili attuali del prodotto e la conferma dell’autore si trovano in fondo al brief. Dopo la conferma compare «Verifica modello e budget». La produzione non è ancora iniziata.](/images/tutorials/it/interactive/openworld-confirmation.png)](/images/tutorials/it/interactive/openworld-confirmation.png)

*Figura 5: I limiti inderogabili attuali del prodotto e la conferma dell’autore si trovano alla fine del brief. Dopo la conferma compare «Verifica modello e budget». La produzione non è ancora iniziata.*


## <span id="_4-review-model-prices-and-budget-then-start" class="project-doc-anchor" aria-hidden="true"></span><span id="_4-verifica-il-modello-i-prezzi-e-il-budget-prima-di-autorizzare-l-avvio" class="project-doc-anchor" aria-hidden="true"></span>4. Verifica il modello, i prezzi e il budget prima di autorizzare l’avvio {#_4-核对模型、价格与预算-再授权开始}

1. In «Verifica modelli, credenziali e budget di produzione» controlla il fornitore e il modello effettivi, le assegnazioni delle attività e le configurazioni disponibili. Per apportare modifiche, apri le impostazioni, poi torna e verifica di nuovo che tutto sia pronto per questa esecuzione.
2. Esamina l’istantanea dei prezzi e il budget. Se non c’è una tariffa corrispondente, segui le indicazioni della pagina senza applicare il prezzo di un modello omonimo o di un’altra piattaforma.
3. Controlla il numero di chiamate, le quote di input e output, il costo stimato e la riserva per le correzioni. Sono limiti massimi autorizzati: non garantiscono il consumo integrale e non rappresentano la fattura effettiva.
4. Prosegui a «Congela fonti, piano di produzione e autorizzazione dell’autore» ed esamina cosa verrà letto per questa esecuzione, le dipendenze tra le attività e le informazioni sui diritti.
5. Conferma l’avvio di questa esecuzione usando l’apposito pulsante di avvio nella pagina. Solo dopo aver verificato nuovamente fonti, brief, modello e budget, il sistema congela gli elementi e crea le attività di produzione.

Se manca una fonte, la configurazione è obsoleta o il budget non è valido, segui le indicazioni del messaggio corrispondente e poi ripeti la preparazione. Non modificare direttamente il database e non fare clic più volte su Avvia.

[![Pagina di verifica preliminare del modello e del budget. Il dominio di connessione è oscurato e le credenziali mostrate non sono ancora complete. Segui prima le indicazioni sulla configurazione e sul preventivo, poi conferma il budget.](/images/tutorials/it/interactive/openworld-model-budget.png)](/images/tutorials/it/interactive/openworld-model-budget.png)

*Figura 6: pagina di verifica preliminare del modello e del budget. Il dominio di connessione è oscurato e nell’immagine mancano ancora alcune credenziali. Gestisci prima gli avvisi di configurazione e tariffazione, poi conferma il budget.*

## <span id="_5-review-all-three-production-lines" class="project-doc-anchor" aria-hidden="true"></span><span id="_5-esaminare-la-produzione-in-corso-secondo-tre-direttrici" class="project-doc-anchor" aria-hidden="true"></span>5. Esaminare la produzione in corso secondo tre direttrici {#_5-按三条线审查当前制作}

L’area di lavoro si divide in «Contenuti di gioco», «Configurazione dei sistemi del prodotto» e «Produzione delle risorse multimediali». Insieme costituiscono un’unica opera:

- **Contenuti di gioco:** verifica la storia, il protagonista, i personaggi, le missioni, i dialoghi e i finali. Nell’esempio, spiega come si scopre perché le luci si sono spente e come si prosegue se la trattativa fallisce.
- **Configurazione dei sistemi del prodotto:** verifica le mappe, le azioni, i combattimenti, la progressione, la creazione di oggetti e il commercio, oltre alle condizioni. Scrivere un brano in cui si riceve una ricompensa non significa che le regole l’abbiano assegnata.
- **Produzione di risorse multimediali:** controlla i ritratti dei personaggi, gli sfondi delle scene, le mappe e i loro collegamenti effettivi. Apri le immagini una per una, accettale o rimandale indietro e conferma esplicitamente di averle davvero esaminate. Né il raggruppamento dei personaggi né i controlli automatici possono sostituire la valutazione visiva.

Espandi un’attività per visualizzare dipendenze, blocchi, costi e punti da cui avviare le correzioni. Se un filone di lavoro non è ancora completo, non usare i risultati di un’altra build o di un’opera integrata. Una revisione o una rilavorazione crea una build figlia, quindi riassembla e verifica gli elementi a valle interessati. La versione originale e i salvataggi vengono conservati.

Dopo un’interruzione, torna prima all’attività originale e controllane lo stato. Se il sistema dispone già di un risultato completato, riprendi il flusso originale. Se l’esito è sconosciuto, verificalo seguendo le indicazioni iniziali. Non inviare di nuovo la richiesta senza segnalarlo e non ricreare un’opera con lo stesso nome per cancellare gli addebiti precedenti.

## <span id="_6-complete-quality-gates-and-graybox-play-before-publication" class="project-doc-anchor" aria-hidden="true"></span><span id="_6-completare-il-controllo-di-qualita-e-il-test-di-gioco-a-scatola-grigia-prima-della-pubblicazione" class="project-doc-anchor" aria-hidden="true"></span>6. Completare il controllo di qualità e il test di gioco a scatola grigia prima della pubblicazione {#_6-发布前完成质量门和灰盒试玩}

Apri “Qualità, playtest live, problemi e validazione aggiornamenti” e segui il flusso reale della pagina:

1. **Criteri bloccanti senza deroghe:** risolvi prima i blocchi effettivi, per esempio quelli relativi a fonti, assemblaggio, regole e risorse multimediali necessarie.
2. **Doppia valutazione di bilanciamento e narrazione:** consulta il parere del modello attuale. Motiva singolarmente ogni raccomandazione a cui scegli di derogare, laddove consentito. Non è possibile derogare ai criteri bloccanti.
3. **Calibrazione indipendente del modello e dei dati:** in «Verifica delle revisioni», nelle Impostazioni, seleziona una **combinazione di fornitore e modello** diversa da quella usata per la generazione. Cambiare solo la chiave non rende la verifica indipendente. Dopo aver confermato l’autorizzazione di spesa, fai clic su «Esegui una calibrazione indipendente e blocca la ricevuta», quindi controlla i risultati effettivi. Il testo grezzo che non è stato possibile analizzare non è una ricevuta di esito positivo.
4. **Test di gioco in graybox isolato:** fai clic su «Prova la build attuale» e percorri effettivamente dall’interfaccia di gioco i cicli essenziali richiesti dall’opera, come esplorazione, missioni, combattimento, progressione e recupero. Puoi combinare fino a 6 sessioni della build attuale come indicato nella pagina, ma almeno una deve arrivare effettivamente a un finale.
5. **Ricevute di registrazione dei problemi:** registra i problemi riscontrati, risolvi quelli bloccanti e verifica di nuovo i contenuti interessati.
6. **Blocca il giudizio sulla qualità di pubblicazione:** controlla personalmente a campione la narrazione e la guida al giocatore, le differenze tra le missioni regionali, i limiti delle conoscenze nei dialoghi, le risorse multimediali e l’accessibilità. Conferma l’elenco dei problemi, quindi seleziona «Verifica di nuovo tutte le evidenze e blocca il giudizio sulla qualità».

Il playtest graybox di questa fase non equivale alla successiva validazione di entrambi i finali con giocatori reali. Prima della pubblicazione servono prove effettive di calibrazione, playtest graybox e qualità per la build attuale. Non inserire dichiarazioni su esperienze di gioco umane che non si sono ancora svolte.

## <span id="_7-publish-an-immutable-version-then-start-a-formal-save" class="project-doc-anchor" aria-hidden="true"></span><span id="_7-pubblica-una-versione-immutabile-poi-avvia-un-salvataggio-ufficiale" class="project-doc-anchor" aria-hidden="true"></span>7. Pubblica una versione immutabile, poi avvia un salvataggio ufficiale {#_7-发布不可变版本-再开正式存档}

Apri «Pubblica ufficialmente ProductRelease», inserisci il nome della pubblicazione, verifica fonti e diritti, Build e prove di qualità, regole sull’immutabilità delle versioni e autorizzazione alla pubblicazione immediata. Poi fai clic su «Verifica di nuovo e pubblica v… in modo atomico». A pubblicazione riuscita, registra la versione effettivamente pubblicata.

Apri «Giocatore» e seleziona la tua versione pubblicata, quindi scegli esplicitamente se iniziare una nuova partita o continuare da un salvataggio esistente. L’anteprima di produzione, l’esempio integrato e la versione ufficiale hanno ciascuno una propria identità. Non presentare i progressi di uno per ottenere l’accettazione di un altro.

Le normali modifiche alla bozza non cambiano i contenuti pubblicati e i vecchi salvataggi non vengono aggiornati automaticamente. Le correzioni successive richiedono una nuova build e una nuova pubblicazione.

## <span id="_8-play-and-resume" class="project-doc-anchor" aria-hidden="true"></span><span id="_8-come-giocare-e-riprendere-la-partita" class="project-doc-anchor" aria-hidden="true"></span>8. Come giocare e riprendere la partita {#_8-玩家怎样操作和继续}

1. **Scena e mappa:** Controlla prima l’obiettivo attuale, la posizione e le azioni disponibili. Verifica le condizioni e il costo dello spostamento prima di muoverti.
2. **Personaggi e input libero:** Scegli prima un bersaglio, poi descrivi cosa vuoi fare. Leggi le informazioni su intento, rischi o conferma e, dopo l’invio, verifica lo stato effettivo. Durante il gioco l’IA fornisce un’assistenza limitata e non è autorizzata a modificare lo stato a sua discrezione.
3. **Missioni, personaggio e inventario:** Dopo ogni passaggio, controlla la fase della missione, le risorse, l’equipaggiamento e la progressione. Un testo che annuncia un successo non sostituisce l’esito effettivo determinato dalle regole.
4. **Combattimento, fabbricazione e scambi:** Controlla i materiali, i requisiti delle azioni, i costi e la risoluzione. Se un requisito non è soddisfatto, segui le indicazioni per soddisfarlo; non modificare il salvataggio per sbloccare qualcosa.
5. **Registro del mondo:** Verifica quali eventi sono realmente accaduti in questa linea temporale. Non mescolarli con quelli di altri salvataggi o con fatti noti all’autore.
6. **Impostazioni di salvataggio:** Conserva i progressi attuali e, dopo essere uscito, seleziona lo stesso salvataggio per continuare. Controlla posizione, missioni e oggetti. Verifica di aver scelto il salvataggio giusto prima di eliminarlo o creare una diramazione. Scarica a parte un backup completo.

**Ritrovare un salvataggio dopo il cambio di lingua.** In Altro → Salvataggi, rami e impostazioni cerca la versione pubblicata e il nome scelto. Verifica salvataggio di origine, avanzamento delle missioni e disponibilità. Le etichette di stato e parentela possono cambiare lingua. In caso di nomi uguali confronta luogo ed eventi completati prima di riprendere. Conserva l’originale.

Se il servizio del modello non funziona, mantieni il turno e l’attività correnti e verifica prima se il risultato è già stato inviato. Una risposta che arriva dopo il passaggio a un altro salvataggio non va considerata un risultato del nuovo salvataggio. Torna al salvataggio originale e usa la sua opzione di ripristino originaria.

[![Seleziona «Prova prima Cresta di sale: la notte in cui il flusso si fermò» per aprire la presentazione dell’opera integrata, poi fai clic su «Installa e inizia». Tutte le immagini della vista giocatore qui sotto provengono da quest’opera dimostrativa pronta da giocare.](/images/tutorials/it/interactive/openworld-showcase-start.png)](/images/tutorials/it/interactive/openworld-showcase-start.png)

*Figura 7: seleziona «Prova prima La cresta di sale: La notte in cui l’acqua smise di scorrere» per aprire la presentazione dell’opera inclusa, poi fai clic su «Installa e inizia». Tutte le immagini qui sotto, dalla visuale del giocatore, provengono da quest’opera dimostrativa già pronta.*


[![Vista effettiva del giocatore: la versione pubblicata è fissata in alto. Dal pannello a sinistra puoi passare da scene, mappe, missioni e personaggi. Per prima cosa, leggi quali azioni sono disponibili al momento.](/images/tutorials/it/interactive/openworld-player-scene.png)](/images/tutorials/it/interactive/openworld-player-scene.png)

*Figura 8: La vista effettiva del giocatore. La versione pubblicata è fissata in alto; a sinistra puoi passare da scena a mappa, missioni e personaggi. Leggi prima le azioni attualmente disponibili.*


[![Seleziona «Mappa» per vedere la tua posizione, i luoghi collegati e le azioni di viaggio. Controlla prima i requisiti e i costi.](/images/tutorials/it/interactive/openworld-player-map.png)](/images/tutorials/it/interactive/openworld-player-map.png)

*Figura 9: fai clic su «Mappa» per vedere la posizione attuale, i luoghi collegati e le azioni di viaggio. Controlla prima le condizioni e i costi.*


[![In «Altro», scorri verso il basso fino a «Salvataggi, diramazioni e impostazioni», compila «Assegna un nome ai progressi attuali» e salva. L’immagine mostra il salvataggio effettivamente creato «Demo del tutorial: prima della partenza».](/images/tutorials/it/interactive/openworld-player-saves.png)](/images/tutorials/it/interactive/openworld-player-saves.png)

*Figura 10: In «Altro», scorri verso il basso fino a «Salvataggi, rami e impostazioni», compila «Dai un nome ai progressi attuali» e salva. In questo esempio è stato effettivamente creato il salvataggio «Demo del tutorial: prima della partenza».*

## <span id="_9-complete-human-dual-ending-acceptance-after-release" class="project-doc-anchor" aria-hidden="true"></span><span id="_9-completare-il-collaudo-di-accettazione-di-entrambi-i-finali-con-tester-umani-dopo-la-pubblicazione" class="project-doc-anchor" aria-hidden="true"></span>9. Completare il collaudo di accettazione di entrambi i finali con tester umani dopo la pubblicazione {#_9-发布后完成真人双结局验收}

Dopo il primo rilascio ufficiale, usa sessioni di gioco effettive di quella versione per convalidare l’esperienza dei giocatori:

1. Completa di persona **da 2 a 6 percorsi e almeno due finali diversi**, verificando il ciclo principale dell’opera e il ripristino. Almeno un input libero deve ricevere una risposta effettiva dall’IA in fase di esecuzione; un’opera dimostrativa senza API non può sostituire questa prova.
2. Torna a «Prova di gioco umana completa con due finali» e seleziona il salvataggio corrispondente. È necessario un attestato di calibrazione indipendente con esito positivo.
3. Inserisci il tempo di gioco effettivo al netto dei periodi di inattività, i punteggi e le osservazioni sui dieci criteri, i costi e i tempi di attesa. Se non puoi ottenere i costi dal fornitore, seleziona «Il fornitore non ha comunicato costi attribuibili». Non indicare le stime come importi fatturati.
4. Chi ha giocato davvero deve confermare una per una le quattro dichiarazioni, poi selezionare «Verifica di nuovo entrambi i percorsi e congela l’attestato della prova di gioco umana completa». Se ci sono problemi, registrali fedelmente perché vengano corretti. Non far firmare un modello o uno script automatico al posto della persona che ha giocato.

Questo passaggio avviene dopo la pubblicazione. **Gli utenti non devono compilare un riscontro umano per poter creare la prima versione pubblicata**. I test tecnici, il completamento degli esempi integrati e il gioco automatizzato non possono sostituire questo passaggio.

## <span id="_10-repair-and-verify-the-new-version-and-old-save" class="project-doc-anchor" aria-hidden="true"></span><span id="_10-correggi-i-problemi-poi-verifica-la-nuova-versione-e-i-vecchi-salvataggi" class="project-doc-anchor" aria-hidden="true"></span>10. Correggi i problemi, poi verifica la nuova versione e i vecchi salvataggi {#_10-修复问题-再验证新版本和旧档}

Registra un problema reale nella versione pubblicata, collega il resoconto completo della prova di gioco e crea una produzione successiva dal punto di accesso alla correzione mirata. Esamina le modifiche, ripeti i passaggi di controllo qualità interessati e pubblica quindi la versione che succede direttamente a quella di origine.

Gioca di nuovo fino a raggiungere entrambi i finali nella versione corretta. Verifica di nuovo, uno per uno, i problemi originali e gli elementi con valutazioni basse, poi registra le osservazioni in «Verifica della versione corretta con giocatori reali» e collega i percorsi effettivamente seguiti. Apri davvero il vecchio salvataggio: deve continuare a funzionare con la vecchia versione. Verifica un salvataggio derivato migrato e creato esplicitamente solo se il sistema determina che è compatibile. Dopo aver completato la dichiarazione dell’aggiornamento effettivo, congela l’attestazione e conserva la vecchia versione e il vecchio salvataggio.

Chi gioca può usare «Altro → Leggi il registro di gioco locale» per consultare le statistiche su missioni, viaggi, combattimenti e contenuti ripetuti. L’intervallo tra la prima e l’ultima voce include i periodi di inattività e quelli offline, quindi non corrisponde al tempo di gioco attivo. Impronte identiche non implicano necessariamente una ripetizione semantica. I file di feedback che scegli di esportare vengono salvati su questo dispositivo. Non vengono caricati automaticamente e non viene generata in automatico alcuna ricevuta di accettazione da parte di una persona.

## <span id="common-blockers" class="project-doc-anchor" aria-hidden="true"></span><span id="ostacoli-frequenti" class="project-doc-anchor" aria-hidden="true"></span>Ostacoli frequenti {#常见卡点}

| Sintomo | Cosa fare prima |
| --- | --- |
| Il romanzo è terminato, ma non si può passare direttamente alla produzione | Deriva prima esplicitamente un mondo, verifica che sia stato sigillato e poi seleziona quella versione |
| Il brief è confermato, ma la produzione non avanza | Continua a verificare il modello e il budget e autorizza separatamente l’avvio formale della produzione |
| Non è possibile avviare la calibrazione | Verifica i percorsi di convalida della revisione, le diverse combinazioni di fornitori e modelli e l’autorizzazione per questa esecuzione |
| Ci sono tutte le immagini, ma il controllo qualità blocca ancora l’avanzamento | Esamina e conferma ogni immagine, poi verifica le relative associazioni e la ricevuta della build corrente |
| La prima versione non è ancora stata pubblicata e non è possibile emettere le ricevute di convalida umana per entrambi i finali | Completa prima i controlli obbligatori prima della pubblicazione, la calibrazione, i test a scatola grigia e il verdetto finale sulla qualità. Esegui il collaudo con persone reali dopo la pubblicazione |
| La nuova versione è completa, ma il vecchio salvataggio è invariato | È il normale comportamento dell’associazione a una versione. Usa una migrazione di compatibilità esplicita consentita, senza sovrascrivere il vecchio salvataggio |

**Verifica finale:** Selezionare la fonte sigillata; confermare il brief e l’autorizzazione a iniziare; controllare i risultati dei tre filoni di lavoro e le immagini; superare l’attuale controllo di qualità e le verifiche graybox; pubblicare la versione effettiva; accertarsi che sia possibile riprendere le partite dai salvataggi formali; completare la prova post-pubblicazione con persone reali e verificare le eventuali correzioni necessarie, riportando fedelmente i risultati. Per le funzionalità attuali e lo storico, consultare la [panoramica del mondo aperto testuale](/it/features/interactive/open-world).
