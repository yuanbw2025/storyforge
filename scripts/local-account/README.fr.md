# Persistance du compte local

Les dépôts de source, les packages portables et l'environnement d'exécution du bureau ne partagent que l'identité client de l'utilisateur du système d'exploitation actuel. Les ports de branche, les profils de navigateur, les œuvres IndexedDB, les paramètres IA et les manuscrits restent indépendants. Aucune information d'identification n'est écrite à l'intérieur d'un dépôt, d'une sortie de compilation, d'un package ou d'une œuvre exportée.

Le runtime loopback restaure le compte avant de charger l'entrée de l'application. La preuve e-mail existante et le jeton client opaque émis par le serveur restent autoritaires ; ceci n'ajoute aucun contournement anonyme et aucune information d'identification de fournisseur/rôle de service. Les sites hébergés et Android ordinaires conservent leur stockage d'origine/application existant. Les versions de démonstration et les fixtures Playwright isolées n'utilisent pas ce pont.

Le cache privé se trouve sous `StoryForgeAccount` dans le dossier Application Support de macOS, dans LocalAppData sur Windows, ou dans `~/.local/share` sur Linux. Il est délimité par l’origine du service de compte, avec un répertoire `0700` et des fichiers JSON atomiques `0600` sur POSIX. Windows utilise les autorisations LocalAppData privées de l’utilisateur actuel. Il s’agit d’un cache de crédentiels de client local, et non d’un trousseau de clés chiffré ; protégez le compte du système d’exploitation en conséquence.
`STORYFORGE_ACCOUNT_STATE_DIR` sélectionne un cache distinct pour les tests isolés, et `STORYFORGE_TEST_USER_DATA` sur bureau obtient toujours son propre cache de test.

Une connexion de navigateur existante n'est adoptée que dans un cache jamais utilisé. La déconnexion écrit une révision vide plutôt que de supprimer le cache ; les branches périmées ne peuvent pas faire revivre l'ancienne crédence. Les écritures par comparaison-échange sérialisent les connexions/déconnexions et les changements de compte. Les autres fenêtres rafraîchissent l'identité lors d'un gain de focus ou de vérifications de premier plan visibles. Les éditeurs actifs conservent l'accès au travail local lorsque l'identité devient indisponible. La révocation/expiration côté serveur s'applique toujours ; la route d'activité du client existante renouvelle les sessions valides. Les erreurs locales/réseau ne suppriment pas une connexion d'origine actuelle.

Le point de terminaison n'accepte que des requêtes JSON en boucle locale et de même origine avec un en-tête explicite ; il n'a aucune autorisation CORS, aucun redirigement et aucune route de fichiers publics/statiques. Les requêtes et les erreurs ne journalisent jamais les informations d'identification ou les chemins privés. Le bootstrap ne contient aucune donnée utilisateur intégrée et est servi avec `no-store` et la politique de ressources de même origine. Les cadres/origins tiers, les clients LAN et les en-têtes Host malveillants sont rejetés.

Checks:

```sh
node --test scripts/local-account/store.test.mjs scripts/local-account/bridge.test.mjs scripts/distribution/server.test.mjs
node --test scripts/local-account/browser-smoke.mjs
npx playwright test --config playwright.account.config.ts
```

Le test de fumée du navigateur utilise des profils de test neufs, deux origines de boucle locale indépendantes, des environnements d'exécution redémarrés et un répertoire privé jetable. Il n'envoie pas d'emails réels et n'accède jamais au profil du navigateur de l'utilisateur. La création de paquets de production n'inclut que le code de l'environnement d'exécution. Les serveurs de développement en cours nécessitent un redémarrage normal pour charger un pont nouvellement installé ; aucun service n'est redémarré de force par ce module.

Les tests de régression du magasin injectent des pannes uniquement dans les fixtures jetables. Ils vérifient les types stricts des champs d’identité, la libération d’un verrou propriétaire après un tampon de propriétaire ayant échoué, et la préservation à la fois des erreurs d’écriture et de nettoyage. Un échec de nettoyage après un renommage atomique reste une inconnue, jamais un succès ou une nouvelle tentative cachée.