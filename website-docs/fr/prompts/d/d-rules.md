<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="motion-comic-prompt-engineering-and-quality-rules" class="project-doc-anchor" aria-hidden="true"></span><span id="methodologie-ingenierie-des-prompts-et-regles-de-qualite-pour-la-bande-dessinee-animee" class="project-doc-anchor" aria-hidden="true"></span>Méthodologie : ingénierie des prompts et règles de qualité pour la bande dessinée animée {#方法论-漫剧prompt工程与质量规则}
::: tip Source de la migration
Cette page a été convertie en Markdown à partir des ressources de prompts d’origine au format Word, en conservant autant que possible la structure, la terminologie, les tableaux et les exemples du texte d’origine. Les prompts présentés ici sont des ressources de création et des références méthodologiques ; ils ne constituent pas l’unique modèle d’exécution dans le code actuel de StoryForge. Pour le comportement réel du produit, se référer au dépôt et à l’interface actuels.
:::




## <span id="role-du-document" class="project-doc-anchor" aria-hidden="true"></span>Rôle du document {#文档定位}

Cette méthodologie porte sur la conception par étapes de prompts pour les séries de bande dessinée, la fidélité aux faits, la faisabilité audiovisuelle, le contrôle qualité et l’articulation des flux de travail. Son objectif principal est d’établir une méthode d’ingénierie des prompts qui permette de générer, de vérifier et d’itérer, et qui s’intègre au processus de création.

## <span id="five-core-conclusions" class="project-doc-anchor" aria-hidden="true"></span><span id="i-la-conclusion-la-plus-importante" class="project-doc-anchor" aria-hidden="true"></span>I. La conclusion la plus importante {#一、最重要的结论}

1.  L’écriture du scénario et la création du storyboard doivent se faire en deux étapes distinctes. Le processus recommandé est le suivant : histoire ou roman d’origine → points clés de l’intrigue et choix d’adaptation → scénario standard de bande dessinée animée → dossier de production du storyboard → génération d’images et de vidéos, doublage et montage. Regrouper l’écriture, le storyboard, la réalisation, les prompts d’illustration et la révision dans un seul prompt augmente nettement le risque d’erreurs d’attribution des personnages, de durées faussées et d’oublis de format.

2.  Les accroches ne doivent pas primer sur le texte original. Tirez les accroches d’ouverture et de fin des dangers, des différences d’identité ou de statut, des actions inachevées, des révélations ou des ruptures émotionnelles présents dans le matériau source. N’inventez pas de faits, ne révélez pas d’informations prématurément et n’ajoutez pas de suite médiocre pour rendre le récit « plus accrocheur ».

3.  Un rythme rapide ne signifie pas qu’il faut supprimer les liens de cause à effet. En condensant le récit, le risque le plus courant est de supprimer des éléments de préparation indispensables : les répliques semblent alors sortir de nulle part, les personnages savent soudain des choses qu’ils ne devraient pas savoir et les actions ne s’enchaînent plus. Supprimez les répétitions, mais gardez les raisons nécessaires pour comprendre les comportements qui suivent.

4.  Raconter par l’image ne consiste pas à accumuler le jargon de la prise de vues. Une mise en images efficace traduit des états psychologiques abstraits en actions, micro-expressions, espaces, accessoires et conséquences. À l’inverse, elle échoue quand on entasse dans un même plan des changements contradictoires de valeur de cadre, qu’on utilise des termes abstraits impossibles à montrer ou qu’on prévoit plusieurs répliques et des actions complexes dans un plan très court.

5.  Le prompt doit intégrer un contrôle de validation. Un point faible fréquent consiste à détailler le rendu visuel et le format de sortie sans définir assez clairement les exigences d’autovérification et de cohérence des personnages. Les erreurs à haut risque concernent généralement la durée, les personnages, l’attribution des répliques, la fidélité au matériau source et la continuité logique.

## <span id="failure-classes-and-review-order" class="project-doc-anchor" aria-hidden="true"></span><span id="_2-causes-d-echec-courantes" class="project-doc-anchor" aria-hidden="true"></span>2. Causes d’échec courantes {#二、常见失败模式}

Les défaillances à prévenir en priorité comprennent :

- Le visuel ou l’action ne peut pas être réalisé dans le plan donné.

- Inadéquation du rythme, de l'accroche et de la densité d'information.

- Des champs de sortie sont manquants ou les instructions n’ont pas été entièrement suivies.

- Erreurs de répliques, de narration et d’attribution des paroles.

- Des faits issus des documents sources sont omis, réécrits ou développés sans fondement.

- Les informations sur les personnages, leur apparence, leur état et leurs relations ne sont pas cohérents.

- Rupture de la causalité, de la chronologie, de la continuité spatiale ou du contexte.

- La formulation manque de naturel, rend mal le sens ou ne correspond pas au personnage.

- La durée d’un plan, la chronologie ou la durée totale est mal calculée.

- Ignorez les exigences de conformité des canaux de distribution et les contraintes de production.

Vérifiez la qualité dans cet ordre : faits et identité de la personne qui parle → causalité et continuité → durée et charge de chaque plan → cohérence des personnages et des visuels → rythme et accroches → format et langue → conformité et production. Ne commencez pas par juger l’intensité pour n’établir les faits qu’ensuite.

## <span id="separate-the-work-into-stages" class="project-doc-anchor" aria-hidden="true"></span><span id="_3-processus-standard-en-cinq-etapes" class="project-doc-anchor" aria-hidden="true"></span>3. Processus standard en cinq étapes {#三、标准五阶段工作流}

### <span id="phase-1-consigner-les-elements-probants-tires-des-materiaux-sources" class="project-doc-anchor" aria-hidden="true"></span>Phase 1 : Consigner les éléments probants tirés des matériaux sources {#阶段1-素材证据登记}

Extraire les personnages, les identités, les relations, la chronologie, les lieux, les accessoires, les informations connues, les répliques originales, les actions clés, les chaînes de cause à effet, les éléments annonciateurs et le point où s’arrête le contenu fourni. Toute modification ultérieure doit pouvoir être rattachée à des éléments probants du matériau source.

### <span id="phase-2-decisions-d-adaptation-et-condensation-de-l-intrigue" class="project-doc-anchor" aria-hidden="true"></span>Phase 2 : Décisions d’adaptation et condensation de l’intrigue {#阶段2-改编决策与情节压缩}

Indiquez pour chaque contenu s’il faut le conserver, le condenser, le fusionner, le réordonner, le transposer en images, autoriser à le compléter ou interdire tout ajout. Ne complétez que les actions et les transitions nécessaires à la compréhension des plans. N’ajoutez aucun développement inédit de l’intrigue au-delà de la fin du contenu fourni.

### <span id="phase-3-scenario-standard-de-bande-dessinee-animee" class="project-doc-anchor" aria-hidden="true"></span>Phase 3 : scénario standard de bande dessinée animée {#阶段3-标准漫剧剧本}

Pour chaque scène de chaque épisode, fournissez l’en-tête de scène, les personnages présents, l’action à l’écran, les dialogues, les mentions OS/VO nécessaires et les indications sonores. À cette étape, travaillez l’intrigue, les personnages, les émotions et les scènes. Ne générez pas de prompts d’illustration par IA plan par plan.

### <span id="phase-4-dossier-de-production-du-storyboard" class="project-doc-anchor" aria-hidden="true"></span>Phase 4 : Dossier de production du storyboard {#阶段4-分镜生产包}

Découpez le scénario validé en plans et créez un tableau de continuité des personnages et des scènes. Pour chaque plan, définissez la durée, l’échelle de plan, le point de vue, la composition, l’action, les dialogues, les effets sonores, les images de début et de fin et un prompt de génération d’image distinct.

### <span id="etape-5-examen-independant-et-revision-ciblee" class="project-doc-anchor" aria-hidden="true"></span>Étape 5 : examen indépendant et révision ciblée {#阶段5-独立审查与定向修订}

Examinez d’abord, puis révisez. L’examen signale les erreurs factuelles, les incohérences de personnages, les erreurs de durée et les problèmes de charge des plans, de continuité, d’accroche et de format. Lors de la révision, corrigez uniquement les problèmes relevés dans le diagnostic.

## <span id="quality-rules" class="project-doc-anchor" aria-hidden="true"></span><span id="_4-regles-stables-de-revision-qualitative" class="project-doc-anchor" aria-hidden="true"></span>4. Règles stables de révision qualitative {#四、稳定的质量修订规则}

- Limitez les explications. Pour les formats courts, privilégiez les mécanismes compréhensibles au premier coup d’œil, sans alourdir le contenu par de longues explications sur un univers complexe.

- Mettez le conflit au service du genre et du public. Dans une romance tendre, il doit faire avancer la relation et évoluer les personnages. Dans un récit à énigme, il doit renouveler la compréhension du public. Dans un drame cathartique, il doit faire monter la tension puis la relâcher, et non simplement multiplier les péripéties.

- L’arc d’un personnage doit s’appuyer sur une suite d’actions. Le point de départ, le déclencheur, le choix, le prix à payer et le point d’arrivée doivent chacun correspondre à un événement de l’intrigue. Une simple conclusion abstraite ne peut pas les remplacer.

- Restructurez le découpage des épisodes plutôt que de diviser le récit en parts égales. Fusionnez les épisodes faibles et développez les points culminants et les retombées narratives pour que chaque épisode ait une fonction propre et transmette son état aux épisodes suivants.

- Transformez le langage littéraire abstrait en indications de jeu. Décomposez les émotions exprimées par des images en postures, regards, expressions du visage, gestes et résultats observables.

- Les répliques doivent sonner comme à l’oral sans perdre leur logique. En les reformulant dans un langage courant, préservez les points de vue et l’identité des personnages. Ne supprimez pas le contexte qui précède et rend le dialogue compréhensible simplement pour raccourcir les phrases.

- Privilégiez la logique du monde réel. Le comportement des adultes, les procédures professionnelles, les distances physiques, les sources d’information et l’usage des accessoires doivent être plausibles. Ne remplacez pas le conflit par des gestes puérils ou des scènes outrancières.

- Le format de sortie fait partie de la qualité du contenu. Des champs manquants, une réplique attribuée à la mauvaise personne, une indication VO ou OS erronée ou une durée totale incorrecte ne sont pas de simples problèmes de mise en forme : ce sont des incidents de production.

## <span id="timing-model" class="project-doc-anchor" aria-hidden="true"></span><span id="_5-regles-de-duree-et-de-charge-par-plan" class="project-doc-anchor" aria-hidden="true"></span>5. Règles de durée et de charge par plan {#五、时长与镜头负载规则}

1.  Durée des répliques : pour une voix claire en chinois, comptez par défaut 3,5 à 4 caractères chinois par seconde. En cas d’explosion d’émotion, de voix en pleurs ou de pauses fréquentes, comptez 3 à 3,5 caractères chinois par seconde. Intégrez les pauses nécessaires à la durée des répliques ; ne vous contentez pas de compter les caractères.

2.  Moment de l’action

- Un seul changement d’expression ou de regard : environ 1 à 2 secondes.

- Une seule action simple : environ 2 à 3 secondes.

- Action composée avec un point de départ et un résultat : environ 4 à 6 secondes.

- Déplacements des acteurs, interactions, prise ou dépose d’accessoires, ou réactions de plusieurs personnes : prévoir généralement plus de 5 secondes. Scinder en plusieurs plans si nécessaire.

1.  Durée d’un plan. Si les répliques et l’action peuvent se dérouler en même temps, le plan doit durer au moins aussi longtemps que l’élément le plus long. Si les actions doivent se succéder, additionnez leurs durées. Prévoyez 0.5—1 seconde supplémentaire pour la transition. Si un plan ne tient pas dans le temps imparti, scindez-le, coupez du contenu ou prolongez-le. Ne faussez pas la durée totale.

2.  Vérification du cumul : chaque plan doit indiquer une heure de début, une heure de fin et une durée. Additionnez les durées ligne par ligne, puis vérifiez la durée totale. Si elle ne correspond pas à l’objectif, modifiez le contenu des plans ou le temps qui leur est alloué ; ne vous contentez pas de modifier le texte « Durée totale estimée ».

## <span id="visual-continuity" class="project-doc-anchor" aria-hidden="true"></span><span id="_6-regles-de-continuite-pour-les-personnages-et-les-contenus-generes-par-l-ia" class="project-doc-anchor" aria-hidden="true"></span>6. Règles de continuité pour les personnages et les contenus générés par l’IA {#六、角色与-aigc-连续性规则}

- Définissez des repères visuels fixes pour chaque personnage : tranche d’âge, silhouette, traits du visage, coiffure, tenue de référence, objets distinctifs et couleurs.

- Pour chaque scène, consignez les états susceptibles de changer : blessures, taches, degré d’humidité, accessoires détenus, émotions, positions et orientations.

- Maintenez la cohérence de l’éclairage, de la météo, du moment, de la disposition de l’espace et de la direction à l’écran tout au long d’une même scène continue.

- Donnez à chaque plan une seule fonction visuelle principale. Changez de plan si la valeur de cadre change sensiblement, si un personnage change de position ou si l’action entre dans une nouvelle phase.

- Dans les prompts de génération d’images, utilisez « constantes visuelles globales + variables propres au plan » pour éviter de reprendre exactement les mêmes mots-clés à chaque plan et de laisser dériver le style.

- Décrivez entièrement l’apparence de chaque personnage à sa première apparition. Dans les plans suivants, indiquez son ID et les changements d’état propres au plan, sans recréer le personnage.

## <span id="reverse-engineering-a-prompt-from-samples" class="project-doc-anchor" aria-hidden="true"></span><span id="_7-principes-de-construction-de-prompts-a-rebours" class="project-doc-anchor" aria-hidden="true"></span>7. Principes de construction de prompts à rebours {#七、反向-prompt-构建原则}

1.  Déterminez d’abord si l’exemple lui-même mérite de servir de modèle. Ne déduisez pas de règles à partir d’un résultat qui contient des erreurs manifestes.

2.  Classez les traits en observations directes, déductions raisonnables, choix fortuits propres à l’échantillon, erreurs présumées ou éléments indéterminables.

3.  Chaque règle déduite par rétroanalyse est accompagnée d’exemples probants et d’un niveau de confiance.

4.  Ce n’est pas parce qu’un procédé n’apparaît pas dans l’échantillon qu’il faut l’interdire.  Une contrainte négative ne peut découler que d’une règle explicite, d’un évitement répété et constant ou d’éléments probants issus d’une comparaison.

5.  Le nombre d’épisodes, de scènes et de personnages ainsi que la longueur des répliques d’un seul échantillon ne peuvent pas être généralisés tels quels ; les valeurs propres au projet doivent être remplacées par des variables.

6.  Le prompt reconstitué par rétro-ingénierie doit préserver la structure et les capacités sans ériger l’intrigue propre à l’exemple en règle générale.

7.  Un test de reproductibilité est obligatoire : générez un résultat à partir d’entrées inédites du même type, puis comparez la structure, le style, les faits, le rythme et le format sans exiger une reproduction mot pour mot.

8.  La vérification humaine est une étape à part entière, pas un correctif facultatif.

## <span id="acceptance-checklist" class="project-doc-anchor" aria-hidden="true"></span><span id="_8-liste-de-verification-pour-la-validation-des-prompts" class="project-doc-anchor" aria-hidden="true"></span>8. Liste de vérification pour la validation des prompts {#八、prompt-验收清单}

- Tous les éléments d’entrée et les espaces réservés sont présents, et les faits fixes sont séparés des paramètres variables.

- La tâche ne couvre qu’une seule étape : elle ne prend pas en charge à la fois l’écriture du scénario, le storyboard, la relecture et la révision.

- Les limites de ce qui peut être condensé, réorganisé ou complété sont claires.

- Il est possible de retracer ce que sait chaque personnage et à qui revient chaque réplique.

- L’accroche vient de l’intrigue fournie, sans modifier les faits ni aller au-delà du point où s’arrête le texte fourni.

- La durée peut être calculée plan par plan, et la quantité d’action et de dialogues tient dans le nombre de secondes prévu.

- Les composants en aval peuvent lire directement les champs de sortie, sans dépendre d’un préambule explicatif.

- Prévoyez un autocontrôle indépendant et imposez le renvoi d’un diagnostic en cas d’échec, plutôt que l’invention d’un résultat conforme.

- Les exemples en petit nombre ne montrent que le format et les transformations clés, sans polluer la génération par de longs passages de réponses précises.

- Les affirmations factuelles à haut risque, les droits d’auteur, la conformité aux règles des plateformes et les restrictions de production de contenu généré par l’IA font l’objet de vérifications distinctes.

## <span id="asset-record" class="project-doc-anchor" aria-hidden="true"></span><span id="_9-recommandations-pour-l-integration-au-projet" class="project-doc-anchor" aria-hidden="true"></span>9. Recommandations pour l’intégration au projet {#九、项目集成建议}

Pour chaque ressource de prompt, il est recommandé de consigner l’ID du prompt, sa version, l’étape de création, les entrées lues, les champs écrits, les faits établis, les paramètres variables, les interdictions, le schéma de sortie, les règles d’acceptation, les catégories d’échec, les cas de test et l’historique des versions. Le prompt devient ainsi un composant du flux de travail que l’on peut maintenir, plutôt qu’un long texte impossible à suivre.
