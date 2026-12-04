<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="companion-discussion-and-voice-controls" class="project-doc-anchor" aria-hidden="true"></span><span id="luniang-discussion-libre-et-commandes-vocales" class="project-doc-anchor" aria-hidden="true"></span>Luniang, discussion libre et commandes vocales {#炉娘、自由讨论与语音操作}

## <span id="discuss-first-then-decide-whether-to-write" class="project-doc-anchor" aria-hidden="true"></span><span id="en-discuter-d-abord-puis-decider-s-il-faut-l-inscrire" class="project-doc-anchor" aria-hidden="true"></span>En discuter d’abord, puis décider s’il faut l’inscrire {#先讨论-再决定是否写入}

Ouvrez l’assistant d’écriture dans l’espace de travail Fiction longue, puis vérifiez d’abord l’œuvre et la tâche en cours. Vous pouvez lui proposer des questions comme « Pourquoi le personnage principal n’appelle-t-il pas tout simplement la police ? » ou « À quels endroits ce dialogue paraît-il répétitif ? » Ses réponses ne sont pas automatiquement intégrées au manuscrit et n’établissent pas de faits sur les personnages ni sur l’univers.

1. Précisez la question et ses limites, par exemple : « Comparez seulement les deux fins, sans modifier le corps du texte pour le moment. » Ne laissez pas une demande vague comme « améliorer tout le livre » modifier plusieurs niveaux à la fois.
2. Lisez les suggestions. Si vous souhaitez poursuivre, vérifiez les éléments à traiter, les sources et la portée du plan, puis lancez explicitement la tâche comme indiqué sur la page.
3. Après la génération, examinez la proposition et les éléments à l’appui. En cas de modification, attendez l’enregistrement avant de décider d’accepter ou de rejeter la proposition. Même si l’assistant indique « Terminé », revenez au champ cible pour vérifier son contenu effectif.
4. Après une interruption, reprenez la tâche initiale sans renvoyer toutes les instructions. Si vous ne la trouvez pas, consultez d’abord le [centre des tâches de l’accueil](/fr/guides/workspace) et conservez les résultats existants.

L’assistant de création se distingue du [produit de discussion avec des personnages](/fr/features/interactive/character-chat) : le premier aide les auteurs à travailler sur leur œuvre en cours, tandis que le second sert à créer des œuvres jouables fondées sur des interactions avec des personnages, avec des sauvegardes distinctes.

## <span id="appearance" class="project-doc-anchor" aria-hidden="true"></span><span id="ajuster-l-apparence" class="project-doc-anchor" aria-hidden="true"></span>Ajuster l’apparence {#调整形象}

Ouvrez « Luniang · Paramètres de l’assistante ». « Afficher l’illustration originale de l’assistante » en contrôle la visibilité. « Changer de portrait » permet de choisir une image PNG, JPG ou WebP, et « Rétablir l’illustration originale de Luniang » restaure l’image intégrée. Le portrait et les préférences ne sont enregistrés que dans le navigateur actuel ; ils ne modifient ni les fiches de personnages de l’œuvre ni les ressources des personnages du jeu.

## <span id="voice-input-inspect-the-transcription-before-sending" class="project-doc-anchor" aria-hidden="true"></span><span id="saisie-vocale-verifiez-tout-de-meme-le-texte-apres-la-reconnaissance" class="project-doc-anchor" aria-hidden="true"></span>Saisie vocale : vérifiez tout de même le texte après la reconnaissance {#语音输入-识别后仍要检查文字}

1. Dans « À votre écoute », choisissez la reconnaissance vocale du navigateur ou configurez un service de reconnaissance vocale. L’option du navigateur dépend de la compatibilité de l’appareil ; l’éditeur du navigateur peut traiter l’audio en ligne.
2. Pour utiliser un service, renseignez son adresse, le modèle et les identifiants requis, puis sélectionnez un microphone. Cliquez sur « Autoriser et actualiser la liste des microphones », puis accordez l’autorisation système. Le service doit effectivement proposer une interface de reconnaissance compatible : vous ne pouvez pas simplement saisir le nom d’un modèle de rédaction.
3. Lancez l’enregistrement, puis attendez la reconnaissance après l’avoir arrêté. Avec le service, chaque enregistrement est limité à 60 secondes. L’audio est envoyé au service que vous avez configuré et n’est pas enregistré dans l’œuvre.
4. Le texte reconnu apparaît d’abord dans le champ de saisie. Vérifiez les noms, les nombres et les négations avant l’envoi. La saisie vocale ne confirme pas les plans et n’adopte pas les propositions à votre place.

## <span id="reading-aloud" class="project-doc-anchor" aria-hidden="true"></span><span id="lecture-a-voix-haute-choisissez-d-abord-la-voix-puis-decidez-si-la-lecture-doit-demarrer-automatiquement" class="project-doc-anchor" aria-hidden="true"></span>Lecture à voix haute : choisissez d’abord la voix, puis décidez si la lecture doit démarrer automatiquement {#朗读-先选声音-再决定是否自动播放}

Dans « Écoutez-la », choisissez une voix proposée par votre navigateur et votre système, ou configurez un service de synthèse vocale. Si vous utilisez un service, renseignez également un identifiant de voix valide. Si vous avez besoin d’une restitution en chinois, vérifiez que le modèle côté serveur et la voix prennent tous deux en charge le chinois.

Sélectionnez un périphérique de lecture et accordez l’autorisation. S’il n’est pas pris en charge, la sortie par défaut du système est utilisée. Vous pouvez lancer la lecture à voix haute manuellement et l’arrêter à tout moment. La lecture automatique du début des nouvelles réponses est désactivée par défaut. Si elle est activée, elle lit jusqu’à 400 caractères ; la lecture manuelle est limitée à 2 000 caractères à chaque fois. La lecture s’arrête dès que vous commencez à parler. Les voix du navigateur sont fournies par l’appareil : la même voix féminine en chinois n’est donc pas garantie sur tous les appareils.

## <span id="troubleshooting" class="project-doc-anchor" aria-hidden="true"></span><span id="dans-quel-ordre-proceder-aux-verifications-en-cas-d-erreur" class="project-doc-anchor" aria-hidden="true"></span>Dans quel ordre procéder aux vérifications en cas d’erreur {#出错时检查顺序}

| Symptôme | À vérifier en premier |
| --- | --- |
| Aucune liste de microphones | Vérifiez les autorisations du navigateur et les périphériques d’entrée du système, puis actualisez |
| L’enregistrement réussit mais la reconnaissance échoue | Vérifiez l’adresse du service, le modèle, les identifiants, les paramètres interorigines et l’état du service |
| Du texte mais pas de son | Vérifiez le mode de sortie, la voix, le volume système et le périphérique de sortie |
| La voix disparaît après un changement de périphérique | Resélectionnez une voix disponible localement ou la voix système par défaut |
| L’assistant a répondu mais l’œuvre n’a pas changé | Vérifiez s’il s’agissait seulement d’une discussion et si la proposition a été enregistrée et explicitement acceptée |

L’audio à reconnaître et le texte à lire à voix haute sont envoyés au service sélectionné. Ces fonctions ne réutilisent pas automatiquement la clé API du modèle de création. N’effacez pas les données de l’œuvre pour résoudre un problème audio. Pour les modèles et les coûts, consultez la [Configuration](/fr/getting-started/model-config) et l’[Historique de consommation](/fr/guides/token-cost).
