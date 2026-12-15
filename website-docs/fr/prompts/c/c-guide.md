<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="using-fiction-prompts-in-storyforge" class="project-doc-anchor" aria-hidden="true"></span><span id="comment-storyforge-utilise-les-prompts-d-ecriture-de-romans" class="project-doc-anchor" aria-hidden="true"></span>Comment StoryForge utilise les prompts d’écriture de romans {#小说-prompt-在-storyforge-中的调用方式}
::: tip Source de la migration
Cette page a été convertie en Markdown à partir des prompts d’origine au format Word, en conservant autant que possible la structure, la terminologie, les tableaux et les exemples. Ces prompts sont des ressources de création et de méthode, et non les seuls modèles exécutés par le code actuel de StoryForge. Pour le comportement réel du produit, le dépôt et l’interface actuels font foi.
:::




Ce guide explique comment utiliser le système de prompts pour l’écriture de romans dans le flux de travail de StoryForge. Chaque étape suit le processus « préparer les éléments → exécuter le prompt → vérifier les résultats → choisir quoi retenir », afin qu’une seule génération n’écrase pas toutes les décisions créatives.

## <span id="_1-three-project-parameters" class="project-doc-anchor" aria-hidden="true"></span><span id="_1-definir-trois-parametres-du-projet-avant-de-commencer" class="project-doc-anchor" aria-hidden="true"></span>1. Définir trois paramètres du projet avant de commencer {#一、开始前确定三个项目参数}

1.  **Format de longueur** : fiction longue, fiction courte ou fiction de longueur courte à moyenne.

2.  **Mode de livraison** : manuscrit complet, rédaction par volumes ou publication en feuilleton continu.

3.  **Choisir un genre principal** : Choisissez un genre principal et utilisez les autres en complément, sans charger toutes les règles à la fois.

Ces trois paramètres déterminent quels prompts appeler ensuite, quelle quantité de contexte préparer et quelles règles ne doivent pas être intégrées à l’œuvre en cours.

## <span id="_2-stages-and-workspaces" class="project-doc-anchor" aria-hidden="true"></span><span id="_2-correspondance-entre-les-etapes-et-les-espaces-de-travail" class="project-doc-anchor" aria-hidden="true"></span>2. Correspondance entre les étapes et les espaces de travail {#二、阶段与工作区对应}

|                 |                                |                                |                                |
|-----------------|--------------------------------|--------------------------------|--------------------------------|
| **Étape** | **À préparer dans StoryForge** | **Principaux résultats du prompt** | **À vérifier avant adoption** |
| P00 Brief de création | Idée de projet, longueur, genre, sujets à exclure | Brief de la mission d’écriture, questions à trancher | Les objectifs de l’auteur sont-ils fidèlement exprimés ? |
| P01 Organisation des inspirations | Notes d’inspiration, documents de référence, images et fragments | Fiches d’idées originales, pistes de combinaison | Les mécanismes sont-ils conservés et les marques distinctives des sources supprimées ? |
| P02 Positionnement de l’œuvre | Genre, lectorat cible, expérience recherchée | Promesse au lectorat, mécanismes de différenciation | La promesse est-elle précise et réalisable ? |
| P03 Noyau du récit | Concepts envisagés, idées de personnages et d’univers | Conflit central, prémisse narrative, question thématique | Ce noyau peut-il continuer à susciter des choix et des conséquences ? |
| P04 Recherche documentaire | Questions de recherche, règles de l’univers, exigences factuelles | Limites factuelles, conditions exploitables, effets sur l’intrigue | Les faits établis sont-ils distingués des hypothèses de création ? |
| P05 Construction de l’univers | Noyau du récit, géographie, institutions, règles régissant les capacités | Chaînes de cause à effet dans l’univers, détails du quotidien, contraintes | L’univers pèse-t-il réellement sur les choix des personnages ? |
| P06 Système de personnages | Noyau du récit, pressions exercées par l’univers, ébauches de personnages | Motivations, relations, arcs et états à chaque étape | Le comportement des personnages confirme-t-il leur caractérisation ? |
| P07 Moteur de l’intrigue | Objectifs des personnages, conditions du conflit, fils narratifs | Échelle d’escalade, matrice d’information, collisions entre fils narratifs | L’escalade découle-t-elle de choix plutôt que de coïncidences ? |
| P08 Structure de l’ensemble du livre | Noyau du récit, arcs des personnages, orientation du dénouement | Tournants du livre, point culminant et progression vers la résolution des attentes | La structure sert-elle ce récit en particulier ? |
| P09 Planification selon la longueur | Structure de l’ensemble du livre, mode de livraison | Plans des tomes pour la fiction longue, condensation pour la fiction courte ou plan de publication en série | Seules les règles correspondant à la longueur sont-elles activées ? |
| P10 Planification des chapitres et des scènes | Fonction du chapitre, états des personnages, indices préparatoires et émotions | Objectifs des chapitres, fiches de scène, titres des chapitres | Chaque scène produit-elle un changement clair ? |
| P11 Rédaction du texte | Plan du chapitre, plan détaillé, informations de continuité et style | Premier chapitre, suite, dialogues, actions et narration | Le texte respecte-t-il les faits établis dans le récit et les états des personnages ? |
| P12 Suivi de la continuité | Texte du chapitre et faits établis | Résumé, éléments de passation, changements d’état, chronologie | Chaque changement est-il attesté dans le texte ? |
| P13 Révision structurelle | Plan du livre, résumés, texte et faits | Diagnostic structurel, priorités et plan de restructuration | Les problèmes sont-ils confirmés avant la réécriture ? |
| P14 Révision de la langue | Texte sélectionné, objectifs de révision, règles de style | Réécriture des scènes, des dialogues, du point de vue et du rythme | Les modifications dépassent-elles le périmètre autorisé ? |
| P15 Validation auprès du lectorat | Premier chapitre, extraits, promesse du genre | Évolution de la compréhension, écarts par rapport aux attentes, risques de lecture | Les jugements simulés sont-ils traités comme des risques plutôt que comme des faits ? |
| P16 Présentation et livraison | Noyau du récit, plan et résumés des chapitres | Titre du livre, texte de présentation, synopsis, étiquettes | La présentation fait-elle une promesse fidèle à l’œuvre tout en limitant les révélations ? |
| P17 Gestion des prompts | Prompts, entrées et sorties, versions adoptées et retours | Bilans d’exécution, comparaisons de versions et tests | Plusieurs types d’exemples étayent-ils le passage à la version suivante ? |

## <span id="_3-minimum-prose-context" class="project-doc-anchor" aria-hidden="true"></span><span id="iii-dossier-d-information-minimal-pour-rediger-le-texte-principal" class="project-doc-anchor" aria-hidden="true"></span>III. Dossier d’information minimal pour rédiger le texte principal {#三、正文写作需要的最小信息包}

Lors de la génération du texte du chapitre, préparer en priorité les éléments directement liés à ce chapitre :

1.  Objectifs et plan détaillé de ce chapitre.

2.  Vérifiez la concordance entre la fin du chapitre précédent, la transition entre les chapitres et le plan du chapitre précédent.

3.  Résumés des chapitres récents et extraits de passages éloignés du manuscrit en rapport avec ce chapitre.

4.  Personnages présents, relations, état actuel et faits confirmés.

5.  Règles du monde, lieux, objets et limites des capacités qui concernent ce chapitre.

6.  Indices annonciateurs et fils narratifs à développer ou à ne pas dénouer prématurément.

7.  Position dans le temps, ordre des actions et possession des objets importants.

8.  Les exigences de l’auteur en matière de style d’écriture et les exemples nécessaires de la façon dont les personnages s’expriment.

S’il y a trop d’informations, classez-les selon leur pertinence pour le chapitre en cours, le degré de certitude des faits et les conséquences d’une erreur. Ne gardez pas simplement le texte le plus récent et n’incluez pas non plus toute l’œuvre sans distinction dans un seul appel.

## <span id="_4-four-prompt-types" class="project-doc-anchor" aria-hidden="true"></span><span id="_4-traitement-des-quatre-types-de-prompts" class="project-doc-anchor" aria-hidden="true"></span>4. Traitement des quatre types de prompts {#四、四类-prompt-的处理方式}

### <span id="generation" class="project-doc-anchor" aria-hidden="true"></span><span id="type-generatif" class="project-doc-anchor" aria-hidden="true"></span>Type génératif {#生成型}

Générez d’abord des propositions, puis vérifiez leur structure, les faits et leur format. L’auteur choisit ensuite lesquelles accepter. Cela vaut pour le cœur du récit, l’univers, les personnages, le plan et le texte narratif.

### <span id="extraction" class="project-doc-anchor" aria-hidden="true"></span><span id="type-extractif" class="project-doc-anchor" aria-hidden="true"></span>Type extractif {#抽取型}

Exigez que chaque résultat puisse être relié à un élément probant du texte principal et listez les contradictions à part. S’applique aux résumés de chapitres, à l’état des personnages, aux objets, aux chronologies et aux indices annonciateurs.

### <span id="diagnosis" class="project-doc-anchor" aria-hidden="true"></span><span id="type-diagnostique" class="project-doc-anchor" aria-hidden="true"></span>Type diagnostique {#诊断型}

Par défaut, le résultat se limite aux problèmes, aux preuves, à leur impact et aux pistes de correction. Il ne modifie pas directement les faits du récit. Il convient à la révision structurelle, aux vérifications de continuité et à la validation par les lecteurs.

### <span id="revision" class="project-doc-anchor" aria-hidden="true"></span><span id="type-de-revision" class="project-doc-anchor" aria-hidden="true"></span>Type de révision {#修订型}

Conservez le manuscrit d’origine, définissez les objectifs de la révision et le périmètre des modifications autorisées, puis comparez les versions avant et après révision avant de confirmer le report des modifications dans le manuscrit. Convient aux restructurations d’ensemble, aux réécritures de scènes et aux révisions de la langue.

## <span id="_5-recommended-routes" class="project-doc-anchor" aria-hidden="true"></span><span id="_5-sequence-d-appels-recommandee" class="project-doc-anchor" aria-hidden="true"></span>5. Séquence d’appels recommandée {#五、推荐调用路线}

### <span id="new-longform" class="project-doc-anchor" aria-hidden="true"></span><span id="creer-une-fiction-longue" class="project-doc-anchor" aria-hidden="true"></span>Créer une fiction longue {#新建长篇}

P00 → P02 → P03 → P05/P06/P07 en boucle → P08 → P09L → P10/P11/P12 en boucle → P13/P14/P15 → P16

### <span id="serial-longform" class="project-doc-anchor" aria-hidden="true"></span><span id="fiction-longue-publiee-en-feuilleton" class="project-doc-anchor" aria-hidden="true"></span>Fiction longue publiée en feuilleton {#连载长篇}

Activez P09R dans le parcours de fiction longue. Les paramètres de publication en feuilleton n’influent que sur les gratifications de lecture, les points de coupure et le rythme de production. Ils ne priment pas sur la logique des personnages, les règles du monde ni les faits établis dans le texte principal.

### <span id="short-fiction" class="project-doc-anchor" aria-hidden="true"></span><span id="fiction-courte" class="project-doc-anchor" aria-hidden="true"></span>Fiction courte {#短篇}

P00 → P01/P03 → P09S → P10 (version allégée) → P11 → P14/P15 → P16

### <span id="existing-prose-revision" class="project-doc-anchor" aria-hidden="true"></span><span id="revision-du-texte-existant" class="project-doc-anchor" aria-hidden="true"></span>Révision du texte existant {#已有正文修订}

P13 Diagnostic d’ensemble → P12 Audit de continuité → P14 Révision ciblée → P15 Validation par la lecture → P16 Préparation du dossier final

## <span id="_6-adoption-principles" class="project-doc-anchor" aria-hidden="true"></span><span id="_6-principes-d-acceptation-des-resultats" class="project-doc-anchor" aria-hidden="true"></span>6. Principes d’acceptation des résultats {#六、结果采纳原则}

1.  Les faits confirmés dans le texte principal priment sur les anciens plans et les conventions du genre.

2.  Les décisions explicites de l’auteur priment sur les propositions de l’IA.

3.  Confirmez les résultats structurés séparément pour chaque cible, par exemple les personnages, les relations, les indices annonciateurs ou la chronologie, sans utiliser un même bloc de texte libre pour modifier plusieurs domaines à la fois.

4.  Les éléments contradictoires, manquants ou incertains sont d’abord soumis à vérification ; ils ne sont pas automatiquement complétés et présentés comme des faits.

5.  Conserver les versions d’origine du texte principal et des éléments clés de l’univers avant d’y répercuter les modifications, afin de pouvoir comparer les versions et revenir en arrière.

6.  Pour les œuvres comportant plusieurs mondes, chronologies ou points de vue, vous devez vérifier que le résultat relève bien du monde, de la période et des personnages concernés.

## <span id="_7-common-mistakes" class="project-doc-anchor" aria-hidden="true"></span><span id="_7-erreurs-courantes" class="project-doc-anchor" aria-hidden="true"></span>7. Erreurs courantes {#七、常见错误}

- Générer directement des chapitres par lots alors que le cœur du récit n’est pas encore stabilisé.

- Fourrer sans distinction toute la documentation sur l’univers, les personnages et l’histoire dans chaque appel de génération du texte du manuscrit.

- Exécuter simultanément plusieurs tâches qui modifient le même personnage ou le même chapitre.

- Consignez directement les recommandations du diagnostic dans le projet comme s’il s’agissait de faits.

- Les règles pour la fiction longue, la fiction courte et la fiction en feuilleton sont activées simultanément.

- Vérifier uniquement si le texte est bien rédigé, sans vérifier la causalité, la continuité ni les enregistrements auxquels appartiennent les champs.

- Ne pas mettre à jour l’état des personnages, la chronologie et les plans pour la suite après avoir révisé le texte principal.

## <span id="_8-completion-standard" class="project-doc-anchor" aria-hidden="true"></span><span id="_8-criteres-d-achevement" class="project-doc-anchor" aria-hidden="true"></span>8. Critères d’achèvement {#八、完成标准}

Un appel de prompt n’est terminé que si le périmètre des entrées est clair, le format de sortie est complet, aucun fait n’a été modifié sans autorisation, les conflits sont signalés, le résultat relève du bon périmètre de projet, l’auteur a décidé de l’accepter ou de l’écarter et les informations dont dépend la suite ont été mises à jour en conséquence.
