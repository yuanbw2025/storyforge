# Processeur local de premier plan pour AVG

Ce service local facultatif produit un résultat candidat de segmentation et de matting alpha pour une image AVG déjà produite. Il utilise Meta SAM 2.1 Hiera Tiny et l’estimation alpha en forme fermée de PyMatting. Le service n’a ni base de données StoryForge ni identifiants de fournisseur, n’effectue pas d’inférence via le réseau et n’a pas le pouvoir d’adopter ou de publier des résultats. Il écoute uniquement sur l’interface de bouclage, n’accepte que les origines locales de StoryForge configurées, conserve une seule image en mémoire le temps d’une requête et n’enregistre ni ne journalise les octets de l’image.

Le modèle et l’environnement Python se trouvent hors du dépôt, dans `~/.local/share/storyforge/avg-local-foreground`. Le code du modèle, le point de contrôle, les paquets Python ainsi que les entrées et sorties du modèle ne sont pas ajoutés aux commits. La référence figée de la source et les informations de licence sont consignées dans `model-source.json`. Le SHA-256 du point de contrôle est vérifié au démarrage.

## Setup

Utilisez Python 3.12 sur Apple Silicon ou sur un autre hôte compatible avec CPU ou MPS. Le service ne récupère ni code ni poids au démarrage.

```sh
BASE="$HOME/.local/share/storyforge/avg-local-foreground"
mkdir -p "$BASE/models"
python3.12 -m venv "$BASE/venv"
"$BASE/venv/bin/python" -m pip install -r scripts/avg-local-foreground/requirements.txt
git clone https://github.com/facebookresearch/sam2.git "$BASE/sam2-source"
git -C "$BASE/sam2-source" fetch --depth 1 origin 2b90b9f5ceec907a1c18123530e92e794ad901a4
git -C "$BASE/sam2-source" checkout --detach 2b90b9f5ceec907a1c18123530e92e794ad901a4
SAM2_BUILD_CUDA=0 "$BASE/venv/bin/python" -m pip install -e "$BASE/sam2-source" --no-deps
curl --fail --location --output "$BASE/models/sam2.1_hiera_tiny.pt" \
  https://dl.fbaipublicfiles.com/segment_anything_2/092824/sam2.1_hiera_tiny.pt
shasum -a 256 "$BASE/models/sam2.1_hiera_tiny.pt"
```

Avant d’importer SAM ou PyTorch, le service vérifie le commit Git épinglé, le contenu binaire du paquet `sam2/` et de la configuration suivis par Git, ainsi que le SHA-256 du point de contrôle. Utilisez une copie de travail propre de ce commit et faites pointer l’installation en mode éditable vers cette même copie. Si Python résout SAM à partir d’une autre installation, si SAM est déjà chargé dans le processus ou si le paquet contrôlé contient des fichiers modifiés, supplémentaires ou mis en cache, le démarrage échoue. Les fichiers `__pycache__` existants restent intacts ; utilisez au besoin une copie de travail propre distincte. Le service copie les octets vérifiés du paquet dans un répertoire temporaire privé au processus et lit les modules Python et la configuration à partir de cet instantané pendant toute sa durée de vie. Les caches de bytecode de SAM ne sont ni lus ni générés. Les réponses aux requêtes de capacités et de segmentation indiquent la révision vérifiée du code. L’empreinte attendue du point de contrôle est consignée dans `model-source.json`.

La procédure fixe d’extraction du premier plan utilise un cadre centré sur la personne, large de 75 % de l’image, et une bande de quatre pixels de statut inconnu autour du masque SAM pour PyMatting. Elle est conçue pour un sujet centré et ne garantit pas la qualité ; les résultats peu fiables ou dont la couverture est invraisemblable sont rejetés. Chaque masque alpha reste une proposition non acceptée, à examiner au regard de l’original.

V4 conserve sa méthode d’origine, fondée uniquement sur le cadre englobant, sur `/v1`. V5 utilise `/v2` et compare le résultat du cadre seul à celui d’un second prompt qui ajoute des points de premier plan centrés horizontalement à 16 %, 40 % et 72 % de la hauteur de l’image. V5 consigne les six masques, écarte ceux dont le score est inférieur à 0,75 ou dont la surface ne représente pas entre 10 % et 90 % de l’image, puis retient le plus grand masque admissible (en cas d’égalité, le score puis l’ordre initial départagent les masques). Dans le résultat du détourage, la zone où alpha ≥ 128 doit également couvrir entre 10 % et 90 % de l’image. Ces contrôles réduisent les cas de masques manifestement incomplets ; les arrière-plans complexes, les sujets décentrés et les gros plans peuvent néanmoins échouer au contrôle visuel. Les planches présentant plusieurs personnes doivent d’abord être découpées en images individuelles. Avant toute inférence du modèle, V5 refuse les images dont le canal alpha contient déjà des pixels qui ne sont pas entièrement opaques ; utilisez plutôt le traitement sur le canevas pour préserver ce contour sans segmenter les données RGB masquées.

V6 est une procédure distincte, sélectionnée explicitement sur `/v3`, pour une seule personne opaque, centrée sur un fond neutre, clair et stable. Elle préserve les identités de V4/V5 et utilise les mêmes six candidats SAM et les mêmes versions de modèle verrouillées. Les médianes calculées sur le bord de l’image source doivent atteindre au moins 180 dans chaque canal, avec un écart maximal de 8 entre canaux. Le P99 des écarts en norme L∞ sur le bord, calculé selon la méthode du rang le plus proche, doit être au plus de 10 ; le rayon autorisé est `max(8, 2*P99+4)`. Le remplissage par propagation part du bord en utilisant un voisinage à quatre connexions et inclut les pixels situés dans ce rayon dont l’écart entre canaux ne dépasse pas 8. Au moins 95 % des échantillons du bord doivent satisfaire aux critères ; une image source composée uniquement de fond est rejetée. Les zones enclavées du haut du vêtement ne sont pas remplies au seul motif que leur couleur est proche de celle du fond.

La zone de fond connexe est retirée du masque sélectionné et marquée comme arrière-plan connu dans la carte à trois zones de détourage, dont la taille est limitée à 640 pixels. Si le retrait dépasse 15 % du masque sélectionné, l’opération est rejetée. Le canal alpha final, à la résolution de l’image source, est forcé à zéro dans cette même zone connexe. Le navigateur calcule indépendamment l’empreinte RVB de la source, les statistiques et l’empreinte exacte du masque binaire 0/1 issu du remplissage par propagation. Il les compare aux résultats du service et vérifie la valeur alpha décodée de chaque pixel de la zone de remplissage. Les divergences entre décodeurs, les arrière-plans instables et les modifications excessives entraînent un échec, sans recours à un modèle de remplacement ni nouvelle tentative automatique. Même si le contrôle numérique est concluant, il faut encore inspecter les cheveux, la peau, les vêtements, les trous et la continuité avant que l’auteur adopte le résultat.

## Run

Après la configuration, depuis la racine du dépôt :

```sh
bash scripts/avg-local-foreground/start.sh
```

Le serveur utilise `127.0.0.1:5278`. Par défaut, il accepte les requêtes provenant de `localhost` ou de `127.0.0.1` sur les ports locaux 5196 et 1111 de StoryForge. Pour utiliser un autre port de développement local, ajoutez explicitement l’origine de bouclage qui lui correspond ; le script de démarrage transmet ces options au service :

```sh
bash scripts/avg-local-foreground/start.sh --origin http://127.0.0.1:5206
```

Répétez `--origin` pour chaque origine supplémentaire. Seules les origines sous la forme canonique `http://localhost:PORT` ou `http://127.0.0.1:PORT` sont acceptées ; les hôtes distants, les origines HTTPS, les chemins et les identifiants de connexion sont refusés. Définissez `AVG_SAM2_DEVICE=cpu` pour sélectionner explicitement le CPU ; par défaut, MPS est utilisé s’il est disponible, sinon le CPU est utilisé. Avec MPS, le repli sur le CPU documenté par PyTorch est activé pour les opérateurs non pris en charge, et le reçu indique `mps+cpu-fallback`. Tout échec de chargement d’un périphérique ou d’un modèle est signalé, sans changement silencieux de modèle.

`GET /v1/capabilities` indique l’identité figée de V4 ; `/v2/capabilities` fixe aussi la stratégie de prompts et le filtre d’acceptation de V5 ; `/v3/capabilities` fixe la règle de fond et la méthode de détourage de V6. Les points de terminaison correspondants `POST /v1/segment`, `/v2/segment` et `/v3/segment` reçoivent les octets exacts de l’image, leur empreinte, le type MIME, les dimensions et un identifiant d’opération à usage unique. Ils renvoient ensuite une image candidate au format PNG RGBA, avec les empreintes du modèle, du code, du point de contrôle, de la source, du prompt, du plan alpha, des pixels et de la sortie encodée dans les en-têtes de réponse. V5 et V6 consignent les six observations sur les candidats ainsi que le résultat de la sélection déterministe. V6 ajoute `X-SF-Neutral-Background`. Un rejet au contrôle de plausibilité en V5 ou V6 renvoie HTTP 422. Les identifiants d’opération réutilisés sont rejetés toutes versions confondues ; les inférences simultanées sont rejetées plutôt que mises en file d’attente ou répétées.

Les tests du protocole et de l’identité de la source utilisent des modèles synthétiques et des copies de travail Git jetables. Lancez-les avec :

```sh
python3.12 -m unittest discover -s scripts/avg-local-foreground -p 'test_*.py'
```

Les tests de protocole ne permettent de tirer aucune conclusion sur la qualité visuelle ou commerciale. Évaluez les visuels acceptés dans l’aperçu AVG et examinez côte à côte l’original et le visuel candidat.
