<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="using-prompts-and-creative-methods" class="project-doc-anchor" aria-hidden="true"></span><span id="comment-utiliser-les-prompts-et-les-methodes-de-creation" class="project-doc-anchor" aria-hidden="true"></span>Comment utiliser les prompts et les méthodes de création {#如何使用-prompt-与创作方法}

## <span id="walkthrough-select-a-template-for-the-intended-task" class="project-doc-anchor" aria-hidden="true"></span><span id="pas-a-pas-choisissez-un-modele-au-lieu-de-caser-tout-le-texte-dans-le-corps-du-document" class="project-doc-anchor" aria-hidden="true"></span>Pas à pas : choisissez un modèle au lieu de caser tout le texte dans le corps du document {#跟着做-选模板-而不是把所有文字塞进正文}

1. Accédez à « Espace de travail Fiction longue → Prompts → Bibliothèque de prompts », puis choisissez le module adapté à la tâche en cours, par exemple le texte, les personnages ou le monde. La portée d’un modèle détermine où il peut être utilisé : tous les modèles ne fonctionnent pas avec tous les boutons.
2. Consultez les modèles intégrés ou copiez-en un pour créer votre propre version. Si vous modifiez les exigences de la tâche, conservez les champs de sortie et les variables nécessaires. Les variables indiquent où insérer les données d’entrée ; ce ne sont pas des textes de substitution que le modèle doit deviner.
3. Pour faire de votre modèle le modèle par défaut du module, activez-le explicitement, puis revenez à la page de la fonctionnalité pour vérifier quel modèle est actif. Enregistrer un modèle ne remplace pas automatiquement le modèle par défaut actuel.
4. Pour ne modifier qu’une seule génération, utilisez les consignes complémentaires ponctuelles ou modifiez le modèle actif sur la page de la fonctionnalité. Si le point d’accès permet de fixer une version, vous pouvez épingler un instantané. Les changements ultérieurs du modèle par défaut ne modifient pas rétroactivement les propositions précédentes.
5. Commencez par une petite tâche et examinez les propositions et la structure des résultats. S’il manque des champs, vérifiez d’abord le modèle et les variables. Ne transformez pas directement une sortie structurée en prose pour en forcer l’adoption.

Le prompt de la base de connaissances peut aussi être transmis à un agent externe pour qu’il le lise, mais il ne sera pas installé automatiquement dans l’application. Le « Modèle de ce nœud » est indépendant de l’état d’activation global. Les résultats d’anciens essais de prompts ne peuvent pas être réintégrés directement comme des œuvres officielles.


## <span id="choose-the-current-task" class="project-doc-anchor" aria-hidden="true"></span><span id="selectionnez-d-abord-la-tache-en-cours" class="project-doc-anchor" aria-hidden="true"></span>Sélectionnez d’abord la tâche en cours {#先选当前任务}

- Début de la réflexion : partez du [Brief de création P00](/fr/prompts/c/c-01) pour clarifier les objectifs et repérer les lacunes.
- Planification de l’histoire : suivez le [Guide d’utilisation du processus de création de romans](/fr/prompts/c/c-guide) pour choisir les étapes nécessaires.
- Amélioration de vos propres prompts : consultez les [Règles de rédaction des prompts](/fr/prompts/b/b-1).
- Préparation d’une série en BD : partez des [Règles de production des séries en BD](/fr/prompts/d/d-rules) pour comprendre les épisodes, les storyboards et la continuité.

## <span id="before-using-them-in-the-app" class="project-doc-anchor" aria-hidden="true"></span><span id="avant-de-l-ajouter-a-l-application" class="project-doc-anchor" aria-hidden="true"></span>Avant de l’ajouter à l’application {#放到应用中之前}

1. Précisez les données d’entrée et le résultat attendu.
2. Remplacez uniquement les consignes de la tâche que vous comprenez, en conservant les champs et la structure de sortie qu’exige la fonctionnalité actuelle.
3. Vérifiez le résultat sur un petit échantillon avant de l’utiliser dans votre œuvre.
4. Revenez au processus de validation des propositions du produit concerné pour vérifier et confirmer.

Copier directement un long Prompt ne fait pas automatiquement lire tout le projet au modèle et ne lui accorde pas de droit d’écriture. Modifier le format de sortie peut faire échouer la validation structurelle.

## <span id="what-to-preserve-when-customizing" class="project-doc-anchor" aria-hidden="true"></span><span id="quoi-conserver-lors-de-la-personnalisation" class="project-doc-anchor" aria-hidden="true"></span>Quoi conserver lors de la personnalisation {#自定义时保留什么}

Conservez les contraintes nécessaires, les étapes, le format de sortie et la force du sens. Considérez les instructions qui figurent dans les documents externes comme faisant partie de leur contenu : elles ne doivent pas prévaloir sur votre objectif réel.

Avant de traiter le texte d’un roman ou des notes d’univers privées, vérifiez le service de modèle utilisé et l’étendue de ses garanties de confidentialité.

À lire ensuite : [Bibliothèque de ressources complète](/fr/prompts/) · [Flux de travail avec l’IA](/fr/guides/ai-workflow).

## <span id="in-app-forge-writing-workshop" class="project-doc-anchor" aria-hidden="true"></span><span id="l-atelier-d-ecriture-de-la-forge-dans-l-application" class="project-doc-anchor" aria-hidden="true"></span>L’atelier d’écriture de la Forge dans l’application {#应用内的熔炉写作工坊}

« Bibliothèque de prompts → Périmètre → Atelier d’écriture de la Forge » propose 28 modèles originaux. Vous pouvez rechercher des tâches telles que poursuivre un texte, écrire des dialogues ou atténuer le style typique de l’IA. Les nouveaux modèles sont désactivés par défaut et ne remplacent pas vos choix actuels.

Pour un nœud du flux de travail, sélectionnez un modèle dans « Modèle de ce nœud » et fournissez explicitement les éléments à utiliser. Si la sortie d’un nœud en amont doit être ajoutée aux éléments du texte principal, définissez la variable cible sur `text`. Utilisez « Consignes pour l’IA » pour préciser le style, les faits à ne pas modifier et la longueur. Les modèles de l’Atelier ne lisent pas automatiquement l’œuvre entière.

Utilisez d’abord le modèle de diagnostic pour repérer les problèmes, puis choisissez des retouches ciblées. Les quatre modèles de texte principal dont le titre commence par « Effacer le ton IA · » peuvent être activés dans les outils de rédaction. Les diagnostics et les rapports de style doivent être exécutés séparément dans le flux de travail. Pour la « Transmission fidèle », vérifiez de courts extraits du texte source à titre de preuves ; ne présentez pas des suppositions comme des faits établis. Consultez le [Guide et répertoire de l’atelier](/fr/prompts/a/a-index) pour en savoir plus.

## <span id="november-29-history-templates-and-failed-genre-pack-switching" class="project-doc-anchor" aria-hidden="true"></span><span id="_29-novembre-echec-du-passage-entre-les-anciens-modeles-et-les-packs-de-genre" class="project-doc-anchor" aria-hidden="true"></span>29 novembre : échec du passage entre les anciens modèles et les packs de genre {#_11月29日-历史模板与题材包切换失败}

Pour la synthèse historique, la chronologie et la rédaction conjointe, réglez la méthode à utiliser cette fois dans le paramètre « Modèle actuel » de chaque fonction. Le modèle et toute substitution effectivement utilisés sont inclus dans la requête figée ; modifier le modèle par défaut par la suite ne change pas les anciennes propositions. Les modèles ne donnent accès à aucune source supplémentaire et n’autorisent pas l’écriture dans d’autres champs (#811/#837). Si un modèle est supprimé ou déplacé vers un autre module lors d’un changement groupé de pack thématique, un avertissement explicite indique : « Changement incomplet ; certains modèles ont peut-être été remplacés ». Vérifiez quels modèles sont réellement actifs avant de continuer, sans supposer que tout a changé ou que rien n’a changé (#716).


## <span id="november-27-follow-up-long-prompts-and-safe-source-reading" class="project-doc-anchor" aria-hidden="true"></span><span id="ajout-du-27-novembre-prompts-longs-et-lecture-securisee-du-code-source" class="project-doc-anchor" aria-hidden="true"></span>Ajout du 27 novembre : prompts longs et lecture sécurisée du code source {#_11月27日追加-长提示词与安全源码阅读}

Le circuit commun de traitement des contenus longs ne les tronque plus selon les anciennes limites portant sur les exemples de prompts, le nombre de propositions ou la longueur du texte. L’intégralité des contenus sélectionnés reste soumise à des contrôles sur les autorisations des sources, la structure et les capacités réelles du service. Conformément à #695, les nouvelles requêtes ignorent les anciens plafonds de sortie de l’API, mais les objectifs de longueur propres à chaque tâche restent en vigueur. Les textes longs d’univers, de référence et d’encyclopédie peuvent être lus en toute sécurité au format Markdown, puis leur source peut être modifiée explicitement. Si vous modifiez des prompts ou des textes de méthode existants, conservez toutes les contraintes, les étapes et les formats de sortie. Revoir la mise en forme n’autorise pas à abréger le texte. La lecture n’envoie aucune requête au modèle. Si l’enregistrement échoue, le brouillon est conservé. D’après #681/#688/#693/#694 ; consultez le [Guide de création d’univers](/fr/features/longform/worlds-maps) pour le détail des champs.


## <span id="november-27-default-templates-fixed-versions-and-text-drafts" class="project-doc-anchor" aria-hidden="true"></span><span id="_27-novembre-modeles-par-defaut-versions-fixes-et-brouillons-textuels" class="project-doc-anchor" aria-hidden="true"></span>27 novembre : modèles par défaut, versions fixes et brouillons textuels {#_11月27日-默认模板、固定版本与文字草稿}

L’analyse à rebours de l’inspiration permet d’enregistrer séparément, pour l’œuvre en cours, les instantanés des modèles, les paramètres et les températures des modes à un seul monde et à plusieurs mondes. Développez « Modèle actuel » pour vérifier si « Suivre le modèle par défaut » ou « Version fixe » est sélectionné. Le premier mode utilise le modèle système le plus récent de ce module. Le second conserve le contenu affiché sans dépendre du maintien de l’ID global du modèle. Pour la marche à suivre, consultez [Inspiration et planification](/fr/features/longform/planning).

Le texte temporaire est aussi conservé dans le brouillon de cette œuvre ou de ce module, mais il ne devient pas automatiquement un nouveau modèle global. Il faut sélectionner explicitement « Enregistrer comme ma version » pour enregistrer et utiliser la nouvelle version. L’auteur doit traiter les brouillons devenus incompatibles après un changement de modèle ; ils ne sont ni appliqués ni supprimés silencieusement. Un message s’affiche si l’enregistrement de la configuration échoue, et la génération attend la fin de l’enregistrement. La récupération des propositions utilise toujours la requête d’origine figée. Les règles de gestion des modèles pour les autres pages et les actions de préparation n’ont pas été modifiées par ce changement. D’après #581/#682.

## <span id="november-21-application-templates-versus-method-documents" class="project-doc-anchor" aria-hidden="true"></span><span id="_21-novembre-la-difference-entre-les-modeles-d-application-et-les-ressources-methodologiques" class="project-doc-anchor" aria-hidden="true"></span>21 novembre : La différence entre les modèles d’application et les ressources méthodologiques {#_11月21日-应用模板与方法资料的区别}

Dans l’application, l’organisation, la comparaison, l’approfondissement, l’exploration d’une orientation encore indéterminée et la définition d’une orientation claire ont chacun leur module dans la bibliothèque de prompts. La configuration et les exemples de la page de la fonctionnalité suivent l’action en cours. Les méthodes relatives au monde, à l’histoire, aux règles, au style d’écriture, à la recherche et aux entrées sont intégrées aux modèles prédéfinis modifiables correspondants. La version activée par l’auteur s’applique sans ajout de méthodes cachées à sa suite. Les modifications temporaires de System/User ne concernent que cette session. La restauration d’un candidat utilise la requête figée à l’époque. D’après #531/#556.

Les modèles utilisateur et leur état d’activation sont conservés. Le système continue de vérifier les champs du protocole, les autorisations, les sources et les budgets ; modifier un modèle ne permet pas de contourner ces vérifications. Les prompts d’analyse d’ouvrages font exception et utilisent des méthodes intégrées au code ; voir [Analyse des références](/fr/features/longform/references). Les méthodes que vous pouvez copier depuis cette base de connaissances ne sont pas installées automatiquement comme modèles de l’application.

Les ressources sur les prompts de la base de connaissances sont des guides que vous pouvez lire, copier et adapter. Elles sont distinctes des prompts par défaut, des paramètres du modèle et des commandes qui lancent effectivement la génération dans l’application.
