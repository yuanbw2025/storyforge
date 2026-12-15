---
productId: upper.text-adventure
status: preview
lastVerified: 2026-12-02
---
<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->

# <span id="text-adventure" class="project-doc-anchor" aria-hidden="true"></span><span id="aventure-textuelle" class="project-doc-anchor" aria-hidden="true"></span>Aventure textuelle {#文字冒险}

Pour votre premier jeu, commencez par le [tutoriel pratique complet sur les aventures textuelles](/fr/guides/text-adventure-first-game) et suivez les étapes une à une : les sources, le brief, la production, la vérification des images, le test en jeu, la publication et les deux types d’export du jeu.

## <span id="distinguish-four-objects-before-starting" class="project-doc-anchor" aria-hidden="true"></span><span id="pour-debuter-verifiez-d-abord-ces-quatre-objets" class="project-doc-anchor" aria-hidden="true"></span>Pour débuter, vérifiez d’abord ces quatre objets {#新手先核对这四个对象}

| Objet | Comment l’utiliser |
| --- | --- |
| Brouillon de production | Conserver la source du monde, les orientations, les règles et le contenu pas encore livré |
| Proposition de production | Examiner les textes, les règles et les illustrations ; ils n’intègrent le résultat de production correspondant qu’après confirmation |
| Version du produit | Figer la version une fois les contrôles réussis ; s’y référer pour vérifier les tests de jeu et les exports |
| Sauvegarde du joueur | Consigner les choix, l’état et la progression dans cette version et reprendre à partir de la sauvegarde d’origine |

Créez d’abord un objectif court, par exemple « Trouver la clé du phare avant la marée montante ». Prévoyez les lieux accessibles, les personnages clés, les actions et les conditions de fin. Testez un parcours complet depuis l’ouverture : vérifiez que les actions interdites sont bien refusées et que les actions permises modifient l’état comme prévu. Sauvegardez en cours de route, quittez et reprenez depuis cette même sauvegarde. Vérifiez l’inventaire et les indices connus.

Pour réviser du contenu publié, sélectionnez la bonne version dans la bibliothèque des œuvres, ouvrez la révision ciblée et vérifiez le contenu concerné. Ne régénérez pas sans raison les illustrations déjà approuvées. Pour exporter une page web autonome, utilisez le point d’accès indiqué plus bas sur cette page. Après l’exportation, vérifiez le début du jeu ainsi que la sauvegarde et le chargement des parties dans un nouvel environnement. Un paquet de sauvegarde n’est pas un jeu web autonome.


## <span id="choose-play-or-production" class="project-doc-anchor" aria-hidden="true"></span><span id="choisir-de-jouer-ou-de-creer" class="project-doc-anchor" aria-hidden="true"></span>Choisir de jouer ou de créer {#选择体验或制作}

Pour découvrir d’abord une œuvre intégrée, ouvrez le [catalogue des exemples](/fr/guides/examples) depuis « Accueil → Œuvres d’exemple ». Vous y trouverez *Port-Brume : les cloches de la marée perdue*, un jeu d’aventure qui ne nécessite aucune API de modèle. Les aventures textuelles utilisent leur paquet de jeu publié et un lecteur dédié.

Accédez à la production depuis « Aventure textuelle ». Cette rubrique comprend « Œuvres et essais de jeu », « Orientation du produit », « Production automatisée », « Qualité et ressources », « Publication et exportation » et « Commencer l’aventure ». Sélectionnez d’abord le bon espace de travail et la bonne œuvre. La production proprement dite exige une autorisation explicite et une source de monde valide. Si une ancienne version ne donne accès qu’à un aperçu de développement, vérifiez d’abord la [version](/fr/updates/compatibility).

## <span id="from-sources-to-a-playable-version" class="project-doc-anchor" aria-hidden="true"></span><span id="de-la-source-a-la-version-jouable" class="project-doc-anchor" aria-hidden="true"></span>De la source à la version jouable {#从来源到可玩版本}

1. Dans Orientation du produit, choisissez une version de l’univers et décrivez l’expérience visée, le périmètre de l’intrigue, l’ampleur du projet et le budget.
2. Vérifiez que les sources sont suffisantes. S’il en manque, ajoutez de la documentation ou prenez une décision explicite selon les modalités autorisées avant de lancer la production.
3. Dans Production automatique, examinez les éléments produits, notamment les plans de l’histoire et des personnages, les quêtes, les scènes et les dialogues, puis traitez les points en attente de confirmation.
4. Dans Qualité et ressources, examinez la direction visuelle ainsi que les images des personnages et des scènes. L’auteur confirme les exigences visuelles et les images. Les images ne peuvent être intégrées au livrable qu’après avoir passé une revue indépendante.
5. Vérifiez les parcours des quêtes, les conséquences des décisions et les fins, puis effectuez une partie automatisée et un essai en conditions réelles. Lors des corrections, traitez en priorité les éléments en échec et les dépendances affectées. Une fois le budget épuisé, suivez les indications pour accorder une autorisation supplémentaire.
6. Dans Publication et exportation, vérifiez la version figée et le paquet produit, puis lancez l’aventure à partir de la version correspondante. Après avoir importé le paquet produit, vérifiez les sources, les ressources et la nouvelle sauvegarde de partie. Ce paquet n’a pas le même usage que la sauvegarde JSON de l’ensemble du projet.

## <span id="workspace-library-and-save-navigation" class="project-doc-anchor" aria-hidden="true"></span><span id="navigation-dans-l-espace-de-travail-la-bibliotheque-d-œuvres-et-les-archives" class="project-doc-anchor" aria-hidden="true"></span>Navigation dans l’espace de travail, la bibliothèque d’œuvres et les archives {#工作区、作品库与存档导航}

Lorsque vous utilisez l’onglet « Aventure textuelle » en haut pour passer de la bibliothèque d’œuvres à l’espace de création ou au mode jeu, l’espace de travail actuel est conservé et vérifié à nouveau. Si le Work est invalide ou n’appartient pas à l’œuvre actuelle, le lecteur ne se charge pas. Si la cible n’existe pas, revenez à la bibliothèque d’œuvres et faites une nouvelle sélection. Il n’est pas nécessaire d’effacer les données du navigateur.

Lorsque vous changez de sauvegarde ou créez une branche dans la même œuvre, la navigation suit la sauvegarde effectivement sélectionnée et le panneau du joueur reste en place. Après un changement rapide ou une sortie de page, les lectures asynchrones antérieures n’écrasent plus la nouvelle liste. Si une partie des données ne se charge pas, utilisez l’option de récupération dans la zone d’erreur et vérifiez les noms de l’œuvre et de la sauvegarde avant de continuer. Ce correctif ne confirme pas la cause profonde de la fermeture occasionnelle de la fenêtre entière. Référence : [PR #208](https://github.com/yuanbw2025/storyforge/pull/208).

## <span id="play-and-recovery" class="project-doc-anchor" aria-hidden="true"></span><span id="jouer-et-reprendre-la-partie" class="project-doc-anchor" aria-hidden="true"></span>Jouer et reprendre la partie {#游玩与恢复}

L’achèvement des quêtes et l’attribution des récompenses sont résolus explicitement selon les règles figées. Chaque branche ne se poursuit qu’à partir de ses propres actions et de son propre texte narratif déjà validés, et les invites d’action ne doivent pas présenter un dénouement inachevé comme accompli. Le panneau des sauvegardes affiche la version vérifiée de l’œuvre et ne change pas de version sans avertissement lors d’un rafraîchissement ou d’une reprise de la partie.

Le journal des quêtes affiche les objectifs par catégorie. L’inventaire, l’équipement, les points de compétence et les indications d’action vous aident à décider de la suite. Les choix dépendent des prérequis et des ressources disponibles. L’issue dépend de ce qui s’est réellement passé en jeu : le texte généré ne suffit pas à établir qu’un objectif a été atteint.

La progression en jeu est liée à la version figée. Lors d’une actualisation ou d’une restauration, vérifiez la version actuelle et la sauvegarde de la partie. Si un avertissement signale des données corrompues, utilisez une procédure de récupération prise en charge sans modifier manuellement les données figées. Si la production échoue ou est mise en pause, examinez d’abord l’exécution en cours et les éléments conservés, plutôt que de refaire toute l’œuvre.

La saisie des révisions de tâche est désormais protégée lors du chargement initial de l’avancement : le premier chargement en arrière-plan n’efface plus la révision en cours de saisie par l’auteur. Un changement de tâche de production ou de version du contrôle d’exécution réinitialise toujours la saisie concernée. La conservation des brouillons non soumis après actualisation n’est pas garantie. Pour en savoir plus, consultez [Candidats et saisie de récupération](/fr/guides/ai-workflow).

## <span id="library-playtests-and-local-revisions" class="project-doc-anchor" aria-hidden="true"></span><span id="bibliotheque-d-œuvres-essais-de-jeu-et-revisions-ciblees" class="project-doc-anchor" aria-hidden="true"></span>Bibliothèque d’œuvres, essais de jeu et révisions ciblées {#作品库、试玩与局部修订}

« Œuvres et essais » affiche désormais une couverture par œuvre. Ouvrez sa fiche pour commencer, continuer ou choisir une sauvegarde. Les anciennes versions de même nom y sont regroupées. Une version de jeu dont la source est valide mais qui n’a pas été officiellement publiée porte la mention « Essai non publié » ; elle ne vaut pas publication autorisée du produit. Si la version sélectionnée change avant le démarrage, actualisez la bibliothèque et confirmez à nouveau votre choix.

Pendant la lecture, vous pouvez utiliser le mode immersif et régler la police, le contraste et la réduction des animations. Le démarrage, la reprise, la bifurcation et la restauration après actualisation utilisent chacun la sauvegarde qui leur correspond. Les personnages apparaissent dans les scènes selon la liste d’apparitions figée. Les choix restreints indiquent quels objectifs, objets ou ressources manquent, et les actions accomplies donnent lieu à un retour clair.

Pendant la production, vous pouvez apporter des révisions ciblées, soumises aux contraintes de version, à l’histoire, aux personnages, aux plans de scènes, au texte principal, aux dialogues et aux parcours déjà validés. Après avoir vérifié les répercussions, ne relancez que les dépendances à mettre à jour. La mise en pause et la reprise, le téléversement d’images de remplacement et la vérification visuelle suivent toujours le processus de production existant, qui conserve les anciens builds et les sauvegardes. Si vous modifiez le temps alloué, vous ne pouvez qu’augmenter le plafond, sans réduire le temps disponible dans les versions antérieures.

Les fonctionnalités ci-dessus ont été intégrées à la branche principale le 4 octobre 2026 avec la [PR #100](https://github.com/yuanbw2025/storyforge/pull/100). *L’Archipel des cloches des marées : La dernière lumière* reste une démo locale non publiée. L’intégration du code du projet ne signifie pas que la publication officielle de l’œuvre a été autorisée ni que l’œuvre est directement accessible dans une nouvelle installation. Les images locales et les sauvegardes du navigateur de l’auteur ne sont pas non plus synchronisées via Git. Pour les autres branches en attente, consultez le [journal des développements à fusionner](/fr/updates/development-status).

## <span id="revise-final-text-while-retaining-illustrations" class="project-doc-anchor" aria-hidden="true"></span><span id="reviser-la-version-finale-en-conservant-les-illustrations" class="project-doc-anchor" aria-hidden="true"></span>Réviser la version finale en conservant les illustrations {#保留插图的定稿修订}

Les opérations ci-dessous ont été intégrées à main avec la [PR #119](https://github.com/yuanbw2025/storyforge/pull/119), après la publication du paquet v4.0.0. Vérifiez d’abord la version que vous utilisez en consultant les [notes de compatibilité](/fr/updates/compatibility).

1. Dans la production de l’aventure textuelle en cours, dépliez « Réviser la version définitive et conserver les illustrations (avancé) », puis cliquez sur « Télécharger la version définitive actuelle pour la modifier ».
2. Conservez les identifiants de version et du texte d’origine dans le JSON. Ne modifiez que les textes, les tâches ou les choix autorisés. Il ne s’agit ni d’une sauvegarde de l’ensemble du projet ni d’un moyen de changer les personnages, les lieux ou la conception artistique.
3. Importez le fichier de révision, vérifiez les éléments modifiés et le nombre d’images conservées, puis cochez les cases confirmant que les images d’origine seront conservées et qu’un examen indépendant des images et une validation humaine restent nécessaires.
4. Cliquez sur « Créer une version révisée et relancer la révision ». Le système génère une nouvelle version exécutable et vérifie à nouveau le texte principal, les dialogues, la continuité, les références visuelles et le déroulement du jeu en mode automatique. L’ancienne version et ses sauvegardes sont conservées et ne sont pas transférées automatiquement vers la nouvelle version.

Si le manuscrit original a changé, téléchargez à nouveau la version actuelle avant de la modifier. Ne modifiez pas manuellement le numéro de version pour contourner la validation. Lors d’une nouvelle tentative de révision ou d’une restauration à partir d’une sauvegarde, continuez à vérifier les autorisations d’utilisation des images, leur contenu et leurs sources figées. Toute preuve manquante ou invalide bloque la suite ; conserver les images ne permet pas de publier sans contrôle. Une fois les corrections terminées, la validation humaine correspondante reste nécessaire.

## <span id="export-a-standalone-web-game" class="project-doc-anchor" aria-hidden="true"></span><span id="exporter-un-jeu-web-autonome" class="project-doc-anchor" aria-hidden="true"></span>Exporter un jeu web autonome {#导出独立网页游戏}

La même mise à jour de la branche principale ajoute « Exporter un jeu web autonome » à la section des paquets produit de « Publication et exportation ». Cette option figure aux côtés du paquet produit complet existant et nécessite un ProductRelease validé, des ressources valides, une validation humaine déjà réalisée et l’admissibilité à la candidature communautaire. Un Build de test non approuvé ne peut pas être exporté directement comme œuvre web prête à être publiée.

1. Sélectionnez une version de publication qui a passé le contrôle d’éligibilité, puis cliquez sur « Exporter un jeu web autonome ».
2. Téléchargez le fichier ZIP et décompressez-le. Placez le dossier complet sur un site HTTPS capable de servir des fichiers statiques, ou ouvrez-le via un serveur HTTP local. Ne double-cliquez pas directement sur `index.html`. Le déploiement dans un sous-répertoire du site est pris en charge.
3. Les joueurs peuvent ouvrir la page d’entrée du dossier pour jouer à l’œuvre avec son intrigue et ses règles figées. Ils n’ont pas besoin d’installer StoryForge, et le jeu ne se connecte à aucun service d’IA. Le paquet contient les ressources et les licences nécessaires à l’exécution, mais pas l’espace de création complet, les paramètres privés ni l’historique de production.
4. L’exportation ne téléverse pas l’œuvre et ne la rend pas publique. Avant toute publication, vérifiez séparément les droits sur le contenu et les ressources. Si l’œuvre doit être rendue publique, l’auteur choisit lui-même son mode d’hébergement.

Les sauvegardes web restent dans l’espace de stockage du site dans le navigateur actuel et sont séparées selon l’identité du paquet de l’œuvre. Changer d’adresse ou de navigateur, ou réexporter une nouvelle version, ne transfère pas automatiquement les anciennes sauvegardes. Conservez l’ancien paquet pour continuer à utiliser la version précédente. Si un message indique que le modèle du lecteur n’a pas été compilé, utilisez la version compilée actuelle qui inclut le modèle au lieu de modifier le paquet pour contourner la vérification. La livraison technique de cette fonctionnalité ne prouve pas qu’une œuvre donnée a satisfait aux critères de qualité avec un modèle réel ou passé les tests d’acceptation avec de vrais joueurs.

Références de vérification : [processus de production](https://github.com/yuanbw2025/storyforge/commit/237f1912) · [paquet du produit](https://github.com/yuanbw2025/storyforge/commit/ecc178b8) · [parcours de production sur la branche principale](https://github.com/yuanbw2025/storyforge/commit/fdc5b87c).

## <span id="november-25-search-layout-and-runtime-input" class="project-doc-anchor" aria-hidden="true"></span><span id="_25-novembre-recherche-mise-en-page-et-saisie-a-l-execution" class="project-doc-anchor" aria-hidden="true"></span>25 novembre : recherche, mise en page et saisie à l’exécution {#_11月25日-搜索、布局与运行输入}

La bibliothèque d’aventures textuelles peut être filtrée localement par titre. Vous pouvez voir le nombre de résultats, savoir quand aucun titre ne correspond et effacer la recherche. La configuration, la barre d’outils, les vues de couverture et de détail et les résumés des sauvegardes sont plus compacts, sans tronquer les titres longs ni les descriptions. Le filtrage ne modifie ni les œuvres, ni les versions, ni les sessions. Les actions existantes pour démarrer, consulter les détails et accéder aux sauvegardes restent inchangées. D’après #588.

Les données d’entrée des tâches d’exécution liées notamment aux intentions et aux dialogues sont dimensionnées selon la capacité vérifiée de la connexion. La valeur de 16 k reste la référence lorsque la capacité est inconnue. L’admission des requêtes, les autorisations des rôles, le statut du monde en lecture seule et les règles de récupération restent vérifiés. Aucune nouvelle action n’est exécutée automatiquement à la place du joueur. D’après #641.

## <span id="november-19-draft-deletion-and-libraries" class="project-doc-anchor" aria-hidden="true"></span><span id="_19-novembre-suppression-des-brouillons-et-bibliotheque-des-œuvres" class="project-doc-anchor" aria-hidden="true"></span>19 novembre : suppression des brouillons et bibliothèque des œuvres {#_11月19日-草稿删除与作品库}

Les bibliothèques d’œuvres de jeu de rôle sur table et d’AVG proposent désormais une option de suppression avec confirmation. Pour les aventures textuelles, seuls les brouillons de production qui n’ont pas encore été exécutés peuvent être supprimés. Effectuez d’abord une sauvegarde et vérifiez l’élément ciblé : une fois la suppression confirmée, elle est irréversible. Le monde d’origine, le roman d’origine et les autres œuvres ne seront pas supprimés. La suppression est refusée si l’élément a déjà été exécuté, si sa version a changé ou s’il n’est pas rattaché à l’enregistrement attendu. L’actualisation ne permet pas de contourner ces contrôles. D’après #466.

## <span id="november-13-saving-recovery-and-usage-checks" class="project-doc-anchor" aria-hidden="true"></span><span id="_13-novembre-verification-de-l-enregistrement-de-la-restauration-et-de-l-utilisation" class="project-doc-anchor" aria-hidden="true"></span>13 novembre : vérification de l’enregistrement, de la restauration et de l’utilisation {#_11月13日-保存、恢复与使用核对}

Si vous lancez une opération dans la sauvegarde A, puis passez à B, toute intention provenant de A qui arrive en retard reste rattachée à A. L’interface ne revient pas à A et la saisie de B n’est pas effacée. Résolvez les conflits de lieu dans l’intrigue principale en vous appuyant sur la tâche d’origine et le bon périmètre. Vérifiez les personnages et les lieux déjà enregistrés avant de continuer. Après l’arrêt de la production ou un changement de tour, la consommation déjà observée reste imputée à la tâche d’origine. Si le résultat est inconnu, laissez-le en attente de confirmation, sans renvoi automatique. Si l’enregistrement des préférences échoue, les choix en cours sont conservés. D’après [#315](https://github.com/yuanbw2025/storyforge/pull/315), [#320](https://github.com/yuanbw2025/storyforge/pull/320), [#362](https://github.com/yuanbw2025/storyforge/pull/362) et [#384](https://github.com/yuanbw2025/storyforge/pull/384).


> Il s’agit pour l’instant d’une version d’aperçu. La production professionnelle, l’examen des ressources, la publication et l’exécution déterministe sont déjà en place. La qualité du contenu généré par des modèles réels, les tests de jeu avec des personnes et la première œuvre achevée recommandée par la communauté doivent encore faire l’objet de validations spécifiques.

Les aventures textuelles s’articulent autour des choix d’action, des ressources de l’inventaire, de l’état des capacités, des quêtes et des fins. Chaque œuvre fait référence à une version figée du monde et conserve ses propres éléments de production, ses images, ses versions publiées et la progression des parties.
