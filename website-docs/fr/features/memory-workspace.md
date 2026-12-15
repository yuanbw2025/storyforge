<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="local-memory-workspace" class="project-doc-anchor" aria-hidden="true"></span><span id="espace-de-travail-de-la-memoire-locale" class="project-doc-anchor" aria-hidden="true"></span>Espace de travail de la mémoire locale {#本地记忆工作区}

## <span id="autoriser-l-agent-a-utiliser-les-operations-natives-du-projet" class="project-doc-anchor" aria-hidden="true"></span>Autoriser l’agent à utiliser les opérations natives du projet {#让agent使用原生项目操作}

Pour lire des chapitres, utiliser l’éditeur natif, traiter des propositions ou restaurer des données depuis un dossier, autorisez l’accès à l’espace de travail actuel en suivant le [guide MCP](/fr/guides/local-agent-mcp). La fenêtre StoryForge déjà ouverte exécute les opérations. Pour modifier directement le fichier Markdown synchronisé, suivez la procédure ci-dessous. Évitez que les deux méthodes écrasent le même chapitre en même temps et vérifiez le résultat enregistré.

## <span id="a-safe-external-edit-example" class="project-doc-anchor" aria-hidden="true"></span><span id="exemple-de-modification-externe-sure" class="project-doc-anchor" aria-hidden="true"></span>Exemple de modification externe sûre {#一次安全的外部修改示例}

Avant de demander à un agent local de vous aider à modifier un chapitre, exportez une sauvegarde complète, lancez une fois « Vérifier la mémoire et les fichiers locaux » et confirmez que le contenu du projet a bien été écrit dans le dossier sélectionné. Demandez à l’agent de **modifier uniquement les fichiers Markdown des chapitres de cette œuvre**, en conservant les noms de fichiers, l’identité de l’espace de travail, le manifeste et les preuves de récupération. Ne le laissez pas modifier en masse `.storyforge`, le registre d’exécution ou les empreintes de hachage.

Une fois les modifications terminées, revenez dans l’application et vérifiez de nouveau. Si vous voyez des modifications locales, ouvrez la comparaison et vérifiez qu’il s’agit bien du chapitre d’origine et de la bonne œuvre. Examinez ensuite la version proposée et le plan d’impact avant d’accepter la proposition. Rouvrez le corps du chapitre pour vérifier le texte. Si le même chapitre a été modifié à la fois dans l’application et sur le disque, les deux versions sont en conflit. Conservez d’abord les deux brouillons, puis choisissez ou rapprochez délibérément leur contenu. Le fait que « le fichier sur le disque est plus récent » ne justifie pas un écrasement en un clic.

| Résultat de la vérification | Étape suivante |
| --- | --- |
| Modifications dans le projet uniquement | Vérifiez les modifications, puis confirmez leur écriture sur le disque |
| Modifications locales uniquement | Examinez la proposition et le plan d’impact, puis adoptez la proposition dans le projet |
| Modifications en conflit des deux côtés | Conservez les deux copies, puis décidez explicitement comment les réconcilier ou laquelle retenir |
| Fichier manquant ou endommagé | Consultez le dossier d’origine et l’historique de récupération sans commencer par synchroniser la suppression |
| Pas d’accès au dossier | Autorisez de nouveau l’accès au dossier d’origine, puis vérifiez les différences |

La fin de la vérification ne signifie pas que la synchronisation est terminée. Ce cycle n’est achevé que si **le contenu retenu lors de ce cycle peut être relu à la fois dans le texte principal de l’application et dans le fichier sur disque**.


## <span id="identify-the-changed-side-before-synchronizing" class="project-doc-anchor" aria-hidden="true"></span><span id="avant-de-synchroniser-determinez-de-quel-cote-le-changement-a-eu-lieu" class="project-doc-anchor" aria-hidden="true"></span>Avant de synchroniser, déterminez de quel côté le changement a eu lieu {#同步前先分清哪一边发生变化}

1. Exportez d’abord une sauvegarde complète, puis associez le dossier local du projet. Lorsque le navigateur demande une autorisation, sélectionnez le répertoire qui appartient bien à l’œuvre actuelle. Ne l’écrasez pas avec le dossier d’une autre œuvre.

2. Cliquez sur « Vérifier la mémoire et les fichiers locaux ». Cette action effectue uniquement une vérification et ne fait pas automatiquement appel au modèle. Examinez séparément les modifications du projet, les modifications locales, les conflits entre les deux, les éléments manquants et les éléments endommagés.

3. Les modifications apportées dans le projet ne sont écrites sur le disque qu’après votre confirmation. Les modifications des fichiers locaux font d’abord l’objet de propositions accompagnées de plans d’impact ; vérifiez leur portée avant de les adopter dans l’œuvre. En cas de conflit, décidez explicitement quelle version fait foi.

4. Une fois l’opération terminée, effectuez une nouvelle vérification et ouvrez l’œuvre d’origine pour en confirmer le contenu. Si l’autorisation a expiré, renouvelez-la d’abord. Si l’enregistrement a été interrompu, utilisez d’abord l’option de récupération. Ne tentez pas de résoudre le problème en modifiant manuellement la version ou le hachage, ni en vidant le répertoire.


## <span id="external-edits-and-interrupted-writes" class="project-doc-anchor" aria-hidden="true"></span><span id="modifications-externes-et-ecritures-interrompues" class="project-doc-anchor" aria-hidden="true"></span>Modifications externes et écritures interrompues {#外部编辑与中断写入}

Dans la gestion des données, le contenu réel du fichier est vérifié avant d’examiner ou d’adopter un fichier externe, ou de confirmer sa réécriture sur le disque. Une taille et une date de modification inchangées ne garantissent pas que le contenu n’a pas changé. Lorsque la version du projet l’emporte, les octets d’origine du brouillon sur le disque sont conservés avant l’écriture de la version du projet, qui est ensuite relue pour vérification. Si un autre éditeur modifie le fichier en même temps ou si une interruption laisse un brouillon partiel non vide, le fichier et sa liaison d’origine sont conservés. Il faut d’abord résoudre les écarts, sans forcer l’écrasement. Toute opération qui dépasse le budget de lecture de 64 Mio par fichier ou de 256 Mio par cycle reste explicitement refusée. D’après [#330](https://github.com/yuanbw2025/storyforge/pull/330).


L’espace de travail de mémoire locale reproduit certains contenus de l’IndexedDB du navigateur dans des fichiers lisibles sur le disque dur de l’utilisateur. Cette copie peut être vérifiée, et l’auteur peut modifier les contenus pris en charge depuis le projet ou le disque dur, dans les limites de sécurité.

## <span id="project-location" class="project-doc-anchor" aria-hidden="true"></span><span id="emplacement-du-projet" class="project-doc-anchor" aria-hidden="true"></span>Emplacement du projet {#项目位置}

- Vous pouvez choisir l’emplacement de stockage d’un projet à sa création. Vous pouvez aussi associer ou changer son dossier, ou autoriser de nouveau l’accès, plus tard dans « Paramètres → Espace de stockage des projets ».
- La sélection d’un dossier n’entraîne pas l’écriture immédiate de fichiers ; l’auteur vérifie et confirme lui-même la synchronisation.
- Si aucun dossier n’est associé, le projet reste utilisable dans la base de données du navigateur.

Répertoire type :

```text
Mon roman/
├─ storyforge.workspace.json
├─ worlds/
├─ works/
│  └─ <WORK-CODE>/
│     ├─ chapters/
│     └─ memory/
│        ├─ story-core.yaml
│        └─ creative-rules.yaml
└─ .storyforge/
   ├─ manifest.json
   ├─ recovery/
   ├─ runs/
   ├─ history/
   └─ trash/
```

## <span id="routine-synchronization" class="project-doc-anchor" aria-hidden="true"></span><span id="synchronisation-courante" class="project-doc-anchor" aria-hidden="true"></span>Synchronisation courante {#日常同步}

1. Associez le dossier du projet ou autorisez de nouveau son accès.
2. Cliquez sur « Vérifier la mémoire et les fichiers locaux ». La vérification se limite à la lecture, à l’analyse et au calcul des empreintes en local, ainsi qu’au contrôle du périmètre et des dépendances. Elle ne fait pas appel au modèle.
3. Examinez les modifications du projet, les modifications locales, leurs conflits et les éléments manquants, supplémentaires ou endommagés.
4. L’auteur confirme l’écriture sur le disque des modifications apportées au projet. Les modifications locales donnent d’abord lieu à des propositions et à un plan d’impact, puis l’auteur confirme leur adoption.
5. En cas de conflit, l’auteur doit choisir explicitement quel côté fait foi. Conservez les éléments nécessaires à la récupération avant tout écrasement ou toute suppression.

## <span id="editable-and-read-only-scope" class="project-doc-anchor" aria-hidden="true"></span><span id="ce-qui-est-modifiable-et-ce-qui-est-en-lecture-seule" class="project-doc-anchor" aria-hidden="true"></span>Ce qui est modifiable et ce qui est en lecture seule {#可编辑与只读范围}

Vous pouvez actuellement modifier directement les espaces de travail, les mondes, les œuvres, le Markdown des chapitres ainsi que les fichiers `story-core.yaml` et `creative-rules.yaml` de chaque œuvre. La capsule de récupération contient notamment les journaux du cadre d’exécution, les propositions, les décisions de l’auteur, ses acceptations et les preuves de vérification. Les registres et reçus à haut risque y restent en lecture seule.

## <span id="recovery" class="project-doc-anchor" aria-hidden="true"></span><span id="recuperation" class="project-doc-anchor" aria-hidden="true"></span>Récupération {#恢复}

- Si les données du navigateur sont toujours présentes, autorisez à nouveau l’accès au répertoire d’origine. Vérifiez les différences avant de synchroniser.
- Si la base de données du navigateur est perdue, vous pouvez vérifier identity, manifest, la capsule de récupération et les empreintes des fichiers depuis l’espace de travail, puis reconstruire le contenu de référence et les liens.
- Dans les environnements sans prise en charge de File System Access API, utilisez l’exportation et l’importation de paquets d’espace de travail.
- Il reste recommandé de conserver une sauvegarde JSON complète avant toute migration ou suppression majeure.

## <span id="privacy-and-cost" class="project-doc-anchor" aria-hidden="true"></span><span id="confidentialite-et-couts" class="project-doc-anchor" aria-hidden="true"></span>Confidentialité et coûts {#隐私与费用}

L’analyse des fichiers, la vérification des différences, la validation de la structure, la planification des impacts, le hachage, la synchronisation et la récupération s’effectuent localement. Ces opérations ne nécessitent aucun appel à un modèle et ne consomment donc aucun jeton d’IA. Le service de modèle configuré par l’utilisateur n’est sollicité que lorsque l’auteur lance séparément une génération par IA, un apprentissage du style d’écriture ou une révision sémantique.

La synchronisation dans le cloud, la collaboration à plusieurs, les commits Git automatiques et l’hébergement sur les serveurs de StoryForge ne sont pas inclus pour le moment.

## <span id="november-25-chapter-diverse-recall-and-source-checks" class="project-doc-anchor" aria-hidden="true"></span><span id="_25-novembre-rappel-d-informations-entre-chapitres-et-verification-des-sources" class="project-doc-anchor" aria-hidden="true"></span>25 novembre : rappel d’informations entre chapitres et vérification des sources {#_11月25日-跨章召回与来源校验}

Pour la fiction longue, la recherche alterne d’abord les meilleurs extraits des chapitres qui contiennent des résultats, puis complète la sélection avec d’autres extraits de ces mêmes chapitres. Cela évite qu’un chapitre comportant de nombreuses correspondances occupe toutes les places. À score réel égal, les chapitres les plus avancés sont prioritaires ; le bonus de récence ne peut pas l’emporter sur un écart de score réel. Un contenu sans correspondance ne peut pas figurer dans les résultats du seul fait de sa récence. Les contrôles relatifs aux chapitres en cours et à venir, à l’isolation des mondes et à l’expiration des sources restent en vigueur. La recherche sélectionne un ensemble limité d’éléments probants ; cela ne signifie pas que le modèle reçoit à chaque fois l’intégralité du texte original. D’après #600/#601.

## <span id="november-19-automatic-local-retrieval-maintenance" class="project-doc-anchor" aria-hidden="true"></span><span id="_19-novembre-maintenance-automatique-de-la-recherche-locale" class="project-doc-anchor" aria-hidden="true"></span>19 novembre : maintenance automatique de la recherche locale {#_11月19日-自动维护本机检索}

Lors de la lecture du contexte de fiction longue, le système complète et vérifie les blocs de mots-clés et les résumés des chapitres et des volumes à partir de l’œuvre actuelle. Aucun index n’est à créer manuellement. Le service vectoriel indépendant figure dans les options avancées, repliées par défaut. La requête en cours et les passages sélectionnés dans l’historique ne sont envoyés que si vous l’activez. Toute modification du texte, de la source ou des identifiants de connexion invalide les anciens vecteurs. Cela ne réécrit pas automatiquement le texte de l’auteur et ne reconstitue pas, à partir de l’œuvre en cours, les sources manquantes d’un monde figé ou d’une session de jeu. D’après [#478](https://github.com/yuanbw2025/storyforge/pull/478).
