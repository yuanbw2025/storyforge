<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="motion-comic-prompt-engineering-and-quality-rules" class="project-doc-anchor" aria-hidden="true"></span><span id="metodologia-progettazione-dei-prompt-e-regole-di-qualita-per-i-fumetti-animati" class="project-doc-anchor" aria-hidden="true"></span>Metodologia: progettazione dei prompt e regole di qualità per i fumetti animati {#方法论-漫剧prompt工程与质量规则}
::: tip Fonte della migrazione
Questa pagina è stata convertita in Markdown a partire dai materiali originali sui prompt in formato Word, mantenendo per quanto possibile la struttura, la terminologia, le tabelle e gli esempi originali. I prompt qui presentati sono risorse creative e riferimenti metodologici; non costituiscono l’unico modello di esecuzione nel codice attuale di StoryForge. Per il comportamento effettivo del prodotto, fanno fede il repository e l’interfaccia attuali.
:::




## <span id="scopo-del-documento" class="project-doc-anchor" aria-hidden="true"></span>Scopo del documento {#文档定位}

Questa metodologia si concentra sulla progettazione per fasi dei prompt per le serie a fumetti, sulla fedeltà ai fatti, sulla fattibilità audiovisiva, sul controllo qualità e sul raccordo tra i flussi di lavoro. L’obiettivo principale è definire un metodo di ingegneria dei prompt che consenta di generare, verificare e iterare e che si possa integrare nel processo creativo.

## <span id="five-core-conclusions" class="project-doc-anchor" aria-hidden="true"></span><span id="i-la-conclusione-piu-importante" class="project-doc-anchor" aria-hidden="true"></span>I. La conclusione più importante {#一、最重要的结论}

1.  La sceneggiatura e lo storyboard devono essere realizzati in fasi distinte. Il flusso consigliato è: storia o romanzo originale → snodi narrativi e scelte di adattamento → sceneggiatura standard per fumetto animato → pacchetto di produzione dello storyboard → generazione di immagini e video, doppiaggio e montaggio. Riunire sceneggiatura, storyboard, regia, prompt per le immagini e revisione in un solo prompt aumenta sensibilmente il rischio di assegnazioni errate dei personaggi, durate imprecise e omissioni di formato.

2.  I ganci narrativi non devono avere la precedenza sul testo originale. Ricava i ganci di apertura e chiusura dai pericoli, dalle differenze di identità o di status, dalle azioni incompiute, dalle rivelazioni o dalle fratture emotive del materiale di partenza. Non inventare fatti, non anticipare rivelazioni e non aggiungere sviluppi narrativi di scarsa qualità solo per rendere la storia «più avvincente».

3.  Un ritmo serrato non significa eliminare i nessi di causa ed effetto. Quando si condensa il racconto, il rischio più comune è tagliare i passaggi preparatori necessari: le battute sembrano così fuori luogo, i personaggi sanno all’improvviso cose che non dovrebbero sapere e le azioni non si concatenano più. Elimina le ripetizioni, ma conserva le ragioni necessarie per capire i comportamenti successivi.

4.  Raccontare per immagini non significa accumulare termini di ripresa. Una resa visiva efficace traduce gli stati interiori astratti in azioni, microespressioni, spazi, oggetti di scena e conseguenze. Non funziona invece stipare in una sola inquadratura variazioni di scala incompatibili, usare parole astratte che non si possono rendere visivamente o inserire più battute e azioni complesse in un’inquadratura brevissima.

5.  Il prompt deve includere un controllo di validazione. Un punto debole frequente è descrivere nel dettaglio la resa visiva e il formato di output senza requisiti abbastanza espliciti per l’autoverifica e la coerenza dei personaggi. Gli errori ad alto rischio riguardano di solito la durata, i personaggi, l’attribuzione delle battute, la fedeltà al materiale di partenza e la continuità logica.

## <span id="failure-classes-and-review-order" class="project-doc-anchor" aria-hidden="true"></span><span id="_2-modalita-di-errore-comuni" class="project-doc-anchor" aria-hidden="true"></span>2. Modalità di errore comuni {#二、常见失败模式}

Tra gli errori da prevenire con particolare attenzione ci sono:

- L’immagine o l’azione non può essere completata nell’inquadratura indicata.

- Disallineamento del ritmo, del gancio e della densità delle informazioni.

- Mancano campi nell’output o le istruzioni non sono state seguite completamente.

- Errori nelle battute, nella narrazione e nell’attribuzione a chi parla.

- I fatti del materiale di partenza vengono omessi, riscritti o ampliati senza fondamento.

- Le informazioni sui personaggi, il loro aspetto, il loro stato e le loro relazioni non sono coerenti.

- Discontinuità nella causalità, nella cronologia, nello spazio o nel contesto.

- La formulazione è innaturale, non rende il significato con precisione o non si addice al personaggio.

- La durata di un’inquadratura, la sequenza temporale o la durata totale è calcolata in modo errato.

- Ignora i requisiti di conformità dei canali di distribuzione e i vincoli di produzione.

Verifica la qualità in quest’ordine: fatti e identità di chi parla → causalità e continuità → durata e carico di ogni inquadratura → coerenza dei personaggi e delle immagini → ritmo e agganci narrativi → formato e lingua → conformità e produzione. Non valutare prima l’intensità per poi aggiungere a posteriori il fondamento fattuale.

## <span id="separate-the-work-into-stages" class="project-doc-anchor" aria-hidden="true"></span><span id="_3-flusso-di-lavoro-standard-in-cinque-fasi" class="project-doc-anchor" aria-hidden="true"></span>3. Flusso di lavoro standard in cinque fasi {#三、标准五阶段工作流}

### <span id="fase-1-registrare-i-riscontri-nei-materiali-di-partenza" class="project-doc-anchor" aria-hidden="true"></span>Fase 1: Registrare i riscontri nei materiali di partenza {#阶段1-素材证据登记}

Estrai i personaggi, le identità, le relazioni, la cronologia, i luoghi, gli oggetti di scena, le informazioni note, le battute originali, le azioni chiave, le catene di causa ed effetto, gli elementi di anticipazione narrativa e il punto in cui termina il contenuto fornito. Tutte le modifiche successive devono poter essere ricondotte a riscontri nel materiale di partenza.

### <span id="fase-2-decisioni-di-adattamento-e-condensazione-della-trama" class="project-doc-anchor" aria-hidden="true"></span>Fase 2: decisioni di adattamento e condensazione della trama {#阶段2-改编决策与情节压缩}

Contrassegna i contenuti come da mantenere, condensare, unire, riordinare, rendere visivamente, integrare se consentito o lasciare senza aggiunte. Integra solo le azioni e le transizioni necessarie a rendere comprensibili le inquadrature. Non scrivere nuovi sviluppi della trama oltre il punto in cui termina il materiale fornito.

### <span id="fase-3-sceneggiatura-standard-per-un-fumetto-animato" class="project-doc-anchor" aria-hidden="true"></span>Fase 3: sceneggiatura standard per un fumetto animato {#阶段3-标准漫剧剧本}

Per ogni scena di ogni episodio, fornisci l’intestazione della scena, i personaggi presenti, le azioni visibili sullo schermo, i dialoghi, le indicazioni OS/VO necessarie e le indicazioni sonore. In questa fase definisci la trama, i personaggi, le emozioni e le scene. Non generare prompt per la creazione di immagini con l’IA inquadratura per inquadratura.

### <span id="fase-4-pacchetto-di-produzione-dello-storyboard" class="project-doc-anchor" aria-hidden="true"></span>Fase 4: Pacchetto di produzione dello storyboard {#阶段4-分镜生产包}

Suddividi la sceneggiatura approvata in inquadrature e crea una tabella di continuità per personaggi e scene. Per ogni inquadratura, definisci durata, scala, punto di vista, composizione, azione, battute, effetti sonori, fotogrammi iniziale e finale e un prompt distinto per la generazione dell’immagine.

### <span id="fase-5-verifica-indipendente-e-revisione-mirata" class="project-doc-anchor" aria-hidden="true"></span>Fase 5: verifica indipendente e revisione mirata {#阶段5-独立审查与定向修订}

Prima verifica, poi revisiona. La verifica segnala errori di fatto, incongruenze nei personaggi, errori di durata e problemi di carico delle inquadrature, continuità, agganci narrativi e formato. In fase di revisione correggi solo i problemi individuati nella diagnosi.

## <span id="quality-rules" class="project-doc-anchor" aria-hidden="true"></span><span id="_4-regole-stabili-per-le-revisioni-qualitative" class="project-doc-anchor" aria-hidden="true"></span>4. Regole stabili per le revisioni qualitative {#四、稳定的质量修订规则}

- Riduci il bisogno di spiegazioni. Nei formati brevi, privilegia meccaniche comprensibili a colpo d’occhio, senza appesantire il contenuto con lunghe spiegazioni su un mondo complesso.

- Metti il conflitto al servizio del genere e del pubblico. In una storia d’amore tenera, deve far progredire la relazione e favorire la crescita dei personaggi. In un racconto di mistero, deve cambiare la comprensione degli eventi da parte del pubblico. In un dramma catartico, deve accumulare tensione per poi scioglierla, non limitarsi ad aggiungere azione drammatica.

- L’arco di un personaggio deve svilupparsi attraverso una sequenza di azioni. Al punto di partenza, all’innesco, alla scelta, al prezzo da pagare e al punto di arrivo deve corrispondere un evento della trama per ciascuno. Non basta sostituirli con un’unica conclusione astratta.

- Riorganizza gli episodi anziché dividere la storia in parti uguali. Accorpa gli episodi più deboli e dai più spazio ai momenti culminanti e alle risoluzioni narrative, così che ogni episodio abbia una funzione propria e trasmetta il proprio stato a quelli successivi.

- Trasforma il linguaggio letterario astratto in indicazioni di recitazione. Scomponi le emozioni espresse in modo figurato in posture, sguardi, espressioni del viso, azioni ed esiti osservabili.

- Le battute devono suonare naturali senza perdere la loro logica. Nel riscriverle in un linguaggio quotidiano, conserva i punti di vista e l’identità dei personaggi. Non eliminare il contesto precedente che serve a dare senso al dialogo solo per accorciare le frasi.

- Dai la precedenza alla logica del mondo reale. Il comportamento degli adulti, le procedure professionali, le distanze fisiche, le fonti di informazione e l’uso degli oggetti di scena devono essere plausibili. Non sostituire il conflitto con gesti infantili o sequenze esagerate.

- Il formato di output fa parte della qualità dei contenuti. Campi mancanti, battute attribuite alla persona sbagliata, indicazioni VO o OS errate e una durata totale sbagliata non sono piccoli problemi di formattazione: sono incidenti di produzione.

## <span id="timing-model" class="project-doc-anchor" aria-hidden="true"></span><span id="_5-regole-sulla-durata-e-sul-carico-per-inquadratura" class="project-doc-anchor" aria-hidden="true"></span>5. Regole sulla durata e sul carico per inquadratura {#五、时长与镜头负载规则}

1.  Durata delle battute: per un doppiaggio chiaro in cinese, calcola di norma 3,5–4 caratteri cinesi al secondo. In caso di esplosioni emotive, voce rotta dal pianto o pause frequenti, calcola 3–3,5 caratteri cinesi al secondo. Includi le pause necessarie nella durata delle battute, senza limitarti a contare i caratteri.

2.  Momento dell’azione

- Un singolo cambio di espressione o di sguardo: circa 1–2 secondi.

- Una singola azione semplice: circa 2–3 secondi.

- Azione composta con un punto di partenza e un esito: circa 4–6 secondi.

- Spostamenti in scena, interazioni, azioni di prendere o posare oggetti di scena o reazioni di più persone: di solito richiedono più di 5 secondi. Se necessario, suddividere in più inquadrature.

1.  Durata di una singola inquadratura. Se dialogo e azione possono svolgersi contemporaneamente, l’inquadratura deve durare almeno quanto il più lungo dei due. Se le azioni devono svolgersi in sequenza, somma le loro durate. Prevedi altri 0.5—1 secondi per la transizione. Se un’inquadratura non rientra nel tempo assegnato, va suddivisa, accorciata o prolungata. Non falsificare la durata totale.

2.  Verifica cumulativa: per ogni inquadratura indica il tempo di inizio, il tempo di fine e la durata. Somma le durate riga per riga, poi verifica la durata totale. Se non corrisponde all’obiettivo, modifica il contenuto delle inquadrature o il tempo assegnato a ciascuna; non limitarti a cambiare il testo «Durata totale stimata».

## <span id="visual-continuity" class="project-doc-anchor" aria-hidden="true"></span><span id="_6-regole-di-continuita-per-i-personaggi-e-i-contenuti-generati-dall-ia" class="project-doc-anchor" aria-hidden="true"></span>6. Regole di continuità per i personaggi e i contenuti generati dall’IA {#六、角色与-aigc-连续性规则}

- Stabilisci riferimenti visivi fissi per ogni personaggio: fascia d’età, corporatura, tratti del viso, acconciatura, abbigliamento di base, oggetti distintivi e colori.

- Per ogni scena, registra gli stati che possono cambiare: ferite, macchie, grado di umidità, oggetti di scena in possesso, emozioni, posizioni e orientamento.

- Mantieni coerenti l’illuminazione, il meteo, il tempo, la disposizione dello spazio e la direzione sullo schermo per tutta la durata della stessa scena continua.

- Assegna a ogni inquadratura un solo compito visivo principale. Passa a una nuova inquadratura quando cambia sensibilmente la scala del piano, un personaggio cambia posizione o l’azione entra in una nuova fase.

- Nei prompt per la generazione di immagini, usa «costanti visive globali + variabili specifiche dell’inquadratura» per evitare di ripetere esattamente le stesse parole chiave in ogni inquadratura e mantenere lo stile coerente.

- Descrivi per intero l’aspetto di ogni personaggio alla sua prima apparizione. Nelle inquadrature successive, indica l’ID del personaggio e i cambiamenti di stato nell’inquadratura, senza generarlo di nuovo.

## <span id="reverse-engineering-a-prompt-from-samples" class="project-doc-anchor" aria-hidden="true"></span><span id="_7-principi-per-costruire-prompt-a-ritroso" class="project-doc-anchor" aria-hidden="true"></span>7. Principi per costruire prompt a ritroso {#七、反向-prompt-构建原则}

1.  Valuta prima se vale la pena imparare dall’esempio stesso. Non ricavare regole da un risultato che contiene errori evidenti.

2.  Classifica i tratti come osservazioni dirette, inferenze ragionevoli, scelte occasionali del campione, errori sospetti o elementi indeterminabili.

3.  Ogni regola ricavata per analisi inversa è accompagnata da esempi a sostegno e da un livello di confidenza.

4.  Il fatto che una tecnica non compaia nel campione non significa che debba essere vietata.  Un vincolo negativo può derivare solo da una regola esplicita, da uno schema di evitamento ricorrente e coerente o da riscontri comparativi.

5.  Il numero di episodi, scene e personaggi e la lunghezza delle battute di un singolo campione non si possono generalizzare direttamente; i valori numerici specifici del progetto vanno sostituiti con variabili.

6.  Il prompt ricostruito a ritroso deve conservare la struttura e le capacità, senza trattare la trama specifica dell’esempio come una regola generale.

7.  È obbligatorio eseguire un test di riproducibilità: genera un risultato usando input dello stesso tipo ma mai visti prima, poi confronta struttura, stile, fatti, ritmo e formato, senza pretendere una riproduzione parola per parola.

8.  La revisione umana è un passaggio formale, non una correzione facoltativa.

## <span id="acceptance-checklist" class="project-doc-anchor" aria-hidden="true"></span><span id="_8-lista-di-controllo-per-l-accettazione-dei-prompt" class="project-doc-anchor" aria-hidden="true"></span>8. Lista di controllo per l’accettazione dei prompt {#八、prompt-验收清单}

- I materiali di input e i segnaposto sono completi; i fatti fissi sono separati dai parametri variabili.

- L’attività riguarda una sola fase: non comprende contemporaneamente scrittura della sceneggiatura, creazione dello storyboard, revisione editoriale e rielaborazione.

- È chiaro che cosa si può condensare, riordinare o completare.

- È possibile risalire a ciò che sa ogni personaggio e a chi pronuncia ogni battuta.

- Il gancio narrativo deriva dalla trama fornita, senza alterare i fatti né andare oltre il punto in cui termina il materiale fornito.

- La durata può essere calcolata inquadratura per inquadratura, e la quantità di azione e dialogo è commisurata ai secondi previsti.

- I componenti a valle possono leggere direttamente i campi di output senza dipendere da un preambolo esplicativo.

- Prevedi un autocontrollo indipendente e stabilisci che, in caso di esito negativo, venga restituita una diagnosi anziché un risultato conforme inventato.

- Gli esempi few-shot mostrano solo il formato e le trasformazioni chiave, senza contaminare la generazione con lunghi brani di risposte specifiche.

- Le affermazioni fattuali ad alto rischio, il diritto d’autore, la conformità alle regole delle piattaforme e le restrizioni alla produzione di contenuti generati dall’IA sono oggetto di verifiche separate.

## <span id="asset-record" class="project-doc-anchor" aria-hidden="true"></span><span id="_9-raccomandazioni-per-l-integrazione-nel-progetto" class="project-doc-anchor" aria-hidden="true"></span>9. Raccomandazioni per l’integrazione nel progetto {#九、项目集成建议}

Per ogni risorsa di tipo prompt, è consigliabile registrare l’ID del prompt, la versione, la fase creativa, gli input letti, i campi scritti, i fatti fissi, i parametri variabili, i divieti, lo schema di output, le regole di accettazione, le categorie di errore, i casi di test e la cronologia delle modifiche tra le versioni. In questo modo il prompt diventa un componente del flusso di lavoro di cui si può curare la manutenzione, anziché un lungo testo impossibile da tracciare.
