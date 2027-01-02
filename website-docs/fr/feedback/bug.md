---
title: Rapport de bug
description: Envoyer un rapport de bug pour StoryForge
---
<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->

# <span id="bug-report" class="project-doc-anchor" aria-hidden="true"></span><span id="rapport-de-bogue" class="project-doc-anchor" aria-hidden="true"></span>Rapport de bogue {#bug-报告}

## <span id="provide-reproducible-information-not-only-it-does-not-work" class="project-doc-anchor" aria-hidden="true"></span><span id="donnez-assez-de-details-pour-reproduire-le-probleme-plutot-que-d-ecrire-simplement-«-ca-ne-marche-pas-»" class="project-doc-anchor" aria-hidden="true"></span>Donnez assez de détails pour reproduire le problème, plutôt que d’écrire simplement « ça ne marche pas » {#填写到可以复现-而不是只写-不能用}

1. Recherchez d’abord le même problème. Si le symptôme, la version et les conditions de déclenchement correspondent, vous pouvez compléter le ticket d’origine. Si vous n’êtes pas sûr que la cause soit la même, précisez les différences.
2. Indiquez le point d’accès et le symptôme dans le titre, par exemple « Message d’échec de l’enregistrement après adoption au chapitre 2 de Fiction longue ». Renseignez la version, le système, le mode d’exécution et les modules concernés. Pour un problème lié au modèle, indiquez le type de service et le nom du modèle, mais pas la clé.
3. Décrivez les étapes de reproduction dans l’ordre des clics : quelle œuvre de test ouvrir, à quelle page accéder, quelle action effectuer et à quel moment l’erreur survient. Indiquez séparément le résultat attendu et le résultat obtenu, sans présenter une cause supposée comme un fait.
4. Dans les captures d’écran ou les journaux, conservez le message d’erreur et le contexte nécessaire, mais retirez les informations de compte, les clés, les manuscrits privés et tout ce que vous ne souhaitez pas rendre public. Ne téléversez pas votre seule sauvegarde.
5. Vérifiez le formulaire ci-dessous avant de l’envoyer, puis conservez le lien du ticket renvoyé en cas de succès. En cas de délai dépassé ou de résultat inconnu, vérifiez d’abord l’accusé de réception et le ticket d’origine, puis réessayez avec le même brouillon pour éviter les doublons.

Cette page web crée une **issue GitHub publique**. Dans l’application, « Problèmes et suggestions » envoie les retours dans la boîte de réception privée des responsables de la maintenance : la visibilité n’est donc pas la même. Si vous faites appel à un agent local, vous pouvez lui demander de rechercher les doublons, de retirer les informations sensibles avant d’envoyer votre retour directement par le canal officiel, puis de vous communiquer le numéro ou le lien. Inutile de relayer le message dans la discussion de groupe.


## <span id="retrouver-le-suivi-apres-une-coupure-et-comprendre-les-messages-non-lus" class="project-doc-anchor" aria-hidden="true"></span>Retrouver le suivi après une coupure et comprendre les messages non lus {#断网后怎样查看进展-为什么标为已读后还有未读}

1. À l’envoi dans l’application, cochez « Recevoir les avancées concernant ce retour ». Dans le navigateur ou le client d’origine, ouvrez « Paramètres généraux → Problèmes et suggestions → Mes retours ». Retrouvez le signalement par son titre et son numéro de reçu. Vous pouvez aussi cliquer sur « Voir mes retours » dans la notification.
2. Hors ligne, consultez les entrées enregistrées. Après la reconnexion, attendez que « Vérifier l’avancement » soit disponible et cliquez dessus si besoin. La fenêtre ouverte depuis une notification reste visible même si une page en arrière-plan ne se charge pas. Inutile de renvoyer le signalement.
3. « Plus tard » masque seulement la notification. « Marquer comme lu » confirme la lecture de la mise à jour affichée pour ce signalement. Si vous lisiez un avis d’enquête pendant qu’une autre fenêtre recevait le résultat, celui-ci reste non lu. Lisez-le puis marquez-le comme lu.
4. Pour ne plus recevoir de nouvelles de ce signalement, cliquez sur « Arrêter le suivi et retirer » dans son entrée. Hors ligne, l’opération se termine à la reconnexion. Le marquage et l’arrêt du suivi interrogent uniquement l’entrée choisie. Traitez les autres séparément.

## <span id="pourquoi-la-verification-de-l-avancement-peut-prendre-du-temps" class="project-doc-anchor" aria-hidden="true"></span>Pourquoi la vérification de l’avancement peut prendre du temps {#点了检查进展-为什么还要等}

Dans « Mes retours », cliquez une fois sur « Vérifier l’avancement ». Si une requête est en cours dans une autre fenêtre ou en arrière-plan, le contrôle manuel attend puis vérifie les entrées restantes, y compris celles dont le suivi automatique est en pause. Retrouvez la dernière réponse avec le numéro de reçu pour éviter un doublon.

Après « Arrêter le suivi et retirer », l’entrée peut rester visible en attendant la confirmation du serveur. Restez en ligne pour la prochaine tentative. Vous pouvez consulter les autres retours. Un échec ne confirme pas l’arrêt du suivi.

## <span id="november-27-follow-up-my-feedback-network-state" class="project-doc-anchor" aria-hidden="true"></span><span id="ajout-du-27-novembre-etat-de-la-connexion-de-«-mes-retours-»" class="project-doc-anchor" aria-hidden="true"></span>Ajout du 27 novembre : état de la connexion de « Mes retours » {#_11月27日追加-我的反馈-联网状态}

Dans « Mes retours », le bouton « Vérifier l’avancement » et le message hors ligne se mettent à jour dès que la connexion est perdue ou rétablie. Hors ligne, les entrées existantes restent disponibles et aucune demande de vérification n’est envoyée. Une fois la connexion rétablie, le processus de rattrapage existant reprend dans les limites prévues. Le statut de lecture, la déduplication des rappels, l’arrêt du suivi et les durées de conservation restent inchangés. Si le message hors ligne s’affiche, vérifiez d’abord votre connexion et ne signalez pas plusieurs fois le même bogue. D’après le ticket #691.


Dans la mesure du possible, décrivez le problème de façon à ce qu’il puisse être reproduit, indiquez les étapes à suivre et précisez le résultat attendu. Avant d’envoyer des captures d’écran ou des journaux, retirez les informations sensibles, telles que les clés API, les jetons et les mots de passe.

Dans la v4.0.2, vous pouvez remplir le formulaire et confirmer son envoi dans « Paramètres généraux → Problèmes et suggestions → Signaler un problème ». Les retours envoyés depuis l’application arrivent dans la boîte de réception privée du responsable de la maintenance. Vous pouvez aussi proposer directement une fonctionnalité via « Suggérer une fonctionnalité », même si l’application n’a pas planté. Vous pouvez consulter le résumé du plantage avant de décider de le joindre ou non. Voir les [instructions](/fr/guides/troubleshooting#下载版的问题与故障反馈).

Suivi des retours : lors de l’envoi, vous pouvez sélectionner « Recevoir les mises à jour sur le traitement de ce retour » pour chaque élément. Dans « Mes retours », vous pouvez ensuite voir quels retours ont été pris en charge, sont en cours d’analyse ou ont été intégrés et attendent leur publication, ainsi que les versions correctives vérifiées. L’application effectue une vérification bornée au démarrage, au retour au premier plan ou à la connexion à Internet. « Voir plus tard » empêche le même avis de réapparaître ; « Marquer comme lu » est enregistré séparément. La réception immédiate n’est pas garantie lorsque l’application est fermée. Accédez à « Paramètres généraux → Problèmes et suggestions → Mes retours ». Pour les versions disponibles et la procédure de mise à niveau sûre, consultez [Compatibilité des versions](/fr/updates/compatibility).

Les données de suivi sont conservées uniquement dans le navigateur ou le client actuel, pendant 90 jours au maximum. Effacer les données du navigateur entraîne la perte des justificatifs d’accès. Vous pouvez arrêter le suivi ; hors ligne, le retrait restera en attente. L’expiration ou l’indisponibilité ne signifie pas que le problème a été résolu. Les retours pour lesquels vous n’aviez pas choisi de suivi ne vous seront pas automatiquement rattachés.

**Le formulaire web ci-dessous crée un ticket public sur GitHub.** Si vous utilisez « Ouvrir le formulaire officiel de retour avec le résumé », vérifiez les « Informations complémentaires » avant l’envoi et supprimez ce que vous ne souhaitez pas rendre public. Pour les détails sur la confidentialité, consultez le [contrat d’utilisation du client](/fr/guides/privacy#开发中的应用内反馈与使用统计).

<FeedbackForm type="bug" />
