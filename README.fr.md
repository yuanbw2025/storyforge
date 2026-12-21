<!-- Generated from README.md and i18n/translations.json; do not edit this language file directly. -->
<a id="storyforge-·-故事熔炉"></a>

<p align="center">
  <img src="./public/brand/storyforge-icon.png" alt="Logo de StoryForge" width="80" />
</p>

<h1 align="center">StoryForge · La forge des histoires</h1>

<p align="center"><strong>Écrivez l’histoire et entrez-y.</strong></p>

<!-- readme-languages:start -->
[Chinois simplifié](./README.md) · [Anglais](./README.en.md) · [Français](./README.fr.md) · [Allemand](./README.de.md) · [Italien](./README.it.md) · [Espagnol](./README.es.md) · [Portugais](./README.pt.md) · [Japonais](./README.ja.md) · [Coréen](./README.ko.md)
<!-- readme-languages:end -->

**Tutoriels et échanges :** [Tutoriel vidéo sur Bilibili](https://www.bilibili.com/video/BV1q37j6QExh/) · [Chronique sur Zhihu](https://zhuanlan.zhihu.com/p/2038714210188780594) · **Groupe de discussion QQ : 1082374587** · [Autres moyens de nous contacter](#section-b87573b8d1fb68c0)

<p align="center">Un outil d’IA open source qui privilégie le fonctionnement en local pour créer et vivre des récits. Écrivez des fictions longues ou courtes et adaptez-les en scénarios, en bandes dessinées et en contenus pour bandes dessinées animées. Combinez des extensions pour composer vos propres outils, créez des mondes dérivés et réalisez des expériences interactives telles que des parties de jeu de rôle sur table.</p>

<p align="center">
  <a href="https://storyforge-lab.com/">Site officiel</a> ·
  <a href="https://docs.storyforge-lab.com/fr/">Base de connaissances officielle</a> ·
  <a href="https://github.com/yuanbw2025/storyforge/releases/latest">Télécharger la dernière version</a> ·
  <a href="#section-334c20e1a48091b9">Commencer à créer</a> ·
  <a href="#section-44af4a889131bb95">Découvrir « Le Port des brumes »</a> ·
  <a href="#section-28fbf09dfe7c9c53">Voir l’architecture technique</a>
</p>

<p align="center">
  <a href="https://github.com/yuanbw2025/storyforge/stargazers"><img src="https://img.shields.io/github/stars/yuanbw2025/storyforge?style=flat" alt="Étoiles GitHub" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-yellow" alt="Licence MIT" /></a>
  <img src="https://img.shields.io/badge/Local--first-IndexedDB-967453" alt="Priorité au local avec IndexedDB" />
  <img src="https://img.shields.io/badge/AI-API_or_Local_Codex-32776B" alt="API du modèle de votre choix ou Codex en local" />
</p>

> La fiction longue, la fiction courte, les scénarios, la bande dessinée, les ressources pour séries animées de type BD et le moteur de mondes disposent de points d’accès standard ; les nœuds et les produits interactifs sont en aperçu. Le README est disponible en neuf langues. Consultez directement l’interface et la documentation associée pour connaître les langues disponibles.

<a id="section-5114455606b969cc"></a>
<a id="premiere-utilisation-choisissez-le-telechargement-et-faites-vous-aider-par-une-ia-locale"></a>

## Première utilisation ? Choisissez un mode de téléchargement, puis laissez votre IA locale vous aider à faire l’installation

**StoryForge propose deux modes d’utilisation. Choisissez celui qui répond à vos besoins :**

- **Télécharger le client ou le paquet portable** : Téléchargez le programme adapté à votre appareil depuis la Release officielle, puis installez-le ou décompressez-le avant de l’utiliser.
- **Télécharger le code source via Git** : Vous pourrez facilement suivre les mises à jour du projet, consulter le code, corriger vous-même des problèmes ou développer de nouvelles fonctionnalités.

Si vous ne savez pas comment procéder à l’installation, vous pouvez utiliser un agent IA de bureau comme Trae de ByteDance, WorkBuddy de Tencent, Tongyi Lingma d’Alibaba ou Google Antigravity. Pour les installations courantes, les vérifications de fonctionnement et le dépannage de base, vous pouvez commencer par une version gratuite ou un quota gratuit.

**Choisissez le prompt approprié ci-dessous, renseignez les informations sur votre appareil et votre dossier, puis copiez le tout à l’intention de l’agent.**

<a id="section-b963b2df79cf0cc2"></a>
<a id="option-1-—-telecharger-le-depot-avec-git"></a>

### Méthode 1 : télécharger le dépôt du projet avec Git

> Je souhaite **télécharger le code source de StoryForge avec Git et l’exécuter sur mon ordinateur**. Le dépôt du projet est https://github.com/yuanbw2025/storyforge et le dossier de destination est « indiquez le chemin du dossier que vous avez créé ». Vérifiez d’abord mon environnement local, installez Git si nécessaire, lisez le README et les instructions de développement du projet, installez l’environnement d’exécution et les dépendances requis, lancez le projet et indiquez-moi où l’ouvrir pour l’utiliser. **Avant toute opération, vérifiez les fichiers existants et préservez mes œuvres, ma configuration et mes modifications locales.** Une fois que tout est prêt, expliquez-moi comment mettre le projet à jour à l’avenir.

<a id="section-0c41214cbdceab41"></a>
<a id="option-2-—-telecharger-un-programme-depuis-les-releases-officielles"></a>

### Méthode 2 : télécharger le programme d’installation ou le paquet portable de la version officielle

> Je souhaite **télécharger l’application StoryForge sous forme de paquet depuis une version officielle** pour l’utiliser sur « indiquer Windows, macOS, Linux ou Android ». Le dossier de téléchargement est « indiquer le chemin du dossier ». La page officielle des versions est https://github.com/yuanbw2025/storyforge/releases/latest . Vérifiez quelle est la dernière version stable officielle et choisissez un programme d’installation ou un paquet portable adapté au système et à l’architecture du processeur de l’appareil cible. Après le téléchargement, vérifiez le paquet à l’aide des informations officielles de vérification, puis aidez-moi à l’installer ou à l’extraire et à le lancer. Si le paquet est destiné à un téléphone, expliquez-moi comment le transférer sur le téléphone et l’installer. **Si StoryForge est déjà installé, guidez-moi d’abord pour sauvegarder mes œuvres et ma configuration, puis procédez à la mise à jour selon les instructions officielles.** Si aucun paquet n’est compatible avec mon appareil, indiquez les options disponibles.

**Guide d’utilisation, base de connaissances du projet et espace pour signaler des bugs, suggérer des fonctionnalités ou signaler des problèmes de documentation :**

[Base de connaissances officielle de StoryForge](https://docs.storyforge-lab.com/fr/)

**N’hésitez pas à cliquer sur Star en haut à droite du dépôt pour ajouter le projet à vos favoris et ainsi le retrouver facilement, le suivre et recevoir ses mises à jour.**

---

<a id="section-46b6ede200b47127"></a>
<a id="important-—-utilisez-des-agents-locaux-comme-trae-de-bytedance-ou-workbuddy-de-tencent-telechargez-les-depuis-leur-site-officiel-et-connectez-vous-pour-beneficier-d-un-quota-gratuit-pour-diagnostiquer-et-signaler-les-problemes"></a>

## Important : le projet est encore en développement. Utilisez un agent local pour diagnostiquer les problèmes et transmettre vos retours, par exemple Trae de ByteDance ou WorkBuddy de Tencent. Téléchargez-le sur son site officiel et connectez-vous pour bénéficier d’un quota gratuit.

StoryForge est encore en développement et **une seule personne assure son développement et sa maintenance**. L’application compte de nombreuses fonctionnalités, il est donc inévitable de rencontrer quelques bugs. Vos signalements sont les bienvenus.

**Que vous lanciez StoryForge via Git ou utilisiez le client téléchargé, l’agent de bureau local peut vous aider à résoudre les problèmes.** Si un chapitre ne s’ouvre pas, si la génération échoue, si l’enregistrement ne se déroule pas comme prévu ou si l’application se ferme, demandez à l’agent d’examiner les messages d’erreur et les diagnostics disponibles, de synthétiser ses constatations et d’envoyer directement un rapport de bogue.

**Copiez le passage ci-dessous à l’intention de l’agent et indiquez ce que vous avez observé :**

> Je rencontre un problème avec StoryForge : « Décrivez ce que vous constatez ». Vérifiez la version actuelle, le message d’erreur et les informations de diagnostic pertinentes. Rassemblez les étapes pour reproduire le problème, les résultats attendus et observés, ainsi que les journaux pertinents, puis **envoyez un rapport de bogue directement via le canal de signalement officiel du projet**. Si le même problème a déjà été signalé, complétez le ticket existant. Avant l’envoi, retirez les clés API, les informations de compte et les manuscrits privés. Après l’envoi, communiquez-moi le numéro ou le lien du signalement. **Préservez mes œuvres, ma configuration et mes modifications locales, puis poursuivez le diagnostic et proposez une correction.**

L’agent peut examiner le problème, organiser les résultats et transmettre le signalement en une seule fois. La version, les étapes de reproduction et les informations sur l’erreur permettent aussi à l’équipe de maintenance de traiter le problème plus vite.

Si le problème est assez simple, vous pouvez aussi demander à votre agent local de vous aider à le corriger et continuer à utiliser l’application en attendant les prochaines mises à jour. **Sauvegardez vos données avant de les traiter et conservez les fichiers d’origine ainsi que vos propres œuvres avant toute modification.**

Si vous souhaitez développer de nouvelles fonctionnalités, vous pouvez vous appuyer sur un agent local pour prolonger ce projet, en faire votre propre projet ou proposer des améliorations à StoryForge via une PR.

---

<a id="section-645c5aebee859beb"></a>
<a id="site-officiel-demonstration-et-base-de-connaissances"></a>

## Site officiel, essai du produit et base de connaissances officielle

Si vous découvrez le projet, commencez par la présentation sur le site officiel. Pour voir l’interface réelle, ouvrez la page de démonstration autonome. Lorsque vous serez prêt à créer, téléchargez la dernière version portable et configurez-la en suivant la base de connaissances.

| Accès | Ce que vous pouvez faire |
|---|---|
| [Site officiel](https://storyforge-lab.com/) | Découvrir le projet et le produit, accéder à l’Atelier communautaire et trouver les coordonnées |
| [Démo du projet](https://storyforge-lab.com/storyforge/) | Explorer l’interface réelle, lire des exemples, créer une copie de démonstration et la modifier manuellement ; la configuration de l’API, la génération par IA et les services externes sont désactivés |
| [Atelier communautaire](https://storyforge-lab.com/workshop) | Découvrir les extensions et packs de contenu de la communauté, consulter leurs auteurs, dépendances et fonctionnalités, puis les télécharger et les importer dans l’application locale |
| [Base de connaissances officielle](https://docs.storyforge-lab.com/fr/) | Installation, prise en main en cinq minutes, utilisation du produit, configuration des modèles, sauvegarde et restauration, techniques de rédaction de prompts, développement d’extensions et dépannage |
| [Mises à jour et état du développement](https://docs.storyforge-lab.com/fr/updates/changelog) | Consulter séparément les changements destinés aux utilisateurs sur la branche principale, les travaux de développement non fusionnés et les preuves des vérifications passées |

[État du développement](https://docs.storyforge-lab.com/fr/updates/development-status) · [Versions sur GitHub](https://github.com/yuanbw2025/storyforge/releases)

La base de connaissances est actuellement disponible en chinois et en anglais. La version d’essai utilise un espace de stockage distinct dans le navigateur ; elle ne partage pas automatiquement les manuscrits avec la version locale complète ni avec les autres domaines ou ports. Les anciennes publications sont des versions historiques figées. Vérifiez séparément les fonctionnalités de la branche principale, le déploiement de l’application et la publication de la base de connaissances.

<a id="section-01955288eac37256"></a>
<a id="nouvelles-capacites-et-utilisation"></a>

## Fonctionnalités récentes et mode d’emploi

Les informations ci-dessous ont été vérifiées par rapport à la branche distante main le 2026-10-13. La fiction longue, la fiction courte, les scénarios, la bande dessinée, les ressources de bande dessinée animée et le moteur de monde disposent de points d’accès en production. Les nœuds et les produits interactifs restent en préversion, et l’API 1 / le SDK 0.1 des extensions sont en préversion pour les développeurs.

<a id="section-3f2180ec270ff361"></a>
<a id="preproduction-de-series-animees"></a>

### Préproduction d’une bande dessinée animée : du récit au dossier de livraison plan par plan

Dans « Ressources pour bandes dessinées animées », partez d’une phrase ou d’un roman pour élaborer une bible de série, planifier les épisodes et préparer les ressources de personnages, de costumes, de scènes, d’accessoires et de son, puis les temps forts et le scénario de chaque épisode, les storyboards et les images de référence. Les prompts visuels et de mouvement sont gérés séparément. Le contrôle qualité vérifie la continuité, les droits d’utilisation des ressources et les contraintes de l’outil cible avant la génération d’un pack d’adaptation pour Seedance, Runway, LTX ou des outils génériques. Les versions des ressources et des livrables sont conservées, et les plans concernés sont vérifiés après chaque révision. La livraison s’arrête avant la génération vidéo externe. La génération vidéo, le montage, le doublage, le mixage et la finalisation de la vidéo doivent être réalisés dans des outils en aval. Les packs d’adaptation ne garantissent pas que les offres actuelles des fournisseurs tiers prennent en charge toutes les fonctionnalités.

[Guide d’utilisation détaillé](https://docs.storyforge-lab.com/fr/features/motion-drama)

<a id="section-3946a5a61771d2ee"></a>
<a id="plugins-et-atelier-creatif"></a>

### Extensions et Atelier : combiner les outils pour chaque œuvre

Les extensions fonctionnelles installables, les packs de contenu sans code et les ensembles aux dépendances verrouillées peuvent être activés par œuvre ou par monde. Douze packs de référence présentent des notes, des cartes, des calendriers, des frises chronologiques, des tableaux d’intrigue, des flux de travail à base de nœuds, de l’IA personnalisée et des outils externes. Les premières interfaces de remplacement dédiées concernent l’histoire du monde et la progression du récit.

Après avoir ouvert `/workshop/discover` dans l’application et activé explicitement l’aperçu développeur, vous pouvez d’abord créer une œuvre ou un monde indépendant pour faire un essai, puis confirmer que vous faites confiance à l’extension et souhaitez l’installer. La désactivation ou la désinstallation conserve les données de l’extension. Réinstaller la version correspondante rétablit ses interactions dédiées.

Les développeurs peuvent utiliser le SDK public pour vérifier et empaqueter des fichiers `.sfplugin`, ou confier l’écriture du plugin à leur propre IA en lui fournissant les instructions et le dossier de ressources de compétence de la base de connaissances. Les plugins d’interface native s’exécutent sous la même origine : vous devez faire confiance à l’auteur comme au code. Une déclaration de capacités n’est pas un bac à sable contre le code malveillant. L’Atelier du site officiel et la gestion des installations locales dans l’application ont des rôles distincts.

[Guide d’utilisation détaillé](https://docs.storyforge-lab.com/fr/workshop/)

<a id="section-a9132ce257411938"></a>
<a id="nœuds-relier-reviser-reprendre"></a>

### Aperçu des nœuds : décomposer, relier, réviser et restaurer

Ajoutez un nœud en cliquant dessus dans la bibliothèque de nœuds ou en le faisant glisser depuis celle-ci. Vous pouvez aussi le rechercher sur le canevas pour le créer. Tirez une liaison depuis un port d’entrée ou de sortie, choisissez un nœud compatible, puis rétablissez la liaison après l’avoir coupée. Dans un nœud de génération, vous pouvez choisir un modèle de prompt intégré ou personnalisé, lier des variables, ajouter des exigences et régler des paramètres tels que la température, les tokens de sortie et le nombre de propositions.

Les ajustements du modèle sont enregistrés avec le graphe actuel sans modifier le modèle global. « Exécuter jusqu’à ce nœud » ne traite que la cible et les nœuds amont nécessaires ; les autres branches peuvent rester à l’état de brouillon. Une fois les modifications apportées aux propositions et les choix de version enregistrés, les nœuds officiels autorisés répercutent les modifications en suivant le même circuit d’acceptation de la fiction longue. Après actualisation, vous pouvez d’abord restaurer les résultats enregistrés, mais la reprise de la génération nécessite toujours une action distincte. La validation complète de l’ensemble des modes se poursuit.

[Guide d’utilisation détaillé](https://docs.storyforge-lab.com/fr/features/nodes)

<a id="section-2b8268254e27fd65"></a>
<a id="codex-local-et-modeles-par-tache"></a>

### Configuration locale de Codex et des tâches multimodèles

En plus des API cloud et des services compatibles comme Ollama et LM Studio, la version locale peut passer par Codex app-server pour utiliser un compte ChatGPT auquel vous êtes déjà connecté. Dans les Paramètres, vous pouvez vérifier l’état de la connexion, choisir parmi les modèles réellement disponibles et attribuer des préréglages aux tâches, sans saisir de clé API pour ce canal. Celui-ci ne prend en charge que le texte et les sorties structurées et n’est pas disponible dans la version en ligne entièrement statique. Les images, l’audio et les plongements vectoriels nécessitent toujours une configuration distincte. L’abonnement impose des limites d’accès aux modèles et d’utilisation : il ne donne pas droit à un usage gratuit et illimité. Après une déconnexion, vous pouvez consulter les requêtes récentes. Les requêtes dont le résultat est inconnu ne sont pas renvoyées automatiquement et l’application ne bascule pas automatiquement vers une autre API payante.

[Guide d’utilisation détaillé](https://docs.storyforge-lab.com/fr/getting-started/model-config)

<a id="section-ffaac3a963f605b8"></a>
<a id="caracteristiques-techniques"></a>

## Particularités techniques : quel problème chaque couche résout-elle ?

| Technologie et conception | Mise en œuvre et avantages |
|---|---|
| React + TypeScript + Vite | Interface du produit, types métier explicites et compilation indépendante ; Zustand gère l’état des interactions, TipTap permet de modifier le corps du texte et Three.js prend en charge les scènes 3D intégrées |
| Dexie et IndexedDB, et cycle de vie des données | Les œuvres et les sauvegardes sont stockées localement dans le navigateur ; PROJECT_TABLES uniformise la sauvegarde, l’importation, la suppression, la migration et le remappage des références pour les tables. L’export du corps du texte et la sauvegarde complète ont des rôles distincts |
| Contexte et adoption traçables | CONTEXT_SOURCES et assembleContext() enregistrent les accès en lecture ; la passerelle de contexte récupère les éléments à la demande et conserve leurs sources ; FIELD_REGISTRY, AdoptionSchema et adopt() encadrent l’écriture dans les données officielles |
| Cadre d’exécution durable et protection des versions | Les compétences, contrats d’exécution, événements, points de contrôle, candidats et reçus relient les entrées et les résultats d’une même tâche ; le périmètre et la version sont vérifiés avant l’adoption, et les candidats sauvegardés peuvent être récupérés |
| Produits indépendants et mondes figés | La fiche de l’œuvre détient le contenu de l’œuvre ; le scellement du monde fige sa sémantique sous une forme versionnable. Chaque produit dérivé lit selon son propre SourcePlan et détient ses propres ressources multimédias, publications et sauvegardes, de sorte qu’une partie ne puisse pas réécrire l’œuvre originale |

Pour les points d’entrée et les limites du code source, consultez ci-dessous l’architecture, le catalogue produit et les éléments de preuve issus des tests de régression. Les contraintes techniques aident à conserver les éléments qui fondent les décisions et à rétablir l’état, mais l’effet littéraire, la manière dont les personnages sont dépeints et les capacités des modèles tiers restent à l’appréciation de l’auteur.

**À lire ensuite :** [Guide de la BD animée](https://docs.storyforge-lab.com/fr/features/motion-drama) · [Installation et développement dans l’Atelier](https://docs.storyforge-lab.com/fr/workshop/) · [Guide des nœuds](https://docs.storyforge-lab.com/fr/features/nodes) · [Configuration des modèles](https://docs.storyforge-lab.com/fr/getting-started/model-config) · [Sauvegarde et restauration](https://docs.storyforge-lab.com/fr/guides/backup-restore) · [Prompts et méthodes de création](https://docs.storyforge-lab.com/fr/prompts/) · [Retours et assistance](https://docs.storyforge-lab.com/fr/feedback/)

<a id="section-44af4a889131bb95"></a>
<a id="decouvrez-une-histoire-originale"></a>
<a id="try-a-story"></a>

## Commencez par découvrir une histoire

<a id="section-1a5858f95f233788"></a>

### Port-Brume : Les cloches de la marée perdue · Une œuvre intégrée sans API requise

Après avoir démarré le projet, cliquez sur **Port de Brume : les cloches de la marée perdue** sur la page d’accueil, ou ouvrez `/storyforge/play/mist-harbor` sur le site local. Choisissez le roman visuel ou l’aventure textuelle, puis cliquez sur « Commencer l’histoire » pour jouer. Aucune API de modèle n’est nécessaire.

Restaurée à partir de l’histoire de la présentation d’origine, cette édition comprend 18 nœuds narratifs, 158 temps forts, trois fins et 17 éléments visuels d’origine, dont des décors, des sprites de personnages et des illustrations CG. Dans l’aventure textuelle, vous pouvez observer, dialoguer et recueillir des preuves. Dans le roman visuel, vous pouvez lire ligne par ligne, choisir des branches et sauvegarder votre progression sur la scène. Le premier lancement crée un monde indépendant, Port-Brume, ainsi qu’une version publiée du produit, sans modifier les projets existants. « Continuer à jouer » reprend votre progression ; « Recommencer » crée une sauvegarde distincte. La sauvegarde complète du projet comprend le scénario, les ressources multimédias du produit et les sauvegardes de partie.

Il s’agit d’une œuvre écrite à l’avance et intégrée à l’application, sans dialogue généré par un modèle à l’exécution ni doublage. Cela ne signifie pas que la fonctionnalité de génération de jeux textuels à usage général est terminée. Depuis la page de l’œuvre, vous pouvez ouvrir l’espace de travail du monde pour consulter le manuscrit original. Modifier le manuscrit ne met pas automatiquement à jour le jeu publié.

<a id="section-c6a10ce14a2aa84f"></a>
<a id="fog-harbor-the-last-light-—-preversion-communautaire-de-jeu-de-role"></a>

### « Le Port des brumes : la dernière lumière » · Aperçu communautaire d’un jeu de rôle sur table original

> Le retour en mer de ce soir, la vérité d’il y a dix ans. La dernière lanterne des marées est sur le point de s’éteindre. Avec vos compagnons, vous devez enquêter sur un ancien naufrage et choisir une issue pour ceux qui rentrent par la mer ce soir.

![Page des aventures sur table : point de départ de Port-Brume : La dernière lumière](./website-docs/public/assets/current/fr/ttrpg-current.png)

Sous la conduite d’un Gardien IA, vos compagnons et vous enquêtez sur un ancien naufrage, cherchez des indices et décidez du dénouement. Le jeu est fourni avec le dépôt. Configurez votre propre API de modèle pour commencer. L’image ci-dessus montre le point d’accès à la démo jouable.

**Déroulement du jeu :** proposer une action → la résoudre selon les règles → recevoir la réponse du gardien → consulter les indices → enregistrer et continuer.

[Lancement de l’application et configuration des modèles](#section-334c20e1a48091b9) · [Guide des joueurs](./examples/ttrpg/README.md) · [Compte rendu de la production et des tests en jeu réels](./examples/ttrpg/fog-harbor/production-status.md)

<details>
<summary>Comment essayer le jeu et ce qui est disponible actuellement</summary>

- **Partie menée par un Gardien IA** : jouez en solo avec deux compagnons IA ou à plusieurs en vous passant le même appareil.
- **Règles originales à 2d6** avec enquêtes, indices, secrets de personnages et choix de fin qui ont un prix.
- 7 scènes, 6 indices et 3 fins. Mettez la partie en pause, actualisez pour reprendre ou chargez un point de contrôle.
- Le paquet de jeu, la couverture et les ressources multimédias incluses sont déjà dans le dépôt. Inutile de chercher un autre module.

**Pour commencer :** Lancez la dernière version de la branche principale → « Jeu de rôle sur table » sur la page d’accueil → « Œuvres de jeu de rôle » plus bas → « Commencer une nouvelle aventure ». Vous pouvez aussi ouvrir `/storyforge/play` sur ce site. Configurez votre propre API de modèle, puis choisissez votre personnage et votre mode de participation pour commencer.

Cette œuvre est un aperçu communautaire qui se joue en local. Le multijoueur public en ligne n’est pas encore déployé. Se passer l’appareil pour jouer ne protège pas non plus les secrets vis-à-vis de son propriétaire. Consultez le [guide des joueurs](./examples/ttrpg/README.md) et le [compte rendu de la production et des essais de jeu effectivement réalisés](./examples/ttrpg/fog-harbor/production-status.md).

</details>

<a id="section-1a0d2bc408a8322a"></a>

### Trois jeux narratifs en 3D · À découvrir dans un monde ouvert textuel

Après avoir lancé l’application depuis le code source le plus récent de `main`, accédez à **Monde ouvert textuel → Jeux narratifs intégrés**. Aucune API, aucun modèle supplémentaire ni aucun moteur de jeu externe n’est nécessaire. Les cartes de ces trois jeux ne s’affichent pas sur la page d’accueil.

| Œuvre | Contenu | Chemin local |
|---|---|---|
| Trace de marée : Entre deux sons | Environ 4 à 5 minutes ; enquête, outils, ouverture des vannes dans l’ordre, deux itinéraires de sauvetage et une fin | `/storyforge/play/tidemark-echo` |
| Trace de marée : La dernière lumière | Dix chapitres de fantasy en bord de mer, une intrigue principale d’au moins 30 000 caractères chinois, au moins 500 répliques distinctes et quatre fins | `/storyforge/play/tidemark` |
| Aphélie : Quai numéro sept | Dix chapitres de science-fiction dans l’espace lointain, des énigmes liées à des équipements, des intrigues secondaires et quatre fins ; atteint aussi le seuil de contenu d’une œuvre longue | `/storyforge/play/aphelion` |

Nous vous conseillons de commencer par « Entre deux sons ». Sur ordinateur, déplacez-vous avec WASD, les touches fléchées ou un clic, et appuyez sur E pour interagir avec ce qui se trouve à proximité. Sur mobile, utilisez les boutons à l’écran. Les paramètres proposent une exploration textuelle, des graphismes allégés et des modes de lecture. Au premier démarrage explicite, une version distincte du monde et une publication distincte du jeu seront préparées. La progression est enregistrée dans le navigateur actuel. Les nouveaux voyages et les branches issues d’un point de contrôle préservent la sauvegarde d’origine ; une sauvegarde complète du projet permet de restaurer la progression du jeu. L’installation des dépendances npm nécessite une connexion à Internet. Une fois le chargement terminé, l’intrigue principale est jouable hors ligne.

Les trois œuvres utilisent des scripts figés, sans dialogue avec l’IA en saisie libre ni doublage des personnages. Cela ne signifie pas que toutes les capacités de production de jeux à usage général sont disponibles. Les anciennes archives de publication ne recevront pas automatiquement ce contenu. Téléchargez de préférence la [dernière version portable](https://github.com/yuanbw2025/storyforge/releases/latest) ; vous pouvez aussi exécuter la version la plus récente de `main`.

<a id="section-905473a352159370"></a>
<a id="pourquoi-storyforge"></a>

## Pourquoi choisir StoryForge

- **La fiction longue dispose d’une mémoire traçable.** Le texte original, les faits, les résumés et la recherche à la demande aident à retrouver les indices semés plus tôt. La mise au propre après chaque chapitre permet de prendre en compte les changements confirmés dans la suite de l’écriture. [Découvrir la fiction longue](#section-6c687a867b51f1f4)
- **Chaque type d’œuvre dispose d’un processus de production dédié.** La fiction courte bénéficie de contrôles de longueur et de vérifications du texte finalisé, les scénarios conservent les éléments sur lesquels repose l’adaptation et la bande dessinée permet de gérer séparément les cases, les illustrations et le lettrage. [Découvrir les produits de création autonomes](#section-0fdaff4e29d42c06)
- **Vous gardez la maîtrise de la génération par IA.** Le processus de création formel produit d’abord des propositions, qui ne sont intégrées à l’œuvre qu’après confirmation de l’auteur. Harness protège les versions, fournit des preuves d’exécution et offre des mécanismes de récupération. [Voir l’architecture et les preuves de test](#section-28fbf09dfe7c9c53)

**Sur cette page :** [Démarrage rapide](#section-334c20e1a48091b9) · [Choisir un produit](#section-e66f1d8f253abd43) · [Première création](#section-8672f5bebf7c9963) · [Fiction longue et nœuds](#section-6c687a867b51f1f4) · [Scénarios courts et bande dessinée](#section-0fdaff4e29d42c06) · [Mondes et expériences interactives](#section-584ea2621d0d15bb) · [Harness](#section-28fbf09dfe7c9c53) · [Modèles et coûts](#section-b3344a94fa0a17e0) · [Sauvegardes et confidentialité](#section-b6e483e47b929ed0) · [Échanges et assistance](#section-b87573b8d1fb68c0)

<a id="section-334c20e1a48091b9"></a>
<a id="demarrage-rapide"></a>
<a id="quick-start"></a>

## Démarrage rapide

> **Note de version** : Cet article a été vérifié à partir de la branche main au 13/10/2026. Les captures d’écran existantes conservent l’interface bleu-vert du 15/09/2026. La fiction longue, la fiction courte, les scénarios, la bande dessinée, les ressources pour les séries de bande dessinée animée et le moteur de monde disposent désormais de points d’accès officiels. Les aventures textuelles et les mondes ouverts textuels sont encore en développement. Pour les services en ligne et les fonctionnalités propres à chaque produit, reportez-vous aux descriptions des pages correspondantes. Les anciennes versions publiées sont figées et n’intègrent pas toutes les fonctionnalités ajoutées depuis à la branche principale. Il peut y avoir un décalage de déploiement sur le site en ligne. Pour essayer les nouveautés présentées dans cet article, utilisez de préférence le code source le plus récent de la branche principale.

<a id="section-0526f026473214d6"></a>

### Essayer le projet sur le site officiel

[Accéder à la version de démonstration sur le site officiel](https://storyforge-lab.com/storyforge/) : explorez l’interface réelle du produit, les œuvres intégrées et les copies d’exemple, et essayez la modification manuelle. La configuration de l’API, la génération par IA et les services externes sont désactivés. Les données de démonstration sont conservées dans un espace distinct du navigateur actuel. Elles ne sont pas envoyées en ligne, et la démonstration ne lit ni les manuscrits ni les clés de la version locale. Pour vos créations, utilisez la version complète ci-dessous et effectuez vos propres sauvegardes.

Les développeurs peuvent utiliser `npm run build:showcase` pour générer un paquet de démonstration statique autonome dans `dist-showcase/`, à déployer sur `/storyforge/`. Il partage les pages et la logique métier de la compilation ordinaire `npm run build`, mais utilise une base de données et un préfixe de stockage distincts. Ne remplacez pas la compilation de démonstration du site officiel par la compilation ordinaire. Le déploiement nécessite aussi des routes statiques en lecture seule et une CSP ; consultez `docs/WEBSITE-EXPERIENCE.md` dans le dépôt platform.

<a id="section-8f2fd22ffd6cf2de"></a>

### Ouvrir en ligne

Accédez à **[StoryForge en ligne](https://yuanbw.vercel.app/storyforge/)**. Dans le code source actuel, la nouvelle interface bleu-vert est le point d’entrée officiel. Chaque produit permet de créer et de gérer des œuvres sur sa propre page. La section « Œuvres d’exemple » de la page d’accueil permet de lire et d’essayer des œuvres existantes. Les aventures textuelles et les mondes ouverts textuels sont toujours signalés comme étant en développement et non officiels.

Les fonctions essentielles de création en local ne nécessitent pas de compte StoryForge. Pour générer du contenu avec l’IA, vous devez configurer un service de modèles. Lors de la première utilisation, vous pouvez créer une œuvre et renseigner ses éléments d’univers à la main avant de connecter l’IA.

Si l’interface en ligne diffère de celle décrite ici ou si les restrictions interorigines du navigateur limitent l’accès à l’API du modèle, utilisez la méthode locale ci-dessous. Le site et l’adresse locale ont chacun leurs propres données dans le navigateur : exportez une sauvegarde avant de passer de l’un à l’autre.

<a id="section-3929f5867ab6844b"></a>

### Exécution locale

Nous recommandons **Node.js 24** (la même version qu’en CI) et npm. L’application peut être exécutée à partir du code source sous Windows, macOS et Linux.

```bash
git clone -c core.longpaths=true https://github.com/yuanbw2025/storyforge.git
cd storyforge
npm ci
npm run dev
```

Sous Windows, utilisez Git for Windows et choisissez un chemin de dossier plus court. La commande de clonage ci-dessus active les chemins longs pour ce dépôt avant le checkout. Si le message `Filename too long` ou une erreur fatale de checkout s’affiche, arrêtez-vous et ne lancez pas npm. Conservez le dossier incomplet et les modifications locales qu’il contient, puis clonez le dépôt dans un nouveau dossier pour éviter d’écraser des fichiers. `npm run dev` refuse désormais de démarrer Vite si des fichiers sources ou de configuration essentiels sont manquants ; cette vérification ne garantit pas l’intégrité de tous les fichiers. Consultez la [documentation de configuration du clonage Git](https://git-scm.com/docs/git-clone#Documentation/git-clone.txt--ckeyvalue).

Ouvrez l’adresse affichée dans le terminal. Le chemin de l’application est `/storyforge/`. La configuration par défaut utilise `http://localhost:1111/storyforge/`. Si le démarrage échoue, vérifiez d’abord les erreurs affichées dans le terminal. Laissez le terminal ouvert pendant l’utilisation de l’application et appuyez sur `Ctrl+C` pour quitter.

**Vous ne souhaitez pas installer d’environnement de développement ?** Ouvrez la [page de téléchargement de la dernière version](https://github.com/yuanbw2025/storyforge/releases/latest), choisissez le dernier ZIP portable adapté à votre ordinateur, extrayez tout le dossier, puis lancez `Start-StoryForge`. Le paquet comprend l’interface actuelle, les ressources multimédias intégrées et Node.js ; aucune dépendance npm n’est à installer. Sous Windows, double-cliquez sur `.cmd` ; sur Mac, double-cliquez sur `.command` ; sous Linux, exécutez `.sh`. Les étapes détaillées figurent dans le [guide d’installation](https://docs.storyforge-lab.com/fr/getting-started/install). Pour créer avec l’IA, configurez vous-même le service de modèle. Les produits en aperçu conservent leur mention d’aperçu.

Même sans Git, vous pouvez [télécharger le dernier code source de main au format ZIP](https://github.com/yuanbw2025/storyforge/archive/refs/heads/main.zip). Décompressez l’archive, puis exécutez `npm ci` et `npm run dev` dans le répertoire du projet.

[Dernière version et téléchargements](https://github.com/yuanbw2025/storyforge/releases/latest) propose le paquet portable actuel ; [Toutes les versions précédentes](https://github.com/yuanbw2025/storyforge/releases) conserve les anciennes versions. **Le ZIP « Source code » contient toujours le code source et nécessite les commandes ci-dessus ; ne le confondez pas avec le ZIP portable.**

<a id="section-c296531927f707a2"></a>

### Connecter Codex ou un IDE à StoryForge

StoryForge MCP destiné aux projets de création. Dans **Paramètres → StoryForge MCP**, autorisez le client local dans la version de développement, l'installation de bureau ou la version portative. À partir des paramètres généraux, vous pouvez autoriser la consultation de la liste des œuvres, demander la création d'un espace de travail ou importer un backup. Pour lire le texte ou gérer un projet existant, autorisez-vous dans les paramètres de l'espace de travail.

La bibliothèque des œuvres de MCP permet de rechercher des œuvres longues, courtes, adaptées, en série de manga, dans des mondes indépendants, de jeux de rôle, d'interactions entre personnages, de villes intelligentes basées sur l'IA et de projets de type AVG. L'outil de création général `storyforge_workspace_create` prend en charge les œuvres longues, courtes, les mondes indépendants, les jeux de rôle, les interactions entre personnages, les villes intelligentes basées sur l'IA et les projets de type AVG. Les œuvres de type aventure textuelle et les mondes ouverts textuels utilisent respectivement les interfaces de création originales et leurs sources spécifiques. Les œuvres finales intégrées et les opérations spécifiques associées ne sont pas incluses dans la portée de l'autorisation.

Lorsque vous **connectez le projet actuel**, veuillez conserver les onglets du navigateur ou les fenêtres de bureau autorisés. Utilisez `storyforge_workspace_get` pour valider l'identité du projet, du monde et de l'œuvre, puis `storyforge_workspace_section_list` pour consulter les pages accessibles depuis le bureau de travail. Après avoir changé d'œuvre, effectuez à nouveau l'autorisation. Les paramètres d'apparence, la configuration des modèles, les prompts, les workflows, les ateliers, les sauvegardes cloud et le compte sont chacun soumis à une autorisation distincte. L'autorisation locale pour l'apparence permet de lire et de réinitialiser les préférences de taille des champs de saisie longs. L'activation ou désactivation du zone de mémoire nécessite une autorisation séparée. Utilisez `storyforge_device_memory_workspace_get` pour obtenir l'état et les versions, puis demandez `storyforge_device_memory_workspace_set`. Ce bouton influence tous les projets locaux ; lors du changement, il ne lit ni n'écrit le répertoire. Les étapes impliquant la connexion, les clés, le choix de fichiers et la confirmation de l'auteur sont effectuées directement dans l'application.

**Utilisez la bibliothèque de prompts.** Sous autorisation de prompt locale, utilisez `storyforge_device_prompt_genres` pour consulter les paquets de thèmes et les versions mises à jour, et `storyforge_device_prompt_library_change` pour basculer entre paquets de thèmes ou pour importer en masse. `storyforge_device_prompt_export_all` permet d'exporter entièrement la bibliothèque de modèles ou la bibliothèque de flux de travail. Les fichiers volumineux peuvent transmettre les annexes en cours de transfert dans la même connexion à une opération d'importation. L'importation crée une copie personnelle ; les modèles restent par défaut désactivés.

**Indication de l'expérimentation de commande.** Utilisez d'abord `storyforge_device_workflow_list` pour obtenir le numéro de flux de travail et la version de révision, puis autorisez l'opération visant un long mémoire ou un monde indépendant. `storyforge_node_workflow_experiment` est exécuté une étape à la fois ; l'auteur doit activer l'expérimentation dans la fenêtre originale et vérifier l'entrée du modèle. Par `previousAttachmentId`, poursuivez, modifiez, sautez ou réexécuter ; tout changement dans un nœud antérieur rendra les versions ultérieures de la version de brouillon inutilisables. Enregistrez les contenus nécessaires avant l'expiration du document joint. L'expérimentation ne sera pas enregistrée dans l'œuvre.

**Lors de la création d'une œuvre interactive**, vérifiez d'abord la version et la licence d'utilisation du plan et du monde sélectionné. En tant qu'exemple, utilisez `storyforge_ttrpg_authoring_get` pour lire la révision actuelle, demander la lecture ou la modification du plan, puis sélectionnez le monde gelé, vérifiez le point de départ et les données, prévoyez et enregistrez le plan de création. Les propositions de scénarios et les conceptions ouvertes utilisent des procédures distinctes de candidature et de validation. L'activation de la création automatique dans le espace de travail, l'autorisation d'une création spécifique, le lancement et la publication sont traités séparément. L'activation d'un interrupteur ne déclenche pas automatiquement une requête de modèle.

**Soumettre une œuvre à la communauté** nécessite que l'environnement actuel soit ouvert « Communauté et diffusion ». Dans « Soumission des créateurs », sélectionnez l'œuvre locale et autorisez la page actuelle. `storyforge_community_creator_status` affiche les versions officielles des œuvres créées ainsi que les demandes correspondantes au compte. `storyforge_community_creator_preview` permet de vérifier localement le package de diffusion. Utilisez le hachage retourné pour demander `storyforge_community_creator_submit` ; lors des mises à jour, transmettez également l'ID de la demande retournée et le temps de mise à jour. L'auteur peut valider la soumission seulement après avoir vérifié le prix, la licence, les supports et les droits. En cas de retrait, utilisez `storyforge_community_creator_withdraw` et confirmez à nouveau. Si les services et les credentials ne sont pas configurés, l'accès est limité à la consultation et à la vérification locale. Changer d'œuvre, de service, de credentials ou quitter la page de soumission annule l'autorisation. En cas de déconnexion, revenez à l'opération initiale pour éviter une soumission multiple.

**Aperçu et vérification du plan du volume** Obtenez l'ID du volume et la version à partir de `storyforge_work_outline_list`. Utilisez `storyforge_work_outline_review` avec `diagnose` pour obtenir le rapport, puis `rewrite` pour spécifier les pièces jointes et les ID de problèmes. L'auteur peut adopter uniquement les modifications sélectionnées via `apply`. Chaque étape doit être confirmée séparément. Conservez les pièces jointes de l'étape précédente dans la connexion originale jusqu'à la fin de l'étape suivante. Une fois quitter la fenêtre d'autorisation ou libérer les pièces jointes, le projet candidat ne peut plus être utilisé. Pour la révision finale, si seulement la sauvegarde des cases est requise, utilisez `storyforge_work_chapter_organization_selection_save` ; si les cases sont à effacer, l'adoption officielle nécessite une confirmation supplémentaire.

**Vérification des interactions entre personnages selon les entretiens** : utilisez `storyforge_chat_author_build_get` pour obtenir le numéro de révision de production et l'identifiant `brief` enregistré. Transmettez les trois champs de `productionId`, `expectedStateRevision` et `brief`, ainsi que le nouveau `requestKey`, à `storyforge_chat_author_consultation_evidence_read`. Après validation par l'auteur, l'annexe fournit les champs adoptés dans ce projet, les raisons et les citations pertinentes. `total` correspond au nombre de registres figés, `available` au nombre de registres pouvant être reconstitués. Les textes d'origine manquants ne seront pas régénérés.

**Vérifiez les échanges des personnages** en utilisant d'abord `storyforge_chat_player_narrative_context_list` pour lister les appels antérieurs à ce dossier. Utilisez `storyforge_chat_player_run_progress` pour lire la phase, ou `storyforge_chat_player_narrative_context_read` pour demander l'accès au contenu visible pour le joueur. Les enregistrements historiques non vérifiables ne seront pas remplacés par la situation actuelle.

**Lorsque vous réécrivez les messages d'un projet de personnage**, obtenez le numéro de message visible à partir de `storyforge_chat_player_history`. Vérifiez l'impact à l'aide de `storyforge_chat_player_message_plan`, puis transmettez la version archivée originale et `planHash` à `storyforge_chat_player_message_change`. Recherchez et excluez uniquement les modifications concernant les citations de dialogue. Chaque type de modification — réécriture, continuation ou sélection de versions historiques — crée une branche distincte. Après lecture de `pending` dans la nouvelle branche, traitez le brouillon avec `storyforge_chat_player_edit_apply`. La réécriture du personnage génère et examine des candidats, en vérifiant l'exécution originale avec `storyforge_chat_player_edit_run_get`, en lisant les expressions visibles avec `storyforge_chat_player_edit_run_read`, puis en confirmant l'adoption, l'annulation ou le retour à l'examen initial avec `storyforge_chat_player_edit_run_decide`. Les messages de la branche originale sont conservés.

**Lors de la vérification du progrès de la création d'un monde ouvert à texte**, transmettez `productionId` et `buildId` à `storyforge_open_world_creator_tracks` afin de consulter les tâches, produits, blocages et quantités associés aux trois lignes de développement. En cas de besoin de détails, ajoutez les retours de `reportHash` et lancez une nouvelle appel à `requestKey` pour invoquer `storyforge_open_world_creator_tracks_read`. Après un changement de statut, il faut relire l'aperçu.

**Lorsque vous cherchez l'historique de modification d'un monde ouvert édité** par un outil de création, `storyforge_open_world_creator_edit_target` retourne `relatedRuns`. Utilisez `exactTarget` pour distinguer l'entrée actuelle des autres cibles dans le même groupe, puis vérifiez l'état de candidature ou de suspension en fonction de l'ID de fonctionnement. La requête elle-même ne répare ni ne relance la demande. Les projets initialement basés sur des œuvres littéraires peuvent lire le plan de création initial, les preuves des tâches et les registres de production. Utilisez `storyforge_product_runtime_list` pour obtenir l'ID d'archive historique, puis par `storyforge_open_world_player_archive_read`, demandez l'événement original et les points de contrôle. Pour commencer une nouvelle production, il est encore nécessaire de faire une sauvegarde du monde.

**Vérification des images d'un monde ouvert autonome** : commencez par utiliser `storyforge_open_world_creator_media_workspace` pour sélectionner la case de stockage. Après avoir appelé `storyforge_open_world_creator_media_stage`, l'auteur choisit l'image d'origine sur son appareil, vérifie la case de stockage et confirme l'importation. Le client prépare le remplacement global en utilisant un identifiant d'opération et un hachage de contenu. L'importation de l'image d'origine, la mise en place de la licence de remplacement et l'examen image par image sont tous des opérations indépendantes. L'examen image par image doit être effectué en ouvrant successivement chaque image dans la fenêtre de licence actuelle, puis confirmé par l'auteur.

**Après l'importation d'un monde ouvert personnalisé**, réaffectez l'espace de travail importé avec une nouvelle autorisation. Utilisez `storyforge_product_production_list` et `storyforge_product_production_get` pour localiser la création actuelle et la version. Utilisez `storyforge_product_production_progress` pour vérifier l'état de contrôle. Si `importedProofRecoveryRequired` est vrai, extrayez `stateRevision` du registre de création, puis transférez-le à `expectedStateRevision` pour être transmis à `storyforge_product_production_control`, en choisissant l'opération `revalidate-import`. L'auteur confirme ensuite une vérification locale, puis lit la progression. Si une alerte indique un solde non échu ou un résultat à valider, allez d'abord vérifier la consommation de tâches dans le projet d'origine, sans envoyer une nouvelle demande de création.

**Lors de la vérification des conditions de publication**, vérifiez d'abord `storyforge_open_world_creator_quality`. Utilisez le retour `snapshotHash` pour demander `storyforge_open_world_creator_quality_read`, puis examinez le rapport en présence de l'auteur pour consulter `blockers`. L'évaluation des images et des expériences doit être effectuée par la personne concernée. Après vérification des conditions, utilisez `storyforge_open_world_creator_release_preview` pour obtenir le hachage de l'intention de publication, du package de fonctionnement et du reçu de qualité. Lors de l'appel à `storyforge_open_world_creator_publish`, l'auteur doit encore confirmer, dans la fenêtre actuelle, les droits, la version et la qualité, l'immuabilité de la version et la publication immédiate.

**Lors de la vérification des résultats de prévisualisation d'un monde ouvert autonome**, `storyforge_open_world_player_model_apply` nécessite à l'auteur de confirmer un choix spécifique parmi les options candidates. Le `resultingSequence` et le `resultingStateHash` figurant dans le reçu correspondent à ce choix. Des événements suivants pourraient être déclenchés et poursuivre l'archivage. Le `observedSaveHead` correspond à la version de l'archive lue lors de la génération de la réponse. Avant de poursuivre l'opération, utilisez le `storyforge_open_world_player_view` pour lire la version la plus récente.

**Réviser son propre AVG dans l’éditeur de la version d’origine.** Passez l’identifiant de production à `storyforge_avg_revision_get` et utilisez le champ `expectedRevision` renvoyé pour appeler `storyforge_avg_revision_read`. Transmettez les sections modifiées de la pièce jointe `fields` à `storyforge_avg_revision_save` dans l’argument `change`. Chaque tableau fourni remplace la section entière. Rappelez `get` pour vérifier la structure et actualiser la révision. Utilisez `draftRevision` pour importer les médias. Soumettez la dernière version de l’éditeur avec `storyforge_avg_revision_prepare`. Les confirmations séparées de l’auteur pour `storyforge_product_production_authorize` et `storyforge_product_production_run` produisent une nouvelle version sans solliciter de modèle ni générer de médias. Les versions et sauvegardes précédentes restent accessibles.

**Vérification de la source visuelle AVG** : la version avec tableau visuel activé permet d'utiliser `storyforge_avg_authoring_reference_list` pour rechercher l'image utilisée dans cette œuvre. L'auteur la consulte et la confirme, puis `storyforge_avg_authoring_reference_read` retourne l'image d'origine et sa source. Un tableau visuel professionnel permet d'utiliser `storyforge_avg_authoring_visual_history_read` pour consulter l'original ou l'enregistrement de l'image, `storyforge_avg_authoring_visual_plan_change` pour modifier un modèle d'image avant qu'il ne soit commencé, ou d'utiliser une liste complète `selection` ou `reuseSource` pour désigner les éléments retenus. Les revues historiques ne deviennent pas automatiquement des autorisations actuelles.

**Conserver les images de mise en scène déjà adoptées pour un AVG.** Appelez `storyforge_product_production_get` pour lire la révision de la compilation et `previewHash`, puis `storyforge_avg_authoring_get` pour obtenir `expectedRevision`. Si la compilation est arrêtée sans aperçu figé, transmettez la valeur renvoyée `previewHash: null`. Après vérification par l’auteur, `storyforge_avg_authoring_visual_retain` préserve la provenance des images et prépare un cahier des charges sans appel de génération. Le lancement de la production exige une autorisation distincte.

**Réunion de plan AVG** Utilisez `storyforge_avg_authoring_consult_get` pour consulter les enregistrements et la version actuelle. Pour poser une question, partager le texte original ou la réponse, ou pour enregistrer un candidat et l'archiver, appelez respectivement `generate`, `read`, `adopt` et `archive`. En cas de perte du reçu, commencez par rechercher l'ID d'opération initial. Un tableau de travail actif pour la création de images peut utiliser `storyforge_avg_authoring_image_draft` pour enregistrer les demandes, préparer un brouillon ou proposer un plan de famille de personnage. Les autorisations et déclarations relatives à la diffusion de l'image de base du personnage ou à l'utilisation de ses variants sont saisies par l'auteur dans la fenêtre. L'enregistrement d'un brouillon ne déclenche pas de demande d'image.

**Lors de la révision du manuscrit d'un groupe de jeu autonome**, connectez-vous au groupe de jeu ou au espace mondial réellement propriétaire de cette création. Utilisez `storyforge_product_production_get` pour vérifier la création et le tour. Rétablissez la réponse à partir de `storyforge_ttrpg_production_original_options`. Pour les tours mis en pause et non publiés, sélectionnez le manuscrit avec `storyforge_ttrpg_production_revision_options`, demandez la lecture via `revision_source`, vérifiez l'impact et le résumé de `revision_preview`, puis confirmez par l'auteur `revision_apply`. Seulement un personnage figé dans un monde donné ne permet pas d'obtenir l'autorisation de création d'une autre œuvre.

**Diagnostic du créateur de session en mode ouvert** Liste les enregistrements de prévision de session créés par le créateur, en utilisant `storyforge_ttrpg_production_diagnostics` et l'ID de création, puis transmet l'ID de sauvegarde pour obtenir la version de diagnostic. Utilisez `storyforge_ttrpg_production_diagnostics_read` pour demander l'exportation du JSON de diagnostic ou un brouillon de demande de révision. Seulement en tant que maître de session ou avec une copie installée, il est possible de lire le diagnostic du créateur, mais l'exportation ne sera pas effectuée sans session en cours.

**Mode de jeu ouvert** nécessite d'activer d'abord un essai sur la machine locale. L'auteur peut valider ce mode via les paramètres d'apparence, de lecture et de configuration d'essai de jeu sur la même machine, puis accorder la création d'un espace de travail, en utilisant `tabletopFormat: "open"`. Dans son propre jeu, il peut d'abord utiliser `storyforge_ttrpg_open_table_catalog` pour lire les places réelles et les versions. Après avoir choisi sa place, `storyforge_ttrpg_open_desk_read` permet de demander d'observer le panneau original de cette place, tandis que `storyforge_ttrpg_open_desk_change` permet de demander l'enregistrement de souvenirs, de consultations, de partage de indices, de validation de faits ou de création progressive d'éléments concrets. L'exportation des mises à jour du monde génère uniquement des fichiers à revue. Les œuvres déjà installées avec le logiciel ne passent pas par ce processus.

Lorsque `storyforge_ttrpg_open_model_desk` est utilisé, retournez la dernière lecture de `reviewHash`. Lors de la consultation des candidats historiques, les deux opérations doivent spécifier le même `nativeRequestKey`. Demander un nouveau candidat, restaurer la réponse initiale et obtenir l'approbation de l'auteur sont des opérations indépendantes. En cas d'incertitude sur le résultat, vérifiez d'abord le reçu précédent ; ne répétez pas la demande. `storyforge_ttrpg_open_audio` utilise toujours l'écoute locale et le fichier choisi par l'auteur. Après préparation des pistes sonores ou des lectures, vérifiez avec le destinataire dans la fenêtre d'autorisation initiale, puis confirmez avec le jeton temporaire retourné. L'écoute audio reste sur l'ordinateur local ; le client reçoit uniquement le résultat de confirmation et les enregistrements autorisés.

**Bases de données et cartes** conservent chacune leur autorisation. Vérifiez la source et la version d'index via `storyforge_work_retrieval_status`. Après l'importation des faits et l'adoption des scénarios, les faits doivent être confirmés par l'auteur. Les marquages narratifs utilisent l'entrée de prévisualisation de développement. Une carte native peut être générée directement ; la connexion locale requise pour l'amélioration des images peut être sélectionnée via `atlas-image` dans les paramètres du modèle. Ce choix ne génère pas d'images ni n'envoie de credentials.

Recherchez un projet local par son titre, sa description ou le numéro du monde indiqué dans « Mes mondes ». Appelez `storyforge_library_open` avec `destination: "versions"` pour ouvrir la page des versions dans l’application après accord de l’auteur.

Lors de la restauration d'une copie de sécurité, le système vérifie l'identité du travailleur de zone de vérification et l'œuvre en cours. Les autres œuvres et documents du projet de l'auteur sont conservés avec la copie de sécurité. La zone de produit intégrée ne peut pas être accédée par importation.

Lors de l'importation de plusieurs sauvegardes JSON complètes à partir du même dossier, utilisez l'autorisation d'importation `storyforge_project_import_backup_folder`. L'auteur sélectionne un dossier dans StoryForge et coche les fichiers ; chaque sauvegarde confirmée est restaurée dans un espace de travail indépendant. En cas d'interruption de l'importation, transmettez le `recoverOperationId` retourné à une nouvelle requête, puis réélectionnez et confirmez les fichiers restants afin de les restaurer.

Lors de la création directe d'un scénario ou d'une bande dessinée à partir de l'œuvre d'origine, utilisez l'autorisation de zone de travail nouvellement créée `storyforge_workspace_create_adaptation_from_original`. Le client peut fournir le texte original, ou l'auteur peut choisir dans StoryForge le format TXT, Markdown, DOCX ou PDF. L'auteur vérifie le texte original et la destination de l'adaptation, puis enregistre séparément le roman d'origine et le manuscrit adapté. Si l'œuvre d'origine est déjà enregistrée mais que la création de l'adaptation est interrompue, utilisez le `resumeOperationId` retourné pour réclamer à nouveau la confirmation de l'auteur, afin de poursuivre l'adaptation dans les mêmes conditions. Si l'œuvre d'origine est ultérieurement modifiée, il faut réviser et confirmer à nouveau la source de l'adaptation dans la zone de travail de l'œuvre d'origine.

- **Codex** Choisissez **Copier la configuration Codex** et collez-la dans vos paramètres utilisateur Codex.
- **VS Code** Choisissez **Copier la configuration VS Code** puis ouvrez **MCP: Open User Configuration** dans la palette de commandes. Si une configuration existe déjà, intégrez l’entrée `storyforge`.
- Pour **Copilot Global dans VS Code**, choisissez **Copier la configuration Copilot Global**. Intégrez `mcpServers.storyforge` à votre fichier personnel Copilot `mcp-config.json`, situé par défaut dans `~/.copilot/`. [Configuration de VS Code](https://code.visualstudio.com/docs/agents/reference/mcp-configuration)
- **Autres clients MCP** Choisissez **Copier le JSON MCP** puis enregistrez la commande stdio au format des paramètres utilisateur du client.

La configuration contient un identifiant d’accès local. Conservez-le uniquement dans les paramètres utilisateur du client. La connexion reste valide sans limite de durée tant que la fenêtre d’autorisation reste ouverte et connectée. Si vous fermez cette fenêtre, révoquez l’accès ou changez de compte, accordez une nouvelle autorisation. L’archive ZIP du code source de GitHub et un clone Git utilisent les mêmes commandes, `npm ci` et `npm run dev`.

Si aucun ID d'opération n'est reçu après soumission, utilisez `storyforge_operation_find` pour transmettre le nom complet de l'outil initial (`toolName`) et la clé de requête initiale (`originalRequestKey`), afin de pouvoir lire l'opération existante dans les limites d'autorisation initiales. Après mise à jour du logiciel de la fabrique, vous pourrez retrouver un reçu ancien en utilisant le nom de l'outil initial.

Dans un plan orienté par le personnage, le client peut afficher les propositions et les révisions des œuvres actuelles, demander de consulter les copies originales, modifier l'évolution du personnage ou copier une nouvelle version. Le client peut également demander à l'application de générer des candidats de chapitres, en sollicitant respectivement la lecture de la réponse initiale du modèle, des révisions et de l'adoption. Lorsqu'une proposition est adoptée et intégrée au plan, l'auteur dans StoryForge vérifie le chapitre sélectionné ; le client peut alors, à l'aide de l'ID d'opération initial, récupérer le chapitre effectivement enregistré.

Dans un long ou monde indépendant « ligne de récit → progression dynamique et points d'intersection », l'application peut, via `storyforge_work_storyline_progress_source`, sélectionner un chapitre déjà rédigé et demander la génération d'un candidat. Après vérification par l'auteur, l'utilisateur peut consulter la réponse initiale du modèle, les révisions, l'adoption ou le rejet. En utilisant `storyforge_story_arc_read`, l'utilisateur peut consulter l'avancement officiel, les points d'intersection et les preuves textuelles enregistrées.

Analyse de la modification du personnage suit le schéma de révision à trois niveaux de l'application. L'axe de protection est déterminé selon le progrès effectivement rédigé, et l'auteur peut choisir, parmi le premier niveau, les chapitres de plan à modifier. Après une interruption de rédaction officielle, le client peut lire de nouveau la version actuelle candidate, pour confirmer à nouveau les choix enregistrés.

L'extraction des relations entre personnages utilise la tâche du modèle natif de l'espace de travail actuel. Dans les espaces de travail multivers, une groupe est d'abord spécifié, puis l'auteur peut vérifier, adopter ou rejeter les candidats. En cas d'interruption de l'écriture des relations, le client reprend l'opération précédente avec l'ID d'opération original pour conserver les choix validés. L'auteur peut également partager les nœuds, les connexions et la légende du diagramme de relations du groupe actuel.

La création de personnages nouveaux utilise les prompts et les dimensions natives de StoryForge. L'auteur peut d'abord réviser les candidats, puis les valider afin de sauvegarder le nouveau personnage dans le groupe de monde sélectionné. Pour un complétion ciblée, il peut choisir des dimensions à partir du dossier existant d'un personnage et décider s'il souhaite faire référence à des scénarios déjà écrits. Après validation, l'application vérifie les champs corrigés et les enregistre dans ce personnage.

La vérification de cohérence du texte utilise Fast Guard et Deep Audit du éditeur de chapitre. L'auteur peut lire le rapport original avec citations vérifiées et la réponse modèle originale. En cas d'interruption de sauvegarde du rapport, il peut reprendre à partir d'un point d'arrêt précédent. Après modification du texte, il peut toujours consulter les rapports historiques à partir de la version antérieure.

Les œuvres de narration à longue durée et dans des mondes indépendants peuvent être recherchées par le biais de `storyforge_work_manuscript_replace_preview` pour accéder au texte principal, ou permettre un aperçu de parties isolées, de chapitres individuels ou de l'ensemble du livre. L'interface client utilise les indicateurs d'aperçu et les paramètres d'origine pour effectuer la requête. Après validation par l'auteur, un snapshot est enregistré avant l'écriture du texte principal. Il est possible de retrouver un reçu dans l'historique des remplacements, et de rétablir une version antérieure tant que les phrases concernées restent identiques à leur résultat de remplacement.

Le changement de nom des entités intelligentes est disponible pour les rôles, les lieux et les termes. L'application permet au client de demander un aperçu préliminaire des effets directs. L'auteur vérifie ensuite les correspondances dans le texte, les références structurées et la liste de vérifications manuelles avant de valider. L'application enregistre d'abord un instantané, puis modifie les champs concernés dans le fichier principal du monde et dans l'œuvre actuelle. L'historique des modifications conserve l'original du reçu, permettant de le rétablir à tout moment en cas de demande de réversion.

Pendant la période d'attente des outils externes du atelier, l'application peut utiliser `storyforge_extension_tool_stop_wait` pour interrompre l'attente locale et récupérer l'état initial de la tâche. Si un identifiant de tâche distante est déjà présent, il est possible de demander une consultation ou de supprimer cette tâche distante.

Pour supprimer un espace de travail ou l'une de ses œuvres, sélectionnez **autorisation de suppression de l'espace de travail actuel ou d'une de ses œuvres**. Après avoir consulté la prévisualisation du cadre précis, l'auteur effectue dans l'interface centrale le choix de la cible et des options de sauvegarde. Conservez l'ID d'opération retourné par MCP. Dans les 24 heures suivant l'envoi de la requête, l'auteur peut réautoriser la consultation de la liste des œuvres afin de lire, à l'aide de cet ID, l'attestation de suppression locale.

<a id="section-2e0c064cdc86f916"></a>

#### Se connecter depuis un autre appareil

Commencez par configurer les **paramètres → StoryForge MCP** sur l'appareil de données afin d'authentifier la portée nécessaire. Transférez les configurations `STORYFORGE_MCP_ENDPOINT` et `STORYFORGE_MCP_TOKEN` du cadre local, dans un environnement privé, au processus distant. Le client distant utilise l'URL HTTPS MCP du service, s'authentifie via un fournisseur OAuth, et l'identité du client doit correspondre à `CLIENT_ID` configuré dans le service. Une fois la fenêtre d'authentification fermée ou la connexion retirée dans StoryForge, les demandes distantes seront automatiquement arrêtées.

Le code source peut être démarré avec `npm run mcp:serve-remote`. La version portative peut exécuter `scripts/storyforge-mcp/serve-remote.mjs` via le Node intégré. Au lancement, il lit les variables d'environnement suivantes : `STORYFORGE_MCP_REMOTE_`.

| Suffixe | Valeur |
| --- | --- |
| `URL`, `TLS_CERT`, `TLS_KEY` | URL HTTPS de MCP utilisée par le client, chemins des fichiers PEM du certificat et de la clé du domaine. |
| `ISSUER`, `INTROSPECTION_URL` | Émetteur OAuth et point de contrôle HTTPS conforme à la RFC 7662. Le service vérifie l’émetteur, le destinataire et la validité temporelle du jeton. |
| `INTROSPECTION_CLIENT`, `INTROSPECTION_SECRET` | Identifiants utilisés par le serveur de ressources pour s’authentifier auprès du service d’introspection OAuth. |
| `SUBJECT`, `CLIENT_ID` | Identifiant `sub` de l’utilisateur OAuth et `client_id` de l’IDE autorisés pour cette connexion. Le client demande `storyforge:connect`. |
| `BIND`, `PORT` | Facultatif. Par défaut, le serveur écoute sur `127.0.0.1` et le port de l’URL HTTPS. Choisissez l’interface selon le déploiement. |

La confirmation native reste effectuée dans la fenêtre StoryForge autorisée. Les tâches longues utilisent l'ID d'opération initial pour effectuer un retour, et en cas de déconnexion du dispositif, l'état est retourné comme indisponible. Lors de l'attente de réponse, le jeton expire ; après réautorisation du client, l'opération initiale peut être consultée, ou une tentative de réessai peut être effectuée en utilisant la clé de requête initiale. [Spécification de transmission MCP](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http) · [Spécification d'authentification MCP](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization)

<a id="section-f0a6e527b7f5bd51"></a>

##### Utiliser le site HTTPS, la PWA ou Android comme appareil hébergeant les données

Dans les **paramètres → StoryForge MCP**, saisissez l'adresse du MCP distant et un code de paire unique, puis sélectionnez la portée d'autorisation. Configurez l'IDE ou l'agent avec le même adresse HTTPS du MCP, et laissez ce client effectuer la connexion OAuth. Le code de paire reste sur l'appareil de données.

Dans un service distant géré par l'utilisateur, continuez à utiliser les configurations TLS et OAuth de la table précédente, et définissez l'audience OAuth sur l'adresse complète du MCP. Le mode de paire de page utilise les paramètres suivants `STORYFORGE_MCP_REMOTE_`, le service reçoit l'autorisation depuis la page actuelle.

| Suffixe | Valeur |
| --- | --- |
| `BROWSER_ORIGIN` | Origine de l’appareil hébergeant les données, indiquée dans les paramètres, par exemple `https://storyforge.example`. |
| `BROWSER_PAIRING_CODE` | Encodez 32 octets aléatoires en Base64URL sans remplissage pour obtenir 43 caractères. Le dernier segment de l’adresse MCP reprend les 32 premiers caractères hexadécimaux du SHA-256 de ce code. |
| `BROWSER_PAIRING_STATE_DIR` | Répertoire privé persistant sur l’appareil qui exécute le service. Il conserve les marqueurs de jumelage déjà utilisés. |

Lors de la configuration par page web, supprimez les configurations locales stdio du environnement de service pour `STORYFORGE_MCP_ENDPOINT` et `STORYFORGE_MCP_TOKEN`. Le code de paire est disponible après 15 minutes de l'activation du service. Chaque nouvelle connexion utilise un nouveau code et une nouvelle adresse ; les connexions existantes restent limitées au cadre initial de l'auteur. L'approbation de l'auteur, le reçu et les données de l'œuvre sont toujours traités par ce cadre.

Lors de l'importation d'un backup complet, sélectionnez dans StoryForge le JSON d'origine, vérifiez le fichier et les résultats de prévision avant de confirmer. Lors de la création ou de l'ajout d'œuvres longues à partir de fichiers TXT ou Markdown, l'application affiche d'abord le nombre de chapitres détectés dans le texte original. Après avoir sélectionné un espace de travail, vous pouvez rechercher le texte principal, lire des chapitres, exporter un package de travail et consulter l'état original des tâches de création.

Vous pouvez ouvrir un chapitre spécifique, long ou court, dans la fenêtre de licence. Lors de l'ouverture d'un chapitre court, utilisez les révisions figurant dans la liste des chapitres ; les courts archivés doivent être rouverts depuis la page de version pour pouvoir être édités. Après l'ouverture du rédacteur principal, le client peut lire le chapitre actuel, le mode d'édition et l'état de rétraction. Une fois un texte sélectionné, vous pouvez vérifier et approuver le texte partagé dans StoryForge ; la lecture de la sélection conserve l'état de sauvegarde du cahier de base. Les actions de rétraction et de rétablissement nécessitent une confirmation, elles sont exécutées selon l'historique natif du rédacteur et sauvegardées automatiquement. Le client peut vérifier la version finale du texte grâce à l'identifiant d'opération initial.

L'application peut également demander de remplacer la sélection actuelle. L'auteur dans StoryForge confirme le texte original sélectionné et le contenu de remplacement. Le mode rich text reçoit du texte simple, les deux modes Markdown reçoivent du Markdown. Le remplacement est intégré à l'historique d'annulation natif et au processus de sauvegarde du texte.

Après avoir obtenu l'autorisation d'opération dans un espace de travail de longueur importante ou de courte longueur encore éditable, l'auteur peut valider le partage d'une sélection de texte enregistrée. L'application vérifie la sélection de l'éditeur et la position du manuscrit original, puis retourne une requête concernant un travail localisé de révision, de réécriture ou de contrôle, sous forme de `savedTarget`. L'application confirme à nouveau l'appel du modèle, et l'adoption d'un candidat nécessite également la confirmation de l'auteur.

Le client peut modifier l'état d'un chapitre en réponse à des demandes de révision figurant dans la liste des chapitres. Après validation par l'auteur, l'application enregistre d'abord les éditions de l'auteur à soumettre, puis vérifie les révisions du chapitre. Si des modifications apparaissent dans les révisions, une nouvelle validation est requise. L'état enregistré est ensuite utilisé par le processus d'apprentissage du style original.

Dans un projet de longueur ou de courte durée, le client peut demander à l'auteur de partager l'original des notes de chapitre ou des annotations, ou bien de modifier ces notes, de créer une note de chapitre ou d'œuvre, de changer la couleur, de les mettre en avant ou de les supprimer. Après enregistrement, les reçus peuvent être retrouvés grâce à l'ID d'opération initial. Pour archiver un court métrage, il faut d'abord le réouvrir en tant que brouillon sur la page de version avant de pouvoir modifier les notes.

Lors du restauration d'un package de workspace, les fichiers de résumé, les capsules de restauration et les liens documentaires sont vérifiés. L'application utilise l'identité originale du workspace pour reconstruire les projets manquants ; les projets existants peuvent être ouverts directement à partir de la bibliothèque des œuvres.

Dans un navigateur prenant en charge un dossier local, l'auteur peut dans StoryForge choisir, changer ou désactiver le lien de dossier actuel. MCP peut effectuer une comparaison native, obtenir l'approbation de l'auteur, puis enregistrer un instantané complet ou les modifications du projet vérifiées dans ce dossier. Après enregistrement, une valeur de vérification de l'instantané ou un accusé de réception de synchronisation native est retourné. Si le navigateur retire les autorisations sur le dossier lié, le client peut utiliser `storyforge_project_folder_reauthorize` pour demander à l'auteur de restaurer les autorisations de lecture ou de lecture/écriture, puis initier une nouvelle demande de sauvegarde ou de synchronisation.

L'analyse de documents longs peut être effectuée au format TXT, Markdown, CSV, PDF, Word ou XLSX. Le système vérifie les résultats extraits, conserve l'original et prépare une référence pour l'œuvre ou le projet actuel. Chaque bloc est envoyé, les candidats sont divulgués, les décisions d'adoption et l'exportation de l'original sont confirmés. L'état d'importation et l'original archivés peuvent être lus après rechargement.

Les auteurs de longs récits peuvent, dans l'application, comparer le manuscrit original et le contenu proposé pour sauvegarde, puis le remplacer par du texte brut ou du Markdown StoryForge. La substitution de texte en masse repose sur les champs de remplacement existants et sur l'aperçu, seulement les contenus validés sont enregistrés. Un snapshot de sauvegarde brut est effectué avant l'execution des deux opérations.

Le reçu initial de la substitution peut être retrouvé après une nouvelle autorisation dans le même espace de travail. Après validation par l'auteur, uniquement les champs concernés par la substitution peuvent être annulés. L'application vérifie d'abord le contenu actuel de ces champs et conserve les modifications apportées ultérieurement.

Lorsque plusieurs mondes sont activés, l’agent peut consulter le répertoire des mondes ou un groupe précis avec `storyforge_world_structure_generation_source`, puis demander à l’application des suggestions de mondes ou le développement de six champs. L’auteur peut consulter et vérifier le candidat initial et la réponse originale du modèle. Il choisit les mondes proposés à adopter et confirme séparément l’application des six champs au groupe sélectionné.

Vous pouvez consulter les règles de puissance et les chemins de cultivation dans des œuvres longues ou dans des mondes indépendants, sous condition d'autorisation, et lire les documents d'origine après validation par l'auteur. Pour les œuvres longues, des candidats peuvent être générés en fonction des règles de base, d'un champ de niveau particulier ou d'un chemin complet. L'ajout d'un niveau de cultivation utilise automatiquement un identité préalablement attribuée ; la suppression d'un niveau nécessite d'abord une vérification dans l'application des références concernées, puis une confirmation d'adoption.

Des récits longs et autonome peuvent être enregistrés manuellement après validation de l'auteur, concernant l'aperçu des forces ou des règles, la création et l'édition de chemins de cultivation, la modification des degrés, ainsi que la suppression de degrés ou de chemins déjà vérifiés. StoryForge enregistre un instantané avant la modification ; après soumission, il est possible de consulter l'enregistrement original et de référer aux modifications apportées.

« Vérité et fantaisie » permet d'éditer les références réelles, les transformations fictives, les priorités de conflit, les précisions supplémentaires et les dimensions personnalisées par groupe de monde original. Après validation par l'auteur, il peut consulter les règles sauvegardées, la liste des IA ou le brouillon actuel de l'éditeur non sauvegardé. Il peut également réessayer la sauvegarde ou abandonner ce brouillon.

Après correction du manuscrit long, des propositions de résumés de chapitres ou d'événements dans le calendrier narratif peuvent être générés à partir du plan d'impact initial, si un plan est disponible. L'auteur peut vérifier la réponse initiale du modèle et l'objectif initial, puis confirmer l'adoption ou la rejeter. En cas d'interruption de l'adoption confirmée, l'œuvre peut être poursuivie et le reçu d'application peut être consulté.

L'historique des versions permet de créer des snapshots manuels, de vérifier un résumé de l'original, d'exporter et de restaurer dans un espace de travail indépendant. La suppression d'un snapshot spécifié nécessite une confirmation dans l'application.

La publication du texte, la modification de l'œuvre et des données mondiales, la génération de cartes, l'adoption et l'exportation de l'original sont confirmées dans l'application. L'client utilise l'ID d'opération retourné pour vérifier l'état, et lit l'original par segments en utilisant des références des pièces jointes pour valider l’empreinte. Après sauvegarde du fichier, il est possible d'appeler `storyforge_attachment_release` pour libérer la référence temporaire.

Dans l'éditeur de texte pour des œuvres longues ou indépendantes, vous pouvez utiliser `storyforge_work_chapter_organization_focus_get` pour vérifier les cartes de suivi actuellement matchées et les cartes de suivi ajoutées manuellement. En utilisant `storyforge_work_chapter_organization_focus_change`, vous pouvez demander l'ajout ou la suppression d'une carte de suivi manuelle ; après validation par l'auteur, la modification est immédiatement détectée dans le même éditeur. Une fois un chapitre sauvegardé ouvert, vous pouvez utiliser `storyforge_work_chapter_organization_status` pour obtenir les révisions de l'éditeur, puis demander `storyforge_work_chapter_organization_start`. Après validation par l'auteur, StoryForge ouvre le texte original ou le texte révisé selon les cartes de suivi actuelles. Le client peut ensuite lire, après confirmation supplémentaire, le texte original et la réponse du modèle, puis soumettre l'entrée choisie via `storyforge_work_chapter_organization_adopt`. Après vérification et confirmation par l'auteur, le texte est enregistré. En cas d'interruption de la procédure, vous pouvez demander de reprendre l'opération à l'aide de l'ID d'opération initial, puis consulter le résultat final réel. Vous pouvez utiliser `storyforge_operation_cancel` pour annuler une demande en attente ou pour interrompre l'attente d'une révision lancée via la même connexion. Lorsqu'une requête de modèle est envoyée mais qu'aucune réponse initiale n'est disponible, StoryForge retourne l'état « à vérifier » et conserve la tâche initiale pour une lecture ultérieure.

L'auteur peut sélectionner un plan de carte au format JSON, vérifier l'alignement avec la version actuelle de la carte, puis l'importer. Lors de l'exportation du recueil de cartes au format PNG, il peut spécifier le style, le terrain de référence, les couches et la taille des caractères. Les images originales et les fonds adoptés sont exportés séparément ; les paquets de fonds sont basés sur le terrain actuel et sur la valeur de vérification du fond.

Après avoir ouvert un ensemble de cartes dans un monde long ou indépendant, `storyforge_world_map_view_status` peut lire le nombre de lieux en dehors des limites du cadre actuel ainsi que les révisions. En utilisant cette révision, on demande `storyforge_world_map_view_offshore_read`, et après confirmation de la part de l'auteur, on peut lire la liste originale du « contrôle des lieux en dehors des limites » dans l'ensemble des cartes.

L'amélioration graphique des cartes utilise des images sélectionnées dans l'application ou des cartes de base choisies par l'auteur. Les pages de carte dans le même cadre auteur peuvent être vérifiées avec le MCP afin d'obtenir la même liste de candidats. Le client utilise `storyforge_world_map_paint_state` pour rechercher les candidats actuels concernant la carte, le relief et le style, puis les lit ou les adopte après validation par l'auteur. L'auteur peut également prévisualiser et utiliser des candidats préparés par le MCP. Les cartes de base anciennes sont consultées uniquement dans le cadre auteur actuel, et le client peut exporter une version PNG à partir d'un code de vérification temporaire, ou utiliser `artworkState: "temporary"` pour exporter le paquet de carte originel.

Les fichiers de lieu permettent de lire, de modifier et de déplacer. Avant de supprimer un lieu, une liste est affichée des lieux situés dans la même sous-arborescence ainsi que des références directes affectées. Les longs textes peuvent extraire des lieux à partir d'un texte sauvegardé, en vérifiant séparément l'appel au modèle, la révélation de la réponse initiale et l'adoption par paragraphes. Les faits produits par le triage au terme de chaque chapitre sont intégrés dans le registre de l'œuvre, et les preuves d'origine sont conservées lors de l'approbation ou du rejet.

Les récits longs et indépendants peuvent être utilisés dans le cadre actuel avec le travail de structure en cinq phases. Utilisez `storyforge_work_chapter_open` pour ouvrir le chapitre, puis `storyforge_work_scene_outline_workshop_get` pour obtenir l'état de la fenêtre et les révisions. L'auteur peut valider progressivement la génération, prévisualiser et modifier ce message, lire la version originale, choisir des tentatives historiques et adopter finalement la carte de scène. Les drafts intermédiaires sont conservés dans la session de fenêtre du travail de structure, tandis que la version finale est enregistrée dans le résumé de scène original avec des contraintes non modifiables.

Les œuvres longues et courtes peuvent être dérivées en versions de monde indépendant après vérification des révisions de source. Pour les mondes indépendants, il est possible de prévisualiser la portée des données à conserver, de les valider, puis de les conserver et de les publier sous forme de version locale. Lors de la recherche de ressources gelées, utilisez l'ID de version et la valeur de contrôle du contenu ; pour lire le texte original, une confirmation doit être effectuée via l'application. Après vérification par le processus d'approbation intégré, l'auteur peut valider la version locale de l'œuvre.

Sur la page d'autorisation du monde indépendant de la version de développement de code source, l'utilisation de `narrative-preview=1` permet de se connecter à la compilation narrative native. Utilisez `storyforge_world_narrative_compile_preview` pour vérifier l'étendue sémantique, la source de l'œuvre et le critère de comparaison, puis activez après validation par l'auteur. Il est possible de rechercher et de poursuivre la tâche initiale, de lire le reçu de compilation et de modifier les impacts. Une fois terminé, une confirmation supplémentaire peut être effectuée pour archiver la version locale.

Avant l'exportation du paquet de partage mondial, un aperçu des crédits, du permis et des utilisations spécifiques est affiché. Après avoir choisi un paquet de partage local, il est possible de valider son enregistrement comme source en lecture seule, ou de créer une version éditable du monde, si le paquet original autorise les adaptations. Les sources enregistrées peuvent être exportées telles qu'elles ont été déclarées.

Un espace de création pour des récits peut générer une intention de création, un scénario, des cartes de chapitres, du texte principal, une version de révision ou une proposition de réécriture ciblée via une requête MCP. Les appels au modèle, la lecture des versions candidates et l'adoption ou le rejet sont respectivement confirmés dans StoryForge. Lorsque le manuscrit ou un projet de l'auteur évolue, vérifiez à nouveau sur la table de création pour les récits.

Dans l'espace de travail de roman, vous pouvez apercevoir la plage d'origine adaptée, créer une œuvre de scénario, de manga ou de drame manga après validation par l'auteur, et revenir sur la version source ainsi que sur les paramètres d'adaptation réels. Dans l'espace de travail d'adaptation, vous pouvez demander, selon une version précise, des preuves de l'œuvre originale. Un manga peut être exporté sous PDF, PNG, WebP, CBZ, JSON, script ou HTML imprimable à partir d'une version publiée. L'importation d'une image originale et la validation d'une image utilisée sont effectuées séparément.

Le brouillon actuel de la série manga peut être exporté sous forme de script et de structure JSON via `storyforge_comic_draft_export`. Après validation visuelle par le QA, il est également possible d'exporter des fichiers PNG ZIP, WebP ZIP, CBZ et HTML pour impression native. L'auteur vérifie ensuite le nom du fichier et le format dans StoryForge avant de confirmer.

<a id="section-c9d595f176898f8a"></a>

### Connecter l’IA pour la première fois

1. Cliquez sur **« Modèles et paramètres locaux »** en haut à droite de la page d’accueil, ou ouvrez **« Paramètres »** à gauche de l’espace de travail Fiction longue.
2. Sélectionnez un fournisseur. Pour le canal API, saisissez votre clé API, l’URL de base et le nom du modèle. Le canal Codex local détecte votre connexion à ChatGPT et vous permet de sélectionner un modèle sans saisir de clé. Le modèle doit pouvoir être appelé depuis votre compte.
3. Lancez le test de connexion pour vérifier la configuration, puis essayez une génération de petite taille pour vérifier le résultat de la tâche. Une connexion réussie ne garantit ni un solde suffisant, ni une longueur de sortie suffisante, ni la prise en charge de toutes les capacités nécessaires aux tâches.
4. En cas d’erreur liée aux requêtes entre origines, suivez les indications de la page des paramètres pour utiliser le proxy local. Ne saisissez pas votre clé API dans la description d’une œuvre, un prompt ou un retour public.

Pour plus de détails, consultez [Modèles et coûts](#section-b3344a94fa0a17e0) ci-dessous.

<a id="section-e66f1d8f253abd43"></a>
<a id="choisissez-votre-point-de-depart"></a>
<a id="products"></a>

## Partez de votre objectif

![Page d’accueil actuelle de StoryForge : accès aux œuvres indépendantes, au moteur de monde et aux expériences interactives](./website-docs/public/assets/current/fr/home-current.png)

| Ce que vous voulez faire | Où commencer | Ce que vous obtenez |
|---|---|---|
| Écrire un roman, un roman en ligne ou une série d’histoires | Fiction longue → Bibliothèque d’œuvres → Nouvelle fiction longue | Du cadre narratif, des personnages et du plan des tomes et chapitres jusqu’au manuscrit, avec un suivi continu des présages, des faits et de l’état des personnages |
| Mener à terme une histoire à la structure resserrée | Fiction courte → Bibliothèque d’œuvres → Nouvelle fiction courte | Conception de l’histoire, fiches de chapitre, écriture chapitre par chapitre, relecture et révision, puis export du texte final |
| Adapter un roman existant en scénario | Scénario → Bibliothèque d’œuvres | Analyse de la source, planification de l’adaptation, écriture des scènes et export en Fountain, en FDX ou pour l’impression |
| Adapter un roman existant en bande dessinée | Bande dessinée → Bibliothèque d’œuvres | Découpage en pages, storyboards, références visuelles des personnages, images et lettrage, puis export de la version storyboard ou de la version visuelle |
| Préparer les éléments de production vidéo d’une BD animée ou d’une fiction de format court | Ressources de BD animée → Bibliothèque d’œuvres → Studio de production de BD animée | Cadre de la série, scénarios par épisode, ressources versionnées, storyboards, images de référence et lots de données d’entrée pour les outils externes |
| Créer un monde narratif réutilisable | Moteur de monde → Mes mondes → Nouveau monde | Cadre, personnages et règles autonomes ; après validation, ils sont figés dans une version du monde utilisable comme référence |
| Combiner librement les étapes de création d’une fiction longue | Fiction longue → Espace de travail de fiction longue → Création par nœuds | Reliez les ressources et les actions de génération dans un graphe visuel de nœuds et réutilisez les données et fonctionnalités de la fiction longue |
| Commencer par jouer un extrait d’une histoire prête à jouer | Jeu de rôle sur table → Bibliothèque d’œuvres ou Jouer | Le Port des brumes : La Dernière Lueur, avec un gardien IA, une enquête, des compagnons, des secrets et des choix de dénouement |
| Créer des interactions avec des personnages ou des jeux textuels | Chat avec les personnages, Ville IA ou AVG ; les aventures textuelles et les mondes ouverts sont en cours de développement | Créez votre propre expérience autonome à partir d’un monde figé et essayez chaque produit selon son stade de développement |

**Si vous écrivez uniquement de la fiction, vous n’avez pas besoin de créer un moteur de monde au préalable.** Un monde peut être dérivé d’une fiction longue ou courte après confirmation de l’auteur ; les scénarios et les bandes dessinées suivent chacun leur propre processus d’adaptation. Vous n’avez pas non plus besoin de créer un monde pour jouer à un jeu de rôle sur table déjà fourni.

<a id="section-8672f5bebf7c9963"></a>
<a id="votre-premiere-session-d-ecriture"></a>
<a id="first-session"></a>

## Votre première création

![Bibliothèque de fiction longue : créer une œuvre sur la page propre au produit](./website-docs/public/assets/current/fr/longform-create-current.png)

En prenant l'exemple du format long, vous pouvez compléter la première phase comme suit :

1. **Créer une œuvre** : en haut, ouvrez « Fiction longue », cliquez sur « Nouvelle fiction longue » dans la bibliothèque et saisissez un nom. Vous pourrez définir le dossier du projet plus tard.
2. **Préciser ce que vous voulez écrire** : dans l’espace de fiction longue, organisez vos objectifs, références et exigences sous « Aperçu de l’œuvre », « Inspiration et références » et « Conception du récit ». Renseignez uniquement ce dont vous avez besoin pour cette œuvre, sans tout définir à l’avance.
3. **Structurer le récit** : définissez le conflit, les personnages et leurs motivations dans « Conception du récit » et « Conception des personnages », puis ouvrez « Plan » pour organiser les tomes et les chapitres. Vous pouvez rédiger le plan vous-même ou demander des propositions à l’IA, puis les modifier et les confirmer.
4. **Écrire le premier chapitre** : ouvrez « Chapitres » et développez le texte à partir du plan général et du plan détaillé à l’aide des outils de génération, de continuation ou de révision. Examinez chaque proposition avant de décider de l’accepter ou non.
5. **Suivre les répercussions** : vérifiez ce que ce chapitre change dans les faits, l’état des personnages, leurs relations et les indices annonciateurs. Confirmez ce qui doit servir de base au chapitre suivant.
6. **Emporter votre œuvre** : ouvrez « Versions et exportation » pour exporter le texte en Markdown ou en TXT et enregistrer une sauvegarde complète en JSON.

Les captures d’écran utilisent l’œuvre isolée « Lettres du phare · Démo de l’interface » pour montrer l’interface telle qu’elle se présente actuellement ; les œuvres intégrées que vous pouvez lire se trouvent sous « Accueil → Œuvres d’exemple ».

<a id="section-f12c714325396bed"></a>
<a id="ce-que-chaque-produit-apporte-a-votre-travail"></a>

## Ce que StoryForge fait de plus pour vous aider à créer

Quand une histoire s’allonge, il faut retrouver les indices semés bien plus tôt. Quand un roman devient un scénario, il faut réorganiser les conflits et les scènes. Même une bande dessinée aux images soignées a besoin d’un ordre de lecture correct, de dialogues et de continuité. Pour répondre à ces besoins précis, StoryForge a conçu des flux de production propres à chaque produit, qui reposent tous sur un cadre d’exécution IA commun, traçable et capable de reprendre après une interruption.

<details>
<summary>Afficher les principaux choix de conception et les avantages pratiques de chaque produit</summary>

| Produit | Principaux choix de conception mis en œuvre | Avantages pour les utilisateurs |
|---|---|---|
| Fiction longue | Texte source, faits structurés, résumés à plusieurs niveaux et recherche à la demande ; organisation après chaque chapitre et analyse des répercussions à venir | Retrouver les éléments établis plus tôt pour assurer la continuité des personnages, des indices annonciateurs et des intrigues principales et secondaires ; mesurer la portée d’une révision |
| Nœuds (aperçu) | Nœuds visuels liés aux actions formelles de la fiction longue, avec une œuvre, une mémoire et un circuit d’adoption des propositions communs | Décomposer la génération en étapes, combiner les résultats intermédiaires et poursuivre la création à partir d’une œuvre existante |
| Fiction courte | Contrats propres à la longueur et aux chapitres, validation chapitre par chapitre, révision étayée par le texte source et vérification du manuscrit final | Partir d’une idée pour aboutir à une fiction courte de longueur maîtrisée, dont les problèmes peuvent être localisés et les versions exportées |
| Scénario | Gel du texte source et mise en relation des faits et des liens de causalité, des décisions d’adaptation, des temps forts, des scènes et du texte scénaristique structuré | Retrouver la justification de chaque coupe ou modification et évaluer séparément la fidélité à l’œuvre originale et l’efficacité dramatique |
| Bande dessinée | Production par étapes du scénario aux cases, fiches visuelles des personnages, ordre de lecture explicite et calque de lettrage distinct | Ajuster séparément le récit, les images et les dialogues ; refaire une case et vérifier la lisibilité de la page entière |
| Moteur de mondes | Instantanés sémantiques avec provenance, versions immuables des mondes et accès adapté aux besoins de chaque produit | Référencer le même monde dans plusieurs œuvres et savoir quelle version de l’univers a servi à chaque production |
| Produits interactifs (aperçu) | Règles, connaissances des personnages, événements, sauvegardes et états de mise en scène distincts | Donner aux actions des conséquences qui peuvent être consignées, et permettre à chaque joueur et à chaque branche de suivre son propre parcours |

Les sections qui suivent détaillent, pour chaque produit, ces mécanismes, leurs points d’accès concrets et leurs limites actuelles. Vous pouvez aussi consulter directement [l’architecture du cadre d’exécution Harness et la boucle de suivi de la cohérence à long terme](#section-28fbf09dfe7c9c53), puis vérifier l’implémentation à partir du code source et des tests de régression.

</details>

<a id="section-6c687a867b51f1f4"></a>
<a id="roman-et-mode-nœuds"></a>

## Fiction longue et nœuds

<a id="section-8faf3df0b8a9d806"></a>

### Créer étape par étape, de l’univers au texte du récit

![Fiction longue étape par étape : navigation dans l’univers, structure des tomes et des chapitres, et plan modifiable](./website-docs/public/assets/current/fr/longform-outline-current.png)

L’espace de travail de fiction longue rassemble les éléments que vous devez consulter régulièrement au fil de l’écriture :

| Étape de création | Principaux outils | Apport pour l’auteur |
|---|---|---|
| Idées et documentation | Exploration à rebours d’une inspiration, références du projet, analyse de documents, fonds documentaire et recherche | Faire d’idées et de références éparses une base pour la suite de l’écriture |
| Monde et cadre | Origines du monde, milieux naturels et culturels, chronologie historique, carte du monde, lieux importants | Gérer le cadre de l’œuvre et les relations spatiales entre ses lieux |
| Histoire et personnages | Conception du récit, intrigue principale et intrigues secondaires, génération et fiches de personnages, réseau de relations, narration guidée par les personnages | Relier les motivations des personnages et les conflits à la planification de l’intrigue |
| Plans et rédaction | Plans par volume et par chapitre, plans détaillés, édition des chapitres, continuation, développement, réécriture et révision stylistique | Ajuster le plan d’ensemble et la rédaction chapitre par chapitre en passant de l’un à l’autre |
| Gestion de la continuité | Indices précurseurs, base de faits, tableaux d’état, inventaire, chronologie du récit, bilan après chaque chapitre | Suivre les faits établis et leurs évolutions pour limiter les oublis et les contradictions dans une fiction longue |
| Style et contrôle | Apprentissage du style, règles d’écriture, bibliothèque de prompts, consultation du contexte, assistant conversationnel IA | Préciser ses exigences d’écriture, examiner et choisir les entrées et les résultats de l’IA |
| Sauvegarde et restauration | Enregistrement automatique, historique des versions, sauvegarde complète, espace de travail à mémoire locale | Conserver l’œuvre et le cheminement créatif pour faciliter les sauvegardes et la reprise du travail |

<a id="section-924ef27efaf6d686"></a>

### Mémoire de la fiction longue : les premiers indices restent étayés et les changements ultérieurs peuvent être suivis

**Mettez en place un système de référence à quatre niveaux pour assurer la continuité entre les chapitres.** Le manuscrit conserve les éléments probants d’origine ; les faits, les relations entre personnages, les événements, l’intrigue principale et les intrigues secondaires sont suivis sous forme d’état structuré ; les résumés par chapitre, par volume et pour l’ensemble de l’œuvre aident à se repérer ; l’index de recherche retrouve les passages pertinents. Pour les tâches de génération, Context Gateway consulte d’abord le catalogue, lit ensuite les détails nécessaires et consigne les sources effectivement utilisées. Les résumés et les index sont vérifiés à l’aide des empreintes du texte d’origine. S’ils sont obsolètes ou manquants, le texte d’origine reste consultable.

Par exemple, si un vieil objet réapparaît dans la seconde moitié d’une œuvre, la recherche peut retrouver le passage antérieur, puis relire le texte original pour vérifier qui le détenait, ce qui avait été convenu et quand il était apparu. Les résultats sont aussi filtrés selon l’œuvre et les limites temporelles du chapitre, afin de réduire le risque d’y mêler du contenu d’autres œuvres ou de dévoiler la suite trop tôt. L’auteur peut vérifier quels passages ont été retrouvés à l’appui et quels éléments manquent encore.

**Mettre en place un processus de validation pour savoir quoi faire après avoir terminé un chapitre.** Une fois que l’auteur a accepté le texte du chapitre, le bilan propose des changements concernant notamment les faits, l’état des personnages, les relations, les objets, la chronologie, les indices annonciateurs et les intrigues principales et secondaires. L’auteur les valide ensuite. Les écarts dans les intrigues et les changements apportés à l’univers sont analysés pour en évaluer les répercussions futures : les événements déjà confirmés restent inchangés, les plans pour la suite qui doivent être ajustés sont marqués comme en attente, et l’auteur décide comment les réviser.

Par exemple, si vous dévoilez un secret plus tôt que prévu, vous pouvez repérer les plans des chapitres à venir et les indices narratifs à ajuster, puis les reprendre un par un. La version est vérifiée lors de la génération, de la modification et de l’application des changements au texte d’origine. Si ce texte change pendant l’attente de confirmation, la proposition obsolète est bloquée pour éviter d’écraser les dernières modifications.

Points d’entrée de l’implémentation : [Recherche pour la fiction longue](./src/lib/context-gateway/narrative-retrieval.ts), [Organisation après chaque chapitre](./src/lib/ai/chapter-memory/run-chapter-memory.ts) et [Contrat produit et périmètre de validation de la fiction longue](./docs/products/LONGFORM-AND-NODE.md).

La fiction longue a passé la validation de la chaîne technique principale actuelle ainsi que les tests à des échelles de 100 000, 300 000 et 1 000 000 de caractères. Cela confirme que les chaînes de traitement des données et de recherche disposent des bases techniques nécessaires pour monter en charge. La qualité littéraire réelle, la cohérence sur la durée et le coût dépendent toujours de l’œuvre, du modèle et de la révision par l’auteur. Il ne faut pas y voir la possibilité de « générer en un clic une œuvre de qualité d’un million de caractères ».

<a id="section-2c8c7ee9ed5062ba"></a>

### Écriture par nœuds : disposez votre processus de création de fiction longue sur le canevas

Le mode nœud permet d’examiner, de décomposer et de combiner les résultats intermédiaires : reliez les ressources, les étapes de génération et les traitements ultérieurs, puis vérifiez les entrées et les sorties de chaque étape. Les actions de nœud officielles sont liées au Skill formel du domaine Fiction longue et s’appuient sur la même œuvre, le même contexte et le même mécanisme d’acceptation explicite des propositions. Les développeurs respectent ces mêmes limites lorsqu’ils étendent les nœuds.

Cette architecture permet aux « Étapes standard » et à l’« Orchestration libre » de partager des fonctionnalités : les auteurs peuvent structurer des flux de travail plus fins autour des personnages, des scènes ou des chapitres, et les deux points d’accès peuvent bénéficier des améliorations apportées à la qualité d’une action de génération formelle. Les brouillons issus de nœuds expérimentaux ne peuvent pas être adoptés directement comme contenu officiel de l’œuvre.

Il s’agit d’un **aperçu**. L’interopérabilité complète entre les modes est encore en cours de validation. Pour écrire au quotidien, commencez par le mode pas à pas, puis explorez les flux de travail par nœuds une fois à l’aise.

<a id="section-0fdaff4e29d42c06"></a>

## Fiction courte, scénarios et bandes dessinées

Chacun des trois types de produit dispose de sa propre entrée dans « Nouveau », ainsi que de sa propre structure d’œuvre et de ses propres modalités de révision et d’exportation.

<a id="section-8725d1357522a2ed"></a>
<a id="recit-court-un-chemin-explicite-vers-une-œuvre-terminee"></a>

### Fiction courte

La fiction courte dispose d’un processus de production dédié aux récits autonomes de **5 000 à 25 000 caractères en 3 à 8 chapitres**. Il couvre les exigences de création, la conception du récit, la planification des chapitres, la rédaction, la relecture intégrale et la réécriture ciblée.

- **Faire de la longueur cible une condition d’achèvement.** Confirmez d’abord les exigences d’écriture et la conception du récit, puis générez, modifiez et acceptez explicitement chaque chapitre à son tour. Le contrôle d’achèvement mesure la longueur réelle du manuscrit et vérifie que les fiches de chapitre et le texte sont complets. Il affiche l’écart par rapport au nombre de caractères visé pour aider l’auteur à maîtriser la longueur de sa fiction courte.
- **Ancrer les remarques éditoriales dans le texte d’origine.** Chaque problème signalé indique le chapitre concerné et les éléments qui l’étayent, et les réécritures ciblent des chapitres précis. Le compte rendu de révision est lié à l’empreinte du contenu de ce manuscrit. Tout changement du texte impose une nouvelle révision pour éviter de valider un nouveau brouillon avec un ancien rapport.
- **Conserver une version finale prête à livrer.** Les chapitres manquants, les propositions en attente et les problèmes graves non résolus bloquent la publication. Une fois les contrôles réussis, une nouvelle version figée de l’œuvre est ajoutée. Vous pouvez poursuivre les révisions sans modifier cette version et exporter l’œuvre aux formats **Markdown, TXT ou JSON**.

Pour les auteurs, l’espace de travail répond en permanence à trois questions : quel chapitre manque encore, que faut-il réviser et cette version est-elle terminée ? Points d’entrée de l’implémentation : [Production de fiction courte et vérification de l’achèvement](./src/lib/short-novel/service.ts), [Chaîne d’exécution IA indépendante](./src/lib/agent/run/short-novel-durable.ts).

<a id="section-9661902c51dc1677"></a>
<a id="scenario-des-choix-d-adaptation-tracables"></a>

### Adapter un roman en scénario

Une fois la source sélectionnée dans un roman local, le système fige le contenu et le périmètre de cette adaptation. Il structure ensuite le texte d’origine en faits, liens de causalité et décisions d’adaptation traçables, puis passe progressivement aux temps forts du récit, aux fiches de scène et au texte intégral des scènes.

- **Enregistrez les choix d’adaptation dans des fiches distinctes.** Reliez les faits clés, les motivations des personnages et les liens de cause à effet au texte source. Gardez les décisions de coupe et de modification liées aux temps forts et aux scènes qui suivent. L’auteur peut examiner ce qui motive la fusion de deux personnages ou la suppression d’un événement avant de décider de l’accepter ou non.
- **Organisez les scènes dans un scénario structuré.** Le corps des scènes représente les blocs du scénario au moyen d’un AST (arbre syntaxique abstrait), avec des fiches de scène pour gérer l’action et les dialogues. Le format est validé par le code et une même structure peut être exportée **au format Fountain, au format FDX ou en version imprimable** pour poursuivre le travail d’écriture du scénario.
- **Évaluez séparément la fidélité et la structure dramatique.** L’examen de la fidélité à la source et celui de la structure dramatique consignent les problèmes séparément. Les correctifs précisent la scène, le problème et la version attendue. Les scènes verrouillées doivent d’abord être déverrouillées et les révisions obsolètes ne peuvent pas être appliquées directement. L’auteur peut ainsi améliorer les scènes une par une sans modifier le reste.

Par exemple, en transformant un monologue intérieur du roman en scène de confrontation, l’auteur peut suivre la correspondance entre la source et la scène pour vérifier que l’information est conservée, puis juger si l’action, le conflit et le rythme fonctionnent. La publication fige la source, les choix d’adaptation et les scènes : modifier ensuite le roman ne changera pas à votre insu le scénario déjà exporté.

Points d’entrée de l’implémentation : [Production et révision ciblée de scénarios](./src/lib/screenplay/production.ts), [Archivage des versions](./src/lib/screenplay/release.ts) et [Rendu par format](./src/lib/screenplay/renderers.ts).

<a id="section-854f5bfea3f80f9a"></a>
<a id="bande-dessinee-narration-images-et-lettrage-separes"></a>

### Adapter un roman en bande dessinée

La bande dessinée est produite par étapes : le roman est d’abord adapté en scénario de bande dessinée, avec ses temps forts, son découpage en pages et ses cases. Viennent ensuite la création des éléments visuels et le lettrage. L’auteur peut ainsi vérifier si ce storyboard convient à l’histoire avant de payer la génération d’images.

- **Inscrire l’ordre de lecture dans la structure des données.** Les pages et les cases ont des identifiants stables, une mise en page et un ordre de lecture explicite. Elles conservent les plans, les actions, les dialogues et les liens vers les sources. Le système vérifie l’ordre de lecture et la structure des pages et des cases, puis la revue narrative examine le rythme et la manière dont l’information est transmise. Chaque problème peut être localisé dans une page ou une case précise.
- **Créer des fiches visuelles pour les personnages et les scènes.** Les personnages, les lieux et les accessoires ont une identité stable, des caractéristiques et des références sélectionnées. Les propositions d’images consignent le prestataire, la requête et les preuves de la transmission effective des images de référence. L’auteur peut retracer l’origine d’une image et en choisir ou en générer une autre pour une case dont l’image ne convient pas.
- **Produire les images et le texte sur des calques distincts.** Les demandes de génération d’images réservent de la place aux dialogues. Les bulles, les cartouches de narration et les onomatopées sont rendus dans un calque de lettrage SVG local, ce qui permet de modifier séparément le texte, la police et la position. Une coquille dans un dialogue n’oblige pas à redessiner toute la case. Le vérificateur signale les problèmes de place disponible pour le texte, de chevauchement et de dépassement des limites ; c’est toujours à l’auteur de vérifier que l’image n’est pas masquée.
- **Livrer séparément la version storyboard et la version visuelle.** Chaque version a ses propres vérifications de finalisation. La version visuelle fait aussi l’objet d’une vérification des images sélectionnées et de leur contenu binaire réel. Les versions publiées conservent des références fortes aux Blobs des images, pour éviter qu’un simple changement d’image dans le brouillon ne prive les anciennes versions de leurs ressources multimédias. Une fois les vérifications correspondantes réussies, l’export est possible en **PNG, WebP, CBZ ou PDF**.

**Limites actuelles de l’intégration d’images :** L’adaptateur d’images générique intégré, compatible avec OpenAI, n’envoie actuellement que du texte et ne déclare pas de prise en charge des images de référence, d’une graine fixe ni de la retouche localisée. Le système signale ces limites. Mentionner une image de référence dans un prompt ne constitue pas une preuve qu’elle a été envoyée. La production visuelle nécessite de configurer séparément un service d’images ou d’utiliser des ressources fournies par l’auteur qui répondent aux exigences. La cohérence visuelle des personnages nécessite toujours une sélection et une vérification manuelles des images.

Points d’entrée de l’implémentation : [Production de bande dessinée](./src/lib/comic/production.ts), [Ressources multimédias et preuves de génération](./src/lib/comic/media-service.ts), [Lettrage local](./src/lib/comic/renderers.ts), [Contrôle qualité des deux versions](./src/lib/comic/qa.ts).

Les trois produits ci-dessus disposent désormais d’une chaîne technique complète sur la branche principale. L’évaluation de la qualité du contenu et des résultats réels selon les fournisseurs se poursuit. L’espace de travail du produit fait référence pour les conditions d’utilisation de chaque format.

<a id="section-584ea2621d0d15bb"></a>
<a id="mondes-et-produits-interactifs"></a>
<a id="worlds"></a>

## Mondes et expériences interactives

Le moteur de monde rassemble les éléments d’univers, les personnages, les relations et les règles dans un monde auquel vous pouvez vous référer à plusieurs reprises. Vous pouvez le créer de toutes pièces ou le dériver explicitement d’une fiction longue ou courte. Une fois le monde scellé, les produits interactifs en utilisent une version déterminée.

```mermaid
flowchart LR
  A[Fiction longue] -->|L’auteur choisit d’en dériver un monde| W[Brouillon de monde]
  B[Fiction courte] -->|L’auteur choisit d’en dériver un monde| W
  C[Créer un monde de zéro] --> W
  W -->|Confirmer et sceller| V[Version du monde]
  V --> P[Configurer dans un produit donné et lancer la production]
  P --> R[Publier l’œuvre et jouer]
  N[Œuvre de fiction d’origine] --> S[Adaptation indépendante en scénario]
  N --> M[Adaptation indépendante en bande dessinée]
```

Le roman est une œuvre complète en soi ; la création d’un monde dérivé est une étape facultative. Les modifications ultérieures de l’œuvre originale ne seront pas synchronisées automatiquement avec le monde dérivé, et la progression du jeu ne réécrira pas automatiquement le monde partagé.

<a id="section-599e54d004ec0116"></a>

### Moteur de monde : réutiliser les ressources narratives de façon fiable

**Nous avons doté les mondes d’une identité propre, de registres de provenance et de versions immuables.** Lorsqu’un monde est dérivé d’un roman, l’application enregistre le périmètre de contenu choisi par l’auteur, la version de l’œuvre et une empreinte du contenu. Lors du scellement d’une version, elle ne recueille que le contenu sémantique, comme les éléments de l’univers, les personnages et leurs relations. Chaque produit gère ses propres images, scénarios finalisés et sauvegardes de jeu.

**Chaque produit lit les données du monde selon ses besoins.** Le jeu de rôle sur table a besoin de règles et de secrets, la discussion avec des personnages a besoin de personnages et de relations, et une petite ville a besoin d’habitants et de lieux. Chaque produit déclare ce qu’il doit lire, ce qu’il peut lire et ce qu’il lui est interdit de lire, puis fige son plan de sources (SourcePlan) avant le début de la production. Il procède par étapes avec `describe / search / read`, en laissant une trace de chaque lecture et un inventaire final des sources (SourceManifest). Ces traces relient « ce qu’on prévoyait d’utiliser » à « ce qui a réellement été utilisé ».

L’auteur peut ainsi publier une partie de jeu de rôle sur table avec la première version d’un monde tout en continuant à modifier le cadre de la deuxième version. Les parties existantes continuent de référencer la première version, tandis qu’une autre œuvre peut choisir explicitement la nouvelle. Les développeurs peuvent aussi intégrer un nouveau produit narratif sans qu’il ait à parcourir directement la base de données interne du moteur de monde.

Points d’entrée de l’implémentation : [interface de lecture des versions du monde](./src/lib/context-gateway/world-release-client.ts) et [contrat du moteur de monde](./docs/products/WORLD-ENGINE.md).

<a id="section-9e0336b565da6a87"></a>

### Produits interactifs : créer des mécanismes d’exécution propres à chaque expérience

Les mécanismes suivants sont désormais intégrés à la branche principale. **Tous les produits sont encore en préversion.** L’avancement de la validation est indiqué séparément pour l’architecture technique et l’expérience complète.

| Produit | Mécanismes déjà mis en œuvre | Apports à l’expérience et limites actuelles |
|---|---|---|
| Jeu de rôle sur table / gardien IA | Paquets de règles, jets de dés et résolution des effets ; contextes distincts pour le gardien, les joueurs et les PNJ ; secrets filtrés selon le destinataire ; journal d’événements, points de contrôle et branches | Les décisions s’appuient sur des éléments vérifiables, les personnages agissent d’après les informations qu’ils peuvent connaître et la partie peut reprendre après une pause. Port-des-Brumes dispose de traces d’une production réelle avec un modèle et de tests de jeu ; le multijoueur en ligne public n’est pas déployé |
| Discussion avec des personnages | Fiches de personnage et règles de ton figées ; objectifs de scène ; souvenirs classés par catégorie (promesses, secrets, conflits, etc.) ; états relationnels tels que la confiance, la proximité, la méfiance et le respect | Les conversations peuvent laisser des souvenirs et des changements relationnels réutilisables par la suite, et chaque session est sauvegardée séparément. Le comportement des personnages à long terme reste à valider en continu |
| Petite ville IA d’épilogue | Emplois du temps à six plages horaires, horaires d’ouverture des lieux et règles de déplacement ; connaissances, souvenirs de conversation et relations propres à chaque habitant ; gestion légère, rattrapage du temps passé hors ligne, rejeu des événements et points de contrôle | L’auteur peut voir où vivent les personnages après le dénouement de l’œuvre d’origine, qui ils rencontrent et ce qui leur arrive. Un rejeu de 14 jours a été validé ; les performances du modèle sur la durée et la qualité des ressources médias hors test sont encore en cours d’évaluation |
| Aventure textuelle | Préconditions d’action, inventaire et ressources, capacités et états, objectifs de quête ; résolution par seuil, par hasard ou par dépense de ressources ; application des effets et attribution des récompenses | Obtenir une clé, dépenser des ressources ou atteindre un objectif peut modifier les actions disponibles ensuite. L’expérience complète continue d’être validée œuvre par œuvre |
| AVG | Temps forts du récit liés à des instructions déclaratives de mise en scène ; couches distinctes pour les décors, les personnages et l’audio ; validation des références aux ressources médias et instantanés de la scène | L’auteur peut associer une réplique à un portrait de personnage, à un décor et à un son, puis reconstituer l’état de la mise en scène lors de la restauration. La livraison audiovisuelle complète reste à valider |
| Monde ouvert textuel | Régions et itinéraires, ressources et influence des factions, emplois du temps des personnages, fiches et modèles de quête, progression du temps et propagation des changements régionaux | L’exploration et les quêtes peuvent être liées à un état régional qui évolue dans la durée. Le processus de production complet et la qualité du jeu à long terme sont encore en développement |

Prenons les secrets d’une partie de jeu de rôle sur table : le système distingue les faits connus du maître du jeu des informations que les joueurs ont déjà apprises et organise le contexte pour chaque destinataire. Les changements d’état autorisés par les règles sont ensuite inscrits dans la sauvegarde sous forme d’événements. Dans la petite ville, la vie quotidienne s’organise selon l’emploi du temps des habitants et les informations auxquelles ils ont accès. Ces mécanismes permettent de vérifier pourquoi un personnage sait quelque chose et ce qu’une action a changé.

Points d’entrée de l’implémentation : [Limites de l’information en jeu de rôle sur table](./src/lib/ttrpg/information-boundary.ts), [Interactions entre personnages](./src/lib/character-interaction/runtime.ts), [Petite ville](./src/lib/ai-town/runtime.ts), [Aventure textuelle](./src/lib/adventure/runtime.ts), [Mise en scène AVG](./src/lib/avg/runtime.ts) et [Monde ouvert](./src/lib/open-world/runtime.ts).

<details>
<summary>Voir les points d’accès au produit et les niveaux de maturité</summary>

| Produit | Expérience proposée | Stade actuel |
|---|---|---|
| Moteur de mondes | Édition des univers, identités de monde indépendantes, dérivation explicite par l’auteur, versions scellées et requêtes | Point d’accès en service ; le socle technique de la sémantique et de la gestion des versions est achevé |
| Jeu de rôle sur table | Création de campagnes, maîtrise de jeu par l’IA, arbitrage des règles, indices et sauvegardes | Aperçu ; vous pouvez commencer par *Le Port des brumes* pendant que la validation de l’expérience multijoueur complète se poursuit |
| Discussion avec les personnages | Dialoguer avec des personnages établis dans un univers défini, en conservant des conversations et des branches distinctes | Aperçu ; les tests d’acceptation se poursuivent pour la mémoire à long terme, l’interprétation des personnages et l’expérience complète |
| Ville IA d’après l’épilogue | Permettre aux personnages de continuer à vivre et à se rencontrer après le dénouement de l’œuvre originale, et de nouer des relations et de nouvelles histoires | Aperçu ; les emplois du temps, les relations, la gestion légère et les mécanismes de reprise sont en place ; les performances du modèle à long terme et la qualité des ressources multimédias restent en cours de validation |
| Aventure textuelle | Faire progresser l’intrigue, les règles et les dénouements par les actions et les choix | Aperçu ; le parcours complet fait l’objet d’une validation œuvre par œuvre |
| AVG | Mettre en scène le récit en associant texte, décors, sprites de personnages et son | Aperçu ; la validation de la livraison audiovisuelle complète se poursuit |
| Monde ouvert textuel | Explorer des régions, rencontrer des personnages, entreprendre des quêtes et faire progresser l’histoire dans des sauvegardes indépendantes | Aperçu ; l’expérience complète de production et de jeu à long terme est encore en développement |

</details>

Les communautés en ligne, les échanges et les services commerciaux sur toutes les plateformes restent des pistes pour la suite. Consultez le [référentiel des fonctionnalités](./docs/roadmap/CAPABILITY-BASELINE.md) pour connaître l’état actuel de chaque élément ; le [catalogue produit](./src/lib/product/product-catalog.ts) détermine les points d’accès dans l’interface et les mentions de préversion.

<a id="section-28fbf09dfe7c9c53"></a>
<a id="architecture-partagee-et-coherence-a-long-terme"></a>
<a id="architecture"></a>

## Socle technique commun

<a id="section-310adc02bc1ed6d4"></a>

### Architecture du projet : produit indépendant partageant des capacités d'exécution d'IA sous gouvernance

Les produits ont chacun leurs services métier, chapitres, scènes, pages et cases ou états d’exécution. **Le Harness est le système d’exécution et de validation qui encadre les appels au modèle** : il consigne les modalités convenues de la tâche, les entrées effectives, les propositions, les versions, les points de contrôle et les résultats, puis relie ces éléments de preuve aux données de l’œuvre.

```mermaid
flowchart TB
  subgraph PRODUCTS["Couche produit · Chaque produit a ses propres services métier et est propriétaire de ses données"]
    L["Fiction longue et nœuds"]
    C["Fiction courte, scénarios, bandes dessinées et ressources de BD animée"]
    W["Moteur de monde"]
    I["Jeu de rôle sur table, discussions avec des personnages, petites villes et jeux textuels"]
  end
  L & C & W & I --> H["Harness partagé · Tâches IA formelles<br/>Skill + Run Contract · Budget · Version · Reprise"]
  H --> G["Context Gateway et mémoire<br/>Enregistrement des sources · Lecture à la demande · Traçabilité jusqu’au texte original"]
  H --> M["Adaptateur de modèle<br/>Générer des propositions · Renvoyer les réponses brutes"]
  H --> A["Adoption formelle dans l’œuvre<br/>Confirmation par l’auteur · Validation · adopt"]
  H -.-> E["Registre d’exécution persistant<br/>Événements · Points de contrôle · Reçus d’acceptation"]
  G -->|"Lecture dans le périmètre défini"| D["Données et fichiers locaux<br/>IndexedDB et stockage des fichiers et des ressources multimédias<br/>PROJECT_TABLES régit le cycle de vie"]
  A -->|"Écriture et relecture transactionnelles"| D
  E --> D
  classDef engine fill:#e8f0fa,stroke:#5279a4,color:#18324f
  classDef author fill:#fff2df,stroke:#b58a45,color:#593b16
  classDef data fill:#eaf4ee,stroke:#628b73,color:#254a34
  class H,M,E engine
  class A author
  class G,D data
```

Les flèches du schéma indiquent des dépendances ou des accès aux données ; les modules sous le Harness ne sont pas présentés dans l’ordre d’exécution. La fiction longue et la fiction courte se créent indépendamment et ne nécessitent pas le moteur de monde. Les exécutions interactives avancent selon les commandes et les machines à états des produits, et les ressources multimédias et les sauvegardes de partie relèvent de chaque produit. Le processus formel de création d’une fiction longue sert ci-dessous à illustrer l’ordre d’exécution.

<a id="section-1c89ece64e99e282"></a>
<a id="comment-la-coherence-se-prolonge-d-un-chapitre-a-l-autre"></a>

### Comment le cadre d’exécution maintient la cohérence à long terme

**La cohérence à long terme repose sur un cycle continu : les éléments de référence sont consultables, les changements sont confirmés et l’étape suivante lit la bonne version.** La génération d’un chapitre n’est qu’une exécution de ce cycle ; la mémoire d’un chapitre à l’autre, la révision, la réintégration des modifications et la planification de la suite bouclent le cycle.

```mermaid
flowchart TB
  K["Éléments confirmés<br/>Texte source, faits, états et indices annonciateurs"]
  K --> R["1. Figer la tâche et consulter les éléments au besoin<br/>Consigner le périmètre, le moment, la version et les éléments manquants"]
  R --> C["2. Générer et vérifier la proposition<br/>Structure, limites de l’information et contrôle sémantique au besoin"]
  C --> A["3. Confirmation par l’auteur et vérification de la version<br/>Accepter → Relire le résultat de l’écriture → Émettre un reçu de validation"]
  A --> P["4. Mise en ordre après le chapitre et effets à venir<br/>Proposer des changements → L’auteur confirme"]
  P -->|"Mettre à jour les éléments et les index · Pour les chapitres suivants"| K
  R -. "Éléments de preuve requis insuffisants" .-> X["Suspendre ou refuser la réécriture des données<br/>Conserver les preuves en attendant la résolution"]
  A -. "La source ou la cible n’est plus à jour" .-> X
  classDef engine fill:#e8f0fa,stroke:#5279a4,color:#18324f
  classDef author fill:#fff2df,stroke:#b58a45,color:#593b16
  classDef data fill:#eaf4ee,stroke:#628b73,color:#254a34
  classDef paused fill:#f7eaea,stroke:#b27a7a,color:#6a3030
  class R,C engine
  class A,P author
  class K data
  class X paused
```

Chaque exécution formelle dispose également de son propre registre persistant et de ses points de reprise. Le travail de mise en ordre après un chapitre et les révisions futures sont pris en charge par des exécutions distinctes et limitées, qui nécessitent chacune leurs propres contrôles de version et leur propre confirmation. La boucle du schéma peut s’étendre sur plusieurs sessions d’écriture.

| Problème de cohérence | Traitement par le cadre d’exécution et les mécanismes du domaine | Éléments conservés pour l’auteur |
|---|---|---|
| Des faits ou des indices précurseurs du début sont oubliés | Les faits structurés, les résumés à plusieurs niveaux et la recherche d’éléments peu fréquents permettent de retrouver les preuves, puis celles-ci sont vérifiées dans le texte original ; la poursuite est bloquée si les sources requises sont insuffisantes | Le manifeste de contexte consigne les sources, les empreintes de contenu, ce qui a effectivement été lu et ce qui manque |
| Une autre œuvre est introduite par erreur ou des événements ultérieurs sont connus trop tôt | Les sources sont filtrées selon le périmètre de l’œuvre ou du monde et la limite temporelle de la tâche ; les limites d’accès à l’information sont également vérifiées | Périmètre des sources vérifiable et preuves des limites appliquées |
| L’auteur modifie les éléments de l’univers pendant la génération | Le contexte clé et la révision cible sont revérifiés avant l’adoption ; les anciennes propositions sont marquées stale et ne peuvent pas écraser directement la cible | Versions des entrées liées à chaque proposition, motif d’obsolescence et sortie originale |
| L’écriture réussit, mais n’est pas prise en compte par la suite | Après `adopt()`, l’état réel est relu ; le traitement de fin de chapitre relie mémoire, recherche et fils narratifs, et l’auteur traite les propositions d’effets futurs | Événements de réécriture, post-state, liens avec les exécutions ultérieures et accusés de validation |
| Les conclusions de la révision ne sont plus à jour par rapport au manuscrit | Un audit explicite de cohérence est lié au hash du texte narratif ; toute modification du texte invalide les justificatifs de l’ancien audit | Propositions d’audit récupérables, sources utilisées et relevé des problèmes |
| Une actualisation ou une interruption brise le flux de création | La reprise s’effectue depuis un point de contrôle vérifié, avec nouvelle vérification des versions ; les propositions enregistrées sont réutilisables, et les requêtes externes dont l’issue est inconnue ne sont pas renvoyées à l’aveugle | run / attempt / checkpoint et traces d’échec ou d’achèvement |

Par exemple, le chapitre 8 établit qu’un certain objet symbolique ne peut être détenu que par une seule personne, et le chapitre 80 en a de nouveau besoin. La recherche fournit le texte d’origine et l’identité confirmée de la personne qui détient l’objet ; la tâche en cours consigne ces éléments. Si vous changez le détenteur de l’objet après la génération d’une proposition, la vérification des versions empêche d’accepter l’ancienne proposition telle quelle. Une fois le nouveau chapitre accepté, le changement de détenteur est intégré au traitement de fin de chapitre puis, après confirmation, mis à la disposition des chapitres suivants. Cet exemple illustre le mécanisme ; la détection de toutes les contradictions implicites dépend encore de la qualité de la révision et du jugement de l’auteur.

<a id="section-597666346ce43792"></a>
<a id="des-preuves-consultables"></a>

### Quels éléments de preuve peut-on vérifier ?

Le schéma d’architecture résume la répartition des responsabilités dans le code, tandis que les tests de régression vérifient les engagements précis. Les points d’entrée ci-dessous couvrent les parcours qui aboutissent et les cas d’échec. Vous pouvez les consulter et les exécuter dans le dépôt :

| Garantie à vérifier | Code source ou test de régression |
|---|---|
| À 100 000, 300 000 et 1 000 000 de caractères, retrouver les éléments probants éloignés, intermédiaires et proches, en isolant ceux qui relèvent du futur ou d’un autre monde | [Contrôle à grande échelle pour la fiction longue](./tests/regression/R-PHASE4-long-form-scale-gate.test.ts) |
| S’arrêter si des éléments probants indispensables manquent ; le ciblage précis d’une modification ne doit pas se rabattre sur une troncature qui ne conserve que le début du texte | [Exécution du Gateway et vérification des éléments manquants](./tests/regression/R-CTXG7-gateway-execution.test.ts) |
| Après une modification du texte ou des éléments d’univers en amont, une ancienne proposition ne peut pas écraser les modifications de l’auteur | [Adoption du texte et contre-exemples de gestion des versions](./tests/regression/R-HARNESS7-prose-generation-durable.test.ts) |
| Reprendre le traitement des propositions d’après-chapitre après une interruption ; les propositions existantes ne nécessitent pas de nouvel appel au modèle | [Organisation après le chapitre et reprise](./tests/regression/R-HARNESS20-chapter-post-adoption-durable.test.ts) |
| Une modification du texte invalide l’audit de cohérence ; ne pas réessayer automatiquement si le résultat est inconnu | [Audit de cohérence explicite](./tests/regression/R-MEMORY-CLOSE1-consistency-audit-durable.test.ts) |
| L’histoire déjà écrite reste stable ; les changements en amont invalident les anciens plans pour la suite | [Limites de l’évolution future](./tests/regression/R-FUTURE1-continuous-evolution.test.ts) |

Détails de l’implémentation : [Exécution de la génération du texte en production](./src/lib/agent/run/prose-generation-durable.ts), [Structure du reçu de validation](./src/lib/agent/run/verification-receipt.ts), [Vue d’ensemble de l’architecture](./docs/ARCHITECTURE.md), [Norme de qualité du cadre d’exécution durable](./docs/HARNESS-QUALITY-STANDARD.md).

**Périmètre des garanties :** Le code déterministe contrôle les versions, le périmètre, la structure, les transitions d’état et les règles de réécriture des données. La revue sémantique est déclenchée selon la configuration de la tâche ou à l’initiative de l’auteur ; les métaphores, les sous-entendus, les indices narratifs non répertoriés et les effets littéraires restent soumis à l’appréciation du modèle et de l’auteur. Les tests à grande échelle utilisent des jeux de données techniques et ne démontrent pas la cohérence littéraire d’un véritable roman d’un million de caractères. La récupération couvre les états enregistrés de façon persistante. Les points d’entrée auxiliaires ou expérimentaux fonctionnent dans les limites déclarées pour chacun et ne bénéficient pas automatiquement du processus complet présenté dans le schéma.

<a id="section-b3344a94fa0a17e0"></a>
<a id="modeles-stockage-et-confidentialite"></a>

## Modèles et coûts

StoryForge utilise votre propre service de modèles, et c’est le fournisseur de ce service qui facture les frais d’API. Le fait que le code soit open source et que les données soient gérées localement ne signifie pas que la génération dans le cloud soit gratuite.

| Mode de connexion | Options proposées dans les paramètres |
|---|---|
| Services de texte dans le cloud | DeepSeek, Tongyi Qianwen, Doubao, MiniMax, Zhipu, Wenxin, Kimi, OpenAI, Claude, Gemini, entre autres |
| Agrégateurs et API compatibles | Préréglages comme Poe, NVIDIA NIM et ModelScope, ainsi qu’une Base URL personnalisée |
| Modèles locaux | Services locaux compatibles comme Ollama et LM Studio |
| Connexion à l’abonnement sur cet appareil | Codex app-server réutilise la connexion locale à ChatGPT pour les sorties textuelles et structurées ; les limites de l’abonnement restent en vigueur |
| Images et autres ressources multimédias | Configurez le fournisseur correspondant dans le produit concerné et vérifiez-le séparément de la génération de texte |

Voici les options d’intégration actuelles. **Tous les modèles n’ont pas réussi les tests d’efficacité pour l’ensemble des produits**. Les noms des modèles, les quotas disponibles et les capacités dépendent de votre compte chez le fournisseur. Pour l’implémentation complète des paramètres, voir [AIConfigPanel](./src/components/settings/AIConfigPanel.tsx).

- **Les prompts peuvent être consultés et ajustés** : utilisez la bibliothèque de prompts, les règles de création et les exigences supplémentaires pour piloter la tâche.
- **Le contexte est organisé par tâche** : il est sélectionné à partir de sources telles que l’univers de l’œuvre, les personnages, le plan, le texte principal et la mémoire. Vous pouvez examiner le contexte et les preuves d’exécution.
- **Les coûts peuvent être suivis** : consultez les statistiques de consommation pour suivre les appels. Faites d’abord un essai sur une petite tâche avant d’augmenter la longueur.
- **Les modèles locaux dépendent de l’appareil et des capacités du modèle** : il n’est pas nécessaire d’acheter un service cloud particulier, mais la planification complexe, les sorties structurées et la vitesse de génération peuvent varier.

<a id="section-b6e483e47b929ed0"></a>
<a id="privacy"></a>

## Sauvegardes et confidentialité

![Gestion des données : sauvegarde complète, export du manuscrit et espace de travail local](./website-docs/public/assets/current/fr/data-current.png)

| Données et opérations | Emplacement de stockage ou destination |
|---|---|
| Œuvres, éléments d’univers et sauvegardes locales | IndexedDB du navigateur pour l’adresse actuelle du site |
| Clé API du modèle | Conservée par défaut pour la session en cours du navigateur uniquement ; écrite dans localStorage seulement si vous cochez explicitement « Mémoriser sur cet appareil » |
| Requêtes à l’IA dans le cloud | Le contenu nécessaire à la tâche en cours est envoyé au service de modèle que vous avez configuré |
| Requêtes au modèle local | Envoyées à l’adresse du service local que vous avez configurée |
| Sauvegardes JSON et exports du manuscrit | Téléchargés à l’emplacement de votre choix ; l’export du manuscrit ne remplace pas une sauvegarde complète |
| Espace de travail de la mémoire locale | Dossier que vous autorisez ; vérifiez et confirmez manuellement les lectures et les écritures dans l’interface |
| Sauvegarde facultative sur GitHub Gist | Le JSON complet du projet est envoyé vers votre propre Gist privé ; ce stockage n’est pas chiffré de bout en bout |

**Faites une sauvegarde JSON dès votre première séance d’écriture.** Dans l’espace de travail Fiction longue, ouvrez « Gestion des données → Exporter / Importer → Exporter en JSON ». Avant de changer d’ordinateur, de domaine ou de port local, ou d’effacer les données du navigateur, vérifiez que la sauvegarde a bien été enregistrée. L’enregistrement automatique de l’application ne synchronise pas les données entre les appareils.

Pour configurer et restaurer les dossiers locaux, consultez le [Guide de l’espace de mémoire local](./docs/MEMORY-WORKSPACE-GUIDE.md). Pour les ressources multimédias, notamment celles des bandes dessinées, utilisez l’exportation complète du produit et de l’espace de travail concernés. Sauvegarder le texte seul ne suffit pas.

<a id="section-45a6d115fdfb29bf"></a>

## Questions fréquentes

**Dois-je savoir programmer pour l’utiliser ?**

Vous pouvez ouvrir directement la version en ligne. Pour utiliser la version locale à partir du code source, vous devez installer Node.js et exécuter quelques commandes. L’essentiel du travail de création se fait dans l’interface. Les menus des anciennes vidéos peuvent différer de ceux de la version actuelle ; reportez-vous à la section « Votre première création » sur cette page.

**Pourquoi les nouveautés présentées ici ne sont-elles pas disponibles dans la version téléchargée ?**

Privilégiez le ZIP portable de la [dernière version publiée](https://github.com/yuanbw2025/storyforge/releases/latest). Les anciennes versions ne reçoivent pas automatiquement les nouvelles fonctionnalités. Chaque version publiée reste liée au commit à partir duquel elle a été publiée. Les développements ultérieurs sont accessibles dans le code source le plus récent de main. Lorsque vous envoyez un retour, indiquez la version publiée et l’identifiant du commit.

**Pourquoi la connexion au modèle échoue-t-elle, ou pourquoi la génération échoue-t-elle alors que le test réussit ?**

Vérifiez la clé API, le quota du compte, l’URL de base, les autorisations d’accès au modèle et les limites de contexte. En cas de problème entre origines, utilisez un proxy local comme indiqué dans les Paramètres. Un test de connexion n’est pas une véritable tâche de création. Lisez d’abord le détail de l’erreur, corrigez la configuration, puis choisissez explicitement de poursuivre.

**Pourquoi mon œuvre a-t-elle disparu quand j’ai changé de navigateur ?**

Les données locales sont liées à un profil de navigateur et à une adresse de site précis. Les données ne sont partagées ni entre `localhost` et `127.0.0.1`, ni entre différents ports. Revenez à l’adresse d’origine pour consulter vos données et utilisez une sauvegarde complète pour les transférer.

**Puis-je simplement écrire des romans sans utiliser le moteur de monde ni les fonctionnalités de jeu ?**

Oui. La fiction longue, la fiction courte et les deux produits d’adaptation fonctionnent indépendamment. Les mondes et les parcours interactifs sont des fonctionnalités facultatives.

**L’IA va-t-elle écraser automatiquement mon texte ou les éléments de mon univers ?**

Le processus de création établi produit d’abord des propositions que l’auteur peut modifier, adopter ou rejeter. Si les sources changent, les anciennes propositions concernées sont contrôlées pour vérifier qu’elles sont toujours d’actualité. Il reste recommandé de faire une sauvegarde complète avant toute modification importante.

**Puis-je l’utiliser à des fins commerciales ?**

Le code du dépôt est sous licence MIT. Les services de modèles, les ressources tierces, les droits sur l’œuvre originale et le contenu généré relèvent chacun de leurs propres conditions. La licence libre du code ne remplace pas les autorisations d’utiliser l’œuvre originale ou les ressources.

<a id="section-b87573b8d1fb68c0"></a>
<a id="communaute-et-contributions"></a>
<a id="community"></a>

## Échanges et assistance

| Ressource | Utilité |
|---|---|
| [Guide vidéo du projet sur Bilibili](https://www.bilibili.com/video/BV1q37j6QExh/) | Ancien tutoriel vidéo pour comprendre la création étape par étape ; fiez-vous à l’interface actuelle pour retrouver les fonctionnalités dans la nouvelle version |
| [Présentation du projet sur Zhihu](https://zhuanlan.zhihu.com/p/2038714210188780594) | Présentation des anciennes fonctionnalités et de la démarche de création |
| [Profil Zhihu du développeur](https://www.zhihu.com/people/dan-ran-xing-yuan-59) | Contenus sur le projet et son développement |
| [Xuanxiang · Page des projets du développeur](https://yuanbw.vercel.app/) | Liens vers StoryForge et d’autres œuvres |
| **Groupe de discussion QQ : 1082374587** | Échanger des conseils d’utilisation, signaler des problèmes et partager ses créations |
| [GitHub Issues](https://github.com/yuanbw2025/storyforge/issues) | Problèmes reproductibles, demandes de fonctionnalités et suggestions d’amélioration |

Lorsque vous nous envoyez un retour, indiquez la version utilisée, votre navigateur et votre système d’exploitation, les étapes précises suivies, ainsi que le résultat attendu et le résultat obtenu. En cas de problème avec un modèle, vous pouvez aussi indiquer le fournisseur et le nom du modèle. Avant de partager des captures d’écran ou des journaux, retirez les clés API, les textes sources privés et les informations personnelles. Vous pouvez également présenter les extraits de vos œuvres que vous souhaitez rendre publics et montrer comment vous avez utilisé l’application.

Si ce projet vous est utile, n’hésitez pas à **lui donner une étoile, partager des tutoriels, signaler des problèmes ou contribuer**.

<a id="section-f5e8a3b9a264b434"></a>

## Pour les développeurs

StoryForge utilise React, TypeScript, Vite, Zustand, TipTap et Dexie avec IndexedDB. Pour les tâches d’IA formelles, Agent Skill, les contrats d’exécution et le Harness durable gèrent le contexte, les candidats, la reprise et l’acceptation par l’auteur.

| Point d’entrée technique | Responsabilité |
|---|---|
| `CONTEXT_SOURCES` + `assembleContext()` | Les sources enregistrées dans lesquelles l’IA lit le contenu |
| `FIELD_REGISTRY` + `AdoptionSchema` + `adopt()` | La façon dont les propositions sont validées puis acceptées dans l’œuvre officielle |
| `PROJECT_TABLES` | Exportation, importation, suppression, portée et cycle de vie des données |

Le monde ne stocke que du contenu sémantique pouvant être versionné. Les campagnes sur table, les discussions et les jeux référencent des versions figées et disposent chacun de leurs propres ressources multimédias et données de publication et d’exécution. Une partie ne réécrit pas automatiquement le monde partagé.

```bash
npm run ci       # Registre, architecture, documentation, types, couverture et compilation de production
npm run ci:e2e   # Parcours utilisateur dans le navigateur au sein d’un instantané isolé
```

Générer et prévisualiser séparément :

```bash
npm run build
npm run preview
```

Les améliorations de l’expérience utilisateur, de la compatibilité des modèles, des tests de régression, de la documentation, des traductions et des œuvres d’exemple sont les bienvenues. Avant de contribuer, lisez [AGENTS.md](./AGENTS.md), le [guide de contribution](./CONTRIBUTING.md) et le [processus de collaboration](./docs/COLLAB-WORKFLOW.md). Travaillez sur une branche distincte et soumettez vos modifications via une PR.

<details>
<summary>Architecture, contrats produit et documentation de maintenance</summary>

| Document | Objet |
|---|---|
| [Charte du projet](./docs/PROJECT-MASTER-CHARTER.md) | Relations entre les produits et orientation à long terme |
| [Référentiel des capacités](./docs/roadmap/CAPABILITY-BASELINE.md) et [feuille de route](./docs/roadmap/README.md) | État de l’implémentation et prochaines étapes |
| [Vue d’ensemble de l’architecture](./docs/ARCHITECTURE.md) | Architecture du code, des données et de l’exécution |
| [Gouvernance des données](./docs/DATA-GOVERNANCE.md) | Les trois registres et le cycle de vie des données |
| [Norme du cadre d’exécution](./docs/HARNESS-QUALITY-STANDARD.md) | Agents, propositions, reprise et contexte à long terme |
| [Norme de qualité technique](./docs/ENGINEERING-QUALITY-STANDARD.md) | Qualité des tests, des données et des versions publiées |
| [Contrats des produits](./docs/products/README.md) | Périmètre de chaque produit autonome |
| [Inventaire des comportements de l’IA](./docs/AI-FUNCTIONS-MANUAL.generated.fr.md) | Relevé factuel des comportements de l’IA généré à partir du code |
| [Autorité documentaire](./docs/DOCUMENT-AUTHORITY.md) | Documents en vigueur et archives historiques |
| [Maintenance de l’interface multilingue](./docs/guides/I18N.md) | Règles de traduction et de maintenance |

</details>

<a id="section-16d1e3ccb1480727"></a>
<a id="etoiles-soutien-et-licence"></a>

## Évolution des ajouts aux favoris

[![Historique des étoiles de StoryForge](https://raw.githubusercontent.com/yuanbw2025/storyforge/readme-assets/storyforge-star-history.svg)](https://www.star-history.com/?repos=yuanbw2025%2Fstoryforge&type=date&legend=top-left)

Le graphique est généré à partir des dates et heures d’attribution des étoiles sur GitHub et actualisé toutes les 15 minutes sur la branche dédiée `readme-assets`. Consultez [star-history.yml](./.github/workflows/star-history.yml) pour les modalités de maintenance.

<a id="section-d24b0ae060826274"></a>

## Soutien volontaire

Toutes les fonctionnalités de StoryForge et les futures mises à jour sont proposées de la même manière, que vous souteniez financièrement le projet ou non. Les contributions servent principalement à alléger les frais d’abonnement du développeur aux grands modèles de langage et les coûts de maintenance du projet, et à permettre la poursuite du développement.

Merci pour chaque geste de soutien. Nous espérons que StoryForge aidera davantage de personnes à concrétiser leurs idées en véritables œuvres et à donner vie aux mondes qu’elles abritent, pour qu’on puisse les découvrir en lisant, y jouer, les créer ensemble et les faire évoluer au fil du temps.

[Voir le code QR de soutien à StoryForge sur Afdian (carte originale en chinois)](./docs/assets/support/afdian-aloneone.jpeg)

<a id="section-310c625425f014d8"></a>

## Licence

Le code est sous [licence MIT](./LICENSE). Les modèles, ressources et résultats de tiers doivent respecter leurs licences respectives. Pour les citations du SRD du TTRPG, consultez les [notes sur la licence du SRD](./docs/ttrpg/licenses/SRD-5.2.1-CC-BY-4.0.md).
