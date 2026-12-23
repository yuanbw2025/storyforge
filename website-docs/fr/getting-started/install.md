<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="install-and-launch" class="project-doc-anchor" aria-hidden="true"></span><span id="installation-et-lancement" class="project-doc-anchor" aria-hidden="true"></span>Installation et lancement {#安装与启动}

## <span id="changer-la-langue-de-l-application" class="project-doc-anchor" aria-hidden="true"></span>Changer la langue de l’application {#切换应用语言}

La branche main actuelle propose 简体中文, English, Français, Deutsch, Italiano et Español. Choisissez une langue en bas de la barre latérale d’accueil ou dans Paramètres généraux → Langue → Langue de l’application. Sur mobile, ouvrez d’abord le menu d’accueil. Vérifiez les boutons et messages ; le choix est conservé après actualisation. À la première ouverture, la langue du navigateur est utilisée, ou l’anglais si elle n’est pas prise en charge.

![Sélection du français comme langue de l’application dans les paramètres](/images/tutorials/fr/settings/language-settings.png)

Le changement ne traduit pas vos manuscrits, titres, modèles personnalisés ni réponses déjà reçues. Une tâche segmentée en cours conserve la langue figée au démarrage. Pour utiliser une autre langue, traitez d’abord la tâche initiale, puis lancez explicitement une nouvelle tâche. Les jeux fournis et leurs pages dédiées conservent leurs langues. Le menu supérieur de la documentation donne accès aux six versions.

## <span id="version-de-base-de-donnees-incompatible-au-demarrage" class="project-doc-anchor" aria-hidden="true"></span>Version de base de données incompatible au démarrage {#启动时提示数据库版本不兼容}

Conservez l’erreur et l’environnement d’origine. Ne videz pas la base, ne supprimez pas les données et ne changez pas sans cesse de port. Si les données viennent d’une version plus récente, utilisez une version compatible à l’adresse ou dans le répertoire utilisateur d’origine ; gardez les sauvegardes originales. Après correction, rechargez depuis la page d’erreur. En cas d’échec, signalez la version et le diagnostic. Le correctif limite la version d’ouverture sans migration ; voir la [compatibilité](/fr/updates/compatibility).

## <span id="connecter-un-agent-local-apres-le-demarrage-depuis-le-code-source" class="project-doc-anchor" aria-hidden="true"></span>Connecter un agent local après le démarrage depuis le code source {#源码启动后连接本地agent}

La branche principale intègre désormais StoryForge MCP. Après le démarrage, ouvrez « Paramètres généraux → StoryForge MCP », choisissez le périmètre et copiez la configuration du client. Gardez la fenêtre d’autorisation en ligne. La connexion seule ne lance aucune tâche du modèle. Suivez le [guide pratique MCP](/fr/guides/local-agent-mcp) et consultez les [notes de compatibilité](/fr/updates/compatibility) pour connaître les fonctions incluses dans le paquet de la version publiée.

## <span id="choose-a-run-method-before-downloading" class="project-doc-anchor" aria-hidden="true"></span><span id="choisissez-un-mode-d-execution-avant-de-telecharger" class="project-doc-anchor" aria-hidden="true"></span>Choisissez un mode d’exécution avant de télécharger {#下载前先选一种运行方式}

- **Vous voulez simplement utiliser l’application :** Choisissez l’installateur ou le ZIP portable adapté à votre appareil. Décompressez entièrement le paquet portable, puis lancez le fichier de démarrage qu’il contient. N’exécutez pas les commandes d’installation depuis les sources.
- **Vous voulez effectuer les mises à jour avec Git ou participer au développement :** Suivez la procédure à partir du code source ci-dessous et préparez Node.js 24. Le ZIP `Source code` contient lui aussi du code source ; ce n’est pas un paquet portable avec un environnement d’exécution intégré.
- **Vous voulez simplement voir l’interface :** Utilisez la page de démonstration ci-dessous. Avant de commencer un véritable projet de création, vérifiez les fonctionnalités disponibles et l’emplacement de sauvegarde des données.

Après avoir téléchargé le fichier depuis la page officielle de publication, utilisez `SHA256SUMS.txt` pour vérifier son nom et sa somme de contrôle. Sous Windows, vous pouvez utiliser `Get-FileHash "fichier-telecharge" -Algorithm SHA256` ; sous macOS, utilisez `shasum -a 256 "fichier-telecharge"` ; sous Linux, utilisez `sha256sum "fichier-telecharge"`. Ne comparez que les fichiers de même nom. Si les sommes de contrôle ne correspondent pas, conservez la trace du téléchargement et revérifiez la provenance du fichier. Ne poursuivez pas l’installation.

**Démarrage de la version portable.** Décompressez toute l’archive et ouvrez `README.fr.txt` à la racine. Les paquets en six langues proposent aussi `README.txt` (chinois), `README.en.txt`, `README.de.txt`, `README.it.txt` et `README.es.txt`. Suivez les instructions dans votre langue et gardez la fenêtre du serveur ouverte. Si seul un échec de chargement s’affiche, consultez le [dépannage](/fr/guides/troubleshooting).

## <span id="update-an-existing-git-checkout" class="project-doc-anchor" aria-hidden="true"></span><span id="comment-mettre-a-jour-le-code-source-existant-dans-git" class="project-doc-anchor" aria-hidden="true"></span>Comment mettre à jour le code source existant dans Git {#已有-git-源码怎样更新}

Enregistrez d’abord votre œuvre et exportez une sauvegarde complète, puis exécutez `git status --short --branch` dans le répertoire du code source. Si vous avez des modifications locales ou des branches que vous avez créées, conservez-les et demandez à votre agent local de vérifier les différences au lieu de les écraser. Si l’arbre de travail est propre et suit la bonne branche distante, exécutez d’abord `git fetch --all --prune`, puis effectuez la mise à jour avec `git pull --ff-only`. Si l’avance rapide est refusée, arrêtez-vous et examinez les différences entre les branches ; ne faites ni reset ni push forcé pour faire disparaître l’avertissement. Si les dépendances ont changé, exécutez `npm ci`, puis relancez l’application à la même adresse.

Conservez les données de l’application même lors d’une mise à niveau avec un programme d’installation. Si vous passez du navigateur à l’application cliente, exportez d’abord vos œuvres, puis importez-les. Utiliser le même compte ne les transfère pas automatiquement.


## <span id="email-login-in-new-clients" class="project-doc-anchor" aria-hidden="true"></span><span id="connexion-par-e-mail-dans-le-nouveau-client" class="project-doc-anchor" aria-hidden="true"></span>Connexion par e-mail dans le nouveau client {#新版客户端邮箱登录}

À la première utilisation de la nouvelle version du code source ou d’un programme d’installation qui inclut cette fonctionnalité, vous devez vous connecter à l’aide d’un code de vérification envoyé par e-mail. Vous pouvez utiliser un compte communautaire existant ; la première vérification d’une nouvelle adresse e-mail vaut inscription. Les téléchargements et le clonage Git restent publics, et les anciens programmes d’installation restent inchangés.

1. Ouvrez l’application, saisissez votre adresse e-mail et cliquez sur « Envoyer le code de vérification ».
2. Sur la même page, saisissez le code du dernier e-mail et cliquez sur « Vérifier et continuer ». Si vous ne recevez pas l’e-mail, vérifiez le dossier des indésirables et attendez la fin du compte à rebours avant de demander un nouvel envoi.
3. Vous resterez connecté sur cet appareil et pourrez continuer à créer hors ligne. Une nouvelle vérification sera nécessaire après une longue période hors ligne, si vous vous déconnectez ou si la session de votre compte est révoquée.

Dans les paramètres, « Compte StoryForge » permet de changer de compte ou de se déconnecter. Le compte ne synchronise pas automatiquement les œuvres locales avec les autres appareils. Changer de compte n’isole ni ne supprime les œuvres déjà présentes sur cet appareil. Si vous partagez un appareil, utilisez des comptes système distincts. Si la connexion échoue, choisissez « Ouvrir d’abord les œuvres locales existantes » pour accéder à votre espace de travail et continuer à enregistrer et à exporter. N’effacez pas les données de l’application pour résoudre les problèmes de connexion.


## <span id="partager-la-connexion-locale-entre-les-ports-du-code-source-et-le-bureau" class="project-doc-anchor" aria-hidden="true"></span>Partager la connexion locale entre les ports du code source et le bureau {#源码多端口与桌面共用本机登录}

Le service de code source, le package portable et le service local du bureau intégrant cette correction principale peuvent partager la cache de compte de l'**utilisateur du système d'exploitation actuel**. Les connexions existantes sont restaurées après un redémarrage normal du service ; changer de branche ou de port ne nécessite pas de nouvelle authentification. Les pages web hébergées classiques et Android utilisent toujours le stockage de connexion original.

- Le partage de compte ne signifie pas le partage d'œuvres : les bibliothèques d'œuvres et les paramètres du modèle sur les adresses et ports du navigateur restent indépendants. Exporter avant de migrer ; ne pas compter sur le changement de port pour récupérer les œuvres.
- La sortie enregistre l'état de fermeture ; les fenêtres anciennes ne peuvent pas restaurer les identifiants expirés ; les autres fenêtres rafraîchissent l'identité lors du retour au premier plan. Utilisez des utilisateurs système distincts pour les ordinateurs partagés.
- Le bouton « Envoyer le code » de la page de connexion indique les états d'envoi, de refroidissement et de validité fournis par le service. Après le rafraîchissement de l'onglet, vous pouvez continuer à saisir le code de la demande originale ; le code lui-même n'est pas conservé. La vitesse d'arrivée du e-mail dépend toujours du service de messagerie réel.
- En cas d'échec d'écriture du cache du compte, l'erreur est conservée. Vérifier d'abord l'état du stockage local ; ne pas supprimer les œuvres ni demander le code de vérification à plusieurs reprises pour le dépannage.

Voir les PR [#939](https://github.com/yuanbw2025/storyforge/pull/939), [#940](https://github.com/yuanbw2025/storyforge/pull/940) et [#956](https://github.com/yuanbw2025/storyforge/pull/956) pour l'implémentation et les corrections ultérieures de récupération.

## <span id="current-stable-version-v4-0-12" class="project-doc-anchor" aria-hidden="true"></span><span id="version-stable-actuelle-v4-0-12" class="project-doc-anchor" aria-hidden="true"></span>Version stable actuelle : v4.0.12 {#当前稳定版-v4-0-12}

Téléchargez la [v4.0.12](https://github.com/yuanbw2025/storyforge/releases/tag/v4.0.12) et vérifiez-la à l’aide de `SHA256SUMS.txt`. Sous Arch x86_64, utilisez `sudo pacman -U StoryForge-4.0.12-arch-x64.pkg.tar.zst` ; sous les autres distributions Linux, vous pouvez utiliser le ZIP portable. Avant la mise à niveau, enregistrez vos modifications et exportez une sauvegarde complète. Conservez le répertoire utilisateur lorsque vous remplacez l’application. Pour en savoir plus, consultez la page [Compatibilité des versions](/fr/updates/compatibility).

<details>
<summary>Premières instructions d’installation (archives)</summary>

## <span id="november-21-released-v4-0-8-and-arch-desktop-package" class="project-doc-anchor" aria-hidden="true"></span><span id="_21-novembre-version-stable-v4-0-8-et-paquet-de-bureau-pour-arch" class="project-doc-anchor" aria-hidden="true"></span>21 novembre : version stable v4.0.8 et paquet de bureau pour Arch {#_11月21日-正式-v4-0-8-与-arch-桌面包}

[v4.0.8](https://github.com/yuanbw2025/storyforge/releases/tag/v4.0.8) est officiellement disponible et ajoute le paquet de bureau `StoryForge-4.0.8-arch-x64.pkg.tar.zst` pour Arch Linux x86_64. Après avoir téléchargé et vérifié `SHA256SUMS.txt`, exécutez `sudo pacman -U StoryForge-4.0.8-arch-x64.pkg.tar.zst` sous Arch et confirmez l’installation lorsque le système vous le demande. Sur les autres distributions Linux, vous pouvez continuer à utiliser le ZIP portable. Le lanceur et l’icône inclus dans le paquet, ainsi que le téléchargement des mises à jour depuis l’application, conservent leurs points d’accès habituels. Comme il s’agit de la première version pour Arch, aucune conclusion n’a encore été tirée sur la mise à niveau par-dessus une version antérieure. Toutes les configurations Wayland ou GPU n’ont pas été validées.

La version Windows, les deux versions Mac, la version Android et les paquets portables pour les quatre plateformes se trouvent sur la même page officielle. Avant la mise à niveau, enregistrez votre travail et exportez une sauvegarde complète, puis installez la nouvelle version par-dessus l’ancienne en conservant le répertoire utilisateur. v4.0.9 est encore à l’état de brouillon ; les prochaines fonctionnalités du client, comme le suivi des retours, attendent une publication officielle. Pour les dates et le code source figé, consultez les [notes de compatibilité](/fr/updates/compatibility).

## <span id="november-19-mainline-startup-and-arch-preparation" class="project-doc-anchor" aria-hidden="true"></span><span id="_19-novembre-comportement-de-l-installation-depuis-la-branche-principale-et-preparation-pour-arch" class="project-doc-anchor" aria-hidden="true"></span>19 novembre : comportement de l’installation depuis la branche principale et préparation pour Arch {#_11月19日-主干安装行为与-arch-准备}

Sur la branche principale, les conditions d’utilisation figurent en bas des Paramètres. Elles sont repliées par défaut et consultables hors ligne. Il n’est plus obligatoire de cocher une case au premier lancement, et la consultation des conditions n’active pas automatiquement l’envoi de rapports. Les cartes de thème et les titres des Paramètres sont plus compacts. Le parcours du premier lancement de la version v4.0.7 déjà publiée reste celui de cette version. D’après #467/#468.

Le paquet de bureau `.pkg.tar.zst` pour Arch Linux x86_64 et la vérification de son installation et de ses mises à jour avec pacman sont en préparation pour la v4.0.8. Le paquet n’est pas encore officiellement publié ; pour la v4.0.7 sous Linux, choisissez toujours le ZIP portable. Ne déduisez pas la disponibilité des paquets à télécharger à partir des ébauches de versions. Consultez la page [Compatibilité des versions](/fr/updates/compatibility). D’après #476.


</details>

Choisissez un programme d’installation du client ou un ZIP portable sur la [page de téléchargement de la dernière version](https://github.com/yuanbw2025/storyforge/releases/latest). Sur Windows et Mac, vous pouvez installer le client de bureau. Sur Android, utilisez l’APK. Un paquet de bureau est disponible pour Arch x86_64 ; pour les autres distributions Linux, utilisez le ZIP portable. Le paquet portable contient son propre environnement d’exécution et les ressources multimédias intégrées. Il n’est donc pas nécessaire d’installer au préalable un environnement de développement.

## <span id="windows-android-clients-in-development" class="project-doc-anchor" aria-hidden="true"></span>Clients pour Windows, macOS et Android {#开发中的-windows-android-客户端}

La version [v4.0.12](https://github.com/yuanbw2025/storyforge/releases/tag/v4.0.12) est officiellement disponible, avec des programmes d’installation pour ordinateur, un paquet pour Arch, un APK Android et des ZIP portables pour quatre plateformes. La publication sur iOS est reportée pour cette version. Avant la mise à niveau, enregistrez vos modifications et exportez une sauvegarde complète. Pour en savoir plus, consultez la page [Compatibilité des versions](/fr/updates/compatibility).

| Appareil | Fichier à télécharger | Installation |
|---|---|---|
| Windows x64 | `StoryForge-4.0.12-windows-x64-setup.exe` | Lancez le programme d’installation |
| Mac avec puce de série M | `StoryForge-4.0.12-macos-arm64.dmg` | Faites glisser StoryForge dans « Applications » |
| Mac avec puce Intel | `StoryForge-4.0.12-macos-x64.dmg` | Faites glisser StoryForge dans « Applications » |
| Android | `StoryForge-4.0.12-android.apk` | Autorisez l’installation d’applications depuis cette source de téléchargement, puis confirmez l’installation |

Le programme d’installation Windows n’a pas encore de certificat d’éditeur. La version macOS est signée localement et n’a pas encore été notariée par Apple. Le système peut vous demander d’autoriser explicitement son ouverture. Vérifiez d’abord la source de distribution officielle et la somme de contrôle. Ne désactivez pas les protections de sécurité à l’échelle du système.

Le contrat d’utilisation se trouve en bas des Paramètres. Dépliez-le pour le lire hors ligne. La consultation du contrat n’active pas automatiquement l’envoi de rapports. Pour signaler un bug ou suggérer une fonctionnalité, accédez à « Paramètres généraux → Problèmes et suggestions ».

Le client recherche les mises à jour après son démarrage. Les Paramètres proposent aussi « Rechercher les mises à jour », « Télécharger la mise à jour » et « Installer la mise à jour ». Enregistrez vos modifications et terminez les tâches de génération avant l’installation. Sous Windows, lancez le programme d’installation. Sous Android, confirmez l’installation à l’invite du système. Sous macOS, ouvrez le DMG téléchargé et vérifié, puis remplacez l’ancienne version dans le dossier Applications. Si la recherche ou le téléchargement échoue, vous pouvez continuer à utiliser la version actuelle.

La première fois que vous passez du navigateur à l’application, exportez d’abord le JSON complet, puis importez-le explicitement dans l’application. Le navigateur et l’application enregistrent les œuvres séparément, et les appareils ne se synchronisent pas automatiquement. Conservez une sauvegarde avant la mise à niveau et installez la mise à jour par-dessus la version existante, sans désinstaller l’application ni effacer ses données. Sous Android, les services de modèles doivent utiliser HTTPS. Vous ne pouvez pas utiliser la connexion locale à Codex de votre ordinateur ni les sauvegardes par dossier. Pour les générations longues, gardez l’application au premier plan. Les limites de compatibilité actuelles s’appliquent toujours à l’interface mobile et à l’accès dédié à l’exportation.

## <span id="portable-packages-no-node-js-installation" class="project-doc-anchor" aria-hidden="true"></span><span id="paquet-portable-aucune-installation-de-node-js-requise" class="project-doc-anchor" aria-hidden="true"></span>Paquet portable : aucune installation de Node.js requise {#便携包-无需安装-node-js}

| Ordinateur | ZIP à choisir | Fichier de lancement après extraction |
|---|---|---|
| Windows 64 bits | `StoryForge-vX.Y.Z-windows-x64.zip` | Double-cliquez sur `Start-StoryForge.cmd` |
| Mac avec puce de la série M | `StoryForge-vX.Y.Z-macos-arm64.zip` | Double-cliquez sur `Start-StoryForge.command` |
| Mac avec puce Intel | `StoryForge-vX.Y.Z-macos-x64.zip` | Double-cliquez sur `Start-StoryForge.command` |
| Linux x64 | `StoryForge-vX.Y.Z-linux-x64.zip` | Exécutez `bash Start-StoryForge.sh` dans le dossier d’extraction |

1. Téléchargez le ZIP adapté à votre ordinateur et **décompressez d’abord le dossier entier**. Ne lancez pas l’application depuis l’archive.
2. Ouvrez le fichier de lancement correspondant. Le paquet contient déjà Node.js et l’interface compilée ; inutile d’exécuter `npm install`.
3. Le navigateur ouvrira `http://localhost:1111/storyforge/`. Si l’ouverture n’est pas automatique, rendez-vous à cette adresse.
4. Laissez la fenêtre de lancement ouverte et active pendant l’utilisation ; appuyez sur `Ctrl+C` pour quitter. Si le port est occupé, arrêtez d’abord l’ancien service. Le programme ne change pas automatiquement de port.

Si macOS empêche le lancement par double-clic, exécutez `bash Start-StoryForge.command` dans un terminal ouvert dans le dossier extrait. Sous macOS ou Linux, si l’outil d’extraction n’a pas conservé les droits d’exécution, exécutez d’abord `chmod +x runtime/node`. Le paquet portable n’est pas un programme d’installation système signé.

Depuis la page d’accueil, vous pouvez essayer les œuvres intégrées, comme « Port-Brume : les cloches de la marée perdue », sans API de modèle. Pour créer avec l’IA, [configurez votre propre service de modèles](/fr/getting-started/model-config). Le paquet local fournit un proxy de même origine pour les fournisseurs de modèles. Pour connecter un abonnement Codex, vous devez toujours installer séparément le CLI Codex et vous y connecter. La mise en paquet ne change pas le niveau de maturité du produit : les fonctionnalités en aperçu restent signalées comme telles.

Le fichier `SHA256SUMS.txt` de la page de publication permet de vérifier l’intégrité du ZIP téléchargé. Dans le paquet, `release.json` indique la version, le commit source, la plateforme et la somme de contrôle de Node.js.

## <span id="developers-or-other-architectures-run-the-source" class="project-doc-anchor" aria-hidden="true"></span><span id="pour-les-developpeurs-ou-les-autres-architectures-utiliser-le-code-source" class="project-doc-anchor" aria-hidden="true"></span>Pour les développeurs ou les autres architectures : utiliser le code source {#开发者或其他架构-使用源码}

Le tronc courant utilise **Node.js 24.15.0 ou une version de correctif 24.x supérieure ou égale** et npm. D'abord, exécutez `node --version` pour vérifier ; rencontrer la version majeure « 24 » avec un correctif obsolète peut toujours ne pas satisfaire les exigences de dépendance de construction. Après avoir mis à jour Node, rouvrez le terminal et exécutez `npm ci` dans le répertoire source :

```bash
git clone -c core.longpaths=true https://github.com/yuanbw2025/storyforge.git
cd storyforge
npm ci
npm run dev
```

Sous Windows, utilisez Git for Windows et choisissez un chemin de dossier plus court. La commande de clonage ci-dessus active les chemins longs pour ce dépôt avant le checkout. Si le message `Filename too long` ou une erreur fatale de checkout s’affiche, arrêtez-vous et ne lancez pas npm. Conservez le dossier incomplet et les modifications locales qu’il contient, puis clonez le dépôt dans un nouveau dossier pour éviter d’écraser des fichiers. `npm run dev` refuse désormais de démarrer Vite si des fichiers sources ou de configuration essentiels sont manquants ; cette vérification ne garantit pas l’intégrité de tous les fichiers. Consultez la [documentation de configuration du clonage Git](https://git-scm.com/docs/git-clone#Documentation/git-clone.txt--ckeyvalue).

Sans utiliser Git, vous pouvez aussi télécharger [la dernière archive ZIP du code source de main](https://github.com/yuanbw2025/storyforge/archive/refs/heads/main.zip), la décompresser, puis exécuter les mêmes commandes `npm ci` et `npm run dev`. Pour obtenir une version précise du code source, utilisez `Source code (zip)` sur la page des versions publiées.

L’adresse par défaut est également `http://localhost:1111/storyforge/`. Le ZIP du code source ne contient pas les dépendances ; leur installation nécessite une connexion Internet. Il s’agit d’un fichier distinct du ZIP portable ci-dessus.

## <span id="online-use-and-work-data" class="project-doc-anchor" aria-hidden="true"></span><span id="version-en-ligne-et-donnees-des-œuvres" class="project-doc-anchor" aria-hidden="true"></span>Version en ligne et données des œuvres {#在线版与作品数据}

L’[application en ligne](https://yuanbw.vercel.app/storyforge/) conserve actuellement une ancienne copie. Avant la mise à niveau, consultez la page de [compatibilité des versions](/fr/updates/compatibility) pour connaître les versions compilées vérifiées et les limites du transfert de données qui restent à valider. La [page de démonstration du projet sur le site officiel](https://storyforge-lab.com/storyforge/) désactive l’IA et les services externes. Elle permet de découvrir l’interface, mais ne remplace pas la version locale complète.

Avant la mise à niveau, exportez une [sauvegarde JSON complète](/fr/guides/backup-restore) depuis l’ancienne version. Vos œuvres sont stockées dans le navigateur actuel. Les données existantes restent accessibles dans le même navigateur, à la même adresse `http://localhost:1111`. Les données ne sont pas transférées automatiquement entre la version en ligne et la version locale, ni d’une adresse, d’un port ou d’un navigateur à l’autre. N’effacez pas les données du site pour effectuer la mise à niveau. L’exportation du texte principal ne remplace pas une sauvegarde complète.

Lors de la lecture ou de l’écriture dans des dossiers locaux, certaines fonctionnalités peuvent se comporter différemment selon la prise en charge de la File System Access API par votre navigateur. Étape suivante : [Prise en main en cinq minutes](/fr/getting-started/quick-start).
