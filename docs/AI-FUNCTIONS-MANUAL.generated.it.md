# Manuale del comportamento dell’IA (generato automaticamente · non modificare a mano)

> Generato da `scripts/generate-ai-manual.mjs` tramite l’analisi del codice.
> Dopo aver modificato il comportamento dell’IA, esegui `npm run gen:ai-manual` per rigenerare il documento. La CI ne verifica la coerenza con `npm run check:ai-manual`.
> Le annotazioni semantiche (lo scopo funzionale e le insidie di ogni azione) sono riportate in `AI-FUNCTIONS-MANUAL.semantic.md` (aggiornato manualmente).

---

## 1. Elenco dei modelli di prompt (fonte di riferimento: PromptModuleKey)

Valori moduleKey univoci: 78. Definizioni dei modelli integrati: 223.

| moduleKey | Numero di modelli | Nome rappresentativo | Descrizione | Variabili lette |
|---|---:|---|---|---|
| `worldview.dimension` | 6 | Integrato \| Dimensione del mondo | Genera una dimensione del mondo: geografia, storia, società, cultura, economia, regole o sintesi. | `projectName` `genres` `dimension` `worldContext` `worldRulesContext` `userHint` `isSummary` `field_worldOrigin` `field_powerHierarchy` `field_divineDesign` `field_worldStructure` `field_worldDimensions` `field_continentLayout` `field_mountainsRivers` `field_climateByRegion` `field_naturalResourceOverview` `field_naturalResources` `field_races` `field_factionLayout` `field_regionDimensions` `field_politicsOverview` `field_economyOverview` `field_cultureOverview` `field_internalConflicts` `field_itemDesign` |
| `history.overview` | 1 | Integrato — Abbozzare una panoramica storica | Abbozzare un candidato modificabile per il campo storico attuale. Entra nell’ambientazione confermata solo dopo la conferma dell’autore. | `dimension` `generationMode` `currentValue` `worldContext` `userHint` |
| `history.calendar` | 1 | Integrato — Abbozzare un sistema di calendario | Abbozzare un candidato modificabile per il campo storico attuale. Entra nell’ambientazione confermata solo dopo la conferma dell’autore. | `dimension` `generationMode` `currentValue` `worldContext` `userHint` |
| `history.timeline` | 1 | Integrato — Abbozzare eventi storici | Abbozzare eventi storici candidati da zero o come aggiunte. L’autore sceglie ogni aggiunta; la cronologia esistente rimane invariata. | `generationMode` `userHint` `worldContext` |
| `history.event-refine` | 1 | Integrato — Perfezionare un evento storico esistente | Perfezionare solo l’evento originale fissato e i campi scelti esplicitamente dall’autore. Restituire candidati da confermare in seguito. | `userHint` `worldContext` |
| `history.overview-calendar` | 1 | Integrato — Abbozzare insieme la panoramica storica e il calendario | Usare gli stessi dati per abbozzare una panoramica storica e un calendario coerenti tra loro. L’autore decide separatamente quali adottare. | `generationMode` `currentValue` `worldContext` `userHint` |
| `history.keyword-content` | 1 | Integrato — Sviluppare bozze di parole chiave storiche | Generare candidati modificabili solo per le bozze di parole chiave e i campi selezionati dall’autore. Aggiungerli alle bozze dopo la conferma di ogni campo. | `userHint` `worldContext` |
| `history.keyword-refine` | 1 | Integrato — Perfezionare una parola chiave storica adottata | Generare candidati solo per i campi selezionati della parola chiave adottata originale. Aggiornare quella voce dopo la conferma di ogni campo. | `userHint` `worldContext` |
| `history.keyword-suggestions` | 1 | Integrato — Suggerire parole chiave storiche | Suggerire parole chiave storiche in diverse dimensioni. Le selezioni dell’autore diventano bozze separate e non modificano direttamente l’ambientazione confermata. | `userHint` `worldContext` |
| `character.generate` | 6 | Integrato · Progettazione completa di un personaggio | Progettare il profilo completo di un nuovo personaggio a partire dal mondo e dai personaggi esistenti. | `projectName` `genres` `worldContext` `existingCharacters` `userHint` |
| `character.dimension` | 1 | Integrato - Integrazione di dimensioni del personaggio | Aggiunge circa 200-400 caratteri di dettagli a una dimensione specifica (background / personalità/abilità, ecc.) di un dato personaggio. | `characterName` `characterInfo` `worldContext` `dimension` |
| `outline.volume` | 8 | Integrato · Scaletta dei volumi | Generare la scaletta dei volumi dell’intero libro dal mondo e dal nucleo narrativo. | `projectName` `genres` `targetWordCount` `worldContext` `storyCore` `characterContext` `worldRulesContext` `existingVolumesContext` `userHint` |
| `outline.chapter` | 1 | Integrato · Scaletta dei capitoli | Sviluppare un volume in una scaletta di 15-25 capitoli. | `volumeTitle` `volumeSummary` `worldContext` `prevVolumeSummary` `characterContext` `worldRulesContext` `userHint` |
| `chapter.content` | 22 | Integrato \| Narrativa lunga a puntate (predefinito) | Generazione di capitoli nello stile generale della narrativa web rivolta a un pubblico maschile, con tono, ritmo e lunghezza regolabili. | `chapterTitle` `chapterSummary` `worldContext` `characters` `previousChapterEnding` `worldRulesContext` `userHint` |
| `chapter.continue` | 6 | Integrato \| Prosegui un capitolo | Prosegui dalla fine del testo esistente, rispettando la lunghezza e il punto d’arresto richiesti dall’autore. | `chapterSummary` `worldContext` `existingContent` `userHint` |
| `chapter.memory` | 1 | Integrato · Memoria di continuità del capitolo | Estrarre in una chiamata sintesi, passaggio al capitolo successivo e confronto tra piano e testo. Il sistema individua le posizioni delle citazioni senza fidarsi di quelle del modello. | `chapterTitle` `chapterPlan` `nextChapterPlan` `chapterText` |
| `chapter.polish` | 1 | Integrato · Rifinire il testo | Rifinisci il testo secondo le istruzioni dell’autore, conservandone il significato originale. | `instruction` `text` |
| `chapter.expand` | 1 | Integrato · Ampliare il testo | Arricchisci il testo con dettagli, interiorità e ambientazione senza cambiare la direzione della trama. | `userHint` `text` |
| `chapter.condense` | 1 | Integrato · Accorciare il testo | Accorcia un passaggio conservando fatti, causalità e posizioni dei personaggi. | `text` |
| `chapter.rewrite` | 1 | Integrato · Riscrittura fedele | Riscrivi un passaggio con espressioni diverse, conservando i fatti della storia e i limiti informativi. | `text` |
| `chapter.check` | 1 | Integrato · Controllare un passaggio | Controlla un passaggio alla ricerca di problemi verificabili. Fornisci solo un rapporto, senza un testo sostitutivo. | `text` |
| `chapter.de-ai` | 1 | Integrato - Scrittura naturale (rimozione del tono AI) | Riscrive il testo dall'aspetto troppo sintentico per farlo sembrare più umano. | `text` |
| `foreshadow.generate` | 2 | Integrato · Suggerimenti di anticipazione | Suggerire 3-5 nuovi elementi di preparazione dal mondo, dai personaggi e dalle anticipazioni esistenti. | `projectName` `genres` `worldContext` `characters` `existingForeshadows` `hasNoForeshadows` |
| `geography.concept-map` | 1 | Integrato - Mappa concettuale SVG | Genera una mappa concettuale SVG in stile fantasy a partire dall'elenco dei luoghi. | `overview` `locationList` |
| `geography.image-map-prompt` | 1 | Integrato - Prompt per immagine di mappa | Generare un prompt di disegno della mappa del mondo per Midjourney/DALL-E/SD. | `imageStyle` `projectName` `locationNames` `locationTypes` |
| `worldview.generate` | 0 | — | — | — |
| `worldview.worldbuilding` | 12 | Contenuto del romanzo - P05-A - Specifiche del minimo mondo narrativo | Worldview · Worldbuilding · Minimum world spec for the narrative. Run using an existing template or workflow. | `story_core` `characters` `genre_promise` `research_boundary` `existing_world` `userHint` |
| `story.generate` | 6 | Integrato · Generazione del nucleo narrativo | A partire dall’ambientazione esistente e dal prompt dell’utente, genera un aspetto della storia (sintesi in una frase, concetto, tema, conflitto centrale ecc.). | `projectName` `genres` `dimension` `worldContext` `userHint` |
| `story.brief` | 1 | Contenuto del romanzo-P00-A-Progetto del romanzo: briefing del compito creativo e diagnostica delle lacune | Progetto · Progetto · Progetto del romanzo: briefing del compito creativo e diagnostica delle lacune. Esegui con template o workflow esistenti. | `raw_intent` `existing_materials` `explicit_constraints` `length_mode` `serialization_mode` `genre_candidates` `target_readers` `delivery_form` `userHint` |
| `story.ideation` | 1 | Contenuto Romanzo-P01-A-Fase di ideazione: purificazione dei materiali e schede di ispirazione originale | Ispirazione · Ispirazione · Fase di ideazione: purificazione dei materiali e schede di ispirazione originale. Utilizza i template o i workflow correnti. | `materials` `author_direction` `userHint` |
| `story.positioning` | 1 | Contenuti del romanzo - P02-A - Fase di posizionamento: Genere, impegno verso il lettore e differenziazione | Posizionamento · Posizionamento · Fase di posizionamento: Genere, impegno verso il lettore e differenziazione. Esegui utilizzando un modello o un flusso di lavoro esistente. | `story_direction` `length_mode` `delivery_mode` `author_preferences` `candidate_genres` `userHint` |
| `story.core` | 5 | Contenuto del romanzo - P03-A - Nucleo della storia: selezione dei concetti e stress test dei presupposti | Nucleo della storia · Nucleo della storia · Nucleo della storia: selezione dei concetti e stress test dei presupposti. Esegui con il template o flusso di lavoro esistente. | `creative_brief` `genre_promise` `candidate_ideas` `author_nonnegotiables` `userHint` |
| `story.packaging` | 5 | Contenuto del romanzo-P16-A-Generazione e selezione del titolo | Packaging · Packaging · Generazione e selezione del titolo. Esegui utilizzando il template o il flusso di lavoro esistente. | `core` `genre` `tone` `avoid` `userHint` |
| `rules.generate` | 1 | Predefinito \| Suggerimenti di regole creative | Suggerisce regole creative adatte al tipo di opera e al suo mondo: stile, punto di vista, tono, divieti e altre dimensioni. | `projectName` `genres` `dimension` `worldContext` `storyCore` `userHint` |
| `research.method` | 7 | Contenuti per romanzo - P04-A - Albero di questioni di ricerca e piano minimo di verifica | Ricerca e verifica · Ricerca e verifica · Albero delle domande di ricerca e piano minimo di verifica. Esegui con un modello o un flusso di lavoro esistente. | `story_core` `time_place` `key_scenes` `domains` `fictionalization` `existing_sources` `userHint` |
| `prompt.operations` | 5 | Contenuto del romanzo - P17-A - Riepilogo dell'esecuzione del Prompt e attribuzione delle differenze | Gestione dei Prompt · Gestione dei Prompt · Riepilogo dell'esecuzione del Prompt e attribuzione delle differenze. Esegui utilizzando il modello o il workflow esistente. | `metadata` `input` `output` `accepted` `feedback` `userHint` |
| `detail.scene` | 1 | Integrato · Scaletta delle scene | Sviluppare la scaletta di un capitolo in scene con personaggi, luogo, conflitto e ritmo. | `chapterTitle` `chapterSummary` `worldContext` `characters` `previousChapterEnding` `userHint` |
| `detail.chapter-planning` | 5 | Contenuto del romanzo - P10-A - Sheet di lavoro del capitolo | Pianificazione scena-capitolo · Pianificazione scena-capitolo · Sheet di lavoro del capitolo. Eseguire con template o workflow esistenti. | `volume_goal` `chapter_outline` `previous_actual` `next_plan` `states` `userHint` |
| `character.design` | 13 | Contenuto del romanzo - P06-A - Modello di pressione dei personaggi chiave | Personaggi · Personaggi · Modello di pressione dei personaggi chiave. Esegui utilizzando un template o un flusso di lavoro esistente. | `story_core` `world_pressure` `character` `story_role` `userHint` |
| `outline.plot` | 22 | Contenuto del romanzo - P07-A - Motore obiettivo—motivazione—conflitto | Trama · Trama · Motore obiettivo—motivazione—conflitto. Utilizza un template o un flusso di lavoro esistente per eseguirlo. | `story_core` `characters` `world_constraints` `length_mode` `userHint` |
| `outline.structure` | 1 | Contenuto del romanzo-P08-A-Fase strutturale: Selezione del modello strutturale e capovolgimenti dell'intero libro | Struttura · Struttura · Fase strutturale: Selezione del modello strutturale e capovolgimenti dell'intero libro. Utilizzare template o flussi di lavoro esistenti. | `story_core` `character_arcs` `world_and_constraints` `genre_promise` `length_mode` `delivery_mode` `target_words` `known_ending` `userHint` |
| `outline.long-form` | 4 | Narrativa-P09L-A-Fasi dell’opera e struttura per volumi | Struttura lunga · Struttura lunga · Fasi dell’opera e struttura per volumi. Esegui con un modello o un flusso di lavoro esistente. | `story_core` `major_turns` `character_arcs` `plot_lines` `target_length` `written_progress` `userHint` |
| `outline.short-story` | 4 | Contenuto romanzo - P09S-A - Design delle variazioni centrali del racconto breve | Architettura del racconto breve · Architettura del racconto breve · Design delle variazioni centrali del racconto breve. Esegui con un template o flusso di lavoro esistente. | `idea` `target_words` `emotion_or_insight` `rules` `userHint` |
| `outline.serialization` | 4 | Contenuto del romanzo - P09R-A - Pianificazione del ritorno di lettura per fase | Architettura a puntate · Architettura a puntate · Pianificazione del ritorno di lettura per fase. Eseguire con template o workflow esistenti. | `outline` `genre_promise` `range` `parameters` `userHint` |
| `chapter.drafting` | 6 | Contenuto del romanzo - P11-A - Bozza del primo capitolo | Testo · Testo · Bozza del primo capitolo. Eseguito tramite template o flusso di lavoro esistenti. | `brief` `core` `plan` `characters` `world` `style` `words` `userHint` |
| `chapter.continuity` | 6 | Contenuto Romanzo-P12-A-Memoria del capitolo e consegna di fine | Continuità · Continuità · Memoria del capitolo e consegna del finale. Eseguito utilizzando un modello o flusso di lavoro esistente. | `title` `text` `previous` `userHint` |
| `chapter.line-editing` | 0 | — | — | — |
| `review.developmental` | 5 | Contenuto del romanzo-P13-A-Diagnosi di sviluppo dell'intero manoscritto | Revisione macro · Revisione macro · Diagnosi di sviluppo dell'intero manoscritto. Eseguito con template o flussi di lavoro esistenti. | `brief` `promise` `outline` `manuscript` `questions` `userHint` |
| `review.line-editing` | 6 | Contenuto del romanzo - P14-A - Diagnosi a livello di scena e revisione mirata | Revisione linguistica · Revisione linguistica · Diagnosi a livello di scena e revisione mirata. Da eseguire con i template o i flussi di lavoro esistenti. | `scene` `context` `goal` `allowed` `userHint` |
| `review.reader-validation` | 5 | Contenuto narrativo - P15-A - Traccia di lettura alla cieca del primo capitolo | Validazione del lettore · Validazione del lettore · Traccia di lettura alla cieca del primo capitolo. Da eseguire con un template o un workflow esistente. | `reader` `chapter` `userHint` |
| `import.parse-character` | 1 | Integrato - Analisi del documento dei personaggi | Estrarre dati strutturati dei personaggi (JSON) dal documento di impostazione dei personaggi caricato dall'utente. | `rawDocument` |
| `import.parse-worldview` | 1 | Integrato - Analisi del documento del mondo | Estrai campi strutturati (JSON) dal documento di impostazione del mondo. | `rawDocument` |
| `import.parse-outline` | 1 | Analisi integrata del documento di outline (integrata) | Estrai dall'outline una struttura ad albero dei volumi / capitoli in formato JSON (array JSON). | `rawDocument` |
| `import.parse-all` | 1 | Analisi unificata intelligente (integrata) | Estrae in un'unica passata da un documento qualsiasi le fondamenta del mondo, la geografia, la storia, i personaggi, l'outline (volumi e capitoli) e le tecniche di scrittura. | `rawDocument` |
| `import.parse-chunk` | 1 | Prestabilito - Parsing a blocchi (Pipeline per documenti di grandi dimensioni) | Per romanzi di livello di un milione di parole, divide il testo originale in più blocchi ed estrae in modo sequenziale le basi del mondo, la geografia, la storia, i personaggi, la trama e i candidati per le voci del glossario. | `chunkIndex` `totalChunks` `knownContext` `codexCategoryCatalog` `rawDocument` |
| `import.merge-characters` | 1 | Integrato - Unione dei personaggi tra blocchi | Controlla l'elenco dei personaggi esportato a blocchi e identifica quelli che sono la stessa persona (nomi alternativi / appellativi di rispetto / soprannomi) e che dovrebbero essere uniti. | `characterList` |
| `relation.extract` | 1 | Integrato - Estrazione delle relazioni tra personaggi | Estrae automaticamente le relazioni tra personaggi dalle sinossi dei capitoli e dal testo dei capitoli. | `projectName` `characterList` `outlineSummary` `chapterContent` |
| `plot.character-driven` | 1 | Predefinito \| Trama guidata dai personaggi | Sviluppa gli eventi tra lo stato iniziale e quello desiderato dei personaggi in una scaletta di volumi e capitoli. | `projectName` `genres` `worldContext` `storyCore` `existingOutline` `characterArcs` `userHint` `worldRulesContext` |
| `plot.character-revision` | 1 | Predefinito \| Analisi dell’impatto di un cambiamento del personaggio | Analizza i cambiamenti dei personaggi durante la scrittura, distingue le parti già scritte, di transizione e non scritte e propone modifiche verificabili alla scaletta. | `revisionContext` |
| `inspiration.reverse` | 1 | Integrato · Ricostruzione dall’ispirazione | Trasformare i frammenti d’idee dell’utente in una bozza del mondo, un nucleo narrativo e personaggi iniziali. | `projectName` `genres` `inspiration` `userHint` |
| `inspiration.reverse.multiworld` | 1 | Integrato · Ricostruzione dell’ispirazione su più mondi | Per storie con più mondi: seguire le idee esplicite dell’utente per sviluppare trama principale, mondi e personaggi. | `projectName` `genres` `inspiration` `userHint` |
| `inspiration.prepare.organize` | 1 | Integrato · Preparazione dell’ispirazione · Organizzazione leggera | Creare una bozza preparatoria modificabile per l’opera corrente: Organizzazione leggera, da confermare dall’autore. | `inspiration` `userHint` |
| `inspiration.prepare.compare` | 1 | Integrato · Preparazione dell’ispirazione · Confronto delle direzioni | Creare una bozza preparatoria modificabile per l’opera corrente: Confronto delle direzioni, da confermare dall’autore. | `inspiration` `userHint` |
| `inspiration.prepare.deepen` | 1 | Integrato · Preparazione dell’ispirazione · Approfondimento di un aspetto | Creare una bozza preparatoria modificabile per l’opera corrente: Approfondimento di un aspetto, da confermare dall’autore. | `inspiration` `userHint` |
| `inspiration.prepare.position-open` | 1 | Integrato · Preparazione dell’ispirazione · Posizionamento creativo · direzione aperta | Creare una bozza preparatoria modificabile per l’opera corrente: Posizionamento creativo · direzione aperta, da confermare dall’autore. | `inspiration` `userHint` |
| `inspiration.prepare.position-defined` | 1 | Integrato · Preparazione dell’ispirazione · Posizionamento creativo · direzione definita | Creare una bozza preparatoria modificabile per l’opera corrente: Posizionamento creativo · direzione definita, da confermare dall’autore. | `inspiration` `userHint` |
| `world-group.suggest` | 1 | Predefinito — Suggerisci mondi | Suggerisce nuovi gruppi di mondi dal concetto narrativo e dai mondi esistenti, per storie tra più regni, istanze con regole proprie o mondi paralleli. | `projectName` `genres` `concept` `existingWorlds` `userHint` |
| `world-group.expand` | 1 | Predefinito — Sviluppa un mondo | Sviluppa la descrizione provvisoria di un mondo in un’ambientazione completa. | `worldName` `worldType` `draft` `otherWorlds` `storyCore` `userHint` |
| `inventory.extract` | 1 | Integrato - Estrazione dell'inventario | Estrarre dagli eventi di acquisizione / consumo degli oggetti dei personaggi nel corpo del capitolo per costruire inventari attribuiti ai singoli personaggi. | `knownItemNames` `characterNames` `chapterTitle` `chapterText` |
| `codex.extract` | 1 | Integrato — Estrai voci del mondo | Suddividi un testo completo di ambientazione in voci strutturate della categoria corrente, da confermare dall’autore. | `categoryName` `fieldSchema` `existingEntries` `supplementTags` `sourceText` `codex_mineral` `codex_herb` `codex_beast` `codex_race` `codex_faction` `codex_city` `codex_artifact` `codex_natStructure` `codex_natDimension` `codex_natTerrain` `codex_natWater` `codex_natClimate` `codex_humSociety` `codex_humPolitics` `codex_humEconomy` `codex_humCulture` `codex_humConflict` `codex_originPower` `codex_originDeity` `codex_custom` |
| `codex.enrich` | 1 | Integrato — Suggerisci nuove voci del mondo | Proponi nuove voci della categoria corrente a partire dal Canon registrato del mondo. | `baselineContext` `worldContext` `authorRequest` `supplementTags` `codex_mineral` `codex_herb` `codex_beast` `codex_race` `codex_faction` `codex_city` `codex_artifact` `codex_natStructure` `codex_natDimension` `codex_natTerrain` `codex_natWater` `codex_natClimate` `codex_humSociety` `codex_humPolitics` `codex_humEconomy` `codex_humCulture` `codex_humConflict` `codex_originPower` `codex_originDeity` `codex_custom` |
| `location.extract` | 1 | Integrato - Estrazione dei luoghi importanti | Estrai da un testo già scritto i candidati di luoghi importanti che appaiono più volte o che spingono la trama. | `existingEntries` `allowedTags` `sourceText` |
| `story-timeline.extract` | 1 | Timeline della storia - estrazione | Estrai gli eventi chiave della trama dal testo del capitolo per costruire una timeline della progressione della storia (distinta dalla storia dello sfondo del mondo). | `chapterTitle` `chapterText` |
| `scene.verify` | 1 | Verifica delle scene - integrata | L'utente descrive la scena attuale; l'AI, combinando lo sfondo del mondo / la timeline storica / le regole del mondo, fornisce dettagli coerenti con il contesto, avvertenze su incongruenze temporali e ispirazione per la trama. | `worldContext` `historyContext` `worldRulesContext` `scene` `sceneEra` `sceneLocation` `research_scene_empty` `research_scene_sources` `research_plan_empty` `research_plan_sources` `research_sources_empty` `research_sources_sources` |
| `history.consult` | 1 | Integrato — Agente di ricerca storica | Agente di ricerca critico ma collaborativo per le voci storiche. Non inventa dettagli per sostenere ipotesi errate; rispetta le modifiche artistiche e la storia alternativa dichiarate dall’autore. | `itemMeta` `finalText` `conceptNote` `consultPrompt` `worldContext` |
| `history.storm` | 1 | Integrato — Agente di brainstorming | Sviluppa materiali di scrittura utilizzabili a partire da una voce storica e dall’orientamento dell’autore, rispettando le modifiche artistiche dichiarate. | `itemMeta` `finalText` `conceptNote` `stormPrompt` `worldContext` |
| `style.learn` | 1 | Integrato-apprendimento stile | Dai capitoli già finalizzati o rifiniti dall’utente, ricavare un profilo del suo stile di scrittura personale da usare come riferimento per la generazione dei capitoli successivi. | `sampleCount` `sampleWords` `samples` `revisionPairs` `calibrationFeedback` `userHint` |
| `style.calibrate` | 1 | Integrato-calibrazione interattiva dello stile | Riscrivere un breve testo seguendo il profilo di stile attuale e le revisioni a confronto approvate dall'autore, per consentire all'autore di confrontare, fornire feedback e accumulare nuovi campioni. | `profile` `revisionPairs` `calibrationFeedback` `sourceText` |

## 2. Elenco delle fonti di contesto (CONTEXT_SOURCES · Cosa legge l’IA)

Fonti di contesto: 182. assembleContext({ sourceKeys }) le assembla in base alla chiave.

| key | Etichetta | Ambito | Livello | Budget (token) |
|---|---|---|---|---|
| `workCoverMetadataV1` | Metadati di copertina dell'opera | project | L0 | 4000 |
| `workCoverBriefV1` | Brief di copertina | project | L0 | 12000 |
| `workCoverSelectedTextV1` | Frammento del testo di copertina selezionato dall'autore | project | L0 | 12000 |
| `extensionRecords` | Compiti del plug-in congelati e record di proprietà | project | L0 | 24000 |
| `shortNovel.production` | Contratto di produzione per il romanzo breve confermato | project | L0 | 8000 |
| `shortNovel.manuscript` | Struttura e testo del manoscritto del romanzo breve corrente | project | L0 | 64000 |
| `worldRelease` | Risorse della versione del mondo congelata | manual | L0 | 100000 |
| `ttrpgRuntime` | Prospettiva del runtime del Keeper TTRPG ufficiale | runtime | L0 | 10000 |
| `ttrpgOpenVoiceText` | Righe esatte riservate per il voice-over TTRPG aperto | runtime | L0 | 8000 |
| `ttrpgOpenAuthority` | Permessi e stato meccanico dei personaggi TTRPG aperti | runtime | L0 | 10000 |
| `ttrpgOpenKnowledge` | Conoscenza corrente del personaggio TTRPG aperto | runtime | L0 | 10000 |
| `ttrpgOpenCommonIdentities` | Identità correnti condivise del gruppo TTRPG aperto e affidabilità originale | runtime | L0 | 6000 |
| `ttrpgOpenLearnedIdentities` | Identità identificate dal personaggio TTRPG aperto e affidabilità originale | runtime | L0 | 6000 |
| `ttrpgOpenOracleHistory` | Storia di Oracle leggibile per il TTRPG aperto per il personaggio | runtime | L0 | 6000 |
| `ttrpgOpenFacts` | Fatti narrativi della sessione leggibili per il TTRPG aperto per il personaggio | runtime | L0 | 10000 |
| `ttrpgOpenKpInput` | Apri input narrazione insediamento condiviso TTRPG | runtime | L0 | 16000 |
| `ttrpgOpenGmOracleInput` | Apri input interpretazione Oracle GM TTRPG limitato | runtime | L0 | 16000 |
| `ttrpgOpenActorContext` | Apri guida del contesto e narrative salvate del personaggio TTRPG | runtime | L0 | 16000 |
| `ttrpgOpenPartyContext` | Apri guida del contesto narrative condiviso e narrative salvate del party TTRPG | runtime | L0 | 16000 |
| `ttrpgOpenGmContext` | Apri guida del contesto assistente GM e narrative salvate TTRPG | runtime | L0 | 16000 |
| `ttrpgOpenMemory` | Memoria autorizzata ai personaggi TTRPG attivi e aperti | runtime | L0 | 8000 |
| `ttrpgOpenPartyMemory` | Memoria TTRPG aperta visibile a tutto il party | runtime | L0 | 8000 |
| `ttrpgOpenBriefInput` | Briefing del party condiviso per le revisioni della fase TTRPG aperta | runtime | L0 | 16000 |
| `ttrpgOpenSituationInput` | Materiali GM modello per la generazione indipendente di situazioni TTRPG aperte | runtime | L0 | 16000 |
| `ttrpgOpenPublicSituationInput` | Intersezione di dati di tutti i giocatori per situazioni TTRPG aperte condivise | runtime | L0 | 16000 |
| `ttrpgOpenEntityInput` | Materiali di proposta di entità limitati alla query originale TTRPG aperta | runtime | L0 | 16000 |
| `ttrpgOpenCommonOracleInput` | Intersezione di dati di tutti i giocatori per fatti Oracle TTRPG aperti condivisi | runtime | L0 | 16000 |
| `ttrpgPrivateGuidance` | Guida privata ufficiale per singolo personaggio TTRPG | runtime | L0 | 8000 |
| `ttrpgDirector` | Decisioni e condizioni di rivelazione congelate dell'AI Keeper ufficiale TTRPG | runtime | L0 | 12000 |
| `ttrpgPublicNarration` | Materiali di narrazione pubblica autorizzati ufficiali TTRPG | runtime | L0 | 10000 |
| `ttrpgNpcRuntime` | Prospettiva di conoscenza indipendente NPC ufficiale TTRPG | runtime | L0 | 10000 |
| `ttrpgPlayerRuntime` | Prospettiva runtime di un singolo giocatore TTRPG ufficiale | runtime | L0 | 10000 |
| `ttrpg.open.authoring-design` | Bozza di authoring TTRPG aperta esatta e fonti congelate | project | L0 | 24000 |
| `ai-town.authoring` | Piano e consultazione di authoring per AI Town | project | L0 | 16000 |
| `avg.authoring` | Piano e consultazione di authoring per AVG | project | L0 | 16000 |
| `chat.runtime-visuals` | Base visiva per gli eventi inviati nella chat del personaggio | project | L0 | 12000 |
| `chat.authoring` | Piano e consultazione di authoring per la chat del personaggio | project | L0 | 16000 |
| `chat.consultation` | Piano attuale ed evidenze selezionate per la chat del personaggio | project | L0 | 20000 |
| `chat.source-review` | Materiale sorgente originale selezionato dall'autore della chat del personaggio | project | L0 | 20000 |
| `chat.source-units` | Testo originale completo per i fatti della chat del personaggio in attesa di organizzazione | project | L0 | 20000 |
| `chat.source-units-review` | Revisione dei candidati di fatti e del testo originale completo per la chat del personaggio | project | L0 | 20000 |
| `chat.source-unit-confirmation` | Revisione di conferma dei fatti e dell'autorità per la chat del personaggio | project | L0 | 20000 |
| `product-production.brief` | Brief di produzione prodotto a monte autorizzato | project | L0 | 8000 |
| `product-production.avg-task-inputs` | Requisiti esatti del task AVG e credenziali di dipendenza | project | L0 | 20000 |
| `product-production.avg-sound-planning-inputs` | Utilizzo del suono AVG e set chiuso di fonti congelate | project | L0 | 24000 |
| `product-production.avg-visual-planning-inputs` | Utilizzo visivo professionale AVG e direzione confermata | project | L0 | 24000 |
| `product-production.avg-visual-planning-inputs-v5` | Nuova strategia di riferimento AVG, utilizzo pubblico e direzione confermata | project | L0 | 24000 |
| `product-production.ttrpg-open-task-brief` | Proiezione del piano task originale autorizzato TTRPG aperto V3 | project | L0 | 100000 |
| `product-production.ttrpg-open-media-inputs` | Slot media e ancoraggi di identità adottati per TTRPG aperto | project | L0 | 16000 |
| `product-production.artifact-inputs` | Dipendenze dei task di produzione prodotto a monte | project | L1 | 24000 |
| `product-production.chat-opening-review-inputs` | Fonti e indice di citazione per la revisione di apertura della chat del personaggio | project | L1 | 24000 |
| `product-production.adventure-scene-script-inputs` | Proiezione della scrittura della scena a atto singolo per avventura testuale | project | L0 | 15100 |
| `product-production.adventure-dialogue-inputs` | Proiezione della revisione indipendente del dialogo per avventura testuale | project | L0 | 12500 |
| `product-production.adventure-visual-direction-inputs` | Proiezione della direzione artistica e del testo completo del corpo per avventura testuale | project | L0 | 52000 |
| `product-production.adventure-visual-quality-inputs` | Proiezione della revisione indipendente delle immagini per avventura testuale | project | L0 | 12500 |
| `product-production.adventure-quality-inputs` | Proiezione della revisione della qualità narrativa zonale per avventura testuale | project | L0 | 40000 |
| `product-production.adventure-playtest-inputs` | Proiezione delle evidenze di accettazione del direttore per il playtest di avventura testuale | project | L0 | 8500 |
| `product-production.adventure-repair-feedback` | Feedback di riparazione della qualità del round precedente per avventura testuale | project | L0 | 6000 |
| `text-open-world.source-pin` | Fonti congelate e unità di lettura del batch corrente per il mondo aperto testuale | project | L0 | 100000 |
| `text-open-world.creator-edit-target` | Oggetto di modifica Creator Artifact per il mondo aperto testuale | project | L0 | 100000 |
| `text-open-world.experience-input` | Input di progettazione esperienza autorizzata dall'autore per il mondo aperto testuale | project | L0 | 100000 |
| `text-open-world.gameplay-ruleset-input` | Input confermato di esperienza e regole gameplay per il mondo aperto testuale | project | L0 | 40000 |
| `text-open-world.presentation-profile-input` | Input di presentazione interfaccia e fallback di testo per il mondo aperto testuale | project | L0 | 40000 |
| `text-open-world.player-build-input` | Input confermato di protagonista e build gameplay per il mondo aperto testuale | project | L0 | 40000 |
| `text-open-world.story-architecture-input` | Input di architettura globale della storia per il mondo aperto testuale | project | L0 | 100000 |
| `text-open-world.region-skeleton-input` | Input di fonti e scheletro dello spazio narrativo per il mondo aperto testuale | project | L0 | 100000 |
| `text-open-world.mainline-input` | Input di produzione sequenziale rigida della trama principale per il mondo aperto testuale | project | L0 | 100000 |
| `text-open-world.significant-threads-input` | Input di produzione di trame significative per il mondo aperto testuale | project | L0 | 100000 |
| `text-open-world.region-narrative-packs-input` | Input di produzione dell'ecosistema narrativo regionale per il mondo aperto testuale | project | L0 | 100000 |
| `text-open-world.quest-skeletons-input` | Input di produzione degli scheletri di quest e dei requisiti di contenuto per il mondo aperto testuale | project | L0 | 100000 |
| `text-open-world.progression-catalogs-input` | Input di produzione dei cataloghi di progressione e abilità per il mondo aperto testuale | project | L0 | 80000 |
| `text-open-world.encounter-catalog-input` | Input di produzione del catalogo di nemici e incontri per il mondo aperto testuale | project | L0 | 100000 |
| `text-open-world.item-reward-catalog-input` | Input di produzione del catalogo di oggetti e ricompense per il mondo aperto testuale | project | L0 | 100000 |
| `text-open-world.crafting-economy-input` | Input di produzione del catalogo di crafting ed economia per il mondo aperto testuale | project | L0 | 100000 |
| `text-open-world.npc-runtime-input` | Input di produzione del catalogo di regole runtime NPC per il mondo aperto testuale | project | L0 | 100000 |
| `text-open-world.map-interaction-input` | Input di produzione del catalogo di interazione mappa per il mondo aperto testuale | project | L0 | 100000 |
| `text-open-world.quest-finalize-input` | Input di finalizzazione delle quest e della direzione regionale per il mondo aperto testuale | project | L0 | 180000 |
| `text-open-world.scene-scripts-input` | Input di produzione delle scene script e dei tre vincoli di interazione per il mondo aperto testuale | project | L0 | 220000 |
| `text-open-world.system-finalize-input` | Input di finalizzazione della configurazione di sistema, slot media e budget di contenuto per il mondo aperto testuale | project | L0 | 180000 |
| `text-open-world.balance-review-input` | Input Esame di Bilanciamento del Mondo Aperto Testuale | project | L0 | 120000 |
| `text-open-world.semantic-review-input` | Input Esame Semantico Narrativo del Mondo Aperto Testuale | project | L0 | 220000 |
| `product-production.quality-feedback` | Feedback sulla Qualità della Produzione a Montante | project | L1 | 6000 |
| `product-production.repair-feedback` | Bozze Fallite e Note di Convalida del Compito di Produzione Attuale | project | L1 | 12000 |
| `product-production.evolution-base` | Linea di Base per l'Evoluzione Continua del Gioco | project | L0 | 12000 |
| `adaptation.sourceManifest` | Manifesto Sorgente dell'Adattamento | project | L0 | 6000 |
| `adaptation.sourceContent` | Testo Sorgente dell'Adattamento | project | L0 | 24000 |
| `adaptation.currentBrief` | Brief dell'Adattamento Confermato | project | L0 | 4000 |
| `adaptation.currentPlan` | Piano dell'Adattamento Confermato | project | L0 | 6000 |
| `adaptation.sourceFacts` | Fatti Sorgente dell'Adattamento e Grafo di Causalità Confermati | project | L0 | 10000 |
| `adaptation.decisions` | Decisioni dell'Adattamento Confermate | project | L0 | 8000 |
| `screenplay.currentScenes` | Scene dello Sceneggiatura Attuali | project | L0 | 16000 |
| `screenplay.beats` | Scheda dei Beat della Sceneggiatura Confermata | project | L0 | 12000 |
| `screenplay.sceneCards` | Schede delle Scene della Sceneggiatura Confermate | project | L0 | 16000 |
| `screenplay.reviewIssues` | Problemi di Revisione della Sceneggiatura Aperti | project | L0 | 10000 |
| `comic.visualBible` | Bibbia Visiva della Fumetteria e Voci Visive | project | L0 | 12000 |
| `comic.scriptBeats` | Beat della Sceneggiatura Fumetto Confermati | project | L0 | 12000 |
| `comic.pagePlans` | Layout e Ritmo delle Pagine del Fumetto Confermati | project | L0 | 14000 |
| `comic.selectedMedia` | Evidenze Mediali del Fumetto Selezionate | project | L0 | 12000 |
| `comic.reviewIssues` | Problemi di Revisione del Fumetto Aperti | project | L0 | 10000 |
| `comic.currentPages` | Vignette del Fumetto Attuali | project | L0 | 20000 |
| `motionDrama.production` | Materiali della Serie Motion Drama e Stato di Produzione dell'Episodio Attuale | project | L0 | 32000 |
| `adventureRuntime` | Prospettiva del Giocatore dell'Aventura Testuale | runtime | L0 | 8000 |
| `textOpenWorldEvolutionRuntime` | Prospettiva del Giocatore dell'Evoluzione dello Stato Interno del Mondo Aperto Testuale | runtime | L0 | 8000 |
| `openWorldRuntime` | Prospettiva del Giocatore del Mondo Aperto Testuale | runtime | L0 | 8000 |
| `chatActionRevision` | Sorgente di Revisione Restrinse per Risposte Fallite | runtime | L0 | 6000 |
| `chatMemoryReview` | Testo della Memoria e Sorgenti Condivise Effettive | runtime | L0 | 20000 |
| `chatActionCandidate` | Candidato di Azione Persistente in Attesa di Revisione | runtime | L0 | 8000 |
| `chatSituationCandidate` | Candidato di Situazione Persistente in Attesa di Revisione | runtime | L0 | 8000 |
| `chatSituationRuntime` | Prospettiva di Coordinazione delle Situazioni di Chat del Personaggio | runtime | L0 | 12000 |
| `interactionRuntime` | Prospettiva Singola dell'Interazione con il Personaggio | runtime | L0 | 8000 |
| `aiTownRuntime` | Prospettiva Singola del Residente nella Città AI dell'Epilogo | runtime | L0 | 8000 |
| `aiTownDirectorRuntime` | Prospettiva di Runtime Pubblica del Direttore della Città AI dell'Epilogo | runtime | L0 | 10000 |
| `productRuntime` | Stato di Runtime Congelato | runtime | L0 | 8000 |
| `workStatus` | Panoramica dell’opera | project | L2 | 1200 |
| `worldGroups` | Elenco dei gruppi di mondi | project | L2 | 1500 |
| `outlineTree` | Albero dell'Outline | world | L2 | 6000 |
| `searchResults` | Risultati della Ricerca nel Progetto | world | L2 | 2200 |
| `workAuthoringIntent` | Intento e stile dell’opera confermati dall’autore | project | L0 | 6000 |
| `ragSelection` | Campi dei materiali selezionati dall’autore | manual | L0 | 100000 |
| `manualText` | Contenuto indicato dall’autore | manual | L0 | Fornisci il testo completo secondo il budget della richiesta (riferimento del vecchio assemblaggio; la cattura completa V2 non lo usa per troncare la fonte). |
| `longformDraftPredecessors` | Schema dei capitoli della prima bozza di narrativa lunga di questa sessione e capitolo precedente | manual | L0 | Base di riferimento completa dell’attività |
| `documentImportCodexCategories` | Catalogo delle Categorie delle Voci Registrato per l'Importazione di Documenti | world | L0 | 8000 |
| `codexExtractionProgressV2` | Progresso della Bozza Verificata della Stessa Esecuzione di Estrazione (Non-Canon) | project | L0 | 8000 (riferimento alla vecchia assemblaggio; la cattura completa V2 non tronca il testo originale su questa base) |
| `codexExtractionBaseline` | Categorie Obiettivo del Codex e Insieme Chiuso delle Voci Esistenti | world | L0 | 8000 (riferimento alla vecchia assemblaggio; la cattura completa V2 non tronca il testo originale su questa base) |
| `historyAgentBaseline` | Base formale dei dati di ingresso dell’Agente storico | world | L0 | 12000 |
| `referenceAnalysisPrivateChunk` | Chunk Sorgente dell'Analisi di Riferimento Locale Confermato | project | L0 | Base di riferimento completa dell’attività |
| `referenceDerivedBaseline` | Linea di Base dell'Input Formale dell'Agente Derivato dall'Analisi di Riferimento | project | L0 | Base di riferimento completa dell’attività |
| `styleLearningBaseline` | Linea di Base dell'Input Formale per l'Apprendimento dello Stile | project | L0 | 28000 |
| `priorOutlineCandidate` | Candidato dell'Outline del Capitolo del Volume Precedente nello Stesso Lotto | runtime | L1 | 2400 |
| `chapterContent` | Testo del capitolo | chapter | L0 | 100000 |
| `cultivationProgressExtractionBaseline` | Personaggi del Progresso di Coltivazione, Sistema DAG e Insieme Chiuso degli Eventi Esistenti | chapter | L0 | 30000 |
| `contextMemo` | Istantanea del Contesto | project | L3 | 1500 |
| `chapterOutline` | Scaletta del capitolo attuale | node | L1 | 800 |
| `adjacentChapterOutlines` | Scalette dei capitoli adiacenti | node | L1 | 1000 |
| `existingVolumeOutlines` | Scalette dei volumi esistenti | project | L1 | 2400 |
| `outlineSummaries` | Titoli e riassunti del piano (analisi) | project | L2 | 6000 |
| `writtenChapters` | Testo dei Capitoli Scritti (Estratti per l'Analisi) | project | L2 | 8000 |
| `writtenChapterProgress` | Avanzamento del testo scritto in questo volume | node | L1 | 3000 |
| `currentFacts` | Fatti attualmente validi (proiezione del registro) | chapter | L1 | 2000 |
| `canonAssertions` | Costituzione del mondo (asserzioni confermate sull’ambientazione) | world | L1 | 8000 |
| `constitutionScanSources` | Insieme Chiuso delle Sorgenti per la Scansione della Costituzione del Mondo | project | L0 | 30000 |
| `characterKnowledge` | Limiti delle conoscenze dei personaggi (proiezione del registro delle conoscenze) | chapter | L1 | 1600 |
| `retrievedPassages` | Passaggi precedenti pertinenti | chapter | L2 | 2500 |
| `consistencyReport` | Rapporto di coerenza | chapter | L1 | 1800 |
| `consistencyDossier` | Dossier di coerenza a lungo termine | chapter | L1 | 6000 |
| `detailedOutline` | Scaletta dettagliata del capitolo (suddivisione in scene) | node | L1 | 1500 |
| `previousChapterEnding` | Finale del testo originale del predecessore narrativo diretto | manual | L1 | 1800 |
| `chapterContinuityHandoff` | Passaggio di continuità dal predecessore narrativo diretto | chapter | L1 | 1600 |
| `previousPlanReconciliation` | Confronto tra piano e testo del capitolo precedente | chapter | L1 | 1400 |
| `recentChapterSummaries` | Riassunti recenti verificati del mondo attuale | chapter | L1 | 2200 |
| `worldviewFieldBaselineV2` | Linea di Base Completa del Mondo per Campo Singolo V2 | world | L0 | Baseline completo del task (riferimento di assemblaggio legacy; la cattura completa V2 non tronca l'origine basandosi su questo) (solo selezione task esplicita) |
| `worldviewFieldContextV2` | Sorgenti Complete dei Vincoli Formali per Campo Singolo V2 | project | L0 | Baseline completo del task (riferimento di assemblaggio legacy; la cattura completa V2 non tronca l'origine basandosi su questo) (solo selezione task esplicita) |
| `worldview` | Visione del Mondo | world | L2 | 8000 |
| `geography` | Geografia | world | L2 | 3000 |
| `storyCore` | Nucleo della Storia | project | L1 | 4000 |
| `activeNarrativeBlueprint` | Schema narrativo attualmente selezionato | project | L1 | 5000 |
| `characterDrivenPlan` | Piano Guidato dai Personaggi | project | L1 | 5000 |
| `powerSystem` | Regole dei poteri e percorsi di crescita | world | L2 | 4000 |
| `codex` | Codex | world | L2 | 6000 |
| `characters` | Schede dei Personaggi | world | L2 | 8000 |
| `targetCharacter` | Profilo completo del personaggio interessato | world | L0 | 8000 |
| `creativeRules` | Regole Creative | project | L1 | 1000 |
| `worldRules` | Regole dei riferimenti reali e dell’ambientazione immaginaria | world | L1 | 1200 |
| `historical` | Cronologia storica | world | L2 | 1800 |
| `locations` | Luoghi Chiave | project | L2 | 1200 |
| `foreshadows` | Stato delle anticipazioni narrative | chapter | L2 | 1200 |
| `foreshadowSuggestionBaseline` | Linea di Base dei Suggerimenti di Anticipazioni | project | L0 | 8000 |
| `storyArcs` | Archi della Storia | project | L2 | 1500 |
| `storylineProgress` | Avanzamento e incroci narrativi confermati dall’autore | project | L1 | 1400 |
| `cultivationProgress` | Progressi di crescita nella prosa confermati dall’autore | world | L1 | 1000 |
| `emotionBeats` | Passaggio emotivo | chapter | L1 | 1000 |
| `stateCards` | Scheda di stato | project | L2 | 1800 |
| `itemLedger` | Registro degli oggetti | project | L2 | 2400 |
| `heldItems` | Oggetti attualmente posseduti | chapter | L1 | 1000 |
| `storyTimeline` | Cronologia della Storia | project | L2 | 2600 |
| `storyTimelineTarget` | Evento obiettivo della cronologia | project | L1 | 600 |
| `characterRelations` | Relazioni tra Personaggi | project | L2 | 2200 |
| `references` | Tecniche di Riferimento | project | L3 | Seleziona cosa leggere in base alla capacità della richiesta |
| `userStyleProfile` | Il mio stile di scrittura | project | L2 | 1800 |
| `inspirationWorkspace` | Spazio di ispirazione incrementale | project | L0 | 11000 |
| `characterFacts` | Fatti confermati sul personaggio | project | L1 | 1500 |
| `characterPassages` | Il personaggio nel testo | project | L1 | 2500 |

> Il processo di assemblaggio esistente ripartisce il budget in base alla completezza e al livello delle fonti. Un host V2 che dichiara fullCapture acquisisce e conserva integralmente il testo originale, poi sceglie cosa inviare in base alla richiesta effettiva e completa. Questa dichiarazione non estende i permessi di lettura relativi a owner, fonti o testo originale. Le fonti complete del prodotto contrassegnate come “Solo con selezione esplicita da parte di un’attività” non rientrano nella selezione predefinita e devono essere selezionate esplicitamente da un’attività registrata.

## 3. Campi scrivibili dall’IA (FIELD_REGISTRY · Cosa scrive adopt)

L’output dell’IA può proporre solo i campi standard registrati qui. Le normali operazioni di riscrittura passano per `adopt({ target, data })`; i campi contrassegnati da una politica di dominio devono superare i controlli di conferma, dei riferimenti e di CAS della fonte eseguiti dall’estensione corrispondente. La credenziale di conferma narrativa è un campo di sistema; il modello non deve emetterla né fornirla in dati nidificati.

| Tabella di destinazione | Campi scrivibili |
|---|---|
| `adaptationCausalEdges` | `fromFactKey` `rationale` `relation` `sourceUnitKeys` `toFactKey` |
| `adaptationDecisions` | `action` `rationale` `sourceFactKeys` `targetKeys` |
| `adaptationProjects` | `brief` `plan` `visualBible` |
| `adaptationSourceFacts` | `confidence` `kind` `sourceUnitKeys` `statement` `subjectKeys` |
| `chapters` | `content` `continuityHandoff` `narrativeDependenciesV1` `narrativeDisclosuresV1` `narrativeEvidenceV1` `narrativeModalityV1` `narrativeTimeV1` `narrativeVisibilityV1` `notes` `order` `outlineNodeId` `perspectiveCharacterId` `planReconciliation` `status` `summary` `summarySourceTextHash` `summaryTextNormalizationVersion` `title` `wordCount` |
| `characterDrivenPlans` | `generatedVolumes` `status` |
| `characterRelations` | `description` `fromCharacterId` `isBidirectional` `label` `narrativeDependenciesV1` `narrativeEvidenceV1` `narrativeModalityV1` `narrativeRelationV1` `narrativeTimeV1` `narrativeVisibilityV1` `relationType` `toCharacterId` |
| `characters` | `abilities` `activeChapterRange` `appearance` `arc` `background` `cultivationStageId` `cultivationSystemId` `ending` `exitChapterId` `fears` `firstAppearChapterId` `firstAppearance` `goals` `habits` `homeWorldGroupId` `identity` `importantLocationId` `innerConflict` `isCrossWorld` `keyEvents` `location` `moralAxis` `motivation` `name` `narrativeAliasesV1` `narrativeDependenciesV1` `narrativeEvidenceV1` `narrativeModalityV1` `narrativeStatus` `narrativeTimeV1` `narrativeVisibilityV1` `orderAxis` `personality` `powerLevel` `powerSystemId` `profile` `raceEntryId` `relationships` `roleWeight` `shortDescription` `signatureItem` `speechStyle` `statusEvidenceChapterId` `statusEvidenceStoryArcId` `statusProducerCandidateHash` `statusProducerContractHash` `statusReason` `storyRole` `strengths` `values` `weaknesses` |
| `chatAuthoringDrafts` | `roleProfilesJson` `settingsJson` `sourceUnitsJson` |
| `codexCategories` | `builtInKey` `domain` `fieldSchema` `hidden` `icon` `name` `order` `parentId` |
| `codexEntries` | `categoryId` `cultivationStageId` `cultivationSystemId` `description` `fields` `icon` `importance` `importantLocationId` `name` `narrativeAliasesV1` `narrativeDependenciesV1` `narrativeEvidenceV1` `narrativeModalityV1` `narrativeTimeV1` `narrativeVisibilityV1` `order` `origin` `producerCandidateHash` `producerRunId` `refs` `sourceContentHash` `sourceEvidenceQuotes` `summary` `tags` `worldGroupId` |
| `comicPagePlans` | `beatKeys` `endReveal` `goal` `pageTurn` |
| `comicPages` | `pagePlanKey` `summary` |
| `comicPanels` | `action` `continuityRefs` `frame` `lettering` `moment` `narrativeFunction` `negativePrompt` `nextPanelKey` `protectedAreas` `shot` `sourceUnitIds` `subjectStates` `visualPrompt` |
| `comicReviewIssues` | `assetKey` `category` `evidence` `pageKey` `panelKey` `problem` `severity` `sourceUnitKeys` `subjectKey` `suggestion` |
| `comicScriptBeats` | `causalFactKeys` `decisionKeys` `dialogueIntent` `emotion` `narrativeFunction` `sectionKey` `sourceUnitKeys` `visualAction` |
| `comicVisualSubjects` | `design` `label` `sourceUnitIds` |
| `creativeRules` | `atmosphere` `citedInsightIds` `citedReferenceIds` `consistencyRules` `narrativePOV` `prohibitions` `specialRequirements` `systemFictionElements` `writingStyle` |
| `cultivationProgress` | `characterId` `characterName` `cultivationSystemId` `cultivationSystemName` `sourceChapterId` `sourceChapterTitle` `sourceOffset` `sourceQuote` `stageId` `stageName` `status` `transition` `trigger` `worldGroupId` |
| `cultivationSystems` | `description` `name` `stages` `worldGroupId` |
| `detailedOutlines` | `appearingCharacterIds` `emotionArc` `endingCliffhanger` `foreshadowIds` `lastUsedSummary` `openingHook` `outlineNodeId` `prohibitions` `sceneLocation` `scenes` |
| `emotionBeatCards` | `beats` `chapterId` `chapterTitle` `overallArc` `source` |
| `extensionRecords` | `payload` |
| `foreshadows` | `description` `echoChapterIds` `expectedResolveChapterId` `importance` `name` `narrativeDependenciesV1` `narrativeDevelopmentsV1` `narrativeEvidenceV1` `narrativeModalityV1` `narrativeTimeV1` `narrativeVisibilityV1` `notes` `plantChapterId` `resolveChapterId` `status` `timelinePosition` `type` `urgency` |
| `geographies` | `locations` `overview` `worldMapData` |
| `historicalKeywords` | `aiBrainstorm` `aiConsult` `conceptNote` `customTimeRange` `description` `location` |
| `historicalTimelineEvents` | `aiBrainstorm` `aiConsult` `date` `description` `era` `impact` `narrativeDependenciesV1` `narrativeEventV1` `narrativeEvidenceV1` `narrativeModalityV1` `narrativeTimeV1` `narrativeVisibilityV1` `title` |
| `histories` | `eraSystem` `events` `overview` |
| `importantLocations` | `description` `name` `narrativeAliasesV1` `narrativeDependenciesV1` `narrativeEvidenceV1` `narrativeModalityV1` `narrativeTimeV1` `narrativeVisibilityV1` `parentId` `significance` `sortOrder` `tags` |
| `inspirationWorkspaces` | `fragments` `versions` |
| `itemLedger` | `action` `chapterId` `chapterTitle` `characterId` `heldByName` `itemName` `note` `quantity` |
| `knowledgeLedger` | `action` `belief` `characterId` `characterName` `factId` `knowledgeKey` `narrativeDependenciesV1` `narrativeEpistemicV1` `narrativeEvidenceV1` `narrativeModalityV1` `narrativeTimeV1` `narrativeVisibilityV1` `sourceChapterId` `sourceQuote` `sourceType` `statement` `status` `worldGroupId` |
| `motionDramaAssetSubjects` | `appearance` `basePrompt` `continuityLocks` `identity` `kind` `label` `materials` `negativePrompt` `palette` `prohibitedChanges` `referenceBrief` `sourceUnitKeys` |
| `motionDramaEpisodes` | `beats` `continuityIn` `continuityOut` `endHook` `logline` `openingHook` `sourceUnitKeys` `synopsis` `title` |
| `motionDramaReviewIssues` | `category` `evidence` `problem` `sceneKey` `severity` `shotKey` `subjectKey` `suggestion` |
| `motionDramaScriptScenes` | `characterKeys` `dialogue` `dramaticPurpose` `emotionalTurn` `entryState` `estimatedSeconds` `exitState` `heading` `location` `narration` `soundCues` `sourceUnitKeys` `timeOfDay` `visibleAction` |
| `motionDramaSeriesBibles` | `bible` |
| `motionDramaShots` | `cameraAngle` `cameraMovement` `composition` `dialogue` `firstFramePrompt` `imagePrompt` `keyFramePrompt` `lastFramePrompt` `lighting` `narration` `narrativeFunction` `negativeImagePrompt` `negativeVideoPrompt` `performance` `shotSize` `soundPlan` `sourceUnitKeys` `subjectKeys` `targetSeconds` `transitionIn` `transitionOut` `videoPrompt` `visibleAction` |
| `outlineNodes` | `order` `parentId` `summary` `title` `type` `worldGroupId` |
| `powerSystems` | `description` `levels` `name` `rules` |
| `productBuildArtifacts` | `metadataJson` `payloadJson` `qualityJson` `rightsJson` |
| `productBuilds` | `compatibilityJson` `manifestJson` `planJson` `previewManifestJson` `qualityReportJson` |
| `productProductionBriefs` | `briefJson` `userIntentSummary` |
| `projects` | `enableMultiWorld` `name` |
| `referenceAnalysisRuns` | `activatedAt` `analysisSummary` `completedAt` `completedChunks` `depth` `error` `expectedChunks` `fileHash` `mergedCharacters` `progress` `referenceId` `rightsConfirmed` `rightsDeclaredAt` `rightsNote` `sourceFilename` `sourceKind` `status` `totalChars` `usageScope` `version` |
| `referenceChunkAnalysis` | `analysisRunId` `characterCraft` `chunkIndex` `climaxDesign` `conflictEscalation` `dailyLife` `dialogueTechnique` `emotionalBeats` `endOffset` `foreshadowing` `historicalContext` `label` `languageCustoms` `materialCulture` `narrativeStyle` `openingTechnique` `otherTechniques` `pacingControl` `plotStructure` `proseStyle` `rawExcerpt` `referenceId` `socialInstitutions` `startOffset` `worldBuilding` |
| `references` | `analysisDepth` `analysisError` `analysisProgress` `analysisStatus` `analysisSummary` `fileHash` `genre` `importSessionId` `mergedCharacters` `note` `totalChars` |
| `screenplayBeats` | `causalFactKeys` `conflict` `decisionKeys` `episodeNumber` `estimatedSeconds` `objective` `order` `outcome` `scope` `sectionKey` `sectionTitle` `sourceUnitKeys` `turn` |
| `screenplayReviewIssues` | `blockId` `category` `evidence` `problem` `sceneKey` `severity` `sourceUnitKeys` `suggestion` |
| `screenplaySceneCards` | `beatKey` `conflict` `entryState` `episodeNumber` `estimatedSeconds` `exitState` `informationReveal` `order` `purpose` `sceneNumber` `sourceUnitKeys` `visibleAction` |
| `screenplayScenes` | `blocks` `estimatedSeconds` `intExt` `location` `planSectionKey` `sourceUnitIds` `summary` `timeOfDay` |
| `shortNovelProductions` | `brief` `latestReview` `storyDesign` |
| `stateCards` | `category` `entityName` `fields` `lastChapterId` |
| `storyArcs` | `description` `lastAlignedHash` `name` `narrativeDependenciesV1` `narrativeDevelopmentsV1` `narrativeEvidenceV1` `narrativeModalityV1` `narrativeTimeV1` `narrativeVisibilityV1` `origin` `producerCandidateHash` `producerRunId` `sourceStoryCoreHash` `sourceStoryCoreId` `sourceStoryCoreRevision` `stages` `status` `type` |
| `storyTimelineEvents` | `chapterId` `chapterTitle` `description` `importance` `narrativeDependenciesV1` `narrativeEventV1` `narrativeEvidenceV1` `narrativeModalityV1` `narrativeTimeV1` `narrativeVisibilityV1` `order` `storyTime` `title` |
| `storylineCrossings` | `arcIdA` `arcIdB` `chapterId` `chapterTitle` `evidenceQuote` `note` |
| `storylineProgress` | `arcId` `currentStageId` `evidenceQuote` `involvedEntities` `lastActiveChapterId` `lastActiveChapterTitle` `narrativeDependenciesV1` `narrativeDevelopmentsV1` `narrativeEvidenceV1` `narrativeModalityV1` `narrativeTimeV1` `narrativeVisibilityV1` `progressNote` `status` |
| `temporalFacts` | `narrativeAssertionV1` `narrativeDependenciesV1` `narrativeEvidenceV1` `narrativeModalityV1` `narrativeRuleV1` `narrativeTimeV1` `narrativeVisibilityV1` |
| `ttrpgAuthoringDrafts` | `settingsJson` |
| `ttrpgRulePacks` | `contentHash` `rulePackJson` `ruleSystemId` `ruleSystemVersion` `status` `title` |
| `userStyleProfiles` | `enabled` `profile` `sampleCount` `sampleWords` `sourceChapterIds` |
| `works` | `customGenre` `description` `genres` `includeCultivationProgressInAI` `methodologyId` `status` `targetWordCount` `title` `writingStyleId` |
| `worldGroups` | `description` `entryCondition` `exitCondition` `icon` `name` `narrativeAliasesV1` `narrativeChronologyV1` `narrativeDependenciesV1` `narrativeEvidenceV1` `narrativeModalityV1` `narrativeTimeV1` `narrativeVisibilityV1` `order` `plannedChapterCount` `powerRestriction` `takeawayRules` `type` |
| `worldNodes` | `mapConfigJSON` |
| `worldRulesProfiles` | `customNodes` `entries` `globalNote` |
| `worlds` | `description` `name` |

### Estensioni di riscrittura specifiche del dominio (non un secondo meccanismo generico adopt)

| ID | Tabella di destinazione | Registro delle politiche di dominio | Punto di ingresso unico | Data di riesame |
|---|---|---|---|---|
| `inspiration-author-prompt-config` | `inspirationWorkspaces` | `PROJECT_TABLES + WorkspaceScope + inspiration/prompt-config V1 codec/hash + exact row/raw-config/revision CAS` | `src/stores/inspiration-workspace.ts` | 2027-02-20 |
| `chat-authoring-draft-lifecycle` | `chatAuthoringDrafts` | `PROJECT_TABLES + WorkspaceScope + draft revision CAS + FIELD_REGISTRY roleProfilesJson/settingsJson/sourceUnitsJson + immutable identity/source/permission guard` | `src/lib/character-interaction/draft-service.ts`<br/>`src/lib/character-interaction/role-profile-store.ts`<br/>`src/lib/character-interaction/consultation-store.ts`<br/>`src/lib/character-interaction/source-unit-store.ts` | 2027-10-01 |
| `ttrpg-authoring-draft-lifecycle` | `ttrpgAuthoringDrafts` | `parseTtrpgSettings + revision CAS + PROJECT_TABLES + ttrpg-open-authoring-design-v1 adopt writePolicy` | `src/lib/ttrpg/authoring-service.ts` | 2027-04-19 |
| `ttrpg-human-memory-lifecycle` | `ttrpgNarrativeMemories` | `parseTtrpgOpenMemoryReceipt + verifyTtrpgOpenBriefCandidateProofV1 + verifyTtrpgOpenMemoryReceiptsV1 + E15 + PROJECT_TABLES` | `src/lib/ttrpg/runtime-commands.ts`<br/>`src/lib/ttrpg/runtime-branch.ts` | 2027-08-21 |
| `extension-record-lifecycle` | `extensionRecords` | `ExtensionRegistrySnapshot + PROJECT_TABLES + bounded DataSchema` | `src/lib/extensions/store.ts` | 2027-01-01 |
| `reference-analysis-run-lifecycle` | `referenceAnalysisRuns` | `REFERENCE_ANALYSIS_RUN_POLICY + ADOPTION_SCHEMAS + PROJECT_TABLES` | `src/lib/reference-analysis/lifecycle.ts` | 2027-01-01 |
| `reference-analysis-source-lifecycle` | `referenceAnalysisSources` | `REFERENCE_ANALYSIS_RUN_POLICY + PROJECT_TABLES` | `src/lib/reference-analysis/lifecycle.ts` | 2027-01-01 |
| `reference-analysis-chunk-lifecycle` | `referenceChunkAnalysis` | `REFERENCE_ANALYSIS_RUN_POLICY + ADOPTION_SCHEMAS + PROJECT_TABLES` | `src/lib/reference-analysis/lifecycle.ts` | 2027-01-01 |
| `reference-analysis-reference-lifecycle` | `references` | `REFERENCE_ANALYSIS_RUN_POLICY + PROJECT_TABLES refs` | `src/lib/reference-analysis/lifecycle.ts` | 2027-01-01 |
| `reference-analysis-citation-lifecycle` | `creativeRules` | `PROJECT_TABLES references refs` | `src/lib/reference-analysis/lifecycle.ts` | 2027-01-01 |
| `fact-ledger` | `temporalFacts` | `FACT_PREDICATE_REGISTRY + PROJECT_TABLES.worldSemantic.projector + FIELD_REGISTRY + source hash CAS` | `src/lib/fact-ledger/fact-ledger.ts`<br/>`src/lib/fact-ledger/human-readable-io.ts`<br/>`src/lib/fact-ledger/lifecycle.ts`<br/>`src/lib/fact-ledger/setting-assertions.ts`<br/>`src/lib/consistency/impact-analysis.ts`<br/>`src/lib/cultivation/lifecycle.ts`<br/>`src/lib/editor/entity-rename.ts`<br/>`src/lib/world-engine/narrative-domain-authoring.ts`<br/>`src/lib/narrative-domain/lifecycle.ts`<br/>`src/lib/agent/run/narrative-annotation-durable.ts` | 2027-01-01 |
| `character-merge-lifecycle` | `characters` | `PROJECT_TABLES refs + remapCharacterReferences + cultivation DAG validator + PROJECT_TABLES.worldSemantic.projector + FIELD_REGISTRY + source hash CAS` | `src/lib/import/character-merge.ts`<br/>`src/lib/codex/references.ts`<br/>`src/lib/cultivation/lifecycle.ts`<br/>`src/lib/cultivation/progress-lifecycle.ts`<br/>`src/lib/world-engine/narrative-domain-authoring.ts`<br/>`src/lib/narrative-domain/lifecycle.ts`<br/>`src/lib/agent/run/narrative-annotation-durable.ts` | 2027-01-01 |
| `knowledge-ledger` | `knowledgeLedger` | `KNOWLEDGE_ACTIONS + ADOPTION_SCHEMAS + PROJECT_TABLES + PROJECT_TABLES.worldSemantic.projector + FIELD_REGISTRY + source hash CAS` | `src/lib/knowledge-ledger/knowledge-ledger.ts`<br/>`src/lib/knowledge-ledger/lifecycle.ts`<br/>`src/lib/world-engine/narrative-domain-authoring.ts`<br/>`src/lib/narrative-domain/lifecycle.ts`<br/>`src/lib/agent/run/narrative-annotation-durable.ts` | 2027-01-01 |
| `storyline-progress-lifecycle` | `storylineProgress` | `ADOPTION_SCHEMAS + PROJECT_TABLES refs + PROJECT_TABLES.worldSemantic.projector + FIELD_REGISTRY + source hash CAS` | `src/lib/storyline/lifecycle.ts`<br/>`src/lib/world-engine/narrative-domain-authoring.ts`<br/>`src/lib/narrative-domain/lifecycle.ts`<br/>`src/lib/agent/run/narrative-annotation-durable.ts` | 2027-01-01 |
| `storyline-crossing-lifecycle` | `storylineCrossings` | `ADOPTION_SCHEMAS + PROJECT_TABLES refs` | `src/lib/storyline/lifecycle.ts` | 2027-01-01 |
| `world-rules-author-edit` | `worldRulesProfiles` | `PROJECT_TABLES + WorldRulesChangeV1 + world owner and group + portable identity + original content CAS` | `src/lib/world-rules/authoring.ts` | 2027-08-01 |
| `story-arc-dynamic-lifecycle` | `storyArcs` | `PROJECT_TABLES refs + PROJECT_TABLES.worldSemantic.projector + FIELD_REGISTRY + source hash CAS` | `src/lib/storyline/lifecycle.ts`<br/>`src/lib/world-engine/narrative-domain-authoring.ts`<br/>`src/lib/narrative-domain/lifecycle.ts`<br/>`src/lib/agent/run/narrative-annotation-durable.ts` | 2027-01-01 |
| `cultivation-codex-reference-lifecycle` | `codexEntries` | `PROJECT_TABLES refs + cultivation DAG validator + PROJECT_TABLES.worldSemantic.projector + FIELD_REGISTRY + source hash CAS` | `src/lib/codex/references.ts`<br/>`src/lib/cultivation/lifecycle.ts`<br/>`src/lib/location/lifecycle.ts`<br/>`src/lib/world-engine/narrative-domain-authoring.ts`<br/>`src/lib/narrative-domain/lifecycle.ts`<br/>`src/lib/agent/run/narrative-annotation-durable.ts` | 2027-01-01 |
| `cultivation-progress-lifecycle` | `cultivationProgress` | `ADOPTION_SCHEMAS + PROJECT_TABLES + cultivation DAG validator + canonical chapter sequence` | `src/lib/cultivation/progress.ts`<br/>`src/lib/cultivation/progress-lifecycle.ts` | 2027-01-01 |
| `workspace-root-lifecycle` | `projects` | `PROJECT_TABLES + workspace purpose + import trust + world lifecycle` | `src/lib/export/registry-import.ts`<br/>`src/lib/memory/workspace-projection.ts`<br/>`src/lib/world-engine/world-package.ts`<br/>`src/lib/workspace/lifecycle.ts`<br/>`src/lib/workspace/ownership.ts`<br/>`src/lib/world-engine/releases.ts`<br/>`src/lib/workspace/works.ts`<br/>`src/lib/workspace/workspace-allocation.ts`<br/>`src/lib/world-engine/derivation.ts`<br/>`src/lib/world-engine/promotion.ts`<br/>`src/lib/adaptation/source-manifest.ts` | 2027-08-01 |
| `world-root-lifecycle` | `worlds` | `PROJECT_TABLES refs + world package trust + world release lifecycle` | `src/lib/world-engine/world-package.ts`<br/>`src/lib/workspace/lifecycle.ts`<br/>`src/lib/workspace/ownership.ts`<br/>`src/lib/world-engine/releases.ts`<br/>`src/lib/workspace/workspace-allocation.ts`<br/>`src/lib/world-engine/derivation.ts`<br/>`src/lib/world-engine/promotion.ts`<br/>`src/lib/world-engine/draft.ts`<br/>`src/lib/world-engine/narrative-derivation.ts` | 2027-08-01 |
| `work-root-lifecycle` | `works` | `PROJECT_TABLES refs + WorkspaceScope + stable work code + narrative lifecycle + FIELD_REGISTRY works.coverImage/work-cover-v1 candidate CAS` | `src/lib/work-cover/adoption.ts`<br/>`src/lib/memory/workspace-projection.ts`<br/>`src/lib/workspace/lifecycle.ts`<br/>`src/lib/workspace/ownership.ts`<br/>`src/lib/workspace/works.ts`<br/>`src/lib/workspace/workspace-allocation.ts`<br/>`src/lib/world-engine/derivation.ts`<br/>`src/lib/adaptation/source-manifest.ts`<br/>`src/lib/adaptation/completion.ts`<br/>`src/lib/short-novel/service.ts`<br/>`src/lib/screenplay/release.ts`<br/>`src/lib/comic/release.ts` | 2027-08-01 |
| `adaptation-root-lifecycle` | `adaptationProjects` | `PROJECT_TABLES + ADOPTION_SCHEMAS + adaptation state machine + source manifest CAS` | `src/lib/adaptation/source-manifest.ts`<br/>`src/lib/adaptation/completion.ts`<br/>`src/lib/adaptation/analysis.ts`<br/>`src/lib/screenplay/production.ts`<br/>`src/lib/screenplay/release.ts`<br/>`src/lib/comic/production.ts`<br/>`src/lib/comic/release.ts`<br/>`src/lib/comic/authoring.ts`<br/>`src/lib/motion-drama/service.ts`<br/>`src/lib/motion-drama/release.ts`<br/>`src/lib/comic/service.ts` | 2027-08-01 |
| `adaptation-source-manifest-lifecycle` | `adaptationSourceUnits` | `PROJECT_TABLES + immutable source manifest policy + canonical chapter sequence` | `src/lib/adaptation/source-manifest.ts` | 2027-08-01 |
| `adaptation-source-fact-lifecycle` | `adaptationSourceFacts` | `PROJECT_TABLES + FIELD_REGISTRY + closed source-fact contract + adaptation manifest CAS` | `src/lib/adaptation/analysis.ts` | 2027-09-01 |
| `adaptation-causal-edge-lifecycle` | `adaptationCausalEdges` | `PROJECT_TABLES + FIELD_REGISTRY + closed causal-edge contract + same-manifest fact graph validator` | `src/lib/adaptation/analysis.ts` | 2027-09-01 |
| `adaptation-decision-lifecycle` | `adaptationDecisions` | `PROJECT_TABLES + FIELD_REGISTRY + closed adaptation-decision contract + adaptation manifest CAS` | `src/lib/adaptation/analysis.ts` | 2027-09-01 |
| `screenplay-scene-lifecycle` | `screenplayScenes` | `PROJECT_TABLES + FIELD_REGISTRY + ADOPTION_SCHEMAS + screenplay block validator + adaptation freshness CAS` | `src/lib/screenplay/service.ts`<br/>`src/lib/screenplay/adoption.ts`<br/>`src/lib/screenplay/production.ts` | 2027-08-01 |
| `screenplay-beat-lifecycle` | `screenplayBeats` | `PROJECT_TABLES + FIELD_REGISTRY + closed Beat contract + adaptation/source/decision CAS` | `src/lib/screenplay/production.ts` | 2027-09-01 |
| `screenplay-scene-card-lifecycle` | `screenplaySceneCards` | `PROJECT_TABLES + FIELD_REGISTRY + closed Scene Card contract + Beat/source CAS` | `src/lib/screenplay/production.ts`<br/>`src/lib/screenplay/service.ts` | 2027-09-01 |
| `screenplay-review-issue-lifecycle` | `screenplayReviewIssues` | `PROJECT_TABLES + FIELD_REGISTRY + scene/block/revision evidence validator` | `src/lib/screenplay/production.ts`<br/>`src/lib/screenplay/service.ts` | 2027-09-01 |
| `comic-page-panel-lifecycle` | `comicPages` | `PROJECT_TABLES + FIELD_REGISTRY + ADOPTION_SCHEMAS + comic geometry/lettering validator + adaptation freshness CAS` | `src/lib/comic/service.ts`<br/>`src/lib/comic/production.ts` | 2027-08-01 |
| `comic-script-beat-lifecycle` | `comicScriptBeats` | `PROJECT_TABLES + FIELD_REGISTRY + closed comic beat contract + source/decision CAS` | `src/lib/comic/production.ts` | 2027-09-01 |
| `comic-page-plan-lifecycle` | `comicPagePlans` | `PROJECT_TABLES + FIELD_REGISTRY + closed page rhythm contract + script beat CAS` | `src/lib/comic/production.ts` | 2027-09-01 |
| `comic-review-issue-lifecycle` | `comicReviewIssues` | `PROJECT_TABLES + FIELD_REGISTRY + page/panel/subject/asset/revision validator` | `src/lib/comic/production.ts` | 2027-09-01 |
| `creation-release-asset-lifecycle` | `creationReleaseAssets` | `PROJECT_TABLES + immutable release manifest + content hash + registered media strong reference` | `src/lib/comic/release.ts`<br/>`src/lib/motion-drama/release.ts` | 2027-09-01 |
| `comic-panel-lifecycle` | `comicPanels` | `PROJECT_TABLES + FIELD_REGISTRY + ADOPTION_SCHEMAS + comic panel validator` | `src/lib/comic/service.ts`<br/>`src/lib/comic/media-service.ts`<br/>`src/lib/comic/media-lifecycle.ts`<br/>`src/lib/comic/production.ts`<br/>`src/lib/comic/authoring.ts` | 2027-08-01 |
| `comic-visual-subject-lifecycle` | `comicVisualSubjects` | `PROJECT_TABLES + FIELD_REGISTRY + ADOPTION_SCHEMAS + Work cast/source/asset stable-key validator` | `src/lib/comic/service.ts`<br/>`src/lib/comic/media-service.ts`<br/>`src/lib/comic/media-lifecycle.ts`<br/>`src/lib/comic/production.ts` | 2027-08-01 |
| `comic-media-asset-lifecycle` | `comicMediaAssets` | `PROJECT_TABLES + media capability registry + hash/rights/provider receipt + stable-key reference checks` | `src/lib/comic/media-service.ts`<br/>`src/lib/comic/media-lifecycle.ts`<br/>`src/lib/comic/service.ts`<br/>`src/lib/comic/production.ts` | 2027-08-01 |
| `motion-drama-production-lifecycle` | `motionDramaProductions` | `PROJECT_TABLES + motion-drama state machine + adaptation source manifest CAS` | `src/lib/adaptation/source-manifest.ts`<br/>`src/lib/motion-drama/service.ts`<br/>`src/lib/motion-drama/prompts.ts`<br/>`src/lib/motion-drama/prompt-pack.ts`<br/>`src/lib/motion-drama/release.ts` | 2027-09-09 |
| `motion-drama-series-bible-lifecycle` | `motionDramaSeriesBibles` | `PROJECT_TABLES + FIELD_REGISTRY + append-only bible version + adaptation CAS` | `src/lib/motion-drama/service.ts` | 2027-09-09 |
| `motion-drama-episode-lifecycle` | `motionDramaEpisodes` | `PROJECT_TABLES + FIELD_REGISTRY + episode contract + source manifest CAS` | `src/lib/motion-drama/service.ts` | 2027-09-09 |
| `motion-drama-script-scene-lifecycle` | `motionDramaScriptScenes` | `PROJECT_TABLES + FIELD_REGISTRY + scene/dialogue/sound closed contract + episode CAS` | `src/lib/motion-drama/service.ts` | 2027-09-09 |
| `motion-drama-asset-subject-lifecycle` | `motionDramaAssetSubjects` | `PROJECT_TABLES + FIELD_REGISTRY + stable subject key + versioned media evidence` | `src/lib/motion-drama/service.ts` | 2027-09-09 |
| `motion-drama-shot-lifecycle` | `motionDramaShots` | `PROJECT_TABLES + FIELD_REGISTRY + shot duration/subject/source validation + dual prompt IR` | `src/lib/motion-drama/service.ts` | 2027-09-09 |
| `motion-drama-review-issue-lifecycle` | `motionDramaReviewIssues` | `PROJECT_TABLES + FIELD_REGISTRY + current episode revision evidence` | `src/lib/motion-drama/service.ts` | 2027-09-09 |
| `motion-drama-media-lifecycle` | `motionDramaAssetVersions` | `PROJECT_TABLES + shared media blob + content hash + rights + explicit author selection` | `src/lib/motion-drama/service.ts`<br/>`src/lib/motion-drama/release.ts` | 2027-09-09 |
| `motion-drama-prompt-pack-lifecycle` | `motionDramaPromptPacks` | `provider-neutral Image/Video Prompt IR + deterministic provider adapters + content hash` | `src/lib/motion-drama/service.ts`<br/>`src/lib/motion-drama/prompts.ts`<br/>`src/lib/motion-drama/prompt-pack.ts`<br/>`src/lib/motion-drama/release.ts` | 2027-09-09 |
| `motion-drama-asset-binding-lifecycle` | `motionDramaAssetBindings` | `PROJECT_TABLES + stable subject/version/shot keys + per-episode usage contract` | `src/lib/motion-drama/service.ts` | 2027-09-09 |
| `motion-drama-shot-reference-lifecycle` | `motionDramaShotReferences` | `PROJECT_TABLES + shared media blob + rights + one selected reference per shot role` | `src/lib/motion-drama/service.ts`<br/>`src/lib/motion-drama/release.ts` | 2027-09-09 |
| `motion-drama-prompt-override-lifecycle` | `motionDramaPromptOverrides` | `PROJECT_TABLES + work/episode override precedence + registered stage keys` | `src/lib/motion-drama/prompts.ts` | 2027-09-09 |
| `media-blob-object-lifecycle` | `mediaBlobObjects` | `PROJECT_TABLES portable binary + PRODUCT_PRODUCTION_MEDIA_OBJECT_POLICY + SHA-256/MIME/dimension checks + lease/reference-aware GC` | `src/lib/media/blob-store.ts`<br/>`src/lib/comic/media-service.ts`<br/>`src/lib/product-production/media-blob-store.ts`<br/>`src/lib/product-production/artifact-store.ts` | 2027-08-21 |
| `short-novel-outline-skeleton-lifecycle` | `outlineNodes` | `PROJECT_TABLES tree refs + WorkspaceScope + SHORT_NOVEL_WORKFLOW_OVERRIDES` | `src/lib/workspace/workspace-allocation.ts`<br/>`src/lib/short-novel/service.ts`<br/>`src/lib/agent/run/short-novel-durable.ts` | 2027-08-01 |
| `short-novel-production-lifecycle` | `shortNovelProductions` | `SHORT_NOVEL_PRODUCTION_V1 + PROJECT_TABLES + FIELD_REGISTRY + durable Harness` | `src/lib/workspace/workspace-allocation.ts`<br/>`src/lib/workspace/works.ts`<br/>`src/lib/short-novel/service.ts`<br/>`src/lib/agent/run/short-novel-durable.ts` | 2027-09-06 |
| `independent-creation-release-lifecycle` | `creationReleases` | `SHORT_NOVEL_RELEASE_V1 + SCREENPLAY_RELEASE_V1 + COMIC_RELEASE_V1 + MOTION_DRAMA_RELEASE_V1 + PROJECT_TABLES + completion gates + immutable hash` | `src/lib/short-novel/service.ts`<br/>`src/lib/screenplay/release.ts`<br/>`src/lib/comic/release.ts`<br/>`src/lib/motion-drama/release.ts` | 2027-09-06 |
| `chapter-delete-lifecycle` | `chapters` | `PROJECT_TABLES refs + WorkspaceScope + chapter deletion impact policy + SHORT_NOVEL_PRODUCTION_V1 + durable Harness + PROJECT_TABLES.worldSemantic.projector + FIELD_REGISTRY + source hash CAS` | `src/lib/chapters/lifecycle.ts`<br/>`src/lib/workspace/workspace-allocation.ts`<br/>`src/lib/short-novel/service.ts`<br/>`src/lib/agent/run/short-novel-durable.ts`<br/>`src/lib/world-engine/narrative-domain-authoring.ts`<br/>`src/lib/narrative-domain/lifecycle.ts`<br/>`src/lib/agent/run/narrative-annotation-durable.ts` | 2027-08-01 |
| `chapter-emotion-delete-lifecycle` | `emotionBeatCards` | `PROJECT_TABLES chapter refs` | `src/lib/chapters/lifecycle.ts` | 2027-08-01 |
| `product-production-roots` | `productProductions` | `PRODUCT_PRODUCTION_COMMAND_POLICY + PRODUCT_PRODUCTION_ARTIFACT_POLICY + PROJECT_TABLES` | `src/lib/product-production/commands.ts`<br/>`src/lib/product-production/delete-draft.ts`<br/>`src/lib/product-production/artifact-store.ts`<br/>`src/lib/product-production/media-blob-store.ts`<br/>`src/lib/product-production/adoption.ts`<br/>`src/lib/product-production/scheduler.ts`<br/>`src/lib/avg/author-artifacts.ts` | 2027-08-21 |
| `product-production-briefs` | `productProductionBriefs` | `PRODUCT_PRODUCTION_COMMAND_POLICY + PROJECT_TABLES` | `src/lib/product-production/commands.ts`<br/>`src/lib/product-production/adoption.ts` | 2027-08-21 |
| `product-production-commands` | `productProductionCommands` | `PRODUCT_PRODUCTION_COMMAND_POLICY + PROJECT_TABLES` | `src/lib/product-production/commands.ts`<br/>`src/lib/product-production/adoption.ts` | 2027-08-21 |
| `product-production-builds` | `productBuilds` | `PRODUCT_PRODUCTION_COMMAND_POLICY + PRODUCT_PRODUCTION_ARTIFACT_POLICY + PRODUCT_QUALITY_GATE_RECEIPT_V1 + PROJECT_TABLES` | `src/lib/product-production/commands.ts`<br/>`src/lib/product-production/artifact-store.ts`<br/>`src/lib/product-production/adoption.ts`<br/>`src/lib/product-production/scheduler.ts`<br/>`src/lib/product-production/quality-receipts.ts`<br/>`src/lib/avg/author-artifacts.ts` | 2027-08-21 |
| `product-production-artifacts` | `productBuildArtifacts` | `PRODUCT_PRODUCTION_ARTIFACT_POLICY + AVG_PROFESSIONAL_OUTPUTS_V1 + assertAvgMediaRawProducerAdmissionV2 + PROJECT_TABLES` | `src/lib/product-production/commands.ts`<br/>`src/lib/product-production/artifact-store.ts`<br/>`src/lib/product-production/text-adventure-artifact-store.ts`<br/>`src/lib/avg/author-artifacts.ts`<br/>`src/lib/product-production/adoption.ts`<br/>`src/lib/product-production/scheduler.ts` | 2027-08-21 |
| `product-production-release-adoption` | `productReleases` | `PRODUCT_PRODUCTION_PACKAGE_ADOPTION_V1 + PRODUCT_DISTRIBUTION_BUNDLE_V2 + PROJECT_TABLES + product validators` | `src/lib/product/releases.ts`<br/>`src/lib/product-production/adoption.ts`<br/>`src/lib/product-platform/distribution-bundle.ts` | 2027-08-21 |
| `ttrpg-rule-pack-library` | `ttrpgRulePacks` | `RULE_PACK_V1 parser + fixture verifier + immutable version identity + PROJECT_TABLES` | `src/lib/ttrpg/rule-pack-library.ts` | 2027-08-21 |
| `history-keyword-refine-v1` | `historicalKeywords` | `HistoryKeywordRefineSnapshotV1 + exact existing keyword/field request + complete original row CAS + original Master confirmation transaction/receipt` | `src/lib/history/keyword-refine.ts` | 2027-02-28 |
| `history-keyword-suggestions-v1` | `agentEvents` | `HistoryKeywordSuggestionsSnapshotV1 / HistoryKeywordContentSnapshotV1 + exact request/selection + original author-draft message CAS + original Master confirmation and atomic receipt` | `src/lib/history/keyword-suggestions.ts`<br/>`src/lib/history/keyword-content.ts` | 2027-02-28 |
| `narrative-annotation-historicalTimelineEvents` | `historicalTimelineEvents` | `PROJECT_TABLES.worldSemantic.projector + FIELD_REGISTRY + source hash CAS` | `src/lib/world-engine/narrative-domain-authoring.ts`<br/>`src/lib/narrative-domain/lifecycle.ts`<br/>`src/lib/agent/run/narrative-annotation-durable.ts` | 2027-01-01 |
| `narrative-annotation-importantLocations` | `importantLocations` | `PROJECT_TABLES.worldSemantic.projector + FIELD_REGISTRY + source hash CAS` | `src/lib/world-engine/narrative-domain-authoring.ts`<br/>`src/lib/narrative-domain/lifecycle.ts`<br/>`src/lib/agent/run/narrative-annotation-durable.ts` | 2027-01-01 |
| `narrative-annotation-characterRelations` | `characterRelations` | `PROJECT_TABLES.worldSemantic.projector + FIELD_REGISTRY + source hash CAS` | `src/lib/world-engine/narrative-domain-authoring.ts`<br/>`src/lib/narrative-domain/lifecycle.ts`<br/>`src/lib/agent/run/narrative-annotation-durable.ts` | 2027-01-01 |
| `narrative-annotation-foreshadows` | `foreshadows` | `PROJECT_TABLES.worldSemantic.projector + FIELD_REGISTRY + source hash CAS` | `src/lib/world-engine/narrative-domain-authoring.ts`<br/>`src/lib/narrative-domain/lifecycle.ts`<br/>`src/lib/agent/run/narrative-annotation-durable.ts` | 2027-01-01 |
| `narrative-annotation-storyTimelineEvents` | `storyTimelineEvents` | `PROJECT_TABLES.worldSemantic.projector + FIELD_REGISTRY + source hash CAS` | `src/lib/world-engine/narrative-domain-authoring.ts`<br/>`src/lib/narrative-domain/lifecycle.ts`<br/>`src/lib/agent/run/narrative-annotation-durable.ts` | 2027-01-01 |
| `narrative-annotation-worldGroups` | `worldGroups` | `PROJECT_TABLES.worldSemantic.projector + FIELD_REGISTRY + source hash CAS` | `src/lib/world-engine/narrative-domain-authoring.ts`<br/>`src/lib/narrative-domain/lifecycle.ts`<br/>`src/lib/agent/run/narrative-annotation-durable.ts` | 2027-01-01 |

## IV. Punti di chiamata all’IA (category per le statistiche di consumo · dove si attiva)

Valori di category: 26.
Chiamate senza categoria: 1. Chiamate con categoria dinamica: 52.

| categoria | File di attivazione |
|---|---|
| `agent.orchestrator` | `src/lib/agent/orchestrator.ts:1076` |
| `agent.orchestrator.replan` | `src/lib/agent/orchestrator.ts:1195` |
| `agent.readonly` | `src/lib/agent/client-adapter.ts:124` |
| `authoring.ttrpg-campaign` | `src/lib/ttrpg/campaign-proposal-harness.ts:450` |
| `canon.narrative.extract` | `src/lib/agent/run/narrative-annotation-durable.ts:238` |
| `canon.setting.extract` | `src/lib/agent/run/constitution-extraction-durable.ts:558` |
| `chapter.content` | `src/lib/generation/chapter-generation-node.ts:44`<br/>`src/lib/generation/chapter-generation-node.ts:47` |
| `chapter.continue` | `src/lib/generation/chapter-generation-node.ts:45`<br/>`src/lib/generation/chapter-generation-node.ts:48` |
| `chapter.deai` | `src/components/editor/ChapterEditor.tsx:2007` |
| `chapter.expand` | `src/components/editor/ChapterEditor.tsx:1983` |
| `chapter.polish` | `src/components/editor/ChapterEditor.tsx:1972` |
| `detail.scene` | `src/components/outline/useDetailedOutlineGenerationController.ts:181` |
| `location.extract` | `src/lib/agent/run/location-extraction-durable.ts:666` |
| `outline.chapter` | `src/lib/ai/batch-outline-runner.ts:272`<br/>`src/lib/outline/generation-node.ts:64` |
| `outline.impact-regenerate` | `src/lib/agent/run/impact-outline-regeneration-durable.ts:701` |
| `outline.volume` | `src/lib/outline/generation-node.ts:63` |
| `outline.workshop.collision` | `src/lib/outline/workshop.ts:350` |
| `outline.workshop.motivation` | `src/lib/outline/workshop.ts:348` |
| `outline.workshop.scan` | `src/lib/outline/workshop.ts:346` |
| `outline.workshop.scenes` | `src/lib/outline/workshop.ts:354` |
| `prompt.examples` | `src/components/settings/prompt/PromptExamplesEditor.tsx:103` |
| `review.outline-workshop` | `src/lib/outline/workshop.ts:352` |
| `runtime.character.chat-narrative-action` | `src/lib/character-interaction/action-choice-harness.ts:153` |
| `runtime.ttrpg-player` | `src/lib/ttrpg/player-harness.ts:328` |
| `story.timeline` | `src/lib/agent/run/impact-story-timeline-regeneration-durable.ts:724` |
| `style.learn` | `src/lib/agent/run/style-learning-durable.ts:537` |

### Chiamate dinamiche a category

- `src/lib/adventure/harness.ts:483 · chat`
- `src/lib/agent/character-copilot.ts:529 · chat`
- `src/lib/agent/character-copilot.ts:531 · chat`
- `src/lib/agent/character-driven-copilot.ts:519 · chat`
- `src/lib/agent/character-supplement-copilot.ts:622 · chat`
- `src/lib/agent/character-supplement-copilot.ts:624 · chat`
- `src/lib/agent/context-compression.ts:388 · chat`
- `src/lib/agent/inspiration-copilot.ts:413 · chat`
- `src/lib/agent/master-candidate-semantic-review.ts:613 · chat`
- `src/lib/agent/outline-copilot.ts:641 · chat`
- `src/lib/agent/outline-copilot.ts:872 · chat`
- `src/lib/agent/prose-copilot.ts:1117 · chat`
- `src/lib/agent/prose-copilot.ts:851 · chat`
- `src/lib/agent/run/character-relationship-durable.ts:368 · chat`
- `src/lib/agent/run/codex-extraction-durable.ts:874 · chat`
- `src/lib/agent/run/cultivation-progress-extraction-durable.ts:639 · chat`
- `src/lib/agent/run/emotion-beat-durable.ts:513 · chat`
- `src/lib/agent/run/foreshadow-suggestions-durable.ts:625 · chat`
- `src/lib/agent/run/history-agent-durable.ts:690 · chat`
- `src/lib/agent/run/inventory-extraction-durable.ts:1023 · chat`
- `src/lib/agent/run/reference-derived-durable.ts:724 · chat`
- `src/lib/agent/run/short-novel-durable.ts:312 · chat`
- `src/lib/agent/run/story-timeline-extraction-durable.ts:831 · chat`
- `src/lib/agent/run/world-group-authority.ts:43 · chat`
- `src/lib/agent/run/world-map-config-durable.ts:533 · chat`
- `src/lib/agent/story-arc-copilot.ts:1744 · chat`
- `src/lib/agent/story-core-copilot.ts:630 · chat`
- `src/lib/agent/worldview-field-copilot.ts:1032 · chat`
- `src/lib/ai-town/director-harness.ts:327 · chat`
- `src/lib/character-interaction/harness.ts:921 · chat`
- `src/lib/character-interaction/memory-review-harness.ts:89 · chat`
- `src/lib/character-interaction/situation-harness.ts:178 · chat`
- `src/lib/comic/durable-production.ts:580 · chat`
- `src/lib/evals/agent-harness/story-arc-main-path-browser.ts:102 · chat`
- `src/lib/evals/creative-reliability/browser.ts:91 · chat`
- `src/lib/generation/workflow-generation-node.ts:25 · ai.start`
- `src/lib/motion-drama/durable-production.ts:426 · chat`
- `src/lib/node-authoring/domain-execution.ts:785 · chat`
- `src/lib/node-authoring/domain-execution.ts:934 · chat`
- `src/lib/node-authoring/domain-execution.ts:935 · chat`
- `src/lib/node-authoring/domain-execution.ts:935 · chat`
- `src/lib/node-authoring/executor.ts:394 · chat`
- `src/lib/node-authoring/executor.ts:395 · chat`
- `src/lib/node-authoring/executor.ts:395 · chat`
- `src/lib/open-world/evolution-harness.ts:289 · chat`
- `src/lib/open-world/harness.ts:186 · chat`
- `src/lib/product-production/authoring-consultation.ts:197 · chat`
- `src/lib/product-production/capabilities.ts:331 · chat`
- `src/lib/screenplay/durable-production.ts:551 · chat`
- `src/lib/ttrpg/decision-harness.ts:163 · chat`
- `src/lib/ttrpg/gm-actor-harness.ts:499 · chat`
- `src/lib/ttrpg/gm-harness.ts:565 · chat`

### Chiamate non classificate (da correggere obbligatoriamente)

- `src/lib/agent/story-arc-copilot.ts:1699 · chat`

## 5. Punto di accesso formale all’IA (FormalAIEntryBindingV1)

Associazioni a livello di operazione: 91. In esecuzione, category e Skill vengono verificati in base a entryId. Il contratto stabilisce le autorizzazioni di adozione. Il valore esplicito outputModality=audio/image seleziona, rispettivamente, l’esecutore audio congelato o l’esecutore temporaneo di anteprima delle immagini. I punti di ingresso testuali lasciano il campo privo di un valore predefinito.

| entryId | Abilità | category | Ambito | Candidato | Destinazione di adozione | Chiamante |
|---|---|---|---|---|---|---|
| `world.power-authoring` | `world-origin.power-authoring` | `agent.world-foundation.power-authoring` | formal / durable-run | `power-authoring-candidate-v1` | `worldviews`<br/>`powerSystems`<br/>`cultivationSystems` | `src/lib/agent/power-authoring-copilot.ts` |
| `world.history-text` | `world-origin.history-text` | `agent.world-foundation.history-text` | formal / durable-run | `history-text-candidate-v1` | `histories` | `src/lib/agent/history-text-copilot.ts` |
| `world.history-events` | `world-origin.history-events` | `agent.world-foundation.history-events` | formal / durable-run | `history-event-candidates-v1` | `historicalTimelineEvents` | `src/lib/agent/history-events-copilot.ts` |
| `world.history-event-refine` | `world-origin.history-event-refine` | `agent.world-foundation.history-event-refine` | formal / durable-run | `history-event-refine-v1` | `historicalTimelineEvents` | `src/lib/agent/history-events-copilot.ts` |
| `world.history-keyword-suggestions` | `world-origin.history-keyword-suggestions` | `agent.world-foundation.history-keyword-suggestions` | formal / durable-run | `history-keyword-suggestions-v1` | `agentEvents` | `src/lib/agent/history-keyword-suggestions-copilot.ts` |
| `world.history-keyword-content` | `world-origin.history-keyword-content` | `agent.world-foundation.history-keyword-content` | formal / durable-run | `history-keyword-content-v1` | `agentEvents` | `src/lib/agent/history-keyword-content-copilot.ts` |
| `world.history-keyword-refine` | `world-origin.history-keyword-refine` | `agent.world-foundation.history-keyword-refine` | formal / durable-run | `history-keyword-refine-v1` | `historicalKeywords` | `src/lib/agent/history-keyword-refine-copilot.ts` |
| `world.worldview-field.v2` | `world-origin.worldview-field.v2` | `agent.world-origin.worldview-field.v2` | formal / durable-run | `worldview-field-candidate-v2` | `worldviews` | `src/lib/agent/run/worldview-field-v2-durable.ts` |
| `world.codex.extract.v2` | `world-origin.codex-extract.v2` | `codex.extract` | formal / durable-run | `codex-extraction-candidate-v2` | `codexEntries` | `src/lib/agent/run/codex-extraction-v2-runtime.ts` |
| `world.map.paint-preview` | `world-origin.map-config` | `geography.world-map-paint` | auxiliary / authoring-draft / image | `map-paint-image-preview` | Vietato | `src/lib/world-map/atlas/paint-preview.ts` |
| `work-cover.image.generate` | `inspiration.work-cover-image-v1` | `work-cover.image.generate` | formal / durable-run / image | `storyforge.work-cover.image-candidate@1` | `works` | `src/lib/work-cover/run.ts` |
| `node.worldview.field` | `world-origin.worldview-field` | `worldview.dimension` | formal / durable-run | `node-worldview-field-candidate` | `worldviews` | `src/lib/node-authoring/field-producer.ts` |
| `node.story-core.field` | `world-origin.story-core` | `story.core` | formal / durable-run | `node-story-core-field-candidate` | `storyCores` | `src/lib/node-authoring/field-producer.ts` |
| `chat.source-unit-confirmation` | `chat.source-unit-confirmation.v1` | `authoring.chat-source-unit-confirmation` | formal / durable-run | `chat-source-unit-confirmation` | `chatAuthoringDrafts` | `src/lib/character-interaction/source-unit-confirmation-harness.ts` |
| `chat.source-units` | `chat.source-units.v1` | `authoring.chat-source-units` | formal / durable-run | `chat-source-units` | Vietato | `src/lib/character-interaction/source-units-harness.ts` |
| `chat.source-units-review` | `chat.source-units-review.v1` | `authoring.chat-source-units-review` | formal / durable-run | `chat-source-units-review` | Vietato | `src/lib/character-interaction/source-units-harness.ts` |
| `chat.consultation` | `chat.consult.v2` | `authoring.chat-consultation` | formal / durable-run | `chat-plan` | `chatAuthoringDrafts` | `src/lib/character-interaction/consultation-harness.ts` |
| `chat.role-profile` | `chat.role-profile.v1` | `authoring.chat-role-profile` | formal / durable-run | `chat-role-profile` | `chatAuthoringDrafts` | `src/lib/character-interaction/role-profile-harness.ts` |
| `chat.source-review` | `chat.source-review.v1` | `authoring.chat-source-review` | formal / durable-run | `chat-source-review-suggestions` | Vietato | `src/lib/character-interaction/source-review-harness.ts` |
| `ttrpg.open.authoring-design` | `ttrpg.open.authoring-design.v1` | `authoring.ttrpg-open-design` | formal / durable-run | `ttrpg-open-authoring-design-creative-artifact` | `ttrpgAuthoringDrafts` | `src/lib/ttrpg/open-authoring-design-harness.ts` |
| `ttrpg.open.authoring-design.full` | `ttrpg.open.authoring-design.full.v1` | `authoring.ttrpg-open-design` | formal / durable-run | `ttrpg-open-authoring-design-creative-artifact` | `ttrpgAuthoringDrafts` | `src/lib/ttrpg/open-authoring-design-harness.ts` |
| `ttrpg.open.common-oracle-interpret` | `prose.ttrpg-open-common-oracle-interpret` | `runtime.ttrpg-open.common-oracle-interpret` | formal / product-runtime | `storyforge.ttrpg-open-common-oracle-candidate` | Vietato | `src/lib/ttrpg/open-intent-harness.ts` |
| `ttrpg.open.oracle-interpret` | `prose.ttrpg-open-oracle-interpret` | `runtime.ttrpg-open.oracle-interpret` | formal / product-runtime | `storyforge.ttrpg-open-oracle-candidate` | Vietato | `src/lib/ttrpg/open-intent-harness.ts` |
| `ttrpg.open.fact-normalize` | `prose.ttrpg-open-fact-normalize` | `runtime.ttrpg-open.fact-normalize` | formal / product-runtime | `storyforge.ttrpg-open-oracle-candidate` | Vietato | `src/lib/ttrpg/open-intent-harness.ts` |
| `ttrpg.open.intent` | `prose.ttrpg-open-intent` | `runtime.ttrpg-open.intent` | formal / product-runtime | `storyforge.ttrpg-open-intent-candidate` | Vietato | `src/lib/ttrpg/open-intent-harness.ts` |
| `ttrpg.open.companion` | `prose.ttrpg-open-companion` | `runtime.ttrpg-open.companion` | formal / product-runtime | `storyforge.ttrpg-open-intent-candidate` | Vietato | `src/lib/ttrpg/open-intent-harness.ts` |
| `ttrpg.open.kp` | `prose.ttrpg-open-kp` | `runtime.ttrpg-open.kp` | formal / product-runtime | `storyforge.ttrpg-open-kp-candidate` | Vietato | `src/lib/ttrpg/open-intent-harness.ts` |
| `ttrpg.open.local-voice` | `prose.ttrpg-open-local-voice` | `runtime.ttrpg-open.local-voice` | formal / product-runtime / audio | `storyforge.ttrpg-open-voice-candidate` | Vietato | `src/lib/ttrpg/open-voice-execution.ts` |
| `ttrpg.open.situation-propose` | `prose.ttrpg-open-situation-propose` | `runtime.ttrpg-open.situation-propose` | formal / product-runtime | `storyforge.ttrpg-open-situation-candidate` | Vietato | `src/lib/ttrpg/open-intent-harness.ts` |
| `ttrpg.open.entity-propose` | `prose.ttrpg-open-entity-propose` | `runtime.ttrpg-open.entity-propose` | formal / product-runtime | `storyforge.ttrpg-open-entity-candidate` | Vietato | `src/lib/ttrpg/open-intent-harness.ts` |
| `ttrpg.open.public-situation-propose` | `prose.ttrpg-open-public-situation-propose` | `runtime.ttrpg-open.public-situation-propose` | formal / product-runtime | `storyforge.ttrpg-open-public-situation-candidate` | Vietato | `src/lib/ttrpg/open-intent-harness.ts` |
| `ttrpg.open.brief` | `prose.ttrpg-open-brief` | `runtime.ttrpg-open.brief` | formal / product-runtime | `storyforge.ttrpg-open-brief-candidate` | Vietato | `src/lib/ttrpg/open-intent-harness.ts` |
| `extensions.generate` | `extensions.generate` | `extension.generate` | formal / durable-run | `extension-record-candidate` | `extensionRecords` | `src/lib/extensions/ai-run.ts` |
| `ai-town.authoring.consult` | `ai-town.consult.v1` | `authoring.ai-town-consult` | auxiliary / durable-run | `ai-town-settings-preview` | Vietato | `src/lib/ai-town/consultation.ts` |
| `longform.book.design` | `outline.longform-book-design` | `story.generate`<br/>`outline.volume`<br/>`outline.chapter` | formal / durable-run | `longform-book-design` | `works`<br/>`worldviews`<br/>`histories`<br/>`storyCores`<br/>`characters`<br/>`storyArcs`<br/>`outlineNodes`<br/>`detailedOutlines` | `src/lib/agent/run/longform-draft-writing.ts` |
| `longform.book.prose` | `prose.longform-book` | `chapter.content`<br/>`chapter.memory` | formal / durable-run | `longform-book-chapter` | `chapters` | `src/lib/agent/run/longform-draft-writing.ts` |
| `longform.draft.plan` | `outline.longform-draft-plan` | `outline.chapter` | formal / durable-run | `longform-draft-plan` | `outlineNodes` | `src/lib/agent/run/longform-draft-writing.ts` |
| `longform.draft.chapter` | `prose.longform-draft` | `chapter.content` | formal / durable-run | `longform-draft-chapter` | `chapters` | `src/lib/agent/run/longform-draft-writing.ts` |
| `prose.chapter.generate.v2` | `prose.generate.v2` | `chapter.content` | formal / durable-run | `chapter-task-draft-v2` | `chapters` | `src/lib/generation/chapter-generation-node.ts` |
| `prose.chapter.continue.v2` | `prose.continue.v2` | `chapter.continue` | formal / durable-run | `chapter-task-continuation-v2` | `chapters` | `src/lib/generation/chapter-generation-node.ts` |
| `prose.chapter.generate` | `prose.generate` | `chapter.content` | formal / durable-run | `chapter-draft` | `chapters` | `src/lib/generation/chapter-generation-node.ts` |
| `prose.chapter.continue` | `prose.continue` | `chapter.continue` | formal / durable-run | `chapter-continuation-draft` | `chapters` | `src/lib/generation/chapter-generation-node.ts` |
| `reference.analysis.private-chunk` | `inspiration.reference-analysis-private-chunk` | `reference.analysis` | auxiliary / authoring-draft | `private-reference-chunk-report` | Vietato | `src/lib/reference-analysis/pipeline.ts` |
| `prose.selection.execute` | `prose.selection-edit` | `chapter.toolbar`<br/>`chapter.deai` | formal / durable-run | `selection-edit-candidate` | `chapters` | `src/lib/agent/run/selection-edit-durable.ts` |
| `prose.selection.audit` | `prose.selection-check` | `chapter.toolbar` | auxiliary / durable-run | `selection-check-report` | Vietato | `src/lib/agent/run/selection-edit-durable.ts` |
| `prose.selection.polish` | `prose.selection-edit` | `chapter.polish` | auxiliary / authoring-draft | `selection-polish-preview` | Vietato | `src/components/editor/ChapterEditor.tsx` |
| `prose.selection.expand` | `prose.selection-edit` | `chapter.expand` | auxiliary / authoring-draft | `selection-expand-preview` | Vietato | `src/components/editor/ChapterEditor.tsx` |
| `prose.selection.deai` | `prose.selection-edit` | `chapter.deai` | auxiliary / authoring-draft | `selection-rewrite-preview` | Vietato | `src/components/editor/ChapterEditor.tsx` |
| `prose.chapter.memory.v2` | `prose.memory.v2` | `chapter.memory` | formal / durable-run | `chapter-memory-candidate-v2` | `chapters` | `src/lib/prose/post-adoption-runner.ts`<br/>`src/components/editor/ChapterEditor.tsx` |
| `prose.chapter.memory.manual.v2` | `prose.memory.v2` | `chapter.memory` | formal / durable-run | `chapter-memory-candidate-v2` | `chapters` | `src/lib/agent/run/chapter-memory-durable.ts` |
| `prose.chapter.organize.v2` | `prose.organize.v2` | `chapter.organize` | formal / durable-run | `chapter-organization-candidate-v2` | `stateCards`<br/>`temporalFacts`<br/>`itemLedger`<br/>`storyTimelineEvents`<br/>`characterRelations`<br/>`foreshadows`<br/>`storylineProgress`<br/>`storylineCrossings`<br/>`storyArcs` | `src/lib/prose/post-adoption-runner.ts`<br/>`src/components/editor/ChapterEditor.tsx` |
| `prose.review.quality` | `prose.quality-review` | `review.quality` | auxiliary / durable-run | `quality-review-report` | Vietato | `src/lib/prose/quality-transport.ts` |
| `prose.review.anti-ai` | `prose.quality-review` | `review.anti-ai` | auxiliary / durable-run | `anti-ai-review-report` | Vietato | `src/lib/prose/quality-transport.ts` |
| `prose.review.readability` | `prose.quality-review` | `review.readability` | auxiliary / durable-run | `readability-review-report` | Vietato | `src/lib/prose/quality-transport.ts` |
| `prose.chapter.quality-revise` | `prose.quality-revise` | `review.revise` | formal / durable-run | `prose-generation-candidate` | `chapters` | `src/lib/prose/quality-transport.ts` |
| `prose.review.recheck` | `prose.quality-recheck` | `review.quality` | auxiliary / durable-run | `quality-revision-recheck` | Vietato | `src/lib/prose/quality-transport.ts` |
| `prose.review.consistency` | `prose.review` | `review.consistency.fast`<br/>`review.consistency.deep` | auxiliary / durable-run | `consistency-audit-report` | Vietato | `src/lib/agent/run/consistency-audit-model.ts` |
| `world.map.concept` | `world-origin.map-config` | `geography.concept-map` | auxiliary / authoring-draft | `concept-map-svg` | Vietato | `src/lib/agent/geography-concept-preview.ts` |
| `outline.workshop.scan` | `outline.chapters` | `outline.workshop.scan` | formal / generation-node | `outline-workshop-scan` | Vietato | `src/lib/outline/workshop.ts` |
| `outline.workshop.motivation` | `outline.chapters` | `outline.workshop.motivation` | formal / generation-node | `outline-workshop-motivation` | Vietato | `src/lib/outline/workshop.ts` |
| `outline.workshop.collision` | `outline.chapters` | `outline.workshop.collision` | formal / generation-node | `outline-workshop-collision` | Vietato | `src/lib/outline/workshop.ts` |
| `outline.workshop.quality` | `prose.review` | `review.outline-workshop` | auxiliary / read-only | `outline-workshop-quality-report` | Vietato | `src/lib/outline/workshop.ts` |
| `outline.workshop.scenes` | `outline.chapters` | `outline.workshop.scenes` | formal / generation-node | `outline-workshop-scenes` | `outlineNodes` | `src/lib/outline/workshop.ts` |
| `outline.volume.generate` | `outline.volumes` | `outline.volume` | formal / durable-run | `volume-outline-candidate` | `outlineNodes` | `src/lib/outline/generation-node.ts` |
| `outline.chapter.generate` | `outline.chapters` | `outline.chapter` | formal / durable-run | `chapter-outline-candidate` | `outlineNodes` | `src/lib/outline/generation-node.ts`<br/>`src/lib/outline/chunked-session.ts` |
| `outline.chapter.review` | `outline.chapters` | `outline.review` | auxiliary / read-only | `outline-review-report` | Vietato | `src/lib/outline/chapter-reviewer.ts` |
| `outline.chapter.rewrite` | `outline.chapters` | `outline.rewrite` | formal / authoring-draft | `outline-rewrite-candidate` | `outlineNodes` | `src/lib/outline/chapter-reviewer.ts` |
| `outline.chunked.generate` | `outline.chapters` | `outline.chunked-direction`<br/>`outline.chunked-chapters` | formal / authoring-draft | `chunked-outline-candidate` | `outlineNodes` | `src/lib/outline/chunked-generator.ts` |
| `outline.detail.scene` | `outline.details` | `detail.scene` | formal / durable-run | `detailed-outline-candidate` | `detailedOutlines` | `src/components/outline/useDetailedOutlineGenerationController.ts`<br/>`src/lib/outline/detail-generation.ts` |
| `outline.detail.enhance` | `outline.details` | `detail.enhance` | formal / durable-run | `detailed-outline-enhancement` | `detailedOutlines` | `src/components/outline/useDetailedOutlineGenerationController.ts`<br/>`src/lib/outline/detail-generation.ts`<br/>`src/lib/agent/detailed-outline-authoring.ts` |
| `outline.detail.batch` | `outline.details` | `detail.enhance` | formal / durable-run | `detailed-outline-batch-candidate` | `detailedOutlines` | `src/lib/ai/batch-detail-runner.ts` |
| `world.scene.verify` | `world-origin.review` | `scene.verify` | auxiliary / read-only | `scene-verification-report` | Vietato | `src/lib/scene-verification.ts` |
| `eval.context-compression` | `prose.review` | `eval.h17.compression`<br/>`eval.h17.generation` | evaluation / eval-only | `context-compression-eval-artifact` | Vietato | `src/components/settings/HarnessEvalPanel.tsx` |
| `eval.long-consistency.verifier` | `prose.review` | `eval.h4.verifier` | evaluation / eval-only | `long-consistency-verdict` | Vietato | `src/components/settings/HarnessEvalPanel.tsx` |
| `eval.long-consistency.adjudicator` | `prose.review` | `eval.h4.verifier` | evaluation / eval-only | `consistency-subtype-adjudication` | Vietato | `src/components/settings/HarnessEvalPanel.tsx` |
| `eval.races-gateway.grader` | `prose.review` | `eval.race6.blind-grader` | evaluation / eval-only | `races-gateway-blind-grade` | Vietato | `src/components/settings/RacesGatewayEvalPanel.tsx` |
| `eval.text-open-world.runtime-ai-grader` | `prose.review` | `eval.text-open-world.runtime-ai-grader` | evaluation / eval-only | `text-open-world-runtime-ai-semantic-grade` | Vietato | `src/lib/evals/open-world-runtime/judge.ts` |
| `eval.text-open-world.release-calibration-grader` | `prose.review` | `review.text-open-world.release-calibration-grader` | evaluation / eval-only | `text-open-world-release-calibration-grade` | Vietato | `src/lib/open-world/creator-quality-calibration.ts` |
| `prompt.examples.generate` | `inspiration.review` | `prompt.examples` | auxiliary / authoring-draft | `prompt-example-draft` | Vietato | `src/components/settings/prompt/PromptExamplesEditor.tsx` |
| `prompt.workflow.step` | `inspiration.review` | `*` | experimental / experimental | `prompt-workflow-step-draft` | Vietato | `src/lib/generation/workflow-generation-node.ts` |
| `style.calibration.preview` | `prose.style-learn` | `style.calibrate` | auxiliary / authoring-draft | `style-calibration-preview` | Vietato | `src/lib/style/calibration-preview.ts` |
| `text-open-world.creator-brief.consult` | `text-open-world.creator-brief-consult.v1` | `authoring.text-open-world-creator-brief` | formal / durable-run | `text-open-world-creator-brief-synthesis` | Vietato | `src/lib/open-world/creator-brief.ts` |
| `text-open-world.creator-artifact.modify` | `text-open-world.creator-artifact-edit.v1` | `authoring.text-open-world-creator-artifact-edit` | formal / durable-run | `text-open-world-creator-edit-patch` | Vietato | `src/lib/open-world/creator-artifact-edit.ts` |
| `text-open-world.runtime.intent` | `prose.text-open-world-runtime-intent` | `runtime.text-open-world.intent` | formal / product-runtime | `storyforge.text-open-world.runtime-intent-candidate` | Vietato | `src/lib/open-world/runtime-ai-execution.ts` |
| `text-open-world.runtime.dialogue` | `prose.text-open-world-runtime-dialogue` | `runtime.text-open-world.dialogue` | formal / product-runtime | `storyforge.text-open-world.runtime-dialogue-candidate` | Vietato | `src/lib/open-world/runtime-ai-execution.ts` |
| `text-open-world.runtime.expression` | `prose.text-open-world-runtime-expression` | `runtime.text-open-world.expression` | formal / product-runtime | `storyforge.text-open-world.runtime-expression-candidate` | Vietato | `src/lib/open-world/runtime-ai-execution.ts` |
| `text-open-world.runtime.quest-packaging` | `prose.text-open-world-runtime-quest-packaging` | `runtime.text-open-world.quest-packaging` | formal / product-runtime | `storyforge.text-open-world.runtime-quest-packaging-candidate` | Vietato | `src/lib/open-world/runtime-ai-execution.ts` |
| `text-open-world.runtime.direction` | `prose.text-open-world-runtime-direction` | `runtime.text-open-world.direction` | formal / product-runtime | `storyforge.text-open-world.runtime-direction-candidate` | Vietato | `src/lib/open-world/runtime-ai-execution.ts` |
| `text-open-world.runtime.memory` | `prose.text-open-world-runtime-memory` | `runtime.text-open-world.memory` | formal / product-runtime | `storyforge.text-open-world.runtime-memory-candidate` | Vietato | `src/lib/open-world/runtime-ai-execution.ts` |
| `import.document-chunk.parse` | `inspiration.document-import-parse` | `import.parse-chunk` | formal / durable-run | `document-import-chunk-candidate` | Vietato | `src/lib/import/document-parse-durable.ts` |
| `import.reference-chunk.parse.private` | `inspiration.document-import-parse` | `import.parse-chunk` | formal / durable-run | `document-import-chunk-candidate` | Vietato | `src/lib/import/document-parse-durable.ts` |

### Mondo aperto testuale: responsabilità dei tre ambiti e limiti dell’intervento umano

Le responsabilità principali delle attività sono generate da `src/lib/open-world/responsibility-contract.ts`. La matrice nello stesso file stabilisce il titolare unico e i consumatori di ciascun artefatto condiviso tra ambiti di responsabilità. Questi ambiti non introducono nuovi agenti né modificano i sei tipi originari di corsie di pianificazione, i piani congelati o i permessi dei modelli.

| Ambito di responsabilità | Attività di responsabilità primaria (le attività multimediali facoltative vengono eseguite solo se selezionate nel piano congelato) |
|---|---|
| Produzione dei contenuti di gioco / `game-content` | `p0.source-lock`, `p1.source-curation`, `p2.experience-design`, `p3.story-architecture`, `p4.region-skeleton`, `p5.mainline`, `p6.significant-threads`, `p7.region-narrative-packs`, `p8.quest-skeletons`, `p8f.quest-finalize`, `p9.scene-scripts`, `v2.semantic-review` |
| Configurazione del sistema del prodotto / `product-system` | `p2.gameplay-ruleset`, `p2.presentation-profile`, `p4.player-build`, `p8.catalog.progression`, `p8.catalog.encounters`, `p8.catalog.items-rewards`, `p8.catalog.crafting-economy`, `p8.catalog.npc-runtime`, `p8.catalog.map-interactions`, `p10.system-finalize`, `v1.deterministic-preflight`, `v2.balance-review`, `v3.runtime-package`, `qa.release` |
| Produzione di risorse multimediali / `media` | `media.visual`, `media.audio` |

Lo stato dei tre filoni legge soltanto le evidenze formali dello scheduler e degli artefatti. V3 congela l’hash della fonte dopo le verifiche già previste. L’autore deve confermare esplicitamente ogni immagine; né il modello né le statistiche possono firmare al suo posto. Le statistiche sull’esperienza locale leggono solo gli eventi del ramo corrente e le intenzioni candidate verificate, senza aggiungere chiamate al modello, scritture in fase di esecuzione o scritture di ritorno nel mondo. Vedi il [piano di implementazione per la trasformazione in prodotto](roadmap/TEXT-OPEN-WORLD-IMPLEMENTATION-PLAN.md).

---

Generato dal commit `526536771`
