---
title: Extensions et Atelier
lastVerified: 2026-10-09
---
<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="plugins-and-workshop" class="project-doc-anchor" aria-hidden="true"></span><span id="extensions-et-atelier" class="project-doc-anchor" aria-hidden="true"></span>Extensions et Atelier {#插件与创意工坊}

**Ajoutez à votre forge les fonctionnalités dont vous avez envie.** Un plugin peut prendre la forme d’une nouvelle chronologie historique, d’un tableau d’écriture, d’un jeu de fiches de contenu ou d’un outil complet avec une interface, des données et des fonctionnalités d’IA. Chaque œuvre peut utiliser des plugins différents.

::: warning Aperçu développeur
Ce document concerne la version d’aperçu 1.0 du plugin, l’API 1 et le SDK 0.1. La [PR #113](https://github.com/yuanbw2025/storyforge/pull/113) a été fusionnée le 2026-10-09. Pour y accéder, il faut toujours activer explicitement l’aperçu développeur de l’Atelier dans l’application. L’inscription au catalogue et l’activation du code sont confirmées séparément. La compatibilité à long terme entre les versions de l’API ou du SDK n’est toujours pas garantie.
:::

## <span id="start-here" class="project-doc-anchor" aria-hidden="true"></span><span id="commencer-ici" class="project-doc-anchor" aria-hidden="true"></span>Commencer ici {#从这里开始}

| Votre objectif | Étape suivante | Ce que vous obtiendrez |
| --- | --- | --- |
| Essayer d’abord une fonctionnalité créée par quelqu’un d’autre | [Installation et utilisation](/fr/workshop/install) | Un plugin utilisable dans une œuvre ou un monde de test |
| Vous avez une idée, mais vous ne savez pas programmer | [Confier le développement à votre propre IA](/fr/workshop/ai) | Des instructions, un dossier de ressources et un Skill à fournir à une IA de programmation |
| Écrire le code vous-même | [Développer votre premier plugin](/fr/workshop/develop) | Une fonctionnalité autonome qui peut enregistrer des données et être empaquetée pour être installée |
| Partager votre plugin avec d’autres personnes | [Publication et maintenance](/fr/workshop/publish) | Un partage de fichier ou un référencement dans l’annuaire de la communauté |
| Une erreur survient, des données sont introuvables ou une mise à niveau échoue | [Dépannage et récupération](/fr/workshop/troubleshooting) | Des étapes pour préserver vos données et cerner le problème |

## <span id="what-can-you-build-today" class="project-doc-anchor" aria-hidden="true"></span><span id="ce-que-vous-pouvez-faire-maintenant" class="project-doc-anchor" aria-hidden="true"></span>Ce que vous pouvez faire maintenant {#现在能做什么}

Les exemples ci-dessous illustrent les possibilités des extensions sans limiter les sujets qu’elles peuvent traiter. La faisabilité d’un besoin particulier dépend des interfaces publiques nécessaires.

| Résultat souhaité | Méthode actuelle | Répertoires de code source des extensions de référence |
| --- | --- | --- |
| Ajouter des notes autonomes, des fiches d’inspiration pour les personnages ou un tableau de tâches | Créer une interface et des enregistrements propres à l’extension et les intégrer à l’espace de travail de l’auteur | `writing-notes`, `idea-cards` |
| Assouplir la chronologie et la progression du récit | Ajouter ou remplacer les panneaux d’histoire du monde et de progression du récit de l’œuvre, en réutilisant les données historiques de référence | `world-timeline`, `story-board` |
| Utiliser le calendrier d’une autre extension dans une chronologie | Exposer un service, déclarer une dépendance à une version exacte et combiner les extensions | `calendar`, `world-timeline` |
| Partager des fiches d’univers ou un ensemble complet d’outils d’écriture | Utiliser un paquet de contenu sans code ou un ensemble aux dépendances verrouillées | `prompt-cards`, `writer-bundle` |
| Personnaliser l’idéation par IA et les résultats structurés | Déclarer la tâche, le contexte et le format des résultats ; l’auteur lance la tâche, modifie les résultats et les confirme | `idea-cards` |
| Partager un flux modifiable de génération d’intrigue | Copier le flux déclaré dans l’espace de travail des nœuds de Fiction longue pour que l’auteur puisse l’y exécuter | `plot-flow` |
| Utiliser les fêtes définies dans une extension pour un monde et ses produits dérivés | Prévisualiser explicitement ces éléments, confirmer leur ajout aux entrées du monde, puis passer par le flux d’archivage du monde existant | `world-festivals` |
| Personnaliser les règles de résolution d’un jeu de rôle sur table | Utiliser le format RulePack existant et figer les règles à la publication du produit | `harbor-rules` |
| Connecter des sources documentaires ou des outils externes | Déclarer des sources réseau ou utiliser une connexion à un outil MCP approuvée par l’application hôte | `research-desk`, `tool-desk` |

Le code source se trouve dans `examples/plugins/` dans le dépôt et est également fourni dans le [kit de développement IA](/fr/workshop/ai). Même sans savoir programmer, vous pouvez décrire les effets du tableau ci-dessus à votre propre IA.

## <span id="choose-a-package-type" class="project-doc-anchor" aria-hidden="true"></span><span id="comment-choisir-parmi-les-trois-packs" class="project-doc-anchor" aria-hidden="true"></span>Comment choisir parmi les trois packs {#三种包怎么选}

- **Extensions fonctionnelles** : contiennent du code et peuvent fournir des interfaces interactives, du traitement de données, des fonctionnalités d’IA ou un accès à des outils externes.
- **Packs de contenu** : n’ont pas de point d’entrée d’exécution et fournissent des enregistrements de contenu structurés. Ne vous attendez pas à ce que n’importe quel pack de contenu devienne automatiquement une interface dédiée ou écrive directement dans le canon officiel.
- **Packs groupés** : n’ont pas de point d’entrée d’exécution et verrouillent les versions d’un ensemble d’extensions. Les dépendances doivent être téléchargeables en même temps et le rattachement des données doit être cohérent.

## <span id="set-realistic-expectations" class="project-doc-anchor" aria-hidden="true"></span><span id="quelles-attentes-faut-il-revoir" class="project-doc-anchor" aria-hidden="true"></span>Quelles attentes faut-il revoir ? {#哪些预期需要调整}

Les extensions ne sont pas des correctifs permettant de modifier à volonté le code source de StoryForge. Les interfaces de remplacement dédiées couvrent actuellement l’histoire du monde et la progression du récit. Les autres produits proposent un espace de création polyvalent, mais cela ne signifie pas que tous les éditeurs, boutons, algorithmes de génération et éléments de la logique d’exécution du jeu sont remplaçables. Vous pouvez proposer de nouvelles interfaces via les [Suggestions de fonctionnalités](/fr/feedback/feature).

Les extensions standard n’ont pas besoin de Node ni de Python pour fonctionner. Le développement d’extensions nécessite un environnement de développement. Les extensions qui appellent des programmes locaux peuvent nécessiter le démarrage d’un service de liaison distinct. L’IA et les services externes peuvent entraîner des frais. Installer une extension ne déclenche pas automatiquement d’appels aux modèles.

Les extensions d’interface natives s’exécutent sur la même origine que StoryForge. N’utilisez que des extensions dont vous jugez fiables les auteurs et la provenance du code. Les déclarations de capacités aident à comprendre à quoi sert une extension, mais ne constituent pas un bac à sable pour le code malveillant. La désactivation ou la désinstallation d’une extension conserve ses données. En son absence, vous pouvez consulter les enregistrements bruts, mais les interactions propres à l’extension nécessitent de réinstaller la version correspondante.
