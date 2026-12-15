---
title: Guide d’utilisation du bot StoryForge
description: Archive des instructions d’utilisation du bot de groupe QQ, désormais désactivé
lastVerified: 2026-12-02
---
<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->

# <span id="storyforge-qq-bot-guide" class="project-doc-anchor" aria-hidden="true"></span><span id="guide-d-utilisation-du-bot-storyforge" class="project-doc-anchor" aria-hidden="true"></span>Guide d’utilisation du bot StoryForge {#故事熔炉-bot-使用说明}

::: warning Service désactivé : les informations ci-dessous sont fournies à titre historique uniquement
Le bot du groupe QQ a été retiré le 28 novembre 2026 sur décision de l’équipe de maintenance. Il ne répond plus aux questions, ne génère plus d’images et n’envoie plus de notifications de mise à jour. Ne suivez plus les instructions ci-dessous pour chercher le bot ou attendre dans la file. Pour les problèmes liés au projet, utilisez le [canal officiel de retour](/fr/feedback/). Pour les mises à jour, consultez le [journal des modifications](/fr/updates/changelog). Le mode d’emploi du 12 octobre est conservé ci-dessous pour aider à reconnaître les anciennes entrées.
:::


Ce qui suit décrit une fonctionnalité qui n’est plus en service. Le bot StoryForge était l’assistant du projet StoryForge dans les groupes QQ. Il proposait **des réponses aux questions sur le projet, des notifications de mise à jour et la génération d’images à partir de texte**. Cet article concerne les groupes dans lesquels le bot avait été ajouté et configuré par les responsables de la maintenance. Son contenu a été vérifié par rapport aux fonctionnalités en service le **12 octobre 2026**.

Cet assistant de groupe fonctionne de manière autonome. Les membres du groupe n’ont pas besoin de saisir de clé API de modèle, et l’assistant ne peut ni lire ni manipuler les œuvres que vous avez enregistrées dans l’application StoryForge. Pour les paramètres de modèle dans l’application, consultez [Configuration des modèles et des API](/fr/getting-started/model-config).

## <span id="_1-mention-the-bot" class="project-doc-anchor" aria-hidden="true"></span><span id="_1-comment-appeler-le-bot" class="project-doc-anchor" aria-hidden="true"></span>1. Comment appeler le bot {#_1-怎么叫机器人}

Saisissez `@` dans le champ de message de QQ et sélectionnez **« 故事熔炉bot »** dans la liste des membres. Vous pouvez aussi rechercher le bot avec des mots-clés comme « 故事 » ou « 熔炉 », puis le sélectionner. Saisissez ensuite une question ou une commande.

**Vous devez sélectionner le bot.** Copier simplement le texte `@故事熔炉bot` des exemples ci-dessous risque de ne pas le déclencher. Le bot n’intervient pas spontanément dans une discussion ordinaire. Mentionnez-le avec @ avant de poser une question ou d’utiliser une commande.

## <span id="_2-project-q-a" class="project-doc-anchor" aria-hidden="true"></span><span id="_2-questions-et-reponses-sur-le-projet" class="project-doc-anchor" aria-hidden="true"></span>2. Questions et réponses sur le projet {#_2-项目答疑}

Posez votre question en mentionnant directement le bot avec @. Aucune commande supplémentaire n’est nécessaire. Par exemple :

```text
@故事熔炉bot Qu’est-ce que StoryForge ? Comment faire mes premiers pas ?
@故事熔炉bot Comment configurer un modèle ?
@故事熔炉bot Comment sauvegarder et exporter mes œuvres ?
@故事熔炉bot Quelles fonctionnalités ont été mises à jour récemment ?
```

Nous répondons aux questions sur le projet, ses fonctionnalités et ses limites, la prise en main, l’installation, la configuration des modèles, la sauvegarde et l’exportation, les problèmes courants et l’avancement du développement. En cas de problème, indiquez **la fonctionnalité concernée, les étapes suivies et le texte du message d’erreur**.

Les réponses aux questions générales ne prennent actuellement en compte que les **1 000 premiers caractères** de chaque question. Si un journal d’erreurs est long, résumez d’abord le problème, puis transmettez les informations nécessaires en plusieurs messages. Cette limite ne s’applique pas aux descriptions utilisées pour générer des images.

Le bot peut s’appuyer sur **les messages pertinents de la discussion de groupe des 10 dernières minutes** pour comprendre le contexte, mais il ne retient pas l’intégralité des échanges et n’a pas de mémoire à long terme des discussions. Ses réponses s’appuient sur la base de connaissances publique et les ressources sur GitHub. Les affirmations des membres du groupe ne remplacent pas les faits vérifiés sur le projet.

La synchronisation des informations peut prendre du temps et les réponses peuvent être erronées. La mise à jour de la branche principale du code, la publication d’une nouvelle version et le déploiement sur le site officiel sont des états distincts. Une réponse ne garantit pas qu’une fonctionnalité est déjà en ligne.

## <span id="_3-public-commands" class="project-doc-anchor" aria-hidden="true"></span><span id="_3-instructions-publiques" class="project-doc-anchor" aria-hidden="true"></span>3. Instructions publiques {#_3-公开指令}

Commencez chaque commande par une @mention du bot.

| Commande | Utilité |
| --- | --- |
| `/帮助` | Consulter les instructions et les commandes destinées aux membres ordinaires |
| `/状态` | Vérifier si les questions-réponses sont activées et consulter l’état des abonnements aux mises à jour et de la synchronisation de la base de connaissances |
| `/最新` | Consulter les dernières mises à jour synchronisées de la branche principale sur GitHub, des paquets de publication et du site officiel |
| `/生图` description | Générer une image à partir d’une description textuelle complète |

Par exemple : `@故事熔炉bot /最新`.

## <span id="_4-text-to-image-generation" class="project-doc-anchor" aria-hidden="true"></span><span id="_4-generation-d-images-a-partir-de-texte" class="project-doc-anchor" aria-hidden="true"></span>4. Génération d’images à partir de texte {#_4-文字生图}

### <span id="basic-use-and-resolution" class="project-doc-anchor" aria-hidden="true"></span><span id="utilisation-de-base-et-dimensions" class="project-doc-anchor" aria-hidden="true"></span>Utilisation de base et dimensions {#基本用法与尺寸}

```text
@故事熔炉bot /生图 Un chat roux est assis près d’une fenêtre et regarde le ciel étoilé, dans le style d’un album illustré, sans texte
@故事熔炉bot /生图 16:9 Une ville flottante au-dessus d’une mer de nuages, lumière du matin, rendu cinématographique
@故事熔炉bot /生图 4K 2:3 Un adulte portant un trench-coat bleu foncé, cadré en pied, les deux pieds et les chaussures entièrement dans le cadre, photographie réaliste
```

- Générez **une seule image** à la fois et envoyez directement l’image, pas un lien.
- À défaut de précision, **le rapport d’image est choisi automatiquement d’après la description et la taille par défaut est de 2K**. Vous pouvez indiquer `1K、2K、3K、4K` ; la taille et le rapport d’image peuvent être indiqués dans l’ordre de votre choix.
- Rapports d’image pris en charge : `1:1、16:9、9:16、3:4、4:3、2:3、3:2、21:9`. Il s’agit des rapports et des tailles proposés par le modèle ; aucune dimension exacte en pixels choisie librement n’est garantie.
- **Le bot n’impose aucune limite de caractères aux prompts et ne tronque pas lui-même les descriptions d’images**. La limite par message de QQ et celles du service de modèle restent applicables. Si la description devient trop longue, indiquez d’abord les exigences essentielles et évitez les répétitions ou les contradictions.
- Les formes `/生图，` description et `/生图：` description sont acceptées. La commande `/生图` reste obligatoire : écrire seulement « Dessine-moi une image » ne lance pas la génération.
- Seule **la génération d’images à partir de texte** est actuellement prise en charge. Il n’est pas possible d’importer une image de référence pour la retoucher, et le bot n’ajoute pas automatiquement à la description le contexte ni les images de la conversation de groupe. Indiquez toutes vos exigences dans chaque commande.

### <span id="automatic-prompt-refinement" class="project-doc-anchor" aria-hidden="true"></span><span id="affinage-automatique-des-prompts" class="project-doc-anchor" aria-hidden="true"></span>Affinage automatique des prompts {#自动细化提示词}

Avant la génération, le robot complète les exigences non précisées concernant la composition, les proportions, le style, l’arrière-plan, l’éclairage et la qualité de l’image, tout en conservant intégralement la description d’origine. **Les exigences explicites de l’utilisateur sont prioritaires**.

Par exemple, si la description d’un personnage mentionne des talons hauts, des chaussures et des chaussettes ou des jambes mises en valeur sans préciser le cadrage, un portrait en pied sera privilégié. Si vous écrivez explicitement « portrait à mi-corps », ce cadrage sera conservé. Si les chaussures doivent apparaître, écrivez « en pied, les deux pieds et les chaussures entièrement dans le cadre », sans ajouter « portrait à mi-corps ».

Si le service d’affinage échoue, la génération se poursuit avec le modèle de base, et la description du résultat le signale. L’affinage et la génération d’images sont tous deux assurés par le service de modèles Agnes ; rien ne garantit que chaque image reproduise fidèlement tous les détails.

### <span id="queue-and-result-attribution" class="project-doc-anchor" aria-hidden="true"></span><span id="mise-en-file-d-attente-et-attribution-des-resultats" class="project-doc-anchor" aria-hidden="true"></span>Mise en file d’attente et attribution des résultats {#排队与结果归属}

La tâche n’est acceptée que lorsque vous recevez « **Ajout à la file de génération d’images** » avec un numéro de tâche. La notification indique combien de tâches précèdent la vôtre.

- Une même personne peut envoyer plusieurs **descriptions différentes** à la suite, par exemple une pour un chat orange, une pour un chat jaune et une pour un chat noir, sans attendre que l’image précédente soit prête.
- Une seule image est générée à la fois, tous groupes confondus, et les demandes sont traitées dans leur ordre d’arrivée. **Le nombre de tâches non terminées est limité à 5 par personne dans un même groupe, à 10 dans ce groupe et à 20 au total**.
- Une description identique envoyée par le même membre n’est pas acceptée si elle est déjà en file d’attente ou en cours de génération, ni dans les 60 secondes suivant son acceptation. Ce délai ne s’applique pas aux descriptions différentes, et plusieurs membres peuvent chacun envoyer la même description.
- En cas de doublon ou si la file est pleine, le bot explique la raison et indique : « **Cette demande n’a pas été mise en file d’attente** ». Ces demandes ne seront pas ajoutées automatiquement plus tard. Renvoyez-les une fois les conditions remplies. Chaque personne reçoit au maximum un message explicatif toutes les 30 secondes ; renvoyer sans cesse la même demande ne déclenche pas un message à chaque fois.
- Une fois la génération terminée, **l’image, le numéro de tâche, le résumé de la description et le pseudonyme de la personne qui a envoyé la demande (si QQ le fournit) sont réunis dans un seul résultat associant image et texte**. Pour l’instant, un simple pseudonyme indique à qui appartient le résultat. Les notifications par mention @ native de QQ et les citations du message d’origine ne sont pas fiables. Vérifiez le numéro de tâche et la description pour identifier l’image.

Le temps d’attente dans la file s’ajoute au délai de traitement. L’affinage et la génération peuvent prendre plusieurs dizaines de secondes, voire davantage : le résultat n’est pas immédiat. Ne soumettez pas de nouveau la même tâche simplement parce que l’image n’est pas encore prête. Une attente prolongée peut aussi dépasser le délai autorisé par QQ pour répondre à la commande d’origine. La livraison du résultat dépend en définitive des autorisations et des restrictions de la plateforme.

### <span id="upload-and-delivery-failures" class="project-doc-anchor" aria-hidden="true"></span><span id="que-faire-si-le-televersement-ou-l-envoi-echoue" class="project-doc-anchor" aria-hidden="true"></span>Que faire si le téléversement ou l’envoi échoue ? {#上传与发送失败怎么办}

| Message ou situation | Signification et marche à suivre |
| --- | --- |
| Nouvelle tentative de transfert, une seule fois | L’image a été générée, mais une erreur réseau temporaire a interrompu son transfert vers QQ. Le robot réessaiera une fois avec la même image. Patientez. |
| Image générée, mais échec du transfert vers QQ | Le transfert n’a toujours pas abouti. L’image n’a pas été envoyée au groupe et la tâche est terminée. Vous pourrez soumettre de nouveau la demande plus tard. |
| Envoi refusé par QQ, avec un code d’erreur | La génération et le transfert ont abouti, mais la plateforme a refusé l’envoi final au groupe. La tâche est terminée. Modifiez la description puis soumettez de nouveau la demande, ou communiquez au responsable le numéro de tâche et le code d’erreur. |
| Résultat de génération incertain | Une étape, par exemple l’appel à l’API de génération, n’a pas renvoyé de résultat vérifiable. L’image ne sera pas régénérée automatiquement. Consultez les messages du groupe plus tard avant de décider de soumettre à nouveau la demande. |
| Aucune réponse | Vérifiez que vous avez bien mentionné le robot avec @ et utilisé `/生图`. Consultez les avis de mise en file ou de refus, patientez un peu puis utilisez `/状态`. Évitez les envois répétés. |

En cas d’échec temporaire du téléversement, une seule nouvelle tentative est possible, avec un délai d’attente maximal de 60 secondes par tentative. Cette nouvelle tentative réutilise uniquement l’image déjà générée et **ne génère pas de nouvelle image**. Aucun nouvel envoi automatique n’a lieu en cas de problème d’autorisation, de quota ou de refus explicite. Si l’on ne sait pas si l’envoi final au groupe a abouti, il ne sera pas répété sans confirmation. Une fois l’échec confirmé, le blocage anti-doublon est levé pour cette description et le traitement du reste de la file reprend. Si un responsable de la maintenance suspend le service ou si celui-ci redémarre pendant la génération, certaines tâches peuvent s’arrêter et ne seront pas relancées automatiquement.

## <span id="_5-updates-and-knowledge-synchronization" class="project-doc-anchor" aria-hidden="true"></span><span id="_5-notifications-de-mise-a-jour-et-synchronisation-des-ressources" class="project-doc-anchor" aria-hidden="true"></span>5. Notifications de mise à jour et synchronisation des ressources {#_5-更新通知与资料同步}

Une fois que le responsable a activé l’abonnement aux mises à jour pour ce groupe :

- Le journal des mises à jour de la base de connaissances est vérifié chaque jour à **20 h 00, heure de Pékin**. Une notification n’est envoyée que si de nouvelles entrées sont présentes.
- Les mises à jour de la branche principale sur GitHub et des paquets de publication sont vérifiées séparément, normalement toutes les **5 minutes** environ.
- Les mises à jour antérieures à l’abonnement ne sont pas envoyées rétroactivement. Modifier uniquement le texte d’une ancienne entrée ne déclenche pas de notification de nouvelle entrée.
- Sur QQ, le bot doit être autorisé à envoyer des messages de sa propre initiative. La réception des notifications dépend aussi des autorisations et des limites d’envoi de la plateforme. Si vous ne recevez pas de notification, mentionnez le bot avec @ et utilisez `/最新` pour consulter les mises à jour à la demande.

Les ressources d’aide sont entièrement synchronisées environ toutes les **30 minutes**, et la page du journal des modifications s’actualise normalement environ toutes les **5 minutes**. En cas de panne réseau, les ressources précédentes restent disponibles. En cas de retard important, un avertissement signale qu’elles peuvent ne plus être à jour. La documentation nouvellement téléversée dans la base de connaissances n’apparaît pas forcément immédiatement dans l’index de l’aide.

## <span id="_6-flood-protection-and-privacy" class="project-doc-anchor" aria-hidden="true"></span><span id="_6-prevention-de-l-afflux-de-messages-et-confidentialite" class="project-doc-anchor" aria-hidden="true"></span>6. Prévention de l’afflux de messages et confidentialité {#_6-防刷屏与隐私}

- Le nombre de questions n’est pas limité par jour. Pour les questions ordinaires, **un délai de 10 secondes s’applique dans un même groupe et de 15 secondes pour un même membre**. La file d’attente et la limitation de la cadence d’envoi offrent une protection supplémentaire ; les demandes trop rapprochées peuvent être ignorées.
- La génération d’images suit les règles distinctes de mise en file d’attente et de protection contre les doublons décrites ci-dessus. Une nouvelle tentative de téléversement ne sollicite pas de nouveau le modèle de génération d’images.
- Aucun message texte du bot dans les groupes ne contient de lien. Seul le nom des documents sources est affiché. Les liens web de cette page sont destinés à être utilisés lors de la consultation de la base de connaissances.
- Les messages ordinaires des groupes des 10 dernières minutes sont conservés temporairement dans la mémoire du serveur. Ils sont supprimés à expiration et effacés au redémarrage. Aucun historique à long terme des conversations de groupe n’est conservé. Les questions adressées au bot par @mention et les descriptions d’images en attente de traitement sont placées brièvement dans la file privée de tâches du serveur. Le texte original est supprimé une fois la tâche terminée, qu’elle ait abouti ou non. Les données d’exploitation, notamment les identifiants des tâches, leurs états, les journaux d’envoi et, pour certaines tâches, les pseudonymes des personnes qui les ont soumises, sont conservées.
- Pour répondre aux questions, **la question en cours, les extraits pertinents de la conversation de groupe et les ressources publiques sont envoyés à Agnes**. Pour générer une image, la description textuelle est envoyée à Agnes pour qu’elle l’affine et génère l’image. Les images générées transitent en mémoire et sont téléversées sur QQ pour être publiées dans le groupe. Elles ne sont enregistrées ni sur le site officiel ni dans la base de connaissances du projet. Pour conserver une image à long terme, enregistrez vous-même celle que vous avez reçue dans QQ.

**N’envoyez pas de clés API, de mots de passe, de manuscrits privés ni d’autres informations sensibles.** Le robot ne peut ni intervenir sur les serveurs, ni modifier des projets, ni effectuer des tâches administratives pour qui que ce soit. Il ne peut pas non plus accéder directement aux œuvres personnelles ou aux fichiers locaux. Le fait que l’assistant du groupe puisse générer des images ne signifie pas que l’application web StoryForge bénéficie automatiquement du même service.
