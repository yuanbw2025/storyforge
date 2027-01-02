<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="connecter-un-agent-local-a-storyforge-et-l-utiliser-pour-piloter-l-application" class="project-doc-anchor" aria-hidden="true"></span>Connecter un agent local à StoryForge et l’utiliser pour piloter l’application {#用本地agent连接并操作storyforge}

Ce tutoriel explique comment utiliser Codex, un IDE ou un autre client MCP pour agir dans la fenêtre StoryForge déjà ouverte. Commencez par une requête en lecture seule, puis autorisez progressivement la modification, la génération, l’importation et l’exportation. Si vous utilisez le code source, vérifiez qu’il inclut [#991](https://github.com/yuanbw2025/storyforge/pull/991) et [#994](https://github.com/yuanbw2025/storyforge/pull/994). Pour les versions distribuées sous forme de paquets d’installation, consultez la page [Compatibilité des versions](/fr/updates/compatibility).

## <span id="avant-de-commencer" class="project-doc-anchor" aria-hidden="true"></span>Avant de commencer {#开始前准备}

1. Lancez StoryForge en local en suivant le [guide d’installation](/fr/getting-started/install). Conservez l’adresse habituelle dans le navigateur et le même dossier de données. Si les dépendances du code source ont changé, exécutez d’abord `npm ci`, puis `npm run dev`.
2. Enregistrez vos modifications et exportez une [sauvegarde complète](/fr/guides/backup-restore). Préparez une œuvre de test qui vous appartient pour vous familiariser avec les opérations.
3. Sur le même ordinateur, préparez un client compatible MCP. Le client interprète votre objectif et appelle les outils. Vos œuvres restent dans leur espace de travail StoryForge d’origine. La création de contenu par IA utilise toujours la connexion au modèle configurée dans StoryForge.
4. Ouvrez « Paramètres généraux → StoryForge MCP ». Les paramètres de la page d’accueil permettent d’autoriser la consultation de la bibliothèque, la création, l’importation et la gestion des paramètres locaux. Pour lire ou modifier une œuvre existante, entrez d’abord dans son espace de travail, puis ouvrez ses paramètres généraux.

![Écran des paramètres de l’application. Sélectionnez d’abord les autorisations nécessaires pour cette session.](/images/tutorials/fr/mcp/authorization.png)

Les captures montrent les boutons d’autorisation de StoryForge dans un navigateur isolé. Aucune connexion n’a été établie, aucun modèle n’a été appelé et aucune donnée d’auteur n’a été utilisée.

## <span id="premiere-connexion-et-affichage-de-la-liste-des-œuvres" class="project-doc-anchor" aria-hidden="true"></span>Première connexion et affichage de la liste des œuvres {#第一次连接-先列出作品}

1. Cliquez sur **Autoriser la consultation de la liste des œuvres locales**. L’interface indique que l’accès est autorisé et affiche les boutons de copie de la configuration ainsi que « Révoquer la connexion ».
2. Choisissez le bouton correspondant à votre client.

| Client | Configuration à copier et emplacement |
| --- | --- |
| Codex | Cliquez sur « Copier la configuration Codex » et ajoutez l’entrée générée à votre fichier `~/.codex/config.toml` en conservant son contenu. Consultez la [documentation MCP officielle de Codex](https://developers.openai.com/codex/mcp/) pour le format actuel. |
| Connexion MCP de l’éditeur VS Code | Cliquez sur « Copier la configuration VS Code », ouvrez `MCP: Open User Configuration` dans la palette de commandes et ajoutez l’entrée à cette configuration utilisateur. Voir les [instructions de configuration](https://code.visualstudio.com/docs/agents/reference/mcp-configuration). |
| Copilot Global | Cliquez sur « Copier la configuration Copilot Global » et dans votre fichier personnel `mcp-config.json` de Copilot, ajoutez l’entrée sous `mcpServers.storyforge`. La configuration utilisateur `mcp.json` de l’éditeur est distincte. |
| Autre client MCP local | Cliquez sur « Copier le JSON MCP » et enregistrez la commande stdio, les arguments et les variables d’environnement générés au format prévu par le client pour la configuration utilisateur. |

3. La configuration contient des identifiants d’accès locaux. Enregistrez-la uniquement dans les paramètres utilisateur de votre client. Ne la publiez pas dans un dépôt Git, un signalement public ou une capture d’écran. Conservez les adresses, les chemins et les identifiants générés sur votre ordinateur, sans les remplacer par ceux d’une autre personne.
4. Rechargez la connexion selon les instructions du client. Dans Codex CLI, `codex mcp list` affiche les serveurs enregistrés et `/mcp` indique l’état de la connexion dans la session du terminal. **Même si le client affiche le serveur, exécutez la requête ci-dessous.**
5. Gardez ouverte la fenêtre StoryForge qui a accordé l’accès et envoyez la demande suivante à l’agent.

> Utilise StoryForge MCP pour lister les œuvres locales auxquelles j’ai autorisé l’accès. Indique le nom, le type et l’identifiant de chacune. Pour l’instant, ne lis pas le texte des œuvres, ne crée, ne modifie et ne supprime rien, et n’appelle aucun modèle.

6. Comparez les résultats à la bibliothèque StoryForge. Utilisez les identifiants pour distinguer les œuvres portant le même nom. Pouvoir lister les œuvres ne donne pas le droit d’en lire le texte ou de les modifier.

## <span id="ouvrir-une-œuvre-et-autoriser-l-acces" class="project-doc-anchor" aria-hidden="true"></span>Ouvrir une œuvre et autoriser l’accès {#进入具体作品并授权}

Ouvrez l’espace de travail concerné et choisissez les autorisations voulues dans ses paramètres. Si vous modifiez les autorisations, utilisez la nouvelle configuration générée pour le client. Ne déduisez pas vos droits actuels de la configuration précédente.

| Objectif | Autorisation à choisir et vérifications à effectuer |
| --- | --- |
| Consulter une œuvre existante, ses chapitres ou les données d’un monde | « Autoriser la lecture de l’espace de travail actuel ». Le partage d’un texte original, d’un prompt, d’une réponse brute du modèle ou d’une pièce jointe peut nécessiter une confirmation dans la fenêtre à chaque demande. |
| Modifier, générer, réviser ou adopter une proposition | « Autoriser les actions dans l’espace de travail actuel ». À chaque demande, vérifiez la cible, la valeur d’origine, la proposition et la révision dans la boîte de dialogue de l’application. |
| Créer une copie à partir d’un original ou d’une sauvegarde | « Autoriser l’importation dans un nouvel espace de travail ». L’auteur sélectionne le fichier ou le dossier dans StoryForge et vérifie l’aperçu. |
| Créer un espace de travail | « Autoriser la création d’un espace de travail ». Vérifiez le produit, le nom et la source avant de confirmer. |
| Supprimer un espace de travail ou une œuvre qu’il contient | Sélectionnez séparément « Autoriser la suppression de l’espace de travail actuel ou des œuvres qu’il contient ». Examinez le périmètre de la suppression et conservez une sauvegarde. |
| Modifier les réglages du modèle, de l’apparence, des prompts, de l’atelier, du compte, de la communauté ou de l’utilisation | Choisissez l’autorisation locale de la catégorie concernée sur la page correspondante. L’autorisation de lire le projet ne donne pas accès à ces réglages. |

Vous pouvez travailler sur vos propres romans, récits courts, projets en mode nœuds, mondes indépendants, scénarios, bandes dessinées, bandes dessinées animées et œuvres interactives. Les œuvres finalisées fournies avec le logiciel sont exclues grâce aux identifiants réservés de leurs espaces de travail. Pour vos propres créations du même type, suivez le processus habituel du produit. Le transfert d’un monde, la production, la confirmation de chaque image et la publication conservent leurs propres règles de traçabilité, d’autorisation et de contrôle qualité.

## <span id="consulter-un-chapitre-et-son-texte-en-lecture-seule" class="project-doc-anchor" aria-hidden="true"></span>Consulter un chapitre et son texte en lecture seule {#一次只读操作-查某章与正文}

1. Ouvrez votre œuvre de fiction longue, puis les paramètres de son espace de travail. Autorisez la lecture et mettez à jour la configuration du client.
2. Demandez à l’agent de retrouver l’identifiant de l’œuvre et la liste des chapitres, puis précisez le chapitre voulu. En cas de titres identiques ou de branches multiples, évitez les indications vagues comme « la première œuvre » ou « le dernier chapitre ».
3. Quand vous demandez le texte du chapitre ou la réponse originale du modèle, vérifiez dans la boîte de confirmation de StoryForge quels documents originaux seront partagés et dans quelle mesure. Vous pouvez refuser le partage.
4. Vérifiez le début et la fin du texte lu par l’agent, ainsi que l’identifiant et la version du chapitre. Si l’outil renvoie uniquement un résumé, un état ou une pièce jointe à durée de validité limitée, poursuivez la lecture selon les modalités indiquées par l’outil. Ces éléments ne suffisent pas à établir que vous avez le texte intégral.

Exemple

> Lis le chapitre « Navigation de nuit » de l’œuvre à laquelle je t’ai donné accès. Vérifie d’abord les identifiants de l’œuvre et du chapitre, puis demande-moi de confirmer le partage du texte dans StoryForge. Analyse uniquement la chronologie de ce chapitre. Pour chaque problème, cite la phrase originale correspondante. Ne réécris rien, n’adopte aucune proposition et ne crée aucune tâche.

## <span id="creer-reviser-et-adopter-une-proposition-puis-verifier-le-resultat-enregistre" class="project-doc-anchor" aria-hidden="true"></span>Créer, réviser et adopter une proposition, puis vérifier le résultat enregistré {#一次创作操作-候选、修改、采纳和读回}

1. Dans l’espace de travail visé, sélectionnez « Autoriser les opérations dans cet espace de travail » et utilisez la configuration correspondante.
2. Précisez à l’agent votre objectif, les ressources à utiliser et les contraintes. Par exemple, écrivez « Prépare deux motivations possibles pour ce personnage. Présente-les-moi sans modifier directement sa fiche. »
3. Quand StoryForge vous demande confirmation, vérifiez l’œuvre, le monde ou le chapitre sélectionné, la connexion au modèle et les opérations prévues avant de démarrer. Les appels au modèle peuvent être facturés. Ouvrir, consulter ou sélectionner une connexion ne lance aucune génération.
4. Attendez le résultat de la tâche dans StoryForge. La réponse originale du modèle, la proposition, la révision et l’œuvre validée correspondent à des états distincts. Le partage de la réponse originale nécessite une confirmation séparée.
5. Examinez et modifiez la proposition dans la fenêtre, puis choisissez explicitement de l’adopter ou de la refuser. Si elle a expiré ou si les sources sont en conflit, vérifiez d’abord les versions pour éviter d’écraser un contenu plus récent.
6. Demandez à l’agent de consulter le résultat avec l’identifiant de l’opération initiale. Rouvrez ensuite le contenu enregistré depuis la page de l’œuvre pour vérifier que la révision adoptée est bien celle que vous avez approuvée.

Exemple

> Prépare deux propositions de motivation pour le personnage actuel avec le modèle et les ressources déjà disponibles dans StoryForge. Montre-les-moi et attends que je les modifie et les confirme. N’adopte rien directement. À la fin, note l’ID de l’opération et relis les champs de la fiche du personnage que j’ai finalement adoptés.

## <span id="verifier-l-adoption-d-un-bilan-de-chapitre-encore-en-cours" class="project-doc-anchor" aria-hidden="true"></span>Vérifier l’adoption d’un bilan de chapitre encore en cours {#章后整理还显示运行中-怎样核对是否已采纳}

Demandez à l’agent de garder l’`operationId` de l’adoption et d’appeler `storyforge_operation_get` dans l’espace d’origine. Si l’opération se termine pendant la requête, le premier état peut rester `running`. Réessayez plus tard avec le même identifiant, puis vérifiez le bilan dans le chapitre. En cas de doute, gardez le reçu et le message d’erreur sans renvoyer l’adoption.

## <span id="demander-a-l-agent-de-parcourir-les-anciens-instantanes" class="project-doc-anchor" aria-hidden="true"></span>Demander à l’agent de parcourir les anciens instantanés {#请-agent-逐页查找旧快照}

Pour chercher un ancien instantané, demandez à l’agent d’appeler `storyforge_project_snapshot_list` par lots de 25 au maximum. Passez `nextBeforeSnapshotId` comme `beforeSnapshotId` à l’appel suivant jusqu’à trouver la bonne entrée ou obtenir `null`. Vérifiez le libellé et la date avant de décider de la [restauration](/fr/guides/backup-restore).

## <span id="verifier-l-annulation-de-l-enregistrement-ou-de-la-lecture-a-voix-haute" class="project-doc-anchor" aria-hidden="true"></span>Vérifier l’annulation de l’enregistrement ou de la lecture à voix haute {#怎样确认录音或朗读已经取消}

Demandez à l’agent de conserver l’identifiant de l’opération. Pour arrêter l’enregistrement du dialogue ou la lecture du roman, annulez la demande d’origine avec cet identifiant, même pendant le démarrage de l’appareil. Vérifiez que le reçu indique `cancelled`. Si l’espace ou les droits ont changé, contrôlez l’enregistrement ou la lecture dans la fenêtre initiale avant une nouvelle demande.

## <span id="verifier-une-demande-en-attente-apres-un-changement-de-langue" class="project-doc-anchor" aria-hidden="true"></span>Vérifier une demande en attente après un changement de langue {#切换语言后-怎样核对待确认的请求}

Les messages d’appairage, de déconnexion et de copie de la configuration suivent la langue de l’interface. Les données d’appairage saisies et votre manuscrit restent intacts. Retrouvez la demande dans la même fenêtre en vérifiant l’œuvre, l’action et le texte proposé. Inutile de demander à l’agent de la renvoyer pour traduire le message.

- **Changer la langue avec l’agent**. Vérifiez l’autorisation de modifier l’apparence. Révoquer l’accès ou choisir d’autres réglages pendant le chargement peut invalider la demande. Faites relire les réglages actuels par l’agent avant toute nouvelle demande.
- **Exécuter des nœuds**. Vérifiez l’œuvre, le graphe et le périmètre. Si le plan ne correspond plus au démarrage, consultez l’opération initiale et prévisualisez le graphe actuel. Évitez de relancer tout le graphe par défaut.
- **Adopter un texte**. Vérifiez le chapitre et la dernière version de la proposition. Cliquez sur « Adopter la proposition ». En cas de révocation ou d’absence de confirmation, consultez le reçu avec l’identifiant de l’opération initiale et rouvrez le chapitre. Une proposition encore visible ne prouve pas que le texte a été enregistré.

## <span id="reprendre-chaque-type-de-tache-dans-storyforge" class="project-doc-anchor" aria-hidden="true"></span>Reprendre chaque type de tâche dans StoryForge {#各类任务怎样接回原生流程}

| Tâche | Marche à suivre et tutoriels détaillés |
| --- | --- |
| Fiction longue, nœuds et outils de fin de chapitre | Choisissez l’œuvre, le volume ou le chapitre → préparez ou modifiez le contenu → examinez la réponse originale ou la proposition → adoptez la proposition → relisez le texte et vérifiez les résultats des traitements de fin de chapitre. Voir [Fiction longue](/fr/features/longform/), [Nœuds](/fr/features/nodes) et [Outils de fin de chapitre](/fr/guides/longform-tools) |
| Remplacement de texte et changement de nom d’une entité | Prévisualisez les occurrences et les effets → vérifiez les valeurs d’origine et les cibles → confirmez pour enregistrer un instantané et appliquer les modifications → consultez l’historique ou annulez si les conditions le permettent. Consultez le reçu avant toute nouvelle tentative pour éviter les envois répétés |
| Mondes indépendants, ressources et cartes | Sélectionnez le monde ou le groupe → vérifiez les sources → modifiez le contenu ou adoptez une proposition → enregistrez → rouvrez la carte ou la version enregistrée. Choisissez séparément l’amélioration des images et la connexion au modèle. Voir [Moteur de mondes](/fr/features/world-engine) et [Cartes](/fr/features/longform/worlds-maps) |
| Fiction courte, scénarios, bandes dessinées et BD animées | Figez les sources → créez le contenu dans le produit concerné → examinez le résultat → confirmez expressément l’adoption ou la publication. Consultez les [guides des produits](/fr/features/). Vérifiez vos droits d’utilisation des ressources et confirmez chaque image séparément |
| Jeux de rôle sur table, chats, petites villes, AVG et jeux textuels créés par l’auteur | Choisissez un monde archivé ou une œuvre → définissez la configuration ou le plan → lancez explicitement la production → vérifiez l’aperçu → publiez ou sauvegardez. Pour un jeu de rôle sur table, confirmez séparément l’activation de la production, le choix du monde, le plan et le lancement de la production. Voir les [tutoriels interactifs](/fr/guides/tutorials) |
| Exportation, atelier et communauté | Vérifiez le périmètre et l’aperçu dans StoryForge, puis confirmez l’exportation, l’installation ou la soumission. Pour une contribution à la communauté, l’auteur doit aussi confirmer personnellement ses droits et l’envoi pour examen |

## <span id="importer-des-originaux-et-restaurer-une-sauvegarde-complete" class="project-doc-anchor" aria-hidden="true"></span>Importer des originaux et restaurer une sauvegarde complète {#原件导入与整份备份恢复}

- **Transformer un texte original en œuvre de fiction longue** — Autorisez l’importation → l’agent vous demande le document original ou le texte à coller → sélectionnez le fichier dans StoryForge et vérifiez le découpage en chapitres → confirmez le nouvel espace de travail → vérifiez le premier et le dernier chapitre. Pour extraire les références, examiner les propositions de fiches et les adopter, suivez le [tutoriel d’importation](/fr/guides/import).
- **Adapter un texte original en scénario ou en bande dessinée** — Autorisez la création → l’agent demande la création d’une adaptation à partir de l’œuvre originale → fournissez le texte ou sélectionnez dans l’application un fichier TXT, Markdown, DOCX ou PDF → vérifiez la source et la destination → confirmez. Si l’original a été enregistré mais que l’adaptation a été interrompue, reprenez l’opération initiale avec le `resumeOperationId` renvoyé. Si l’original a changé, vérifiez de nouveau la source.
- **Restaurer plusieurs sauvegardes JSON complètes** — Autorisez l’importation → demandez l’exécution de `storyforge_project_import_backup_folder` → l’auteur choisit le dossier et coche les fichiers → vérifiez l’aperçu → restaurez chaque sauvegarde dans un espace de travail distinct. En cas d’interruption, conservez le `recoverOperationId` et sélectionnez de nouveau les fichiers restants dont le contenu est identique. Évitez de réimporter les copies déjà restaurées.
- **Paquet d’espace de travail ou dossier local** — Utilisez l’option de restauration de StoryForge indiquée par l’outil. Après la restauration, vérifiez l’identité de l’espace de travail d’origine et son association au dossier. Le texte seul, une sauvegarde complète et un paquet d’espace de travail correspondent à trois formats distincts. Voir [Sauvegarde et restauration](/fr/guides/backup-restore).

## <span id="duree-de-la-connexion-et-revocation-de-l-acces" class="project-doc-anchor" aria-hidden="true"></span>Durée de la connexion et révocation de l’accès {#连接多久有效-怎样停止}

Dans les versions qui incluent #994, la connexion n’est plus limitée à une heure tant que la fenêtre ayant accordé l’accès reste en ligne. **L’accès prend fin si vous fermez cette fenêtre, si elle se déconnecte, si vous cliquez sur « Révoquer la connexion » ou si vous changez de compte.** Les requêtes répétées du client ne maintiennent pas l’accès lorsque la fenêtre est hors ligne. Si un ancien service indique une échéance précise, celle-ci reste applicable.

À la fin de la collaboration, enregistrez d’abord votre œuvre, conservez les identifiants des opérations dont vous aurez besoin, puis cliquez sur « Révoquer la connexion ». Lorsque vous rouvrez l’application, accordez de nouveau l’accès et mettez à jour la configuration du client. Les codes d’appairage à usage unique et les autorisations OAuth à distance ont chacun leur propre durée de validité. La modification des autorisations accordées dans la fenêtre ne change pas ces règles.

## <span id="appairage-depuis-un-autre-appareil-ou-une-page-web" class="project-doc-anchor" aria-hidden="true"></span>Appairage depuis un autre appareil ou une page web {#另一台设备或网页配对}

La configuration stdio locale sert aux connexions sur le même ordinateur. Si la page demande des informations d’appairage, assurez-vous de disposer d’un service relais configuré et des informations d’appairage nécessaires. N’utilisez pas l’adresse locale comme adresse d’un service public sur Internet. Pour connecter un autre appareil, il faut une autorisation de la fenêtre d’origine sur l’appareil qui détient les données, un service MCP accessible en HTTPS et une identité OAuth correspondante. La personne chargée de la maintenance configure le déploiement selon les [instructions de connexion à distance du dépôt](https://github.com/yuanbw2025/storyforge#从另一台设备连接). La fermeture de la fenêtre d’origine ou la révocation de l’accès interrompt le relais. Effectuez d’abord la requête locale en lecture seule avant de passer à la connexion à distance.

## <span id="le-texte-d-une-experience-de-workflow-est-incomplet" class="project-doc-anchor" aria-hidden="true"></span>Le texte d’une expérience de workflow est incomplet {#工作流实验只返回了半段文字}

1. Demandez à l’agent le reçu original de `storyforge_node_workflow_experiment`. Si l’état est `needs_verification` et que `truncated` vaut `true`, vérifiez `finishReason`. Les valeurs `length` ou `MAX_TOKENS`, par exemple, signalent que le modèle a atteint sa limite de sortie.
2. S’il y a une pièce jointe, demandez à l’agent d’en lire la fin avec `storyforge_attachment_read`. Une réponse vide peut ne pas avoir de pièce jointe. Une pièce tronquée ne peut pas servir de `previousAttachmentId` à l’étape suivante.
3. Dans StoryForge, vérifiez l’activité du modèle et la consommation de cette requête. Si un nouvel essai est nécessaire, réduisez la portée de l’étape et confirmez la relance. Après réception du reçu `completed`, ne poursuivez que si `nextStepId` contient une valeur.

Même après un changement de langue, le message `Check native model activity before requesting another experiment.` reste en anglais dans le reçu initial et lors de sa relecture. Consultez d’abord l’activité du modèle. Comparez les valeurs `operationId` des deux reçus pour confirmer qu’il s’agit de la même opération. Inutile de la relancer pour une question de langue.

## <span id="en-cas-d-echec-reprendre-l-operation-d-origine" class="project-doc-anchor" aria-hidden="true"></span>En cas d’échec, reprendre l’opération d’origine {#失败时按原操作恢复}

| Problème | Étape suivante |
| --- | --- |
| StoryForge n’apparaît pas dans la liste MCP | Vérifiez le format copié pour le client, le chemin de la commande et la configuration utilisateur. Rechargez la connexion selon les instructions du client. Ne publiez pas la configuration complète contenant les identifiants. |
| Vous pouvez lister les œuvres, mais les outils de lecture du texte ou de modification sont absents | Ouvrez l’espace de travail concerné, autorisez la lecture ou les actions, puis actualisez la configuration. Vérifiez que l’œuvre vous appartient et que la page actuelle prend en charge l’opération. |
| Une confirmation de l’auteur est en attente | Revenez à la fenêtre StoryForge d’origine, vérifiez la demande et acceptez-la ou refusez-la. L’agent ne peut pas confirmer chaque action à votre place. |
| L’accès expire après la déconnexion de la fenêtre ou un changement de compte | Rouvrez la bonne fenêtre et accordez de nouveau l’accès. Même pour reprendre la même opération, vérifiez l’œuvre d’origine et les autorisations. |
| Aucun identifiant d’opération reçu après l’envoi | Appelez `storyforge_operation_find` en indiquant le nom de l’outil d’origine dans `toolName` et la clé de la requête initiale dans `originalRequestKey`. Consultez le reçu d’origine avant de décider de réessayer. |
| Résultat inconnu, importation partielle ou génération interrompue | Conservez l’identifiant de l’opération et l’erreur d’origine. Distinguez les opérations déjà validées, celles en attente de confirmation, les échecs confirmés et les résultats inconnus. Reprenez l’opération via sa commande de récupération sans relancer la génération ou l’importation. |
| Conflit de source, de révision ou d’autorisation | N’étendez pas le périmètre de l’opération. Vérifiez l’œuvre actuelle et la proposition d’origine. Conservez les originaux, ne supprimez aucune donnée et ne modifiez pas les empreintes de hachage à la main. |

Dans votre signalement, indiquez la version, la plateforme, les étapes suivies et le message d’erreur après avoir masqué les données sensibles. Ne joignez pas de manuscrit complet, de clé de modèle ni d’identifiants MCP. Voir [Signaler un bug](/fr/feedback/bug).
