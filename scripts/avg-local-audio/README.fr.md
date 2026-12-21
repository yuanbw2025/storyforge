# Les bases de l’installation locale de modèles audio

Réservé à une installation explicite dans l’environnement d’exécution expérimental local. Aucune inférence n’est exécutée, aucun identifiant ni aucune œuvre dans le navigateur ne sont lus, et aucun accès à l’adoption de candidats ou à la publication n’est proposé. Le doublage reste pris en charge par le processus existant de production réplique par réplique, de collecte de preuves HTTP, d’écoute de contrôle et de sélection audio, et de liaison pour l’utilisation.

`pinned_model_install.py` utilise, pour chaque flux de travail, la révision complète de son dépôt et son propre manifeste des tailles de fichiers et des empreintes SHA-256 ou identifiants de blobs Git. Les limites sont de 256 fichiers et de 32 Gio au total, et de 16 Gio par fichier ; 8 Gio d’espace libre sont conservés après l’installation. Deux processus de téléchargement effectuent un seul appel borné à curl par fichier ; le téléchargement ne reprend que si le script est relancé explicitement. Le miroir doit être sélectionné explicitement par un paramètre, et les octets reçus doivent toujours correspondre à l’empreinte d’origine figée. Le chemin du modèle, les fichiers existants et leur identité, les téléchargements partiels et les installations concurrentes font tous l’objet de vérifications. En cas d’échec, les octets d’origine et les fichiers partiels sont conservés ; le script ne réessaie pas automatiquement et n’écrase pas les fichiers corrompus.

À la fin de l’installation, revérifiez chaque fichier et générez un `storyforge-model-lock.json` compatible avec les lecteurs Qwen existants. Écrivez d’abord intégralement un fichier de scellement temporaire distinct et synchronisez-le avec fsync, puis remplacez l’original de manière atomique. En cas d’interruption, conservez le fichier de scellement d’origine et le fichier temporaire à vérifier. Cela ne remplace pas la vérification à l’exécution de la licence du modèle, du code et des dépendances, et ne convertit pas non plus la licence du modèle en droits sur les œuvres, les personnages ou les ressources médias de référence.

Le test simule uniquement le transfert de fichiers publics, sans télécharger les poids du modèle ni faire appel au modèle :

```sh
python3 -m unittest discover -s scripts/avg-local-audio -p 'test_*.py' -v
python3 -m unittest discover -s scripts/avg-local-voice -p 'test_*.py' -v
```

L’environnement de validation actuel est la machine macOS locale. Les verrous et les environnements d’exécution des autres systèmes doivent encore être validés séparément. Le cache de compilation peut être reconstruit. Ce programme d’installation ne supprime ni les poids des modèles, ni les images et sons d’origine, ni les résultats d’échec, ni les sauvegardes des utilisateurs.
