# Politique de sécurité

StoryForge stocke les manuscrits et les données des projets dans le navigateur de l’utilisateur. Les signalements de sécurité concernant une perte de données, une divulgation involontaire, une corruption des données à l’importation ou à l’exportation, une exposition d’identifiants ou des vulnérabilités dans les dépendances sont considérés comme bloquants pour la publication.

## Version prise en charge

Seuls le dernier commit sur `main` et la dernière version publiée sur GitHub reçoivent des correctifs de sécurité. Si vous utilisez une archive de code source plus ancienne, exportez une sauvegarde JSON avant de mettre à niveau.

## Reporting

N’ouvrez pas de ticket public pour une vulnérabilité exploitable et n’incluez dans aucun signalement de manuscrits réels, de clés API, de jetons d’accès, de fichiers de sauvegarde ni de données personnelles.

Pour ce dépôt, utilisez le signalement privé de vulnérabilités ou la procédure d’avis de sécurité de GitHub. Indiquez les éléments suivants :

- le commit, la version et l’identifiant du build concernés ;
- les étapes de reproduction à l’aide de données synthétiques ;
- les comportements attendu et observé ;
- l’évaluation de l’impact ;
- une proposition de correctif, si disponible.

## Processus de réponse

1. Accusez réception et reproduisez le problème avec des données synthétiques.
2. Classez en priorité les risques liés à la perte de données, aux identifiants, au code distant et à l’intégrité des sauvegardes.
3. Préparez un correctif sur une branche autre que `main` et couvrez-le par des tests de régression.
4. Exécutez l’intégralité de la CI, l’audit des dépendances de production et les tests de navigateur pertinents.
5. Ne publiez le correctif et ne divulguez les détails qu’une fois que les utilisateurs disposent d’un moyen sûr de mettre à niveau leur installation.

Les dépendances de production sont vérifiées avec `npm run check:dependencies`. Toute alerte de sécurité de gravité modérée ou supérieure concernant une dépendance de production bloque la CI jusqu’à la mise à niveau de la dépendance ou à la consignation de l’alerte dans une dérogation architecturale à durée limitée.
