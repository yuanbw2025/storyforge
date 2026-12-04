---
title: Publier et maintenir des extensions
lastVerified: 2026-10-09
---
<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="publish-and-maintain-plugins" class="project-doc-anchor" aria-hidden="true"></span><span id="publier-et-maintenir-des-extensions" class="project-doc-anchor" aria-hidden="true"></span>Publier et maintenir des extensions {#发布与维护插件}

L’Atelier ne propose actuellement ni dépôt de fichiers après connexion, ni paiement, ni notation, ni modération automatique. Vous pouvez partager les fichiers d’installation, tenir votre propre catalogue statique ou demander un référencement officiel. Le dépôt de code source, le paquet d’installation et le catalogue de l’Atelier sont trois choses distinctes : le code source sert à la maintenance, `.sfplugin` à l’installation, et le JSON du catalogue à la découverte et au téléchargement.

## <span id="prepare-a-release" class="project-doc-anchor" aria-hidden="true"></span><span id="preparatifs-avant-publication" class="project-doc-anchor" aria-hidden="true"></span>Préparatifs avant publication {#发布前准备}

Veuillez préparer le paquet d’installation et sa somme de contrôle SHA-256, l’identifiant et la version du plugin, les API et SDK pris en charge ainsi que le commit de l’application hôte utilisé pour les tests, le nom de l’auteur et la licence, la liste exacte des dépendances, le mode d’emploi et les captures d’écran, l’emplacement du code source, les notes de mise à jour et la procédure de signalement des problèmes. Précisez si un modèle, un accès réseau, une clé ou un programme local est nécessaire, où les données sont stockées et ce qui reste après la désinstallation.

Vérifiez l’installation autonome, l’actualisation, l’isolation entre les œuvres, la désactivation puis la réactivation, la désinstallation puis la réinstallation, la sauvegarde et la restauration, la mise à niveau et la récupération après échec. Vérifiez séparément les cas impliquant des dépendances, un remplacement, l’IA ou des services externes. Les éléments de publication ne doivent contenir ni manuscrits, ni clés d’API, ni chemins absolus locaux, ni sauvegardes de test privées.

## <span id="route-one-share-the-package" class="project-doc-anchor" aria-hidden="true"></span><span id="option-1-partager-le-fichier-d-installation" class="project-doc-anchor" aria-hidden="true"></span>Option 1 : partager le fichier d’installation {#路径一-分享安装文件}

1. Suivez le [tutoriel de développement](/fr/workshop/develop) pour générer un fichier `.sfplugin` et conservez l’empreinte produite par `pack`.
2. Hébergez le paquet d’installation à votre propre adresse de téléchargement ou envoyez-le aux utilisateurs par le canal de votre choix, avec les instructions et l’empreinte.
3. Les utilisateurs téléchargent le fichier d’origine, choisissent **Installer depuis un fichier** dans l’Atelier, sélectionnent une œuvre ou un monde et activent le plugin. S’il existe des dépendances, fournissez également leurs versions exactes.

Cette méthode ne dépend pas d’un serveur d’annuaire. Vous pouvez joindre une archive ZIP du code source, à condition d’indiquer « Pour le développement ; ne peut pas être installé directement ». SHA-256 sert à vérifier l’intégrité des fichiers ; ce n’est ni une signature attestant l’identité de l’auteur ni une preuve d’audit de sécurité.

## <span id="route-two-maintain-a-community-catalog" class="project-doc-anchor" aria-hidden="true"></span><span id="option-2-tenir-a-jour-l-annuaire-de-la-communaute" class="project-doc-anchor" aria-hidden="true"></span>Option 2 : tenir à jour l’annuaire de la communauté {#路径二-维护社区目录}

Placez `catalog.json` et les fichiers des paquets à une adresse HTTPS statique que vous contrôlez, par exemple :

```text
catalog.json
packages/yourname.chapter-checklist-0.1.0.sfplugin
```

Voici le modèle de catalogue. Remplacez l’ID, la version et les autres valeurs par les valeurs réelles du manifeste du paquet d’installation, puis remplacez `digest` par l’empreinte de 64 caractères hexadécimaux en minuscules produite lors de la création du paquet. Les chaînes de substitution ne peuvent pas être utilisées pour l’installation.

```json
{
  "format": 1,
  "name": "Mon catalogue d’extensions",
  "entries": [{
    "id": "yourname.chapter-checklist",
    "version": "0.1.0",
    "name": "Note de suivi des révisions de chapitre",
    "description": "Enregistrer une liste des révisions à apporter aux chapitres de l’œuvre en cours",
    "author": "Votre nom d’auteur",
    "kind": "feature",
    "owner": "work",
    "url": "packages/yourname.chapter-checklist-0.1.0.sfplugin",
    "digest": "Remplacez par l’empreinte SHA256 réelle de 64 caractères",
    "dependencies": {}
  }]
}
```

Toutes les dépendances, dans leurs versions exactes, doivent figurer dans le même catalogue. Les URL des paquets peuvent être relatives à l’adresse du catalogue. Elles doivent renvoyer directement les octets du fichier, et non une page de connexion ni une redirection vers le téléchargement. Les serveurs du catalogue et des paquets d’installation doivent autoriser les lectures interorigines depuis le site StoryForge (CORS). Un catalogue de même origine que l’application locale peut utiliser l’adresse HTTP actuelle ; les catalogues externes exigent HTTPS.

Dans votre navigateur, ouvrez « Ajouter un catalogue communautaire » dans l’Atelier, saisissez l’URL complète du JSON du catalogue, puis cliquez sur **Lire le catalogue**. Terminez le téléchargement, installez les dépendances et vérifiez l’activation. Le fait de pouvoir ouvrir la page dans un nouvel onglet ne garantit pas que la lecture depuis une autre origine fonctionne. Le catalogue entier ne doit dépasser ni 1 Mo ni 1 000 entrées. Consultez les règles de développement pour connaître les limites de taille des paquets.

## <span id="route-three-request-official-listing" class="project-doc-anchor" aria-hidden="true"></span><span id="voie-3-demander-l-inclusion-officielle" class="project-doc-anchor" aria-hidden="true"></span>Voie 3 : Demander l'inclusion officielle {#路径三-申请官方收录}

Ouvrez une PR dans le [dépôt StoryForge](https://github.com/yuanbw2025/storyforge) en ciblant `main`. Vérifiez d’abord que l’hôte inclut la [PR #113](https://github.com/yuanbw2025/storyforge/pull/113), puis indiquez le commit de l’hôte et les versions de l’API et du SDK réellement testés.

Ajoutez des métadonnées exactes à `entries` dans `public/workshop/catalog.json`, sans modifier les entrées existantes. Il est recommandé de pointer vers un fichier immuable que vous contrôlez, accessible en HTTPS, et de joindre le code source, la licence, des captures d’écran, la version effectivement testée, les dépendances, les capacités réseau et les comptes rendus de migration et de recette. Une PR n’est qu’une demande d’inclusion. L’équipe de maintenance décide de la suite après avoir vérifié l’autorisation de l’auteur, les fonctionnalités, les données et les conditions de distribution. Aucune publication automatique n’est garantie.

La reconstruction des exemples officiels conserve les entrées du catalogue communautaire. L’équipe de maintenance doit tout de même vérifier les différences dans le catalogue, la disponibilité des dépendances et les adresses immuables des paquets. Le générateur ne remplace ni l’évaluation de la fiabilité ni l’examen du contenu.

Si vous ne savez pas comment soumettre une PR, vous pouvez d’abord passer par [Suggestions de fonctionnalités](/fr/feedback/feature) pour expliquer à quoi sert le plugin, communiquer son code source et son lien de téléchargement, puis demander l’aide de l’équipe de maintenance. Ne communiquez ni clés ni brouillons privés dans les retours publics.

## <span id="release-an-update" class="project-doc-anchor" aria-hidden="true"></span><span id="publier-une-nouvelle-version" class="project-doc-anchor" aria-hidden="true"></span>Publier une nouvelle version {#发布新版本}

Conserver le même ID et incrémenter la version `x.y.z`. Une fois une version publiée, les octets de ses fichiers doivent rester inchangés. Même si seul le texte change, publier une nouvelle version avec une nouvelle empreinte et conserver l’ancien paquet pour permettre la restauration des œuvres plus anciennes.

Toute modification de la structure des données exige d’incrémenter la version du schéma et de mettre en œuvre une migration portant uniquement sur les données. Fournissez les journaux de réussite, d’échec et de récupération lors du passage des anciennes données aux nouvelles. La définition ne doit pas changer sans avertissement sous une même version du schéma. Lors de la mise à jour des dépendances, fixez leurs versions exactes et vérifiez que les paquets du lot fonctionnent ensemble. L’Atelier n’effectue pas de mises à jour automatiques en arrière-plan, n’exécute pas automatiquement les migrations et n’active pas automatiquement les nouvelles versions.

Expliquez l’ordre à suivre : désactiver le composant consommateur, changer de version du fournisseur, puis réinstaller le consommateur compatible. Ne demandez pas aux utilisateurs de supprimer la base de données du navigateur pour effectuer la mise à niveau. En cas de publication défectueuse, annoncez les versions touchées et la procédure de récupération, préservez les données des auteurs et ne masquez pas le problème en remplaçant les fichiers sous le même numéro de version.
