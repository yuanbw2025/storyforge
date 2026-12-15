<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="export-delivery-and-sharing" class="project-doc-anchor" aria-hidden="true"></span><span id="exportation-livraison-et-partage" class="project-doc-anchor" aria-hidden="true"></span>Exportation, livraison et partage {#导出、交付与分享}

## <span id="choose-the-entry-and-file-for-your-delivery-goal" class="project-doc-anchor" aria-hidden="true"></span><span id="choisir-le-point-d-entree-et-les-fichiers-selon-le-livrable-attendu" class="project-doc-anchor" aria-hidden="true"></span>Choisir le point d’entrée et les fichiers selon le livrable attendu {#按交付目标选择入口与文件}

| Ce que je veux faire | Comment procéder | À vérifier après l’exportation |
| --- | --- | --- |
| Faire lire une fiction longue à quelqu’un | Accédez à Fiction longue → Versions et exportation, puis choisissez le texte principal en Markdown ou en TXT | Ordre des volumes et des chapitres, début et fin, paragraphes et mise en forme |
| Restaurer un espace de travail entier | Accédez à Accueil → Données et sauvegardes, sélectionnez l’espace de travail et exportez le projet complet au format JSON | Le téléchargement du fichier aboutit ; la restauration crée une copie indépendante |
| Partager une version définitive de fiction courte | Publiez la fiction courte une fois les vérifications terminées, puis sélectionnez la version correspondante pour l’exporter | Numéro de version, texte principal, révision éditoriale et liste de contrôle de livraison |
| Transférer un scénario vers un logiciel d’écriture | Publiez d’abord une version immuable du scénario, puis choisissez Fountain, FDX ou l’impression en PDF | Scènes, personnages, dialogues et sauts de page |
| Livrer une bande dessinée | Choisissez d’abord entre la version storyboard et la version visuelle, puis sélectionnez un format pris en charge par cette version | Ordre des pages, images manquantes, dialogues et polices |
| Réaliser une bande dessinée animée dans un outil externe | Dans le kit d’adaptation à l’outil, copiez les prompts plan par plan et organisez les ressources de référence | Emplacements, versions des ressources, durée, état initial et état final |
| Partager ou tester une œuvre interactive | Sur la page de publication du produit concerné, sélectionnez une version qui a passé les vérifications | Vérifiez que la version prend bien en charge un paquet jouable ou un export autonome ; vérifiez les sauvegardes de jeu séparément |

À chaque fois, vérifiez d’abord l’œuvre en cours et le sélecteur de version avant de cliquer sur le bouton du format. Si le bouton est indisponible, vérifiez s’il manque des éléments ou si la publication n’a pas encore eu lieu. Ne changez pas l’extension d’une sauvegarde pour la faire passer pour un paquet jouable. Avant la première livraison, ouvrez une copie dans un autre lecteur ou dans un outil cible autorisé pour vérifier que le destinataire pourra lire le fichier.

**N’envoyez pas votre seule sauvegarde dans un groupe public.** La version de lecture, le JSON de publication, le paquet de partage du monde, le paquet de l’espace de travail et le JSON complet n’ont pas le même contenu. Si vous devez pouvoir restaurer votre travail, conservez aussi une [sauvegarde complète](/fr/guides/backup-restore).


## <span id="recommended-delivery-sequence" class="project-doc-anchor" aria-hidden="true"></span><span id="ordre-de-livraison-recommande" class="project-doc-anchor" aria-hidden="true"></span>Ordre de livraison recommandé {#推荐交付顺序}

1. Vérifiez l’œuvre et la version sélectionnées.
2. Traitez les propositions non confirmées, les contenus manquants et les problèmes bloquants.
3. Enregistrez les versions de publication ou les éléments d’historique nécessaires.
4. Après l’exportation, ouvrez le fichier et vérifiez ponctuellement le début, la fin et les contenus clés.
5. Conservez séparément une sauvegarde complète.

« Publier » signifie généralement conserver une version locale immuable. Cela ne veut pas dire que l’œuvre apparaît automatiquement sur un site web public.

Le JSON de publication d’une fiction courte enregistre le manifeste de livraison figé. Il ne correspond ni au JSON complet du projet exporté depuis la gestion des données ni au paquet d’espace de travail `.storyforge.json`. Pour connaître les formats de fichiers, les médias inclus et savoir où lancer la restauration, consultez [Enregistrement, sauvegarde et restauration](/fr/guides/backup-restore).

## <span id="before-sharing" class="project-doc-anchor" aria-hidden="true"></span><span id="avant-de-partager" class="project-doc-anchor" aria-hidden="true"></span>Avant de partager {#分享之前}

Vérifiez les droits d’utilisation du texte original, des images, des sons et des documents de référence. Une sauvegarde complète peut contenir des brouillons privés, des propositions et des traces d’exécution. Les fichiers adaptés à la restauration ne se prêtent pas forcément au partage public.

Le kit d’adaptation en BD animée doit encore être importé dans un outil vidéo externe ; même si le storyboard de la bande dessinée est terminé, la version visuelle ne dispose pas forcément de toutes ses images.

À lire ensuite : [Signification des versions](/fr/concepts/versions) · [Confidentialité](/fr/guides/privacy).

## <span id="november-25-actual-markdown-export" class="project-doc-anchor" aria-hidden="true"></span><span id="_25-novembre-export-markdown-effectif" class="project-doc-anchor" aria-hidden="true"></span>25 novembre : export Markdown effectif {#_11月25日-实际-markdown-导出}

L’export Markdown d’une fiction longue sérialise le contenu réel des chapitres en conservant les titres, les listes et le corps du texte. La mise en forme sûre sans équivalent en Markdown peut être conservée sous forme de fragments HTML, avec cette remarque dans le fichier : « Pour restaurer toute la mise en forme, utilisez une sauvegarde complète du projet. » L’export est explicitement refusé si l’ancien HTML est dangereux ou ne peut pas être représenté de manière sûre. Le manuscrit reste intact ; vous pouvez utiliser une copie de lecture en TXT ou une sauvegarde complète du projet. Après l’export, ouvrez le fichier et vérifiez le début, la fin, les listes et les éléments de mise en forme importants. Le fichier Markdown ne remplace pas un paquet de restauration complète. D’après #593.

Décidez d’abord si vous voulez « le faire lire à d’autres », « continuer à le travailler dans d’autres outils » ou « restaurer l’intégralité du projet plus tard ».

| Produit | Principaux modes de livraison | Vérifications avant livraison |
| --- | --- | --- |
| Fiction longue | Texte principal en Markdown ou TXT, sauvegarde JSON | Ordre des chapitres et texte effectif |
| Fiction courte | Markdown, TXT ou JSON | Vérification de l’achèvement, texte principal, révision éditoriale et versions |
| Scénario | Fountain, FDX ou impression | Scènes, mise en forme, sources et double contrôle |
| Bande dessinée | PNG, WebP, CBZ ou PDF, selon la version | Version storyboard ou version visuelle, images et lettrage |
| Ressources pour BD animée | Packs de prompts et de ressources de référence adaptés aux outils | Plans, versions des ressources et contraintes des outils cibles |
| Monde | Pack de partage du monde | Périmètre sémantique, sources, attribution et licence |
| Œuvre interactive | Versions publiées dans l’application et sauvegardes de partie | Conditions d’achèvement de la production et état réel de la partie |