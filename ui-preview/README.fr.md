# Aperçu de la nouvelle interface

Ce répertoire conserve 199 pages d’exemple dont le style a été approuvé. Les aperçus HTML autonomes restent des références pour la conception visuelle. L’application en production ne monte plus ces composants, et toutes les routes du produit mènent à leurs véritables pages. Les textes, les données et les interactions des aperçus servent uniquement à illustrer le style.

- `src/catalog.ts` définit les produits, les pages, les champs et les identifiants internes de couverture.
- `src/PreviewApp.tsx` gère l’état de l’affichage et les fenêtres de dialogue ; `src/main.tsx` est le point d’entrée HTML autonome. L’aperçu autonome utilise la navigation par fragment d’URL, tandis que l’application principale utilise React Router. Ils ne partagent pas l’état d’exécution des pages.
- N’importez ni le magasin d’état, ni la base de données, ni l’IA, ni le registre, ni les services métier de l’application principale. N’enregistrez pas de service worker.
- Réutilisez les images d’exemple existantes dans `public/demo-assets/mist-harbor` et `public/prototypes/tidewake-town/media`. Ce répertoire ajoute uniquement des fonds de cadre en papier, des cartes et quelques ressources d’exemple locales.
- L’aperçu public n’inclut ni les images de référence originales issues des documents cloud ni les documents de revue interne.

Vite utilise un point d’entrée HTML autonome pour la compilation. Exécutez `npm run dev`, puis ouvrez `/storyforge/ui-preview/index.html#home/today`. `npm run build` vérifie le TypeScript de l’aperçu et génère la page. L’aperçu HTML autonome ne démarre pas la base de données de l’application et ne passe pas par les routes de l’application en production. Le point d’entrée de l’aperçu conserve les règles d’exclusion PWA existantes.

Les futures implémentations devront s’intégrer progressivement aux contrats en vigueur, produit par produit. Les états illustrés, comme « Enregistré » et « Publié », ne reflètent ni des fonctionnalités réelles ni le résultat d’opérations d’écriture.

## Nouvelle navigation dans l’application

- `/storyforge/` : nouvelle page d’accueil ; `/storyforge/long` : Fiction longue, avec des fonctionnalités déjà intégrées.
- `/storyforge/short`, `/world`, `/script`, `/comic`, `/motion`, `/ttrpg`, `/chat`, `/town`, `/avg`, `/adventure` et `/openworld` (tous sous le chemin de base `/storyforge`) : pages propres à chaque produit dans l’application de production. Un dernier segment facultatif indique l’identifiant de la page, par exemple `/storyforge/short/intent`.
- Les noms des produits et leur ordre dans la navigation supérieure proviennent tous de `catalog.ts`. Les produits ne sont plus regroupés sous « Autres œuvres ».
- Seul le résolveur de compatibilité de l’application de production redirige les anciens liens profonds `?tab=...` vers le point d’entrée actuel du produit. La nouvelle navigation supérieure et le lien de retour à l’accueil ne passent pas par l’ancienne vue d’ensemble.
- Les actions de démonstration sur les pages d’aperçu ne modifient que l’état en mémoire : elles ne créent pas d’œuvres, n’adoptent pas de contenu et n’appellent pas les modèles de l’application. Le contenu et les actions des pages seront remplacés ultérieurement, produit par produit.

L’aperçu statique indépendant sert uniquement de référence visuelle. Aucune mention « Enregistré » ou « Publié », ni aucun bouton d’exemple, ne prouve que la fonctionnalité existe dans le produit.
