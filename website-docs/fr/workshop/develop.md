---
title: Développer votre premier plugin
lastVerified: 2026-10-09
---
<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="build-your-first-plugin" class="project-doc-anchor" aria-hidden="true"></span><span id="developper-votre-premier-plugin" class="project-doc-anchor" aria-hidden="true"></span>Développer votre premier plugin {#开发第一个插件}

Objectif : créez une « Note de vérification des chapitres » autonome qui enregistre la liste des révisions de l’œuvre en cours pour qu’elle reste consultable après une actualisation ou une réinstallation. Cet exemple vous permet d’apprendre le processus de livraison de bout en bout ; vous pourrez ensuite le remplacer par n’importe quel besoin pris en charge.

Versions actuelles : API 1 et SDK 0.1. Lisez d’abord le [périmètre des fonctionnalités](/fr/workshop/). Pour l’ensemble des champs et le cycle de vie, le [contrat technique](https://github.com/yuanbw2025/storyforge/blob/main/docs/guides/PLUGIN-DEVELOPMENT.md) et le fichier local `tools/plugin-sdk/index.d.ts` font foi. Le SDK n’est pas encore publié sur npm ; n’exécutez pas `npm install @storyforge/plugin-sdk` en espérant y trouver un paquet officiel.

## <span id="_1-prepare-the-environment" class="project-doc-anchor" aria-hidden="true"></span><span id="_1-preparer-l-environnement-de-developpement" class="project-doc-anchor" aria-hidden="true"></span>1 Préparer l’environnement de développement {#_1-准备开发环境}

Vous avez besoin de Git, de Node.js 24 et de npm, ainsi que d’un éditeur de code ou d’une IA de programmation capable de modifier des fichiers. Une IA qui peut seulement discuter et ne peut pas exécuter de commandes peut vous aider à écrire du code, mais elle ne peut ni créer le paquet ni valider l’installation à votre place.

Récupérez l’état actuel de la branche principale dans un nouveau répertoire. Dans un dépôt existant, n’écrasez pas les modifications non enregistrées et ne forcez pas de changement de branche qui les ferait perdre :

```sh
git clone --branch main --single-branch https://github.com/yuanbw2025/storyforge.git storyforge-plugin-dev
cd storyforge-plugin-dev
npm ci
```

Cette opération clone la branche principale. Les fonctionnalités de l’Atelier sont toujours en préversion de développement. Après avoir récupéré le code, notez le résultat de `git rev-parse HEAD` pour que l’application hôte, le SDK et le pack de documentation concordent. Ne mélangez pas les types et les implémentations de versions différentes.

## <span id="_2-create-independent-source" class="project-doc-anchor" aria-hidden="true"></span><span id="_2-creer-son-propre-repertoire-de-code-source" class="project-doc-anchor" aria-hidden="true"></span>2 Créer son propre répertoire de code source {#_2-创建自己的源码目录}

Exécutez la commande à la racine du dépôt StoryForge :

```sh
node tools/plugin-sdk/cli.mjs create ../chapter-checklist
```

Le nouveau répertoire ne doit pas déjà exister. Il contient `manifest.json`, `src/index.tsx` et `package.json` pour le développement. La CLI utilisera les types et les outils de compilation déjà installés dans le dépôt de StoryForge ; l’exemple minimal ne nécessite pas de réinstaller les dépendances dans le répertoire de l’extension. Le code source de l’extension est conservé séparément du dépôt hôte et peut avoir son propre dépôt Git.

## <span id="_3-change-identity-and-ui" class="project-doc-anchor" aria-hidden="true"></span><span id="_3-modifier-l-identite-et-l-interface" class="project-doc-anchor" aria-hidden="true"></span>3 Modifier l’identité et l’interface {#_3-修改身份和界面}

Ouvrez le fichier `manifest.json` du nouveau module d’extension, **laissez les autres champs du modèle inchangés** et modifiez les valeurs suivantes :

```json
{
  "id": "yourname.chapter-checklist",
  "version": "0.1.0",
  "name": "Mémo de vérification des chapitres",
  "description": "Enregistrer une liste de contrôle pour la révision des chapitres de l’œuvre en cours",
  "author": "Votre signature",
  "license": "MIT"
}
```

L’extrait ci-dessus présente les champs à modifier, pas le manifeste complet. Remplacez `yourname` par votre propre espace de noms en lettres anglaises minuscules. Pour `license`, choisissez une licence que vous avez le droit d’utiliser et sous laquelle vous êtes disposé à publier. Après la première publication, conservez le même identifiant de module d’extension et modifiez le numéro de version lors des mises à niveau.

Remplacez `views[0].title` par « Note de vérification du chapitre ». Dans `src/index.tsx`, modifiez le titre du panneau, sa description et le texte indicatif. Conservez la lecture, l’enregistrement, les messages d’erreur et la gestion de `expectedRevision` du modèle, puis finalisez d’abord une version installable. Le champ à enregistrer reste `text` dans le schéma `note` ; inutile de modifier la structure des données pour changer les libellés.

**Effet** : Dans l’espace de travail du module complémentaire, l’utilisateur voit votre titre et un champ de saisie pour la liste de vérification, qu’il enregistre dans l’œuvre en cours. Le module n’analyse ni ne modifie automatiquement le texte des chapitres. Pour lire davantage de contenu finalisé, vérifiez d’abord si le SDK fournit une interface à cet effet. Ne consultez pas la base de données interne sans autorisation.

## <span id="_4-check-and-package" class="project-doc-anchor" aria-hidden="true"></span><span id="_4-verifications-et-mise-en-paquet" class="project-doc-anchor" aria-hidden="true"></span>4 Vérifications et mise en paquet {#_4-检查与打包}

Revenez à la racine du dépôt StoryForge :

```sh
node tools/plugin-sdk/cli.mjs check ../chapter-checklist
node tools/plugin-sdk/cli.mjs pack ../chapter-checklist ../yourname.chapter-checklist-0.1.0.sfplugin
```

`check` vérifie le manifeste, le typage strict et le paquet final ; `pack` relance les vérifications et produit le paquet d’installation ainsi que sa somme de contrôle SHA-256. Un résultat positif signifie que les vérifications statiques ont réussi ; les interactions et l’exactitude des données doivent encore être vérifiées à l’étape suivante. Ne compressez pas manuellement les fichiers TypeScript pour ensuite changer l’extension de l’archive.

Le paquet contient une fabrique JavaScript autonome et des ressources, et partage l’instance React de l’application hôte. Importez uniquement des types depuis `@storyforge/plugin-sdk` ; n’importez pas directement les composants de l’hôte, ses magasins d’état, sa base de données ou son IA interne. Les imports depuis un CDN à l’exécution sont interdits. Placez les ressources dans `assets/` et accédez-y via `ctx.resources.url()`. Si vous avez besoin d’une bibliothèque tierce en JavaScript pur, installez et verrouillez la dépendance dans le répertoire du plugin, puis vérifiez qu’elle peut être intégrée au bundle et s’exécuter dans le navigateur. Ni npm ni Python ne sont exécutés lors de l’installation du plugin par l’utilisateur.

## <span id="_5-verify-in-an-isolated-work" class="project-doc-anchor" aria-hidden="true"></span><span id="_5-installation-et-validation-dans-une-œuvre-independante" class="project-doc-anchor" aria-hidden="true"></span>5 Installation et validation dans une œuvre indépendante {#_5-在独立作品安装验收}

Exécutez `npm run dev -- --host 127.0.0.1` dans le dépôt, puis ouvrez l’Atelier à l’adresse affichée dans le terminal. Créez une œuvre de test dans un nouveau profil de navigateur dédié aux essais, sans utiliser le projet réel sur lequel l’auteur travaille actuellement.

Suivez le [guide d’installation](/fr/workshop/install) pour importer le fichier `.sfplugin` généré, sélectionnez l’œuvre en cours et activez le module. Vérifiez au minimum les points suivants :

- Saisissez « Étoffer la motivation au chapitre 3 », enregistrez, puis actualisez. Le contenu est toujours là et l’entrée n’est pas visible dans une autre œuvre.
- Désactivez, puis réactivez. Le contenu est toujours là. Désinstallez, réinstallez à partir du fichier d’origine, puis activez. Le contenu peut être lu.
- Exportez une sauvegarde complète, puis importez-la dans un environnement de test distinct. Vérifiez que la désactivation est le réglage par défaut et que le contenu peut être lu après la réinstallation.
- En cas de modification simultanée dans deux onglets, l’enregistrement d’une version obsolète doit signaler un conflit et non écraser le contenu sans avertissement.
- L’utilisation est possible sur un écran étroit ; les erreurs sont visibles ; le démarrage sécurisé permet de passer outre le chargement.

Après avoir modifié le code, incrémentez la version du paquet et reconstruisez-le, puis testez-le en changeant explicitement de version. Si vous modifiez le schéma, vous devez mettre en œuvre et vérifier une migration ; ne contournez pas un échec de mise à niveau en effaçant les données du navigateur. Consignez ce qui a effectivement réussi, échoué ou n’a pas été vérifié, puis [publiez](/fr/workshop/publish).

## <span id="_6-extend-the-feature" class="project-doc-anchor" aria-hidden="true"></span><span id="_6-etendez-vos-fonctionnalites" class="project-doc-anchor" aria-hidden="true"></span>6 Étendez vos fonctionnalités {#_6-扩展你的功能}

| Besoin | Interfaces et règles |
| --- | --- |
| Données propres et interfaces complexes | `ui` + `data` : le manifeste déclare les vues et les schémas ; les mises à jour incluent la révision lue |
| Chronologie du monde ou progression du récit | `domain.history`, emplacements `history` ou `story-timeline` ; un seul remplacement par cible |
| Propositions structurées de l’IA | `aiTasks` + `ai.propose` : seul le contexte enregistré est autorisé ; l’auteur lance et confirme |
| Réutilisation de fonctionnalités entre extensions | `provides` ou `consumes` + `services` : versions exactes des dépendances et même enregistrement de rattachement |
| Entrées du monde et règles de jeu de rôle sur table | `worldSemantics` ou `rulePacks` : adoption explicite pour les premières et gel à la publication pour les secondes |
| Services externes | `network` ou `connectors` : déclarer les origines et les outils, puis expliquer l’utilisation du réseau, les coûts et l’environnement d’exécution |

La version du format du manifeste, la version du SDK, celle du plug-in et celle du schéma des enregistrements ont chacune un rôle distinct et ne doivent pas être confondues. Les paquets sont limités à 16 MiB compressés, 32 MiB décompressés et 256 fichiers ; les données structurées utilisent un sous-ensemble borné du schéma. Pour connaître les règles exactes et les signatures des interfaces, consultez au besoin les conventions techniques et les fichiers de types. Ne laissez pas l’IA supposer l’existence de méthodes qui n’existent pas.
