<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="plugins-and-workshop-1-0-trial-brief" class="project-doc-anchor" aria-hidden="true"></span><span id="presentation-de-la-version-d-apercu-1-0-des-extensions-et-de-l-atelier" class="project-doc-anchor" aria-hidden="true"></span>Présentation de la version d’aperçu 1.0 des extensions et de l’Atelier {#插件与创意工坊-1-0-体验版简报}

> Date de vérification : 2026-10-08 · Commit de développement `53c276f3` · API 1 / SDK 0.1 (aperçu pour les développeurs).

::: warning 2026-10-08 Instantané historique de la recette
Cette page conserve les vérifications du 2026-10-08. Consultez le [guide de l’atelier](/fr/workshop/) pour la procédure actuelle et la PR pour le dernier état de la livraison et des contrôles.

Au moment de la vérification, la [PR #113](https://github.com/yuanbw2025/storyforge/pull/113) était encore à l’état de brouillon et n’avait pas été fusionnée. Vérification complémentaire à 16 h 14 (heure de Pékin) : la [CI distante](https://github.com/yuanbw2025/storyforge/actions/runs/37734889246) avait échoué. Parmi les tests de régression dans le navigateur, 229 ont réussi, 1 a échoué et 2 ont été ignorés. Le parcours complet dans le monde ouvert textuel n’a pas obtenu le résultat de combat attendu et a de nouveau échoué lors de la relance. La cause reste à déterminer : rien ne permet donc d’attribuer directement cet échec au module d’extension. Le texte qui suit décrit l’implémentation et la vérification locale sur cette branche ; il ne signifie pas que ces fonctionnalités sont déjà disponibles sur la branche main actuelle, dans une version officielle ou dans l’application en ligne. « 1.0 » désigne l’édition de prévisualisation du module d’extension et de l’Atelier, et non un nouveau numéro de version officiel de StoryForge.
:::

Les extensions permettent aux auteurs de la communauté de regrouper interfaces, logique de traitement, données propres, tâches d’IA et outils externes dans des modules autonomes que les utilisateurs peuvent activer par œuvre ou par monde. L’Atelier permet de découvrir et de rechercher des extensions, de les installer à partir de fichiers, de confirmer qu’on leur fait confiance, de les activer ou de les désactiver, de les désinstaller et de gérer leurs versions. Il est ainsi moins nécessaire d’intégrer toutes les fonctionnalités de la communauté au projet principal. Cette version repose sur une gestion locale et une distribution via un catalogue HTTPS statique, sans nécessiter de serveur de création en ligne.

## <span id="implemented-trial-scope" class="project-doc-anchor" aria-hidden="true"></span><span id="perimetre-de-l-experience-mise-en-œuvre" class="project-doc-anchor" aria-hidden="true"></span>Périmètre de l’expérience mise en œuvre {#已实现的体验范围}

Le cadre d’exécution des plugins gère l’intégration des fonctionnalités, les combinaisons précises de dépendances, le stockage des données, les mises à niveau et la restauration. L’Atelier permet de découvrir et de gérer les plugins. Les premiers modules remplaçables sont **Histoire du monde** et **Progression du récit**. L’espace de travail historique peut faire appel à un service de calendrier indépendant pour vérifier que plusieurs plugins fonctionnent ensemble. Les autres produits de création proposent un espace de travail générique pour les plugins ; cela ne signifie pas que les algorithmes spécialisés de chaque produit sont remplaçables.

La livraison comprend **12 packs de référence** couvrant notamment les services calendaires, les notes, les chronologies, le déroulement de l’intrigue, les cartes de contenu, les packs groupés, l’inspiration par IA, les fêtes du monde, les règles de jeu de rôle sur table et les outils MCP. Ces packs servent à présenter les interfaces et à valider les types d’extensions. Ils ne limitent pas la communauté au développement de ces fonctionnalités et ne constituent pas des dépendances tierces stables.

## <span id="how-to-try-it" class="project-doc-anchor" aria-hidden="true"></span><span id="comment-l-essayer" class="project-doc-anchor" aria-hidden="true"></span>Comment l’essayer {#如何试用}

Les étapes suivantes s’appliquent aux versions de développement qui incluent les commits ci-dessus.

1. Ouvrez `/workshop/discover` sous le chemin de base de l’application de développement. Par exemple, si elle est déployée sous `/storyforge/`, utilisez `/storyforge/workshop/discover`. L’accès est masqué par défaut. Cliquez sur « Activer l’aperçu de développement de l’Atelier » pour l’afficher sur la page d’accueil.
2. Dans l’Atelier, choisissez « Créer une œuvre de démonstration » ou « Créer un monde de démonstration ». Après confirmation, un contenu de test indépendant est créé et le module d’extension de référence est activé. Cette création n’appelle pas l’IA et ne consomme aucun quota du modèle.
3. Essayez d’ajouter une entrée à l’historique, de modifier une note et d’actualiser la page. Ensuite, dans « Installés », essayez de désactiver le module, de redémarrer ou de le désinstaller puis de le réinstaller, et vérifiez que l’interface et les données se rétablissent. Pour une installation normale, installez le module à partir d’un fichier ou d’un dossier `.sfplugin`, sélectionnez une œuvre ou un monde, puis confirmez explicitement que vous faites confiance au module avant de l’activer. L’installation elle-même n’exécute pas le code du module.
4. Avant d’utiliser les fonctions d’IA, configurez votre propre modèle. L’auteur doit lancer explicitement l’opération, examiner les propositions, puis confirmer l’écriture. Les outils externes ne sont exécutés qu’après confirmation via l’application hôte. Si un programme local est nécessaire, configurez séparément le pont local facultatif.

Les paquets d’installation des extensions sont stockés dans les données de site du navigateur actuel. Ils ne sont pas transférés automatiquement si vous changez de navigateur, de port ou d’adresse de site. L’utilisation standard des extensions ne nécessite pas d’installer Node ou Python. Le pont stdio local facultatif nécessite Node.js 22+, des listes d’autorisation pour les origines et les commandes, ainsi qu’un jeton d’appairage temporaire.

## <span id="how-developers-deliver-a-plugin" class="project-doc-anchor" aria-hidden="true"></span><span id="comment-les-developpeurs-effectuent-la-livraison" class="project-doc-anchor" aria-hidden="true"></span>Comment les développeurs effectuent la livraison {#开发者如何交付}

Les développeurs créent leurs extensions à l’aide du SDK public, déclarent leurs interfaces, leurs structures de données, leurs dépendances et les capacités requises, puis les empaquettent au format `.sfplugin` après vérification. Le code et les dépendances sont livrés avec le paquet. L’installation n’exécute pas npm install et ne récupère pas les dépendances d’exécution depuis un CDN. L’environnement de développement utilise la version de Node et les dépendances spécifiées dans le dépôt.

Dans ce dépôt de la version de développement, le processus de base est le suivant :

```sh
node tools/plugin-sdk/cli.mjs create ../my-plugin
node tools/plugin-sdk/cli.mjs check ../my-plugin
node tools/plugin-sdk/cli.mjs pack ../my-plugin ../my-plugin.sfplugin
```

La communauté peut distribuer des fichiers ou tenir à jour un répertoire HTTPS statique. Les ajouts au répertoire officiel passent par des PR. Le remplacement de modules spécialisés nécessite toujours de concevoir une interface pour chacun. Les extensions ne doivent pas dépendre directement des composants privés, du Store, de la base de données ou des modules d’IA internes de l’application hôte. Pour le détail des interfaces et des exemples complets, consultez la version précise du guide de développement indiquée à la fin du document.

## <span id="changes-to-the-existing-project" class="project-doc-anchor" aria-hidden="true"></span><span id="modifications-apportees-au-projet-existant" class="project-doc-anchor" aria-hidden="true"></span>Modifications apportées au projet existant {#对现有项目的改动}

Cette extension du socle technique commun concerne l’installation, les données, l’interface et les flux d’exécution, pas seulement la page de téléchargement. Les règles existantes de rattachement des données aux œuvres, aux mondes, aux ressources multimédias et aux publications de produits restent inchangées. Les extensions ne contournent pas les processus d’archivage des mondes, de ciblage des produits ni d’exécution des produits.

| Domaine | Changements et effets dans la branche de développement |
| --- | --- |
| Base de données et sauvegardes | Ajout de 5 tables liées aux plugins. Version de la base de données : 10 → 11 ; version des sauvegardes : 14 → 15. La base ne change que par l’ajout de tables, et une procédure de conversion est définie pour les sauvegardes complètes de version 14. Cela ne permet pas de considérer comme compatibles les sauvegardes endommagées ni les autres formats anciens. |
| Infrastructure des plugins | SDK, chargement des paquets, validation des déclarations, gestion des dépendances, verrouillage des versions, migration et récupération. Les données propres aux plugins sont isolées par œuvre ou par monde. |
| Interface produit | Un atelier masqué par défaut, un point d’accès aux extensions désactivable, les premiers remplacements pour l’historique et la progression du récit, ainsi qu’un espace de travail commun aux produits de création. |
| IA et gouvernance des données | Réutilisation de trois registres : contexte, champs modifiables et cycle de vie des tables. L’IA génère d’abord des propositions, qui ne sont inscrites qu’après confirmation de l’auteur. L’exécution continue d’utiliser les enregistrements existants du Harness. |
| Mondes et publications de produits | La sémantique des plugins est intégrée aux entrées du monde après confirmation de l’auteur ; les modifications ultérieures ne sont pas synchronisées automatiquement. Les règles de jeu de rôle sur table sont figées avec la version du produit via l’interface RulePack existante. Les anciennes publications et sessions conservent leur version d’origine. |
| Capacités externes | Client MCP, consultation et annulation des tâches, et passerelle stdio locale facultative. Aucun compte, paiement ni service de création en ligne n’est ajouté. |

## <span id="data-retention-and-recovery" class="project-doc-anchor" aria-hidden="true"></span><span id="conservation-et-recuperation-des-donnees" class="project-doc-anchor" aria-hidden="true"></span>Conservation et récupération des données {#数据保留与恢复}

La désactivation ou la désinstallation d’une extension préserve les données de création. Les sauvegardes d’une œuvre contiennent la configuration, les données, les contrats et les journaux d’opérations, mais **ne contiennent pas de paquets d’installation exécutables**. Après l’importation, les extensions sont désactivées par défaut et ne s’exécutent qu’après réinstallation de la version correspondante et confirmation. Les anciennes propositions de l’IA, les modifications de l’auteur et les résultats des outils sont conservés en lecture seule. Les droits d’écriture sur l’œuvre d’origine et le contrôle des tâches externes ne sont pas rétablis automatiquement.

L’identité de l’installation comprend la version exacte et l’empreinte SHA-256. Les versions des dépendances sont verrouillées, et un contenu dont les octets diffèrent ne peut pas écraser une installation de la même version. La migration écrit dans une nouvelle génération de données, qui ne prend le relais qu’après validation. En cas d’échec, les anciennes données sont conservées. La restauration conserve elle aussi les modifications les plus récentes au lieu de les écraser par un état antérieur. Si une extension est absente, l’œuvre et ses données sont conservées, mais les interactions propres à cette extension ne peuvent être rétablies qu’avec l’extension correspondante.

Le démarrage sécurisé ignore le chargement des extensions avant l’exécution. Pour y accéder, utilisez le « mode sans échec » de l’Atelier ou ajoutez `?safe-plugins=1` à l’URL de l’application, puis désactivez l’extension défectueuse. Il ne peut pas arrêter une boucle infinie déjà en cours sur le thread principal.

## <span id="current-limits" class="project-doc-anchor" aria-hidden="true"></span><span id="limites-actuelles" class="project-doc-anchor" aria-hidden="true"></span>Limites actuelles {#当前限制}

- Les extensions d’interface natives s’exécutent avec la même origine que l’hôte et sont considérées comme du code de confiance. Les déclarations de capacités constituent un contrat d’interface, **pas un bac à sable de sécurité protégeant contre le code malveillant**. N’installez que des extensions de sources fiables.
- Le SDK est encore en préversion de développement, sans engagement à ce stade sur la compatibilité à long terme entre versions majeures. Un espace de travail généraliste ne signifie pas que les composants internes de tous les modules spécialisés peuvent déjà être remplacés.
- Cette version n’inclut ni MCP Apps, ni sampling, ni roots, ni protocole standard d’extensions Worker, ni mises à jour automatiques en arrière-plan, ni comptes en ligne, ni paiements, ni évaluations, ni envoi de fichiers vers un serveur.
- Les tests de régression de l’IA et de HTTP reposent sur des simulations reproductibles et n’ont fait appel à aucun modèle payant de l’auteur. Leur réussite ne garantit ni la qualité des modèles réels ni la disponibilité des services externes.
- La durabilité de la mémoire à long terme, les performances sur différents appareils et la livraison sur Windows et Linux restent à vérifier.

## <span id="validation-and-evidence-limits" class="project-doc-anchor" aria-hidden="true"></span><span id="resultats-de-la-verification-et-limites-des-preuves" class="project-doc-anchor" aria-hidden="true"></span>Résultats de la vérification et limites des preuves {#验证结果与证据边界}

Les **résultats locaux du commit de développement `53c276f3`** ci-dessous sont ceux du compte rendu de livraison et des journaux correspondants. Les tests du module d’extension n’ont pas été relancés pour cette mise à jour de la base de connaissances, et ces résultats ne peuvent pas remplacer la validation finale à distance de la PR.

| Vérification | Résultats consignés |
| --- | --- |
| Intégration continue locale complète | 784 fichiers de test et 4 252 tests réussis ; les contrôles d’architecture, de registre, de documentation, de types, de compilation et de taille ont réussi. |
| Suite complète de tests de régression dans le navigateur | 230 réussis, 2 ignorés ; les cas de test CSP et PWA hors ligne ont réussi séparément dans la version de production. |
| Tests d’acceptation du plugin de production pour le commit final | 14 réussis, 1 ignoré ; ce jeu de données de test du produit, réservé au développement, a été validé avec la suite complète dans l’environnement de développement. |
| Processus de développement et de gestion des données | Création, vérification et empaquetage du SDK, ainsi que rejet des imports hors périmètre ; les tests de régression couvrent la composition des plugins, la restauration, l’isolation des imports et la migration de version. |
| Fonctionnalités externes | L’IA et HTTP ont été simulés ; un sous-processus local utilisant stdio a été vérifié sur macOS. |

Ces mesures proviennent d’une seule machine de développement : 2 séries d’échauffement et 12 séries de mesures, avec démarrages à froid alternés. Sans extensions, le temps médian avant disponibilité du DOM de la page d’accueil est passé de 463,7 à 470,6 ms (+1,49 %), et le premier affichage de contenu de 176 à 184 ms (+4,55 %) ; le moteur d’exécution de l’Atelier n’a pas été chargé. Avec le jeu d’extensions standard, la saisie du corps du texte a fourni 59 événements, avec un temps de réponse au 95e centile d’environ 16,3 ms. Aucune tâche du fil principal supérieure à 50 ms n’a été observée. Ces résultats ne garantissent pas les performances sur tous les appareils.

La prochaine étape consiste à vérifier l’installation, l’utilisation, la désactivation, la mise à niveau et la restauration à partir de données d’essais indépendants. Les retours serviront ensuite à améliorer l’atelier, les interfaces des modules spécialisés, le fonctionnement de longue durée et la validation multiplateforme, et à préciser la politique de compatibilité. Les PR et les résultats de déploiement font toujours foi pour les fusions dans la branche principale et la mise en ligne.

## <span id="pinned-references" class="project-doc-anchor" aria-hidden="true"></span><span id="documents-a-version-figee" class="project-doc-anchor" aria-hidden="true"></span>Documents à version figée {#固定版本资料}

- [PR #113 : code et état actuel des vérifications](https://github.com/yuanbw2025/storyforge/pull/113)
- [Commit de livraison 53c276f3](https://github.com/yuanbw2025/storyforge/commit/53c276f350e66e58a9e83fc3a3f7b4826b5632d7)
- [Guide de développement des extensions](https://github.com/yuanbw2025/storyforge/blob/53c276f350e66e58a9e83fc3a3f7b4826b5632d7/docs/guides/PLUGIN-DEVELOPMENT.md)
- [Extensions et Atelier : feuille de route de la phase 1](https://github.com/yuanbw2025/storyforge/blob/53c276f350e66e58a9e83fc3a3f7b4826b5632d7/docs/roadmap/PLUGIN-WORKSHOP-V1.md)

À lire ensuite : [Notes de développement en attente d’intégration](/fr/updates/development-status) · [Journal des modifications](/fr/updates/changelog) · [Sauvegarde et restauration](/fr/guides/backup-restore).
