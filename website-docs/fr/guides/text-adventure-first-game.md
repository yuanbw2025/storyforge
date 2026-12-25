<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="make-playtest-and-export-your-first-text-adventure" class="project-doc-anchor" aria-hidden="true"></span><span id="creez-testez-et-exportez-votre-premiere-aventure-textuelle" class="project-doc-anchor" aria-hidden="true"></span>Créez, testez et exportez votre première aventure textuelle {#制作、试玩并导出第一款文字冒险}

Les captures ci-dessous ont été prises le 2 décembre 2026 dans la version de développement exécutée localement, avec un espace de démonstration fictif et isolé et des œuvres intégrées. Cliquez sur une image pour l’agrandir et aidez-vous de la légende pour repérer le bouton correspondant. Le plan de l’auteur, les vérifications préalables et les parties dans les œuvres intégrées sont indiqués séparément. Les noms de domaine utilisés pour la connexion ont été masqués.

Ce tutoriel s’adresse aux auteurs : créez une courte aventure à partir d’un monde scellé, avec une ouverture, des quêtes, des actions et une fin, puis vérifiez les sauvegardes de partie et les fichiers à livrer. Les aventures textuelles sont actuellement en préversion ; mener à bien le processus technique ne suffit pas pour que votre aventure soit automatiquement recommandée par la communauté.

Si vous souhaitez d’abord découvrir une histoire prête à jouer, consultez les [exemples sans API](/fr/guides/examples). Parmi eux, « Port-Brume : la cloche de la marée perdue » est un AVG. Pour jouer à une aventure textuelle, utilisez un pack de jeu d’aventure textuelle publié qui remplit les conditions requises. « Retrouver la clé du phare avant la marée haute », ci-dessous, n’est qu’un **exemple d’objectif de création**. C’est à vous de créer le jeu ; ne prenez pas le journal de développement local du projet phare pour un jeu fini fourni en téléchargement.

## <span id="_1-prepare-a-world-that-supports-a-short-adventure" class="project-doc-anchor" aria-hidden="true"></span><span id="_1-preparez-un-monde-pouvant-servir-de-cadre-a-une-courte-aventure" class="project-doc-anchor" aria-hidden="true"></span>1. Préparez un monde pouvant servir de cadre à une courte aventure {#_1-准备一个能支撑短冒险的世界}

Dans « Moteur de monde → Mes mondes », préparez quelques éléments liés entre eux : une personne qui répare des lampes et cherche une clé, une personne chargée de la garde, un quai et un phare, la marée montante en toile de fond, ainsi que les faits que l’IA ne doit pas réécrire. Après vérification, accédez à « Versions et archivage » pour archiver le tout.

L’auteur peut d’abord dériver explicitement un brouillon de monde à partir du roman, puis le vérifier et le sceller. Un brouillon de roman ne peut pas servir directement de source formelle pour le jeu. La dérivation ne modifie pas le rattachement du roman d’origine, et les changements survenus dans le jeu ne sont pas automatiquement répercutés dans le monde.

Vérifiez les appels aux modèles de texte et le routage des tâches dans les [Paramètres des modèles](/fr/getting-started/model-config). Si vous optez pour des illustrations, vérifiez aussi le service d’images actuellement utilisé et l’origine des droits d’utilisation. Effectuez d’abord une [sauvegarde complète](/fr/guides/backup-restore) et prévoyez un budget acceptable pour les appels. Consultez séparément les estimations des modèles et les factures des fournisseurs.

[![Dans « Versions et archivage », figez d’abord la révision et publiez une version de l’univers, puis transmettez-la à un produit précis depuis le côté droit. Aucun jeu n’est encore créé à cette étape.](/images/tutorials/fr/interactive/shared-world-release.png)](/images/tutorials/fr/interactive/shared-world-release.png)

*Figure 1 : Dans « Versions et archivage », figez la révision et publiez une version du monde, puis transmettez-la au produit voulu depuis le panneau de droite. À ce stade, le jeu n’a pas encore été créé.*

## <span id="_2-save-the-brief-under-product-direction" class="project-doc-anchor" aria-hidden="true"></span><span id="_2-ouvrez-«-orientation-du-produit-»-et-enregistrez-le-brief-de-production" class="project-doc-anchor" aria-hidden="true"></span>2. Ouvrez « Orientation du produit » et enregistrez le brief de production {#_2-进入-产品定向-保存制作简报}

Sur la page des versions du monde, cliquez sur « Transmettre à l’aventure textuelle », ou ouvrez « Aventure textuelle → Orientation du produit ». Vérifiez d’abord l’« Espace de création ». Si le message « La production automatique de jeux nécessite une autorisation pour le projet » apparaît, cliquez sur « Activer explicitement pour le projet actuel ». Cette option ouvre l’accès à la production pour le projet actuel ; elle ne remplace pas l’autorisation de cette tâche. Pour lancer une nouvelle production, sélectionnez la bonne « WorldRelease figée », puis renseignez l’objectif de l’œuvre, son envergure et les ressources requises.

[![Dans « Orientation du produit », renseignez le titre, le personnage principal et l’objectif de départ, puis vérifiez la qualité et l’ampleur de la production ainsi que les objectifs visuels.](/images/tutorials/fr/interactive/adventure-direction.png)](/images/tutorials/fr/interactive/adventure-direction.png)

*Figure 2 : Dans « Orientation du produit », renseignez le titre, le personnage principal et l’objectif de départ, puis vérifiez la qualité de production, l’ampleur et les objectifs visuels.*


La première fois, vous pouvez rédiger vos consignes de création ainsi :

> Créez une aventure de portée limitée dans un port. Le personnage-joueur est chargé de réparer les lanternes : il doit trouver la clé avant la marée montante et décider quoi faire puisque le feu est éteint. Préservez l’identité du gardien et la disposition des quais. Même un échec doit déboucher sur une nouvelle situation. Les choix doivent avoir des conditions explicables, un coût en ressources et des conséquences distinctes, pas seulement une phrase de fin différente.

Dans « Contrat produit de l’aventure textuelle », utilisez l’« Assistant rapide ». Vérifiez d’abord que l’ampleur par défaut convient, puis renseignez les éléments suivants :

| Paramètre | Comment choisir |
| --- | --- |
| Traitement des sources | Si vous avez peu de matière, choisissez « Étoffer d’abord les sources succinctes ». Si votre univers est déjà détaillé, choisissez « Préserver la profondeur des sources riches ». Si vous disposez d’un plan d’auteur complet, choisissez l’option correspondante. |
| Point de vue narratif | Choisissez la première ou la deuxième personne et gardez-la tout au long du texte. |
| Visibilité des conséquences | Pour commencer, « Afficher explicitement » permet de comprendre les conditions, les coûts et les résultats. |
| Expérience émotionnelle visée | Par exemple : « Ressentir d’abord l’urgence, gagner la confiance en enquêtant, puis assumer ses choix à la fin. » |
| Illustrations requises | Choisissez d’abord un niveau à votre portée. Le texte seul doit permettre de terminer le jeu. |

Si vous avez besoin de quantités précises, passez aux « Contrôles avancés » et vérifiez chaque réglage : grandes régions, régions, lieux, scènes, quêtes secondaires, événements régionaux, nombre minimal d’itinéraires viables et densité des choix. Des quantités plus élevées augmentent généralement les coûts de production et de révision ; ne poussez pas chaque réglage au maximum par simple souci d’« exhaustivité ».

[![Faites défiler la page jusqu’à « Contrat produit de l’aventure textuelle » pour configurer le traitement des sources, le point de vue, la transparence des conséquences et les objectifs émotionnels.](/images/tutorials/fr/interactive/adventure-wizard.png)](/images/tutorials/fr/interactive/adventure-wizard.png)

*Figure 3 : Faites défiler la page jusqu’au « Contrat produit de l’aventure textuelle » pour configurer le traitement des sources, le point de vue, la transparence des conséquences et les objectifs émotionnels.*


1. Lisez et confirmez les « Quatre limites », vérifiez les règles, le statut en lecture seule de la source et les droits sur les éléments, puis cliquez sur « Analyser le point de départ jouable ». Cette opération lit le monde scellé et propose des suggestions traçables, sans créer de build ni appeler de modèle pour produire du contenu.

[![Après avoir renseigné et confirmé les quatre limites, cliquez d’abord sur « Analyser le point de départ jouable ». Cela ne lance pas encore la production.](/images/tutorials/fr/interactive/adventure-analysis-entry.png)](/images/tutorials/fr/interactive/adventure-analysis-entry.png)

*Figure 4 : Après avoir renseigné et confirmé les quatre limites, cliquez d’abord sur « Analyser les points de départ jouables ». Cela ne lance pas encore la production.*


2. Dans « Point de départ traçable », choisissez un point de départ adapté à l’œuvre : intrigue principale, intrigue secondaire, personnage ou point de départ personnalisé. Vérifiez ce qui sera lu cette fois-ci, ce qui doit être conservé et ce qui ne doit pas être modifié.

[![Après l’analyse, consultez les « Points de départ traçables » et choisissez la proposition adaptée à cette œuvre. L’option sélectionnée est en surbrillance.](/images/tutorials/fr/interactive/adventure-starting-points.png)](/images/tutorials/fr/interactive/adventure-starting-points.png)

*Figure 5 : Après l’analyse, consultez les « Points de départ traçables » et sélectionnez l’option adaptée à cette œuvre. L’option actuelle est mise en évidence.*


3. Cliquez sur « Générer un brief strict », puis consultez le résumé de l’examen, l’ampleur du projet, les ressources médias et les points en suspens. Résolvez les blocages avant de cliquer sur « Enregistrer la révision du brief ». Ces étapes préparent le brief de manière déterministe ; elles ne produisent pas automatiquement de contenu. Avant de quitter la page, vérifiez que l’enregistrement de production s’affiche. Les données non enregistrées du formulaire ne constituent pas un brief enregistré.

[![Après l’analyse, « Générer un brief strict » s’affiche, puis « Enregistrer la révision du brief » ; vérifiez le résumé de l’examen ci-dessous avant d’enregistrer.](/images/tutorials/fr/interactive/adventure-brief-save.png)](/images/tutorials/fr/interactive/adventure-brief-save.png)

*Figure 6 : Après l’analyse, « Générer un brief strict » apparaît, puis « Enregistrer la révision du brief » ; vérifiez le résumé de l’examen ci-dessous avant d’enregistrer.*

**L’enregistrement du brief n’a pas encore lancé la production automatique.**

## <span id="_3-authorize-separately-and-follow-production" class="project-doc-anchor" aria-hidden="true"></span><span id="_3-donner-une-autorisation-distincte-et-suivre-la-production-automatisee" class="project-doc-anchor" aria-hidden="true"></span>3. Donner une autorisation distincte et suivre la production automatisée {#_3-单独授权-跟踪自动制作}

Dans « Production automatique », vérifiez la fiche de production sélectionnée, le brief actuel, le modèle et le budget. Après confirmation, cliquez sur « Autoriser en tant qu’auteur et lancer la production automatique ».

[![Après l’enregistrement du cahier des charges, une action distincte « L’auteur autorise et lance la production automatique » apparaît. La capture s’arrête avant le lancement et ne montre aucune progression fictive.](/images/tutorials/fr/interactive/adventure-production-start.png)](/images/tutorials/fr/interactive/adventure-production-start.png)

*Figure 7 : Une fois le brief enregistré, une option distincte « L’auteur autorise et lance la production automatisée » apparaît. La figure s’arrête avant le lancement et ne présente aucune progression fictive de la production.*


La production est répartie en tâches portant notamment sur l’histoire, les personnages, les parcours et les fins, l’intrigue principale et les intrigues secondaires, les quêtes, le texte des scènes, les dialogues et les ressources multimédias. Consultez les dépendances entre tâches, les réponses d’origine et les livrables réels. Une seule réponse du modèle ne signifie pas que le jeu entier est terminé.

- **En attente de l’auteur :** Ouvrez la source, la proposition ou le repère visuel du personnage concerné et vérifiez-le avant d’envoyer votre confirmation.
- **Échec :** Consultez l’erreur de la tâche concernée, puis revenez au point d’entrée initial pour réviser, corriger ou continuer. La révision avancée en JSON est réservée aux tâches textuelles en échec que la page prend explicitement en charge. Préservez leur format et leurs identifiants stables.
- **Budget insuffisant :** Conservez d’abord le cycle précédent, puis révisez le budget ou le cahier des charges pour créer la production suivante. Ne cliquez pas à répétition sur Continuer en espérant que cela fonctionne.
- **Résultat inconnu :** Consultez d’abord la tâche et la proposition d’origine. Ne renvoyez pas un appel payant qui a peut-être déjà abouti.

À votre retour, sélectionnez l’enregistrement de production d’origine pour continuer ; ne créez pas un autre jeu du même nom pour reprendre la tâche.

## <span id="_4-check-playability-not-just-readable-prose" class="project-doc-anchor" aria-hidden="true"></span><span id="_4-verifiez-que-le-contenu-est-jouable-et-pas-seulement-lisible" class="project-doc-anchor" aria-hidden="true"></span>4. Vérifiez que le contenu est jouable, et pas seulement lisible {#_4-审查内容-确保-能玩-而不只是-能读}

Dans l’atelier de révision des artefacts de « Production automatisée », ouvrez un par un les éléments de la version générée actuelle et vérifiez-les à l’aide des rubriques « Lieux et cartes », « Objets, capacités et actions » et « Quêtes et dénouements » :

1. **Commencer par de l’action.** Les joueurs savent qui ils sont, quel est leur objectif actuel, où ils peuvent aller et quoi faire en premier.
2. **Donner aux quêtes des causes et des conséquences.** La quête principale, les quêtes secondaires et les événements régionaux ne sont pas de simples répétitions rebaptisées. Il faut accepter les quêtes secondaires avant de les entreprendre, et terminer une quête exige de remplir de véritables conditions.
3. **Différencier les choix.** Par exemple, négocier pour obtenir une clé et chercher une autre solution doivent avoir des conditions ou des conséquences différentes. Changer seulement le libellé des boutons ne suffit pas.
4. **Assurer la cohérence du système de personnages.** Les attributs, compétences, ressources, emplacements d’équipement et objets requis par les règles ont des données correspondantes. La mention d’un objet dans le récit ne signifie pas qu’il est déjà dans l’inventaire.
5. **Faire en sorte que les parcours puissent aboutir.** Vérifier l’enchaînement entre l’ouverture et les fins, la progression après un échec et le fait que l’accès aux fins soit déterminé par l’état réel.

**Si la vérification signale un lieu manquant**, ouvrez la scène indiquée et vérifiez le nom exact dans le titre, le résumé ou les temps narratifs. Pour « Vieux-Port », remplacez par exemple « le quai » par « le quai du Vieux-Port », puis relancez la vérification. Utilisez le nom d’origine pour chaque message même après un changement de langue.

Si des révisions sont nécessaires, soumettez-les depuis le point d’accès à la révision de l’artefact actuel, puis vérifiez de nouveau les tâches et les résultats d’assemblage qui en dépendent. Ne modifiez pas directement les paquets de publication figés ni les anciennes archives.

## <span id="_5-review-images-under-quality-and-assets" class="project-doc-anchor" aria-hidden="true"></span><span id="_5-dans-«-qualite-et-ressources-»-examinez-les-images-une-par-une" class="project-doc-anchor" aria-hidden="true"></span>5. Dans « Qualité et ressources », examinez les images une par une {#_5-到-质量与素材-逐张审图}

S’il y a des images, vérifiez d’abord la direction visuelle et les repères des personnages, puis examinez chaque image produite. Vérifiez l’identité des personnages, le lieu, le contenu de l’image, la lisibilité du texte, la source et les droits d’utilisation. Renvoyez toute image non conforme en expliquant clairement le problème. N’acceptez que les images conformes.

En tant qu’auteur, confirmez chaque image individuellement et remplissez l’attestation de vérification demandée sur la page. La réussite du contrôle visuel automatique ne signifie pas que l’auteur a vu l’image. Téléverser, générer ou accepter une image ne signifie pas non plus qu’elle est associée à la bonne scène ; vérifiez ce qui s’affiche réellement pendant l’essai de jeu.

Examinez les points qui bloquent la validation qualité, apportez des corrections ciblées aux tâches en échec, puis revérifiez les travaux en aval qui sont touchés. Si les personnages ou les cartes ont changé, ne vous appuyez pas sur les conclusions du contrôle qualité de l’ancienne version pour valider la nouvelle.

## <span id="_6-play-the-current-build-before-recording-real-acceptance" class="project-doc-anchor" aria-hidden="true"></span><span id="_6-testez-la-version-actuelle-en-jeu-avant-de-renseigner-les-resultats-reels-de-la-validation" class="project-doc-anchor" aria-hidden="true"></span>6. Testez la version actuelle en jeu avant de renseigner les résultats réels de la validation {#_6-先试玩当前-build-再填真实验收}

Utilisez la « version de test non publiée » de la fiche de production actuelle et vérifiez que cette mention apparaît à l’écran. Commencez par terminer un parcours principal :

1. Lisez l’introduction, observez les lieux, parlez aux personnages présents et avancez en utilisant les actions actuellement disponibles.
2. Consultez le journal des quêtes, acceptez une quête secondaire et vérifiez les changements d’étape. Essayez des actions dont les conditions ne sont pas remplies et assurez-vous que les messages sont compréhensibles.
3. Ouvrez les panneaux du personnage, de l’inventaire et de l’équipement, puis vérifiez les effets réels de l’obtention, de la consommation et de l’équipement d’objets, ainsi que de la progression des compétences.
4. Sauvegardez avant un choix important, poursuivez jusqu’à une fin, puis vérifiez un autre parcours à partir d’une branche ou d’une sauvegarde autorisée.
5. Quittez puis rouvrez la même sauvegarde et vérifiez le lieu, les quêtes, les objets et la version actuelle. Une simple actualisation ne constitue pas une sauvegarde complète.

Dans un lecteur qui accepte la saisie libre, décrivez ce que vous voulez faire, à qui et comment. Vérifiez l’action déduite de votre saisie avant de confirmer. La narration de l’IA ne peut pas modifier directement l’état régi par les règles. Après avoir changé de sauvegarde, revenez à celle d’origine pour retrouver la proposition initiale. N’appliquez pas les résultats tardifs à la nouvelle progression.

Revenez à « Qualité et ressources » pour effectuer les vérifications réelles de validation correspondant à ce niveau de livraison. Le test du parcours principal par l’auteur doit être rattaché à une session réelle et à ses résultats. Pour la « Validation de la couverture des tests par des joueurs humains », indiquez aussi l’identité des personnes ayant réellement testé le jeu, leurs sessions et les déclarations d’indépendance correspondantes. **Ne renseignez pas de tests par des joueurs humains qui n’ont pas eu lieu.** Les livraisons commerciales et les publications formelles destinées à la communauté doivent aussi respecter les exigences indiquées sur la page concernant les performances, le parcours principal, les tests des deux rôles par des joueurs humains et la validation de chaque image. Le jeu automatisé ne peut pas s’y substituer.

## <span id="_7-publish-and-choose-the-right-export" class="project-doc-anchor" aria-hidden="true"></span><span id="_7-publication-et-exportation-choisissez-d-abord-le-bon-livrable" class="project-doc-anchor" aria-hidden="true"></span>7. Publication et exportation : choisissez d’abord le bon livrable {#_7-发布和导出-先选对交付物}

Ouvrez « Publication et exportation » et vérifiez les éléments de preuve relatifs à cette version, à sa qualité et à ses ressources multimédias. Une fois les conditions remplies, cliquez sur « Revérifier et publier de manière atomique ». Le gel crée un ProductRelease, que les modifications du brouillon n’affectent pas. Choisissez le fichier selon l’usage prévu :

| Ce que vous voulez faire | Quoi utiliser |
| --- | --- |
| Sauvegarder votre œuvre, vos données de production et votre progression locale | Faites une sauvegarde complète du projet et conservez-la séparément en lieu sûr |
| Permettre à d’autres utilisateurs de StoryForge d’installer votre œuvre | Utilisez un paquet de jeu communautaire ou de version finale dont l’exportation est possible dans les conditions actuelles ; réservez les paquets de prototype à l’usage prévu |
| Permettre aux joueurs de jouer directement dans leur navigateur sans installer StoryForge | Une fois les conditions d’exportation web autonome remplies, utilisez « Exporter un jeu web autonome » |

Le pack complet du jeu comprend les intrigues, les personnages, les règles et les images qui ont été publiés. Il ne comprend ni vos sauvegardes de joueur, ni votre configuration d’API, ni l’intégralité des dossiers de production. Les versions non publiées ne sont pas présentées comme des packs de diffusion officiels. Si le bouton d’exportation est indisponible, lisez d’abord les indications sur la qualité, les droits et le niveau de livraison.

**Après l’export du paquet communautaire**, le panneau affiche une seule notification. Vérifiez le fichier et la version dans vos téléchargements avant de les partager. L’export ne publie pas automatiquement l’œuvre. En cas d’échec, consultez le message et vérifiez les conditions de cette version avant de réessayer.

L’export web autonome exige une véritable version officielle, des ressources médias valides et, selon le cas, une validation humaine ou l’éligibilité comme candidat à la communauté. Après avoir téléchargé le ZIP, **extrayez le dossier complet et hébergez-le sur un serveur HTTP/HTTPS** ; n’envoyez pas uniquement un fichier HTML et ne considérez pas l’ouverture par double-clic via `file://` comme la méthode normale d’exécution. Le lecteur utilise un contenu et des règles figés : les joueurs n’ont pas à saisir votre clé de modèle. Il ne met pas le site en ligne automatiquement à votre place.

Avant la livraison, vérifiez vous-même les fichiers téléchargés. Importez le paquet du jeu dans un espace de travail distinct et autorisé ou ouvrez la version web à son adresse d’hébergement, jouez du début à la fin et essayez une fois de restaurer une sauvegarde. Un changement d’adresse web, de navigateur ou de version peut entraîner l’utilisation d’un autre espace de sauvegarde. Conservez donc l’ancien paquet et l’ancienne adresse.

[![Les boutons du paquet produit et de la page web autonome dans « Publier et exporter ». Aucune version n’a encore été officiellement publiée dans la capture, les boutons restent donc désactivés. Satisfaites aux conditions de publication et de livraison décrites plus haut avant d’exporter.](/images/tutorials/fr/interactive/adventure-export-gates.png)](/images/tutorials/fr/interactive/adventure-export-gates.png)

*Figure 8 : les boutons du paquet produit et de la page web autonome dans « Publication et exportation ». Aucune Release officielle n’apparaît encore dans la figure ; les boutons restent désactivés. Franchissez le jalon de publication et de livraison décrit plus haut avant d’exporter.*

## <span id="_8-revise-content-while-preserving-the-old-release" class="project-doc-anchor" aria-hidden="true"></span><span id="_8-reviser-un-passage-et-conserver-la-version-precedente" class="project-doc-anchor" aria-hidden="true"></span>8. Réviser un passage et conserver la version précédente {#_8-修订一处内容-保留旧版}

Lancez une révision ciblée à partir du contenu confirmé dans le dossier de production d’origine. Précisez ce qui doit changer et le résultat attendu, puis générez une nouvelle proposition à examiner. Une fois celle-ci approuvée, reprenez uniquement les parties concernées, puis procédez à une nouvelle validation et à une nouvelle publication. Les anciens builds, versions publiées et sauvegardes sont conservés. Les anciennes sauvegardes ne basculent pas automatiquement vers la nouvelle version.

Pour modifier le texte avec précision tout en conservant les illustrations existantes, dépliez « Réviser la version définitive et conserver les illustrations (avancé) ». Sélectionnez d’abord « Télécharger la version définitive actuelle au format modifiable ». Ne modifiez que les textes, les tâches ou les choix autorisés et conservez les identifiants stables et les versions. Après réimportation, comparez les modifications et vérifiez quelles images sont conservées. Après confirmation, sélectionnez « Créer une révision et la soumettre à une nouvelle vérification ». Si la source a changé, téléchargez de nouveau la version définitive actuelle. Ne modifiez pas manuellement le numéro de version pour forcer l’importation.

## <span id="common-blockers" class="project-doc-anchor" aria-hidden="true"></span><span id="points-de-blocage-frequents" class="project-doc-anchor" aria-hidden="true"></span>Points de blocage fréquents {#常见卡点}

| Symptôme | Première mesure |
| --- | --- |
| Aucun monde à sélectionner | Sceller et sélectionner la version exacte, puis vérifier à quel espace de travail elle appartient |
| Le brief peut être enregistré, mais la production ne démarre pas | Vérifier les points en suspens, les quatre limites, le modèle et le budget |
| La production s’arrête avant les images | Vérifier l’orientation visuelle et les repères des personnages en attente de validation, ainsi que la tâche concernée |
| Du texte s’affiche, mais aucun choix ne peut être exécuté | Vérifier l’assemblage des quêtes, des scènes et des règles dans la compilation actuelle ainsi que les blocages ; ne pas modifier manuellement les données d’exécution |
| Le test de jeu réussit, mais l’export définitif reste impossible | Vérifier la publication officielle, la validation humaine, les performances, les ressources multimédias et l’admissibilité à la livraison ; une prévisualisation réussie ne valide pas tous les contrôles |
| L’export web indique que le modèle de lecteur n’a pas été compilé | Utiliser la compilation ou la distribution appropriée contenant le modèle. Conserver le projet sans modifier les données pour contourner le contrôle |

**Vérifications avant de terminer :** enregistrez la bonne source et le brief ; lancez explicitement le processus ; ouvrez et examinez le résultat obtenu ; menez à terme le parcours principal et la reprise ; respectez les exigences du niveau de livraison choisi ; assurez-vous de pouvoir retrouver la version officielle et le fichier réellement téléchargeable. Pour en savoir plus sur les limites actuelles et les améliorations passées, consultez la [présentation de l’aventure textuelle](/fr/features/interactive/text-adventure).
