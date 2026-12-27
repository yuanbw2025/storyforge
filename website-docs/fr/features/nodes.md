---
productId: authoring.nodes
status: preview
lastVerified: 2026-12-27
---
<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="node-authoring" class="project-doc-anchor" aria-hidden="true"></span><span id="creation-par-nœuds" class="project-doc-anchor" aria-hidden="true"></span>Création par nœuds {#节点创作}

## <span id="reviser-un-seul-paragraphe-et-verifier-le-texte-original" class="project-doc-anchor" aria-hidden="true"></span>Réviser un seul paragraphe et vérifier le texte original {#只修一段-如何确认原稿有没有变}

1. Sélectionnez le nœud de relecture intégrale du chapitre voulu et cliquez sur « Exécuter jusqu'à ce nœud ». Une fois le rapport en lecture seule affiché dans la sortie proposée, cliquez sur « Voir les problèmes et réviser ce chapitre ». Si le bouton est grisé, vérifiez que le rapport de ce chapitre est prêt.
2. Cochez uniquement les paragraphes à corriger. Précisez dans « Exigences de révision » ce qui doit rester. Par exemple, « Supprime seulement la consigne de rédaction à la fin du deuxième paragraphe. Conserve le signataire et le montant. » Cliquez sur « Générer la révision et revérifier ».
3. Comparez l’aperçu à l’original. Le texte du chapitre reste intact à ce stade. Si le résultat convient, cliquez sur « Confirmer l’adoption de la révision ». Quand la confirmation en lecture seule apparaît, rouvrez le même chapitre en mode pas à pas pour vérifier le signataire et le montant.

Le panneau de relecture reste ouvert si le graphe relu après l’enregistrement est identique. Si les entrées ou les sources ont changé, vérifiez le chapitre et les connexions des nœuds avant de relancer l’opération.

## <span id="si-la-cible-d-une-execution-suspendue-a-ete-supprimee" class="project-doc-anchor" aria-hidden="true"></span>Si la cible d’une exécution suspendue a été supprimée {#断点目标被删除时}

Si le nœud cible d’origine a été supprimé après une pause ou un échec, Continuer l’exécution est désactivé avec une explication, mais les résultats restent consultables. Vérifiez le graphe et l’exécution conservée. Pour recommencer avec le graphe actuel, choisissez explicitement Tout exécuter : cela crée une nouvelle exécution pouvant rappeler le modèle. La reprise ne devient pas silencieusement une relance complète et les anciens résultats restent conservés. Traitez les conflits de sources, d’identité ou de sauvegarde indiqués.

## <span id="walkthrough-generate-one-field-and-verify-it-in-step-mode" class="project-doc-anchor" aria-hidden="true"></span><span id="a-vous-de-jouer-generez-un-seul-champ-puis-revenez-le-verifier-etape-par-etape" class="project-doc-anchor" aria-hidden="true"></span>À vous de jouer : générez un seul champ, puis revenez le vérifier étape par étape {#跟着做-只生成一个字段-再回分步骤核对}

1. Ouvrez « Création par nœuds » pour la même œuvre de fiction longue. Commencez par un nœud de champ intégré de portée limitée, par exemple un seul champ du cœur du récit. Vérifiez l’œuvre et le champ ciblés plutôt que de construire tout le livre sur un canevas vierge.
2. Sélectionnez le nœud pour voir ses paramètres. S’il manque des éléments, reliez un nœud source enregistré à un port d’entrée compatible. Vérifiez que l’entrée provient bien de cette œuvre ; ne vous fiez pas seulement à la couleur du lien.
3. Dans « Exigences de génération », précisez ce qu’il faut conserver et la lacune à combler cette fois-ci. Pour utiliser votre propre modèle, reliez un nœud « Modèle de prompt » à l’entrée de prompt, choisissez le modèle, renseignez les variables requises puis enregistrez le graphe actuel. Changer le modèle ici ne modifie pas le modèle global par défaut.
4. Utilisez « Exécuter jusqu’à ce nœud » et examinez d’abord les entrées et sorties réelles. Des connexions complètes indiquent seulement que la structure est exécutable, pas que le monde, les personnages et le sens du récit sont correctement représentés.
5. Dans la zone des propositions et des preuves, lisez et modifiez la proposition, attendez la fin de l’enregistrement, puis acceptez-la explicitement. Revenez au même champ dans le parcours pas à pas pour vérifier le contenu de référence. Une sortie sur le canevas ne prouve pas que ce contenu a été inscrit.
6. Si la source ou le champ a changé, n’acceptez plus l’ancienne proposition et consultez l’avis d’obsolescence. Les modifications sans effet sur l’entrée, par exemple celles des seules coordonnées ou du titre affiché, ne justifient pas de réécrire le manuscrit.

**Blocages fréquents :** Si aucun port n’est disponible, vérifiez d’abord la sémantique du nœud. S’il manque des variables de modèle, ajoutez-les d’abord. Si une tâche de reprise existe déjà, ouvrez d’abord le résultat d’origine. Si vous rencontrez un manifeste incompatible lors de l’importation d’un ancien flux de travail de prompts, conservez le flux d’origine et recréez-le manuellement. Les parties non prises en charge ne sont pas ignorées automatiquement.


## <span id="field-versions-and-recovery" class="project-doc-anchor" aria-hidden="true"></span><span id="versions-et-restauration-des-champs" class="project-doc-anchor" aria-hidden="true"></span>Versions et restauration des champs {#字段版本与恢复}

La génération formelle des champs de l’univers et du cœur du récit conserve les versions candidates, les brouillons de l’auteur et les traces d’acceptation. Vérifiez la version candidate et ses sources réelles avant de l’accepter explicitement. Si vous ne modifiez que des propriétés d’affichage, comme la position ou le titre des nœuds, vérifiez tout de même la reprise à partir des données d’entrée de l’exécution d’origine. Si vous modifiez le graphe d’exécution, la configuration ou les sources, vérifiez de nouveau si le résultat est obsolète. Si vous confirmez de nouveau un résultat déjà confirmé, le reçu d’origine est réutilisé. Pour les autres familles de nœuds, suivez les indications de reprise affichées à leurs points d’entrée respectifs. Voir [PR #255](https://github.com/yuanbw2025/storyforge/pull/255).

## <span id="when-to-use-it" class="project-doc-anchor" aria-hidden="true"></span><span id="quand-l-utiliser" class="project-doc-anchor" aria-hidden="true"></span>Quand l’utiliser {#适合什么时候使用}

Si vous maîtrisez déjà la fiction longue par étapes et souhaitez décomposer une génération, réutiliser des contenus intermédiaires ou examiner les entrées en amont et en aval, essayez un flux de travail de portée limitée.

Pour écrire au quotidien, vous pouvez toujours utiliser la [fiction longue étape par étape](/fr/features/longform/).

## <span id="recommended-trial" class="project-doc-anchor" aria-hidden="true"></span><span id="comment-l-essayer-nos-recommandations" class="project-doc-anchor" aria-hidden="true"></span>Comment l’essayer : nos recommandations {#推荐试用方式}

1. Enregistrez d’abord une sauvegarde complète, puis choisissez une petite tâche.
2. Vérifiez les entrées requises par le nœud ou le modèle officiel, puis reliez les ressources nécessaires.
3. Procédez étape par étape et vérifiez les entrées et sorties réelles à chaque étape.
4. Pour écrire dans l’œuvre officielle, utilisez une option autorisée de confirmation de la proposition.
5. Revenez à la vue étape par étape pour vérifier le résultat officiel.

Les nœuds officiels réutilisent les capacités, les œuvres et la mémoire du domaine de la fiction longue. Les brouillons des nœuds expérimentaux ne peuvent pas intégrer directement le canon.

## <span id="current-limitations" class="project-doc-anchor" aria-hidden="true"></span><span id="limites-actuelles" class="project-doc-anchor" aria-hidden="true"></span>Limites actuelles {#当前限制}

Le fait de relier deux nœuds ne rend pas la connexion sémantiquement valide, et le canevas d’aperçu n’est pas une seconde base de données indépendante pour l’œuvre. Si une connexion est invalide, qu’une entrée est obsolète ou que des autorisations manquent, suivez les indications pour corriger le problème avant de relancer l’exécution.

Pour continuer : [Propositions de l’IA et récupération](/fr/guides/ai-workflow).

## <span id="continuing-with-old-prompt-workflows" class="project-doc-anchor" aria-hidden="true"></span><span id="comment-continuer-a-utiliser-l-ancien-flux-de-travail-avec-les-prompts" class="project-doc-anchor" aria-hidden="true"></span>Comment continuer à utiliser l’ancien flux de travail avec les prompts {#旧提示词工作流怎样继续使用}

Tous les nœuds de production de la fiction longue sont regroupés dans « Espace de travail de fiction longue → Création de nœuds ». Les anciens flux de la bibliothèque de prompts restent disponibles dans « Expériences de prompts » et peuvent toujours être modifiés, copiés, importés et exportés. L’exécution des expériences est désactivée par défaut ; l’activation manuelle ne vaut que jusqu’à la fermeture de la vue actuelle. Les résultats peuvent être copiés ou exportés, mais pas intégrés directement à l’œuvre en production. Pour le contenu utile, l’extraction d’éléments de l’univers permet de générer des propositions, puis d’en confirmer l’enregistrement.

Sélectionnez « Convertir en nœuds formels » pour l’ancien flux de travail afin de prévisualiser la correspondance des étapes et des connexions. S’il est compatible, cliquez sur « Confirmer la copie en nœuds formels » pour créer une copie dans l’œuvre en cours. Le flux d’origine et sa configuration sont conservés. Les modèles fixes, les variables personnalisées et les cibles ou connexions non prises en charge sont signalés individuellement et bloquent la conversion. Conservez le flux d’origine et configurez manuellement ces éléments sur le canevas formel. Une conversion partielle ne sera pas présentée comme une réussite.

## <span id="node-maintenance-and-recovery" class="project-doc-anchor" aria-hidden="true"></span><span id="maintenance-et-recuperation-des-nœuds" class="project-doc-anchor" aria-hidden="true"></span>Maintenance et récupération des nœuds {#节点维护与恢复}

Les améliorations suivantes ont été livrées via la [PR #115](https://github.com/yuanbw2025/storyforge/pull/115). Consultez la PR pour l’ensemble des vérifications et l’état de la fusion ; vérifiez séparément le déploiement en ligne :

- Pour les nœuds à champ unique, vous pouvez renseigner les « Exigences de génération ». La bibliothèque de nœuds dispose d’une fonction de recherche et les brouillons expérimentaux sont masqués par défaut.
- « Exécuter jusqu’à ce nœud » ne traite que ce nœud et les nœuds en amont nécessaires. Les autres branches inachevées peuvent rester à l’état de brouillon.
- Les modifications apportées aux propositions et les choix de version sont enregistrés automatiquement. L’application attend la fin de l’enregistrement avant de changer de mode et conserve votre saisie en cas d’échec. Rejeter une proposition ne l’intègre pas à l’œuvre. Les résultats acceptés ou rejetés restent en lecture seule.
- Vous pouvez confirmer l’acceptation d’une proposition dans un nœud dont le personnage cible est fixe, puis revenir à la page étape par étape pour vérifier ce même personnage. Si le brouillon d’origine ou la cible change, une proposition obsolète ne peut pas l’écraser.
- En cas d’interruption due à un rechargement, les résultats enregistrés sont d’abord restaurés. La restauration elle-même ne fait pas appel au modèle. La reprise de la production nécessite une action distincte.
- Sur téléphone, la bibliothèque de nœuds, le canevas, les paramètres du nœud et les propositions avec leurs preuves s’affichent dans des vues distinctes. Le changement de vue conserve vos modifications.

Cette série de tests automatisés a utilisé des réponses isolées du modèle et ne reflète pas la qualité littéraire réelle. La validation complète dans tous les modes de l’ensemble des modèles officiels de fiction longue reste à faire. Consultez la page [En cours de développement](/fr/updates/development-status) pour la suite.

## <span id="free-graph-editing-and-prompt-selection" class="project-doc-anchor" aria-hidden="true"></span><span id="agencement-libre-et-selection-des-prompts" class="project-doc-anchor" aria-hidden="true"></span>Agencement libre et sélection des prompts {#自由编排与提示词选择}

Les opérations suivantes font partie des améliorations de l’aperçu des nœuds apportées par la PR #115. Pour la version en ligne, référez-vous au déploiement correspondant.

1. Cliquez sur un nœud de la bibliothèque ou faites-le glisser sur le canevas. Vous pouvez aussi faire un clic droit ou un double-clic dans une zone vide du canevas, puis rechercher un nœud à créer.
2. Depuis un port d’entrée, faites glisser vers l’amont ; depuis un port de sortie, vers l’aval. Relâchez dans une zone vide, recherchez un nœud compatible et sélectionnez-le. Le système crée le nœud et raccorde le port sélectionné. Vous pouvez aussi faire glisser directement jusqu’à un port compatible d’un nœud existant.
3. Sélectionnez un nœud, puis déconnectez-le et reconnectez-le dans « Liaisons connectées ». Appuyez sur Escape pour fermer le sélecteur. La barre d’outils du canevas permet de zoomer, de dézoomer ou de revenir à 100 %.
4. Faites glisser depuis l’entrée Prompt du nœud de génération pour faire apparaître « Modèle de prompt », puis recherchez un modèle intégré ou l’un des vôtres. Une fois le modèle sélectionné, vous pouvez ajuster ses paramètres, renseigner les variables obligatoires et les « Consignes supplémentaires pour cette exécution », ou déplier le prompt du nœud pour le modifier.
5. La version du modèle et vos ajustements sont enregistrés avec le graphe actuel, sans modifier le modèle global. Cliquez sur « Enregistrer » et attendez que « Enregistré » s’affiche avant d’actualiser. Renseignez d’abord les entrées obligatoires manquantes : le modèle ne les devinera pas à votre place.
6. Les nœuds de contrôle de la température, du nombre de tokens en sortie, du nombre de propositions et d’autres réglages similaires prennent effet une fois reliés aux ports correspondants. Relancez le graphe après avoir modifié des réglages en amont. Vous ne pouvez pas adopter une ancienne proposition pour écraser le nouveau brouillon.

Les sélections de connexion n'affichent que des nœuds d'enregistrement sémantiquement compatibles ; les brouillons expérimentaux doivent toujours être explicitement activés et ne peuvent pas être écrits directement dans des œuvres formelles.

## <span id="november-27-follow-up-automatic-node-output-and-recovery" class="project-doc-anchor" aria-hidden="true"></span><span id="ajout-du-27-novembre-sortie-automatique-et-reprise-des-nœuds" class="project-doc-anchor" aria-hidden="true"></span>Ajout du 27 novembre : sortie automatique et reprise des nœuds {#_11月27日追加-节点自动输出与恢复}

La sortie du nœud peut rester sur « Automatique » ; une ancienne valeur de sortie fixe supplémentaire ne provoque plus son rejet. La proposition complète doit toujours passer les contrôles des champs, du périmètre de l’œuvre, des sources et de la version, puis être explicitement acceptée par l’auteur. Si les sources vérifiées et les autorisations restent les mêmes, une variation du seul volume de documents ne fait plus considérer à tort le rapport de la passerelle comme périmé. Tout changement réel de source, d’empreinte ou d’autorisation impose toujours une nouvelle vérification. La reprise s’appuie sur la requête initiale et les preuves associées à la proposition, sans relancer la génération. D’après #681 ; pour la capacité et les coûts, voir [Configuration du modèle](/fr/getting-started/model-config).


## <span id="november-25-open-a-chapter-from-a-prose-node" class="project-doc-anchor" aria-hidden="true"></span><span id="_25-novembre-ouvrir-un-chapitre-depuis-un-nœud-du-texte-principal" class="project-doc-anchor" aria-hidden="true"></span>25 novembre : ouvrir un chapitre depuis un nœud du texte principal {#_11月25日-从正文节点打开章节}

Dans une fiction longue autonome, un nœud adopté comme texte officiel du manuscrit ou associé à un chapitre par un lien valide et unique peut ouvrir l’éditeur de manuscrit de la même œuvre avec « Ouvrir dans l’éditeur de manuscrit ». La saisie actuelle est d’abord enregistrée, puis le chapitre de destination est vérifié. Un lien sans cible, pointant vers une autre œuvre ou non unique bloque la navigation : aucune cible n’est devinée et rien n’est régénéré ni adopté. Consultez le [guide du manuscrit](/fr/features/longform/writing) pour les conditions d’accès au mode Markdown et son fonctionnement. Les nœuds et les sous-étapes continuent de partager le texte officiel du manuscrit, les propositions et les preuves de récupération. D’après #599.

## <span id="november-13-saving-recovery-and-usage-checks" class="project-doc-anchor" aria-hidden="true"></span><span id="_13-novembre-verification-de-l-enregistrement-de-la-restauration-et-de-l-utilisation" class="project-doc-anchor" aria-hidden="true"></span>13 novembre : vérification de l’enregistrement, de la restauration et de l’utilisation {#_11月13日-保存、恢复与使用核对}

Les propositions propres au domaine dans les nœuds ne sont toujours adoptées qu’après confirmation explicite de l’auteur. Ni l’actualisation ni la reprise après interruption ne remplacent cette confirmation. Les faits, l’organisation après chapitre et la vérification des sources des chapitres utilisent la même empreinte de la source réelle. Si le texte original ou la version de la source change, suspendez l’ancienne opération et examinez d’abord le nouveau contenu ; ne contournez pas la validation pour reprendre à l’ancien point de contrôle. Les nœuds et les étapes individuelles continuent de partager les données de l’œuvre. D’après [#355](https://github.com/yuanbw2025/storyforge/pull/355), [#369](https://github.com/yuanbw2025/storyforge/pull/369) et [#307](https://github.com/yuanbw2025/storyforge/pull/307).


> Il s’agit d’un aperçu. L’interopérabilité complète entre les modes et les parcours utilisateurs réels sont encore en cours de validation.

Consultez le [guide du manuscrit](/fr/features/longform/writing) pour savoir comment relire le texte intégral, réviser un périmètre séparément et passer aux étapes suivantes après confirmation. Consultez le [journal de développement](/fr/updates/development-status) pour savoir ce qui n’a pas encore été livré.

Accès : « Fiction longue → Espace de travail de fiction longue → Écriture par nœuds ». Les nœuds disposent les entrées, les étapes de génération et les résultats intermédiaires sur le canevas pour permettre aux auteurs de les consulter et de les combiner.
