<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="make-and-verify-your-first-text-open-world" class="project-doc-anchor" aria-hidden="true"></span><span id="creez-et-validez-votre-premier-monde-ouvert-textuel" class="project-doc-anchor" aria-hidden="true"></span>Créez et validez votre premier monde ouvert textuel {#制作并验证第一个文字开放世界}

Les captures ci-dessous ont été prises le 2 décembre 2026 dans la version de développement exécutée localement, avec un espace de démonstration fictif et isolé et des œuvres intégrées. Cliquez sur une image pour l’agrandir et aidez-vous de la légende pour repérer le bouton correspondant. Le plan de l’auteur, les vérifications préalables et les parties dans les œuvres intégrées sont indiqués séparément. Les noms de domaine utilisés pour la connexion ont été masqués.

Ce tutoriel part d’un monde et d’objectifs de portée limitée, puis vous guide à travers la production, les vérifications, la publication, les sauvegardes des joueurs et la validation humaine après publication. Les mondes ouverts textuels sont actuellement en préversion. « Ouvert » ne signifie ni que la génération est illimitée ni que l’IA peut contourner les règles pour modifier l’état du joueur.

Si vous souhaitez simplement vous familiariser avec l’interface de jeu, ouvrez la page joueur de « Monde ouvert textuel » et choisissez « Essayer La Crête du sel : La nuit où l’eau a cessé de couler » ou « Jeux narratifs intégrés ». Ces œuvres prêtes à jouer ne nécessitent pas de configurer un modèle au préalable, et la progression y est sauvegardée séparément. Elles ne signifient pas que votre propre œuvre a été réalisée ou validée.

## <span id="_1-limit-the-goal-to-one-checkable-region" class="project-doc-anchor" aria-hidden="true"></span><span id="_1-commencez-par-ramener-l-objectif-a-un-perimetre-verifiable" class="project-doc-anchor" aria-hidden="true"></span>1. Commencez par ramener l’objectif à un périmètre vérifiable {#_1-先把目标缩到一个可检查的区域}

Voici un **exemple de saisie**, et non un produit fini intégré : « Le joueur répare les lampes du port et doit remettre le phare en service avant la marée montante. Il peut enquêter sur les quais, négocier avec le gardien ou chercher des matériaux de remplacement. Selon ses choix effectifs, la fin consiste à maintenir le chenal ouvert ou à évacuer d’abord les habitants. »

Commencez par quelques lieux et personnages et une boucle de jeu principale complète. Vous devez savoir pourquoi les joueurs agissent, ce qu’ils peuvent faire en premier, comment l’exploration et la négociation modifient la quête, quoi faire en cas d’échec et comment parvenir à différentes fins. Une encyclopédie entière remplie de détails sans rapport ne remplace pas ces éléments.

Commencez par télécharger une [sauvegarde complète](/fr/guides/backup-restore), préparez le modèle de texte et le service d’images, puis lisez les [explications sur les coûts](/fr/guides/token-cost). Vérifiez séparément les appels à l’IA pour la production, les ressources multimédias et l’exécution. Une estimation n’est pas une facture.

## <span id="_2-select-a-sealed-world-derive-novels-first" class="project-doc-anchor" aria-hidden="true"></span><span id="_2-selectionner-un-monde-scelle-si-vous-partez-d-un-roman-derivez-d-abord-le-monde" class="project-doc-anchor" aria-hidden="true"></span>2. Sélectionner un monde scellé ; si vous partez d’un roman, dérivez d’abord le monde {#_2-选择封存世界-小说先派生}

### <span id="existing-world" class="project-doc-anchor" aria-hidden="true"></span><span id="mondes-existants" class="project-doc-anchor" aria-hidden="true"></span>Mondes existants {#已有世界}

Accédez à « Moteur de mondes → Mes mondes » pour vérifier les personnages, les lieux, le contexte et les règles, puis terminez l’étape « Gestion des versions et archivage ». Accédez à « Monde ouvert textuel → Production », sélectionnez l’espace de travail actuel et cette WorldRelease, puis vérifiez l’aperçu des sources et les éventuelles lacunes.

### <span id="starting-with-a-novel" class="project-doc-anchor" aria-hidden="true"></span><span id="le-roman-d-abord" class="project-doc-anchor" aria-hidden="true"></span>Le roman d’abord {#先有小说}

Ouvrez une œuvre autonome de fiction longue ou courte et sélectionnez « Dériver d’abord une ébauche de monde à partir du roman ». Vérifiez le périmètre de la dérivation, qui comprend l’ensemble du contenu sémantique confirmé à ce jour, puis confirmez-le explicitement. Sur la page du monde, examinez l’ébauche générée, puis scellez-la et sélectionnez une version. Le roman d’origine et le monde sont ensuite maintenus séparément, sans synchronisation automatique.

Choisir une source ne lance pas la production. Les anciens enregistrements qui utilisent directement un roman comme source peuvent être conservés pour vérification et traçabilité. Ne les utilisez pas pour lancer une nouvelle production en contournant l’exigence actuelle d’un monde scellé.

[![Dans « Versions et archivage », figez d’abord la révision et publiez une version de l’univers, puis transmettez-la à un produit précis depuis le côté droit. Aucun jeu n’est encore créé à cette étape.](/images/tutorials/fr/interactive/shared-world-release.png)](/images/tutorials/fr/interactive/shared-world-release.png)

*Figure 1 : Dans « Versions et archivage », figez la révision et publiez une version du monde, puis transmettez-la au produit voulu depuis le panneau de droite. À ce stade, le jeu n’a pas encore été créé.*


[![Vérifiez la version et les lacunes sur la page de confirmation des sources. En bas de page, « Continuer vers la conversation avec l’agent principal » ouvre le briefing sans lancer la production.](/images/tutorials/fr/interactive/openworld-source.png)](/images/tutorials/fr/interactive/openworld-source.png)

*Figure 2 : Vérifiez la version et les éléments manquants sur la page de confirmation des sources. En bas de page, « Poursuivre la discussion avec l’agent principal » ouvre le briefing sans lancer la production.*

## <span id="_3-complete-and-confirm-the-brief" class="project-doc-anchor" aria-hidden="true"></span><span id="_3-remplir-le-brief-point-par-point-et-le-confirmer" class="project-doc-anchor" aria-hidden="true"></span>3. Remplir le brief point par point et le confirmer {#_3-逐项填写并确认-brief}

Ouvrez la page de discussion et de brief de l’agent principal. Même sans clé, vous pouvez remplir, enregistrer et confirmer le brief manuellement. Demander des suggestions à l’agent déclenche un appel supplémentaire ; ces suggestions restent modifiables après leur intégration au formulaire.

1. **Expérience centrale et protagoniste :** Le joueur incarne une personne chargée de réparer les feux de navigation. L’objectif principal est de rétablir le chenal navigable, et la première tâche consiste à inspecter le lieu où le feu s’est éteint. À éviter : ne proposer qu’un récit de contexte, sans première tâche concrète.

2. **Utilisation de la source et limites créatives :** Conservez impérativement l’identité du gardien et la géographie. Vous pouvez étoffer les personnages secondaires, mais pas réécrire les faits essentiels déjà confirmés. Évitez que l’IA présente des suppositions comme des faits déjà établis dans la source.

3. **Échelle, ressources multimédias et critères de fin :** Fixez des objectifs modestes pour les régions, les lieux et l’intrigue principale. Prévoyez des fins distinctes et une durée de jeu effective à atteindre. Évitez de gonfler les quantités ou de substituer le nombre total de caractères au contenu jouable.

4. **Compréhension de l’agent principal et points en suspens :** Vérifiez comment il comprend l’objectif, puis répondez aux questions en suspens ou acceptez explicitement ses hypothèses. Évitez de lancer une production de longue durée avant d’avoir traité les questions en suspens.

5. **Limites strictes actuelles du produit :** Vérifiez les déclarations sur l’identité de la source, les droits et le processus de publication. Ne considérez pas qu’un test de jeu a été effectué simplement parce qu’une case de déclaration a été cochée.

Si vous choisissez de tirer le protagoniste d’un monde archivé, sélectionnez explicitement la fiche du personnage concerné. Si la source ne contient aucun personnage disponible, optez pour un protagoniste original ou changez de source. Ne vous fiez pas à une simple correspondance de nom. Le « Nombre de fins principales » doit actuellement être compris entre **2 et 12**. Les anciennes fiches à fin unique restent consultables, mais révisez-les et confirmez-les de nouveau avant de lancer toute nouvelle opération associée.

Selon les options disponibles, l’« Audio de la première version » peut être défini comme non requis ou facultatif. Le minimum fixe de ressources média comprend des cartes générées de manière procédurale, des portraits de personnages et des arrière-plans de scènes. Ne partez pas du principe que choisir de ne pas inclure d’audio dispense de vérifier les images.

Sélectionnez d’abord « Enregistrer le brouillon », puis rouvrez-le pour vérifier qu’il est toujours là, et terminez par « Confirmer le brief ». Une confirmation réussie fait uniquement passer à l’état d’attente d’autorisation ; **aucune nouvelle version n’a été créée et le cycle complet de production facturable n’a pas démarré automatiquement**.

[![Section du brief consacrée à l’expérience centrale : renseignez le protagoniste, l’objectif, le conflit et la mission d’ouverture, puis enregistrez le brouillon en bas à droite.](/images/tutorials/fr/interactive/openworld-brief.png)](/images/tutorials/fr/interactive/openworld-brief.png)

*Figure 3 : Zone centrale de l’expérience de briefings : remplissez le protagoniste, l’objectif, le conflit et la tâche d’ouverture, puis enregistrez le brouillon en bas à droite.*


[![« Échelle, ressources multimédias et conditions d’achèvement » centralise les réglages des régions, des lieux, de l’intrigue principale et des dénouements ; l’image montre 2 dénouements principaux.](/images/tutorials/fr/interactive/openworld-scale.png)](/images/tutorials/fr/interactive/openworld-scale.png)

*Figure 4 : « Échelle, ressources multimédias et critères de fin » regroupe les réglages des régions, des lieux, des intrigues principales et des fins. La figure montre 2 fins principales.*


[![Les limites non négociables actuelles du produit et la confirmation de l’auteur figurent à la fin de la note de cadrage. Après confirmation, « Vérifier le modèle et le budget » s’affiche. La production n’a pas encore commencé.](/images/tutorials/fr/interactive/openworld-confirmation.png)](/images/tutorials/fr/interactive/openworld-confirmation.png)

*Figure 5 : Les limites strictes actuelles du produit et la confirmation de l’auteur figurent à la fin du brief. Après confirmation, « Vérifier le modèle et le budget » s’affiche. La production n’a pas encore commencé.*


## <span id="_4-review-model-prices-and-budget-then-start" class="project-doc-anchor" aria-hidden="true"></span><span id="_4-verifier-le-modele-les-tarifs-et-le-budget-avant-d-autoriser-le-lancement" class="project-doc-anchor" aria-hidden="true"></span>4. Vérifier le modèle, les tarifs et le budget avant d’autoriser le lancement {#_4-核对模型、价格与预算-再授权开始}

1. Dans « Vérifier les modèles, les identifiants et le budget de production », contrôlez le fournisseur et le modèle effectifs, les affectations des tâches et les configurations disponibles. Effectuez les modifications nécessaires dans les paramètres, puis revenez vérifier que tout est prêt pour cette exécution.
2. Examinez l’instantané des tarifs et le budget. Si aucun tarif ne correspond, suivez les indications de la page sans appliquer le prix d’un modèle homonyme ou d’une autre plateforme.
3. Vérifiez le nombre d’appels, les quotas d’entrée et de sortie, le coût estimé et la réserve pour les corrections. Il s’agit de plafonds autorisés, non d’une garantie de consommation intégrale ni d’une facture réelle.
4. Passez à « Figer les sources, le plan de production et l’autorisation de l’auteur » et vérifiez le périmètre de lecture de cette exécution, les dépendances entre tâches et les informations sur les droits.
5. Confirmez le lancement de cette exécution avec le bouton de démarrage prévu sur la page. Le système ne fige les éléments et ne crée les tâches de production qu’après avoir revérifié les sources, le brief, le modèle et le budget.

Si une source manque, que la configuration est obsolète ou que le budget n’est pas valide, suivez les indications du message correspondant, puis relancez la préparation. Ne modifiez pas directement la base de données et ne cliquez pas plusieurs fois sur Démarrer.

[![Page de vérification préalable du modèle et du budget. Le domaine de connexion est masqué et les identifiants affichés sont encore incomplets. Traitez les indications de configuration et de tarification avant de confirmer le budget.](/images/tutorials/fr/interactive/openworld-model-budget.png)](/images/tutorials/fr/interactive/openworld-model-budget.png)

*Figure 6 : page de vérification préalable du modèle et du budget. Le nom de domaine de connexion est masqué et certaines informations d’authentification manquent encore sur la capture. Traitez les indications de configuration et de tarification avant de confirmer le budget.*

## <span id="_5-review-all-three-production-lines" class="project-doc-anchor" aria-hidden="true"></span><span id="_5-examiner-la-production-en-cours-selon-trois-axes" class="project-doc-anchor" aria-hidden="true"></span>5. Examiner la production en cours selon trois axes {#_5-按三条线审查当前制作}

L’espace de travail est divisé en trois sections : « Contenu du jeu », « Configuration des systèmes du produit » et « Production des ressources multimédias ». Ensemble, elles forment une seule et même œuvre :

- **Contenu du jeu :** vérifiez l’histoire, le protagoniste, les personnages, les quêtes, les dialogues et les fins. Dans l’exemple, expliquez comment on découvre pourquoi les lumières se sont éteintes et comment l’histoire avance si les négociations échouent.
- **Configuration des systèmes du produit :** vérifiez les cartes, les actions, les combats, la progression, la fabrication et le commerce, ainsi que les conditions. Écrire un passage dans lequel une récompense est reçue ne signifie pas que les règles l’ont accordée.
- **Production de ressources multimédias :** vérifiez les portraits des personnages, les arrière-plans des scènes, les cartes et leurs associations effectives. Ouvrez chaque image une par une, acceptez-la ou renvoyez-la, et confirmez explicitement que vous l’avez bien examinée. Ni le regroupement des personnages ni les vérifications automatiques ne remplacent une appréciation visuelle.

Développez une tâche pour voir ses dépendances, ses blocages, ses coûts et les points d’accès aux corrections. Si un volet n’est pas terminé, ne reprenez pas les résultats d’un autre build ni d’une œuvre intégrée. Une révision ou une reprise crée un build enfant, puis réassemble et vérifie les éléments en aval qui sont touchés. La version d’origine et les sauvegardes sont conservées.

Après une interruption, revenez d’abord à la tâche d’origine pour vérifier son état. Si le système dispose déjà d’un résultat finalisé, reprenez le processus d’origine. Si le résultat est inconnu, vérifiez-le en suivant les indications initiales. Ne renvoyez pas la demande sans le signaler et ne recréez pas une œuvre du même nom pour effacer les frais antérieurs.

## <span id="_6-complete-quality-gates-and-graybox-play-before-publication" class="project-doc-anchor" aria-hidden="true"></span><span id="_6-franchir-le-controle-qualite-et-terminer-le-test-de-jeu-en-boite-grise-avant-la-publication" class="project-doc-anchor" aria-hidden="true"></span>6. Franchir le contrôle qualité et terminer le test de jeu en boîte grise avant la publication {#_6-发布前完成质量门和灰盒试玩}

Ouvrez “Qualité, test en direct, problèmes et validation des mises à jour” et suivez le flux réel de la page :

1. **Critères bloquants sans dérogation :** corrigez d’abord les blocages réels liés notamment aux sources, à l’assemblage, aux règles et aux ressources médias indispensables.
2. **Double évaluation de l’équilibrage et du récit :** consultez l’avis du modèle actuel. Justifiez chaque recommandation écartée lorsqu’une dérogation est permise. Les critères bloquants ne peuvent faire l’objet d’aucune dérogation.
3. **Calibrage indépendant du modèle et des données :** dans « Vérification des évaluations », sous Paramètres, sélectionnez une **combinaison fournisseur et modèle** différente de celle utilisée pour la génération. Changer uniquement la clé ne suffit pas à assurer l’indépendance. Après avoir confirmé l’autorisation des frais, cliquez sur « Lancer un calibrage indépendant et figer le reçu », puis consultez les résultats réels. Le texte brut dont l’analyse a échoué ne constitue pas un reçu de validation.
4. **Test de jeu en graybox isolé :** cliquez sur « Tester la version actuelle » et parcourez réellement, depuis l’interface de jeu, les boucles essentielles à cette œuvre, comme l’exploration, les quêtes, le combat, la progression et la récupération. Vous pouvez combiner jusqu’à 6 sessions de la version actuelle comme indiqué sur la page, mais au moins une doit effectivement atteindre une fin.
5. **Reçus de suivi des problèmes :** consignez les problèmes détectés, corrigez les blocages et testez à nouveau le contenu concerné.
6. **Figer le verdict sur la qualité de la publication :** vérifiez vous-même par sondage le récit et le guidage, les différences entre les quêtes des régions, les limites des connaissances exprimées dans les dialogues, les ressources médias et l’accessibilité. Confirmez la liste des problèmes, puis sélectionnez « Revérifier toutes les preuves et figer le verdict sur la qualité ».

Le test de jeu sur prototype brut présenté ici ne remplace pas la validation ultérieure des deux fins par de vrais joueurs. Avant la publication, il faut des preuves réelles de calibrage, de test de jeu sur prototype brut et de qualité pour la version actuelle. Ne renseignez aucune déclaration sur une expérience de jeu humaine qui n’a pas encore eu lieu.

## <span id="_7-publish-an-immutable-version-then-start-a-formal-save" class="project-doc-anchor" aria-hidden="true"></span><span id="_7-publier-une-version-immuable-puis-ouvrir-une-sauvegarde-officielle" class="project-doc-anchor" aria-hidden="true"></span>7. Publier une version immuable, puis ouvrir une sauvegarde officielle {#_7-发布不可变版本-再开正式存档}

Accédez à « Publier officiellement ProductRelease », saisissez le nom de la publication, vérifiez les sources et les droits, le Build et les justificatifs de qualité, les règles d’immutabilité des versions et l’autorisation de publication immédiate, puis cliquez sur « Revérifier et publier v… de façon atomique ». Une fois la publication réussie, consignez la version effectivement publiée.

Accédez à « Joueur » et sélectionnez votre propre version publiée, puis choisissez explicitement de lancer une nouvelle partie ou de reprendre une sauvegarde existante. L’aperçu de production, l’exemple intégré et la version officielle ont chacun leur propre identité. Ne soumettez pas la progression de l’un pour faire valider un autre.

Les modifications ordinaires du brouillon ne changent pas le contenu publié, et les anciennes sauvegardes ne sont pas mises à niveau automatiquement. Toute correction ultérieure nécessite une nouvelle compilation et une nouvelle publication.

## <span id="_8-play-and-resume" class="project-doc-anchor" aria-hidden="true"></span><span id="_8-comment-jouer-et-reprendre-une-partie" class="project-doc-anchor" aria-hidden="true"></span>8. Comment jouer et reprendre une partie {#_8-玩家怎样操作和继续}

1. **Scène et carte :** Consultez d’abord l’objectif actuel, votre position et les actions disponibles. Vérifiez les conditions et le coût du déplacement avant de partir.
2. **Personnages et saisie libre :** Choisissez d’abord une cible, puis décrivez ce que vous voulez faire. Lisez les informations sur l’intention, les risques ou la confirmation, puis vérifiez l’état réel après l’envoi. L’IA utilisée pendant la partie fournit une assistance limitée et n’est pas autorisée à modifier l’état à sa guise.
3. **Quêtes, personnage et inventaire :** Après chaque étape, vérifiez la phase de la quête, les ressources, l’équipement et la progression. Un texte qui annonce une réussite ne remplace pas le résultat réel de l’application des règles.
4. **Combat, fabrication et échanges :** Vérifiez les matériaux, les conditions d’action, les coûts et le résultat. Si une condition n’est pas remplie, suivez les indications pour y remédier ; ne modifiez pas la sauvegarde pour débloquer quoi que ce soit.
5. **Historique du monde :** Vérifiez les événements qui ont réellement eu lieu dans cette chronologie. N’y mêlez pas d’autres sauvegardes ni des vérités connues de l’auteur.
6. **Paramètres de sauvegarde :** Conservez votre progression actuelle, puis sélectionnez la même sauvegarde pour reprendre après avoir quitté. Vérifiez votre position, vos quêtes et vos objets. Vérifiez la sauvegarde ciblée avant de la supprimer ou de créer une branche. Téléchargez séparément une sauvegarde complète.

**Retrouver une sauvegarde après un changement de langue.** Dans Plus → Sauvegardes, branches et paramètres, repérez la version publiée et le nom choisi. Vérifiez la sauvegarde parente, les quêtes et la disponibilité. Les libellés d’état et de filiation peuvent changer de langue. En cas de noms identiques, comparez les lieux et les événements terminés avant de reprendre. Gardez l’original.

En cas de défaillance du service de modèle, conservez le tour et la tâche en cours et vérifiez d’abord si le résultat a déjà été soumis. Une réponse reçue après un changement de sauvegarde ne doit pas être attribuée à la nouvelle sauvegarde. Revenez à la sauvegarde initiale et utilisez son option de reprise d’origine.

[![Choisissez « Essayer d’abord Crête de sel : la nuit où le courant s’est arrêté » pour ouvrir la présentation de l’œuvre intégrée, puis cliquez sur « Installer et commencer ». Toutes les captures de la vue joueur ci-dessous proviennent de cette démo prête à jouer.](/images/tutorials/fr/interactive/openworld-showcase-start.png)](/images/tutorials/fr/interactive/openworld-showcase-start.png)

*Figure 7 : choisissez « Essayer La Crête de sel : La nuit où l’eau a cessé de couler » pour ouvrir la présentation de l’œuvre intégrée, puis cliquez sur « Installer et commencer ». Toutes les captures de l’interface joueur ci-dessous proviennent de cette démo prête à l’emploi.*


[![Vue réelle côté joueur : la version publiée est épinglée en haut. À gauche, passez des scènes aux cartes, aux quêtes ou aux personnages. Commencez par lire les actions actuellement possibles.](/images/tutorials/fr/interactive/openworld-player-scene.png)](/images/tutorials/fr/interactive/openworld-player-scene.png)

*Figure 8 : Vue réelle du joueur. La version publiée est épinglée en haut ; à gauche, passez de la scène à la carte, aux quêtes ou aux personnages. Lisez d’abord les actions actuellement possibles.*


[![Sélectionnez « Carte » pour voir votre position, les lieux reliés et les actions de déplacement. Vérifiez d’abord les conditions et les coûts.](/images/tutorials/fr/interactive/openworld-player-map.png)](/images/tutorials/fr/interactive/openworld-player-map.png)

*Figure 9 : cliquez sur « Carte » pour voir votre position actuelle, les lieux reliés et les actions de déplacement. Vérifiez d’abord les conditions et les coûts.*


[![Dans « Plus », faites défiler jusqu’à « Sauvegardes, branches et paramètres », renseignez « Nommer la progression actuelle », puis enregistrez. La sauvegarde « Démo du tutoriel : avant le départ » a bien été créée dans cette capture.](/images/tutorials/fr/interactive/openworld-player-saves.png)](/images/tutorials/fr/interactive/openworld-player-saves.png)

*Figure 10 : Dans « Plus », faites défiler jusqu’à « Sauvegardes, branches et paramètres », renseignez « Nommez votre progression actuelle », puis enregistrez. La sauvegarde « Démonstration du tutoriel : Avant le départ » a bien été créée dans cet exemple.*

## <span id="_9-complete-human-dual-ending-acceptance-after-release" class="project-doc-anchor" aria-hidden="true"></span><span id="_9-terminer-la-validation-des-deux-fins-par-des-testeurs-humains-apres-la-publication" class="project-doc-anchor" aria-hidden="true"></span>9. Terminer la validation des deux fins par des testeurs humains après la publication {#_9-发布后完成真人双结局验收}

Après la première publication officielle, validez l’expérience de jeu à partir de sessions réelles de joueurs sur cette version :

1. Terminez vous-même **2 à 6 parcours et au moins deux fins différentes**, en couvrant la boucle principale de l’œuvre et la reprise. Au moins une saisie libre doit réellement recevoir une réponse de l’IA à l’exécution ; une œuvre de démonstration sans API ne peut pas s’y substituer.
2. Revenez à « Test de jeu humain complet à deux fins » et sélectionnez la sauvegarde correspondante. Un récépissé d’étalonnage indépendant attestant de la réussite est requis.
3. Renseignez la durée de jeu effective hors temps d’inactivité, les notes et observations sur les dix critères, ainsi que les coûts et les temps d’attente. Si les coûts du fournisseur ne sont pas accessibles, sélectionnez « Le fournisseur n’a pas communiqué de coûts attribuables ». Ne présentez pas des estimations comme des montants facturés.
4. La personne qui a réellement joué doit confirmer une à une les quatre déclarations du testeur, puis sélectionner « Revérifier les deux parcours et figer le récépissé du test de jeu humain complet ». En cas de problème, consignez-le fidèlement pour qu’il soit corrigé. Ne laissez ni un modèle ni un script automatisé signer à la place du testeur.

Cette étape intervient après la publication. **Les utilisateurs n’ont pas à remplir une attestation humaine pour pouvoir créer la première version publiée**. Les tests techniques, le fait de terminer les exemples intégrés et le jeu automatisé ne peuvent pas remplacer cette étape.

## <span id="_10-repair-and-verify-the-new-version-and-old-save" class="project-doc-anchor" aria-hidden="true"></span><span id="_10-corriger-les-problemes-puis-verifier-la-nouvelle-version-et-les-anciennes-sauvegardes" class="project-doc-anchor" aria-hidden="true"></span>10. Corriger les problèmes, puis vérifier la nouvelle version et les anciennes sauvegardes {#_10-修复问题-再验证新版本和旧档}

Signalez un problème réel dans la version publiée, associez le compte rendu complet de l’essai en jeu, puis créez une production qui lui succède depuis le point d’entrée de la correction ciblée. Examinez les modifications, relancez les étapes de contrôle qualité concernées, puis publiez la version qui succède directement à la version source.

Rejouez jusqu’aux deux fins dans la version corrigée. Retestez un par un les problèmes d’origine et les éléments mal notés, puis consignez vos observations dans « Vérification de la version corrigée par des joueurs humains » et associez-y les parcours réellement suivis. Ouvrez effectivement l’ancienne sauvegarde : elle doit continuer à utiliser l’ancienne version. Ne vérifiez une sauvegarde dérivée issue d’une migration et créée explicitement que si le système conclut à la compatibilité. Une fois la déclaration de la mise à jour effective remplie, figez le justificatif et conservez l’ancienne version et l’ancienne sauvegarde.

Les joueurs peuvent utiliser « Plus → Lire le journal de jeu local » pour consulter les statistiques sur les quêtes, les déplacements, les combats et les contenus répétés. Le temps écoulé entre la première et la dernière entrée inclut les périodes d’inactivité et hors ligne : il ne peut pas être considéré comme du temps de jeu actif. Des empreintes identiques n’impliquent pas nécessairement une répétition sémantique. Les fichiers de retour que vous choisissez d’exporter restent sur cet appareil. Ils ne sont pas téléversés automatiquement, et aucun récépissé d’acceptation humaine n’est généré automatiquement.

## <span id="common-blockers" class="project-doc-anchor" aria-hidden="true"></span><span id="points-de-blocage-frequents" class="project-doc-anchor" aria-hidden="true"></span>Points de blocage fréquents {#常见卡点}

| Symptôme | À faire en premier |
| --- | --- |
| Le roman est terminé, mais la production ne peut pas démarrer directement | Dérivez d’abord explicitement un monde, vérifiez qu’il est scellé, puis sélectionnez cette version |
| Le brief est confirmé, mais la production n’avance pas | Poursuivez la vérification du modèle et du budget, puis autorisez séparément le lancement formel de la production |
| L’étalonnage ne peut pas commencer | Vérifiez les routes de validation de la revue, les différentes combinaisons de fournisseurs et de modèles, ainsi que l’autorisation de cette exécution |
| Toutes les images sont présentes, mais le contrôle qualité bloque encore la suite | Examinez et confirmez chaque image, puis vérifiez ses associations et le reçu de la compilation en cours |
| La première version n’est pas encore publiée : impossible d’établir les reçus de validation humaine pour les deux fins | Passez d’abord les contrôles obligatoires avant publication, terminez l’étalonnage et les tests en boîte grise, puis rendez le verdict qualité final. Procédez à la recette humaine après la publication |
| La nouvelle version est terminée, mais l’ancienne sauvegarde reste inchangée | C’est normal : la sauvegarde est liée à sa version. Procédez à une migration de compatibilité explicite autorisée, sans écraser l’ancienne sauvegarde |

**Vérification finale :** sélectionner la source scellée ; confirmer le cahier des charges et l’autorisation de démarrer ; examiner les livrables des trois volets et les images ; franchir le contrôle qualité en vigueur et réussir les tests du prototype gris ; publier la version effective ; vérifier que les parties des sauvegardes formelles peuvent être reprises ; mener à bien l’essai par de vraies personnes après publication et vérifier les corrections nécessaires, en rendant fidèlement compte des résultats. Les fonctionnalités actuelles et leur historique sont présentés dans la [vue d’ensemble du monde ouvert textuel](/fr/features/interactive/open-world).
