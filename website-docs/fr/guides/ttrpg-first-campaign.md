<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="make-and-play-your-first-ttrpg-campaign" class="project-doc-anchor" aria-hidden="true"></span><span id="preparer-et-mener-sa-premiere-partie-de-jeu-de-role-sur-table-de-bout-en-bout" class="project-doc-anchor" aria-hidden="true"></span>Préparer et mener sa première partie de jeu de rôle sur table de bout en bout {#制作并跑完第一次跑团}

Les captures ci-dessous ont été prises le 2 décembre 2026 dans la version de développement exécutée localement, avec un espace de démonstration fictif et isolé et des œuvres intégrées. Cliquez sur une image pour l’agrandir et aidez-vous de la légende pour repérer le bouton correspondant. Le plan de l’auteur, les vérifications préalables et les parties dans les œuvres intégrées sont indiqués séparément. Les noms de domaine utilisés pour la connexion ont été masqués.

Ce tutoriel part de votre propre monde et vous guide pas à pas : plan de campagne, revue de production, publication, premier tour d’action et reprise de la partie. **Le jeu de rôle sur table est actuellement en préversion** ; commencez par une courte campagne avec peu de lieux et un objectif clair avant d’en élargir la portée. Pour un premier essai, choisissez une aventure intégrée dans la bibliothèque et lisez d’abord le [guide des exemples](/fr/guides/examples). La progression dans les œuvres intégrées est distincte de celle de vos propres campagnes.

## <span id="what-you-will-make" class="project-doc-anchor" aria-hidden="true"></span><span id="ce-qu-il-faut-faire-cette-fois-ci" class="project-doc-anchor" aria-hidden="true"></span>Ce qu’il faut faire cette fois-ci {#这次要做什么}

L’exemple ci-dessous, « Enquêter sur l’extinction des lumières de l’entrepôt du port », est un **exemple de saisie par l’auteur**, et non un module fourni avec le système. Le joueur incarne un veilleur de nuit qui connaît le responsable de l’entrepôt. Il a une nuit pour découvrir la cause et décider s’il faut réparer l’éclairage ou évacuer d’abord. Commencez par préparer le port, l’entrepôt, son responsable et le contexte de la panne d’éclairage. Inutile d’écrire d’abord toute l’histoire du monde.

Une fois le travail terminé, vous devriez avoir quatre types de traces : un plan de production enregistré, une version de la campagne qui a passé les vérifications, une partie qui a réellement eu lieu et une progression que vous pouvez rouvrir. Les idées discutées dans le chat ne deviennent pas automatiquement des faits établis de la campagne, et modifier le plan de production ne change pas une version déjà publiée.

## <span id="_1-prepare-the-source-model-and-backup" class="project-doc-anchor" aria-hidden="true"></span><span id="_1-preparer-les-sources-les-modeles-et-les-sauvegardes" class="project-doc-anchor" aria-hidden="true"></span>1. Préparer les sources, les modèles et les sauvegardes {#_1-准备来源、模型和备份}

1. Accédez à « Moteur de mondes → Mes mondes » pour vérifier les personnages, les lieux et les règles. Si vous partez d’un roman, l’auteur doit d’abord en dériver explicitement un brouillon de monde, puis le vérifier. Le roman d’origine continue d’être maintenu séparément.
2. Dans la section « Versions et archivage figé » du monde, figez la version à utiliser et notez son nom et son numéro. Si vous ne disposez que d’un brouillon de monde, vous pouvez préparer la campagne, mais vous ne pouvez pas commencer la production formelle.
3. Dans les [paramètres des modèles](/fr/getting-started/model-config), configurez un modèle de texte et vérifiez le routage des tâches. Les appels au modèle lors de la production par IA, par le Gardien IA ou en mode ouvert peuvent entraîner des frais. Le fait qu’un exemple prêt à l’emploi fonctionne sans API ne signifie pas que votre propre campagne puisse se passer de modèle.
4. Téléchargez d’abord une [sauvegarde complète](/fr/guides/backup-restore). Enregistrer localement, publier le jeu et créer un fichier de sauvegarde sont trois opérations distinctes.

[![Dans « Versions et archivage », figez d’abord la révision et publiez une version de l’univers, puis transmettez-la à un produit précis depuis le côté droit. Aucun jeu n’est encore créé à cette étape.](/images/tutorials/fr/interactive/shared-world-release.png)](/images/tutorials/fr/interactive/shared-world-release.png)

*Figure 1 : Dans « Versions et archivage », figez la révision et publiez une version du monde, puis transmettez-la au produit voulu depuis le panneau de droite. À ce stade, le jeu n’a pas encore été créé.*

## <span id="_2-create-a-campaign-and-select-the-exact-world" class="project-doc-anchor" aria-hidden="true"></span><span id="_2-creer-une-campagne-et-selectionner-le-monde-exact" class="project-doc-anchor" aria-hidden="true"></span>2. Créer une campagne et sélectionner le monde exact {#_2-新建战役并选择准确世界}

Accédez à « Jeu de rôle sur table → Bibliothèque d’œuvres », cliquez sur « Nouvelle campagne » et saisissez le nom de la campagne. Sur la page « Moteur de monde », sélectionnez la version que vous venez de sceller et vérifiez quelles ressources elle autorise cette campagne à lire. S’il manque des personnages ou des lieux indispensables, comblez d’abord les lacunes dans les sources.

Vous pouvez aussi cliquer sur « Envoyer vers le jeu de rôle sur table » sur la page de la version du monde, puis sur « Sélectionner cette version » sur la page source. Cela crée un brouillon de campagne. Accédez ensuite à l’« Établi » pour continuer sans avoir à créer un autre brouillon.

Pour commencer, suivez simplement le parcours de campagne standard. **« Créer une partie de jeu de rôle ouverte (aperçu) » est un parcours expérimental distinct** : ne l’ouvrez pas uniquement pour voir plus de boutons. Les campagnes standard et le mode ouvert utilisent des packs de règles et des méthodes de création et de jeu différents : ne les mélangez pas.

**Point de contrôle :** La campagne affichée en haut est celle qui vient d’être créée. Elle provient d’une version scellée bien précise, et non d’un brouillon de monde du même nom ni d’un enregistrement appartenant à une autre œuvre.

[![Dans la « Bibliothèque d’œuvres », cliquez sur « Nouvelle campagne ». Si vous avez déjà un brouillon, cliquez sur « Poursuivre la création ». L’option de table ouverte est distincte des campagnes ordinaires.](/images/tutorials/fr/interactive/ttrpg-library.png)](/images/tutorials/fr/interactive/ttrpg-library.png)

*Figure 2 : dans la bibliothèque d’œuvres, cliquez sur « Nouvelle campagne » ou, si vous avez déjà un brouillon, sur « Poursuivre la création ». L’option de jeu de rôle sur table ouvert est distincte des campagnes classiques.*


[![Sur la page de la source, vérifiez le nom du monde et sa version, cliquez sur « Sélectionner cette version », puis ouvrez l’espace de production.](/images/tutorials/fr/interactive/ttrpg-world-selection.png)](/images/tutorials/fr/interactive/ttrpg-world-selection.png)

*Figure 3 : sur la page de la source, vérifiez le nom et la version du monde, cliquez sur « Sélectionner cette version », puis ouvrez l’espace de production.*

## <span id="_3-save-the-production-plan-page-by-page" class="project-doc-anchor" aria-hidden="true"></span><span id="_3-enregistrer-le-plan-de-production-page-par-page" class="project-doc-anchor" aria-hidden="true"></span>3. Enregistrer le plan de production page par page {#_3-逐页保存制作方案}

Ouvrez l’« Espace de production » et renseignez les champs dans l’ordre indiqué ci-dessous. Les exemples du tableau montrent comment réduire le périmètre d’une tâche ; ils ne garantissent pas que l’IA produira un contenu satisfaisant du premier coup.

1. **Vision de la campagne :** « Découvrir en une soirée pourquoi les lumières se sont éteintes, en privilégiant l’enquête et la négociation, avec d’autres indices même en cas d’échec. » Avant d’enregistrer, vérifiez qui sont les joueurs, où se déroule l’ouverture et quel est l’objectif.

[![Renseignez l’objectif de départ et l’identité des joueurs dans « Vision de la campagne ». Le bouton « Enregistrer le plan de production », en bas, n’enregistre que la configuration.](/images/tutorials/fr/interactive/ttrpg-vision.png)](/images/tutorials/fr/interactive/ttrpg-vision.png)

*Figure 4 : Renseignez l’objectif de départ et l’identité des joueurs dans « Vision de la campagne ». Le bouton « Enregistrer le plan de production », en bas, enregistre uniquement la configuration.*


2. **Règles et règles maison :** Choisissez parmi les règles proposées dans l’interface celles qui conviennent à votre groupe. La première fois, conservez les règles maison par défaut. Avant d’enregistrer, vérifiez que les tests, les ressources et la progression découlent des règles choisies : le texte descriptif ne peut pas créer de nouvelles règles.

[![Choisissez ici les « Règles de base ». Les règles du village ont leur propre liste d’autorisation. Vous pouvez conserver les valeurs par défaut la première fois.](/images/tutorials/fr/interactive/ttrpg-rules.png)](/images/tutorials/fr/interactive/ttrpg-rules.png)

*Figure 5 : Sélectionnez ici les « Règles de base ». Les règles du village ont leur propre liste d’autorisation. Pour la première fois, vous pouvez conserver la valeur par défaut.*


3. **Meneur de jeu et places :** Précisez si la partie est menée par une IA, une personne ou les deux, puis configurez les places des joueurs effectifs. Avant d’enregistrer, vérifiez quels joueurs sont humains, lesquels sont des IA et à qui appartient chaque personnage correspondant.

[![Dans « Maîtrise du jeu et places », choisissez le mode de maîtrise, puis vérifiez chaque place occupée par une personne ou l’IA, la provenance du personnage et ses objectifs privés.](/images/tutorials/fr/interactive/ttrpg-seats.png)](/images/tutorials/fr/interactive/ttrpg-seats.png)

*Figure 6 : Dans « Maîtrise du jeu et places », choisissez le mode de maîtrise, puis vérifiez, place par place, si elle est occupée par une personne ou par l’IA, ainsi que la provenance du personnage et les objectifs privés.*


4. **Méthode de création de personnage :** Choisissez la méthode adaptée : un modèle de personnage du monde, une fiche rapide, la création manuelle ou la génération par IA. Avant d’enregistrer, vérifiez que les caractéristiques, les compétences et l’équipement correspondent aux règles choisies. Ne vous limitez pas à la biographie du personnage.

5. **Structure de l’intrigue :** commencez par choisir une structure courte et claire, puis organisez l’enquête, le conflit et le dénouement. Avant d’enregistrer, vérifiez que vous n’avez pas interprété « ouvert » comme « sans objectif » ou « au contenu illimité ».

6. **Informations et accords :** Précisez les secrets, les conventions des jets cachés, les limites de contenu et les conditions de mise en pause. Avant d’enregistrer, vérifiez qu’une vérité connue du seul KP n’est pas également communiquée à tous les personnages.

7. **Plan média :** Déterminez d’abord si vous avez besoin de cartes, de livrets et de sons. Utilisez des ressources que vous avez le droit d’utiliser. Avant d’enregistrer, vérifiez que les ressources existent et que les autorisations et le public sont corrects. Ne comptez pas comme terminées les ressources non générées.

Si vous ne savez pas comment structurer le plan, présentez la vision ci-dessus dans « Discussion du plan », comparez les suggestions, puis revenez au formulaire pour le réviser. Enfin, allez dans « Confirmer le plan de production » pour le vérifier, cliquez sur « Enregistrer le plan de production », puis suivez les indications de la page pour générer et comparer les plans de revue.

**Enregistrer la configuration, enregistrer le plan à examiner et lancer effectivement la production sont trois opérations distinctes.** Si vous modifiez la configuration, l’ancien plan à examiner n’est pas automatiquement remplacé par un nouveau. Lorsque le message « Configuration modifiée » s’affiche, mettez le plan à jour avant de lancer la production.

[![La page de confirmation récapitule les règles, les places, l’intrigue et les ressources multimédias. Prenez connaissance des droits et des limites, puis enregistrez avant de générer ou de mettre à jour le plan de vérification.](/images/tutorials/fr/interactive/ttrpg-plan-confirmation.png)](/images/tutorials/fr/interactive/ttrpg-plan-confirmation.png)

*Figure 7 : La page de confirmation récapitule les règles, les places, l’intrigue et les ressources multimédias. Prenez connaissance des droits et des limites, puis enregistrez avant de générer ou de mettre à jour le plan de révision.*

## <span id="_4-start-explicitly-and-inspect-actual-outputs" class="project-doc-anchor" aria-hidden="true"></span><span id="_4-lancez-explicitement-le-processus-et-verifiez-le-resultat-obtenu" class="project-doc-anchor" aria-hidden="true"></span>4. Lancez explicitement le processus et vérifiez le résultat obtenu {#_4-明确开始-检查实际产物}

1. Dans « Processus de production », vérifiez la proposition actuelle, le périmètre de lecture, le modèle, l’ampleur du projet et le budget. Accordez l’autorisation demandée sur la page, puis lancez explicitement la production. Discuter ou parcourir les pages n’autorise pas en votre nom un cycle complet de production.
2. Consultez les tâches effectives et les éléments en attente d’une intervention de l’auteur. Lorsqu’une proposition doit être examinée, ouvrez le texte ou les données et vérifiez-les avant de confirmer. Un voyant vert dans la liste des tâches ne suffit pas.
3. Dans « Campagnes et scènes », vérifiez l’ouverture, les objectifs concrets, les liens entre les lieux et la progression après un échec. Dans l’exemple, vous devez pouvoir expliquer pourquoi les veilleurs de nuit peuvent atteindre l’entrepôt, ce qu’ils peuvent examiner en premier et ce qu’ils peuvent encore faire si les négociations échouent.
4. Dans « Fiches de personnage », vérifiez les places, l’identité des personnages, leurs caractéristiques et leurs ressources. Dans « Cartes et manuels » et « Gestion des ressources », vérifiez les médias eux-mêmes et qui peut les voir.
5. Dans « Vérifications et tests de jeu », traitez les éléments manquants de la version actuelle. Après toute modification des règles, des personnages ou des scènes, revérifiez le contenu concerné avant de poursuivre la publication.

En cas d’échec du modèle, conservez la tâche initiale et le candidat. Vérifiez si l’auteur doit apporter des modifications, s’il faut compléter la configuration ou augmenter le budget, ou s’il faut poursuivre la tâche initiale. Si le résultat est inconnu, consultez d’abord le journal de l’exécution initiale. Ne lancez pas de nouvelles campagnes à répétition et ne soumettez pas de nouveau l’appel du même tour.

## <span id="_5-publish-then-enter-your-session" class="project-doc-anchor" aria-hidden="true"></span><span id="_5-publiez-avant-de-rejoindre-votre-propre-partie" class="project-doc-anchor" aria-hidden="true"></span>5. Publiez avant de rejoindre votre propre partie {#_5-发布后再进入自己的团局}

Dans « Publication et versions », consultez les résultats des vérifications en cours et les conditions de publication. Une fois ces conditions remplies, publiez explicitement la campagne. La publication fige le contenu de la campagne pour cette version. Les modifications ultérieures doivent donner lieu à une nouvelle version de production ou de publication ; n’écrasez pas une ancienne version pour modifier la progression des joueurs.

Ensuite, entrez dans « Jouer → Bureau de JDR sur table », sélectionnez cette version selon les indications de la page, créez ou rejoignez une partie, et vérifiez les sièges et personnages dont vous avez le contrôle. Avant de lancer, reconfirmez les règles, les états initiaux des personnages et les limites informationnelles. La bibliothèque, la version de production, les parties et les progrès des joueurs sont enregistrés séparément ; entrer dans une autre partie ne continue pas la précédente.

L’existence d’une page « Salons en ligne » ne signifie pas que le service multijoueur en ligne est ouvert au public. Le déploiement du multijoueur public reste limité ; utilisez pour l’instant l’option disponible pour jouer en groupe en local.

[![Écran de sélection des personnages avant une partie de Port-Brume : La Dernière Lumière, une œuvre intégrée. L’image montre une œuvre déjà prête, et non le résultat de la production du brouillon de démonstration ci-dessus.](/images/tutorials/fr/interactive/ttrpg-session-zero.png)](/images/tutorials/fr/interactive/ttrpg-session-zero.png)

*Figure 8 : écran de sélection des personnages avant le début d’une partie de Port-Brume : La Dernière Lanterne, une œuvre intégrée. L’écran montre une œuvre prête à jouer, et non le résultat de la création du brouillon de démonstration ci-dessus.*


[![L’« accord de début de partie » de la même aventure intégrée. Lisez les limites de contenu et les autorisations accordées à l’IA avant de décider de commencer ou non. Sur l’image, l’IA n’est pas autorisée à mener la partie.](/images/tutorials/fr/interactive/ttrpg-consensus.png)](/images/tutorials/fr/interactive/ttrpg-consensus.png)

*Figure 9 : L’« Accord de début de partie » de la même aventure intégrée. Lisez les limites de contenu et les autorisations accordées à l’IA avant de décider de commencer ou non. Dans l’image, l’IA n’est pas autorisée à mener la partie.*

## <span id="_6-complete-a-real-first-action" class="project-doc-anchor" aria-hidden="true"></span><span id="_6-effectuez-vous-meme-le-premier-tour-d-actions" class="project-doc-anchor" aria-hidden="true"></span>6. Effectuez vous-même le premier tour d’actions {#_6-亲手完成第一轮行动}

Ne saisissez pas « J’ai déjà découvert qui tire les ficelles ». Essayez plutôt de saisir :

> Je veux vérifier si la serrure de l’entrepôt porte des rayures récentes. Je commence par observer, sans forcer la porte ; s’il me faut un outil, je vérifie d’abord si j’en ai un sur moi.

Cette phrase précise **l’objectif, la méthode, la cible et les contraintes**. Procédez ensuite selon le mode actuel :

1. Si une précision est nécessaire, indiquez la cible, la méthode ou les ressources.
2. Lorsqu’une intention, un risque ou une action en attente de confirmation s’affiche, vérifiez que cela correspond toujours à ce que vous vouliez faire et regardez ce qui sera consommé avant de confirmer ou de refuser. Les commandes affichées peuvent différer entre une campagne standard et le mode ouvert.
3. Consultez la décision effectivement prise en application des règles, le jet de dés ou son résultat, les variations de ressources et la narration. Si l’IA dit « Vous obtenez la clé », il doit quand même y avoir un résultat correspondant parmi les objets ou les événements effectifs.
4. Vérifiez l’état dans « Personnages, objets et règles » et « Table de jeu et carte ». Seules les informations effectivement obtenues par le personnage lui seront accessibles par la suite. Ne traitez pas les faits connus du Gardien comme des connaissances du joueur.
5. Choisissez une autre action permise par les règles et jouez un tour de plus pour vérifier que les changements du tour précédent sont toujours en vigueur.

## <span id="_7-stop-and-resume-the-original-progress" class="project-doc-anchor" aria-hidden="true"></span><span id="_7-reprendre-la-ou-vous-vous-etes-arrete" class="project-doc-anchor" aria-hidden="true"></span>7. Reprendre là où vous vous êtes arrêté {#_7-停下后从原进度继续}

Attendez la fin de l’intervention en cours du meneur de jeu, ou utilisez la commande d’arrêt sur la page. Retrouvez ensuite la partie d’origine dans « Parties et reprises » et utilisez l’option de sauvegarde pour conserver votre progression. Après avoir quitté la partie, rouvrez la même fiche et vérifiez la scène actuelle, les personnages, les objets et les indices connus.

**Reprendre dans une autre langue.** Dans le bilan, vérifiez la session, les personnages, les décisions et les ressources du dernier tour. Les messages du système peuvent changer de langue. La narration et les paroles des joueurs gardent leur texte d’origine. Si le tour précédent requiert une intervention, vérifiez son résultat avant de continuer sans répéter l’action.

Si la page vous demande d’attendre que le meneur de jeu ait terminé avant de charger une sauvegarde, occupez-vous d’abord du tour en cours. Ne lancez pas une nouvelle action en même temps que vous chargez une sauvegarde. Après un dépassement du délai, vérifiez d’abord si le tour d’origine a déjà été résolu. Ne soumettez pas à nouveau une action déjà résolue. Si le résultat d’un appel est inconnu, passez d’abord par le point d’accès initial à la reprise. Conservez la campagne d’origine lorsque vous changez de version publiée. Une nouvelle version ne garantit pas que vous pourrez reprendre sans restriction à partir d’une ancienne sauvegarde.

## <span id="try-open-ttrpg-through-its-own-route" class="project-doc-anchor" aria-hidden="true"></span><span id="vous-souhaitez-essayer-une-campagne-ouverte-suivez-plutot-ce-chemin" class="project-doc-anchor" aria-hidden="true"></span>Vous souhaitez essayer une campagne ouverte ? Suivez plutôt ce chemin. {#想试开放跑团-再走这条路线}

1. Dans la bibliothèque, cochez « Activer l’essai de jeu de rôle sur table ouvert (expérimental) », puis cliquez sur « Nouveau jeu de rôle sur table ouvert (aperçu) ». Ce réglage est enregistré uniquement dans le navigateur actuel.
2. Enregistrez d’abord l’œuvre. Dans « Règles et règles maison », préparez le paquet de règles de jeu ouvert de cette œuvre. Vérifiez l’aperçu des règles intégrées ou importez un fichier de règles, puis confirmez son utilisation. Ne le remplacez pas par un paquet de règles à l’ancien format provenant d’une campagne ordinaire.
3. Enregistrez et examinez le plan de production, puis autorisez séparément le démarrage. Si la production s’arrête pour la vérification des faits sources ou des attributs des personnages, examinez chaque fait, les personnages qui en ont connaissance et les fiches de personnage complètes. Les cases cochées ne constituent qu’un brouillon sur cette page ; cliquez sur « Poursuivre la production avec les corrections » pour soumettre vos choix.
4. Effectuez vos propres contrôles, publiez et lancez une partie. Décrivez ensuite une action en langage naturel plutôt que d’utiliser un bouton, et vérifiez la clarification, l’approbation, la résolution et le maintien des faits au tour suivant.
5. Si vous utilisez une voix narrative, écoutez un extrait dans « Écouter et choisir la narration » avant de l’adopter. Ne supprimez pas la partie pour résoudre une panne de voix. La synthèse vocale locale avec Qwen nécessite du matériel adapté et des services configurés au préalable ; ne supposez pas que tous les ordinateurs en disposent.

Un aperçu ouvert, une seule partie courte et un test de validation sur une partie longue d’au moins 30 manches consécutives constituent des preuves distinctes. Ouvrir l’essai ne signifie pas que l’expérience à long terme, la qualité réelle des voix et le multijoueur public sont tous finalisés.

## <span id="when-something-blocks-progress" class="project-doc-anchor" aria-hidden="true"></span><span id="que-verifier-en-premier-en-cas-de-blocage" class="project-doc-anchor" aria-hidden="true"></span>Que vérifier en premier en cas de blocage {#卡住时先查哪里}

| Symptôme | Vérification et résolution |
| --- | --- |
| Le plan peut être rempli, mais le démarrage est impossible | Vérifiez le monde figé, les sources manquantes, les règles, la confirmation de l’auteur et le budget actuel |
| La configuration a changé, mais l’examen est toujours obsolète | Revenez à la page de confirmation, enregistrez et actualisez le plan à examiner ; ne démarrez pas à partir de l’ancien résumé |
| Des biographies existent, mais aucun personnage n’est jouable | Vérifiez les règles de création des personnages, la correspondance des règles, les places des joueurs et les fiches de personnage réelles |
| La narration a réussi, mais l’état n’a pas changé | Vérifiez les actions effectives, les résultats des règles et les événements ; ne modifiez pas les sauvegardes manuellement pour ajouter des récompenses |
| Après une interruption, la facturation ou le règlement est incertain | Conservez l’exécution initiale ; vérifiez d’abord son état et les indications de reprise, sans renvoyer aveuglément |
| Le son ou le jeu en ligne est indisponible | Vérifiez séparément les restrictions de l’appareil, du service et du déploiement ; conservez le texte et la partie |

**Vérification finale :** vous pouvez indiquer la version source ; le plan est enregistré et le lancement a été explicitement effectué ; vous avez consulté les livrables ; vous retrouvez votre version publiée ; vous avez effectivement terminé au moins un tour d’arbitrage ; et vous pouvez reprendre la même partie après l’avoir quittée. Consultez la [présentation du jeu de rôle sur table](/fr/features/interactive/ttrpg) pour la liste complète des fonctionnalités et l’historique des versions.
