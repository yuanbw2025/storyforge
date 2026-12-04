<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="import-existing-fiction-and-references" class="project-doc-anchor" aria-hidden="true"></span><span id="importer-des-romans-existants-et-des-documents-de-reference" class="project-doc-anchor" aria-hidden="true"></span>Importer des romans existants et des documents de référence {#导入已有小说与参考资料}

## <span id="choose-between-two-import-routes-first" class="project-doc-anchor" aria-hidden="true"></span><span id="deux-methodes-d-importation-choisissez-la-bonne-avant-de-commencer" class="project-doc-anchor" aria-hidden="true"></span>Deux méthodes d’importation : choisissez la bonne avant de commencer {#两条导入路线-先选对再操作}

### <span id="bring-in-your-own-prose-without-ai-extraction" class="project-doc-anchor" aria-hidden="true"></span><span id="je-veux-simplement-ajouter-mon-propre-texte" class="project-doc-anchor" aria-hidden="true"></span>Je veux simplement ajouter mon propre texte {#只想把自己的正文放进来}

1. Ouvrez « Fiction longue → Importation de document », sélectionnez le fichier d’origine ou collez le texte original, puis attendez la fin de l’extraction locale. Vérifiez d’abord le début et la fin, les titres des chapitres et le découpage. Si l’aperçu ne montre que le début, n’en concluez pas que l’original a été tronqué.
2. Sélectionnez « Importer le corps du texte tel quel dans une nouvelle fiction longue », puis confirmez après avoir vérifié le nombre de chapitres et de caractères. Cette option ne fait pas appel à l’IA pour extraire les éléments de l’univers narratif. En l’absence de titres, elle n’invente pas de chapitres à partir d’un nombre arbitraire de caractères.
3. Si l’œuvre de destination existe déjà et que vous souhaitez la compléter, vérifiez qu’il s’agit de la bonne œuvre et repérez les éventuels chapitres en double avant de confirmer « Ajouter de nouveaux volumes et le corps du texte à la suite ». L’ajout conserve le contenu existant. Une nouvelle importation manuelle peut créer des doublons.
4. Revenez à la bibliothèque de fictions longues et ouvrez le résultat. Vérifiez le premier et le dernier chapitre ainsi que l’espacement entre les paragraphes, enregistrez une sauvegarde complète et conservez une copie séparée du fichier d’origine.

### <span id="extract-characters-settings-or-analyze-a-reference-with-ai" class="project-doc-anchor" aria-hidden="true"></span><span id="lorsque-l-ia-doit-extraire-des-personnages-des-elements-de-l-univers-ou-des-analyses-de-references" class="project-doc-anchor" aria-hidden="true"></span>Lorsque l’IA doit extraire des personnages, des éléments de l’univers ou des analyses de références {#需要-ai-提取人物、设定或参考分析}

1. Terminez l’extraction du texte source et vérifiez le périmètre. Configurez un modèle disponible avant de choisir le type d’analyse voulu.
2. Vérifiez le découpage automatique ou manuel. Une fois l’analyse lancée, consultez sa progression et les résultats par segment. Ne lancez pas plusieurs analyses du même livre en parallèle.
3. Sur la page de révision des propositions, vérifiez l’identité des personnages, le rattachement aux chapitres, les catégories de l’encyclopédie et les entrées homonymes. Faites une sélection explicite avant de confirmer ; ne tenez pas toutes les hypothèses pour des faits établis dans l’œuvre.
4. En cas d’échec, consultez le rapport pour distinguer les éléments non traités, les échecs avérés et les résultats inconnus. Reprenez l’exécution initiale à l’aide de l’option autorisée. Les originaux sont conservés dans la session ; la sauvegarde JSON n’en contient pas de copie. Téléchargez-les et conservez-les séparément.

Pour les PDF numérisés, les tableaux complexes et les mises en page à plusieurs colonnes, vérifiez d’abord manuellement le résultat de l’extraction. Si aucun texte n’est exploitable, ne remplacez pas l’OCR par des appels répétés au modèle.


## <span id="confirming-and-recovering-import-parsing" class="project-doc-anchor" aria-hidden="true"></span><span id="confirmation-et-recuperation-de-l-analyse-des-imports" class="project-doc-anchor" aria-hidden="true"></span>Confirmation et récupération de l’analyse des imports {#导入解析的确认与恢复}

L’analyse du document génère d’abord une proposition récupérable. Vérifiez l’œuvre cible, le fichier d’origine et le contenu avant de confirmer l’adoption. Actualiser la page ou ouvrir une tâche en échec rétablit la tentative initiale ; poursuivre ne déclenche pas automatiquement une nouvelle requête payante. Si le fichier a été remplacé ou si la source a changé, vérifiez-les à nouveau avant de poursuivre. L’analyse des références ne fusionne pas automatiquement les personnages existants, et le texte original des références reste local et privé. Voir [Analyse des références](/fr/features/longform/references), d’après [#307](https://github.com/yuanbw2025/storyforge/pull/307) et [#386](https://github.com/yuanbw2025/storyforge/pull/386).


Déterminez d’abord ce que vous voulez faire du contenu, puis choisissez par où commencer. Importer une sauvegarde et demander à l’IA d’analyser un roman sont deux démarches différentes.

| Matériaux et objectifs | Point d’accès | Un modèle peut-il être appelé ? |
| --- | --- | --- |
| Restaurer un projet StoryForge | Import JSON dans Sauvegarde et restauration des données | L’importation des données ne nécessite pas d’IA en soi |
| Transformer un texte existant en matériau pour une fiction longue | Fiction longue → Importer un document | L’analyse et l’extraction du contenu peuvent faire appel à l’IA |
| Étudier des œuvres de référence | Espace de travail Fiction longue → Références et analyse du projet | L’analyse par IA fait appel à un modèle |
| Adapter un roman en matériau pour un scénario, une bande dessinée ou une bande dessinée animée | Rubrique Œuvre source du produit correspondant | La génération de l’adaptation fera ensuite appel à un modèle |

## <span id="before-import" class="project-doc-anchor" aria-hidden="true"></span><span id="avant-l-importation" class="project-doc-anchor" aria-hidden="true"></span>Avant l’importation {#导入前}

Enregistrez une sauvegarde complète du projet en cours. Confirmez l’œuvre et le monde de destination, puis vérifiez si le fichier contient des informations privées, des clés API ou du contenu que vous n’avez pas le droit d’utiliser.

Reportez-vous au sélecteur de fichiers actuel pour connaître les formats de documents pris en charge. L’importation de documents sources pour un scénario accepte les formats TXT, Markdown, DOCX et PDF. Ne supposez pas que le texte principal d’un PDF numérisé puisse être extrait comme celui d’un fichier texte.

## <span id="during-import" class="project-doc-anchor" aria-hidden="true"></span><span id="pendant-l-importation" class="project-doc-anchor" aria-hidden="true"></span>Pendant l’importation {#导入过程中}

Vérifiez le texte extrait, le découpage en chapitres et la portion de la source retenue avant de lancer les étapes nécessitant l’IA. Les documents longs peuvent être analysés en plusieurs étapes. Ne lancez pas plusieurs importations en parallèle simplement parce que l’attente se prolonge.

Consultez la progression de l’importation, les propositions et les rapports. Avant de fusionner, vérifiez les personnages qui portent le même nom, les chapitres en double et le rattachement des éléments. Ne prenez pas des noms similaires pour un même personnage.

## <span id="after-import" class="project-doc-anchor" aria-hidden="true"></span><span id="apres-l-importation" class="project-doc-anchor" aria-hidden="true"></span>Après l’importation {#导入后}

Vérifiez le début et la fin du texte principal, l’ordre des chapitres, les personnages clés et les documents structurés générés. Les faits extraits par l’IA peuvent être erronés : lisez les éléments qui les étayent avant de les confirmer.

Lorsque vous adaptez un roman existant, conservez la source du texte original. Ne modifiez pas directement la fiche source dans le seul but de valider le contrôle de fin d’adaptation.

## <span id="older-backups" class="project-doc-anchor" aria-hidden="true"></span><span id="note-sur-les-anciennes-sauvegardes" class="project-doc-anchor" aria-hidden="true"></span>Note sur les anciennes sauvegardes {#旧备份提示}

L’importation actuelle des sauvegardes vérifie les versions et n’accepte pas n’importe quel ancien format. Conservez la sauvegarde et l’environnement d’exécution d’origine, et lisez les [notes de mise à niveau et de compatibilité](/fr/updates/compatibility). Ne modifiez pas manuellement le numéro de version JSON pour contourner la vérification.

## <span id="when-some-analysis-chunks-fail" class="project-doc-anchor" aria-hidden="true"></span><span id="lorsque-certains-blocs-d-analyse-echouent" class="project-doc-anchor" aria-hidden="true"></span>Lorsque certains blocs d’analyse échouent {#某些分析块失败时}

Dans le rapport, « Réessayer les blocs en échec » relance les parties en échec et poursuit le traitement des blocs qui n’ont pas encore été traités. Les blocs déjà traités avec succès ne sont pas réécrits. Une reprise explicite ouvre une nouvelle série limitée de tentatives pour les blocs en échec qui ont épuisé leurs tentatives.

Une nouvelle tentative automatique n’a lieu que si le service renvoie une réponse 503 signalant une surcharge et indiquant explicitement qu’une nouvelle tentative est possible. Chaque bloc peut faire l’objet de 3 tentatives au total. Si le JSON est incomplet, s’il y a un problème d’autorisation ou si le résultat est inconnu, le traitement s’arrête et conserve l’état d’échec. Consultez les journaux et la configuration du modèle avant de décider s’il faut réessayer manuellement. Ne considérez pas un résultat d’analyse syntaxique partiel comme une réussite complète.

## <span id="november-29-large-files-tables-and-original-chapters" class="project-doc-anchor" aria-hidden="true"></span><span id="_29-novembre-gros-fichiers-tableaux-et-integration-du-texte-source-aux-chapitres" class="project-doc-anchor" aria-hidden="true"></span>29 novembre : gros fichiers, tableaux et intégration du texte source aux chapitres {#_11月29日-大文件、表格与原文落章}

L’importation de documents accepte désormais les fichiers TXT et MD jusqu’à 512 Mio. L’index local est construit par fenêtres de taille limitée, et l’interface ne prévisualise que le début du document. Le découpage automatique tient compte de la capacité totale de requête de la connexion actuelle ; vous pouvez aussi choisir explicitement le découpage manuel. Annuler la préparation ne lance aucune requête payante. Si vous changez de fichier ou choisissez de coller du texte, les anciens résultats d’extraction ne peuvent pas écraser la nouvelle entrée. À la reprise, le fichier d’origine, le périmètre et l’empreinte sont vérifiés, sans nouveau découpage ni réenvoi des tâches dont l’état est inconnu (#721/#724/#737).

Le processus existant de révision des imports permet d’extraire des fichiers XLSX sans macros les feuilles de calcul, les coordonnées, l’état de masquage, les cellules fusionnées, le texte d’origine des formules et leurs valeurs en cache, le système de dates et les références aux formats numériques. Les formules ne sont pas évaluées et les liens externes ne sont pas suivis. Tout fichier endommagé, chiffré, dépourvu de résultats de formules en cache ou contenant des relations non valides est rejeté dans son intégralité. Word fournit un repère structurel en lecture seule pour les titres, les paragraphes et les tableaux. L’annulation d’un import PDF libère la tâche sans livrer une version partielle du texte source. Les documents à plusieurs colonnes, l’ordre de lecture, les images et les mises en page complexes nécessitent toujours une vérification manuelle. La reconnaissance optique de caractères (OCR) n’est pas activée pour autant (#777/#800/#801).

Sur la page des documents, choisissez « Importer le texte tel quel dans une nouvelle fiction longue ». Confirmez le nombre de chapitres et de caractères pour créer directement les chapitres, sans faire appel à l’IA pour extraire les éléments de l’univers. Pour la fiction longue indépendante en cours, vous pouvez aussi confirmer « Ajouter un nouveau volume et son texte » pour conserver les chapitres existants et les éléments de l’univers. Répéter un import manuel ajoute des copies. Si le texte source ne comporte pas de titres, l’import ne crée pas de chapitres artificiels à intervalles fixes de caractères. Les caractères des lignes vides sont conservés comme dans l’original (#802/#846/#848).

Dans le rapport, vous pouvez sélectionner « Télécharger le fichier original ». Fermer le rapport terminé ou recommencer ne fait que vider le cache de décodage. Les originaux restent dans la session d’origine et ne sont supprimés conformément à leur cycle de vie que si vous nettoyez explicitement la session ou l’espace de travail. Les sauvegardes JSON ne contiennent pas de copies de ces originaux : conservez les fichiers source séparément. Si le téléchargement échoue, gardez l’original et consultez le message affiché, sans réimporter le fichier pour l’écraser (#854).


## <span id="november-27-follow-up-check-duplicate-project-references" class="project-doc-anchor" aria-hidden="true"></span><span id="ajout-du-27-novembre-verifier-les-doublons-avant-d-importer-les-references-du-projet" class="project-doc-anchor" aria-hidden="true"></span>Ajout du 27 novembre : vérifier les doublons avant d’importer les références du projet {#_11月27日追加-项目参考导入前核对重复}

Lorsque vous cliquez sur « Importer une référence de projet », le système signale, avant confirmation, les références de l’œuvre en cours qui ont le même nom ou la même empreinte de fichier d’origine. Vérifiez d’abord les éléments existants, puis choisissez de poursuivre ou d’annuler l’importation. Le signalement ne fusionne, ne supprime et n’écrase rien automatiquement, et ne sollicite pas de modèle pour la seule détection. Si vous changez de fichier ou d’œuvre cible, un ancien aperçu n’ouvrira pas la fenêtre de confirmation avec retard.

Si la lecture des références existantes échoue, il se peut qu’aucun avis ne s’affiche, mais la confirmation reste possible. L’absence d’avis ne prouve pas l’absence de doublons. Cet ajout permet uniquement de vérifier les références au sein de l’œuvre ; il n’ajoute ni OCR, ni prise en charge de XLSX, ni possibilité d’inclure les originaux dans les sauvegardes portables. D’après #689. Pour les documents complets et les services de capacité inconnue, suivez les vérifications de la rubrique [Configuration du modèle](/fr/getting-started/model-config).


## <span id="november-25-text-layers-csv-grids-and-same-name-hints" class="project-doc-anchor" aria-hidden="true"></span><span id="_25-novembre-couche-de-texte-tableaux-csv-et-avertissements-de-noms-identiques" class="project-doc-anchor" aria-hidden="true"></span>25 novembre : couche de texte, tableaux CSV et avertissements de noms identiques {#_11月25日-文本层、csv-表格与同名提示}

Après l’envoi, vérifiez d’abord l’état de l’extraction. Si aucun texte copiable n’est détecté, le fichier original et la session inachevée sont conservés, sans découpage ni analyse par le modèle ; vous pouvez joindre du texte copiable ou le saisir manuellement. Aucune reconnaissance optique de caractères n’est effectuée automatiquement, et cela n’ajoute pas la prise en charge des fichiers XLSX. Pour les fichiers CSV, les virgules, les guillemets et les sauts de ligne servent à produire un résumé du tableau en lecture seule et un aperçu des dix premières lignes. Les lignes de longueurs différentes ou les guillemets incorrects sont signalés ; les cellules ne sont pas réécrites à votre place. Voir #617/#619/#624.

Avant le début de la confirmation, les chapitres existants qui portent le même titre peuvent être signalés. Vérifiez les homonymes parmi les personnages sur la page de révision par blocs des propositions déjà analysées. Les propositions d’articles d’encyclopédie sont signalées lorsqu’elles relèvent de la même catégorie et du même groupe de mondes. S’il y a plusieurs mondes, déterminez d’abord le groupe cible. Si aucun groupe n’a été sélectionné ou s’il est impossible de le déterminer, ne présumez pas du rattachement. Les signalements servent uniquement à la vérification. Les règles existantes de confirmation, d’annulation, de dédoublonnage et d’écriture restent en vigueur ; aucun signalement n’entraîne de remplacement ni de suppression silencieuse. D’après #628/#633/#637/#644/#648.

L’entrée destinée à l’analyse des documents est organisée selon la capacité vérifiée de la connexion et le contrôle préalable de la requête complète. Lorsque la capacité est inconnue, l’ancienne valeur de 100 000 sert de repère et non de plafond universel. Une requête dépassant la capacité réelle peut toujours être refusée avant l’envoi ; le texte original et la plage figée sont conservés. D’après #625/#629.

## <span id="november-23-full-source-entry-extraction" class="project-doc-anchor" aria-hidden="true"></span><span id="_23-novembre-extraction-d-entrees-a-partir-de-sources-integrales" class="project-doc-anchor" aria-hidden="true"></span>23 novembre : extraction d’entrées à partir de sources intégrales {#_11月23日-完整来源的词条提取}

Le découpage des éléments d’univers de fiction longue en fiches passe par des tâches V2 reprises après interruption : envoyez d’abord le texte source intégral. Ne le subdivisez selon les paragraphes figés que si une limite réelle de capacité ou une sortie incomplète est constatée. Une même tâche racine ne regroupe que les éléments effectivement envoyés et dont la provenance est vérifiable. Les conflits de champs, les éléments issus d’une autre tâche ou les provenances falsifiées bloquent la suite du traitement. Les fiches déjà établies ne sont pas écrasées automatiquement.

La proposition, les modifications de l’auteur et la réponse originale restent dans la même chaîne de preuves. L’actualisation rétablit la réponse originale déjà payée sans renvoyer de requête. Les nouvelles tâches et les requêtes non envoyées issues d’anciens modèles sont vérifiées séparément. Les anciennes requêtes dont l’issue est inconnue ne sont pas renvoyées et les originaux ne sont pas réécrits. Si des tâches sur différentes pages s’excluent mutuellement, traitez d’abord la tâche initiale ; n’en commencez une nouvelle qu’après avoir explicitement abandonné la première. D’après #567.

La branche principale conserve désormais l’intégralité des fragments, hypothèses, sources et questions à réexaminer des candidats longs valides, sans en tronquer la fin à cause de l’ancien plafond commun. L’identité, les références, blocking et l’adoption explicite par l’auteur restent soumis à des contrôles stricts. Ce changement ne signifie pas que les limites de quantité et de texte ont été supprimées pour tous les produits indépendants. D’après #565/#573.

## <span id="november-21-complete-request-preflight" class="project-doc-anchor" aria-hidden="true"></span><span id="_21-novembre-verification-prealable-de-la-requete-complete" class="project-doc-anchor" aria-hidden="true"></span>21 novembre : vérification préalable de la requête complète {#_11月21日-完整请求预检}

L’analyse de documents vérifie au préalable la capacité nécessaire d’après le prompt complet tel qu’il est effectivement rendu, le catalogue des catégories, le contexte existant et les options du fournisseur, et pas seulement la longueur du texte source. En cas de refus, le texte source et le périmètre de reprise figé sont conservés. Le nouveau planificateur de périmètre et les simples contrats relatifs à la racine des sauvegardes de l’espace de travail et à l’examen des importations ne font que poser les bases : ils ne sont pas reliés au composant d’écriture des importations en production et ne constituent pas un nouveau point d’entrée pour importer uniquement des mondes. D’après #538 et #562.

## <span id="november-19-original-chapters-and-extraction-recovery" class="project-doc-anchor" aria-hidden="true"></span><span id="_19-novembre-decoupage-de-l-œuvre-originale-en-chapitres-et-retablissement-de-l-analyse" class="project-doc-anchor" aria-hidden="true"></span>19 novembre : découpage de l’œuvre originale en chapitres et rétablissement de l’analyse {#_11月19日-原作分章与解析恢复}

Lors d’un nouvel import d’une œuvre originale, les titres sont repérés ligne par ligne pour identifier les véritables chapitres, tout en conservant la préface et les plages de caractères d’origine. En l’absence de titres, le découpage en blocs contigus reste utilisé, sans réécrire les œuvres existantes. La limite reste de 5 MiB pour les fichiers TXT/MD et de 5 000 000 de caractères UTF-16 pour l’œuvre originale. Une extraction ou un découpage en chapitres réussi ne signifie pas que le modèle a analysé l’intégralité de l’œuvre mot à mot. Référence : #479.

L’extraction structurée des documents détermine d’abord le routage réel de la tâche, puis associe les paramètres de structure, la capacité et la requête au même modèle. Elle s’arrête en cas de refus explicite. Si le flux est interrompu ou le résultat inconnu, elle conserve l’état et vérifie d’abord la tâche initiale, sans renvoi automatique. L’analyse temporaire lors de la conversion du HTML en texte brut ne déclenche plus le chargement d’images ou de vidéos. Il ne s’agit pas d’un éditeur Markdown complet. D’après #503/#496.
