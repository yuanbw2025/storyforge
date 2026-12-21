# Espace de travail de la mémoire locale : utilisation, restauration et confidentialité

> État actuel : ✅ Terminé dans les PR #66 et #71 et intégré à `main`. Ce guide décrit les fonctionnalités actuellement prises en charge, et non un projet de conception future.

L’espace de travail de la mémoire locale transpose le contenu établi de l’IndexedDB du navigateur en fichiers lisibles sur le disque dur de l’utilisateur. C’est un reflet vérifiable de la base de données, et non une sauvegarde passive : l’auteur peut apporter des modifications dans le projet ou modifier les fichiers pris en charge sur le disque. Dans les deux sens, il doit revenir à « Gestion des données » pour lancer manuellement la vérification et confirmer les modifications.

## Emplacement du projet

- À la création d’un projet, vous pouvez choisir directement son « Emplacement de stockage du projet ». Le dossier sélectionné est le répertoire racine local du projet. Si vous choisissez par exemple
  `D:\StoryForge\我的小说\`, le contenu lisible du projet, sa mémoire et les éléments probants nécessaires à sa récupération se trouvent tous dans ce dossier.
- Vous pouvez aussi créer le projet, puis accéder à « Paramètres → Espace de stockage du projet » pour sélectionner n’importe quel dossier d’un disque local ou changer de dossier. Les paramètres sont le seul endroit où gérer l’emplacement.
  La « Gestion des données » sert uniquement à la vérification, à la synchronisation et à la récupération.
- Pour des raisons de sécurité, le navigateur demande à l’auteur de confirmer l’autorisation lors de la première sélection, lors d’un changement d’emplacement ou si l’autorisation n’est plus valide. Le navigateur ne communique pas à la page web le chemin complet avec la lettre du lecteur.
  Les paramètres affichent donc le nom du dossier, tandis que le sélecteur du système indique son emplacement réel.
- Sélectionner ou modifier l’emplacement n’enregistre que le descripteur d’autorisation. Le nombre d’écritures de fichiers reste à 0. L’ancien dossier n’est pas supprimé. Consultez les différences dans « Gestion des données » et confirmez.
  C’est seulement alors qu’une image du projet actuel est créée au nouvel emplacement.
- Si aucun dossier n’est sélectionné, le projet reste utilisable, mais n’existe que dans la base de données du navigateur actuel. Les paramètres affichent clairement « Aucun dossier de projet défini pour le moment ».

Voici un exemple typique de répertoire racine de projet :

```text
我的小说/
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

## Utilisation quotidienne

1. Choisissez le dossier du projet à sa création ou définissez son emplacement dans « Paramètres → Espace de stockage des projets ». Ni l’association du dossier ni le renouvellement de l’autorisation n’écrivent de fichiers.
2. Cliquez sur « Vérifier la mémoire et les fichiers locaux ». Le système se limite à lire et à analyser les données, à calculer leurs hachages et à vérifier la portée et les dépendances, le tout localement. Il ne fait appel à aucun modèle et ne modifie rien d’un côté ni de l’autre.
3. Examinez les catégories et leurs effets : modifications dans le projet, modifications locales, modifications identiques des deux côtés, conflits entre les deux côtés, éléments manquants, supplémentaires ou corrompus.
4. Pour les modifications du projet, sélectionnez « Confirmer l’écriture des modifications du projet ». Pour les modifications locales, établissez d’abord les modifications de champs proposées et un plan d’impact, puis sélectionnez « Confirmer l’adoption des modifications locales ».
5. En cas de conflit, choisissez explicitement la version du projet ou la version locale. Les anciens fichiers sont d’abord placés dans `.storyforge/history`. Les chapitres manquants ne sont supprimés qu’après confirmation explicite et sont copiés dans `.storyforge/trash` avant leur suppression.

Les fichiers modifiables directement sont les fichiers d’espace de travail, de monde et d’œuvre, les fichiers Markdown des chapitres, ainsi que les deux fichiers sémantiques en chinois de chaque œuvre :

- `works/<WORK-CODE>/memory/story-core.yaml` : histoire en une phrase, concept de l’histoire, thèmes, conflit central, structure de l’intrigue, intrigue principale et intrigues secondaires ;
- `works/<WORK-CODE>/memory/creative-rules.yaml` : style d’écriture, point de vue narratif, ton et atmosphère, interdictions, règles de cohérence et exigences particulières.

Ces fichiers YAML n’exposent ni identifiants numériques locaux, ni horodatages, ni identifiants de référence. Toute modification externe devient d’abord une proposition pour un champ enregistré ; l’auteur ne peut l’accepter qu’après vérification du CAS, du périmètre de l’œuvre et du plan d’impact.
Si le cœur du récit ou les règles de création manquent, les fichiers ne peuvent être restaurés que depuis le projet. L’action « Supprimer le chapitre » ne permet pas d’effacer le sens canonique.
Les autres données confirmées du projet, ainsi que les exécutions du cadre d’exécution, les propositions, les décisions de l’auteur et les preuves d’acceptation et de vérification, sont regroupées dans une capsule de récupération en lecture seule.
Les modifications des preuves en lecture seule sont mises en quarantaine et ne peuvent pas être répercutées dans le projet. Les blocs de recherche reconstructibles, l’état temporaire des importations, les statistiques et les handles locaux ne sont pas traités comme de la mémoire à long terme.

## Cadre d’exécution et cohérence à long terme

Pour les processus formels d’IA, Harness continue de consigner les versions des données d’entrée, les propositions, les décisions de l’auteur, les adoptions et les vérifications. Lorsqu’une exécution réussit, échoue ou est annulée,
Harness ajoute une entrée explicite de clôture de la mémoire dans la même transaction de la base de données du navigateur : `settled` si l’exécution réussit et que toutes les adoptions requises ont eu lieu, ou `incomplete` si l’exécution échoue, est annulée ou qu’il manque une adoption requise.
Cette étape écrit uniquement dans le journal local des événements et marque l’espace de travail comme dirty ; elle n’écrit pas sur le disque sans intervention de l’auteur.
L’index de la mémoire conserve uniquement des références au journal d’origine et aux enregistrements formels, sans en copier le contenu. Aucune proposition n’intègre le canon sans confirmation de l’auteur.
L’index de l’espace de travail n’affiche clean comme état actuel sur le disque qu’une fois la synchronisation manuelle terminée par l’auteur.

Le contexte de génération consulte en priorité les faits confirmés, ce que savent les personnages, les états, les objets, les chronologies et les dépendances. La recherche locale par mots-clés dans le texte intégral ne fournit que des éléments de preuve reliés à leur source. Par défaut, les embeddings ne sont pas utilisés dans les dossiers de mémoire et ne peuvent jamais servir à trancher une question de fait. La révision sémantique générative nécessite une autorisation distincte de l’auteur et doit se dérouler dans le cadre d’une exécution facturable du Harness.

Fast Guard / Deep Audit, sur la page de révision du chapitre, s’exécutent aussi sous forme d’exécutions standard et persistantes du banc : chaque clic déclenche au plus un appel au modèle. Les rapports servent uniquement de preuves potentielles et ne modifient pas automatiquement le texte du chapitre. Lorsque le texte change, les anciens rapports et les événements historiques restent disponibles, mais l’attestation actuelle de l’état final est explicitement marquée stale. Un nouvel audit crée un enregistrement distinct sans écraser les preuves précédentes.

## Récupération

- Les données du navigateur sont toujours présentes : sélectionnez de nouveau le dossier d’origine, vérifiez-le, puis traitez les résultats par catégorie.
- La base de données du navigateur est perdue : sélectionnez « Restaurer les données du navigateur depuis l’espace de travail ». StoryForge vérifie d’abord l’identité de l’espace de travail, le manifeste, la capsule de récupération et le hachage de chaque fichier, puis crée le projet et remappe les références numériques. En cas d’échec, la création du nouveau projet est annulée.
- Lors de la récupération, si un reçu completed d’une exécution antérieure du cadre d’exécution est lié à une clé primaire numérique de la base d’origine du navigateur, StoryForge conserve tous les événements et toutes les propositions, ajoute explicitement le statut
  « À réexaminer » et reconstruit la capsule de récupération et l’index de mémoire. Les anciens fichiers sont d’abord déplacés vers `.storyforge/history`, et la page affiche le nombre d’éléments concernés.
- Le navigateur ne prend pas en charge la File System Access API : exportez ou importez un paquet d’espace de travail à vérification intégrée.
- La synchronisation est interrompue ou l’autorisation est révoquée : accordez de nouveau l’accès, puis relancez la vérification. Une transaction pending termine uniquement l’écriture des fichiers restants, sans réitérer les appels au modèle ni réappliquer dans la base de données les éléments adoptés.
- Il reste conseillé de conserver une sauvegarde JSON complète séparée avant toute migration importante ou suppression. Le JSON, le dossier de l’espace de travail et le paquet d’espace de travail sont des moyens de récupération complémentaires.

## Confidentialité, coûts et limites

- La lecture des dossiers, la comparaison des différences, la validation de la structure, la planification des impacts, le calcul des empreintes et la synchronisation sont effectués intégralement en local. Aucun contenu n’est téléversé et aucun appel au modèle n’est effectué : aucun jeton IA de l’utilisateur n’est donc consommé.
- Le contexte enregistré n’est envoyé au service de modèle configuré par l’utilisateur et comptabilisé dans la consommation de jetons que si l’auteur lance séparément une génération par IA, un apprentissage du style d’écriture ou une vérification sémantique.
- Fast Guard / Deep Audit ne sont facturés que lorsque l’auteur clique pour les lancer, à raison d’un appel au maximum par exécution. La détection d’un problème ne déclenche ni appel supplémentaire au modèle ni modification automatique du texte.
- L’analyse de l’espace de travail est limitée à 64 MiB par fichier et à 256 MiB au total par analyse ou par paquet d’espace de travail. Les fichiers qui dépassent la limite sont isolés sans que leur contenu soit lu.
- Même si la taille et la date de modification n’ont pas changé, chaque vérification réalisable lit les octets réels dans la limite du budget. Le système distingue les modifications du projet de celles des fichiers selon leur sens et lie la confirmation en cours à l’empreinte SHA-256 des octets d’origine. Avant l’écriture, il enregistre une copie à l’identique dans l’historique (avec le BOM UTF-8) et revérifie le contenu sur le disque avant et après la mise en attente de l’écriture. Si l’auteur a de nouveau modifié le fichier, l’écriture est interrompue et il faut recommencer la vérification et la confirmation.
- La synchronisation dans le cloud, la collaboration à plusieurs, les commits Git automatiques et l’hébergement côté serveur ne sont pas inclus.

## Désactivation et retour en arrière

Vous pouvez « Désactiver » l’espace de travail de la mémoire à tout moment depuis la page de gestion des données. Tant qu’il est désactivé, les répertoires existants ne sont ni lus, ni vérifiés, ni restaurés, ni réécrits ; IndexedDB, le JSON complet, l’export du texte principal et les instantanés JSON manuels restent disponibles. La réactivation ne déclenche aucune synchronisation automatique ; l’auteur doit toujours procéder à une vérification manuelle. L’annulation d’une mise en production ferme uniquement le nouveau point d’accès ; elle ne supprime ni les répertoires existants, ni le registre des exécutions, ni le contenu officiel, ni les preuves de récupération.
