# Créations originales de jeu de rôle sur table StoryForge

La première œuvre, « Le Port des brumes : La dernière lumière », utilise les règles narratives 2d6 propres à StoryForge. Les éléments de création figurent dans [creative-brief.md](fog-harbor/creative-brief.md), et l’historique de génération de la couverture dans [cover-generation.md](fog-harbor/cover-generation.md). Le paquet de distribution officiel est conservé dans `public/games/fog-harbor/game.json`, et le catalogue est lié à l’empreinte réelle.

Pour les résultats de validation actuels, la validation avec des API réelles et les limites connues, consultez [État de livraison de l’œuvre](fog-harbor/production-status.md).

## Lancer le point d’entrée des joueurs

Utilisez Node.js 24, puis exécutez la commande suivante depuis le dépôt :

```sh
npm ci
npm run dev -- --host 127.0.0.1
```

Ouvrez l’adresse affichée par le serveur de développement et accédez à la page « Jeu de rôle sur table ». La rubrique « Aventures sur table » en dessous présente Port-Brume : La dernière lumière et les sauvegardes d’aventure existantes. Vous pouvez jouer sans créer de monde. L’adresse de jeu indépendante `/storyforge/play` reste disponible. Les joueurs choisissent directement une aventure, configurent leur propre API de modèle, sélectionnent un personnage et commencent la partie.

En mode solo, l’IA incarne le Gardien, les autres personnages joueurs et les PNJ. En mode multijoueur local, les joueurs se passent les rôles à tour de rôle sur un même appareil. Les informations privées sont repliées par défaut. Le propriétaire de l’appareil peut accéder aux données locales brutes : le passage de rôle en local ne garantit donc pas la confidentialité cryptographique vis-à-vis de cette personne.

Les données de jeu sont conservées dans le navigateur actuel pour l’adresse actuelle du site. Actualiser la page permet de reprendre la progression en cours. « Sauvegarder la partie » crée un point de contrôle, tandis que « Charger une sauvegarde » crée une nouvelle branche et conserve la progression d’origine. Avant d’effacer les données du navigateur, exportez une copie de sauvegarde de l’espace de travail à l’aide des fonctions de gestion des données de StoryForge. Les clés API sont gérées dans les paramètres locaux et ne doivent pas figurer dans les paquets de jeu, les captures d’écran ou les dépôts Git.

## Actions des joueurs

1. Acceptez l’accord de jeu et choisissez votre personnage et votre mode de participation.
2. Décrivez votre action et choisissez comment appliquer les règles. Si vous ne connaissez pas les règles, cliquez sur « Demander d’abord au Gardien », lisez le conseil, puis décidez par vous-même.
3. Le Gardien IA répond aux actions déjà résolues et révèle les indices selon les conditions réelles. Le carnet d’enquête conserve les indices connus du groupe.
4. Dans « Mes secrets », vous pouvez consulter vos objectifs personnels ou interroger le Gardien en privé. Les questions privées n’apparaissent pas dans le journal public de la partie.
5. Les joueurs décident où aller, comment les choses se terminent et comment réagir aux coûts qui exigent une réponse de leur part. Vous pouvez faire une pause à tout moment. En cas d’erreur de l’API, corrigez la configuration, puis cliquez explicitement sur « Continuer ».

## Produire et publier vos œuvres

Suivez cet ordre : « Modification du monde → scellement de WorldRelease → brief de jeu de rôle sur table, SourcePlan et autorisation de démarrer → production des contenus et des ressources multimédias → examen → ProductRelease → paquet de distribution ». Ne réinjectez pas l’état d’exécution, les conversations de test ni les échanges privés des personnages dans le moteur de monde.

Les entrées de la communauté doivent pointer vers le paquet de distribution d’origine vérifié par `verifyProductDistributionBundleV2` et consigner le `bundleHash` réel. Le code du jeu ne permet pas de créer directement des instances d’exécution à partir de JSON non vérifié. Les jeux de données existants dans le dépôt sont réservés aux tests : il est interdit de les renommer pour en faire des œuvres publiées dans la communauté.

La remise de l’œuvre pour sa première publication doit comprendre la source figée de l’univers, le paquet de distribution définitif, la couverture et les ressources médias nécessaires, les indications de provenance et de licence, un compte rendu des essais de jeu réels de la production jusqu’au dénouement, ainsi que les problèmes connus et les statistiques d’appels relevées en test. Un fournisseur réel a servi à vérifier le passage de l’univers au produit et le déroulement du jeu jusqu’au dénouement. Cette préversion communautaire ne permet toutefois pas d’annoncer que la commercialisation est terminée.
