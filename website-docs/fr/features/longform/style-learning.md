<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="style-learning-and-interactive-calibration" class="project-doc-anchor" aria-hidden="true"></span><span id="apprentissage-du-style-d-ecriture-et-calibrage-des-interactions" class="project-doc-anchor" aria-hidden="true"></span>Apprentissage du style d’écriture et calibrage des interactions {#文风学习与互动校准}

## <span id="choosing-samples-and-evaluating-the-result" class="project-doc-anchor" aria-hidden="true"></span><span id="quels-exemples-choisir-et-comment-verifier-les-acquis-ensuite" class="project-doc-anchor" aria-hidden="true"></span>Quels exemples choisir et comment vérifier les acquis ensuite {#选什么样的样本-以及学完怎样验收}

Préparez un court exemple avant-après pour une même tâche d’écriture. Par exemple, remplacez « Elle était furieuse et se sentait trahie » par « Elle a remis la clé au coin de la table sans plus le regarder », puis expliquez : « Exprimez les émotions par les gestes et les pauses, conservez les événements et n’ajoutez pas de nouvelles motivations. » Cet exemple illustre un choix d’écriture : il ne s’agit pas d’imposer ce style à toutes les œuvres.

Avant de lancer l’apprentissage, vérifiez que vous êtes dans la bonne œuvre et enregistrez les chapitres ou les comparaisons que vous approuvez. Si le profil en attente de confirmation indique « interdire la description des pensées et des émotions » au lieu de « expliquer moins », corrigez-le avant de le confirmer. Après confirmation, vérifiez le profil finalisé et activez l’injection. Pour le calibrage interactif, utilisez également des textes courts de sujet et de longueur comparables. Évitez d’évaluer une longue scène de guerre à partir d’un extrait de dialogue.

Si le résultat ne vous convient pas, notez les écarts précis, ajustez les échantillons, puis décidez s’il faut relancer l’apprentissage. Vous pouvez désactiver l’injection tout en conservant le profil pour le comparer ; ne supprimez pas d’abord tous les échantillons. La suppression efface à la fois le profil de cette œuvre, les échantillons et les retours de calibrage. Faites une sauvegarde avant de prendre votre décision.


## <span id="run-one-learning-and-calibration-cycle" class="project-doc-anchor" aria-hidden="true"></span><span id="effectuer-une-session-pratique-d-apprentissage-et-de-calibrage" class="project-doc-anchor" aria-hidden="true"></span>Effectuer une session pratique d’apprentissage et de calibrage {#实际做一次学习与校准}

1. Enregistrez d’abord des chapitres peaufinés ou des exemples avant et après révision qui reflètent votre style. Expliquez pourquoi vous avez apporté ces modifications ; ne sélectionnez pas uniquement des brouillons de l’IA qui n’ont pas été relus.

2. Vérifiez les textes disponibles sur la page d’apprentissage du style, puis cliquez sur « Apprendre mon style d’écriture en un clic » ou « Réapprendre mon style d’écriture ». Attendez que le modèle vous propose un profil de style à confirmer. Le profil officiel n’a pas encore été remplacé.

3. Relisez et modifiez le profil, puis confirmez-le explicitement. N’activez « Injection active » que si le profil est nécessaire en aval. La présence d’un profil ne garantit pas qu’il sera lu à chaque appel.

4. Saisissez un texte court dans « Calibrage interactif ». Une fois le résultat généré, comparez-le à l’original et notez s’il s’en rapproche ou s’il nécessite encore des ajustements, ainsi que les raisons. Vous pouvez enregistrer une révision approuvée comme échantillon, puis décider de relancer ou non l’apprentissage du style. Le calibrage n’écrase pas directement les chapitres.


Accès : Espace Fiction longue → Apprentissage du style. Cette fonction rassemble les habitudes d’écriture que vous approuvez dans un profil stylistique propre à l’œuvre en cours, qui sert de référence pour les générations suivantes. Elle n’entraîne ni n’affine le modèle et ne réécrit pas automatiquement les passages déjà terminés.

## <span id="what-it-learns-from" class="project-doc-anchor" aria-hidden="true"></span><span id="ce-que-vous-allez-apprendre" class="project-doc-anchor" aria-hidden="true"></span>Ce que vous allez apprendre {#学习什么}

Le corpus s’appuie sur les chapitres que vous avez déjà retravaillés et sur les exemples enregistrés qui comparent les versions avant et après révision. Les chapitres doivent avoir le statut « Révisé », « Peaufiné » ou « Finalisé » ; un premier jet ne reflète pas forcément le style que vous souhaitez conserver.

Un exemple de révision comprend les versions avant et après, ainsi qu’une note de l’auteur. Une note comme « Supprimer le commentaire explicatif et laisser les gestes exprimer l’émotion » explique mieux vos choix que l’enregistrement des deux versions seules. Vous pouvez actuellement enregistrer 8 ensembles d’exemples. Ceux qui comportent une note de l’auteur sont consultés en priorité. Le nombre et la longueur des exemples réellement ajoutés au contexte à chaque passe sont limités ; reportez-vous aux indications de l’interface.

## <span id="the-profile-and-its-switch-are-separate" class="project-doc-anchor" aria-hidden="true"></span><span id="les-profils-et-les-boutons-d-activation-sont-deux-choses-distinctes" class="project-doc-anchor" aria-hidden="true"></span>Les profils et les boutons d’activation sont deux choses distinctes {#画像与开关是两回事}

Cliquez sur « Apprendre mon style d’écriture en un clic » ou « Réapprendre mon style d’écriture » pour obtenir d’abord un « Profil de style d’écriture en attente de confirmation ». Tant que vous ne l’aurez pas confirmé, le profil confirmé ne sera pas remplacé et l’injection en aval ne sera pas activée.

Après confirmation, vous pouvez modifier le profil dans « Mon profil de style d’écriture ». Les modifications sont enregistrées lorsque le champ perd le focus. Les états « Injection activée » et « Désactivée » déterminent si le profil est utilisé lors des générations ultérieures qui le prennent en charge. La désactivation conserve le profil ; la suppression efface le profil de l’œuvre en cours ainsi que ses échantillons de révision et ses retours de calibrage.

Ne supposez pas que chaque appel à l’IA s’appuiera sur le profil simplement parce qu’il existe. Son utilisation dépend toujours du but de la tâche et du contexte réel.

## <span id="test-it-with-interactive-calibration" class="project-doc-anchor" aria-hidden="true"></span><span id="evaluer-les-resultats-par-un-etalonnage-interactif" class="project-doc-anchor" aria-hidden="true"></span>Évaluer les résultats par un étalonnage interactif {#用互动校准判断效果}

« Calibrage interactif » accepte un court passage, actuellement limité à 1 600 caractères. La génération réécrit uniquement ce passage pour tester le profil ; elle ne remplace pas directement le chapitre.

Comparez la réécriture au texte original, indiquez « Plus proche » ou « À ajuster encore », puis précisez pourquoi. Vous pouvez enregistrer les modifications que vous approuvez réellement sous forme d’exemples avant-après pour qu’elles servent de référence lors du prochain apprentissage. Enregistrer un retour ne signifie pas que le profil a déjà été régénéré.

## <span id="division-of-responsibilities" class="project-doc-anchor" aria-hidden="true"></span><span id="repartition-des-responsabilites-avec-les-autres-fonctionnalites" class="project-doc-anchor" aria-hidden="true"></span>Répartition des responsabilités avec les autres fonctionnalités {#与其他功能的分工}

| Fonctionnalité | Rôle principal |
| --- | --- |
| Règles d’écriture | Définir le point de vue, le ton, les interdits et les exigences propres à l’œuvre |
| Profil de style d’écriture | Résumer les usages de langue et d’expression que vous approuvez |
| Analyse des références du projet | Étudier la structure et les procédés d’œuvres précises ainsi que la documentation de recherche |
| Exigences pour cette génération | Préciser ce qui peut être modifié cette fois-ci et ce qui doit être conservé |

Si les trois entrent en conflit, organisez d'abord les exigences pour éviter une génération par essai répétée. L'apprentissage et la calibration invoquent tous deux des modèles ; sélectionner un petit corpus représentatif est plus facile à juger l'effet que l'analyse répétée indiscriminée.

À consulter également : [Références du projet](/fr/features/longform/references) · [Coûts](/fr/guides/token-cost).

## <span id="when-sample-statistics-show-not-recorded" class="project-doc-anchor" aria-hidden="true"></span>Les statistiques de l’échantillon affichent « Non enregistré » {#sample-statistics-not-recorded}

Si le nombre de chapitres ou de caractères de l’échantillon manque dans un profil de style existant, la statistique correspondante affiche « Non renseigné ». Le profil reste consultable et modifiable ; les modifications sont enregistrées lorsque le champ perd le focus. Il n’est pas nécessaire de supprimer le profil ou de relancer l’analyse du style pour compléter les statistiques. « Non renseigné » ne signifie pas que le profil est absent et n’entraîne pas le remplissage automatique des données de l’œuvre. Les zéros et autres valeurs numériques valides déjà présents sont affichés tels quels. Rouvrez la page pour vérifier le contenu, puis utilisez « Injection active » ou « Désactivée » pour décider si le profil doit servir aux prochaines générations.

Fondement du correctif : [PR #171](https://github.com/yuanbw2025/storyforge/pull/171).
