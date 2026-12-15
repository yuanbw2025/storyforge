<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="make-your-first-avg-from-your-own-text-and-assets" class="project-doc-anchor" aria-hidden="true"></span><span id="creer-votre-premier-avg-avec-vos-propres-textes-et-ressources" class="project-doc-anchor" aria-hidden="true"></span>Créer votre premier AVG avec vos propres textes et ressources {#用自己的文本和素材做第一个-avg}

## <span id="first-play-both-preset-paths-before-changing-them" class="project-doc-anchor" aria-hidden="true"></span><span id="avant-de-modifier-un-prereglage-pour-la-premiere-fois-jouez-ces-deux-parcours-jusqu-au-bout" class="project-doc-anchor" aria-hidden="true"></span>Avant de modifier un préréglage pour la première fois, jouez ces deux parcours jusqu’au bout {#第一次改预设-先把这两条路线试玩通}

**« Lecture linéaire et scène » :** Conservez les règles par défaut pour le premier assemblage. L’état initial est « Lumières éteintes ». Sélectionnez « Allumer les lumières » pour passer à « Lumières allumées ». La variable booléenne `lit` passe de faux à vrai, et la scène passe d’une palette nocturne à une palette diurne. Vérifiez ce parcours avant de modifier les dialogues, le titre et l’arrière-plan : vous pourrez ainsi déterminer si un problème vient des règles ou des nouveaux éléments.

**« Choix, connaissances et objets » :** Devant le bureau, ouvrez le sac à dos. Choisissez d’abord « Examiner l’enveloppe », puis « La montrer au dépositaire » et enfin « Confirmer la remise ». Impossible de remettre l’enveloppe sans l’avoir examinée : l’examen révèle le sceau au joueur, puis la présentation le fait connaître au dépositaire. Ce n’est qu’alors que les conditions de remise sont réunies. Il existe aussi une fin « Continuer à la garder ». Suivez les deux parcours séparément et vérifiez les changements concernant les objets, les connaissances et les relations.

### <span id="change-rules-not-only-choice-labels" class="project-doc-anchor" aria-hidden="true"></span><span id="modifier-la-regle-pas-seulement-le-libelle-du-bouton" class="project-doc-anchor" aria-hidden="true"></span>Modifier la règle, pas seulement le libellé du bouton {#修改规则而不是只改按钮文字}

Dans « Règles du système », vous pouvez modifier les valeurs initiales des variables, les bornes numériques et les titres des scènes. Les valeurs initiales s’appliquent aux nouvelles parties et ne modifient pas automatiquement les sauvegardes existantes. Modifier le texte d’une option ne change que son affichage ; les transitions, les conditions et les effets restent régis par les règles.

Pour ajouter ou supprimer des scènes ou modifier des conditions, dépliez « Configuration avancée : règles complètes, scripts et mise en scène ». Modifiez la configuration valide existante point par point, en conservant schema, version et les identifiants utilisés dans les références croisées. Si vous modifiez le key d’une scène, n’oubliez pas de mettre à jour les références à cette scène dans les scripts, les points d’entrée et les actions. Après avoir appliqué la configuration avancée, enregistrez-la avant de poursuivre. Si la validation échoue, restez dans le brouillon pour le corriger, sans lancer l’assemblage.

### <span id="make-media-actually-appear-on-stage" class="project-doc-anchor" aria-hidden="true"></span><span id="faire-apparaitre-les-images-et-entendre-les-sons-sur-scene" class="project-doc-anchor" aria-hidden="true"></span>Faire apparaître les images et entendre les sons sur scène {#让图片和声音真的出现在舞台上}

Importez d’abord les ressources dans « Ressources » et indiquez leur nom, leur usage, leur source et leur licence. Dans « Mise en scène et doublage », ajoutez ensuite des décors, des illustrations de personnages, des images CG ou des sons. Pour chaque intervention, choisissez **l’emplacement dans le dialogue, le moment (avant, pendant ou après la réplique), la ressource et la durée**. Pour une illustration de personnage, indiquez aussi le personnage et sa position horizontale. En l’absence de ressource du type requis, le bouton est désactivé. Importer une ressource ne suffit pas à la faire apparaître.

Commencez par associer un arrière-plan à la première réplique. Assemblez le tout, vérifiez-le en testant le jeu, puis ajoutez les éléments de mise en scène un par un. Si vous devez générer des voix, consultez les conditions réelles d’accès dans le [Guide de l’image et du son](/fr/guides/avg-ai-media). Ne modifiez pas les données pour activer un bouton et ne contournez pas une expérimentation qui n’est pas encore ouverte.


Ce tutoriel suit le parcours « Assemblage des systèmes et des effets (expérimental) » pour créer une version que vous pourrez essayer, enregistrer et restaurer dans StoryForge. Commencez avec le texte de l’auteur et des ressources importées légalement. Il n’est pas nécessaire d’activer les ateliers expérimentaux de génération d’images et de sons. AVG est encore en préversion. Ce tutoriel ne promet pas de générer en un clic un jeu commercial ni un programme d’installation autonome.

## <span id="expected-results" class="project-doc-anchor" aria-hidden="true"></span><span id="ce-que-vous-devriez-obtenir-a-la-fin" class="project-doc-anchor" aria-hidden="true"></span>Ce que vous devriez obtenir à la fin {#做完后应当得到什么}

Vous disposerez d’un brouillon modifiable, d’un dossier de production validé élément par élément, d’un aperçu jouable et de votre propre sauvegarde de jeu. Ces enregistrements sont distincts : modifier le brouillon ne met pas automatiquement à jour un ancien aperçu, et sauvegarder votre progression ne sauvegarde pas les modifications d’auteur qui n’ont pas été soumises.

## <span id="_1-prepare-and-select-a-world-version" class="project-doc-anchor" aria-hidden="true"></span><span id="_1-preparer-et-choisir-une-version-du-monde" class="project-doc-anchor" aria-hidden="true"></span>1. Préparer et choisir une version du monde {#_1-准备并选择世界版本}

1. Allez dans « Moteur de mondes → Mes mondes », choisissez ou créez un monde, puis renseignez les personnages, les lieux et le contexte nécessaires à cette scène. Inutile de rédiger d’abord une encyclopédie complète.
2. Dans « Versions et archivage », vérifiez la version et archivez-la. Enregistrer le brouillon d’un monde ne suffit pas pour en faire une source de production AVG en bonne et due forme. Pour la procédure détaillée, consultez [Moteur de mondes](/fr/features/world-engine).
3. Ouvrez « AVG → Bibliothèque d’œuvres → Nouvel AVG ». Sur la page « Moteur de mondes », choisissez précisément la version que vous venez d’archiver et cliquez sur « Choisir cette version ». Si aucune version n’est proposée, retournez à la page du monde pour terminer l’archivage au lieu de créer de nouveaux AVG à répétition.

## <span id="_2-save-the-creative-direction" class="project-doc-anchor" aria-hidden="true"></span><span id="_2-enregistrer-l-orientation-de-la-production" class="project-doc-anchor" aria-hidden="true"></span>2. Enregistrer l’orientation de la production {#_2-保存制作方向}

Accédez à « Poste de production → Histoire et expérience », puis renseignez le titre de l’œuvre, le rôle du joueur ou le personnage principal, l’ouverture et l’objectif principal, l’aspect de l’expérience à privilégier, le format de l’image et la durée cible. Pour commencer, vous pouvez créer une courte scène : par exemple, le personnage principal décide de remettre l’enveloppe à la personne chargée de la garder ou de la conserver.

Ouvrez « Parcours et objectifs de fin », puis définissez les limites des choix et les objectifs des fins. Cliquez sur « Enregistrer le plan de production » ou « Enregistrer et continuer ». La fiche du plan doit alors être enregistrée ; l’ensemble des dialogues, des images et du son n’est pas généré automatiquement à ce stade. N’utilisez « Discussion du plan » que si vous avez besoin de l’aide du modèle pour discuter du plan, puis examinez les propositions avant de confirmer. Le résultat de la discussion ne constitue pas non plus la version officielle du jeu.

## <span id="_3-open-assembly-and-choose-a-preset" class="project-doc-anchor" aria-hidden="true"></span><span id="_3-ouvrez-l-atelier-d-assemblage-et-choisissez-un-prereglage" class="project-doc-anchor" aria-hidden="true"></span>3. Ouvrez l’atelier d’assemblage et choisissez un préréglage {#_3-打开组装工作台并选预设}

Dans « Processus de production », sous « Assemblage des systèmes et des effets (expérimental) », cliquez sur « Ouvrir l’atelier des systèmes et des effets ». L’option voisine « Activer la production automatique pour cette œuvre » n’est pas un prérequis pour assembler soi-même systèmes et effets.

Dans « Configuration du projet », choisissez « Lecture linéaire et scène » ou « Choix, connaissances et objets ». Le premier préréglage convient pour faire fonctionner les dialogues en premier ; le second permet d’observer comment les objets et les conditions influent sur les choix proposés. Un préréglage est un point de départ pour le projet, pas votre création originale achevée. Choisissez d’abord le préréglage, puis révisez votre texte. Des changements répétés de préréglage remplaceront le modèle en cours de modification.

Cliquez sur « Enregistrer le brouillon de révision » et attendez le message « Brouillon enregistré ». « Charger la version enregistrée » sert à rouvrir un brouillon existant, pas à conserver une saisie non enregistrée.

## <span id="_4-edit-dialogue-choices-and-rules" class="project-doc-anchor" aria-hidden="true"></span><span id="_4-modifier-les-dialogues-les-choix-et-les-regles" class="project-doc-anchor" aria-hidden="true"></span>4. Modifier les dialogues, les choix et les règles {#_4-修改对白、选项和规则}

1. Ouvrez « Dialogues et choix », sélectionnez une scène, puis modifiez le texte et le locuteur de chaque réplique. Pour la narration, sélectionnez « Narrateur ». Utilisez « Ajouter une réplique » pour ajouter du dialogue et « Supprimer cette réplique » pour retirer une réplique inutile.
2. Modifiez le texte affiché des choix existants. Pour changer la destination d’une branche, une condition ou un effet, modifiez la structure correspondante dans « Configuration avancée : règles complètes, scripts et mise en scène », puis cliquez sur « Appliquer la configuration avancée au brouillon d’édition ». Ce champ n’est pas destiné à la saisie de code exécutable ; les structures non valides seront rejetées.
3. Ouvrez « Règles du système » et vérifiez les valeurs initiales et les plages numériques des variables. Si un choix exige une information, un objet ou une condition, assurez-vous que le joueur peut effectivement obtenir l’information ou l’objet, ou remplir la condition au préalable. Modifier uniquement le texte du choix ne change pas automatiquement ses conditions.
4. Enregistrez le brouillon. Conservez d’abord les identifiants stables des scènes, des personnages et des répliques du préréglage pour éviter de laisser des cibles introuvables en modifiant uniquement les noms des références. Après toute modification de la structure, suivez les indications de la vérification complète dans l’interface. Ne modifiez pas manuellement les informations d’authentification pour contourner les erreurs.

## <span id="_5-import-assets-and-configure-staging" class="project-doc-anchor" aria-hidden="true"></span><span id="_5-importer-les-ressources-et-configurer-la-mise-en-scene" class="project-doc-anchor" aria-hidden="true"></span>5. Importer les ressources et configurer la mise en scène {#_5-导入素材并配置演出}

Ouvrez « Ressources », sélectionnez un fichier, renseignez le nom de la ressource, son usage, sa provenance, les détails de l’autorisation et le texte alternatif, puis utilisez la commande d’importation du panneau. Vous pouvez sélectionner explicitement une ressource existante à remplacer. Téléverser un fichier ne suffit pas à le lier à la scène.

Ouvrez « Mise en scène et doublage » et vérifiez les liens et la synchronisation de la scène et des dialogues actuels avec les arrière-plans, les personnages et le son. Les images utilisées uniquement comme références et celles employées dans la mise en scène ont des usages différents ; vérifiez les positions de lecture et les superpositions audio. Pour un premier essai, vous pouvez terminer une configuration prédéfinie sans médias générés, puis ajouter vos propres ressources une par une pour repérer plus facilement les problèmes. Pour les étapes de production par IA, voir [Images et sons des AVG](/fr/guides/avg-ai-media).

## <span id="_6-prepare-start-and-adopt-individually" class="project-doc-anchor" aria-hidden="true"></span><span id="_6-preparer-demarrer-et-accepter-les-elements-un-par-un" class="project-doc-anchor" aria-hidden="true"></span>6. Préparer, démarrer et accepter les éléments un par un {#_6-准备、开始并逐项采用}

1. Dans « Production et test de jeu », enregistrez toutes les modifications, puis confirmez la source de l’univers et la liste des scènes et des ressources. Remplissez la « Déclaration relative aux données fournies par l’auteur ».
2. Cliquez sur « Préparer le plan de production » et vérifiez le « Plan de production actuel et limites des ressources à engager ». Si le bouton est indisponible, traitez d’abord les données non enregistrées, l’absence d’univers ou le dossier de production en cours qui n’a pas été clôturé.
3. Cliquez sur « Confirmer le plan et lancer l’assemblage ». Seule cette étape autorise cette production. Elle ne signifie pas que tout le contenu a été accepté.
4. Traitez d’abord les « Règles du système », puis le scénario de chaque scène et enfin la « Mise en scène et ressources multimédias ». Pour chaque élément, cliquez sur « Enregistrer la proposition », dépliez-la pour voir son contenu exact, vérifiez-le, cochez la case de la déclaration, puis cliquez sur « Confirmer l’acceptation ». Si un bouton reste indisponible parce qu’un élément préalable n’a pas été confirmé, revenez régler cette dépendance sans relancer la production.
5. Une fois tous les éléments requis acceptés, cliquez sur « Lancer l’assemblage et générer un nouvel aperçu ». Attendez de voir « Le nouvel aperçu est figé. Vous pouvez commencer le test de jeu. » avant de continuer. En cas d’échec, les données d’origine restent disponibles. Corrigez les éléments manquants en suivant le message d’erreur.

## <span id="_7-play-save-and-revise" class="project-doc-anchor" aria-hidden="true"></span><span id="_7-tests-de-jeu-sauvegardes-et-retouches" class="project-doc-anchor" aria-hidden="true"></span>7. Tests de jeu, sauvegardes et retouches {#_7-试玩、存档和返修}

Cliquez sur « Jouer à cet aperçu ». Vérifiez l’ordre des textes, les personnages et les arrière-plans, les conditions de chaque choix, les scènes de destination et les fins. Enregistrez votre progression dans « Jouer → Sauvegardes et parcours », puis chargez la sauvegarde pour vérifier qu’elle restaure bien la même version.

Pour modifier les dialogues ou les ressources, retournez à la page de production et sélectionnez « Commencer une révision à partir de cet aperçu », puis enregistrez vos modifications et préparez une nouvelle version. L’ancien aperçu et l’ancienne sauvegarde sont conservés. Si vous avez déjà commencé mais devez changer de plan, utilisez « Arrêter, conserver l’assemblage actuel et préparer une nouvelle version ». Ne modifiez pas directement les enregistrements d’exécution.

## <span id="_8-preserve-results-and-understand-release-limits" class="project-doc-anchor" aria-hidden="true"></span><span id="_8-conservation-des-resultats-et-limites-de-publication" class="project-doc-anchor" aria-hidden="true"></span>8. Conservation des résultats et limites de publication {#_8-保留成果与发布边界}

Cliquez sur « Exporter une sauvegarde complète » et enregistrez le fichier en dehors du navigateur. Une sauvegarde n’est pas un lecteur autonome. Lorsque les conditions sont remplies, poursuivez avec « Publication et versions » ou « Validation de la version du prototype local ». Certains flux de production visuelle ou sonore professionnels ne permettent pas encore de publier un prototype local : vous pouvez uniquement l’essayer et en faire une sauvegarde. Suivez les indications affichées.

## <span id="troubleshoot-by-symptom" class="project-doc-anchor" aria-hidden="true"></span><span id="en-cas-de-blocage-rechercher-la-cause-selon-le-symptome" class="project-doc-anchor" aria-hidden="true"></span>En cas de blocage, rechercher la cause selon le symptôme {#卡住时按现象查}

| Symptôme | À vérifier en premier | Étape suivante |
| --- | --- | --- |
| Aucune version du monde | Avez-vous seulement enregistré un brouillon ? | Revenez au moteur de monde, scellez le monde, puis choisissez une version |
| Bouton de démarrage inactif | Brouillon, monde, fiche de production actuelle et avis sur les fonctions expérimentales | Enregistrez et traitez chaque avis sans créer de doublon |
| Bouton de confirmation de la proposition inactif | Acceptation en amont et déclaration de vérification de l’auteur | Examinez la proposition exacte, puis acceptez-la explicitement |
| Image présente mais absente de la scène | Usage prévu dans la représentation, liaisons avec la scène et les personnages, version de l’aperçu actuel | Corrigez les liaisons et générez un nouvel aperçu |
| Ancien contenu toujours visible après actualisation | Avez-vous enregistré un brouillon, une proposition ou une version figée ? | Reprenez depuis la bonne fiche sans écraser l’ancienne sauvegarde |
| Aucun bouton d’export de jeu autonome | Le parcours actuel permet-il uniquement un aperçu local ? | Conservez une sauvegarde complète ; le paquet du projet n’est pas un programme d’installation |
