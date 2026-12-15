---
title: Pannes et récupération des extensions
lastVerified: 2026-10-09
---
<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="plugin-troubleshooting-and-recovery" class="project-doc-anchor" aria-hidden="true"></span><span id="pannes-et-recuperation-des-extensions" class="project-doc-anchor" aria-hidden="true"></span>Pannes et récupération des extensions {#插件故障与恢复}

Conservez en priorité l’œuvre, le programme d’installation d’origine et le message d’erreur. N’effacez pas les données du site, ne supprimez pas IndexedDB et ne tentez pas de migration inconnue directement sur l’œuvre elle-même. Pour effectuer une sauvegarde complète, consultez [Sauvegarde et restauration](/fr/guides/backup-restore).

| Symptôme | À vérifier d’abord | Étape suivante |
| --- | --- | --- |
| Aucun accès à l’Atelier | Cette version de l’application inclut-elle l’aperçu ? Le chemin d’accès à l’application est-il le bon ? | Ouvrez `/workshop` dans cette application et activez l’aperçu développeur. Pour les anciennes versions, consultez l’[état actuel](/fr/workshop/). |
| Aucune fonctionnalité après l’installation | L’installation et l’activation sont distinctes. Avez-vous sélectionné la bonne œuvre ou le bon monde ? | Dans « Installés », confirmez que vous faites confiance au plugin et activez-le, puis ouvrez l’espace de travail ou la page d’historique correspondante. |
| Un pack de contenu n’a pas son propre bouton | Il n’a pas d’interface permettant d’exécuter du code. | Consultez « Contenu de plugins enregistré ». Une interface dédiée nécessite le plugin fonctionnel correspondant. |
| Dépendance manquante ou version incompatible | Le plugin exige une version précise, pas n’importe quelle version plus récente. | Installez les dépendances déclarées par l’auteur. Ne modifiez pas le manifeste pour faire croire à une compatibilité. |
| La cible est signalée comme déjà remplacée | Un plugin de remplacement est déjà actif pour le même module dans le même périmètre. | Désactivez le remplacement existant avant d’activer le nouveau plugin. |
| Échec du téléchargement du catalogue | L’adresse pointe-t-elle vers du JSON ou vers le paquet brut ? Vérifiez HTTPS, CORS, les redirections et l’empreinte. | Demandez à l’auteur de corriger la distribution, ou procurez-vous le fichier original auprès d’une source fiable et installez-le depuis ce fichier. Ne désactivez pas les réglages de sécurité du navigateur. |
| Conflit entre des fichiers de même version | L’identifiant et la version sont identiques, mais les octets des fichiers diffèrent. | L’auteur doit publier une nouvelle version. N’écrasez pas la version existante. |
| Conflit lors de l’enregistrement | Un autre onglet ou une autre opération a déjà mis à jour l’enregistrement. | Copiez d’abord le texte non enregistré, rechargez la dernière version de l’enregistrement, puis fusionnez les modifications à la main. Ne forcez pas l’écrasement. |
| Données absentes après un changement de navigateur | Le domaine, le port, le navigateur ou la configuration ont-ils changé ? | Revenez dans l’environnement d’origine, exportez une sauvegarde complète, puis importez-la dans le nouvel environnement. Il n’y a pas de synchronisation automatique entre les adresses. |
| L’IA n’a rien généré ou le résultat ne peut pas être confirmé | Vérifiez la configuration du modèle, si l’auteur a lancé la tâche et si la proposition a expiré. | Consultez l’« Historique des tâches IA ». Si la proposition a expiré ou que le résultat est inconnu, vérifiez ce qui s’est passé avant de réessayer. Ne multipliez pas les tentatives à l’aveugle. |
| Outils MCP indisponibles | Le service est-il en cours d’exécution ? Vérifiez l’adresse, le protocole, le nom de l’outil, l’authentification et les restrictions réseau du navigateur. | Suivez les instructions du plugin pour vérifier le pont local ou le service externe. Modifier les prompts ne permet pas d’activer des fonctionnalités non prises en charge, comme Apps. |

## <span id="a-plugin-breaks-the-page" class="project-doc-anchor" aria-hidden="true"></span><span id="un-module-d-extension-provoque-une-erreur-sur-la-page" class="project-doc-anchor" aria-hidden="true"></span>Un module d’extension provoque une erreur sur la page {#插件导致页面报错}

Commencez par utiliser le **mode sans échec** de l’Atelier. Si la page ne s’ouvre pas normalement, ajoutez `?safe-plugins=1` à l’adresse de l’Atelier dans l’application que vous utilisez. Si l’adresse contient déjà des paramètres de requête, utilisez plutôt `&safe-plugins=1`. Par exemple : `http://localhost:5173/storyforge/workshop/installed?safe-plugins=1`. Remplacez cette adresse par la vôtre.

Le démarrage sécurisé ignore les extensions avant l’évaluation des modules. Après avoir désactivé l’extension défaillante, quittez le mode sans échec, puis vérifiez les extensions de confiance une par une. Si une extension a déjà bloqué la page dans une boucle infinie, fermez d’abord cet onglet, puis ouvrez directement l’adresse de démarrage sécurisé dans un nouvel onglet. Le démarrage sécurisé ne peut pas arrêter un thread principal déjà bloqué.

## <span id="upgrade-failure-or-older-content" class="project-doc-anchor" aria-hidden="true"></span><span id="si-la-mise-a-niveau-echoue-ou-si-vous-avez-besoin-d-un-ancien-contenu" class="project-doc-anchor" aria-hidden="true"></span>Si la mise à niveau échoue ou si vous avez besoin d’un ancien contenu {#升级失败或需要旧内容}

1. Conservez une sauvegarde complète ainsi que l’ancien et le nouveau paquet. Notez l’identifiant du module d’extension, sa version et le message d’erreur.
2. Si la validation de la migration ou la transaction échoue, la génération de données d’origine doit être conservée. Ne contournez pas l’erreur en supprimant des données ou en modifiant la version du schéma.
3. Dans « Installés », sélectionnez une génération de données antérieure disponible dans **Récupération des données et journal des opérations**. Si le paquet correspondant manque, réinstallez cette version exacte.
4. La récupération copie l’ancien contenu dans une nouvelle génération de données sans supprimer les modifications plus récentes effectuées avant la récupération. Vérifiez ensuite le contenu, puis décidez si vous souhaitez activer le module.
5. Si le module est désactivé ou si son paquet manque, vérifiez les enregistrements d’origine dans « Atelier des modules d’extension → Contenu enregistré des modules ». La visibilité des enregistrements ne garantit pas qu’une interface d’édition dédiée soit encore disponible.

Les propositions historiques de l’IA et les résultats d’outils importés restent un historique en lecture seule. Leur importation ne rétablit pas les droits d’écriture, d’interrogation ou d’annulation sur les anciennes tâches. Pour poursuivre la création dans la nouvelle œuvre, démarrez explicitement une nouvelle tâche.

## <span id="submit-useful-feedback" class="project-doc-anchor" aria-hidden="true"></span><span id="comment-envoyer-des-retours-utiles" class="project-doc-anchor" aria-hidden="true"></span>Comment envoyer des retours utiles {#怎样提交有用的反馈}

Indiquez la version ou le commit de StoryForge, l’identifiant, la version et l’empreinte du module complémentaire, le navigateur et le système d’exploitation, l’œuvre ou le monde concerné, l’étape à laquelle le problème apparaît, les résultats attendu et obtenu, et si le problème est reproductible dans une œuvre de test distincte. Joignez une capture d’écran expurgée des informations sensibles ou un exemple minimal.

Ne joignez ni véritables brouillons privés, ni base de données complète d’un navigateur, ni clé API. Pour un problème de code, contactez d’abord l’auteur du plugin. Les problèmes liés à l’interface de l’application hôte, à l’installation ou à la récupération des données peuvent être signalés via le [Centre de retours](/fr/feedback/). Après avoir apporté un correctif, l’auteur doit tout de même incrémenter le numéro de version afin que les utilisateurs n’aient pas à installer de fichiers de remplacement de provenance inconnue.
