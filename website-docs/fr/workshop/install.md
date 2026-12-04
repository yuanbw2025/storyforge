---
title: Installer et utiliser des extensions
lastVerified: 2026-10-09
---
<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="install-and-use-plugins" class="project-doc-anchor" aria-hidden="true"></span><span id="installer-et-utiliser-des-extensions" class="project-doc-anchor" aria-hidden="true"></span>Installer et utiliser des extensions {#安装与使用插件}

Périmètre : aperçu de développement des plugins 1.0. Vérifiez d’abord que votre version inclut l’Atelier. Consultez la [page d’accueil de l’Atelier](/fr/workshop/) pour connaître l’état actuel. Pour une première utilisation, il est conseillé de travailler sur une œuvre de test distincte et d’exporter au préalable une [sauvegarde complète](/fr/guides/backup-restore) des œuvres importantes.

## <span id="open-workshop-and-try-the-examples" class="project-doc-anchor" aria-hidden="true"></span><span id="ouvrir-l-atelier-et-l-essayer" class="project-doc-anchor" aria-hidden="true"></span>Ouvrir l’Atelier et l’essayer {#打开工坊并体验}

1. Ouvrez `workshop` en l’ajoutant après le chemin de l’application dans votre adresse StoryForge actuelle. Par exemple, si votre application locale se trouve à l’adresse `http://localhost:5173/storyforge/`, l’Atelier se trouve à l’adresse `http://localhost:5173/storyforge/workshop`. Conservez votre propre domaine, votre port et le chemin de votre application au lieu de recopier l’adresse de quelqu’un d’autre.
2. Cliquez sur **Activer l’aperçu développeur de l’Atelier**. Vous pourrez ensuite accéder à l’Atelier depuis la page d’accueil.
3. Dans **Découvrir les extensions**, sélectionnez **Créer une œuvre de démonstration** ou **Créer un monde de démonstration**, lisez le message de confirmation, puis procédez à la création. Cette opération crée un contenu de test séparé et installe une extension de référence sans faire appel à l’IA.
4. Dans l’œuvre, essayez « Notes d’écriture » ; dans le monde, essayez « Espace de travail sur l’histoire du monde ». Enregistrez une entrée, actualisez la page pour vérifier qu’elle est toujours là, puis essayez de désactiver l’extension.

**Résultat attendu** : la note est enregistrée avec l’œuvre en cours. L’espace de travail de l’historique affiche la chronologie, dont le format de date est fourni par le service de calendrier. Après la désactivation du module d’historique, le contenu déjà inscrit dans l’historique officiel reste consultable dans le panneau officiel.

## <span id="install-a-plugin" class="project-doc-anchor" aria-hidden="true"></span><span id="installer-une-extension" class="project-doc-anchor" aria-hidden="true"></span>Installer une extension {#安装一个插件}

### <span id="download-from-a-catalog" class="project-doc-anchor" aria-hidden="true"></span><span id="telecharger-depuis-le-catalogue" class="project-doc-anchor" aria-hidden="true"></span>Télécharger depuis le catalogue {#从目录下载}

1. Dans **Découvrir des extensions**, recherchez l’extension par son nom, puis consultez son auteur, son usage, sa portée et ses dépendances.
2. Cliquez sur **Télécharger et installer**. Les dépendances seront téléchargées en même temps, dans les versions exactes indiquées dans le catalogue. Le code n’est pas encore activé.
3. Accédez à **Installées**. En haut, choisissez l’espace de travail, puis **Œuvre actuelle** ou **Monde actuel**, selon la portée de l’extension.
4. Cliquez sur **Activer**, lisez le message de confiance, puis cliquez sur **Faire confiance et activer**.
5. Ouvrez l’**Atelier des extensions**, ou accédez à la page **Histoire du monde** ou **Progression de l’histoire** que l’extension remplace.

### <span id="install-a-shared-file" class="project-doc-anchor" aria-hidden="true"></span><span id="installer-a-partir-d-un-fichier-que-quelqu-un-vous-a-envoye" class="project-doc-anchor" aria-hidden="true"></span>Installer à partir d’un fichier que quelqu’un vous a envoyé {#从别人发来的文件安装}

Téléchargez le fichier `.sfplugin` d’origine fourni par l’auteur, puis cliquez sur **Installer depuis un fichier** dans l’Atelier. Ne le décompressez pas pour le glisser dans l’Atelier et n’utilisez ni une archive ZIP du code source ni un paquet de ressources de développement comme paquet de plugin. S’il existe des dépendances, procurez-vous et installez d’abord les versions exactes indiquées par l’auteur, puis suivez les étapes ci-dessus pour activer le plugin.

### <span id="read-a-community-catalog" class="project-doc-anchor" aria-hidden="true"></span><span id="ajouter-un-repertoire-communautaire" class="project-doc-anchor" aria-hidden="true"></span>Ajouter un répertoire communautaire {#添加社区目录}

Dans **Découvrir des extensions**, saisissez l’adresse HTTPS du fichier JSON fournie par l’auteur dans le champ d’adresse du catalogue communautaire, puis cliquez sur **Charger le catalogue**. Il s’agit de l’adresse du fichier du catalogue, et non de la page d’accueil du projet, d’une page GitHub affichant un fichier ou d’une page de téléchargement. Le chargement du catalogue n’installe aucune extension, et encore moins ne lui accorde de confiance ni ne l’active.

## <span id="update-disable-and-uninstall" class="project-doc-anchor" aria-hidden="true"></span><span id="mises-a-jour-et-desactivation" class="project-doc-anchor" aria-hidden="true"></span>Mises à jour et désactivation {#更新与停用}

- **Désactiver** : dans « Installés », désactivez le plugin pour l’œuvre ou le monde en cours. Cette action ne supprime aucun enregistrement et n’a pas d’effet automatique sur les autres œuvres.
- **Mettre à niveau** : faites d’abord une sauvegarde, désactivez les plugins qui en dépendent, puis désactivez ce plugin. Après avoir installé le nouveau paquet, cliquez sur **Passer à cette version**. Une fois la migration réussie, réactivez les plugins dans l’ordre de leurs dépendances. N’écrasez pas les fichiers que l’auteur a déjà publiés pour la même version.
- **Désinstaller** : retirez le paquet installé du navigateur tout en conservant vos données de création. Si le paquet est encore activé dans d’autres œuvres, désactivez-le dans les périmètres concernés, puis réessayez de le désinstaller.
- **Restaurer** : consultez les générations de données antérieures dans « Récupération des données et journal des opérations ». Si vous avez besoin d’un ancien paquet, installez la version correspondante. La restauration conserve les modifications les plus récentes effectuées avant celle-ci. Pour en savoir plus, consultez [Dépannage et récupération](/fr/workshop/troubleshooting).

## <span id="saving-and-moving-devices" class="project-doc-anchor" aria-hidden="true"></span><span id="enregistrer-et-changer-d-appareil" class="project-doc-anchor" aria-hidden="true"></span>Enregistrer et changer d’appareil {#保存和换设备}

Les paquets d’extensions sont stockés dans la base de données locale associée à l’adresse actuelle dans votre navigateur. Chaque œuvre ou monde conserve ses propres paramètres d’activation et ses propres enregistrements. Changer de navigateur, de port ou d’adresse de site ne transfère pas automatiquement ces données.

Une sauvegarde complète de l’œuvre conserve les données des extensions et les contrats de version, mais **n’inclut pas les paquets exécutables des extensions**. Si vous changez d’appareil, conservez la sauvegarde et les paquets d’installation d’origine. Après l’importation, les extensions sont désactivées par défaut ; réinstallez les versions correspondantes et confirmez que vous leur faites confiance. Les anciennes propositions de l’IA et les résultats des outils restent accessibles en lecture seule. Les anciennes tâches externes ne reprennent pas automatiquement.

## <span id="ai-and-external-tools" class="project-doc-anchor" aria-hidden="true"></span><span id="utiliser-l-ia-ou-des-outils-externes" class="project-doc-anchor" aria-hidden="true"></span>Utiliser l’IA ou des outils externes {#使用-ai-或外部工具}

Les notes ordinaires et les chronologies ne nécessitent pas de modèle. Pour utiliser un module d’IA, configurez un modèle, lancez explicitement le module dans le panneau hôte, puis vérifiez et modifiez les propositions avant de confirmer leur enregistrement. Les propositions non confirmées ne constituent pas du contenu officiel. Le coût dépend du service de modèle.

Les outils MCP affichent la cible, les paramètres et l’écran de confirmation. Les services externes peuvent nécessiter un démarrage ou une authentification distincts. N’inscrivez pas les jetons de l’hôte dans les manifestes des extensions ni dans les sauvegardes. Les fonctionnalités déclarées comme requêtes réseau envoient des requêtes aux sites web correspondants ; lisez d’abord les indications de l’auteur. En cas d’erreur, ne relancez pas l’opération plusieurs fois à l’aveugle ; consultez les [étapes de dépannage](/fr/workshop/troubleshooting).
