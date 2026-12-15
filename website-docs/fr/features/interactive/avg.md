---
productId: upper.avg
status: preview
lastVerified: 2026-11-25
---
<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="avg-and-visual-novels" class="project-doc-anchor" aria-hidden="true"></span><span id="avg-et-romans-visuels" class="project-doc-anchor" aria-hidden="true"></span>AVG et romans visuels {#avg-与视觉小说}

## <span id="choose-an-available-path-first" class="project-doc-anchor" aria-hidden="true"></span><span id="choisissez-d-abord-une-voie-disponible-des-maintenant" class="project-doc-anchor" aria-hidden="true"></span>Choisissez d’abord une voie disponible dès maintenant {#先选择现在可用的路径}

- Vous voulez finaliser un aperçu avec vos propres dialogues et des ressources existantes ? Commencez par le [tutoriel d’assemblage d’un premier jeu](/fr/guides/avg-first-game). Essayez d’abord les deux configurations prédéfinies, puis modifiez le texte, les règles et les liaisons de scène.
- Vous voulez que le modèle crée des images ou double les répliques une à une ? Consultez d’abord les conditions d’accès dans le [tutoriel sur les ressources multimédias](/fr/guides/avg-ai-media). La génération, l’adoption ou la validation des prototypes peuvent être désactivées. Pouvoir consulter d’anciens enregistrements ou écouter des fichiers audio existants ne signifie pas que de nouvelles tâches peuvent être exécutées.
- Vous voulez poursuivre une histoire existante ? Retrouvez l’enregistrement d’origine dans « Sauvegardes et parcours » et vérifiez d’abord la version d’origine du produit. Réviser une nouvelle version n’écrase pas automatiquement les anciennes sauvegardes.

Les étapes expérimentales ci-dessous ne s’appliquent qu’aux environnements où les capacités de production concernées sont activées. Si elles sont désactivées, conservez d’abord les brouillons et les ressources multimédias existantes ; ne forcez pas l’exécution en modifiant les sauvegardes, les versions des règles ou les enregistrements d’exécution.


Pour votre premier projet, suivez d’abord [Créer votre premier AVG avec vos propres textes et ressources](/fr/guides/avg-first-game) pour réaliser un aperçu jouable, puis [Images et son dans un AVG](/fr/guides/avg-ai-media) pour ajouter des ressources multimédias. Cette page conserve la vue d’ensemble des fonctionnalités et l’historique des corrections. Consultez les deux guides pratiques pour savoir quels boutons utiliser, dans quel ordre valider les propositions et à quelles étapes vous pourriez être bloqué.


## <span id="recommended-workflow" class="project-doc-anchor" aria-hidden="true"></span><span id="etapes-recommandees" class="project-doc-anchor" aria-hidden="true"></span>Étapes recommandées {#推荐流程}

1. Fixez vos objectifs dans « Espace de production → Histoire et expérience » et organisez les embranchements dans « Parcours et objectifs des fins ».
2. Sélectionnez une version du monde, puis utilisez « Discussion du plan » pour valider les propositions et le plan de production.
3. Lancez le « Processus de production » et vérifiez « Graphe narratif et dialogues » et « Variables et fins ».
4. Vérifiez les ressources et les références de mise en scène dans « Décors et sprites de personnages », « Audio et mise en scène » et « Gestion des ressources ».
5. Lancez « Vérification et test de jeu », corrigez les problèmes, puis conservez la version de publication.
6. Jouez dans « Jouer → Scène du joueur » et gérez votre progression dans « Sauvegardes et parcours ».

## <span id="text-and-presentation" class="project-doc-anchor" aria-hidden="true"></span><span id="comment-le-texte-et-la-mise-en-scene-s-articulent" class="project-doc-anchor" aria-hidden="true"></span>Comment le texte et la mise en scène s’articulent {#文本与演出怎样关联}

Les temps forts de l’intrigue peuvent être associés à des éléments de mise en scène comme les décors, les personnages et l’audio. Des ressources manquantes ou des références erronées affectent la mise en scène. La réussite de la génération du texte ne signifie pas que la livraison audiovisuelle est terminée.

Vérifiez que chaque parcours clé permet d’atteindre la fin prévue et confirmez l’état de la scène après le chargement d’une sauvegarde.

## <span id="experimental-images-voice-and-local-prototypes" class="project-doc-anchor" aria-hidden="true"></span><span id="demarche-experimentale-pour-les-images-les-voix-et-les-prototypes-locaux" class="project-doc-anchor" aria-hidden="true"></span>Démarche expérimentale pour les images, les voix et les prototypes locaux {#图片、配音与本地原型的实验流程}

Dans un aperçu de développement disponible, ouvrez le panneau de ressources médias correspondant depuis l’espace de travail de l’auteur. Déterminez d’abord le besoin, l’usage prévu, la source et les droits d’utilisation. Les services d’image et de son se configurent séparément. Enregistrer un besoin n’envoie pas automatiquement de requête.

1. Dans « Production d’images », vous pouvez gérer les arrière-plans, les familles de personnages, les images de référence et les originaux candidats. Les images qui servent uniquement de référence à la génération ne sont pas ajoutées automatiquement à la représentation. Après la génération, consultez d’abord les originaux, leur provenance exacte et l’historique des coûts. Vérifiez ensuite l’usage prévu et les droits d’utilisation, puis sélectionnez explicitement les images à utiliser.
2. Si des retouches localisées sont nécessaires, vérifiez les images d’entrée, la recette et la version produite. Les traitements locaux, comme la composition de zones issues de deux images ou les retouches de premier plan et d’expression, conservent leurs sources et leurs justificatifs. N’adoptez pas directement les résultats si le traitement est incomplet, si la vérification a relevé un problème bloquant ou si la source a expiré. Pouvoir consulter les demandes existantes ne signifie pas que les nouveaux appels de génération d’images sont activés dans l’environnement actuel.
3. Dans « Demandes de doublage réplique par réplique », sélectionnez 1～8 répliques dans les dialogues enregistrés. Vérifiez qui parle, ce que le service prend en charge, les voix autorisées et l’interprétation, puis lancez explicitement la production. Attendez la fin de la production du lot pour écouter chaque réplique, comparer les originaux aux résultats traités et confirmer lesquels retenir. L’apparition des fichiers audio ne signifie pas que la production est terminée.
4. Dans la représentation, vérifiez les liaisons et la superposition à la lecture du doublage, de la musique de fond, des sons d’ambiance et des effets sonores. Retenir un élément audio ne signifie pas que tous les dialogues sont doublés. En cas d’échec ou d’interruption, reprenez aux emplacements d’origine ; les originaux et les versions précédentes sont conservés.
5. Après le test de jeu, sélectionnez une sauvegarde de test terminé dans « Validation de la version du prototype local », vérifiez les parcours et les ressources médias figées, puis enregistrez explicitement le prototype local. Démarrez une sauvegarde distincte à partir de cette version. Créez un nouveau Build pour toute modification ; l’ancienne version n’est pas écrasée.

Lors de la migration, utilisez une [sauvegarde complète](/fr/guides/backup-restore), puis vérifiez les ressources multimédias, les sources et les versions figées après la restauration. Les combinaisons des neuf types de ressources multimédias et les vérifications de restauration du projet ne remplacent pas la validation narrative, visuelle, sonore ou commerciale de chaque œuvre. Référence : [PR #219](https://github.com/yuanbw2025/storyforge/pull/219).

## <span id="current-boundaries" class="project-doc-anchor" aria-hidden="true"></span><span id="limites-actuelles" class="project-doc-anchor" aria-hidden="true"></span>Limites actuelles {#当前边界}

Les œuvres intégrées présentent un résultat jouable à partir d’intrigues et de ressources préparées à la main. Cela ne signifie pas que tout monde puisse produire automatiquement une œuvre de même qualité. Les ressources sonores et visuelles nécessitent des sources licites et une prise en charge effective par les services.

À lire ensuite : [Flux de travail commun aux produits interactifs](/fr/features/interactive/) · [Sauvegarde et restauration](/fr/guides/backup-restore).

## <span id="november-25-compact-library-and-production-pages" class="project-doc-anchor" aria-hidden="true"></span><span id="_25-novembre-bibliotheque-d-œuvres-et-page-de-production-compactes" class="project-doc-anchor" aria-hidden="true"></span>25 novembre : Bibliothèque d’œuvres et page de production compactes {#_11月25日-紧凑作品库与制作页}

La bibliothèque d’œuvres propose une barre compacte pour créer et rechercher des œuvres, un message en l’absence de résultats et une option pour effacer la recherche. Les titres longs s’affichent intégralement sur plusieurs lignes, les zones de production et d’assemblage comportent moins d’espaces vides superflus et les exemples utilisent l’interface compacte du produit. Les dimensions de l’espace de jeu et du texte principal, la gestion des conflits d’enregistrement, le démarrage explicite, la confirmation des propositions et le processus de publication restent inchangés. D’après #585.

## <span id="november-19-draft-deletion-and-libraries" class="project-doc-anchor" aria-hidden="true"></span><span id="_19-novembre-suppression-des-brouillons-et-bibliotheque-des-œuvres" class="project-doc-anchor" aria-hidden="true"></span>19 novembre : suppression des brouillons et bibliothèque des œuvres {#_11月19日-草稿删除与作品库}

Les bibliothèques d’œuvres de jeu de rôle sur table et d’AVG proposent désormais une option de suppression avec confirmation. Pour les aventures textuelles, seuls les brouillons de production qui n’ont pas encore été exécutés peuvent être supprimés. Effectuez d’abord une sauvegarde et vérifiez l’élément ciblé : une fois la suppression confirmée, elle est irréversible. Le monde d’origine, le roman d’origine et les autres œuvres ne seront pas supprimés. La suppression est refusée si l’élément a déjà été exécuté, si sa version a changé ou s’il n’est pas rattaché à l’enregistrement attendu. L’actualisation ne permet pas de contourner ces contrôles. D’après #466.

## <span id="november-13-saving-recovery-and-usage-checks" class="project-doc-anchor" aria-hidden="true"></span><span id="_13-novembre-verification-de-l-enregistrement-de-la-restauration-et-de-l-utilisation" class="project-doc-anchor" aria-hidden="true"></span>13 novembre : vérification de l’enregistrement, de la restauration et de l’utilisation {#_11月13日-保存、恢复与使用核对}

La sauvegarde rapide n’est annoncée comme terminée qu’une fois le point de contrôle effectivement écrit. Il reste possible de sauvegarder pendant la mise à jour de l’état du son. Restaurer ou reprendre la tâche d’origine ne régénère pas les résultats sauvegardés. Après modification des ressources, procédez à une nouvelle validation par rapport à la version d’origine. Pour le traitement local au premier plan, vérifiez les outils réellement installés et le résultat du traitement. Sans résultat valide, ne considérez pas une ancienne image ou un contenu de substitution comme un travail terminé. D’après [#320](https://github.com/yuanbw2025/storyforge/pull/320), [#401](https://github.com/yuanbw2025/storyforge/pull/401) et [#429](https://github.com/yuanbw2025/storyforge/pull/429).


> Aperçu : l’espace de travail de l’auteur, les révisions de production, la publication et les sauvegardes des joueurs sont désormais intégrés. La qualité littéraire et audiovisuelle de la génération généraliste reste à valider pour chaque œuvre.

Accès : « AVG → Bibliothèque d’œuvres ». Vous pouvez commencer par les [œuvres intégrées qui ne nécessitent pas d’API](/fr/guides/examples) pour découvrir le cadre et les choix proposés.
