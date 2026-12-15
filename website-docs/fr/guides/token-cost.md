<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="costs-tokens-and-saving-money" class="project-doc-anchor" aria-hidden="true"></span><span id="couts-tokens-et-astuces-pour-economiser" class="project-doc-anchor" aria-hidden="true"></span>Coûts, tokens et astuces pour économiser {#费用、token-与省钱方法}

## <span id="inspect-an-actual-usage-record" class="project-doc-anchor" aria-hidden="true"></span><span id="consultez-le-journal-de-consommation-par-vous-meme" class="project-doc-anchor" aria-hidden="true"></span>Consultez le journal de consommation par vous-même {#实际查一次消耗记录}

Ouvrez « Fiction longue → Paramètres généraux → Statistiques d’utilisation » (titre de la page : « Statistiques de consommation »). Choisissez d’afficher uniquement le projet actuel ou tous les enregistrements, puis repérez la tâche récente d’après l’heure. Vérifiez le type de tâche, les tokens d’entrée et de sortie, le modèle et le coût consigné. Si la tâche est introuvable, vérifiez d’abord la portée du filtre et si le modèle a effectivement été appelé. Consulter une proposition, copier du texte ou restaurer une réponse originale existante ne génère pas de deuxième appel identique.

L’interface convertit les dollars américains en yuans chinois et inversement au taux configuré. Cette conversion ne change que l’affichage et ne représente pas le montant réellement débité par le prestataire. Si le prix ou la consommation exacte manque, un zéro ne signifie pas que le service est gratuit. Conservez les horodatages, les modèles et les journaux d’exécution jusqu’à leur comparaison avec la facture du prestataire. Pour vérifier les frais, ne commencez pas par « Effacer l’historique de consommation » : cette action est irréversible et n’entraîne ni remboursement ni annulation des requêtes distantes.

Pour réduire les coûts, commencez par limiter la tâche à un paragraphe, un chapitre ou un plan. Examinez le résultat de l’étape précédente avant de lancer la production à l’étape suivante. Si la tâche s’arrête, dépasse le délai imparti ou affiche un état inconnu, vérifiez d’abord la tâche d’origine. L’envoi d’une nouvelle requête peut tout de même entraîner une facturation distincte.


## <span id="verifier-d-abord-les-nombres-d-appels-pour-la-tache-complete-du-livre" class="project-doc-anchor" aria-hidden="true"></span>Vérifier d'abord les nombres d'appels pour la tâche complète du livre {#全书任务先核对调用数}

La fonction « Fiction longue en un clic » de Lu Nüang est réglée par défaut sur 1 000 000 caractères de texte principal, 21 volumes et 334 chapitres. L'interface prévoit 691 appels au modèle ; les paramètres, la planification des volumes et chapitres, le texte principal et la mémoire de transfert sollicitent le modèle, et la correction du format ou l'écriture complémentaire peuvent augmenter le nombre. Réduisez d'abord votre objectif dans « Paramètres de longueur » et utilisez des échantillons courts pour décider de continuer. Voir [Opération du brouillon complet du livre](/fr/guides/assistant#one-click-book).

Après l'annulation de l'interception de capacité de jetons côté logiciel, des matériaux complets peuvent entraîner des coûts de saisie plus élevés. Les réserves de mesurage ne sont pas des plafonds de sortie rigides et les appels estimés ne sont pas des factures finales ; les autorisations de coûts et du nombre d'appels, les contraintes de consommation explicites de l'auteur et les limites réelles du service restent en vigueur. La restauration des réponses originales existantes n'envoie pas de nouveau ; si le résultat est inconnu, la tâche originale est conservée.

## <span id="which-operations-may-cost-money" class="project-doc-anchor" aria-hidden="true"></span><span id="quelles-actions-peuvent-entrainer-des-frais" class="project-doc-anchor" aria-hidden="true"></span>Quelles actions peuvent entraîner des frais {#哪些操作可能产生费用}

| Opération | Coût du modèle |
| --- | --- |
| Modification manuelle et consultation du texte principal existant | Aucun appel au modèle nécessaire |
| Vérification des différences entre fichiers, synchronisation, validation de la structure et restauration | Exécution locale, sans consommation de jetons d’IA |
| Génération par IA, continuation, extraction, apprentissage du style et révision sémantique | Appel au modèle, facturé par le fournisseur |
| Génération d’images, d’audio et de contenus similaires | Facturation selon le service correspondant ; les jetons de texte ne suffisent pas à déterminer le coût |
| Conversion de format déterministe et regroupement des ressources existantes | Le traitement local lui-même ne nécessite pas de modèle |

## <span id="understanding-tokens" class="project-doc-anchor" aria-hidden="true"></span><span id="comment-comprendre-les-tokens" class="project-doc-anchor" aria-hidden="true"></span>Comment comprendre les tokens {#token-应该怎样看}

L’entrée comprend les exigences de la tâche et les documents pertinents effectivement lus. La sortie est le contenu généré par le modèle. Il n’existe pas de conversion fixe entre le nombre de caractères chinois et le nombre de tokens qui soit valable pour tous les modèles.

Consultez les statistiques d’utilisation et l’historique des modèles effectivement utilisés dans l’application, puis comparez-les à la facture du fournisseur. Si les données d’utilisation ou les tarifs exacts manquent, ne considérez pas l’estimation comme le montant à régler. Ne calculez pas les coûts actuels à partir d’une ancienne grille tarifaire.

## <span id="control-costs-in-this-order" class="project-doc-anchor" aria-hidden="true"></span><span id="etapes-pour-maitriser-les-couts" class="project-doc-anchor" aria-hidden="true"></span>Étapes pour maîtriser les coûts {#控制费用的顺序}

1. Testez le modèle sur une petite tâche avant de traiter un chapitre ou une œuvre entière.
2. Délimitez les modifications : corriger un passage de dialogue ne nécessite pas de régénérer tout le chapitre.
3. Vérifiez que les sources sont correctes et que vous disposez de suffisamment de documentation pour éviter les tentatives inutiles.
4. Validez les propositions en amont avant de générer les éléments en aval, pour ne pas continuer à dépenser sur une mauvaise piste.
5. Prévoyez des budgets distincts pour le texte, les images et l’audio, et validez le storyboard avant de réaliser la bande dessinée.
6. En cas d’erreur, vérifiez d’abord l’authentification, le solde, les limites de débit et l’état du réseau.

Le processus de création formalisé fixe des limites aux corrections et aux nouvelles tentatives, mais un cycle de production complet peut englober plusieurs tâches. Cela ne signifie pas que le modèle ne peut être appelé qu’une ou deux fois pour l’œuvre entière.

## <span id="models-and-context" class="project-doc-anchor" aria-hidden="true"></span><span id="modeles-et-contexte" class="project-doc-anchor" aria-hidden="true"></span>Modèles et contexte {#模型与上下文}

Un contexte plus large ne signifie pas que tous les documents méritent d'être envoyés. Choisissez un modèle adapté à la tâche, utilisez des assignments de chapitres précis et du matériel vérifié ; la récupération aide à retrouver les références mais ne remplace pas la vérification de l'auteur.

Les modèles locaux peuvent ne pas faire l’objet d’une facturation externe par token, mais ils ont tout de même un coût en matériel, en mémoire, en temps et en électricité.

Les tarifs des modèles et les retours d’expérience de l’ancien WPS sont conservés dans le [guide des coûts historiques](/fr/archive/token-cost-2026-07-06) et ne constituent pas des recommandations d’achat actuelles.

Pour aller plus loin : [Configuration du modèle](/fr/getting-started/model-config) · [Dépannage](/fr/guides/troubleshooting).

## <span id="november-27-follow-up-automatic-output-and-image-recovery-charges" class="project-doc-anchor" aria-hidden="true"></span><span id="ajout-du-27-novembre-sortie-automatique-et-couts-de-recuperation-des-images" class="project-doc-anchor" aria-hidden="true"></span>Ajout du 27 novembre : sortie automatique et coûts de récupération des images {#_11月27日追加-自动输出与图片恢复费用}

#681 a supprimé les anciens quotas de texte et de quantité ainsi que le plafond de sortie fixe supplémentaire du circuit commun aux contenus longs. Conformément à #695, les nouvelles requêtes ignorent aussi les anciens plafonds de sortie de l’API définis globalement, par préréglage ou par requête. La capacité réelle du service, l’autorisation explicite de dépense, le solde et les permissions continuent de s’appliquer. La longueur de contenu visée par une tâche et le plafond de sortie de l’API sont deux réglages distincts. Une capacité inconnue n’est pas illimitée : le service peut toujours refuser la requête complète. L’utilisation est comptabilisée d’après la réponse effective. La restauration d’une réponse déjà renvoyée dans la discussion reprend les données de comptabilisation initiales sans renvoyer la requête d’origine.

Chaque clic sur « Générer » pour la couverture d’une œuvre envoie au plus une requête POST d’image. « Récupérer l’image renvoyée » et « Récupérer l’image à partir de la réponse d’origine enregistrée » ne traitent que les résultats existants. Cesser d’attendre ou ignorer le résultat ne prouve pas qu’aucuns frais n’ont été facturés. « Générer une nouvelle image » envoie une requête distincte dont le coût est inconnu. Vérifiez la tâche et la proposition d’origine avant de décider d’envoyer ou non une autre requête. D’après #681/#685.


## <span id="november-25-forecasts-limits-and-actual-usage" class="project-doc-anchor" aria-hidden="true"></span><span id="_25-novembre-prevision-plafond-et-utilisation-reelle" class="project-doc-anchor" aria-hidden="true"></span>25 novembre : prévision, plafond et utilisation réelle {#_11月25日-预测、上限与实际用量}

Les réserves de l’équipe et les estimations affichées dans l’interface servent à la comptabilisation et à la vérification préalable des autorisations. Elles ne fixent plus automatiquement la limite de contenu de chaque envoi. Les requêtes restent soumises aux limites explicites de l’auteur ou du modèle, aux restrictions des compétences ou du protocole, au solde disponible et aux capacités du service. Les tâches longues peuvent consommer davantage de tokens, et les opérations nécessaires de compression ou de révision, ainsi que les requêtes fractionnées, génèrent elles aussi une consommation réelle. Les réserves pour les révisions du périmètre sont établies conformément au contrat figé. Un budget non valide entraîne un échec explicite. N’interprétez pas « automatique » ou la suppression des anciennes valeurs fixes comme synonyme de gratuité ou d’absence de limites. D’après #604/#607/#614/#615.

L’IA de StoryForge utilise le service de modèles que vous configurez vous-même. Les coûts dépendent du fournisseur, du modèle utilisé et de la requête. Le projet ne propose pas de quota gratuit commun pour l’utilisation des modèles.
