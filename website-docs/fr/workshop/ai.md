---
title: Faire développer des extensions par votre propre IA
lastVerified: 2026-10-09
---
<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="develop-with-your-ai" class="project-doc-anchor" aria-hidden="true"></span><span id="faire-developper-des-extensions-par-votre-propre-ia" class="project-doc-anchor" aria-hidden="true"></span>Faire développer des extensions par votre propre IA {#让自己的-ai-开发插件}

Vous décrivez l’expérience souhaitée, et l’IA transforme vos besoins en code, en vérifications et en paquets d’installation. Commencez par choisir un assistant de programmation capable de lire et d’écrire des fichiers locaux et d’exécuter des commandes dans un terminal. S’il ne peut que converser, demandez-lui de fournir explicitement le code source et les commandes. L’exécution et la validation seront à votre charge ou à celle d’un collaborateur.

## <span id="download-matching-rules" class="project-doc-anchor" aria-hidden="true"></span><span id="telecharger-le-meme-ensemble-de-regles" class="project-doc-anchor" aria-hidden="true"></span>Télécharger le même ensemble de règles {#下载同一套规则}

- [Télécharger le kit de développement IA et le Skill](/downloads/workshop/fr/storyforge-plugin-author.zip)
- [Télécharger les instructions générales de développement](/downloads/workshop/fr/developer-prompt.txt)
- [Consulter la version du kit et les empreintes des fichiers](/downloads/workshop/fr/developer-kit.json)

Le dossier de ressources contient `SKILL.md`, les conventions techniques, les types d’interface, six guides pratiques, le code source du plugin de référence et la liste des éléments à livrer. Il s’agit d’une référence pour le développement, pas d’un fichier `.sfplugin`. Ne l’installez pas dans StoryForge. Il ne contient ni l’application hôte complète ni les dépendances npm. Vous devez toujours suivre les [étapes de configuration de l’environnement de développement et de récupération du code](/fr/workshop/develop).

## <span id="option-one-give-the-files-to-your-ai" class="project-doc-anchor" aria-hidden="true"></span><span id="methode-1-confier-la-tache-directement-a-l-ia" class="project-doc-anchor" aria-hidden="true"></span>Méthode 1 : confier la tâche directement à l’IA {#方法一-直接交给-ai}

Décompressez le dossier de ressources et transmettez à l’IA le dossier `storyforge-plugin-author` dans son intégralité. Ouvrez `developer-prompt.txt`, ajoutez vos exigences, puis copiez le prompt ainsi complété dans l’IA. Vous pouvez aussi copier les instructions directement depuis la rubrique « Développement et publication » de l’Atelier. **Si vous fournissez uniquement le prompt, sans les ressources ni le dépôt correspondant, l’IA risque encore de se tromper sur les interfaces.**

Vous pouvez décrire votre besoin ainsi :

> Je voudrais un plugin « Fiches d’indices » rattaché à l’œuvre en cours. Il doit permettre de créer, de modifier et de supprimer des fiches, chacune avec un nom, une description et un statut indiquant si l’indice est résolu. J’aimerais pouvoir filtrer les fiches par statut et les retrouver après avoir actualisé la page. Pour l’instant, ne le reliez ni à l’IA ni à des sites externes, et ne lui faites pas modifier automatiquement le texte du roman. Veuillez utiliser le Skill de développement StoryForge et les interfaces fournis en pièce jointe, puis livrer le paquet d’installation, le code source, le mode d’emploi et les résultats des tests pratiques.

Vous n’avez pas besoin de préciser la base de données ni le framework. Indiquez plutôt dans quelle œuvre ou dans quel monde vous comptez l’utiliser, ce que vous voulez voir, ce qui doit se passer après un clic, ce qu’il faut enregistrer, si une IA ou une connexion Internet est nécessaire et quel résultat marquera l’achèvement. En cas de doute, demandez à l’IA de vous expliquer les options.

## <span id="option-two-load-it-as-a-skill" class="project-doc-anchor" aria-hidden="true"></span><span id="methode-2-utiliser-comme-skill" class="project-doc-anchor" aria-hidden="true"></span>Méthode 2 : utiliser comme Skill {#方法二-用作-skill}

Si votre assistant de programmation prend en charge `SKILL.md` dans un dossier, suivez la procédure d’installation des compétences propre à cet outil pour importer tout le dossier extrait ; ne copiez pas un seul fichier. Utilisez-le sous le nom **storyforge-plugin-author**. La prise en charge d’une syntaxe d’appel comme `$storyforge-plugin-author` dépend de l’outil ; ne supposez pas que toutes les IA fonctionnent de la même manière.

Si les Skills ne sont pas pris en charge, ce n’est pas un problème : il suffit de demander explicitement à l’IA de lire `SKILL.md` et les ressources associées dans le dossier. Ce Skill est destiné aux assistants de programmation externes. Ce n’est pas un Skill de création à installer dans StoryForge, et il n’obtient automatiquement ni accès à un compte de publication ni droits de téléversement.

## <span id="expected-assistant-workflow" class="project-doc-anchor" aria-hidden="true"></span><span id="comment-l-ia-doit-travailler" class="project-doc-anchor" aria-hidden="true"></span>Comment l’IA doit travailler {#ai-应怎样工作}

1. Vérifier l’API et le SDK du dossier de documentation par rapport à la version cible de StoryForge, et confirmer l’environnement. Signaler d’abord tout écart ; ne pas supposer que « api=1 » garantit la compatibilité de toutes les préversions.
2. Mettre vos besoins en regard des capacités accessibles publiquement et préciser ce qui est réalisable, ce qui doit être adapté et ce qui n’est pas encore pris en charge. S’il n’existe pas d’interface, proposer une fonctionnalité plutôt que de modifier le code source privé de l’application hôte et de présenter le résultat comme une extension.
3. Choisir l’exemple le plus proche, ne lire que la documentation pertinente et réaliser l’extension dans un répertoire qui lui est propre.
4. Exécuter `check` et `pack`, puis installer effectivement l’extension et valider les données dans une œuvre de test distincte. En l’absence de navigateur ou d’identifiants pour le modèle, préciser ce qui n’a pas été vérifié.
5. Livrer le paquet d’installation, le code source, le README, les informations de version et de dépendances, les précisions sur le réseau et les coûts, ainsi que le relevé de recette. Si une publication est nécessaire, préparer les éléments conformément au [guide de publication](/fr/workshop/publish), puis obtenir votre autorisation explicite avant toute publication publique.

## <span id="recognize-a-finished-result" class="project-doc-anchor" aria-hidden="true"></span><span id="comment-savoir-si-c-est-vraiment-termine" class="project-doc-anchor" aria-hidden="true"></span>Comment savoir si c’est vraiment terminé {#怎么判断它真的做完了}

Vous devez recevoir un fichier `.sfplugin` importable, et pas seulement des extraits de code, des captures d’écran ou un message « compilation réussie ». Une fois le fichier installé selon les instructions, vous devez pouvoir utiliser la fonctionnalité prévue. L’enregistrement, l’actualisation, la désactivation et la réinstallation doivent tous être vérifiés. Indiquez séparément les résultats obtenus avec les modèles, un réseau réel et les services locaux. Une simulation réussie ne signifie pas que les services réels sont disponibles.

Par exemple, une fois la fonctionnalité « Fiches d’indices » terminée, vous devriez pouvoir créer deux fiches, modifier leur statut, les filtrer et les consulter après actualisation. Cela ne signifie pas qu’elle puisse déjà extraire automatiquement des indices d’un roman entier : il faut pour cela confirmer séparément le périmètre de lecture et la prise en charge par l’interface IA.
