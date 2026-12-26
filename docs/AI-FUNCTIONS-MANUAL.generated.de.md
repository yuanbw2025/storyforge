# Handbuch zum KI-Verhalten (automatisch generiert · nicht manuell bearbeiten)

> Durch Scannen des Codes mit `scripts/generate-ai-manual.mjs` erstellt.
> Führe nach Änderungen am KI-Verhalten `npm run gen:ai-manual` aus, um dieses Dokument neu zu generieren. Die CI prüft die Konsistenz mit `npm run check:ai-manual`.
> Die semantischen Anmerkungen (fachlicher Zweck und Fallstricke jeder Aktion) stehen in `AI-FUNCTIONS-MANUAL.semantic.md` (manuell gepflegt).

---

## 1. Liste der Prompt-Vorlagen (maßgebliche Quelle: PromptModuleKey)

Eindeutige moduleKey-Werte: 78. Integrierte Vorlagendefinitionen: 223.

| moduleKey | Vorlagenanzahl | Repräsentativer Name | Beschreibung | Gelesene Variablen |
|---|---:|---|---|---|
| `worldview.dimension` | 6 | Integriert \| Weltdimension | Eine Weltdimension erzeugen: Geografie, Geschichte, Gesellschaft, Kultur, Wirtschaft, Regeln oder Zusammenfassung. | `projectName` `genres` `dimension` `worldContext` `worldRulesContext` `userHint` `isSummary` `field_worldOrigin` `field_powerHierarchy` `field_divineDesign` `field_worldStructure` `field_worldDimensions` `field_continentLayout` `field_mountainsRivers` `field_climateByRegion` `field_naturalResourceOverview` `field_naturalResources` `field_races` `field_factionLayout` `field_regionDimensions` `field_politicsOverview` `field_economyOverview` `field_cultureOverview` `field_internalConflicts` `field_itemDesign` |
| `history.overview` | 1 | Integriert — Historischen Überblick entwerfen | Einen bearbeitbaren Kandidaten für das aktuelle Geschichtsfeld entwerfen. Erst nach Bestätigung durch den Autor wird er in die verbindlichen Festlegungen übernommen. | `dimension` `generationMode` `currentValue` `worldContext` `userHint` |
| `history.calendar` | 1 | Integriert — Kalendersystem entwerfen | Einen bearbeitbaren Kandidaten für das aktuelle Geschichtsfeld entwerfen. Erst nach Bestätigung durch den Autor wird er in die verbindlichen Festlegungen übernommen. | `dimension` `generationMode` `currentValue` `worldContext` `userHint` |
| `history.timeline` | 1 | Integriert — Historische Ereignisse entwerfen | Historische Ereigniskandidaten von Grund auf oder als Ergänzung entwerfen. Der Autor wählt jede Ergänzung einzeln; die vorhandene Zeitachse bleibt unverändert. | `generationMode` `userHint` `worldContext` |
| `history.event-refine` | 1 | Integriert — Vorhandenes historisches Ereignis verfeinern | Nur das festgelegte ursprüngliche Ereignis und die ausdrücklich vom Autor gewählten Felder verfeinern. Kandidaten zur anschließenden Bestätigung zurückgeben. | `userHint` `worldContext` |
| `history.overview-calendar` | 1 | Integriert — Historischen Überblick und Kalender gemeinsam entwerfen | Aus derselben Eingabe einen in sich stimmigen historischen Überblick und Kalender entwerfen. Der Autor entscheidet über jede Übernahme einzeln. | `generationMode` `currentValue` `worldContext` `userHint` |
| `history.keyword-content` | 1 | Integriert — Entwürfe historischer Stichwörter ausarbeiten | Bearbeitbare Kandidaten nur für die vom Autor ausgewählten Stichwortentwürfe und Felder erzeugen. Sie werden nach Bestätigung jedes Feldes in die Entwürfe aufgenommen. | `userHint` `worldContext` |
| `history.keyword-refine` | 1 | Integriert — Übernommenes historisches Stichwort verfeinern | Kandidaten nur für ausgewählte Felder des ursprünglichen übernommenen Stichworts erzeugen. Den Eintrag nach Bestätigung jedes Feldes aktualisieren. | `userHint` `worldContext` |
| `history.keyword-suggestions` | 1 | Integriert — Historische Stichwörter vorschlagen | Historische Stichwörter aus verschiedenen Bereichen vorschlagen. Die Auswahl des Autors wird zu eigenen Entwürfen und ändert die verbindlichen Festlegungen nicht direkt. | `userHint` `worldContext` |
| `character.generate` | 6 | Integriert · Vollständiger Figurenentwurf | Ein vollständiges Profil einer neuen Figur auf Grundlage der Welt und der vorhandenen Figuren entwerfen. | `projectName` `genres` `worldContext` `existingCharacters` `userHint` |
| `character.dimension` | 1 | Eingebaut – Charakterdimensionsergänzung | Ergänzt die Details einer bestimmten Dimension (Hintergrund/Charakter/Eigenschaften usw.) eines angegebenen Charakters mit etwa 200-400 Zeichen. | `characterName` `characterInfo` `worldContext` `dimension` |
| `outline.volume` | 8 | Integriert · Bandgliederung | Eine Bandgliederung für das ganze Buch aus Welt und Handlungskern erstellen. | `projectName` `genres` `targetWordCount` `worldContext` `storyCore` `characterContext` `worldRulesContext` `existingVolumesContext` `userHint` |
| `outline.chapter` | 1 | Integriert · Kapitelgliederung | Einen Band zu einer Gliederung mit 15-25 Kapiteln ausarbeiten. | `volumeTitle` `volumeSummary` `worldContext` `prevVolumeSummary` `characterContext` `worldRulesContext` `userHint` |
| `chapter.content` | 22 | Integriert \| Langer Fortsetzungsroman (Standard) | Kapitelgenerierung im allgemeinen Webroman-Stil für eine männliche Leserschaft, mit einstellbarem Grundton, Erzähltempo und Umfang. | `chapterTitle` `chapterSummary` `worldContext` `characters` `previousChapterEnding` `worldRulesContext` `userHint` |
| `chapter.continue` | 6 | Integriert \| Kapitel fortsetzen | Schreibe am Ende des vorhandenen Textes weiter und beachte die vom Autor gewünschte Länge und Endstelle. | `chapterSummary` `worldContext` `existingContent` `userHint` |
| `chapter.memory` | 1 | Integriert · Kontinuitätsgedächtnis des Kapitels | In einem Aufruf Zusammenfassung, Übergabe an das nächste Kapitel und Plan-Text-Abgleich extrahieren. Zitatpositionen ermittelt das System; Modellpositionen werden nicht übernommen. | `chapterTitle` `chapterPlan` `nextChapterPlan` `chapterText` |
| `chapter.polish` | 1 | Integriert · Text stilistisch überarbeiten | Überarbeite den Text nach den Vorgaben des Autors und bewahre seine ursprüngliche Bedeutung. | `instruction` `text` |
| `chapter.expand` | 1 | Integriert · Text erweitern | Reichere den Text mit Details, innerem Erleben und Umgebung an, ohne die Richtung der Handlung zu ändern. | `userHint` `text` |
| `chapter.condense` | 1 | Integriert · Text kürzen | Kürze einen Abschnitt unter Wahrung der Fakten, der Kausalität und der Positionen der Figuren. | `text` |
| `chapter.rewrite` | 1 | Integriert · Inhaltstreu umformulieren | Formuliere einen Abschnitt anders und bewahre dabei die Fakten der Geschichte und die Informationsgrenzen. | `text` |
| `chapter.check` | 1 | Integriert · Abschnitt prüfen | Prüfe einen Abschnitt auf belegbare Probleme. Gib ausschließlich einen Bericht und keinen Ersatztext aus. | `text` |
| `chapter.de-ai` | 1 | Eingebaut – KI-ähnliches Text umformulieren | Formuliert den stark KI-ähnlichen Text so um, dass er sich mehr nach einem echten Menschen liest. | `text` |
| `foreshadow.generate` | 2 | Integriert · Vorausdeutungen | 3-5 neue Vorausdeutungen aus Welt, Figuren und vorhandenen Vorbereitungen vorschlagen. | `projectName` `genres` `worldContext` `characters` `existingForeshadows` `hasNoForeshadows` |
| `geography.concept-map` | 1 | Eingebaut – Konzepte SVG-Karte | Erstellt eine SVG-Karte im Fantasy-Stil auf Basis der Ortsliste. | `overview` `locationList` |
| `geography.image-map-prompt` | 1 | Eingebauter – Kartenbild-Prompt | Generiert einen Prompt für die Erstellung einer Weltkarte mit Midjourney/DALL-E/SD. | `imageStyle` `projectName` `locationNames` `locationTypes` |
| `worldview.generate` | 0 | — | — | — |
| `worldview.worldbuilding` | 12 | Romangestalt – P05-A – Minimale Welt-Spezifikation der Narration | Weltanschauung · Weltanschauung · Minimale Welt-Spezifikation für die Narration. Mit bestehendem Template oder Workflow ausführen. | `story_core` `characters` `genre_promise` `research_boundary` `existing_world` `userHint` |
| `story.generate` | 6 | Integriert · Erzählkern erzeugen | Entwickle anhand der vorhandenen Welt und des Benutzerprompts einen Aspekt der Geschichte (Ein-Satz-Pitch, Konzept, Thema, zentraler Konflikt usw.). | `projectName` `genres` `dimension` `worldContext` `userHint` |
| `story.brief` | 1 | Romaninhalt-P00-A-Roman-Gründung: Kreativauftrag-Briefing und Lückendiagnostik | Gründung · Gründung · Roman-Gründung: Kreativauftrag-Briefing und Lückendiagnostik. Mit vorhandener Vorlage oder Workflow ausführen. | `raw_intent` `existing_materials` `explicit_constraints` `length_mode` `serialization_mode` `genre_candidates` `target_readers` `delivery_form` `userHint` |
| `story.ideation` | 1 | Novel Content - P01-A - Ideation Phase: Purification of Mixed Materials and Original Inspiration Cards | Ideation · Ideation · Ideation Phase: Purification of Mixed Materials and Original Inspiration Cards. Run with the existing template or workflow. | `materials` `author_direction` `userHint` |
| `story.positioning` | 1 | Romaninhalt - P02-A - Positionierungsphase: Genre, Leserverprechen und Differenzierung | Positionierung · Positionierung · Positionierungsphase: Genre, Leserverprechen und Differenzierung. Mit Vorlage oder Workflow ausführen. | `story_direction` `length_mode` `delivery_mode` `author_preferences` `candidate_genres` `userHint` |
| `story.core` | 5 | Romaninhalt-P03-A-Geschichtskern: Konzeptselektion und Prämisse-Stresstest | Geschichtskern · Geschichtskern · Geschichtskern: Konzeptselektion und Prämisse-Stresstest. Wird mit dem vorhandenen Template oder Workflow ausgeführt. | `creative_brief` `genre_promise` `candidate_ideas` `author_nonnegotiables` `userHint` |
| `story.packaging` | 5 | Romaneinhalt-P16-A-Buchtitel-Breite und Auswahl | Verpackung · Verpackung · Buchtitel-Breite und Auswahl. Mit einer bestehenden Vorlage oder einem Workflow ausführen. | `core` `genre` `tone` `avoid` `userHint` |
| `rules.generate` | 1 | Integriert \| Vorschläge für Schreibregeln | Schlägt passende Schreibregeln für Werktyp und Welt vor, etwa zu Stil, Perspektive, Ton und Verboten. | `projectName` `genres` `dimension` `worldContext` `storyCore` `userHint` |
| `research.method` | 7 | Romaninhalte - P04-A - Forschungsproblemstellung und Minimalrechercheplan | Recherchekartierung · Recherchekartierung · Forschungsproblemstellung und Minimalrechercheplan. Verwende vorhandene Vorlagen oder Workflows. | `story_core` `time_place` `key_scenes` `domains` `fictionalization` `existing_sources` `userHint` |
| `prompt.operations` | 5 | Romaninhalt-P17-A-Prompt-Executions-Rückblick und Abweichungsanalyse | Prompt-Verwaltung · Prompt-Verwaltung · Prompt-Executions-Rückblick und Abweichungsanalyse. Läuft mit vorhandener Vorlage oder Workflow. | `metadata` `input` `output` `accepted` `feedback` `userHint` |
| `detail.scene` | 1 | Integriert · Szenengliederung | Eine Kapitelgliederung in Szenen mit Figuren, Ort, Konflikt und Tempo aufteilen. | `chapterTitle` `chapterSummary` `worldContext` `characters` `previousChapterEnding` `userHint` |
| `detail.chapter-planning` | 5 | Romaninhalt – P10-A – Kapitauftrag | Kapitel- und Szenenplanung · Kapitel- und Szenenplanung · Kapitauftrag. Führen Sie mit bestehendem Template oder Workflow aus. | `volume_goal` `chapter_outline` `previous_actual` `next_plan` `states` `userHint` |
| `character.design` | 13 | Romaninhalt-P06-A-Kernfigurenstressmodell | Figuren · Figuren · Kernfigurenstressmodell. Mit Vorlage oder Workflow ausführen. | `story_core` `world_pressure` `character` `story_role` `userHint` |
| `outline.plot` | 22 | Romaninhalt-P07-A-Ziel—Motivation—Konflikte-Engine | Handlung · Handlung · Ziel—Motivation—Konflikte-Engine. Verwende vorhandene Vorlagen oder Workflows ausführen. | `story_core` `characters` `world_constraints` `length_mode` `userHint` |
| `outline.structure` | 1 | Romaninhalt-P08-A-Strukturphase: Auswahl des Strukturmodells und Wendepunkte des gesamten Buches | Struktur · Struktur · Strukturphase: Auswahl des Strukturmodells und Wendepunkte des gesamten Buches. Mit vorhandener Vorlage oder Arbeitsablauf ausführen. | `story_core` `character_arcs` `world_and_constraints` `genre_promise` `length_mode` `delivery_mode` `target_words` `known_ending` `userHint` |
| `outline.long-form` | 4 | Romane – P09L-A – Phasen und Bandarchitektur des Gesamtwerks | Architektur für lange Formate · Architektur für lange Formate · Phasen- und Bandarchitektur des Gesamtwerks. Läuft mit dem vorhandenen Template oder Workflow. | `story_core` `major_turns` `character_arcs` `plot_lines` `target_length` `written_progress` `userHint` |
| `outline.short-story` | 4 | Fiktionsinhalt-P09S-A-Design der Kernveränderung für Short Stories | Short Story-Architektur · Short Story-Architektur · Design der Kernveränderung für Short Stories. Führe mit vorhandener Vorlage oder Workflow aus. | `idea` `target_words` `emotion_or_insight` `rules` `userHint` |
| `outline.serialization` | 4 | Romaninhalt – P09R-A – Phasenweiser Leseertragsplan | Serialarchitektur · Serialarchitektur · Phasenweiser Leseertragsplan. Führen Sie mit bestehendem Template oder Workflow aus. | `outline` `genre_promise` `range` `parameters` `userHint` |
| `chapter.drafting` | 6 | Romangehalt-P11-A-Entwurf des ersten Kapitels | Fließtext · Fließtext · Entwurf des ersten Kapitels. Läuft mit bestehendem Template oder Workflow. | `brief` `core` `plan` `characters` `world` `style` `words` `userHint` |
| `chapter.continuity` | 6 | Romaninhalt-P12-A-Kapitelerinnerung und Endübergabe | Kontinuität · Kontinuität · Kapitelgedächtnis und Übergabe am Ende. Mit Vorlagen oder Workflows ausführen. | `title` `text` `previous` `userHint` |
| `chapter.line-editing` | 0 | — | — | — |
| `review.developmental` | 5 | Romaninhalt-P13-A-Entwicklungsdiganose des Gesamttextes | Makro-Revision · Makro-Revision · Entwicklungsdiganose des Gesamttextes. Wird mit bestehendem Template oder Workflow ausgeführt. | `brief` `promise` `outline` `manuscript` `questions` `userHint` |
| `review.line-editing` | 6 | Romaninhalt-P14-A-Szenenebene Diagnostik und gezielte Revision | Sprachrevision · Sprachrevision · Szenenebene Diagnostik und gezielte Revision. Ausführung über Vorlage oder Workflow. | `scene` `context` `goal` `allowed` `userHint` |
| `review.reader-validation` | 5 | Romaninhalt-P15-A-Blindlesepfad des ersten Kapitels | Leservalidierung · Leservalidierung · Blindlesepfad des ersten Kapitels. Mit bestehender Vorlage oder Workflow ausführen. | `reader` `chapter` `userHint` |
| `import.parse-character` | 1 | Eingebauter – Charakterdokument-Analyse | Extrahiert strukturierte Charakterdaten (JSON) aus dem von Nutzern hochgeladenen Charakterkonzeptdokument. | `rawDocument` |
| `import.parse-worldview` | 1 | Eingebauter – Weltkonzeptdokument-Analyse | Extrahiert strukturierte Felder (JSON) aus dem Weltkonzeptdokument. | `rawDocument` |
| `import.parse-outline` | 1 | Integriert – Outline-Dokumentanalyse | Strukturierte Band/Kapitel-Baum (JSON-Array) aus dem Outline-Dokument extrahieren. | `rawDocument` |
| `import.parse-all` | 1 | Integriert – Intelligente Unified-Analysis | Extrahieren Sie auf einmal aus einem beliebigen Dokument: Weltbasis, Geographie, Geschichte, Charaktere, Outline-Kapitel und Schreibtechniken. | `rawDocument` |
| `import.parse-chunk` | 1 | Built-in - Chunked parsing (large document pipeline) | For novels at the million-character level, split the source text into multiple chunks and extract world fundamentals, geography, history, characters, outline, and term candidates chunk by chunk. | `chunkIndex` `totalChunks` `knownContext` `codexCategoryCatalog` `rawDocument` |
| `import.merge-characters` | 1 | Eingebaut – Zusammenführung von Charakteren über Abschnitte hinweg | Prüfe die aus den Abschnitten exportierte Charakterliste und bestimme, welche Einträge die gleiche Person (Alias / Ehrentitel / Kosename) darstellen und zusammengeführt werden sollten. | `characterList` |
| `relation.extract` | 1 | Eingebaut – Charakterbeziehungs-Extraktion | Extrahiert automatisch die Beziehungen zwischen den Charakteren aus den Synopsis- und Kapitel-Textfragmenten. | `projectName` `characterList` `outlineSummary` `chapterContent` |
| `plot.character-driven` | 1 | Integriert \| Figurengetriebene Handlung | Entwickelt die Ereignisse zwischen dem Anfangs- und Zielzustand der Figuren als Band- und Kapitelgliederung. | `projectName` `genres` `worldContext` `storyCore` `existingOutline` `characterArcs` `userHint` `worldRulesContext` |
| `plot.character-revision` | 1 | Integriert \| Auswirkungen einer Figurenänderung | Analysiert Figurenänderungen während des Schreibens, unterscheidet geschriebene, Übergangs- und ungeschriebene Bereiche und liefert prüfbare Gliederungsänderungen. | `revisionContext` |
| `inspiration.reverse` | 1 | Integriert · Inspiration rückwärts entwickeln | Ideenfragmente des Nutzers zu einem Weltentwurf, Erzählkern und ersten Figuren ausarbeiten. | `projectName` `genres` `inspiration` `userHint` |
| `inspiration.reverse.multiworld` | 1 | Integriert · Inspiration für mehrere Welten entwickeln | Für Geschichten mit mehreren Welten: den ausdrücklich genannten Ideen folgen und Haupthandlung, Welten und Figuren entwickeln. | `projectName` `genres` `inspiration` `userHint` |
| `inspiration.prepare.organize` | 1 | Integriert · Ideenvorbereitung · Behutsam ordnen | Einen bearbeitbaren Vorbereitungsentwurf für das aktuelle Werk erstellen: Behutsam ordnen;Bestätigung durch den Autor erforderlich. | `inspiration` `userHint` |
| `inspiration.prepare.compare` | 1 | Integriert · Ideenvorbereitung · Richtungen vergleichen | Einen bearbeitbaren Vorbereitungsentwurf für das aktuelle Werk erstellen: Richtungen vergleichen;Bestätigung durch den Autor erforderlich. | `inspiration` `userHint` |
| `inspiration.prepare.deepen` | 1 | Integriert · Ideenvorbereitung · Einen Aspekt vertiefen | Einen bearbeitbaren Vorbereitungsentwurf für das aktuelle Werk erstellen: Einen Aspekt vertiefen;Bestätigung durch den Autor erforderlich. | `inspiration` `userHint` |
| `inspiration.prepare.position-open` | 1 | Integriert · Ideenvorbereitung · Kreative Positionierung · Richtung offen | Einen bearbeitbaren Vorbereitungsentwurf für das aktuelle Werk erstellen: Kreative Positionierung · Richtung offen;Bestätigung durch den Autor erforderlich. | `inspiration` `userHint` |
| `inspiration.prepare.position-defined` | 1 | Integriert · Ideenvorbereitung · Kreative Positionierung · Richtung festgelegt | Einen bearbeitbaren Vorbereitungsentwurf für das aktuelle Werk erstellen: Kreative Positionierung · Richtung festgelegt;Bestätigung durch den Autor erforderlich. | `inspiration` `userHint` |
| `world-group.suggest` | 1 | Integriert — Welten vorschlagen | Neue Weltengruppen aus der Erzählidee und vorhandenen Welten für Geschichten mit mehreren Reichen, regelgebundenen Instanzen oder Parallelwelten vorschlagen. | `projectName` `genres` `concept` `existingWorlds` `userHint` |
| `world-group.expand` | 1 | Integriert — Eine Welt ausarbeiten | Eine vorläufige Weltbeschreibung zu einer vollständigen Weltgestaltung ausarbeiten. | `worldName` `worldType` `draft` `otherWorlds` `storyCore` `userHint` |
| `inventory.extract` | 1 | Eingebaut – Inventar-Extraktion | Extrahiere aus dem Kapitteltext die Ereignisse des Erhaltens/Verbrauchs von Gegenständen für jede Figur und erstelle ein nach Charakteren organisiertes Inventar. | `knownItemNames` `characterNames` `chapterTitle` `chapterText` |
| `codex.extract` | 1 | Integriert — Welteinträge extrahieren | Einen vollständigen Weltenbau-Text in strukturierte Einträge der aktuellen Kategorie zur Bestätigung durch den Autor aufteilen. | `categoryName` `fieldSchema` `existingEntries` `supplementTags` `sourceText` `codex_mineral` `codex_herb` `codex_beast` `codex_race` `codex_faction` `codex_city` `codex_artifact` `codex_natStructure` `codex_natDimension` `codex_natTerrain` `codex_natWater` `codex_natClimate` `codex_humSociety` `codex_humPolitics` `codex_humEconomy` `codex_humCulture` `codex_humConflict` `codex_originPower` `codex_originDeity` `codex_custom` |
| `codex.enrich` | 1 | Integriert — Neue Welteinträge vorschlagen | Aus dem registrierten Welt-Canon neue Einträge für die aktuelle Kategorie vorschlagen. | `baselineContext` `worldContext` `authorRequest` `supplementTags` `codex_mineral` `codex_herb` `codex_beast` `codex_race` `codex_faction` `codex_city` `codex_artifact` `codex_natStructure` `codex_natDimension` `codex_natTerrain` `codex_natWater` `codex_natClimate` `codex_humSociety` `codex_humPolitics` `codex_humEconomy` `codex_humCulture` `codex_humConflict` `codex_originPower` `codex_originDeity` `codex_custom` |
| `location.extract` | 1 | Eingebaut – Extraktion wichtiger Orte | Extrahiere aus dem bereits verfassten Text die wiederkehrenden oder handlungstragenden Orte als Kandidaten für wichtige Schauplätze. | `existingEntries` `allowedTags` `sourceText` |
| `story-timeline.extract` | 1 | Eingebaute-Story-Zeitleinien-Extraktion | Extrahiere große Handlungsevents aus dem Kapiteltext und baue eine Zeitleinie des Storyverlaufs (unterschieden von der Weltgeschichte im Hintergrund). | `chapterTitle` `chapterText` |
| `scene.verify` | 1 | Eingebaut-Szene-Verifikation | Der Benutzer beschreibt die aktuelle Szene, die KI liefert Details, die zum Hintergrund passen, Warnungen vor zeitlicher Fehlzuordnung und Ideen für die Handlung, basierend auf dem Worldbuilding, der historischen Zeitleinie und den Weltregeln. | `worldContext` `historyContext` `worldRulesContext` `scene` `sceneEra` `sceneLocation` `research_scene_empty` `research_scene_sources` `research_plan_empty` `research_plan_sources` `research_sources_empty` `research_sources_sources` |
| `history.consult` | 1 | Integriert — Agent für historische Recherche | Ein kritischer, kooperativer Recherche-Agent für historische Einträge. Erfindet keine Details zur Bestätigung falscher Annahmen und respektiert erklärte künstlerische Änderungen und alternative Geschichte. | `itemMeta` `finalText` `conceptNote` `consultPrompt` `worldContext` |
| `history.storm` | 1 | Integriert — Agent für Ideenfindung | Entwickelt verwendbares Schreibmaterial aus einem historischen Eintrag und der gewählten Richtung des Autors unter Wahrung erklärter künstlerischer Änderungen. | `itemMeta` `finalText` `conceptNote` `stormPrompt` `worldContext` |
| `style.learn` | 1 | Eingebaut - Stilanalyse | Zusammenfassung des persönlichen Schreibstilprofils aus den finalisierten oder redigierten Kapiteln des Nutzers zur Referenz für die Generierung nachfolgender Kapitel. | `sampleCount` `sampleWords` `samples` `revisionPairs` `calibrationFeedback` `userHint` |
| `style.calibrate` | 1 | Eingebaut - Stilkalibrierung | Schr...  | `profile` `revisionPairs` `calibrationFeedback` `sourceText` |

## 2. Liste der Kontextquellen (CONTEXT_SOURCES · Was die KI liest)

Kontextquellen: 182. assembleContext({ sourceKeys }) stellt sie anhand ihrer Schlüssel zusammen.

| key | Bezeichnung | Geltungsbereich | Ebene | Budget (Token) |
|---|---|---|---|---|
| `workCoverMetadataV1` | Titelbildmetadaten des Werks | project | L0 | 4000 |
| `workCoverBriefV1` | Titelbild-Briefing | project | L0 | 12000 |
| `workCoverSelectedTextV1` | Vom Autor ausgewählte Titeldokumentfragment | project | L0 | 12000 |
| `extensionRecords` | Eingefrorene Plugin-Aufgaben und zugehörige Aufzeichnungen | project | L0 | 24000 |
| `shortNovel.production` | Bestätigter Produktionsvertrag für Kurzromane | project | L0 | 8000 |
| `shortNovel.manuscript` | Aktuelle Struktur und Textkörper des Kurzromans | project | L0 | 64000 |
| `worldRelease` | Eingefrorene Weltversionsressourcen | manual | L0 | 100000 |
| `ttrpgRuntime` | Offizielle TTRPG-Keeper-Laufzeitperspektive | runtime | L0 | 10000 |
| `ttrpgOpenVoiceText` | Exakte Zeilen für offenes TTRPG-Voice-Over reserviert | runtime | L0 | 8000 |
| `ttrpgOpenAuthority` | Erlaubnisse und mechanischer Zustand der offenen TTRPG-Charaktere | runtime | L0 | 10000 |
| `ttrpgOpenKnowledge` | Aktuelles Wissen des offenen TTRPG-Charakters | runtime | L0 | 10000 |
| `ttrpgOpenCommonIdentities` | Gemeinsame aktuelle Gruppenidentitäten und ursprüngliche Zuverlässigkeit für offene TTRPG-Charaktere | runtime | L0 | 6000 |
| `ttrpgOpenLearnedIdentities` | Identifizierte Identitäten und ursprüngliche Zuverlässigkeit von offenen TTRPG-Charakteren | runtime | L0 | 6000 |
| `ttrpgOpenOracleHistory` | Lesbare Orakelverlaufshistorie für den offenen TTRPG-Charakter | runtime | L0 | 6000 |
| `ttrpgOpenFacts` | Lesbare narrativ-sitzungsspezifische Fakten für den offenen TTRPG-Charakter | runtime | L0 | 10000 |
| `ttrpgOpenKpInput` | Offene TTRPG-gemeinsame Siedlungserzählungseingabe öffnen | runtime | L0 | 16000 |
| `ttrpgOpenGmOracleInput` | Offene TTRPG-beschränkte GM-Orakel-Interpretationseingabe öffnen | runtime | L0 | 16000 |
| `ttrpgOpenActorContext` | Offene TTRPG-Charakterkontexte und gespeicherte Erzählungen öffnen | runtime | L0 | 16000 |
| `ttrpgOpenPartyContext` | Offene TTRPG-gemeinsame Erzählkontexte und gespeicherte Erzählungen öffnen | runtime | L0 | 16000 |
| `ttrpgOpenGmContext` | Offene TTRPG-GM-Assistenten-Kontexte und gespeicherte Erzählungen öffnen | runtime | L0 | 16000 |
| `ttrpgOpenMemory` | Erinnerung für aktive offene TTRPG-Charaktere freigegeben | runtime | L0 | 8000 |
| `ttrpgOpenPartyMemory` | Offene TTRPG-Erinnerung, die der gesamten Truppe sichtbar ist | runtime | L0 | 8000 |
| `ttrpgOpenBriefInput` | Gemeinsame Truppen-Info für offene TTRPG-Phasenprüfungen | runtime | L0 | 16000 |
| `ttrpgOpenSituationInput` | Modell-GM-Materialien für unabhängige offene TTRPG-Situationserzeugung | runtime | L0 | 16000 |
| `ttrpgOpenPublicSituationInput` | Schnittpunkt der Spielerdaten für gemeinsame offene TTRPG-Situationen | runtime | L0 | 16000 |
| `ttrpgOpenEntityInput` | Materialien für Entity-Vorschläge im Rahmen der ursprünglichen offenen TTRPG-Anfrage | runtime | L0 | 16000 |
| `ttrpgOpenCommonOracleInput` | Schnittpunkt der Spielerdaten für gemeinsame offene TTRPG-Orakelfakten | runtime | L0 | 16000 |
| `ttrpgPrivateGuidance` | Offizielle TTRPG-Einzelcharakter-Privatberatung | runtime | L0 | 8000 |
| `ttrpgDirector` | Offizielle TTRPG-AI-Keep-Beschlüsse und eingefrorene Offenbarungsbedingungen | runtime | L0 | 12000 |
| `ttrpgPublicNarration` | Offizielle TTRPG-autorisierte öffentliche Erzählungsmaterialien | runtime | L0 | 10000 |
| `ttrpgNpcRuntime` | Offizielle TTRPG-NPC-unabhängige Wissensperspektive | runtime | L0 | 10000 |
| `ttrpgPlayerRuntime` | Offizielle TTRPG-Einzelcharakter-Spieler-Runtime-Perspektive | runtime | L0 | 10000 |
| `ttrpg.open.authoring-design` | Exakte offene TTRPG-Autoring-Entwürfe und eingefrorene Quellen | project | L0 | 24000 |
| `ai-town.authoring` | AI Town-Autoring-Plan und Beratung | project | L0 | 16000 |
| `avg.authoring` | AVG-Autoring-Plan und Beratung | project | L0 | 16000 |
| `chat.runtime-visuals` | Visuelle Grundlage für eingereichte Ereignisse im Charakter-Chat | project | L0 | 12000 |
| `chat.authoring` | Charakter-Chat-Autoring-Plan und Beratung | project | L0 | 16000 |
| `chat.consultation` | Aktueller Charakter-Chat-Plan und ausgewählte Belege | project | L0 | 20000 |
| `chat.source-review` | Ursprüngliches Quellenmaterial, das vom Charakter-Chat-Autor ausgewählt wurde | project | L0 | 20000 |
| `chat.source-units` | Vollständiger Originaltext für Charakter-Chat-Fakten, die noch zu strukturieren sind | project | L0 | 20000 |
| `chat.source-units-review` | Charakter-Chat-Faktkandidaten und Review des vollständigen Originaltexts | project | L0 | 20000 |
| `chat.source-unit-confirmation` | Review der Bestätigung von Charakter-Chat-Fakten und Autorität | project | L0 | 20000 |
| `product-production.brief` | Autorisierter upstream Produkt-Produktions-Brief | project | L0 | 8000 |
| `product-production.avg-task-inputs` | Exakte AVG-Aufgabenanforderungen und Abhängigkeitsnachweise | project | L0 | 20000 |
| `product-production.avg-sound-planning-inputs` | AVG-Soundnutzung und eingefrorener Quell-Schlusssatz | project | L0 | 24000 |
| `product-production.avg-visual-planning-inputs` | AVG-Profivisualnutzung und bestätigte Richtung | project | L0 | 24000 |
| `product-production.avg-visual-planning-inputs-v5` | AVG-neue Referenzstrategie, öffentliche Nutzung und bestätigte Richtung | project | L0 | 24000 |
| `product-production.ttrpg-open-task-brief` | Open TTRPG V3-ursprünglicher autorisierter Aufgabenplan-Projektion | project | L0 | 100000 |
| `product-production.ttrpg-open-media-inputs` | Übernommene Open TTRPG-Medienschlitten und Identitätsanker | project | L0 | 16000 |
| `product-production.artifact-inputs` | Upstream Produkt-Produktionsaufgabe-Abhängigkeiten | project | L1 | 24000 |
| `product-production.chat-opening-review-inputs` | Charakter-Chat-Eröffnungsprüfungsquellen und Zitationsverzeichnis | project | L1 | 24000 |
| `product-production.adventure-scene-script-inputs` | Text-Abenteuer-Einzelszene-Skription Projektion | project | L0 | 15100 |
| `product-production.adventure-dialogue-inputs` | Text-Abenteuer-unabhängige Dialogprüfung Projektion | project | L0 | 12500 |
| `product-production.adventure-visual-direction-inputs` | Text-Abenteuer-Kunstrichtung und Volltext-Prüfung Projektion | project | L0 | 52000 |
| `product-production.adventure-visual-quality-inputs` | Text-Abenteuer-unabhängige Bildprüfung Projektion | project | L0 | 12500 |
| `product-production.adventure-quality-inputs` | Text-Abenteuer-Zonen-Erzählungsqualität Prüfung Projektion | project | L0 | 40000 |
| `product-production.adventure-playtest-inputs` | Text-Abenteuer-Playtest-Direktor-Acceptance-Evidenz Projektion | project | L0 | 8500 |
| `product-production.adventure-repair-feedback` | Text-Abenteuer-vorige Runde Qualitätsreparatur-Feedback | project | L0 | 6000 |
| `text-open-world.source-pin` | Text-Open-World eingefrorene Quellen und aktuelle Leseeinheiten | project | L0 | 100000 |
| `text-open-world.creator-edit-target` | Text-Open-World Creator-Artefakt-Bearbeitungsziel | project | L0 | 100000 |
| `text-open-world.experience-input` | Text-Open-World Autor-ermächtigtes Erlebnisdesign-Eingabe | project | L0 | 100000 |
| `text-open-world.gameplay-ruleset-input` | Text-Open-World bestätigtes Erlebnis und Gameplay-Ruleset-Eingabe | project | L0 | 40000 |
| `text-open-world.presentation-profile-input` | Text-Open-World Interface-Präsentation und Text-Fallback-Eingabe | project | L0 | 40000 |
| `text-open-world.player-build-input` | Text-Open-World bestätigter Protagonist und Gameplay-Build-Eingabe | project | L0 | 40000 |
| `text-open-world.story-architecture-input` | Text-Open-World globale Erzählarchitektur-Eingabe | project | L0 | 100000 |
| `text-open-world.region-skeleton-input` | Text-Open-World Quellen und Erzählraumskelett-Eingabe | project | L0 | 100000 |
| `text-open-world.mainline-input` | Text-Open-World strikte sequentielle Hauptline-Produktions-Eingabe | project | L0 | 100000 |
| `text-open-world.significant-threads-input` | Text-Open-World bedeutende Erzählstrang-Produktions-Eingabe | project | L0 | 100000 |
| `text-open-world.region-narrative-packs-input` | Text-Open-World Regions-Erzählung-Ökosystem-Produktions-Eingabe | project | L0 | 100000 |
| `text-open-world.quest-skeletons-input` | Text-Open-World Quest-Skelette und Inhaltsanforderungen-Produktions-Eingabe | project | L0 | 100000 |
| `text-open-world.progression-catalogs-input` | Text-Open-World Fortschritts- und Skill-Kataloge-Produktions-Eingabe | project | L0 | 80000 |
| `text-open-world.encounter-catalog-input` | Text-Open-World Gegner- und Begegnung-Katalog-Produktions-Eingabe | project | L0 | 100000 |
| `text-open-world.item-reward-catalog-input` | Text-Open-World Item- und Belohnung-Katalog-Produktions-Eingabe | project | L0 | 100000 |
| `text-open-world.crafting-economy-input` | Text-Open-World Crafting- und Wirtschafts-Katalog-Produktions-Eingabe | project | L0 | 100000 |
| `text-open-world.npc-runtime-input` | Text-Open-World NPC-Runtime-Regeln-Katalog-Produktions-Eingabe | project | L0 | 100000 |
| `text-open-world.map-interaction-input` | Text-Open-World Karten-Interaktion-Katalog-Produktions-Eingabe | project | L0 | 100000 |
| `text-open-world.quest-finalize-input` | Text-Open-World Quest-Abschluss und Regionsrichtung-Produktions-Eingabe | project | L0 | 180000 |
| `text-open-world.scene-scripts-input` | Text-Open-World Szenenskripte und drei Interaktionsbindungen-Produktions-Eingabe | project | L0 | 220000 |
| `text-open-world.system-finalize-input` | Text-Open-World Systemkonfiguration, Medienslots und Inhaltsbudget-Abschluss-Eingabe | project | L0 | 180000 |
| `text-open-world.balance-review-input` | Eingabe für die Ausgewogenheitsprüfung der offenen Textwelt | project | L0 | 120000 |
| `text-open-world.semantic-review-input` | Eingabe für die semantische Überprüfung der offenen Textwelt | project | L0 | 220000 |
| `product-production.quality-feedback` | Qualitätsrückmeldung der vorgelagerten Produktproduktion | project | L1 | 6000 |
| `product-production.repair-feedback` | Fehlgeschlagene Entwürfe und Validierungshinweise der aktuellen Produktion | project | L1 | 12000 |
| `product-production.evolution-base` | Kontinuierliche Evolutionsbasis des Spiels | project | L0 | 12000 |
| `adaptation.sourceManifest` | Adaptierungsquellen-Manifest | project | L0 | 6000 |
| `adaptation.sourceContent` | Adaptierungsquelldokument | project | L0 | 24000 |
| `adaptation.currentBrief` | Bestätigtes Adaptierungs-Briefing | project | L0 | 4000 |
| `adaptation.currentPlan` | Bestätigter Adaptierungsplan | project | L0 | 6000 |
| `adaptation.sourceFacts` | Bestätigte Adaptierungsquellenfakten und Kausalitätsgraph | project | L0 | 10000 |
| `adaptation.decisions` | Bestätigte Adaptierungsentscheidungen | project | L0 | 8000 |
| `screenplay.currentScenes` | Aktuelle Drehbuchszene | project | L0 | 16000 |
| `screenplay.beats` | Bestätigtes Drehbuch-Beat-Blatt | project | L0 | 12000 |
| `screenplay.sceneCards` | Bestätigte Drehbuch-Szenenkarten | project | L0 | 16000 |
| `screenplay.reviewIssues` | Offene Drehbuch-Überprüfungsthemas | project | L0 | 10000 |
| `comic.visualBible` | Comics Visual Bible und visuelle Einträge | project | L0 | 12000 |
| `comic.scriptBeats` | Bestätigte Comic-Skript-Beats | project | L0 | 12000 |
| `comic.pagePlans` | Bestätigte Comic-Seitenlayouts und -rhythmus | project | L0 | 14000 |
| `comic.selectedMedia` | Ausgewählte Comic-Mediennachweise | project | L0 | 12000 |
| `comic.reviewIssues` | Offene Comic-Überprüfungsthemas | project | L0 | 10000 |
| `comic.currentPages` | Aktuelle Comic-Seiten | project | L0 | 20000 |
| `motionDrama.production` | Materialien zur Live-Action-Dramaserie und aktueller Episodenproduktionsstatus | project | L0 | 32000 |
| `adventureRuntime` | Spielperspektive des Text-Abenteuers | runtime | L0 | 8000 |
| `textOpenWorldEvolutionRuntime` | Spielperspektive der internen Zustandsentwicklung der offenen Textwelt | runtime | L0 | 8000 |
| `openWorldRuntime` | Spielperspektive der offenen Textwelt | runtime | L0 | 8000 |
| `chatActionRevision` | Eingeschränkte Quellrevision für fehlerhafte Antworten | runtime | L0 | 6000 |
| `chatMemoryReview` | Speichertext und tatsächliche gemeinsame Quellen | runtime | L0 | 20000 |
| `chatActionCandidate` | Kandidat für dauerhafte Aktion, wartet auf Überprüfung | runtime | L0 | 8000 |
| `chatSituationCandidate` | Kandidat für dauerhafte Situation, wartet auf Überprüfung | runtime | L0 | 8000 |
| `chatSituationRuntime` | Perspektive der Koordinierung der Charakter-Chat-Situation | runtime | L0 | 12000 |
| `interactionRuntime` | Einzelne Perspektive der Charakterinteraktion | runtime | L0 | 8000 |
| `aiTownRuntime` | Einzelne Perspektive eines Bewohners der KI-Gemeinde im Epilog | runtime | L0 | 8000 |
| `aiTownDirectorRuntime` | Öffentliche Laufzeitperspektive des Direktors der KI-Gemeinde im Epilog | runtime | L0 | 10000 |
| `productRuntime` | Gefrorener Laufzeitzustand | runtime | L0 | 8000 |
| `workStatus` | Werküberblick | project | L2 | 1200 |
| `worldGroups` | Verzeichnis der Weltgruppen | project | L2 | 1500 |
| `outlineTree` | Gliederungsbaum | world | L2 | 6000 |
| `searchResults` | Suchergebnisse im Projekt | world | L2 | 2200 |
| `workAuthoringIntent` | Vom Autor bestätigte Werkabsicht und Stil | project | L0 | 6000 |
| `ragSelection` | Vom Autor ausgewählte Materialfelder | manual | L0 | 100000 |
| `manualText` | Vom Autor vorgegebener Inhalt | manual | L0 | Den vollständigen Text gemäß dem Aufgabenbudget liefern (Referenz der alten Zusammenstellung; die vollständige V2-Erfassung kürzt damit keinen Quelltext). |
| `longformDraftPredecessors` | Kapitel-Outline des ersten Entwurfs der langen Erzählung dieser Runde und vorheriges Kapitel | manual | L0 | Vollständige Ausgangsbasis der Aufgabe |
| `documentImportCodexCategories` | Katalog der registrierten Eintragskategorien für Dokumentimport | world | L0 | 8000 |
| `codexExtractionProgressV2` | Verifizierte Entwurfsfortschritte desselben Extraktionslaufs (Nicht-Canon) | project | L0 | 8000 (Referenz für die frühere Zusammenführung; die vollständige Erfassung in V2 kürzt den Originaltext nicht auf dieser Grundlage) |
| `codexExtractionBaseline` | Zielkategorien und bestehende geschlossene Menge der Codex-Einträge | world | L0 | 8000 (Referenz für die frühere Zusammenführung; die vollständige Erfassung in V2 kürzt den Originaltext nicht auf dieser Grundlage) |
| `historyAgentBaseline` | Formelle Eingabegrundlage des Geschichts-Agenten | world | L0 | 12000 |
| `referenceAnalysisPrivateChunk` | Bestätigter lokaler Quellchunk der Referenzanalyse | project | L0 | Vollständige Ausgangsbasis der Aufgabe |
| `referenceDerivedBaseline` | Formale Eingabebasise des aus der Referenzanalyse abgeleiteten Agents | project | L0 | Vollständige Ausgangsbasis der Aufgabe |
| `styleLearningBaseline` | Formale Eingabebasise des Stillerlernens | project | L0 | 28000 |
| `priorOutlineCandidate` | Kandidat für den Gliederungsentwurf eines vorherigen Bandkapitels im selben Batch | runtime | L1 | 2400 |
| `chapterContent` | Kapiteltext | chapter | L0 | 100000 |
| `cultivationProgressExtractionBaseline` | Charaktere, System-DAG und bestehende geschlossene Menge von Ereignissen des Kultivierungsfortschritts | chapter | L0 | 30000 |
| `contextMemo` | Kontextschnappschuss | project | L3 | 1500 |
| `chapterOutline` | Gliederung des aktuellen Kapitels | node | L1 | 800 |
| `adjacentChapterOutlines` | Gliederungen benachbarter Kapitel | node | L1 | 1000 |
| `existingVolumeOutlines` | Vorhandene Bandgliederungen | project | L1 | 2400 |
| `outlineSummaries` | Plantitel und Zusammenfassungen (Analyse) | project | L2 | 6000 |
| `writtenChapters` | Geschriebener Kapiteltext (Analyseausschnitte) | project | L2 | 8000 |
| `writtenChapterProgress` | Fortschritt des geschriebenen Textes in diesem Band | node | L1 | 3000 |
| `currentFacts` | Aktuell gültige Fakten (Registerprojektion) | chapter | L1 | 2000 |
| `canonAssertions` | Weltverfassung (bestätigte Aussagen zur Welt) | world | L1 | 8000 |
| `constitutionScanSources` | Geschlossene Menge der Quelldaten für die Weltverfassungsscan | project | L0 | 30000 |
| `characterKnowledge` | Wissensgrenzen der Figuren (Projektion des Wissensregisters) | chapter | L1 | 1600 |
| `retrievedPassages` | Relevante frühere Textstellen | chapter | L2 | 2500 |
| `consistencyReport` | Konsistenzbericht | chapter | L1 | 1800 |
| `consistencyDossier` | Langfristiges Konsistenzdossier | chapter | L1 | 6000 |
| `detailedOutline` | Detaillierte Kapitelgliederung (Szenenaufteilung) | node | L1 | 1500 |
| `previousChapterEnding` | Originaltextende des direkten narrativen Vorgängers | manual | L1 | 1800 |
| `chapterContinuityHandoff` | Kontinuitätsübergabe des direkten narrativen Vorgängers | chapter | L1 | 1600 |
| `previousPlanReconciliation` | Abgleich von Plan und Text des vorigen Kapitels | chapter | L1 | 1400 |
| `recentChapterSummaries` | Jüngste verifizierte Zusammenfassungen der aktuellen Welt | chapter | L1 | 2200 |
| `worldviewFieldBaselineV2` | Vollständige Weltebasis V2 für ein einzelnes Feld | world | L0 | Vollständige Aufgabenbasis (Referenz für Legacy-Assembly; V2-Vollständige Erfassung kürzt den Quelltext nicht anhand dieser) (nur explizite Aufgabenwahl) |
| `worldviewFieldContextV2` | Vollständige formale Einschränkungsquellen V2 für ein einzelnes Feld | project | L0 | Vollständige Aufgabenbasis (Referenz für Legacy-Assembly; V2-Vollständige Erfassung kürzt den Quelltext nicht anhand dieser) (nur explizite Aufgabenwahl) |
| `worldview` | Weltanschauung | world | L2 | 8000 |
| `geography` | Geografie | world | L2 | 3000 |
| `storyCore` | Geschichtskern | project | L1 | 4000 |
| `activeNarrativeBlueprint` | Aktuell gewählter Erzählplan | project | L1 | 5000 |
| `characterDrivenPlan` | Charakterorientierter Plan | project | L1 | 5000 |
| `powerSystem` | Kraftregeln und Entwicklungspfade | world | L2 | 4000 |
| `codex` | Codex | world | L2 | 6000 |
| `characters` | Charakterbögen | world | L2 | 8000 |
| `targetCharacter` | Vollständiges Profil der Zielfigur | world | L0 | 8000 |
| `creativeRules` | Kreative Regeln | project | L1 | 1000 |
| `worldRules` | Regeln zu Realitätsbezügen und Fiktion | world | L1 | 1200 |
| `historical` | Historischer Zeitstrahl | world | L2 | 1800 |
| `locations` | Wichtige Schauplätze | project | L2 | 1200 |
| `foreshadows` | Stand der Vorausdeutungen | chapter | L2 | 1200 |
| `foreshadowSuggestionBaseline` | Baseline für Foreshadowing-Vorschläge | project | L0 | 8000 |
| `storyArcs` | Geschichtsbögen | project | L2 | 1500 |
| `storylineProgress` | Vom Autor bestätigter Fortschritt und Überschneidungen der Handlungsstränge | project | L1 | 1400 |
| `cultivationProgress` | Vom Autor bestätigter Entwicklungsfortschritt im Text | world | L1 | 1000 |
| `emotionBeats` | Emotionaler Erzählschritt | chapter | L1 | 1000 |
| `stateCards` | Zustandskarte | project | L2 | 1800 |
| `itemLedger` | Gegenstandsregister | project | L2 | 2400 |
| `heldItems` | Aktuell besessene Gegenstände | chapter | L1 | 1000 |
| `storyTimeline` | Geschichtszeitleiste | project | L2 | 2600 |
| `storyTimelineTarget` | Zielereignis der Handlungszeitlinie | project | L1 | 600 |
| `characterRelations` | Charakterbeziehungen | project | L2 | 2200 |
| `references` | Referenzttechniken | project | L3 | Lektüre anhand der Kapazität der Anfrage auswählen |
| `userStyleProfile` | Mein Schreibstil | project | L2 | 1800 |
| `inspirationWorkspace` | Arbeitsbereich für schrittweise Ideenentwicklung | project | L0 | 11000 |
| `characterFacts` | Bestätigte Fakten zu dieser Figur | project | L1 | 1500 |
| `characterPassages` | Diese Figur im Text | project | L1 | 2500 |

> Der bestehende Zusammenstellungsprozess bemisst das Budget nach Vollständigkeit und Stufe der Quellen. Ein V2-Host, der fullCapture deklariert, erfasst und behält den Originaltext vollständig und wählt anschließend anhand der tatsächlichen, vollständigen Anfrage aus, was übermittelt wird. Diese Deklaration erweitert die Leseberechtigungen für owner, Quellen oder Originaltext nicht. Vollständige Produktquellen mit der Kennzeichnung „Nur bei expliziter Auswahl durch eine Aufgabe“ werden bei der Standardauswahl nicht berücksichtigt und müssen von einer registrierten Aufgabe ausdrücklich ausgewählt werden.

## 3. Felder, die die KI beschreiben kann (FIELD_REGISTRY · Was adopt schreibt)

Die KI-Ausgabe darf nur die hier registrierten Standardfelder vorschlagen. Reguläre Rückschreibvorgänge laufen über `adopt({ target, data })`; für Felder, die mit einer Domänenrichtlinie gekennzeichnet sind, muss die zugehörige Erweiterung die Bestätigung, die Referenzen und die Quelle per CAS prüfen. Der Nachweis der narrativen Bestätigung ist ein Systemfeld; das Modell darf ihn weder ausstellen noch in verschachtelten Daten bereitstellen.

| Zieltabelle | Beschreibbare Felder |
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

### Domänenspezifische Erweiterungen zum Zurückschreiben (kein zweiter allgemeiner adopt-Mechanismus)

| ID | Zieltabelle | Register der Domänenrichtlinien | Einziger Einstiegspunkt | Datum der erneuten Prüfung |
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

## IV. KI-Aufrufstellen (category der Verbrauchsstatistik · Auslösestelle)

category-Werte: 26.
Nicht kategorisierte Aufrufe: 1. Aufrufe mit dynamischer Kategorie: 52.

| Kategorie | Auslösende Datei |
|---|---|
| `agent.orchestrator` | `src/lib/agent/orchestrator.ts:1076` |
| `agent.orchestrator.replan` | `src/lib/agent/orchestrator.ts:1196` |
| `agent.readonly` | `src/lib/agent/client-adapter.ts:125` |
| `authoring.ttrpg-campaign` | `src/lib/ttrpg/campaign-proposal-harness.ts:450` |
| `canon.narrative.extract` | `src/lib/agent/run/narrative-annotation-durable.ts:238` |
| `canon.setting.extract` | `src/lib/agent/run/constitution-extraction-durable.ts:558` |
| `chapter.content` | `src/lib/generation/chapter-generation-node.ts:45`<br/>`src/lib/generation/chapter-generation-node.ts:48` |
| `chapter.continue` | `src/lib/generation/chapter-generation-node.ts:46`<br/>`src/lib/generation/chapter-generation-node.ts:49` |
| `chapter.deai` | `src/components/editor/ChapterEditor.tsx:2008` |
| `chapter.expand` | `src/components/editor/ChapterEditor.tsx:1984` |
| `chapter.polish` | `src/components/editor/ChapterEditor.tsx:1973` |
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

### Dynamische category-Aufrufe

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
- `src/lib/agent/prose-copilot.ts:1123 · chat`
- `src/lib/agent/prose-copilot.ts:857 · chat`
- `src/lib/agent/run/character-relationship-durable.ts:368 · chat`
- `src/lib/agent/run/codex-extraction-durable.ts:874 · chat`
- `src/lib/agent/run/cultivation-progress-extraction-durable.ts:639 · chat`
- `src/lib/agent/run/emotion-beat-durable.ts:513 · chat`
- `src/lib/agent/run/foreshadow-suggestions-durable.ts:625 · chat`
- `src/lib/agent/run/history-agent-durable.ts:690 · chat`
- `src/lib/agent/run/inventory-extraction-durable.ts:1023 · chat`
- `src/lib/agent/run/reference-derived-durable.ts:726 · chat`
- `src/lib/agent/run/short-novel-durable.ts:312 · chat`
- `src/lib/agent/run/story-timeline-extraction-durable.ts:831 · chat`
- `src/lib/agent/run/world-group-authority.ts:43 · chat`
- `src/lib/agent/run/world-map-config-durable.ts:533 · chat`
- `src/lib/agent/story-arc-copilot.ts:1744 · chat`
- `src/lib/agent/story-core-copilot.ts:630 · chat`
- `src/lib/agent/worldview-field-copilot.ts:1032 · chat`
- `src/lib/ai-town/director-harness.ts:327 · chat`
- `src/lib/character-interaction/harness.ts:922 · chat`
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

### Nicht klassifizierte Aufrufe (müssen korrigiert werden)

- `src/lib/agent/story-arc-copilot.ts:1699 · chat`

## 5. Formeller KI-Einstiegspunkt (FormalAIEntryBindingV1)

Bindungen auf Vorgangsebene: 91. Zur Laufzeit werden category und Skill anhand der entryId geprüft. Der Vertrag bestimmt die Berechtigungen für die Übernahme. Das explizite outputModality=audio/image wählt den eingefrorenen Audio-Executor beziehungsweise den temporären Executor für die Bildvorschau. Texteinstiege lassen das Feld ohne Standardwert.

| entryId | Skill | category | Grenze | Kandidat | Übernahmeziel | Aufrufer |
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
| `world.map.paint-preview` | `world-origin.map-config` | `geography.world-map-paint` | auxiliary / authoring-draft / image | `map-paint-image-preview` | Verboten | `src/lib/world-map/atlas/paint-preview.ts` |
| `work-cover.image.generate` | `inspiration.work-cover-image-v1` | `work-cover.image.generate` | formal / durable-run / image | `storyforge.work-cover.image-candidate@1` | `works` | `src/lib/work-cover/run.ts` |
| `node.worldview.field` | `world-origin.worldview-field` | `worldview.dimension` | formal / durable-run | `node-worldview-field-candidate` | `worldviews` | `src/lib/node-authoring/field-producer.ts` |
| `node.story-core.field` | `world-origin.story-core` | `story.core` | formal / durable-run | `node-story-core-field-candidate` | `storyCores` | `src/lib/node-authoring/field-producer.ts` |
| `chat.source-unit-confirmation` | `chat.source-unit-confirmation.v1` | `authoring.chat-source-unit-confirmation` | formal / durable-run | `chat-source-unit-confirmation` | `chatAuthoringDrafts` | `src/lib/character-interaction/source-unit-confirmation-harness.ts` |
| `chat.source-units` | `chat.source-units.v1` | `authoring.chat-source-units` | formal / durable-run | `chat-source-units` | Verboten | `src/lib/character-interaction/source-units-harness.ts` |
| `chat.source-units-review` | `chat.source-units-review.v1` | `authoring.chat-source-units-review` | formal / durable-run | `chat-source-units-review` | Verboten | `src/lib/character-interaction/source-units-harness.ts` |
| `chat.consultation` | `chat.consult.v2` | `authoring.chat-consultation` | formal / durable-run | `chat-plan` | `chatAuthoringDrafts` | `src/lib/character-interaction/consultation-harness.ts` |
| `chat.role-profile` | `chat.role-profile.v1` | `authoring.chat-role-profile` | formal / durable-run | `chat-role-profile` | `chatAuthoringDrafts` | `src/lib/character-interaction/role-profile-harness.ts` |
| `chat.source-review` | `chat.source-review.v1` | `authoring.chat-source-review` | formal / durable-run | `chat-source-review-suggestions` | Verboten | `src/lib/character-interaction/source-review-harness.ts` |
| `ttrpg.open.authoring-design` | `ttrpg.open.authoring-design.v1` | `authoring.ttrpg-open-design` | formal / durable-run | `ttrpg-open-authoring-design-creative-artifact` | `ttrpgAuthoringDrafts` | `src/lib/ttrpg/open-authoring-design-harness.ts` |
| `ttrpg.open.authoring-design.full` | `ttrpg.open.authoring-design.full.v1` | `authoring.ttrpg-open-design` | formal / durable-run | `ttrpg-open-authoring-design-creative-artifact` | `ttrpgAuthoringDrafts` | `src/lib/ttrpg/open-authoring-design-harness.ts` |
| `ttrpg.open.common-oracle-interpret` | `prose.ttrpg-open-common-oracle-interpret` | `runtime.ttrpg-open.common-oracle-interpret` | formal / product-runtime | `storyforge.ttrpg-open-common-oracle-candidate` | Verboten | `src/lib/ttrpg/open-intent-harness.ts` |
| `ttrpg.open.oracle-interpret` | `prose.ttrpg-open-oracle-interpret` | `runtime.ttrpg-open.oracle-interpret` | formal / product-runtime | `storyforge.ttrpg-open-oracle-candidate` | Verboten | `src/lib/ttrpg/open-intent-harness.ts` |
| `ttrpg.open.fact-normalize` | `prose.ttrpg-open-fact-normalize` | `runtime.ttrpg-open.fact-normalize` | formal / product-runtime | `storyforge.ttrpg-open-oracle-candidate` | Verboten | `src/lib/ttrpg/open-intent-harness.ts` |
| `ttrpg.open.intent` | `prose.ttrpg-open-intent` | `runtime.ttrpg-open.intent` | formal / product-runtime | `storyforge.ttrpg-open-intent-candidate` | Verboten | `src/lib/ttrpg/open-intent-harness.ts` |
| `ttrpg.open.companion` | `prose.ttrpg-open-companion` | `runtime.ttrpg-open.companion` | formal / product-runtime | `storyforge.ttrpg-open-intent-candidate` | Verboten | `src/lib/ttrpg/open-intent-harness.ts` |
| `ttrpg.open.kp` | `prose.ttrpg-open-kp` | `runtime.ttrpg-open.kp` | formal / product-runtime | `storyforge.ttrpg-open-kp-candidate` | Verboten | `src/lib/ttrpg/open-intent-harness.ts` |
| `ttrpg.open.local-voice` | `prose.ttrpg-open-local-voice` | `runtime.ttrpg-open.local-voice` | formal / product-runtime / audio | `storyforge.ttrpg-open-voice-candidate` | Verboten | `src/lib/ttrpg/open-voice-execution.ts` |
| `ttrpg.open.situation-propose` | `prose.ttrpg-open-situation-propose` | `runtime.ttrpg-open.situation-propose` | formal / product-runtime | `storyforge.ttrpg-open-situation-candidate` | Verboten | `src/lib/ttrpg/open-intent-harness.ts` |
| `ttrpg.open.entity-propose` | `prose.ttrpg-open-entity-propose` | `runtime.ttrpg-open.entity-propose` | formal / product-runtime | `storyforge.ttrpg-open-entity-candidate` | Verboten | `src/lib/ttrpg/open-intent-harness.ts` |
| `ttrpg.open.public-situation-propose` | `prose.ttrpg-open-public-situation-propose` | `runtime.ttrpg-open.public-situation-propose` | formal / product-runtime | `storyforge.ttrpg-open-public-situation-candidate` | Verboten | `src/lib/ttrpg/open-intent-harness.ts` |
| `ttrpg.open.brief` | `prose.ttrpg-open-brief` | `runtime.ttrpg-open.brief` | formal / product-runtime | `storyforge.ttrpg-open-brief-candidate` | Verboten | `src/lib/ttrpg/open-intent-harness.ts` |
| `extensions.generate` | `extensions.generate` | `extension.generate` | formal / durable-run | `extension-record-candidate` | `extensionRecords` | `src/lib/extensions/ai-run.ts` |
| `ai-town.authoring.consult` | `ai-town.consult.v1` | `authoring.ai-town-consult` | auxiliary / durable-run | `ai-town-settings-preview` | Verboten | `src/lib/ai-town/consultation.ts` |
| `longform.book.design` | `outline.longform-book-design` | `story.generate`<br/>`outline.volume`<br/>`outline.chapter` | formal / durable-run | `longform-book-design` | `works`<br/>`worldviews`<br/>`histories`<br/>`storyCores`<br/>`characters`<br/>`storyArcs`<br/>`outlineNodes`<br/>`detailedOutlines` | `src/lib/agent/run/longform-draft-writing.ts` |
| `longform.book.prose` | `prose.longform-book` | `chapter.content`<br/>`chapter.memory` | formal / durable-run | `longform-book-chapter` | `chapters` | `src/lib/agent/run/longform-draft-writing.ts` |
| `longform.draft.plan` | `outline.longform-draft-plan` | `outline.chapter` | formal / durable-run | `longform-draft-plan` | `outlineNodes` | `src/lib/agent/run/longform-draft-writing.ts` |
| `longform.draft.chapter` | `prose.longform-draft` | `chapter.content` | formal / durable-run | `longform-draft-chapter` | `chapters` | `src/lib/agent/run/longform-draft-writing.ts` |
| `prose.chapter.generate.v2` | `prose.generate.v2` | `chapter.content` | formal / durable-run | `chapter-task-draft-v2` | `chapters` | `src/lib/generation/chapter-generation-node.ts` |
| `prose.chapter.continue.v2` | `prose.continue.v2` | `chapter.continue` | formal / durable-run | `chapter-task-continuation-v2` | `chapters` | `src/lib/generation/chapter-generation-node.ts` |
| `prose.chapter.generate` | `prose.generate` | `chapter.content` | formal / durable-run | `chapter-draft` | `chapters` | `src/lib/generation/chapter-generation-node.ts` |
| `prose.chapter.continue` | `prose.continue` | `chapter.continue` | formal / durable-run | `chapter-continuation-draft` | `chapters` | `src/lib/generation/chapter-generation-node.ts` |
| `reference.analysis.private-chunk` | `inspiration.reference-analysis-private-chunk` | `reference.analysis` | auxiliary / authoring-draft | `private-reference-chunk-report` | Verboten | `src/lib/reference-analysis/pipeline.ts` |
| `prose.selection.execute` | `prose.selection-edit` | `chapter.toolbar`<br/>`chapter.deai` | formal / durable-run | `selection-edit-candidate` | `chapters` | `src/lib/agent/run/selection-edit-durable.ts` |
| `prose.selection.audit` | `prose.selection-check` | `chapter.toolbar` | auxiliary / durable-run | `selection-check-report` | Verboten | `src/lib/agent/run/selection-edit-durable.ts` |
| `prose.selection.polish` | `prose.selection-edit` | `chapter.polish` | auxiliary / authoring-draft | `selection-polish-preview` | Verboten | `src/components/editor/ChapterEditor.tsx` |
| `prose.selection.expand` | `prose.selection-edit` | `chapter.expand` | auxiliary / authoring-draft | `selection-expand-preview` | Verboten | `src/components/editor/ChapterEditor.tsx` |
| `prose.selection.deai` | `prose.selection-edit` | `chapter.deai` | auxiliary / authoring-draft | `selection-rewrite-preview` | Verboten | `src/components/editor/ChapterEditor.tsx` |
| `prose.chapter.memory.v2` | `prose.memory.v2` | `chapter.memory` | formal / durable-run | `chapter-memory-candidate-v2` | `chapters` | `src/lib/prose/post-adoption-runner.ts`<br/>`src/components/editor/ChapterEditor.tsx` |
| `prose.chapter.memory.manual.v2` | `prose.memory.v2` | `chapter.memory` | formal / durable-run | `chapter-memory-candidate-v2` | `chapters` | `src/lib/agent/run/chapter-memory-durable.ts` |
| `prose.chapter.organize.v2` | `prose.organize.v2` | `chapter.organize` | formal / durable-run | `chapter-organization-candidate-v2` | `stateCards`<br/>`temporalFacts`<br/>`itemLedger`<br/>`storyTimelineEvents`<br/>`characterRelations`<br/>`foreshadows`<br/>`storylineProgress`<br/>`storylineCrossings`<br/>`storyArcs` | `src/lib/prose/post-adoption-runner.ts`<br/>`src/components/editor/ChapterEditor.tsx` |
| `prose.review.quality` | `prose.quality-review` | `review.quality` | auxiliary / durable-run | `quality-review-report` | Verboten | `src/lib/prose/quality-transport.ts` |
| `prose.review.anti-ai` | `prose.quality-review` | `review.anti-ai` | auxiliary / durable-run | `anti-ai-review-report` | Verboten | `src/lib/prose/quality-transport.ts` |
| `prose.review.readability` | `prose.quality-review` | `review.readability` | auxiliary / durable-run | `readability-review-report` | Verboten | `src/lib/prose/quality-transport.ts` |
| `prose.chapter.quality-revise` | `prose.quality-revise` | `review.revise` | formal / durable-run | `prose-generation-candidate` | `chapters` | `src/lib/prose/quality-transport.ts` |
| `prose.review.recheck` | `prose.quality-recheck` | `review.quality` | auxiliary / durable-run | `quality-revision-recheck` | Verboten | `src/lib/prose/quality-transport.ts` |
| `prose.review.consistency` | `prose.review` | `review.consistency.fast`<br/>`review.consistency.deep` | auxiliary / durable-run | `consistency-audit-report` | Verboten | `src/lib/agent/run/consistency-audit-model.ts` |
| `world.map.concept` | `world-origin.map-config` | `geography.concept-map` | auxiliary / authoring-draft | `concept-map-svg` | Verboten | `src/lib/agent/geography-concept-preview.ts` |
| `outline.workshop.scan` | `outline.chapters` | `outline.workshop.scan` | formal / generation-node | `outline-workshop-scan` | Verboten | `src/lib/outline/workshop.ts` |
| `outline.workshop.motivation` | `outline.chapters` | `outline.workshop.motivation` | formal / generation-node | `outline-workshop-motivation` | Verboten | `src/lib/outline/workshop.ts` |
| `outline.workshop.collision` | `outline.chapters` | `outline.workshop.collision` | formal / generation-node | `outline-workshop-collision` | Verboten | `src/lib/outline/workshop.ts` |
| `outline.workshop.quality` | `prose.review` | `review.outline-workshop` | auxiliary / read-only | `outline-workshop-quality-report` | Verboten | `src/lib/outline/workshop.ts` |
| `outline.workshop.scenes` | `outline.chapters` | `outline.workshop.scenes` | formal / generation-node | `outline-workshop-scenes` | `outlineNodes` | `src/lib/outline/workshop.ts` |
| `outline.volume.generate` | `outline.volumes` | `outline.volume` | formal / durable-run | `volume-outline-candidate` | `outlineNodes` | `src/lib/outline/generation-node.ts` |
| `outline.chapter.generate` | `outline.chapters` | `outline.chapter` | formal / durable-run | `chapter-outline-candidate` | `outlineNodes` | `src/lib/outline/generation-node.ts`<br/>`src/lib/outline/chunked-session.ts` |
| `outline.chapter.review` | `outline.chapters` | `outline.review` | auxiliary / read-only | `outline-review-report` | Verboten | `src/lib/outline/chapter-reviewer.ts` |
| `outline.chapter.rewrite` | `outline.chapters` | `outline.rewrite` | formal / authoring-draft | `outline-rewrite-candidate` | `outlineNodes` | `src/lib/outline/chapter-reviewer.ts` |
| `outline.chunked.generate` | `outline.chapters` | `outline.chunked-direction`<br/>`outline.chunked-chapters` | formal / authoring-draft | `chunked-outline-candidate` | `outlineNodes` | `src/lib/outline/chunked-generator.ts` |
| `outline.detail.scene` | `outline.details` | `detail.scene` | formal / durable-run | `detailed-outline-candidate` | `detailedOutlines` | `src/components/outline/useDetailedOutlineGenerationController.ts`<br/>`src/lib/outline/detail-generation.ts` |
| `outline.detail.enhance` | `outline.details` | `detail.enhance` | formal / durable-run | `detailed-outline-enhancement` | `detailedOutlines` | `src/components/outline/useDetailedOutlineGenerationController.ts`<br/>`src/lib/outline/detail-generation.ts`<br/>`src/lib/agent/detailed-outline-authoring.ts` |
| `outline.detail.batch` | `outline.details` | `detail.enhance` | formal / durable-run | `detailed-outline-batch-candidate` | `detailedOutlines` | `src/lib/ai/batch-detail-runner.ts` |
| `world.scene.verify` | `world-origin.review` | `scene.verify` | auxiliary / read-only | `scene-verification-report` | Verboten | `src/lib/scene-verification.ts` |
| `eval.context-compression` | `prose.review` | `eval.h17.compression`<br/>`eval.h17.generation` | evaluation / eval-only | `context-compression-eval-artifact` | Verboten | `src/components/settings/HarnessEvalPanel.tsx` |
| `eval.long-consistency.verifier` | `prose.review` | `eval.h4.verifier` | evaluation / eval-only | `long-consistency-verdict` | Verboten | `src/components/settings/HarnessEvalPanel.tsx` |
| `eval.long-consistency.adjudicator` | `prose.review` | `eval.h4.verifier` | evaluation / eval-only | `consistency-subtype-adjudication` | Verboten | `src/components/settings/HarnessEvalPanel.tsx` |
| `eval.races-gateway.grader` | `prose.review` | `eval.race6.blind-grader` | evaluation / eval-only | `races-gateway-blind-grade` | Verboten | `src/components/settings/RacesGatewayEvalPanel.tsx` |
| `eval.text-open-world.runtime-ai-grader` | `prose.review` | `eval.text-open-world.runtime-ai-grader` | evaluation / eval-only | `text-open-world-runtime-ai-semantic-grade` | Verboten | `src/lib/evals/open-world-runtime/judge.ts` |
| `eval.text-open-world.release-calibration-grader` | `prose.review` | `review.text-open-world.release-calibration-grader` | evaluation / eval-only | `text-open-world-release-calibration-grade` | Verboten | `src/lib/open-world/creator-quality-calibration.ts` |
| `prompt.examples.generate` | `inspiration.review` | `prompt.examples` | auxiliary / authoring-draft | `prompt-example-draft` | Verboten | `src/components/settings/prompt/PromptExamplesEditor.tsx` |
| `prompt.workflow.step` | `inspiration.review` | `*` | experimental / experimental | `prompt-workflow-step-draft` | Verboten | `src/lib/generation/workflow-generation-node.ts` |
| `style.calibration.preview` | `prose.style-learn` | `style.calibrate` | auxiliary / authoring-draft | `style-calibration-preview` | Verboten | `src/lib/style/calibration-preview.ts` |
| `text-open-world.creator-brief.consult` | `text-open-world.creator-brief-consult.v1` | `authoring.text-open-world-creator-brief` | formal / durable-run | `text-open-world-creator-brief-synthesis` | Verboten | `src/lib/open-world/creator-brief.ts` |
| `text-open-world.creator-artifact.modify` | `text-open-world.creator-artifact-edit.v1` | `authoring.text-open-world-creator-artifact-edit` | formal / durable-run | `text-open-world-creator-edit-patch` | Verboten | `src/lib/open-world/creator-artifact-edit.ts` |
| `text-open-world.runtime.intent` | `prose.text-open-world-runtime-intent` | `runtime.text-open-world.intent` | formal / product-runtime | `storyforge.text-open-world.runtime-intent-candidate` | Verboten | `src/lib/open-world/runtime-ai-execution.ts` |
| `text-open-world.runtime.dialogue` | `prose.text-open-world-runtime-dialogue` | `runtime.text-open-world.dialogue` | formal / product-runtime | `storyforge.text-open-world.runtime-dialogue-candidate` | Verboten | `src/lib/open-world/runtime-ai-execution.ts` |
| `text-open-world.runtime.expression` | `prose.text-open-world-runtime-expression` | `runtime.text-open-world.expression` | formal / product-runtime | `storyforge.text-open-world.runtime-expression-candidate` | Verboten | `src/lib/open-world/runtime-ai-execution.ts` |
| `text-open-world.runtime.quest-packaging` | `prose.text-open-world-runtime-quest-packaging` | `runtime.text-open-world.quest-packaging` | formal / product-runtime | `storyforge.text-open-world.runtime-quest-packaging-candidate` | Verboten | `src/lib/open-world/runtime-ai-execution.ts` |
| `text-open-world.runtime.direction` | `prose.text-open-world-runtime-direction` | `runtime.text-open-world.direction` | formal / product-runtime | `storyforge.text-open-world.runtime-direction-candidate` | Verboten | `src/lib/open-world/runtime-ai-execution.ts` |
| `text-open-world.runtime.memory` | `prose.text-open-world-runtime-memory` | `runtime.text-open-world.memory` | formal / product-runtime | `storyforge.text-open-world.runtime-memory-candidate` | Verboten | `src/lib/open-world/runtime-ai-execution.ts` |
| `import.document-chunk.parse` | `inspiration.document-import-parse` | `import.parse-chunk` | formal / durable-run | `document-import-chunk-candidate` | Verboten | `src/lib/import/document-parse-durable.ts` |
| `import.reference-chunk.parse.private` | `inspiration.document-import-parse` | `import.parse-chunk` | formal / durable-run | `document-import-chunk-candidate` | Verboten | `src/lib/import/document-parse-durable.ts` |

### Textbasierte offene Welt: Zuständigkeiten in drei Bereichen und Grenzen menschlicher Eingriffe

Die Hauptzuständigkeiten der Aufgaben werden aus `src/lib/open-world/responsibility-contract.ts` generiert. Für den alleinigen Eigentümer und die Verbraucher bereichsübergreifender Artefakte ist die Matrix in derselben Datei maßgeblich. Die Zuständigkeitsbereiche sind keine zusätzlichen Agenten und ändern weder die ursprünglichen sechs Typen von Scheduling-Bahnen noch eingefrorene Pläne oder Modellberechtigungen.

| Verantwortungsbereich | Aufgaben in Hauptverantwortung (optionale Medienaufgaben werden nur ausgeführt, wenn sie im eingefrorenen Plan ausgewählt sind) |
|---|---|
| Produktion von Spielinhalten / `game-content` | `p0.source-lock`, `p1.source-curation`, `p2.experience-design`, `p3.story-architecture`, `p4.region-skeleton`, `p5.mainline`, `p6.significant-threads`, `p7.region-narrative-packs`, `p8.quest-skeletons`, `p8f.quest-finalize`, `p9.scene-scripts`, `v2.semantic-review` |
| Konfiguration des Produktsystems / `product-system` | `p2.gameplay-ruleset`, `p2.presentation-profile`, `p4.player-build`, `p8.catalog.progression`, `p8.catalog.encounters`, `p8.catalog.items-rewards`, `p8.catalog.crafting-economy`, `p8.catalog.npc-runtime`, `p8.catalog.map-interactions`, `p10.system-finalize`, `v1.deterministic-preflight`, `v2.balance-review`, `v3.runtime-package`, `qa.release` |
| Produktion von Medienressourcen / `media` | `media.visual`, `media.audio` |

Der Status der drei Stränge liest ausschließlich formale Nachweise aus dem Scheduler und den Artefakten. V3 friert den Hash der Quelle nach den bestehenden Prüfungen ein. Der Autor muss jedes Bild ausdrücklich bestätigen; weder das Modell noch die Statistik können an seiner Stelle unterzeichnen. Die lokale Nutzungsstatistik liest nur Ereignisse im aktuellen Zweig und verifizierte Absichtskandidaten. Sie fügt keine Modellaufrufe, Schreibvorgänge zur Laufzeit oder Rückschreibvorgänge in die Welt hinzu. Siehe [Umsetzungsplan für die Produktreife](roadmap/TEXT-OPEN-WORLD-IMPLEMENTATION-PLAN.md).

---

Erstellt aus Commit `29e3129b9`
