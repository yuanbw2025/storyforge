# Manuel de comportement de l’IA (généré automatiquement · ne pas modifier à la main)

> Généré par `scripts/generate-ai-manual.mjs` à partir d’une analyse du code.
> Après toute modification du comportement de l’IA, exécutez `npm run gen:ai-manual` pour régénérer ce document. L’intégration continue vérifie sa cohérence avec `npm run check:ai-manual`.
> Les annotations sémantiques (l’objectif fonctionnel et les pièges de chaque action) figurent dans `AI-FUNCTIONS-MANUAL.semantic.md` (mis à jour manuellement).

---

## 1. Liste des modèles de prompts (source de vérité : PromptModuleKey)

Valeurs moduleKey distinctes : 78. Définitions de modèles intégrés : 223.

| moduleKey | Nombre de modèles | Nom représentatif | Description | Variables lues |
|---|---:|---|---|---|
| `worldview.dimension` | 6 | Intégré \| Dimension du monde | Générer une dimension du monde : géographie, histoire, société, culture, économie, règles ou résumé. | `projectName` `genres` `dimension` `worldContext` `worldRulesContext` `userHint` `isSummary` `field_worldOrigin` `field_powerHierarchy` `field_divineDesign` `field_worldStructure` `field_worldDimensions` `field_continentLayout` `field_mountainsRivers` `field_climateByRegion` `field_naturalResourceOverview` `field_naturalResources` `field_races` `field_factionLayout` `field_regionDimensions` `field_politicsOverview` `field_economyOverview` `field_cultureOverview` `field_internalConflicts` `field_itemDesign` |
| `history.overview` | 1 | Intégré — Ébaucher une vue d’ensemble historique | Ébaucher un candidat modifiable pour le champ historique actuel. Il ne rejoint les éléments adoptés qu’après confirmation de l’auteur. | `dimension` `generationMode` `currentValue` `worldContext` `userHint` |
| `history.calendar` | 1 | Intégré — Ébaucher un système calendaire | Ébaucher un candidat modifiable pour le champ historique actuel. Il ne rejoint les éléments adoptés qu’après confirmation de l’auteur. | `dimension` `generationMode` `currentValue` `worldContext` `userHint` |
| `history.timeline` | 1 | Intégré — Ébaucher des événements historiques | Ébaucher des événements candidats à partir de zéro ou en complément. L’auteur choisit chaque ajout ; la chronologie existante reste inchangée. | `generationMode` `userHint` `worldContext` |
| `history.event-refine` | 1 | Intégré — Affiner un événement historique existant | Affiner uniquement l’événement d’origine fixé et les champs explicitement choisis par l’auteur. Renvoyer des candidats à confirmer ensuite. | `userHint` `worldContext` |
| `history.overview-calendar` | 1 | Intégré — Ébaucher ensemble l’histoire et le calendrier | Utiliser les mêmes données pour ébaucher une vue d’ensemble historique et un calendrier cohérents entre eux. L’auteur choisit séparément ce qu’il adopte. | `generationMode` `currentValue` `worldContext` `userHint` |
| `history.keyword-content` | 1 | Intégré — Développer des brouillons de mots-clés historiques | Générer des candidats modifiables uniquement pour les brouillons de mots-clés et les champs choisis par l’auteur. Les ajouter aux brouillons après confirmation de chaque champ. | `userHint` `worldContext` |
| `history.keyword-refine` | 1 | Intégré — Affiner un mot-clé historique adopté | Générer des candidats uniquement pour les champs choisis du mot-clé adopté d’origine. Mettre à jour cette entrée après confirmation de chaque champ. | `userHint` `worldContext` |
| `history.keyword-suggestions` | 1 | Intégré — Suggérer des mots-clés historiques | Suggérer des mots-clés historiques selon différentes dimensions. Les choix de l’auteur deviennent des brouillons distincts sans modifier directement les éléments adoptés. | `userHint` `worldContext` |
| `character.generate` | 6 | Intégré · Création complète d’un personnage | Concevoir la fiche complète d’un nouveau personnage à partir de l’univers et des personnages existants. | `projectName` `genres` `worldContext` `existingCharacters` `userHint` |
| `character.dimension` | 1 | Intégré - Complément de dimension de personnage | Ajouter environ 200 à 400 caractères de détails pour une dimension spécifique (passé/personnalité/capacités, etc.) d'un personnage désigné. | `characterName` `characterInfo` `worldContext` `dimension` |
| `outline.volume` | 8 | Intégré · Plan par volume | Générer le plan des volumes du livre à partir du monde et du noyau narratif. | `projectName` `genres` `targetWordCount` `worldContext` `storyCore` `characterContext` `worldRulesContext` `existingVolumesContext` `userHint` |
| `outline.chapter` | 1 | Intégré · Développement du plan par chapitre | Développer un volume en un plan de 15-25 chapitres. | `volumeTitle` `volumeSummary` `worldContext` `prevVolumeSummary` `characterContext` `worldRulesContext` `userHint` |
| `chapter.content` | 22 | Intégré \| Fiction longue en feuilleton (par défaut) | Rédaction de chapitres dans un style général de fiction web visant un lectorat masculin, avec réglage du ton, du rythme et de la longueur. | `chapterTitle` `chapterSummary` `worldContext` `characters` `previousChapterEnding` `worldRulesContext` `userHint` |
| `chapter.continue` | 6 | Intégré \| Poursuivre un chapitre | Poursuivez à la fin du texte existant, selon la longueur et le point d’arrêt demandés par l’auteur. | `chapterSummary` `worldContext` `existingContent` `userHint` |
| `chapter.memory` | 1 | Intégré · Mémoire de continuité du chapitre | Extraire en un appel le résumé, la transmission au chapitre suivant et la confrontation du plan au texte. Le système retrouve les positions des citations sans se fier à celles du modèle. | `chapterTitle` `chapterPlan` `nextChapterPlan` `chapterText` |
| `chapter.polish` | 1 | Intégré · Polir le texte | Améliorez le texte selon les consignes de l’auteur en préservant son sens initial. | `instruction` `text` |
| `chapter.expand` | 1 | Intégré · Développer le texte | Enrichissez le texte de détails, de vie intérieure et de décor sans changer la direction de l’intrigue. | `userHint` `text` |
| `chapter.condense` | 1 | Intégré · Condenser le texte | Condensez un passage en préservant les faits, la causalité et les prises de position des personnages. | `text` |
| `chapter.rewrite` | 1 | Intégré · Réécriture fidèle | Réécrivez un passage autrement tout en préservant les faits du récit et les limites de l’information. | `text` |
| `chapter.check` | 1 | Intégré · Vérifier un passage | Relevez les problèmes vérifiables d’un passage. Fournissez uniquement un rapport, sans texte de remplacement. | `text` |
| `chapter.de-ai` | 1 | Intégré - Réécriture sans odeur d'IA | Réécrire le texte fortement marqué par l'IA pour le faire ressembler davantage à un écrit humain. | `text` |
| `foreshadow.generate` | 2 | Intégré · Suggestions de préparation narrative | Proposer 3-5 nouveaux éléments annonciateurs à partir du monde, des personnages et des éléments déjà préparés. | `projectName` `genres` `worldContext` `characters` `existingForeshadows` `hasNoForeshadows` |
| `geography.concept-map` | 1 | Intégré - Carte conceptuelle SVG | Générer une carte conceptuelle SVG au style fantastique à partir d'une liste de lieux. | `overview` `locationList` |
| `geography.image-map-prompt` | 1 | Intégré - Prompt pour l'image de la carte | Génère un prompt pour le dessin de la carte du monde avec Midjourney/DALL-E/SD. | `imageStyle` `projectName` `locationNames` `locationTypes` |
| `worldview.generate` | 0 | — | — | — |
| `worldview.worldbuilding` | 12 | Contenu du roman-P05-A- Spécification minimale du monde narratif | Univers · Construction de monde · Spécification minimale du monde narratif. Exécuter en utilisant le modèle ou le flux de travail existant. | `story_core` `characters` `genre_promise` `research_boundary` `existing_world` `userHint` |
| `story.generate` | 6 | Intégré · Génération du noyau narratif | À partir de l’univers existant et du prompt de l’utilisateur, générez un aspect de l’histoire (résumé en une phrase, concept, thème, conflit central, etc.). | `projectName` `genres` `dimension` `worldContext` `userHint` |
| `story.brief` | 1 | Contenu de la fiction - P00-A - Lancement de la fiction : Note de mission de création et diagnostic des lacunes | Lancement · Lancement · Lancement de la fiction : Note de mission de création et diagnostic des lacunes. Utilisez le modèle ou le flux de travail existant pour l'exécuter. | `raw_intent` `existing_materials` `explicit_constraints` `length_mode` `serialization_mode` `genre_candidates` `target_readers` `delivery_form` `userHint` |
| `story.ideation` | 1 | Contenu du roman - P01-A - Phase d'inspiration : purification des matériaux mixtes et cartes d'inspiration originales | Inspiration · Inspiration · Phase d'inspiration : purification des matériaux mixtes et cartes d'inspiration originales. Utiliser les modèles ou flux de travail existants pour exécuter. | `materials` `author_direction` `userHint` |
| `story.positioning` | 1 | Contenu du roman - P02-A - Phase de positionnement : sujet, engagement envers le lecteur et différenciation | Positionnement · Positionnement · Phase de positionnement : sujet, engagement envers le lecteur et différenciation. Exécutez en utilisant un modèle ou un flux de travail existant. | `story_direction` `length_mode` `delivery_mode` `author_preferences` `candidate_genres` `userHint` |
| `story.core` | 5 | Contenu roman-P03-A-Noyau de l'histoire : Sélection des concepts et test de résistance des prémisses | Noyau de l'histoire · Noyau de l'histoire · Noyau de l'histoire : Sélection des concepts et test de résistance des prémisses. Utilisez le modèle ou le flux de travail existant pour l'exécuter. | `creative_brief` `genre_promise` `candidate_ideas` `author_nonnegotiables` `userHint` |
| `story.packaging` | 5 | Contenu romanesque-P16-A-Expansion et sélection du titre | Mise en forme · Mise en forme · Expansion et sélection du titre. Exécutez avec le modèle ou le workflow existant. | `core` `genre` `tone` `avoid` `userHint` |
| `rules.generate` | 1 | Prédéfini \| Suggestions de règles d’écriture | Suggérer des règles adaptées au type d’œuvre et à son univers : style, point de vue, tonalité, interdits et autres dimensions. | `projectName` `genres` `dimension` `worldContext` `storyCore` `userHint` |
| `research.method` | 7 | Contenu du roman – P04-A – Arborescence des questions de recherche et plan minimal de vérification | Recherche et vérification · Recherche et vérification · Arborescence des questions de recherche et plan minimal de vérification. Exécutez avec le modèle ou le flux de travail existant. | `story_core` `time_place` `key_scenes` `domains` `fictionalization` `existing_sources` `userHint` |
| `prompt.operations` | 5 | Contenu du roman - P17-A - Récapitulatif et attribution des écarts pour l'exécution de Prompt | Gestion de Prompt · Gestion de Prompt · Récapitulatif et attribution des écarts pour l'exécution de Prompt. Exécuté à l'aide d'un modèle ou d'un workflow existant. | `metadata` `input` `output` `accepted` `feedback` `userHint` |
| `detail.scene` | 1 | Intégré · Plan des scènes | Développer un plan de chapitre en scènes avec personnages, lieu, conflit et rythme. | `chapterTitle` `chapterSummary` `worldContext` `characters` `previousChapterEnding` `userHint` |
| `detail.chapter-planning` | 5 | Contenu du roman - P10-A - Fiche de mission de chapitre | Planification des chapitres et scènes · Planification des chapitres et scènes · Fiche de mission de chapitre. Exécuter en utilisant le modèle ou le flux de travail existant. | `volume_goal` `chapter_outline` `previous_actual` `next_plan` `states` `userHint` |
| `character.design` | 13 | Contenu du roman – P06-A – Modèle de pression des personnages principaux | Personnages · Personnages · Modèle de pression des personnages principaux. À exécuter avec un template ou un workflow existant. | `story_core` `world_pressure` `character` `story_role` `userHint` |
| `outline.plot` | 22 | Contenu du roman-P07-A-Moteur de conflit (objectif-motivation-conflit) | Narration · Narration · Moteur de conflit (objectif-motivation-conflit). À exécuter avec un modèle ou un flux de travail existant. | `story_core` `characters` `world_constraints` `length_mode` `userHint` |
| `outline.structure` | 1 | Contenu du roman - P08-A - Phase structurelle : choix du modèle structurel et rebondissements de l’ouvrage | Structure · Structure · Phase structurelle : choix du modèle structurel et rebondissements de l’ouvrage. Exécuté via un modèle ou un flux de travail existant. | `story_core` `character_arcs` `world_and_constraints` `genre_promise` `length_mode` `delivery_mode` `target_words` `known_ending` `userHint` |
| `outline.long-form` | 4 | Contenu du roman - P09L-A - Phases du livre et architecture par tomes | Architecture de longue forme · Architecture de longue forme · Phases du livre et architecture par tomes. Exécuter en utilisant le modèle ou le flux de travail existant. | `story_core` `major_turns` `character_arcs` `plot_lines` `target_length` `written_progress` `userHint` |
| `outline.short-story` | 4 | Contenu de fiction - P09S-A - Design du changement central pour le court format | Architecture du court format · Architecture du court format · Design du changement central pour le court format. À exécuter avec le modèle ou le flux de travail existant. | `idea` `target_words` `emotion_or_insight` `rules` `userHint` |
| `outline.serialization` | 4 | Contenu du roman - P09R-A - Planification de la rémunération de lecture par phase | Architecture de la publication sérielle · Architecture de la publication sérielle · Planification de la rémunération de lecture par phase. Exécuter en utilisant le modèle ou le flux de travail existant. | `outline` `genre_promise` `range` `parameters` `userHint` |
| `chapter.drafting` | 6 | Contenu du roman – P11-A – Brouillon du premier chapitre | Texte principal · Texte principal · Brouillon du premier chapitre. Exécutez en utilisant des modèles ou flux de travail existants. | `brief` `core` `plan` `characters` `world` `style` `words` `userHint` |
| `chapter.continuity` | 6 | Contenu roman-P12-A-Mémoire et relais de fin de chapitre | Continuité · Continuité · Mémoire du chapitre et passage de relais de fin. Exécution via le template ou le workflow existant. | `title` `text` `previous` `userHint` |
| `chapter.line-editing` | 0 | — | — | — |
| `review.developmental` | 5 | Contenu du roman - P13-A - Diagnostic développemental de l’ensemble du manuscrit | Révision macro · Révision macro · Diagnostic développemental de l’ensemble du manuscrit. Exécuter avec un modèle ou un flux de travail existant. | `brief` `promise` `outline` `manuscript` `questions` `userHint` |
| `review.line-editing` | 6 | Contenu du roman – P14-A – Diagnostic au niveau de la scène et révision ciblée | Révision linguistique · Révision linguistique · Diagnostic au niveau de la scène et révision ciblée. Exécuté avec le modèle ou le flux de travail existant. | `scene` `context` `goal` `allowed` `userHint` |
| `review.reader-validation` | 5 | Contenu de roman-P15-A-Trajectoire de lecture à l'aveugle du premier chapitre | Validation du lecteur · Validation du lecteur · Trajectoire de lecture à l'aveugle du premier chapitre. Exécutez avec le modèle ou le flux de travail existant. | `reader` `chapter` `userHint` |
| `import.parse-character` | 1 | Intégré - Analyse du document de personnage | Extrait des données structurées des personnages (JSON) à partir du document de personnalisation soumis par l'utilisateur. | `rawDocument` |
| `import.parse-worldview` | 1 | Intégré - Analyse du document de vision du monde | Extrait des champs structurés (JSON) à partir du document de vision du monde. | `rawDocument` |
| `import.parse-outline` | 1 | Intégré — Analyse d’un plan | Extraire d’un document de plan une arborescence structurée de volumes et de chapitres (tableau JSON). | `rawDocument` |
| `import.parse-all` | 1 | Intégré – Analyse unifiée intelligente | Extraire en une seule passe les fondements du monde, la géographie, l’histoire, les personnages, les volumes et chapitres du plan ainsi que les techniques d’écriture de tout document. | `rawDocument` |
| `import.parse-chunk` | 1 | Analyse intégrée par blocs (pipeline de gros documents) | Pour les romans de l'ordre du million de caractères, découpez le texte original en plusieurs blocs et extraisez bloc par bloc les bases du monde, la géographie, l'histoire, les personnages, l'outline et les termes candidats. | `chunkIndex` `totalChunks` `knownContext` `codexCategoryCatalog` `rawDocument` |
| `import.merge-characters` | 1 | Integré - Fusion des personnages entre sections | Vérifier la liste des personnages exportés par sections pour déterminer qui sont les mêmes personnes (alias / titres honorifiques / surnoms) devant être fusionnées. | `characterList` |
| `relation.extract` | 1 | Intégré - Extraction des relations entre personnages | Extraire automatiquement les relations entre personnages à partir du résumé du plan et du corps des chapitres. | `projectName` `characterList` `outlineSummary` `chapterContent` |
| `plot.character-driven` | 1 | Prédéfini \| Intrigue fondée sur les personnages | Développer les événements entre l’état initial et l’état visé des personnages sous forme de plan en volumes et chapitres. | `projectName` `genres` `worldContext` `storyCore` `existingOutline` `characterArcs` `userHint` `worldRulesContext` |
| `plot.character-revision` | 1 | Prédéfini \| Analyse de l’impact d’un changement de personnage | Analyser un changement de personnage en cours d’écriture, distinguer les parties rédigées, transitoires et non rédigées, puis proposer des modifications du plan à examiner. | `revisionContext` |
| `inspiration.reverse` | 1 | Intégré · Élaboration à rebours de l’inspiration | Transformer les fragments d’idées de l’utilisateur en brouillon d’univers, noyau narratif et personnages initiaux. | `projectName` `genres` `inspiration` `userHint` |
| `inspiration.reverse.multiworld` | 1 | Intégré · Élaboration de l’inspiration entre plusieurs mondes | Pour les récits à plusieurs mondes : suivre les idées explicites de l’utilisateur pour élaborer intrigue principale, mondes et personnages. | `projectName` `genres` `inspiration` `userHint` |
| `inspiration.prepare.organize` | 1 | Intégré · Préparation de l’inspiration · Organisation légère | Créer une ébauche de préparation modifiable pour l’œuvre courante : Organisation légère, à confirmer par l’auteur. | `inspiration` `userHint` |
| `inspiration.prepare.compare` | 1 | Intégré · Préparation de l’inspiration · Comparer les directions | Créer une ébauche de préparation modifiable pour l’œuvre courante : Comparer les directions, à confirmer par l’auteur. | `inspiration` `userHint` |
| `inspiration.prepare.deepen` | 1 | Intégré · Préparation de l’inspiration · Approfondir un aspect | Créer une ébauche de préparation modifiable pour l’œuvre courante : Approfondir un aspect, à confirmer par l’auteur. | `inspiration` `userHint` |
| `inspiration.prepare.position-open` | 1 | Intégré · Préparation de l’inspiration · Positionnement créatif · direction indécise | Créer une ébauche de préparation modifiable pour l’œuvre courante : Positionnement créatif · direction indécise, à confirmer par l’auteur. | `inspiration` `userHint` |
| `inspiration.prepare.position-defined` | 1 | Intégré · Préparation de l’inspiration · Positionnement créatif · direction définie | Créer une ébauche de préparation modifiable pour l’œuvre courante : Positionnement créatif · direction définie, à confirmer par l’auteur. | `inspiration` `userHint` |
| `world-group.suggest` | 1 | Modèle intégré — Proposer des mondes | Proposer de nouveaux groupes de mondes à partir du concept du récit et des mondes existants, pour une fiction parcourant plusieurs royaumes, instances ou mondes parallèles. | `projectName` `genres` `concept` `existingWorlds` `userHint` |
| `world-group.expand` | 1 | Modèle intégré — Développer un monde | Développer la description provisoire d’un monde en un univers complet. | `worldName` `worldType` `draft` `otherWorlds` `storyCore` `userHint` |
| `inventory.extract` | 1 | Integré - Extraction de l'inventaire | Extraire des chapitres les événements d'acquisition / consommation d'objets pour chaque personnage, et construire un inventaire attribué par personnage. | `knownItemNames` `characterNames` `chapterTitle` `chapterText` |
| `codex.extract` | 1 | Intégré — Extraire les entrées du monde | Découper un texte complet de contexte en entrées structurées de la catégorie actuelle, à confirmer par l’auteur. | `categoryName` `fieldSchema` `existingEntries` `supplementTags` `sourceText` `codex_mineral` `codex_herb` `codex_beast` `codex_race` `codex_faction` `codex_city` `codex_artifact` `codex_natStructure` `codex_natDimension` `codex_natTerrain` `codex_natWater` `codex_natClimate` `codex_humSociety` `codex_humPolitics` `codex_humEconomy` `codex_humCulture` `codex_humConflict` `codex_originPower` `codex_originDeity` `codex_custom` |
| `codex.enrich` | 1 | Intégré — Proposer de nouvelles entrées du monde | Proposer de nouvelles entrées dans la catégorie actuelle à partir du Canon enregistré du monde. | `baselineContext` `worldContext` `authorRequest` `supplementTags` `codex_mineral` `codex_herb` `codex_beast` `codex_race` `codex_faction` `codex_city` `codex_artifact` `codex_natStructure` `codex_natDimension` `codex_natTerrain` `codex_natWater` `codex_natClimate` `codex_humSociety` `codex_humPolitics` `codex_humEconomy` `codex_humCulture` `codex_humConflict` `codex_originPower` `codex_originDeity` `codex_custom` |
| `location.extract` | 1 | Integré - Extraction des lieux importants | Extraire du texte rédigé des candidats de lieux importants qui apparaissent fréquemment ou influencent l'intrigue. | `existingEntries` `allowedTags` `sourceText` |
| `story-timeline.extract` | 1 | Intégré - Extraction de la chronologie de l'histoire | Extraire les événements majeurs du scénario du corps du chapitre et construire la chronologie du déroulement de l'histoire (distincte de l'histoire de fond du monde). | `chapterTitle` `chapterText` |
| `scene.verify` | 1 | Intégré - Vérification de la cohérence de la scène | L'utilisateur décrit la scène courante ; l'IA fournit des détails conformes au contexte, des avertissements concernant les anachronismes et des idées pour le scénario, en s'appuyant sur le monde fictionnel, la chronologie historique et les règles du monde. | `worldContext` `historyContext` `worldRulesContext` `scene` `sceneEra` `sceneLocation` `research_scene_empty` `research_scene_sources` `research_plan_empty` `research_plan_sources` `research_sources_empty` `research_sources_sources` |
| `history.consult` | 1 | Intégré — Agent de recherche historique | Agent de recherche critique mais coopératif pour les entrées historiques. N’invente jamais de détails pour conforter une hypothèse erronée ; respecte les transformations artistiques et l’uchronie déclarées par l’auteur. | `itemMeta` `finalText` `conceptNote` `consultPrompt` `worldContext` |
| `history.storm` | 1 | Intégré — Agent de remue-méninges | Développe des idées utilisables à partir d’une entrée historique et de l’orientation de l’auteur, en respectant les transformations artistiques déclarées. | `itemMeta` `finalText` `conceptNote` `stormPrompt` `worldContext` |
| `style.learn` | 1 | Prise de style intégrée | Résumer le profil de style d'écriture personnel de l'auteur à partir des chapitres finalisés ou retouchés, pour servir de référence à la génération des chapitres ultérieurs. | `sampleCount` `sampleWords` `samples` `revisionPairs` `calibrationFeedback` `userHint` |
| `style.calibrate` | 1 | Calibrage interactif de style intégré | Réécrire un court passage selon le profil de style existant et les comparaisons de révision approuvées par l'auteur, permettant à l'auteur de comparer, de faire des retours et d'intégrer de nouveaux échantillons. | `profile` `revisionPairs` `calibrationFeedback` `sourceText` |

## 2. Liste des sources de contexte (CONTEXT_SOURCES · Ce que lit l’IA)

Sources de contexte : 182. assembleContext({ sourceKeys }) les assemble par clé.

| key | Libellé | Portée | Niveau | Budget (tokens) |
|---|---|---|---|---|
| `workCoverMetadataV1` | Métadonnées de l'œuvre de couverture | project | L0 | 4000 |
| `workCoverBriefV1` | Brief de la couverture | project | L0 | 12000 |
| `workCoverSelectedTextV1` | Extrait de texte de couverture sélectionné par l'auteur | project | L0 | 12000 |
| `extensionRecords` | Tâches de plugin figées et enregistrements propres | project | L0 | 24000 |
| `shortNovel.production` | Contrat de production du roman court confirmé | project | L0 | 8000 |
| `shortNovel.manuscript` | Structure et texte courant du roman court | project | L0 | 64000 |
| `worldRelease` | Ressources de la version du monde figée | manual | L0 | 100000 |
| `ttrpgRuntime` | Perspective d'exécution officielle du Maître de TTRPG | runtime | L0 | 10000 |
| `ttrpgOpenVoiceText` | Phrases exactes réservées pour le doublage du TTRPG open | runtime | L0 | 8000 |
| `ttrpgOpenAuthority` | Autorisations et état mécanique du personnage du TTRPG open | runtime | L0 | 10000 |
| `ttrpgOpenKnowledge` | Connaissances actuelles du personnage du TTRPG open | runtime | L0 | 10000 |
| `ttrpgOpenCommonIdentities` | Identités courantes partagées de la partie de TTRPG open et fiabilité d'origine | runtime | L0 | 6000 |
| `ttrpgOpenLearnedIdentities` | Identités identifiées du personnage du TTRPG open et fiabilité d'origine | runtime | L0 | 6000 |
| `ttrpgOpenOracleHistory` | Historique du Oracle lisible pour le personnage du TTRPG open | runtime | L0 | 6000 |
| `ttrpgOpenFacts` | Faits narratifs de session lisibles pour le personnage du TTRPG open | runtime | L0 | 10000 |
| `ttrpgOpenKpInput` | Ouvrir la saisie de narration de localisation partagée TTRPG | runtime | L0 | 16000 |
| `ttrpgOpenGmOracleInput` | Ouvrir la saisie d’interprétation de l’Oracle MG restreint TTRPG | runtime | L0 | 16000 |
| `ttrpgOpenActorContext` | Ouvrir le contexte du personnage TTRPG, guidage et récits enregistrés | runtime | L0 | 16000 |
| `ttrpgOpenPartyContext` | Ouvrir le contexte narratif partagé du groupe TTRPG, guidage et récits enregistrés | runtime | L0 | 16000 |
| `ttrpgOpenGmContext` | Ouvrir le contexte de l’assistant MG TTRPG, guidage et récits enregistrés | runtime | L0 | 16000 |
| `ttrpgOpenMemory` | Mémoire autorisée pour les personnages TTRPG ouverts actifs | runtime | L0 | 8000 |
| `ttrpgOpenPartyMemory` | Mémoire TTRPG ouverte visible par l’ensemble du groupe | runtime | L0 | 8000 |
| `ttrpgOpenBriefInput` | Brief de groupe partagé pour les revues de phase TTRPG ouvertes | runtime | L0 | 16000 |
| `ttrpgOpenSituationInput` | Matiels MG pour la génération autonome de situations TTRPG ouvertes | runtime | L0 | 16000 |
| `ttrpgOpenPublicSituationInput` | Intersection de données de tous les joueurs pour les situations TTRPG ouvertes partagées | runtime | L0 | 16000 |
| `ttrpgOpenEntityInput` | Matiels de proposition d’entités sous la requête TTRPG ouverte originale | runtime | L0 | 16000 |
| `ttrpgOpenCommonOracleInput` | Intersection de données de tous les joueurs pour les faits Oracle TTRPG partagés | runtime | L0 | 16000 |
| `ttrpgPrivateGuidance` | Guidage privé officiel TTRPG pour un seul personnage | runtime | L0 | 8000 |
| `ttrpgDirector` | Décisions du Gardien IA officiel TTRPG et conditions de révélation gelées | runtime | L0 | 12000 |
| `ttrpgPublicNarration` | Matiels de narration publique autorisés officiel TTRPG | runtime | L0 | 10000 |
| `ttrpgNpcRuntime` | Point de vue du savoir indépendant PNJ officiel TTRPG | runtime | L0 | 10000 |
| `ttrpgPlayerRuntime` | Point de vue du runtime de jeu du joueur officiel TTRPG pour un seul personnage | runtime | L0 | 10000 |
| `ttrpg.open.authoring-design` | Brouillon de conception TTRPG ouverte exact et sources gelées | project | L0 | 24000 |
| `ai-town.authoring` | Plan de conception et consultation AI Town | project | L0 | 16000 |
| `avg.authoring` | Plan de conception et consultation AVG | project | L0 | 16000 |
| `chat.runtime-visuals` | Base visuelle pour les événements soumis dans le chat de personnage | project | L0 | 12000 |
| `chat.authoring` | Plan de conception et consultation du chat de personnage | project | L0 | 16000 |
| `chat.consultation` | Plan actuel et preuves sélectionnées du chat de personnage | project | L0 | 20000 |
| `chat.source-review` | Matiel source original sélectionné par l'auteur du chat de personnage | project | L0 | 20000 |
| `chat.source-units` | Texte original complet pour les faits du chat de personnage en attente d'organisation | project | L0 | 20000 |
| `chat.source-units-review` | Candidats de faits du chat de personnage et revue du texte original complet | project | L0 | 20000 |
| `chat.source-unit-confirmation` | Revue de confirmation des faits et de l'autorité du chat de personnage | project | L0 | 20000 |
| `product-production.brief` | Brief de production de produit amont autorisé | project | L0 | 8000 |
| `product-production.avg-task-inputs` | Exigences exactes de tâches et identifiants de dépendances AVG | project | L0 | 20000 |
| `product-production.avg-sound-planning-inputs` | Enjeux de la planification sonore et ensemble fermé de sources AVG gelées | project | L0 | 24000 |
| `product-production.avg-visual-planning-inputs` | Usage professionnel des visuels et direction confirmée AVG | project | L0 | 24000 |
| `product-production.avg-visual-planning-inputs-v5` | Nouvelle stratégie de référence, usage public et direction confirmée AVG | project | L0 | 24000 |
| `product-production.ttrpg-open-task-brief` | Projection du plan de tâches autorisé V3 TTRPG ouvert original | project | L0 | 100000 |
| `product-production.ttrpg-open-media-inputs` | Slots de médias adoptés et ancrages d'identité TTRPG ouverts | project | L0 | 16000 |
| `product-production.artifact-inputs` | Dépendances de tâches de production de produit amont | project | L1 | 24000 |
| `product-production.chat-opening-review-inputs` | Sources de revue d'ouverture du chat de personnage et répertoire de citations | project | L1 | 24000 |
| `product-production.adventure-scene-script-inputs` | Projection de l'écriture des scènes pour un acte d'aventure textuelle | project | L0 | 15100 |
| `product-production.adventure-dialogue-inputs` | Projection de revue des dialogues autonomes de l'aventure textuelle | project | L0 | 12500 |
| `product-production.adventure-visual-direction-inputs` | Direction artistique de l'aventure textuelle et projection du texte intégral | project | L0 | 52000 |
| `product-production.adventure-visual-quality-inputs` | Projection de revue des images autonomes de l'aventure textuelle | project | L0 | 12500 |
| `product-production.adventure-quality-inputs` | Projection de revue de la qualité narrative zonée de l'aventure textuelle | project | L0 | 40000 |
| `product-production.adventure-playtest-inputs` | Projection de preuve d'acceptation par le directeur de l'aventure textuelle | project | L0 | 8500 |
| `product-production.adventure-repair-feedback` | Retour de correction de qualité de l'aventure textuelle de la ronde précédente | project | L0 | 6000 |
| `text-open-world.source-pin` | Sources gelées de l'univers textuel ouvert et unités de lecture en lot actuel | project | L0 | 100000 |
| `text-open-world.creator-edit-target` | Cible d'édition de l'Artefact Créateur de l'univers textuel ouvert | project | L0 | 100000 |
| `text-open-world.experience-input` | Entrée de conception d'expérience autorisée par l'auteur pour l'univers textuel ouvert | project | L0 | 100000 |
| `text-open-world.gameplay-ruleset-input` | Entrée de l'expérience confirmée et du jeu de règles de l'univers textuel ouvert | project | L0 | 40000 |
| `text-open-world.presentation-profile-input` | Entrée de présentation de l'interface et du repli textuel de l'univers textuel ouvert | project | L0 | 40000 |
| `text-open-world.player-build-input` | Entrée du protagoniste et du jeu confirmé pour l'univers textuel ouvert | project | L0 | 40000 |
| `text-open-world.story-architecture-input` | Entrée de l'architecture narrative globale de l'univers textuel ouvert | project | L0 | 100000 |
| `text-open-world.region-skeleton-input` | Entrée des sources et de l'ossature de l'espace narratif de l'univers textuel ouvert | project | L0 | 100000 |
| `text-open-world.mainline-input` | Entrée de production de la trame séquentielle stricte de l'univers textuel ouvert | project | L0 | 100000 |
| `text-open-world.significant-threads-input` | Entrée de production des trames narratives importantes de l'univers textuel ouvert | project | L0 | 100000 |
| `text-open-world.region-narrative-packs-input` | Entrée de production de l'écosystème narratif régional de l'univers textuel ouvert | project | L0 | 100000 |
| `text-open-world.quest-skeletons-input` | Entrée de production des ossatures de quêtes et des exigences de contenu de l'univers textuel ouvert | project | L0 | 100000 |
| `text-open-world.progression-catalogs-input` | Entrée de production des catalogues de progression et de compétences de l'univers textuel ouvert | project | L0 | 80000 |
| `text-open-world.encounter-catalog-input` | Entrée de production du catalogue des ennemis et rencontres de l'univers textuel ouvert | project | L0 | 100000 |
| `text-open-world.item-reward-catalog-input` | Entrée de production du catalogue des objets et récompenses de l'univers textuel ouvert | project | L0 | 100000 |
| `text-open-world.crafting-economy-input` | Entrée de production du catalogue de la fabrication et de l'économie de l'univers textuel ouvert | project | L0 | 100000 |
| `text-open-world.npc-runtime-input` | Entrée de production du catalogue des règles de runtime des PNJ de l'univers textuel ouvert | project | L0 | 100000 |
| `text-open-world.map-interaction-input` | Entrée de production du catalogue des interactions de carte de l'univers textuel ouvert | project | L0 | 100000 |
| `text-open-world.quest-finalize-input` | Entrée de finalisation des quêtes et de la direction des régions de l'univers textuel ouvert | project | L0 | 180000 |
| `text-open-world.scene-scripts-input` | Entrée de production des scripts de scènes et des trois liaisons d'interaction de l'univers textuel ouvert | project | L0 | 220000 |
| `text-open-world.system-finalize-input` | Entrée de finalisation de la configuration du système, des slots de médias et du budget de contenu de l'univers textuel ouvert | project | L0 | 180000 |
| `text-open-world.balance-review-input` | Champ d’entrée de révision d’équilibrage du monde ouvert texte | project | L0 | 120000 |
| `text-open-world.semantic-review-input` | Champ d’entrée de révision sémantique narrative du monde ouvert texte | project | L0 | 220000 |
| `product-production.quality-feedback` | Retour sur la qualité de production amont | project | L1 | 6000 |
| `product-production.repair-feedback` | Brouillons de tâche de production échoués et notes de validation | project | L1 | 12000 |
| `product-production.evolution-base` | Ligne de base d’évolution continue du jeu | project | L0 | 12000 |
| `adaptation.sourceManifest` | Manifeste de source d’adaptation | project | L0 | 6000 |
| `adaptation.sourceContent` | Texte source d’adaptation | project | L0 | 24000 |
| `adaptation.currentBrief` | Brief d’adaptation confirmé | project | L0 | 4000 |
| `adaptation.currentPlan` | Plan d’adaptation confirmé | project | L0 | 6000 |
| `adaptation.sourceFacts` | Faits source d’adaptation et graphe de causalité confirmés | project | L0 | 10000 |
| `adaptation.decisions` | Décisions d’adaptation confirmées | project | L0 | 8000 |
| `screenplay.currentScenes` | Scènes du scénario en cours | project | L0 | 16000 |
| `screenplay.beats` | Feuille de beats du scénario confirmée | project | L0 | 12000 |
| `screenplay.sceneCards` | Cartes de scènes du scénario confirmées | project | L0 | 16000 |
| `screenplay.reviewIssues` | Problèmes de révision du scénario ouverts | project | L0 | 10000 |
| `comic.visualBible` | Bible visuelle de la BD et entrées visuelles | project | L0 | 12000 |
| `comic.scriptBeats` | Beats du script de BD confirmés | project | L0 | 12000 |
| `comic.pagePlans` | Plans de mise en page et de rythme des pages de BD confirmés | project | L0 | 14000 |
| `comic.selectedMedia` | Preuves de médias de BD sélectionnés | project | L0 | 12000 |
| `comic.reviewIssues` | Problèmes de révision de la BD ouverts | project | L0 | 10000 |
| `comic.currentPages` | Planches de BD en cours | project | L0 | 20000 |
| `motionDrama.production` | Matérielles de la série dramatique et statut de production de l’épisode en cours | project | L0 | 32000 |
| `adventureRuntime` | Perspective joueur de l’aventure texte | runtime | L0 | 8000 |
| `textOpenWorldEvolutionRuntime` | Perspective joueur de l’évolution de l’état interne du monde ouvert texte | runtime | L0 | 8000 |
| `openWorldRuntime` | Perspective joueur du monde ouvert texte | runtime | L0 | 8000 |
| `chatActionRevision` | Source de révision restreinte pour réponses échouées | runtime | L0 | 6000 |
| `chatMemoryReview` | Texte mémoire et sources réellement partagées | runtime | L0 | 20000 |
| `chatActionCandidate` | Candidat d’action persistant en attente de révision | runtime | L0 | 8000 |
| `chatSituationCandidate` | Candidat de situation persistant en attente de révision | runtime | L0 | 8000 |
| `chatSituationRuntime` | Perspective de coordination de situation de chat de personnage | runtime | L0 | 12000 |
| `interactionRuntime` | Perspective unique de l’interaction de personnage | runtime | L0 | 8000 |
| `aiTownRuntime` | Perspective unique de résident de la ville IA du épilogue | runtime | L0 | 8000 |
| `aiTownDirectorRuntime` | Perspective d’exécution publique du directeur de la ville IA du épilogue | runtime | L0 | 10000 |
| `productRuntime` | État d’exécution gelé | runtime | L0 | 8000 |
| `workStatus` | Aperçu de l’œuvre | project | L2 | 1200 |
| `worldGroups` | Répertoire des groupes de mondes | project | L2 | 1500 |
| `outlineTree` | Arborescence du plan | world | L2 | 6000 |
| `searchResults` | Résultats de recherche dans le projet | world | L2 | 2200 |
| `workAuthoringIntent` | Intention et style de l’œuvre confirmés par l’auteur | project | L0 | 6000 |
| `ragSelection` | Champs documentaires sélectionnés par l’auteur | manual | L0 | 100000 |
| `manualText` | Contenu fourni par l’auteur | manual | L0 | Livrer le texte intégral selon le budget de la requête (référence de l’ancien assemblage ; la capture intégrale V2 ne tronque pas la source sur cette base). |
| `longformDraftPredecessors` | Plan des chapitres du premier brouillon de fiction longue de cette manche et chapitre précédent | manual | L0 | Référence de base complète de la tâche |
| `documentImportCodexCategories` | Catalogue de catégories d’entrées enregistrées pour l’import de documents | world | L0 | 8000 |
| `codexExtractionProgressV2` | Progression des brouillons vérifiés de la même extraction (Non-Canon) | project | L0 | 8000 (référence d'assemblage héritée ; la capture complète V2 ne tronque pas le texte d'origine sur cette base) |
| `codexExtractionBaseline` | Catégies cible de Codex et ensemble fermé des entrées existantes | world | L0 | 8000 (référence d'assemblage héritée ; la capture complète V2 ne tronque pas le texte d'origine sur cette base) |
| `historyAgentBaseline` | Base formelle des données d’entrée de l’Agent historique | world | L0 | 12000 |
| `referenceAnalysisPrivateChunk` | Fragment de source d’analyse de référence locale confirmé | project | L0 | Référence de base complète de la tâche |
| `referenceDerivedBaseline` | Ligne de base d’entrée formelle de l’agent dérivé de l’analyse de référence | project | L0 | Référence de base complète de la tâche |
| `styleLearningBaseline` | Ligne de base d’entrée formelle d’apprentissage de style | project | L0 | 28000 |
| `priorOutlineCandidate` | Candidat de plan de chapitre de volume précédent dans le même lot | runtime | L1 | 2400 |
| `chapterContent` | Texte du chapitre | chapter | L0 | 100000 |
| `cultivationProgressExtractionBaseline` | Personnages de progression de culture, DAG système et ensemble fermé des événements existants | chapter | L0 | 30000 |
| `contextMemo` | Instantané de contexte | project | L3 | 1500 |
| `chapterOutline` | Plan du chapitre actuel | node | L1 | 800 |
| `adjacentChapterOutlines` | Plans des chapitres voisins | node | L1 | 1000 |
| `existingVolumeOutlines` | Plans des volumes existants | project | L1 | 2400 |
| `outlineSummaries` | Titres et résumés du plan (analyse) | project | L2 | 6000 |
| `writtenChapters` | Texte des chapitres écrits (extraits d’analyse) | project | L2 | 8000 |
| `writtenChapterProgress` | Progression du texte rédigé dans ce volume | node | L1 | 3000 |
| `currentFacts` | Faits actuellement valides (projection du registre) | chapter | L1 | 2000 |
| `canonAssertions` | Constitution du monde (assertions confirmées sur l’univers) | world | L1 | 8000 |
| `constitutionScanSources` | Ensemble fermé de sources de balayage de la constitution du monde | project | L0 | 30000 |
| `characterKnowledge` | Limites des connaissances des personnages (projection du registre des connaissances) | chapter | L1 | 1600 |
| `retrievedPassages` | Passages antérieurs pertinents | chapter | L2 | 2500 |
| `consistencyReport` | Rapport de cohérence | chapter | L1 | 1800 |
| `consistencyDossier` | Dossier de cohérence à long terme | chapter | L1 | 6000 |
| `detailedOutline` | Plan détaillé du chapitre (découpage en scènes) | node | L1 | 1500 |
| `previousChapterEnding` | Fin du texte original du prédécesseur narratif direct | manual | L1 | 1800 |
| `chapterContinuityHandoff` | Relais de continuité du prédécesseur narratif direct | chapter | L1 | 1600 |
| `previousPlanReconciliation` | Rapprochement entre plan et texte du chapitre précédent | chapter | L1 | 1400 |
| `recentChapterSummaries` | Résumés récents vérifiés du monde actuel | chapter | L1 | 2200 |
| `worldviewFieldBaselineV2` | Ligne de base complète de monde pour un champ unique V2 | world | L0 | Ligne de base de la tâche complète (référence d'assemblage legacy ; la capture complète V2 ne tronque pas la source en se basant sur celle-ci) (sélection de tâche explicite uniquement) |
| `worldviewFieldContextV2` | Sources complètes de contraintes formelles pour un champ unique V2 | project | L0 | Ligne de base de la tâche complète (référence d'assemblage legacy ; la capture complète V2 ne tronque pas la source en se basant sur celle-ci) (sélection de tâche explicite uniquement) |
| `worldview` | Vision du monde | world | L2 | 8000 |
| `geography` | Géographie | world | L2 | 3000 |
| `storyCore` | Noyau de l’histoire | project | L1 | 4000 |
| `activeNarrativeBlueprint` | Schéma narratif actuellement sélectionné | project | L1 | 5000 |
| `characterDrivenPlan` | Plan porté par les personnages | project | L1 | 5000 |
| `powerSystem` | Règles des pouvoirs et voies de progression | world | L2 | 4000 |
| `codex` | Codex | world | L2 | 6000 |
| `characters` | Fiches de personnages | world | L2 | 8000 |
| `targetCharacter` | Fiche complète du personnage ciblé | world | L0 | 8000 |
| `creativeRules` | Règles créatives | project | L1 | 1000 |
| `worldRules` | Règles des références réelles et du cadre fictif | world | L1 | 1200 |
| `historical` | Chronologie historique | world | L2 | 1800 |
| `locations` | Lieux clés | project | L2 | 1200 |
| `foreshadows` | État des indices narratifs | chapter | L2 | 1200 |
| `foreshadowSuggestionBaseline` | Ligne de base de suggestions de présages | project | L0 | 8000 |
| `storyArcs` | Arches narratives | project | L2 | 1500 |
| `storylineProgress` | Progression et croisements narratifs confirmés par l’auteur | project | L1 | 1400 |
| `cultivationProgress` | Progression confirmée par l’auteur dans le récit | world | L1 | 1000 |
| `emotionBeats` | Temps émotionnel | chapter | L1 | 1000 |
| `stateCards` | Fiche d’état | project | L2 | 1800 |
| `itemLedger` | Registre des objets | project | L2 | 2400 |
| `heldItems` | Objets actuellement détenus | chapter | L1 | 1000 |
| `storyTimeline` | Chronologie de l’histoire | project | L2 | 2600 |
| `storyTimelineTarget` | Événement cible de la chronologie | project | L1 | 600 |
| `characterRelations` | Relations entre personnages | project | L2 | 2200 |
| `references` | Techniques de référence | project | L3 | Sélectionner les éléments à lire selon la capacité de la requête |
| `userStyleProfile` | Mon style d’écriture | project | L2 | 1800 |
| `inspirationWorkspace` | Espace d’inspiration incrémentale | project | L0 | 11000 |
| `characterFacts` | Faits confirmés sur ce personnage | project | L1 | 1500 |
| `characterPassages` | Ce personnage dans le texte | project | L1 | 2500 |

> Le processus d’assemblage existant répartit le budget selon le degré de complétude et le niveau des sources. Un hôte V2 qui déclare fullCapture capture et conserve l’intégralité du texte d’origine, puis sélectionne les éléments à transmettre en fonction de la demande réelle et complète. Cette déclaration n’étend pas les droits de lecture du owner, des sources ou du texte d’origine. Les sources complètes du produit portant la mention « Sélection explicite par une tâche uniquement » sont exclues de la sélection par défaut et doivent être sélectionnées explicitement par une tâche enregistrée.

## 3. Champs dans lesquels l’IA peut écrire (FIELD_REGISTRY · Ce que adopt écrit)

La sortie de l’IA ne peut proposer que les champs normalisés enregistrés ici. Les écritures ordinaires passent par `adopt({ target, data })` ; les champs marqués par une politique de domaine doivent passer par les contrôles de confirmation, de référence et de CAS de la source effectués par l’extension correspondante. Le justificatif de confirmation narrative est un champ système ; le modèle ne doit ni l’émettre ni le fournir dans des données imbriquées.

| Table cible | Champs modifiables |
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

### Extensions de réécriture propres au domaine (pas un second mécanisme générique adopt)

| ID | Table cible | Registre des politiques du domaine | Point d’entrée unique | Date de réexamen |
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

## IV. Points d’appel à l’IA (category de suivi de la consommation · lieu de déclenchement)

Valeurs de category : 26.
Appels non classés : 1. Appels avec une catégorie dynamique : 52.

| catégorie | Fichier déclencheur |
|---|---|
| `agent.orchestrator` | `src/lib/agent/orchestrator.ts:1074` |
| `agent.orchestrator.replan` | `src/lib/agent/orchestrator.ts:1193` |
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
| `outline.chapter` | `src/lib/ai/batch-outline-runner.ts:270`<br/>`src/lib/outline/generation-node.ts:64` |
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

### Appels dynamiques de category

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
- `src/lib/agent/run/codex-extraction-durable.ts:873 · chat`
- `src/lib/agent/run/cultivation-progress-extraction-durable.ts:639 · chat`
- `src/lib/agent/run/emotion-beat-durable.ts:513 · chat`
- `src/lib/agent/run/foreshadow-suggestions-durable.ts:623 · chat`
- `src/lib/agent/run/history-agent-durable.ts:690 · chat`
- `src/lib/agent/run/inventory-extraction-durable.ts:1023 · chat`
- `src/lib/agent/run/reference-derived-durable.ts:724 · chat`
- `src/lib/agent/run/short-novel-durable.ts:312 · chat`
- `src/lib/agent/run/story-timeline-extraction-durable.ts:831 · chat`
- `src/lib/agent/run/world-group-authority.ts:42 · chat`
- `src/lib/agent/run/world-map-config-durable.ts:533 · chat`
- `src/lib/agent/story-arc-copilot.ts:1744 · chat`
- `src/lib/agent/story-core-copilot.ts:627 · chat`
- `src/lib/agent/worldview-field-copilot.ts:1019 · chat`
- `src/lib/ai-town/director-harness.ts:327 · chat`
- `src/lib/character-interaction/harness.ts:920 · chat`
- `src/lib/character-interaction/memory-review-harness.ts:89 · chat`
- `src/lib/character-interaction/situation-harness.ts:178 · chat`
- `src/lib/comic/durable-production.ts:579 · chat`
- `src/lib/evals/agent-harness/story-arc-main-path-browser.ts:102 · chat`
- `src/lib/evals/creative-reliability/browser.ts:91 · chat`
- `src/lib/generation/workflow-generation-node.ts:25 · ai.start`
- `src/lib/motion-drama/durable-production.ts:425 · chat`
- `src/lib/node-authoring/domain-execution.ts:784 · chat`
- `src/lib/node-authoring/domain-execution.ts:933 · chat`
- `src/lib/node-authoring/domain-execution.ts:934 · chat`
- `src/lib/node-authoring/domain-execution.ts:934 · chat`
- `src/lib/node-authoring/executor.ts:393 · chat`
- `src/lib/node-authoring/executor.ts:394 · chat`
- `src/lib/node-authoring/executor.ts:394 · chat`
- `src/lib/open-world/evolution-harness.ts:289 · chat`
- `src/lib/open-world/harness.ts:186 · chat`
- `src/lib/product-production/authoring-consultation.ts:196 · chat`
- `src/lib/product-production/capabilities.ts:331 · chat`
- `src/lib/screenplay/durable-production.ts:550 · chat`
- `src/lib/ttrpg/decision-harness.ts:162 · chat`
- `src/lib/ttrpg/gm-actor-harness.ts:499 · chat`
- `src/lib/ttrpg/gm-harness.ts:565 · chat`

### Appels non classés (à corriger impérativement)

- `src/lib/agent/story-arc-copilot.ts:1699 · chat`

## 5. Point d’entrée formel de l’IA (FormalAIEntryBindingV1)

Liaisons au niveau des opérations : 91. À l’exécution, chaque entryId est vérifié par rapport à sa category et à son Skill. Le contrat détermine les droits d’adoption. La valeur explicite outputModality=audio/image sélectionne respectivement l’exécuteur audio figé ou l’exécuteur d’aperçu temporaire d’image. Les points d’entrée texte laissent le champ sans valeur par défaut.

| entryId | Compétence | category | Périmètre | Proposition | Cible d’adoption | Appelant |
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
| `world.map.paint-preview` | `world-origin.map-config` | `geography.world-map-paint` | auxiliary / authoring-draft / image | `map-paint-image-preview` | Interdit | `src/lib/world-map/atlas/paint-preview.ts` |
| `work-cover.image.generate` | `inspiration.work-cover-image-v1` | `work-cover.image.generate` | formal / durable-run / image | `storyforge.work-cover.image-candidate@1` | `works` | `src/lib/work-cover/run.ts` |
| `node.worldview.field` | `world-origin.worldview-field` | `worldview.dimension` | formal / durable-run | `node-worldview-field-candidate` | `worldviews` | `src/lib/node-authoring/field-producer.ts` |
| `node.story-core.field` | `world-origin.story-core` | `story.core` | formal / durable-run | `node-story-core-field-candidate` | `storyCores` | `src/lib/node-authoring/field-producer.ts` |
| `chat.source-unit-confirmation` | `chat.source-unit-confirmation.v1` | `authoring.chat-source-unit-confirmation` | formal / durable-run | `chat-source-unit-confirmation` | `chatAuthoringDrafts` | `src/lib/character-interaction/source-unit-confirmation-harness.ts` |
| `chat.source-units` | `chat.source-units.v1` | `authoring.chat-source-units` | formal / durable-run | `chat-source-units` | Interdit | `src/lib/character-interaction/source-units-harness.ts` |
| `chat.source-units-review` | `chat.source-units-review.v1` | `authoring.chat-source-units-review` | formal / durable-run | `chat-source-units-review` | Interdit | `src/lib/character-interaction/source-units-harness.ts` |
| `chat.consultation` | `chat.consult.v2` | `authoring.chat-consultation` | formal / durable-run | `chat-plan` | `chatAuthoringDrafts` | `src/lib/character-interaction/consultation-harness.ts` |
| `chat.role-profile` | `chat.role-profile.v1` | `authoring.chat-role-profile` | formal / durable-run | `chat-role-profile` | `chatAuthoringDrafts` | `src/lib/character-interaction/role-profile-harness.ts` |
| `chat.source-review` | `chat.source-review.v1` | `authoring.chat-source-review` | formal / durable-run | `chat-source-review-suggestions` | Interdit | `src/lib/character-interaction/source-review-harness.ts` |
| `ttrpg.open.authoring-design` | `ttrpg.open.authoring-design.v1` | `authoring.ttrpg-open-design` | formal / durable-run | `ttrpg-open-authoring-design-creative-artifact` | `ttrpgAuthoringDrafts` | `src/lib/ttrpg/open-authoring-design-harness.ts` |
| `ttrpg.open.authoring-design.full` | `ttrpg.open.authoring-design.full.v1` | `authoring.ttrpg-open-design` | formal / durable-run | `ttrpg-open-authoring-design-creative-artifact` | `ttrpgAuthoringDrafts` | `src/lib/ttrpg/open-authoring-design-harness.ts` |
| `ttrpg.open.common-oracle-interpret` | `prose.ttrpg-open-common-oracle-interpret` | `runtime.ttrpg-open.common-oracle-interpret` | formal / product-runtime | `storyforge.ttrpg-open-common-oracle-candidate` | Interdit | `src/lib/ttrpg/open-intent-harness.ts` |
| `ttrpg.open.oracle-interpret` | `prose.ttrpg-open-oracle-interpret` | `runtime.ttrpg-open.oracle-interpret` | formal / product-runtime | `storyforge.ttrpg-open-oracle-candidate` | Interdit | `src/lib/ttrpg/open-intent-harness.ts` |
| `ttrpg.open.fact-normalize` | `prose.ttrpg-open-fact-normalize` | `runtime.ttrpg-open.fact-normalize` | formal / product-runtime | `storyforge.ttrpg-open-oracle-candidate` | Interdit | `src/lib/ttrpg/open-intent-harness.ts` |
| `ttrpg.open.intent` | `prose.ttrpg-open-intent` | `runtime.ttrpg-open.intent` | formal / product-runtime | `storyforge.ttrpg-open-intent-candidate` | Interdit | `src/lib/ttrpg/open-intent-harness.ts` |
| `ttrpg.open.companion` | `prose.ttrpg-open-companion` | `runtime.ttrpg-open.companion` | formal / product-runtime | `storyforge.ttrpg-open-intent-candidate` | Interdit | `src/lib/ttrpg/open-intent-harness.ts` |
| `ttrpg.open.kp` | `prose.ttrpg-open-kp` | `runtime.ttrpg-open.kp` | formal / product-runtime | `storyforge.ttrpg-open-kp-candidate` | Interdit | `src/lib/ttrpg/open-intent-harness.ts` |
| `ttrpg.open.local-voice` | `prose.ttrpg-open-local-voice` | `runtime.ttrpg-open.local-voice` | formal / product-runtime / audio | `storyforge.ttrpg-open-voice-candidate` | Interdit | `src/lib/ttrpg/open-voice-execution.ts` |
| `ttrpg.open.situation-propose` | `prose.ttrpg-open-situation-propose` | `runtime.ttrpg-open.situation-propose` | formal / product-runtime | `storyforge.ttrpg-open-situation-candidate` | Interdit | `src/lib/ttrpg/open-intent-harness.ts` |
| `ttrpg.open.entity-propose` | `prose.ttrpg-open-entity-propose` | `runtime.ttrpg-open.entity-propose` | formal / product-runtime | `storyforge.ttrpg-open-entity-candidate` | Interdit | `src/lib/ttrpg/open-intent-harness.ts` |
| `ttrpg.open.public-situation-propose` | `prose.ttrpg-open-public-situation-propose` | `runtime.ttrpg-open.public-situation-propose` | formal / product-runtime | `storyforge.ttrpg-open-public-situation-candidate` | Interdit | `src/lib/ttrpg/open-intent-harness.ts` |
| `ttrpg.open.brief` | `prose.ttrpg-open-brief` | `runtime.ttrpg-open.brief` | formal / product-runtime | `storyforge.ttrpg-open-brief-candidate` | Interdit | `src/lib/ttrpg/open-intent-harness.ts` |
| `extensions.generate` | `extensions.generate` | `extension.generate` | formal / durable-run | `extension-record-candidate` | `extensionRecords` | `src/lib/extensions/ai-run.ts` |
| `ai-town.authoring.consult` | `ai-town.consult.v1` | `authoring.ai-town-consult` | auxiliary / durable-run | `ai-town-settings-preview` | Interdit | `src/lib/ai-town/consultation.ts` |
| `longform.book.design` | `outline.longform-book-design` | `story.generate`<br/>`outline.volume`<br/>`outline.chapter` | formal / durable-run | `longform-book-design` | `works`<br/>`worldviews`<br/>`histories`<br/>`storyCores`<br/>`characters`<br/>`storyArcs`<br/>`outlineNodes`<br/>`detailedOutlines` | `src/lib/agent/run/longform-draft-writing.ts` |
| `longform.book.prose` | `prose.longform-book` | `chapter.content`<br/>`chapter.memory` | formal / durable-run | `longform-book-chapter` | `chapters` | `src/lib/agent/run/longform-draft-writing.ts` |
| `longform.draft.plan` | `outline.longform-draft-plan` | `outline.chapter` | formal / durable-run | `longform-draft-plan` | `outlineNodes` | `src/lib/agent/run/longform-draft-writing.ts` |
| `longform.draft.chapter` | `prose.longform-draft` | `chapter.content` | formal / durable-run | `longform-draft-chapter` | `chapters` | `src/lib/agent/run/longform-draft-writing.ts` |
| `prose.chapter.generate.v2` | `prose.generate.v2` | `chapter.content` | formal / durable-run | `chapter-task-draft-v2` | `chapters` | `src/lib/generation/chapter-generation-node.ts` |
| `prose.chapter.continue.v2` | `prose.continue.v2` | `chapter.continue` | formal / durable-run | `chapter-task-continuation-v2` | `chapters` | `src/lib/generation/chapter-generation-node.ts` |
| `prose.chapter.generate` | `prose.generate` | `chapter.content` | formal / durable-run | `chapter-draft` | `chapters` | `src/lib/generation/chapter-generation-node.ts` |
| `prose.chapter.continue` | `prose.continue` | `chapter.continue` | formal / durable-run | `chapter-continuation-draft` | `chapters` | `src/lib/generation/chapter-generation-node.ts` |
| `reference.analysis.private-chunk` | `inspiration.reference-analysis-private-chunk` | `reference.analysis` | auxiliary / authoring-draft | `private-reference-chunk-report` | Interdit | `src/lib/reference-analysis/pipeline.ts` |
| `prose.selection.execute` | `prose.selection-edit` | `chapter.toolbar`<br/>`chapter.deai` | formal / durable-run | `selection-edit-candidate` | `chapters` | `src/lib/agent/run/selection-edit-durable.ts` |
| `prose.selection.audit` | `prose.selection-check` | `chapter.toolbar` | auxiliary / durable-run | `selection-check-report` | Interdit | `src/lib/agent/run/selection-edit-durable.ts` |
| `prose.selection.polish` | `prose.selection-edit` | `chapter.polish` | auxiliary / authoring-draft | `selection-polish-preview` | Interdit | `src/components/editor/ChapterEditor.tsx` |
| `prose.selection.expand` | `prose.selection-edit` | `chapter.expand` | auxiliary / authoring-draft | `selection-expand-preview` | Interdit | `src/components/editor/ChapterEditor.tsx` |
| `prose.selection.deai` | `prose.selection-edit` | `chapter.deai` | auxiliary / authoring-draft | `selection-rewrite-preview` | Interdit | `src/components/editor/ChapterEditor.tsx` |
| `prose.chapter.memory.v2` | `prose.memory.v2` | `chapter.memory` | formal / durable-run | `chapter-memory-candidate-v2` | `chapters` | `src/lib/prose/post-adoption-runner.ts`<br/>`src/components/editor/ChapterEditor.tsx` |
| `prose.chapter.memory.manual.v2` | `prose.memory.v2` | `chapter.memory` | formal / durable-run | `chapter-memory-candidate-v2` | `chapters` | `src/lib/agent/run/chapter-memory-durable.ts` |
| `prose.chapter.organize.v2` | `prose.organize.v2` | `chapter.organize` | formal / durable-run | `chapter-organization-candidate-v2` | `stateCards`<br/>`temporalFacts`<br/>`itemLedger`<br/>`storyTimelineEvents`<br/>`characterRelations`<br/>`foreshadows`<br/>`storylineProgress`<br/>`storylineCrossings`<br/>`storyArcs` | `src/lib/prose/post-adoption-runner.ts`<br/>`src/components/editor/ChapterEditor.tsx` |
| `prose.review.quality` | `prose.quality-review` | `review.quality` | auxiliary / durable-run | `quality-review-report` | Interdit | `src/lib/prose/quality-transport.ts` |
| `prose.review.anti-ai` | `prose.quality-review` | `review.anti-ai` | auxiliary / durable-run | `anti-ai-review-report` | Interdit | `src/lib/prose/quality-transport.ts` |
| `prose.review.readability` | `prose.quality-review` | `review.readability` | auxiliary / durable-run | `readability-review-report` | Interdit | `src/lib/prose/quality-transport.ts` |
| `prose.chapter.quality-revise` | `prose.quality-revise` | `review.revise` | formal / durable-run | `prose-generation-candidate` | `chapters` | `src/lib/prose/quality-transport.ts` |
| `prose.review.recheck` | `prose.quality-recheck` | `review.quality` | auxiliary / durable-run | `quality-revision-recheck` | Interdit | `src/lib/prose/quality-transport.ts` |
| `prose.review.consistency` | `prose.review` | `review.consistency.fast`<br/>`review.consistency.deep` | auxiliary / durable-run | `consistency-audit-report` | Interdit | `src/lib/agent/run/consistency-audit-model.ts` |
| `world.map.concept` | `world-origin.map-config` | `geography.concept-map` | auxiliary / authoring-draft | `concept-map-svg` | Interdit | `src/lib/agent/geography-concept-preview.ts` |
| `outline.workshop.scan` | `outline.chapters` | `outline.workshop.scan` | formal / generation-node | `outline-workshop-scan` | Interdit | `src/lib/outline/workshop.ts` |
| `outline.workshop.motivation` | `outline.chapters` | `outline.workshop.motivation` | formal / generation-node | `outline-workshop-motivation` | Interdit | `src/lib/outline/workshop.ts` |
| `outline.workshop.collision` | `outline.chapters` | `outline.workshop.collision` | formal / generation-node | `outline-workshop-collision` | Interdit | `src/lib/outline/workshop.ts` |
| `outline.workshop.quality` | `prose.review` | `review.outline-workshop` | auxiliary / read-only | `outline-workshop-quality-report` | Interdit | `src/lib/outline/workshop.ts` |
| `outline.workshop.scenes` | `outline.chapters` | `outline.workshop.scenes` | formal / generation-node | `outline-workshop-scenes` | `outlineNodes` | `src/lib/outline/workshop.ts` |
| `outline.volume.generate` | `outline.volumes` | `outline.volume` | formal / durable-run | `volume-outline-candidate` | `outlineNodes` | `src/lib/outline/generation-node.ts` |
| `outline.chapter.generate` | `outline.chapters` | `outline.chapter` | formal / durable-run | `chapter-outline-candidate` | `outlineNodes` | `src/lib/outline/generation-node.ts`<br/>`src/lib/outline/chunked-session.ts` |
| `outline.chapter.review` | `outline.chapters` | `outline.review` | auxiliary / read-only | `outline-review-report` | Interdit | `src/lib/outline/chapter-reviewer.ts` |
| `outline.chapter.rewrite` | `outline.chapters` | `outline.rewrite` | formal / authoring-draft | `outline-rewrite-candidate` | `outlineNodes` | `src/lib/outline/chapter-reviewer.ts` |
| `outline.chunked.generate` | `outline.chapters` | `outline.chunked-direction`<br/>`outline.chunked-chapters` | formal / authoring-draft | `chunked-outline-candidate` | `outlineNodes` | `src/lib/outline/chunked-generator.ts` |
| `outline.detail.scene` | `outline.details` | `detail.scene` | formal / durable-run | `detailed-outline-candidate` | `detailedOutlines` | `src/components/outline/useDetailedOutlineGenerationController.ts`<br/>`src/lib/outline/detail-generation.ts` |
| `outline.detail.enhance` | `outline.details` | `detail.enhance` | formal / durable-run | `detailed-outline-enhancement` | `detailedOutlines` | `src/components/outline/useDetailedOutlineGenerationController.ts`<br/>`src/lib/outline/detail-generation.ts`<br/>`src/lib/agent/detailed-outline-authoring.ts` |
| `outline.detail.batch` | `outline.details` | `detail.enhance` | formal / durable-run | `detailed-outline-batch-candidate` | `detailedOutlines` | `src/lib/ai/batch-detail-runner.ts` |
| `world.scene.verify` | `world-origin.review` | `scene.verify` | auxiliary / read-only | `scene-verification-report` | Interdit | `src/lib/scene-verification.ts` |
| `eval.context-compression` | `prose.review` | `eval.h17.compression`<br/>`eval.h17.generation` | evaluation / eval-only | `context-compression-eval-artifact` | Interdit | `src/components/settings/HarnessEvalPanel.tsx` |
| `eval.long-consistency.verifier` | `prose.review` | `eval.h4.verifier` | evaluation / eval-only | `long-consistency-verdict` | Interdit | `src/components/settings/HarnessEvalPanel.tsx` |
| `eval.long-consistency.adjudicator` | `prose.review` | `eval.h4.verifier` | evaluation / eval-only | `consistency-subtype-adjudication` | Interdit | `src/components/settings/HarnessEvalPanel.tsx` |
| `eval.races-gateway.grader` | `prose.review` | `eval.race6.blind-grader` | evaluation / eval-only | `races-gateway-blind-grade` | Interdit | `src/components/settings/RacesGatewayEvalPanel.tsx` |
| `eval.text-open-world.runtime-ai-grader` | `prose.review` | `eval.text-open-world.runtime-ai-grader` | evaluation / eval-only | `text-open-world-runtime-ai-semantic-grade` | Interdit | `src/lib/evals/open-world-runtime/judge.ts` |
| `eval.text-open-world.release-calibration-grader` | `prose.review` | `review.text-open-world.release-calibration-grader` | evaluation / eval-only | `text-open-world-release-calibration-grade` | Interdit | `src/lib/open-world/creator-quality-calibration.ts` |
| `prompt.examples.generate` | `inspiration.review` | `prompt.examples` | auxiliary / authoring-draft | `prompt-example-draft` | Interdit | `src/components/settings/prompt/PromptExamplesEditor.tsx` |
| `prompt.workflow.step` | `inspiration.review` | `*` | experimental / experimental | `prompt-workflow-step-draft` | Interdit | `src/lib/generation/workflow-generation-node.ts` |
| `style.calibration.preview` | `prose.style-learn` | `style.calibrate` | auxiliary / authoring-draft | `style-calibration-preview` | Interdit | `src/lib/style/calibration-preview.ts` |
| `text-open-world.creator-brief.consult` | `text-open-world.creator-brief-consult.v1` | `authoring.text-open-world-creator-brief` | formal / durable-run | `text-open-world-creator-brief-synthesis` | Interdit | `src/lib/open-world/creator-brief.ts` |
| `text-open-world.creator-artifact.modify` | `text-open-world.creator-artifact-edit.v1` | `authoring.text-open-world-creator-artifact-edit` | formal / durable-run | `text-open-world-creator-edit-patch` | Interdit | `src/lib/open-world/creator-artifact-edit.ts` |
| `text-open-world.runtime.intent` | `prose.text-open-world-runtime-intent` | `runtime.text-open-world.intent` | formal / product-runtime | `storyforge.text-open-world.runtime-intent-candidate` | Interdit | `src/lib/open-world/runtime-ai-execution.ts` |
| `text-open-world.runtime.dialogue` | `prose.text-open-world-runtime-dialogue` | `runtime.text-open-world.dialogue` | formal / product-runtime | `storyforge.text-open-world.runtime-dialogue-candidate` | Interdit | `src/lib/open-world/runtime-ai-execution.ts` |
| `text-open-world.runtime.expression` | `prose.text-open-world-runtime-expression` | `runtime.text-open-world.expression` | formal / product-runtime | `storyforge.text-open-world.runtime-expression-candidate` | Interdit | `src/lib/open-world/runtime-ai-execution.ts` |
| `text-open-world.runtime.quest-packaging` | `prose.text-open-world-runtime-quest-packaging` | `runtime.text-open-world.quest-packaging` | formal / product-runtime | `storyforge.text-open-world.runtime-quest-packaging-candidate` | Interdit | `src/lib/open-world/runtime-ai-execution.ts` |
| `text-open-world.runtime.direction` | `prose.text-open-world-runtime-direction` | `runtime.text-open-world.direction` | formal / product-runtime | `storyforge.text-open-world.runtime-direction-candidate` | Interdit | `src/lib/open-world/runtime-ai-execution.ts` |
| `text-open-world.runtime.memory` | `prose.text-open-world-runtime-memory` | `runtime.text-open-world.memory` | formal / product-runtime | `storyforge.text-open-world.runtime-memory-candidate` | Interdit | `src/lib/open-world/runtime-ai-execution.ts` |
| `import.document-chunk.parse` | `inspiration.document-import-parse` | `import.parse-chunk` | formal / durable-run | `document-import-chunk-candidate` | Interdit | `src/lib/import/document-parse-durable.ts` |
| `import.reference-chunk.parse.private` | `inspiration.document-import-parse` | `import.parse-chunk` | formal / durable-run | `document-import-chunk-candidate` | Interdit | `src/lib/import/document-parse-durable.ts` |

### Monde ouvert textuel : responsabilités des trois volets et limites de l’intervention humaine

Les responsabilités principales des tâches sont générées à partir de `src/lib/open-world/responsibility-contract.ts`. La matrice de ce fichier fait foi pour déterminer le propriétaire unique et les consommateurs de chaque artefact partagé entre domaines de responsabilité. Ces domaines n’ajoutent pas d’agents et ne modifient ni les six types de files d’ordonnancement d’origine, ni les plans figés, ni les autorisations des modèles.

| Domaine de responsabilité | Tâches sous responsabilité principale (les tâches multimédias facultatives ne sont exécutées que si elles figurent dans le plan gelé) |
|---|---|
| Production du contenu de jeu / `game-content` | `p0.source-lock`, `p1.source-curation`, `p2.experience-design`, `p3.story-architecture`, `p4.region-skeleton`, `p5.mainline`, `p6.significant-threads`, `p7.region-narrative-packs`, `p8.quest-skeletons`, `p8f.quest-finalize`, `p9.scene-scripts`, `v2.semantic-review` |
| Configuration du système du produit / `product-system` | `p2.gameplay-ruleset`, `p2.presentation-profile`, `p4.player-build`, `p8.catalog.progression`, `p8.catalog.encounters`, `p8.catalog.items-rewards`, `p8.catalog.crafting-economy`, `p8.catalog.npc-runtime`, `p8.catalog.map-interactions`, `p10.system-finalize`, `v1.deterministic-preflight`, `v2.balance-review`, `v3.runtime-package`, `qa.release` |
| Production de ressources multimédias / `media` | `media.visual`, `media.audio` |

L’état des trois volets ne consulte que les preuves formelles de l’ordonnanceur et des artefacts. V3 fige le hachage de la source après les vérifications existantes. L’auteur doit confirmer explicitement chaque image ; ni le modèle ni les statistiques ne peuvent signer à sa place. Les statistiques d’expérience locale ne consultent que les événements de la branche actuelle et les intentions candidates vérifiées, sans ajouter d’appels au modèle, d’écritures à l’exécution ni de réécritures dans le monde. Voir le [plan de mise en œuvre de la mise en produit](roadmap/TEXT-OPEN-WORLD-IMPLEMENTATION-PLAN.md).

---

Généré à partir du commit `74373498d`
