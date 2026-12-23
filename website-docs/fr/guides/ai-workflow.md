<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="ai-generation-candidate-confirmation-and-recovery" class="project-doc-anchor" aria-hidden="true"></span><span id="generation-par-ia-confirmation-des-propositions-et-reprise-apres-echec" class="project-doc-anchor" aria-hidden="true"></span>Génération par IA, confirmation des propositions et reprise après échec {#ai-生成、候选确认与失败恢复}

## <span id="quand-un-agent-local-lance-une-tache-via-mcp" class="project-doc-anchor" aria-hidden="true"></span>Quand un agent local lance une tâche via MCP {#本地mcp-agent发起任务时}

Quand le client demande une opération, StoryForge continue de vérifier l’identité de l’œuvre, ses sources ou révisions et les autorisations. La génération, le partage de la réponse originale, la modification et l’adoption des propositions ainsi que la publication passent toujours par la validation native. Après confirmation dans la fenêtre, consultez l’état de la même opération et rouvrez le contenu enregistré. Si le résultat est inconnu, conservez l’ID de l’opération et vérifiez d’abord le reçu initial. Ne relancez pas automatiquement la génération. Consultez la [procédure pas à pas](/fr/guides/local-agent-mcp).

## <span id="verifier-une-ancienne-tache-apres-un-changement-de-langue" class="project-doc-anchor" aria-hidden="true"></span>Vérifier une ancienne tâche après un changement de langue {#切换语言后确认旧任务是否已保存}

Ouvrez l’œuvre et la tâche d’origine, vérifiez le chapitre ou le nom du personnage et lisez le reçu d’adoption. Les messages standard peuvent suivre la langue de l’interface. Les textes de l’auteur, réponses originales et anciens diagnostics peuvent garder leur langue. Après avoir appliqué un changement d’état, rouvrez le personnage et vérifiez ses champs. Si seule la proposition apparaît, vérifiez son enregistrement. Si le reçu contredit le contenu enregistré, conservez les deux et signalez l’écart sans répéter l’opération.

## <span id="track-one-concrete-operation-through-its-states" class="project-doc-anchor" aria-hidden="true"></span><span id="effectuez-une-operation-reelle-pour-voir-a-quelle-etape-vous-en-etes" class="project-doc-anchor" aria-hidden="true"></span>Effectuez une opération réelle pour voir à quelle étape vous en êtes {#对照一次真实操作检查自己走到了哪一步}

Pour « modifier uniquement les dialogues du chapitre 1 sans changer les événements », enregistrez d’abord le manuscrit original et sélectionnez le bon chapitre. Précisez les personnages, les passages dialogués concernés et les faits à ne pas modifier, puis lancez la génération. Le résultat n’est d’abord qu’une proposition. Dans le panneau des propositions, vérifiez la portée des modifications, corrigez les phrases problématiques et attendez le message « Proposition enregistrée localement · Pas encore acceptée ». Acceptez-la ensuite explicitement. Enfin, revenez au manuscrit pour vérifier que c’est bien le chapitre 1 qui a été modifié et conservez les sauvegardes nécessaires.

| État affiché | Ce qu’il confirme | Que faire maintenant |
| --- | --- | --- |
| En cours ou réception de texte | La requête est en cours de traitement et n’est pas terminée | Attendez ou arrêtez-la explicitement ; ne lancez pas une copie de la même tâche |
| Candidat non enregistré ou enregistrement en cours | La récupération après actualisation n’est pas encore garantie | Restez sur la page jusqu’au retour sur le résultat effectif de l’enregistrement |
| Candidat enregistré mais pas encore adopté | Le résultat à l’état de brouillon peut être récupéré | Examinez-le, modifiez-le ou rejetez-le |
| En attente de confirmation de l’auteur | Votre décision est requise | Vérifiez la portée des changements avant de confirmer |
| Adopté | La décision a été appliquée | Revenez au champ cible pour vérifier le résultat définitif |
| Échec, résultat inconnu ou expiration | Ne poursuivez pas comme si cette exécution avait réussi | Consultez l’étape, la réponse d’origine et la raison, puis choisissez une action de récupération autorisée |

Restaurer la réponse initiale enregistrée ne revient pas à la générer de nouveau. « Continuer » peut aussi reprendre les étapes suivantes du modèle qui n’ont pas encore été exécutées. Lisez donc attentivement la description de la tâche avant de cliquer. Seule une action qui restaure explicitement une réponse existante n’envoie pas de nouvelle requête. En cas de doute sur l’authentification, le solde, les autorisations ou le résultat, résolvez d’abord le problème initial au lieu de multiplier les tentatives.


## <span id="a-normal-generation-cycle" class="project-doc-anchor" aria-hidden="true"></span><span id="deroulement-normal-d-une-generation" class="project-doc-anchor" aria-hidden="true"></span>Déroulement normal d’une génération {#一次生成的正常过程}

1. Sélectionnez l’œuvre, le chapitre ou la scène appropriés et précisez ce que vous voulez faire cette fois-ci.
2. Vérifiez les données saisies, les ressources existantes, le modèle et les paramètres de la tâche.
3. Lancez la génération et attendez un résultat ou un message d’erreur explicite.
4. Lisez la proposition et vérifiez les faits et la portée. Vous pouvez la modifier, la refuser ou l’accepter explicitement selon les modalités autorisées.
5. Vérifiez que le contenu définitif a bien été inscrit et traitez les répercussions éventuelles.

Le processus standard conserve les traces d’exécution et les références de version pour aider à expliquer les échecs et la reprise. Les possibilités de reprise varient selon le point d’entrée ; fiez-vous aux indications de la page actuelle.

## <span id="candidate-states" class="project-doc-anchor" aria-hidden="true"></span><span id="comprendre-les-etats-des-propositions" class="project-doc-anchor" aria-hidden="true"></span>Comprendre les états des propositions {#候选状态怎样理解}

| Indication | Action recommandée |
| --- | --- |
| Adoption possible | Lisez tout de même le contenu pour vérifier qu’il correspond à votre intention |
| Utilisable avec des avertissements | Examinez les avertissements, puis modifiez ou acceptez selon les possibilités offertes par l’interface |
| Correction manuelle nécessaire | Conservez le texte utilisable et corrigez les problèmes précis |
| Bloqué ou version obsolète | Réglez d’abord les problèmes de source, de périmètre, d’autorisation ou de version |

Le fait que le modèle renvoie le texte intégral ne signifie pas que les conditions d’enregistrement sont remplies. Si le texte source a été modifié pendant que la proposition était en attente, il se peut que vous ne puissiez plus l’accepter.

## <span id="after-a-failure" class="project-doc-anchor" aria-hidden="true"></span><span id="que-faire-en-premier-en-cas-d-echec" class="project-doc-anchor" aria-hidden="true"></span>Que faire en premier en cas d’échec {#失败后先做什么}

Conservez le résultat actuel, puis vérifiez à quelle étape et pour quelle raison l’échec s’est produit avant de décider de reprendre ou de réessayer. Évitez de cliquer plusieurs fois pour renvoyer la demande en cas de problème de solde, d’authentification ou d’autorisation, ou si l’issue de la requête réseau est inconnue.

Si la page permet de reprendre la même exécution, vérifiez d’abord si elle a déjà produit des résultats et si des éléments sont en attente de confirmation. Ne partez pas du principe que relancer tout le processus revient à le reprendre.

## <span id="wait-for-candidate-persistence-and-preserve-recovery-input" class="project-doc-anchor" aria-hidden="true"></span><span id="attendre-l-enregistrement-de-la-proposition-et-garder-les-donnees-de-reprise-disponibles" class="project-doc-anchor" aria-hidden="true"></span>Attendre l’enregistrement de la proposition et garder les données de reprise disponibles {#等待候选保存与保留恢复输入}

Une fois le résultat affiché en entier, le plan détaillé de la scène de fiction longue est encore vérifié, puis enregistré comme proposition récupérable. Si un message indique que l’enregistrement est en cours, attendez que les actions de révision soient disponibles avant de modifier, d’accepter ou d’ignorer la proposition. Ne relancez pas la génération.

Si la production d’un produit interactif échoue et que la page propose un champ de révision de la tâche, vous pouvez lire la cause de l’échec avant de saisir votre révision. Le premier chargement asynchrone de la progression n’efface plus la révision déjà saisie. Votre saisie peut toutefois être réinitialisée si vous changez de tâche de production ou si la version du contrôle d’exécution change. Cette protection ne restaure pas automatiquement la saisie non envoyée après une actualisation. Avant de quitter la page, envoyez votre révision à l’aide de l’option prévue dans l’interface ou conservez vous-même une copie du brouillon.

## <span id="effective-instructions" class="project-doc-anchor" aria-hidden="true"></span><span id="comment-formuler-des-exigences-efficaces" class="project-doc-anchor" aria-hidden="true"></span>Comment formuler des exigences efficaces {#怎样写有效要求}

Précisez l’objectif, le périmètre, ce qui doit être conservé, ce qui peut être modifié et le format du résultat. Par exemple, « Peaufiner uniquement ce passage de dialogue en conservant les décisions des personnages et l’ordre des événements » est plus facile à vérifier que « Optimiser l’ensemble du texte ».

La [bibliothèque de prompts](/fr/prompts/) propose des méthodes de référence. Les prompts externes ne sont pas automatiquement autorisés à lire l’ensemble du projet ni à modifier son contenu de référence.

## <span id="literary-quality-still-needs-the-author" class="project-doc-anchor" aria-hidden="true"></span><span id="la-qualite-litteraire-reste-a-l-appreciation-de-l-auteur" class="project-doc-anchor" aria-hidden="true"></span>La qualité littéraire reste à l’appréciation de l’auteur {#文学质量仍需作者判断}

Les contrôles des règles et de la structure peuvent repérer certains problèmes, mais ne garantissent ni la justesse des motivations des personnages, ni la cohérence des liens de causalité, ni l’adéquation du ton ou de l’effet littéraire. Testez d’abord le modèle sur de petites tâches avant d’augmenter la charge de travail.

À lire ensuite : [Maîtrise des coûts](/fr/guides/token-cost) · [Dépannage](/fr/guides/troubleshooting).

## <span id="november-29-distinguish-saved-candidates-from-formal-adoption" class="project-doc-anchor" aria-hidden="true"></span><span id="_29-novembre-confirmation-distincte-de-l-enregistrement-de-la-proposition-et-de-son-adoption-formelle" class="project-doc-anchor" aria-hidden="true"></span>29 novembre : confirmation distincte de l’enregistrement de la proposition et de son adoption formelle {#_11月29日-候选已保存与正式采纳分别确认}

Le copilote, les paramètres du monde, le cœur de l’histoire, les personnages et les propositions spécialisées affichent désormais l’état d’après les enregistrements réels : « Non enregistré », « Enregistrement en cours », « Échec » ou « Proposition enregistrée localement · Pas encore adoptée ». Le mode lecture ne prouve pas qu’une écriture a été validée. Les modifications du code source attendent l’enregistrement effectif de la proposition ; la décision n’intervient qu’une fois la composition par la méthode de saisie terminée. Un clic sur Adopter ou Rejeter conserve la cible du clic et suit le processus de décision d’origine. La réparation du JSON des propositions de monde passe toujours par la file d’attente d’origine, sans contourner la validation des champs (#702/#715/#730/#755/#764).

Si le résultat est inconnu, récupérez d’abord la tâche d’origine. Ne relancez pas d’appel simplement pour relire le résultat. Vérifiez séparément la capacité connue du service, l’utilisation réelle et le récépissé figé. Corriger un ancien quota de test ne signifie pas que la qualité du modèle s’est améliorée. Si la source, la portée ou l’état antérieur d’un champ change, conservez la proposition et ne l’acceptez qu’après une nouvelle vérification.


## <span id="november-25-complete-transport-and-bounded-recovery" class="project-doc-anchor" aria-hidden="true"></span><span id="_25-novembre-transfert-complet-et-recuperation-bornee" class="project-doc-anchor" aria-hidden="true"></span>25 novembre : transfert complet et récupération bornée {#_11月25日-完整传输与有界恢复}

Les ponts pour ordinateur et Android qui prennent en charge la nouvelle sonde de capacités peuvent assembler les requêtes volumineuses en interne, mais le modèle reçoit toujours un seul POST complet. Les anciens ponts utilisent le chemin d’origine et ne considèrent pas le découpage comme une autorisation d’envoyer plusieurs requêtes. Une annulation, des fragments incomplets ou un hachage non concordant bloquent l’envoi. Les limites réelles du réseau, de l’appareil ou du service peuvent toujours entraîner un échec. Si le résultat est inconnu, vérifiez d’abord la tâche et la réponse d’origine, sans cliquer à nouveau. Cette section décrit l’implémentation déjà intégrée. Les performances des requêtes volumineuses sur des appareils physiques et avec des services réels doivent encore faire l’objet de tests d’acceptation dédiés. D’après #618.
