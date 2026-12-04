<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="fiction-prompt-system-index-and-invocation-routes" class="project-doc-anchor" aria-hidden="true"></span><span id="systeme-de-prompts-pour-romans-index-general-et-parcours-d-appel" class="project-doc-anchor" aria-hidden="true"></span>Système de prompts pour romans : index général et parcours d’appel {#小说-prompt-体系总目录与调用路线}
::: tip Source de la migration
Cette page a été migrée des ressources de prompts Word d’origine vers Markdown, en conservant autant que possible la structure, la terminologie, les tableaux et les exemples du texte initial. Ces prompts sont des ressources créatives et méthodologiques, et non les seuls modèles utilisés à l’exécution dans le code actuel de StoryForge. Pour connaître le comportement réel du produit, reportez-vous au dépôt et à l’interface actuels.
:::




Ce répertoire rassemble des prompts prêts à l’emploi pour chaque étape de l’écriture de fiction et propose des parcours d’utilisation pour la fiction longue, la fiction courte, les récits en série et les œuvres de différents genres. Le corpus de base comprend 3 documents méthodologiques, 30 documents de prompts organisés par étape et par genre, et 118 unités de prompts prêtes à l’emploi.

## <span id="forge-writing-workshop-start-with-one-concrete-problem" class="project-doc-anchor" aria-hidden="true"></span><span id="atelier-d-ecriture-storyforge-partir-d-un-probleme-concret" class="project-doc-anchor" aria-hidden="true"></span>Atelier d’écriture StoryForge : partir d’un problème concret {#熔炉写作工坊-从一个具体问题开始}

Il existe 28 modèles d'atelier originaux supplémentaires dans l'application pour compléter la rédaction du texte principal, les révisions partielles et la réduction de l'empreinte IA. Ouvrez la « Bibliothèque de prompts », sélectionnez « Atelier d'écriture du Creuset » dans le champ périmètre, ou recherchez « continuation », « dialogue », « supprimer-empreinte-IA ». Les nouveaux modèles sont désactivés par défaut et n'affectent pas les sélections existantes.

- Vous n’avez qu’une idée : choisissez « Commencer par une phrase ». Inutile de renseigner des fiches de personnages complètes ou tous les détails de l’univers.
- Vous êtes prêt à rédiger : choisissez « Fiche de scène » ou « Rédiger scène par scène », puis indiquez l’objectif et où vous arrêter.
- Le style est mécanique : choisissez d’abord « Diagnostic des traces d’IA » pour cerner les problèmes, puis optez selon vos besoins pour une retouche légère fidèle à l’original ou un travail sur les groupes de phrases, les détails ou les dialogues. Inutile de tout lancer.
- Vous avez terminé un chapitre : choisissez « Relais précis », vérifiez ce que les personnages savent et ce qui s’est réellement passé, puis passez au chapitre suivant.
- Vous vous préparez à publier : utilisez la vérification par lecture à l’aveugle et les outils de titre et de résumé pour vérifier que vous ne promettez pas plus que ce que l’histoire offre.

Dans le nœud du flux de travail, sélectionnez le module de prompts correspondant, indiquez le nom dans « Modèle de ce nœud », puis renseignez le contenu. Lorsque vous raccordez une sortie en amont, définissez la variable cible sur `text`. Ces modèles de l’Atelier traitent les éléments que vous fournissez explicitement ; ils ne lisent pas automatiquement l’œuvre entière. Dans « Instructions pour l’IA », vous pouvez préciser le style, les faits à ne pas modifier et le nombre de caractères.

Une fois activés dans la bibliothèque, les quatre modèles « Rendre le texte moins artificiel · » peuvent aussi être utilisés dans l’outil qui rend le texte moins artificiel. Ils renvoient uniquement le texte révisé. Les modèles de diagnostic, d’analyse stylistique et autres renvoient des rapports et doivent être exécutés séparément dans le flux de travail. Vous pouvez cloner ces modèles dans « Mes modèles », puis reformuler leurs consignes. Rendre le texte moins artificiel consiste à améliorer l’expression, non à contourner la détection de l’IA ni à remplacer le style propre à l’auteur.

## <span id="_1-read-first" class="project-doc-anchor" aria-hidden="true"></span><span id="_1-a-lire-avant-utilisation" class="project-doc-anchor" aria-hidden="true"></span>1. À lire avant utilisation {#一、使用前先读}

1.  [Plan directeur : étapes d’écriture d’un roman et système de prompts](https://www.kdocs.cn/wiki/l/0lcaOQZ5TDCnm7)

2.  [Fondements méthodologiques : principes de conception des prompts pour l’écriture de romans](https://www.kdocs.cn/wiki/l/0lcnWdWlcvxF0Y)

3.  [Normes de qualité : structure des ressources de prompts, seuils de validation et tests](https://www.kdocs.cn/wiki/l/0lcjNuozzqZhuT)

4.  [Guide d’utilisation : comment lancer les prompts de rédaction de romans dans StoryForge](https://www.kdocs.cn/wiki/l/0lci69zHlY9GkZ)

## <span id="_2-project-definition-and-story-core" class="project-doc-anchor" aria-hidden="true"></span><span id="_2-lancement-du-projet-et-cœur-du-recit" class="project-doc-anchor" aria-hidden="true"></span>2. Lancement du projet et cœur du récit {#二、立项与故事核心}

|          |                                                                        |                                   |                                |
|----------|------------------------------------------------------------------------|-----------------------------------|--------------------------------|
| **Phase** | **Document** | **Quand l’utiliser** | **Principaux livrables** |
| P00 | [Brief de création et diagnostic des lacunes](https://www.kdocs.cn/wiki/l/0lcvKwfPJwKHzX) | Vous n’avez que des idées éparses ou les exigences sont contradictoires | Brief de création, contraintes clés et questions à trancher |
| P01 | [Tri des matériaux hétérogènes et fiches d’inspiration originale](https://www.kdocs.cn/wiki/l/0lce4t4aMBDEXR) | Vous avez accumulé beaucoup d’inspirations, de références ou de prompts bruts | Unités élémentaires d’inspiration originale, regroupements et pistes de combinaison |
| P02 | [Sujet, promesse au lectorat et différenciation](https://www.kdocs.cn/wiki/l/0lckAt1Kt5Lcju) | Vous devez déterminer à qui s’adresse l’œuvre et quelle expérience elle propose | Promesse principale, limites du genre et leviers de différenciation |
| P03 | [Sélection des concepts et mise à l’épreuve de la prémisse](https://www.kdocs.cn/wiki/l/0lcv5vujtgLxtN) | Vous avez plusieurs idées de récit ou le cœur de l’histoire reste fragile | Comparaison des options, mise à l’épreuve et cœur du récit |
| P08 | [Choix du modèle structurel et tournants à l’échelle du livre](https://www.kdocs.cn/wiki/l/0lcgOj5DpfxyOR) | Le cœur du récit est établi et vous vous apprêtez à planifier le livre entier | Choix de la structure, tournants majeurs et vérification rétrospective de la fin |

Ordre d’appel recommandé : P00 → P01 (si vous avez des éléments à fournir) → P02 → P03 → P08. Si vous constatez à une étape quelconque qu’une hypothèse de départ a changé, vous pouvez revenir en arrière pour apporter des modifications. Il n’est pas nécessaire de tout finaliser en un seul passage.

## <span id="_3-research-world-character-and-plot-engine" class="project-doc-anchor" aria-hidden="true"></span><span id="iii-recherche-univers-personnages-et-moteur-d-intrigue" class="project-doc-anchor" aria-hidden="true"></span>III. Recherche, univers, personnages et moteur d’intrigue {#三、研究、世界、人物与剧情发动机}

| | | | |
|---|---|---|---|
| **Étape** | **Document** | **Nombre de prompts** | **Usages principaux** |
| P04 | [Kit sur les limites factuelles et la recherche pour la fiction](https://www.kdocs.cn/wiki/l/0lcsPjwj2jXbUp) | 3 | Questions de recherche, arbitrage factuel, transformation des faits en intrigue |
| P05 | [Kit de construction causale et de cohérence du monde](https://www.kdocs.cn/wiki/l/0lciJZgiDGrjSI) | 4 | Monde minimal, chaînes causales, détails du quotidien, recherche d’incohérences |
| P06 | [Kit sur les motivations, les relations et les arcs des personnages](https://www.kdocs.cn/wiki/l/0lcnVCh5mVZq2l) | 4 | Motivations des personnages, rapports d’opposition, réseau de personnages secondaires, état à chaque étape |
| P07 | [Kit d’escalade des conflits, de révélation des informations et d’entrecroisement des intrigues](https://www.kdocs.cn/wiki/l/0lchvAc71vXh2t) | 4 | Moteur de l’intrigue, escalade, matrice d’information, collisions entre fils narratifs |

Le monde, les personnages et l’intrigue peuvent évoluer en boucle : les conditions du monde modifient les choix des personnages, ces choix changent les conséquences des événements, et ces nouvelles conséquences amènent à leur tour à remanier le monde et le plan.

## <span id="_4-length-and-delivery-branches" class="project-doc-anchor" aria-hidden="true"></span><span id="iv-longueur-et-branches-de-livraison" class="project-doc-anchor" aria-hidden="true"></span>IV. Longueur et branches de livraison {#四、篇幅与交付分支}

- Fiction longue : [Promesses à l’échelle du tome, intrigues multiples et milieu du récit](https://www.kdocs.cn/wiki/l/0lclzQxBupSgH2), 4 prompts.

- Fiction courte : [Unité d’effet, concision et dénouement](https://www.kdocs.cn/wiki/l/0lcaficbEhnJ0q), 4 prompts.

- Couche supplémentaire pour les récits en feuilleton : [Satisfaction du lecteur, points de coupure et production](https://www.kdocs.cn/wiki/l/0lcuWWvLPvKY5r), 4 prompts, activés uniquement pour les récits en feuilleton.

Choisissez entre fiction longue et fiction courte pour la structure principale ; la publication en série est une couche de production supplémentaire, pas une troisième structure narrative.

## <span id="_5-chapters-prose-and-continuity" class="project-doc-anchor" aria-hidden="true"></span><span id="_5-chapitres-scenes-texte-principal-et-continuite" class="project-doc-anchor" aria-hidden="true"></span>5. Chapitres, scènes, texte principal et continuité {#五、章场、正文与连续性}

1.  [P10 Fonction des chapitres, tournants des scènes et émotions](https://www.kdocs.cn/wiki/l/0lco2UQN2VkW8B) : 5 prompts, dont la création de titres de chapitre.

2.  [P11 Premier chapitre, écriture de la suite, dialogues, actions et narration](https://www.kdocs.cn/wiki/l/0lcowtLGm5Uaiw) : 6 prompts.

3.  [P12 Mémoire des chapitres, faits, état, chronologie et indices annonciateurs](https://www.kdocs.cn/wiki/l/0lcb9Pb2ZYmLZG) : 6 prompts.

Cycle recommandé : tâche du chapitre → fiches de scène → texte du manuscrit → mémoire du chapitre et changements d’état → rapprochement avec le plan → chapitre suivant. Mettez à jour les informations de continuité après la validation de chaque chapitre, sans attendre la fin du livre pour rattraper le retard.

## <span id="_6-revision-and-reader-validation" class="project-doc-anchor" aria-hidden="true"></span><span id="_6-revision-et-validation-aupres-des-lecteurs" class="project-doc-anchor" aria-hidden="true"></span>6. Révision et validation auprès des lecteurs {#六、修订与读者验证}

|          |                                                                                |               |                                      |
|----------|--------------------------------------------------------------------------------|---------------|--------------------------------------|
| **Étape** | **Document** | **Nombre de prompts** | **Principes d’utilisation** |
| P13 | [Révision de fond, causalité, personnages et fins](https://www.kdocs.cn/wiki/l/0lcrcINW2KGfVl) | 5 | Traiter d’abord les problèmes de récit ; poser le diagnostic avant de réécrire |
| P14 | [Scènes, dialogues, point de vue, rythme et réécriture ciblée](https://www.kdocs.cn/wiki/l/0lcoTlvRqcNpQc) | 6 | Préciser ce qui peut être modifié |
| P15 | [Lecture à l’aveugle du premier chapitre, attentes satisfaites et simulation de bêta-lecture](https://www.kdocs.cn/wiki/l/0lcn1jW5gNO3Zj) | 5 | Repérer les difficultés de lecture potentielles sans remplacer les retours de véritables lecteurs |

Ordre recommandé : P13 → restructurer selon la piste retenue → P14 → P15 → apporter des corrections ciblées aux problèmes confirmés.

## <span id="_7-packaging-and-prompt-management" class="project-doc-anchor" aria-hidden="true"></span><span id="_7-conditionnement-et-gestion-des-prompts" class="project-doc-anchor" aria-hidden="true"></span>7. Conditionnement et gestion des prompts {#七、包装与-prompt-管理}

- [P16 Titres de livres, textes de présentation, synopsis, étiquettes et soumissions](https://www.kdocs.cn/wiki/l/0lcoiRJH3ih5wT) : 5 prompts.

- [P17 Bilan d'exécution, évaluation de version et génération de prompts](https://www.kdocs.cn/wiki/l/0lchNxFtsnUcEG) : 5 prompts.

Une présentation sans révélations et un synopsis complet de l’intrigue remplissent des fonctions différentes et ne sont pas interchangeables. Toute nouvelle version d’un prompt doit être validée sur plusieurs types d’exemples.

## <span id="_8-genre-specialties" class="project-doc-anchor" aria-hidden="true"></span><span id="_8-points-propres-a-chaque-type" class="project-doc-anchor" aria-hidden="true"></span>8. Points propres à chaque type {#八、类型专项}

| | | | |
|---|---|---|---|
| **Type** | **Document** | **Nombre de prompts** | **Points clés d’utilisation** |
| Énigme à indices loyaux | [Solution, indices, fausses pistes et révélation](https://www.kdocs.cn/wiki/l/0lcnEVcYBznb7n) | 5 | Le lectorat a accès aux preuves déterminantes |
| Romance | [Relations, attirance, obstacles, intimité et dénouement](https://www.kdocs.cn/wiki/l/0lcfRKxjIgrIrX) | 5 | Distinguer la romance en tant que genre, les récits sur l’amour et les intrigues amoureuses secondaires |
| Progression | [Capacités, ressources, défis et coûts](https://www.kdocs.cn/wiki/l/0lcv0YybfYKSHC) | 5 | Rendre les progrès perceptibles, montrer comment les acquis sont obtenus et introduire de nouvelles contraintes |
| Fiction historique | [Repères historiques, couleur d’époque et histoire inventée](https://www.kdocs.cn/wiki/l/0lccHlCMH3NYnz) | 4 | Distinguer les faits établis, les points controversés, les lacunes et la fiction |
| Science-fiction | [Nouveaux postulats, contraintes technologiques et conséquences humaines](https://www.kdocs.cn/wiki/l/0lcm1MJQ5bLb8g) | 4 | Déduire du postulat les institutions et les choix des personnages |
| Fantasy | [Règles de la magie, mythes et cultures, et spectaculaire](https://www.kdocs.cn/wiki/l/0lchpKyA82DFlc) | 4 | Le mystère ne permet pas de modifier les conséquences à volonté |
| Récit choral | [Points de vue multiples, poids des personnages et puzzle d’informations](https://www.kdocs.cn/wiki/l/0lcn9SOEsHgbLD) | 4 | Les points de vue essentiels sont irremplaçables ; ne pas répartir les scènes à parts égales |
| Fiction réaliste et littéraire | [Pressions du quotidien, intrigue discrète et sens ouvert](https://www.kdocs.cn/wiki/l/0lcvFd9VoYW491) | 4 | Même une intrigue discrète suppose des changements ; les personnages ne servent pas seulement à illustrer un sujet |
| Horreur | [Menace, inconnu, montée de la tension et effroi persistant](https://www.kdocs.cn/wiki/l/0lcsscDZtivhaA) | 4 | L’inconnu a des limites ; intensifier l’horreur ne consiste pas seulement à ajouter du sang |
| Comédie | [Contrastes, malentendus, rythme et dignité des personnages](https://www.kdocs.cn/wiki/l/0lcosuQedGg5Ew) | 4 | Les personnages suivent leur propre logique ; ne pas les rendre moins intelligents pour faire rire |

Les consignes propres à un genre ne couvrent que les règles d’écriture de ce genre. Les règles définies par l’auteur pour son projet priment toujours. Pour une œuvre qui mêle plusieurs genres, définissez une promesse principale et chargez au besoin quelques genres complémentaires.

## <span id="_9-shortest-usable-routes" class="project-doc-anchor" aria-hidden="true"></span><span id="_9-parcours-viable-le-plus-court" class="project-doc-anchor" aria-hidden="true"></span>9. Parcours viable le plus court {#九、最短可用路线}

- Manuscrit complet de fiction longue : P00 → P02 → P03 → P05/P06/P07 → P08 → P09L → boucle P10/P11/P12 → P13/P14/P15 → P16.

- Fiction longue en feuilleton : suivez le parcours ci-dessus, complété par P09R. Classez et évaluez les retours du lectorat avant de décider de modifier ou non le plan.

- Fiction courte : P00 → P01/P03 → P09S → P10 (allégé) → P11 → P14/P15 → P16.

- Révision existante du manuscrit complet : P13 → audit de continuité P12 → P14 → P15 → P16.

## <span id="_10-usage-principles" class="project-doc-anchor" aria-hidden="true"></span><span id="_10-principes-d-utilisation" class="project-doc-anchor" aria-hidden="true"></span>10. Principes d’utilisation {#十、使用原则}

1.  N’exécutez pas simultanément plusieurs prompts de génération qui modifieraient le même fait cible.

2.  L’auteur doit confirmer le résultat du diagnostic avant son intégration au prompt de révision.

3.  Les règles du genre et les stratégies de publication en série ne doivent pas primer sur les faits déjà écrits ni sur les choix explicites de l’auteur.

4.  Utilisez les références uniquement pour en dégager les procédés de création. Ne reprenez ni les noms propres ni les tournures caractéristiques dans l’œuvre finale.

5.  Avant chaque écriture, conservez le brouillon original, la version du prompt, un instantané des données d’entrée et la trace de l’adoption.
