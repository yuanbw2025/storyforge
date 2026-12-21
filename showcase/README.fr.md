# Œuvres d’exemple intégrées

Les exemples sont accessibles sous « Œuvres d’exemple » sur la nouvelle page d’accueil et dans la bibliothèque d’œuvres de chaque produit. Il n’est pas nécessaire de créer d’abord une œuvre ou un monde.

| Catégorie | Contenu disponible | Expérience actuelle |
| --- | --- | --- |
| Fiction courte | Le sel pousse dans la mémoire, La pluie tombe sur le quai numéro sept, Les objets trouvés à quatre heures du matin, Radio Marée | Lire le texte intégral, le télécharger au format Markdown ou créer une copie autonome de la fiction courte pour la découvrir |
| Scénario | Terminus du service de nuit, Remboursement en sept minutes, Un meurtre pour un taël d’argent, La table zéro du mariage | Lire les scénarios complets ou les télécharger au format Fountain |
| Bande dessinée | Avant que la pluie cesse, Du feu, Avant les coups de feu, À quatre heures du matin, la lune vient acheter du pain | Lire les pages de la bande dessinée ou les télécharger au format PDF ou CBZ |
| Bande dessinée animée | Échos du dernier bus | Storyboards de préproduction et dossiers de réalisation plan par plan ; pas encore de vidéo finalisée |
| Espace de travail de fiction longue | Les 8 œuvres originales à l’origine des scénarios et bandes dessinées ci-dessus | Lire les œuvres originales ou créer des copies modifiables ; ce sont des fictions courtes, non présentées comme des œuvres complètes de fiction longue |
| AVG | Port-Brume : La Cloche de la marée perdue | Histoire intégrée à embranchements, sans API |
| Jeu de rôle sur table | Port-Brume : La Dernière Lumière | Créer une sauvegarde indépendante à l’aide du paquet de diffusion dans `public/games` ; la personne qui mène la partie doit configurer un modèle |
| Ville IA | Après le Phare de la laisse de mer : Bourg du Retour de la marée | Utiliser le prototype communautaire dans `public/prototypes` ; une fois installé, il est possible de jouer et de sauvegarder. Les dialogues avec l’IA nécessitent la configuration d’un modèle |

La consultation d’un exemple statique n’écrit rien dans la base de données de l’utilisateur. Les services existants d’importation dans un espace de travail ou un produit ne sont appelés que si l’utilisateur clique explicitement pour créer une copie d’essai, installer le jeu ou le lancer. Ni l’exemple d’origine ni l’œuvre originale de l’utilisateur ne sont écrasés. Le texte intégral de la fiction courte est enregistré comme corps de texte importé dans un brouillon modifiable. Aucun enregistrement de production par IA ou de publication n’est fabriqué.

Les jeux dérivés des mondes utilisent des packages de distribution produit figés. Chaque jeu possède ses propres sauvegardes de partie et ressources multimédias, sans réécrire de données dans le monde. Les licences et mentions de provenance existantes des prototypes communautaires sont conservées. Les exemples sont chargés à la demande ; la présentation utilise les véritables couvertures et contenus des œuvres, sans capture de l’ancien éditeur.

Le point d’entrée de l’implémentation est `src/components/examples/ExampleLibrary.tsx` ; les sources restent ce répertoire ainsi que `public/games`, `public/prototypes` et `public/demo-assets`. Les nouvelles copies de jeux de rôle sur table de la communauté utilisent le type d’œuvre Jeu de rôle sur table, et les paquets de publication importés auparavant se trouvent aussi dans la bibliothèque de jeux de rôle sur table. Le jeu reprend la logique de la table de jeu et des points de contrôle d’origine au sein de la nouvelle interface. Aucune table ni aucun schéma n’est ajouté, et aucun nouvel appel à un modèle n’est introduit. Les tests de régression dans `tests/e2e/example-library.spec.ts` couvrent l’affichage de la bibliothèque vide, le texte intégral et le téléchargement, les bandes dessinées sur mobile, l’isolation des copies importées, la restauration de sauvegardes, les paquets de publication endommagés et le point d’accès permettant de jouer réellement.
