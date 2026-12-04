<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="fiction-prompt-system-index-and-invocation-routes" class="project-doc-anchor" aria-hidden="true"></span><span id="sistema-di-prompt-per-romanzi-indice-generale-e-percorso-di-invocazione" class="project-doc-anchor" aria-hidden="true"></span>Sistema di prompt per romanzi: indice generale e percorso di invocazione {#小说-prompt-体系总目录与调用路线}
::: tip Origine della migrazione
Questa pagina è stata migrata dalle risorse originali dei prompt in Word a Markdown, mantenendo il più possibile struttura, terminologia, tabelle ed esempi del testo originale. Questi prompt sono risorse creative e metodologiche, non gli unici modelli usati in fase di esecuzione nel codice attuale di StoryForge. Per il comportamento effettivo del prodotto, fai riferimento al repository e all’interfaccia attuali.
:::




Questa directory raccoglie prompt pronti all’uso per ogni fase della scrittura narrativa e propone percorsi per utilizzarli nella narrativa lunga, nella narrativa breve, nelle opere a puntate e in opere di vari generi. La raccolta di base comprende 3 documenti metodologici, 30 documenti di prompt organizzati per fase e genere e 118 unità di prompt pronte all’uso.

## <span id="forge-writing-workshop-start-with-one-concrete-problem" class="project-doc-anchor" aria-hidden="true"></span><span id="laboratorio-di-scrittura-storyforge-partire-da-un-problema-concreto" class="project-doc-anchor" aria-hidden="true"></span>Laboratorio di scrittura StoryForge: partire da un problema concreto {#熔炉写作工坊-从一个具体问题开始}

Sono disponibili 28 modelli originali di laboratorio aggiuntivi nell'app per integrare la stesura del testo principale, revisioni parziali e riduzione dell'impronta IA. Aprire 'Libreria prompt', selezionare 'Officina di scrittura del Crogiolo' nell'ambito o cercare 'continuazione', 'dialogo', 'rimuovi-impronta-IA'. I nuovi modelli sono disattivati per impostazione predefinita e non influenzano le selezioni esistenti.

- Hai solo un’idea: scegli «Inizia con una frase». Non serve compilare le schede complete dei personaggi né tutti i dettagli dell’ambientazione.
- Vuoi iniziare a scrivere: scegli «Scheda scena» o «Scrivi scena per scena» e indica l’obiettivo e il punto in cui fermarti.
- Lo stile suona meccanico: scegli prima «Diagnosi dello stile da IA» per individuare i problemi, poi, secondo necessità, scegli una revisione leggera fedele all’originale o intervieni su gruppi di frasi, dettagli o dialoghi. Non serve usare tutte le opzioni.
- Hai finito un capitolo: scegli «Passaggio di consegne accurato», verifica che cosa sanno i personaggi e che cosa è davvero successo, poi passa al capitolo successivo.
- Ti prepari a pubblicare: usa la verifica con lettura alla cieca e gli strumenti per il titolo e la sinossi per controllare che la storia non prometta più di quanto mantenga.

Nel nodo del flusso di lavoro seleziona il modulo di prompt corrispondente, specifica il nome in «Modello di questo nodo» e inserisci i materiali. Quando colleghi l’output di un nodo a monte, imposta la variabile di destinazione su `text`. Questi modelli del Laboratorio elaborano i materiali che fornisci esplicitamente; non leggono automaticamente l’intera opera. Nelle «Istruzioni per l’IA» del nodo puoi indicare lo stile, i fatti da non modificare e il numero di caratteri.

Una volta attivati nella libreria, i quattro modelli «Rendi il testo meno artificiale ·» si possono usare anche con lo strumento che rende il testo meno artificiale. Restituiscono soltanto il testo revisionato. I modelli per la diagnosi, l’analisi dello stile e attività analoghe restituiscono rapporti e vanno eseguiti separatamente nel flusso di lavoro. Puoi clonare i modelli in «I miei modelli» e poi riscriverne i requisiti. Rendere il testo meno artificiale significa migliorare l’espressione, non eludere il rilevamento dell’IA né sostituire lo stile originale dell’autore.

## <span id="_1-read-first" class="project-doc-anchor" aria-hidden="true"></span><span id="_1-da-leggere-prima-dell-uso" class="project-doc-anchor" aria-hidden="true"></span>1. Da leggere prima dell’uso {#一、使用前先读}

1.  [Piano generale: fasi di scrittura del romanzo e sistema di prompt](https://www.kdocs.cn/wiki/l/0lcaOQZ5TDCnm7)

2.  [Basi metodologiche: principi di progettazione dei prompt per la scrittura di romanzi](https://www.kdocs.cn/wiki/l/0lcnWdWlcvxF0Y)

3.  [Standard di qualità: struttura delle risorse dei prompt, criteri di approvazione e test](https://www.kdocs.cn/wiki/l/0lcjNuozzqZhuT)

4.  [Guida all’uso: come eseguire i prompt per la scrittura di romanzi in StoryForge](https://www.kdocs.cn/wiki/l/0lci69zHlY9GkZ)

## <span id="_2-project-definition-and-story-core" class="project-doc-anchor" aria-hidden="true"></span><span id="_2-avvio-del-progetto-e-nucleo-della-storia" class="project-doc-anchor" aria-hidden="true"></span>2. Avvio del progetto e nucleo della storia {#二、立项与故事核心}

|          |                                                                        |                                   |                                |
|----------|------------------------------------------------------------------------|-----------------------------------|--------------------------------|
| **Fase** | **Documento** | **Quando usarlo** | **Risultati principali** |
| P00 | [Brief creativo e analisi delle lacune](https://www.kdocs.cn/wiki/l/0lcvKwfPJwKHzX) | Hai solo idee sparse o requisiti in conflitto | Brief creativo, vincoli chiave e questioni ancora da decidere |
| P01 | [Riordino dei materiali eterogenei e schede di ispirazione originale](https://www.kdocs.cn/wiki/l/0lce4t4aMBDEXR) | Hai raccolto molti spunti, materiali di riferimento o prompt grezzi | Unità elementari di ispirazione originale, raggruppamenti e possibili combinazioni |
| P02 | [Soggetto, promessa al lettore e differenziazione](https://www.kdocs.cn/wiki/l/0lckAt1Kt5Lcju) | Devi stabilire a chi si rivolge l’opera e quale esperienza offre | Promessa principale, confini di genere e meccanismi di differenziazione |
| P03 | [Selezione dei concetti e prova di tenuta della premessa](https://www.kdocs.cn/wiki/l/0lcv5vujtgLxtN) | Hai più idee per una storia o il suo nucleo non è ancora solido | Confronto delle opzioni, prova di tenuta e nucleo della storia |
| P08 | [Scelta del modello strutturale e svolte lungo tutto il libro](https://www.kdocs.cn/wiki/l/0lcgOj5DpfxyOR) | Il nucleo della storia è definito e sei pronto a pianificare l’intero libro | Scelta della struttura, svolte principali e verifica a ritroso del finale |

Sequenza di chiamate consigliata: P00 → P01 (se sono disponibili materiali) → P02 → P03 → P08. Se in qualsiasi fase ti accorgi che una premessa è cambiata, puoi tornare indietro e apportare modifiche. Non è necessario arrivare alla versione definitiva in un solo passaggio.

## <span id="_3-research-world-character-and-plot-engine" class="project-doc-anchor" aria-hidden="true"></span><span id="iii-ricerca-mondo-personaggi-e-motore-della-trama" class="project-doc-anchor" aria-hidden="true"></span>III. Ricerca, mondo, personaggi e motore della trama {#三、研究、世界、人物与剧情发动机}

| | | | |
|---|---|---|---|
| **Fase** | **Documento** | **Numero di prompt** | **Usi principali** |
| P04 | [Kit sui limiti dei fatti accertati e sulla ricerca per la narrativa](https://www.kdocs.cn/wiki/l/0lcsPjwj2jXbUp) | 3 | Domande di ricerca, valutazione dei fatti, trasformazione dei fatti in trama |
| P05 | [Kit per la costruzione causale e la coerenza del mondo](https://www.kdocs.cn/wiki/l/0lciJZgiDGrjSI) | 4 | Mondo minimo, catene causali, dettagli della vita quotidiana, verifica delle lacune |
| P06 | [Kit su motivazioni, relazioni e archi dei personaggi](https://www.kdocs.cn/wiki/l/0lcnVCh5mVZq2l) | 4 | Motivazioni dei personaggi, rapporti di antagonismo, rete dei personaggi secondari, stato in ogni fase |
| P07 | [Kit per l’escalation dei conflitti, la rivelazione delle informazioni e l’intreccio delle trame](https://www.kdocs.cn/wiki/l/0lchvAc71vXh2t) | 4 | Motore della trama, escalation, matrice delle informazioni, collisioni tra fili narrativi |

Mondo, personaggi e trama possono influenzarsi a ciclo continuo: le condizioni del mondo cambiano le scelte dei personaggi, queste scelte modificano le conseguenze degli eventi e le nuove conseguenze portano a loro volta a rivedere il mondo e il piano.

## <span id="_4-length-and-delivery-branches" class="project-doc-anchor" aria-hidden="true"></span><span id="iv-lunghezza-e-rami-di-consegna" class="project-doc-anchor" aria-hidden="true"></span>IV. Lunghezza e rami di consegna {#四、篇幅与交付分支}

- Narrativa lunga: [Promesse narrative a livello di volume, più trame e parte centrale](https://www.kdocs.cn/wiki/l/0lclzQxBupSgH2), 4 prompt.

- Narrativa breve: [Unità d’effetto, sintesi e finale](https://www.kdocs.cn/wiki/l/0lcaficbEhnJ0q), 4 prompt.

- Livello aggiuntivo per la narrativa a puntate: [Gratificazione del lettore, punti di interruzione e produzione](https://www.kdocs.cn/wiki/l/0lcuWWvLPvKY5r), 4 prompt, attivi solo per la narrativa a puntate.

Scegli la narrativa lunga o la narrativa breve come struttura principale; la serializzazione è un livello produttivo aggiuntivo, non una terza struttura narrativa.

## <span id="_5-chapters-prose-and-continuity" class="project-doc-anchor" aria-hidden="true"></span><span id="_5-capitoli-scene-testo-principale-e-continuita" class="project-doc-anchor" aria-hidden="true"></span>5. Capitoli, scene, testo principale e continuità {#五、章场、正文与连续性}

1.  [P10 Funzione dei capitoli, svolte nelle scene ed emozioni](https://www.kdocs.cn/wiki/l/0lco2UQN2VkW8B): 5 prompt, tra cui la creazione dei titoli dei capitoli.

2.  [P11 Primo capitolo, continuazione, dialoghi, azioni e narrazione](https://www.kdocs.cn/wiki/l/0lcowtLGm5Uaiw): 6 prompt.

3.  [P12 Memoria dei capitoli, fatti, stato, cronologia e indizi anticipatori](https://www.kdocs.cn/wiki/l/0lcb9Pb2ZYmLZG): 6 prompt.

Ciclo consigliato: compito del capitolo → schede delle scene → testo del manoscritto → memoria del capitolo e variazioni di stato → verifica rispetto al piano → capitolo successivo. Aggiorna le informazioni di continuità dopo aver confermato ogni capitolo, senza aspettare la fine del libro per metterti in pari.

## <span id="_6-revision-and-reader-validation" class="project-doc-anchor" aria-hidden="true"></span><span id="_6-revisione-e-validazione-con-i-lettori" class="project-doc-anchor" aria-hidden="true"></span>6. Revisione e validazione con i lettori {#六、修订与读者验证}

|          |                                                                                |               |                                      |
|----------|--------------------------------------------------------------------------------|---------------|--------------------------------------|
| **Fase** | **Documento** | **Numero di prompt** | **Criteri di utilizzo** |
| P13 | [Editing strutturale, causalità, personaggi e finali](https://www.kdocs.cn/wiki/l/0lcrcINW2KGfVl) | 5 | Intervenire prima sui problemi della storia; formulare una diagnosi prima di riscrivere |
| P14 | [Scene, dialoghi, punto di vista, ritmo e riscrittura mirata](https://www.kdocs.cn/wiki/l/0lcoTlvRqcNpQc) | 6 | Precisare quali modifiche sono consentite |
| P15 | [Lettura alla cieca del primo capitolo, soddisfazione delle aspettative e simulazione di beta lettura](https://www.kdocs.cn/wiki/l/0lcn1jW5gNO3Zj) | 5 | Individuare possibili difficoltà di lettura, senza sostituire i pareri dei lettori reali |

Ordine consigliato: P13 → ristrutturare in base al percorso scelto → P14 → P15 → apportare revisioni mirate ai problemi confermati.

## <span id="_7-packaging-and-prompt-management" class="project-doc-anchor" aria-hidden="true"></span><span id="_7-confezionamento-e-gestione-dei-prompt" class="project-doc-anchor" aria-hidden="true"></span>7. Confezionamento e gestione dei prompt {#七、包装与-prompt-管理}

- [P16 Titoli dei libri, presentazioni, sinossi, tag e invio dei manoscritti](https://www.kdocs.cn/wiki/l/0lcoiRJH3ih5wT): 5 prompt.

- [Revisione esecuzione P17, valutazione versione e generazione prompt](https://www.kdocs.cn/wiki/l/0lchNxFtsnUcEG): 5 prompt.

Una presentazione senza spoiler e una sinossi completa della trama hanno funzioni diverse e non possono sostituirsi a vicenda. Le nuove versioni dei prompt vanno convalidate con più tipi di esempi.

## <span id="_8-genre-specialties" class="project-doc-anchor" aria-hidden="true"></span><span id="_8-aspetti-specifici-per-tipo" class="project-doc-anchor" aria-hidden="true"></span>8. Aspetti specifici per tipo {#八、类型专项}

| | | | |
|---|---|---|---|
| **Tipo** | **Documento** | **Numero di prompt** | **Punti chiave per l’uso** |
| Giallo a indizi leali | [Soluzione, indizi, depistaggi e rivelazione](https://www.kdocs.cn/wiki/l/0lcnEVcYBznb7n) | 5 | Chi legge ha accesso alle prove decisive |
| Romance | [Relazioni, attrazione, ostacoli, intimità ed esito](https://www.kdocs.cn/wiki/l/0lcfRKxjIgrIrX) | 5 | Distinguere il romance come genere, l’amore come tema e le sottotrame sentimentali |
| Progressione | [Capacità, risorse, sfide e costi](https://www.kdocs.cn/wiki/l/0lcv0YybfYKSHC) | 5 | Rendere percepibili i progressi, mostrare come si ottengono e introdurre nuovi limiti |
| Narrativa storica | [Riferimenti storici, atmosfera d’epoca e storia inventata](https://www.kdocs.cn/wiki/l/0lccHlCMH3NYnz) | 4 | Distinguere fatti accertati, questioni controverse, lacune e finzione |
| Fantascienza | [Nuove premesse, vincoli tecnologici e conseguenze umane](https://www.kdocs.cn/wiki/l/0lcm1MJQ5bLb8g) | 4 | Derivare dalla premessa le istituzioni e le scelte dei personaggi |
| Fantasy | [Regole della magia, miti e culture, e spettacolarità](https://www.kdocs.cn/wiki/l/0lchpKyA82DFlc) | 4 | Il senso di mistero non permette di cambiare arbitrariamente le conseguenze |
| Narrazione corale | [Punti di vista multipli, peso dei personaggi e mosaico di informazioni](https://www.kdocs.cn/wiki/l/0lcn9SOEsHgbLD) | 4 | I punti di vista centrali sono insostituibili; non dare a tutti lo stesso spazio |
| Narrativa realistica e letteraria | [Pressioni quotidiane, intreccio tenue e significato aperto](https://www.kdocs.cn/wiki/l/0lcvFd9VoYW491) | 4 | Anche un intreccio tenue richiede cambiamento; i personaggi non sono semplici veicoli per un tema |
| Horror | [Minaccia, ignoto, escalation e paura che perdura](https://www.kdocs.cn/wiki/l/0lcsscDZtivhaA) | 4 | L’ignoto ha dei limiti; l’escalation non consiste solo nell’aggiungere scene cruente |
| Commedia | [Contrasti, equivoci, ritmo e dignità dei personaggi](https://www.kdocs.cn/wiki/l/0lcosuQedGg5Ew) | 4 | I personaggi agiscono secondo la propria logica; non renderli meno intelligenti per una battuta |

Le indicazioni specifiche per genere riguardano solo le regole di scrittura del genere in questione. Le regole di progetto dell’autore hanno sempre la precedenza. Per un’opera che attraversa più generi, indica una promessa principale e carica pochi generi di supporto secondo necessità.

## <span id="_9-shortest-usable-routes" class="project-doc-anchor" aria-hidden="true"></span><span id="_9-percorso-praticabile-piu-breve" class="project-doc-anchor" aria-hidden="true"></span>9. Percorso praticabile più breve {#九、最短可用路线}

- Stesura completa di narrativa lunga: P00 → P02 → P03 → P05/P06/P07 → P08 → P09L → ciclo P10/P11/P12 → P13/P14/P15 → P16.

- Narrativa lunga a puntate: segui il percorso precedente più P09R. Organizza e valuta i commenti dei lettori prima di decidere se modificare la scaletta.

- Narrativa breve: P00 → P01/P03 → P09S → P10 (semplificato) → P11 → P14/P15 → P16.

- Revisione esistente dell’intero manoscritto: P13 → verifica della continuità P12 → P14 → P15 → P16.

## <span id="_10-usage-principles" class="project-doc-anchor" aria-hidden="true"></span><span id="_10-principi-d-uso" class="project-doc-anchor" aria-hidden="true"></span>10. Principi d’uso {#十、使用原则}

1.  Non eseguire contemporaneamente più prompt di generazione che modificherebbero lo stesso fatto di destinazione.

2.  L’autore deve confermare il risultato della diagnosi prima che venga inserito nel prompt di revisione.

3.  Le regole di genere e le strategie di pubblicazione a puntate non devono prevalere sui fatti già scritti né sulle scelte esplicite dell’autore.

4.  Usa i materiali di riferimento solo per ricavarne le tecniche creative. Non riprendere nomi propri o tratti espressivi distintivi nell’opera finale.

5.  Prima di ogni scrittura, conserva la bozza originale, la versione del prompt, un’istantanea degli input e il registro dell’adozione.
