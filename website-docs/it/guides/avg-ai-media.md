<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="avg-produce-images-and-voice-and-bind-them-to-staging" class="project-doc-anchor" aria-hidden="true"></span><span id="avg-produrre-immagini-e-doppiaggio-e-integrarli-nella-messa-in-scena" class="project-doc-anchor" aria-hidden="true"></span>AVG: produrre immagini e doppiaggio e integrarli nella messa in scena {#avg-生产图片、配音并接入演出}

## <span id="route-failures-to-the-right-control" class="project-doc-anchor" aria-hidden="true"></span><span id="a-quale-fase-tornare-prima-per-ogni-tipo-di-errore" class="project-doc-anchor" aria-hidden="true"></span>A quale fase tornare prima per ogni tipo di errore {#哪种失败先回哪里处理}

| Problema | Verifiche e azioni |
| --- | --- |
| Il pulsante Genera non è visibile o un messaggio indica che l’esperimento è disattivato | Questo punto di accesso non è disponibile al momento. Conserva i risultati esistenti e non modificare manualmente l’interruttore per aggirare la limitazione |
| Un’immagine importata non compare durante la prova di gioco | Nella messa in scena, associa una risorsa del tipo corretto al punto giusto del dialogo e al momento opportuno, poi genera una nuova anteprima |
| Il pulsante degli sprite dei personaggi non è disponibile | Controlla sia l’elenco dei personaggi sia le risorse di tipo sprite del personaggio. Una normale immagine di sfondo non può essere associata come sprite del personaggio |
| L’aspetto del personaggio cambia da un’inquadratura all’altra | Verifica i riferimenti per il personaggio e il costume, la versione della risorsa effettivamente accettata e i requisiti dell’inquadratura |
| Il doppiaggio di una battuta non corrisponde al testo | Controlla il testo associato a line e la traccia audio accettata. Modificare il dialogo non rigenera la traccia esistente |
| Il servizio segnala un errore o l’esito è sconosciuto | Conserva la richiesta o il candidato originale. Controlla prima il servizio e l’esecuzione originale, poi decidi se inviare una nuova richiesta |
| L’audio esistente si può ascoltare, ma non accettare o pubblicare | La riproduzione in sola lettura è distinta dall’ammissione alla produzione corrente. Segui le condizioni di disponibilità indicate nell’interfaccia attuale |

Durante l’ascolto di prova, controlla almeno i nomi, le pause, la resa delle emozioni e la fine delle battute lunghe. Non approvare le risorse in blocco dopo aver ascoltato solo il primo secondo. Nelle immagini controlla i personaggi, gli oggetti di scena, il testo e che il soggetto principale sia integro, senza limitarti alle miniature. Annota con precisione quale risorsa e quale anteprima hanno superato il controllo. Dopo ogni revisione, ricontrolla i dialoghi o le inquadrature associate.


Completa prima la preparazione della bozza, delle fonti e delle regole di [Il tuo primo AVG](/it/guides/avg-first-game). Questo tutorial illustra un flusso aggiuntivo per le risorse multimediali, non un altro processo di produzione narrativa. Poter consultare i requisiti o vedere i file o un pulsante di generazione non significa che l’ambiente attuale consenta di avviare la generazione, adottarne il risultato o pubblicarlo. Per le funzionalità sperimentali, segui le indicazioni mostrate e non modificare i flag locali per aggirare le restrizioni.

## <span id="prepare-three-things" class="project-doc-anchor" aria-hidden="true"></span><span id="prepara-prima-tre-cose" class="project-doc-anchor" aria-hidden="true"></span>Prepara prima tre cose {#先准备三件事}

- Salva prima il testo e i dialoghi, poi stabilisci quali scene richiedono uno sfondo, quali personaggi hanno bisogno di uno sprite e quali battute vanno doppiate. Se in seguito modifichi una battuta, ricontrolla il doppiaggio originale.
- Verifica separatamente i servizi di testo, immagini e doppiaggio. Il superamento del test dell’API di testo non garantisce la disponibilità delle API per immagini o audio. Chiama il servizio pertinente solo dopo l’avvio esplicito della generazione: potrebbero essere addebitati dei costi.
- Documenta la provenienza, l’uso previsto e i diritti d’uso dei materiali. Le immagini fornite solo come riferimenti per la generazione non diventano automaticamente sprite da mostrare in scena, e l’autore deve esaminare i risultati generati.

## <span id="a-images-from-requirements-to-stage" class="project-doc-anchor" aria-hidden="true"></span><span id="a-le-immagini-dai-requisiti-alla-scena" class="project-doc-anchor" aria-hidden="true"></span>A. Le immagini: dai requisiti alla scena {#a-图片从需求到舞台}

1. Nel banco di assemblaggio, apri «Risorse» e cerca «Produzione immagini» o «Pianificazione visiva professionale (sperimentale)», a seconda di quale sia disponibile. Se il pannello non è visibile, è disattivato o indica che l’esecuzione non è possibile, salva prima i requisiti e segui la procedura di importazione con risorse tue che puoi usare legalmente. Premere ripetutamente Genera non risolverà il problema.
2. Per ogni personaggio o scena, specifica lo scopo, i riferimenti, gli obiettivi e i collegamenti alle immagini. Per un piano professionale, verifica prima l’ambito visivo e la versione attuali. Se un’anteprima esistente va ritoccata, torna alla pagina di produzione, scegli «Inizia la revisione da questa anteprima» e salva.
3. Esamina i requisiti e i limiti di risorse di questo lotto, poi esegui esplicitamente il piano o l’attività relativa alle immagini attualmente confermati. Non avviare un altro lotto per sovrascrivere una richiesta in corso.
4. Attendi i risultati e la conclusione della produzione, poi controlla le immagini originali, la versione esatta, la provenienza e il consumo. Gestisci separatamente gli errori e gli esiti sconosciuti: se l’esito è sconosciuto, consulta prima l’attività originale e i registri di recupero, senza reinviare automaticamente la richiesta.
5. Apri la revisione visiva e controlla la composizione, la coerenza dei personaggi, l’uso della trasparenza e del primo piano, le dimensioni, i diritti e gli eventuali blocchi. Poi seleziona esplicitamente l’immagine da usare. L’esistenza di un file non significa che abbia superato la revisione né che sia stato adottato.
6. Se devi combinare aree di due immagini, elaborare un primo piano o ritoccare un’espressione, verifica le immagini di partenza, la ricetta, il risultato e le prove dell’elaborazione. Se mancano strumenti locali o risultati validi, interrompi l’elaborazione e conserva gli originali. Non usare un’immagine vecchia come se fosse il risultato di una nuova elaborazione.
7. Torna a «Messa in scena e doppiaggio» per verificare come scene, personaggi e battute sono associati alle immagini effettive. Poi vai a «Produzione e prova di gioco», riconferma i candidati interessati e genera una nuova anteprima. L’integrazione è completa solo quando vedi effettivamente la scena sullo schermo.

## <span id="b-per-line-voice-from-requirements-to-listening" class="project-doc-anchor" aria-hidden="true"></span><span id="b-doppiaggio-battuta-per-battuta-dai-requisiti-all-ascolto-di-verifica" class="project-doc-anchor" aria-hidden="true"></span>B. Doppiaggio battuta per battuta: dai requisiti all’ascolto di verifica {#b-逐句配音从需求到审听}

1. Apri «Requisiti di doppiaggio battuta per battuta» e seleziona da 1 a 8 battute tra i dialoghi salvati. Verifica chi parla, il timbro della voce, le funzionalità del servizio e l’interpretazione. Se necessario, specifica i parametri per questa sessione, come la velocità del parlato.
2. Salva e controlla i requisiti di questo lotto. Se compare «La produzione sperimentale del doppiaggio non è ancora disponibile» o «La convalida e la pubblicazione del prototipo di doppiaggio sono disattivate», puoi salvare i requisiti e consultare lo storico, ma non dare per scontato, seguendo il tutorial, che sia possibile generare nuovo audio o usare il prototipo locale.
3. Se l’ambiente attuale lo consente, avvia esplicitamente le attività di doppiaggio confermate e attendi il completamento dell’intero lotto. «Smetti di attendere» mantiene disponibili le registrazioni delle attività; non dimostra che il server abbia annullato l’elaborazione o che non siano stati addebitati costi.
4. Ascolta una battuta alla volta nel pannello di revisione audio. Confronta l’audio originale con quello elaborato e verifica se ci sono battute mancanti, errori di lettura, problemi con le voci dei personaggi, inizi o finali tagliati e problemi di volume. Poi adotta esplicitamente i risultati che approvi. Se compaiono file audio mentre la produzione è ancora in corso, aspetta prima che si concluda.
5. Nella messa in scena, verifica a quali battute è associato ciascun doppiaggio. Controlla separatamente quando intervengono musica di sottofondo, suoni ambientali ed effetti sonori. Adottare una clip audio non doppia tutti i dialoghi. Dopo aver modificato una battuta, ricontrolla il doppiaggio originale: non riutilizzarlo solo perché il nome del file è rimasto uguale.
6. Genera una nuova anteprima e provala giocando dall’inizio. Verifica come si comporta effettivamente l’audio quando cambi battuta, metti in pausa e riprendi la partita da un salvataggio.

## <span id="c-accept-and-revise" class="project-doc-anchor" aria-hidden="true"></span><span id="c-verifica-il-risultato-e-prosegui-con-le-modifiche" class="project-doc-anchor" aria-hidden="true"></span>C. Verifica il risultato e prosegui con le modifiche {#c-验收和继续修改}

Se il «Collaudo della versione locale del prototipo» esiste ed è aperto, seleziona il salvataggio di una partita di prova effettivamente completata in questa anteprima. Verifica il percorso, le risorse multimediali congelate e le dichiarazioni, quindi salva il prototipo. La chiusura dei laboratori audio o visivi non dovrebbe impedire la riproduzione in sola lettura di una versione esistente che soddisfa i requisiti, ma potrebbe impedire una nuova generazione, l’adozione o il collaudo del prototipo in questa occasione.

Una revisione crea una nuova versione senza modificare la precedente. Se dopo l’importazione di un backup compare «Verifica di nuovo le prove visive importate» o «Verifica di nuovo le prove audio importate», usa prima questa opzione per riesaminare i risultati esistenti. Non si tratta di una nuova generazione né di una nuova autorizzazione. Prima della migrazione, [esporta un backup completo](/it/guides/backup-restore) e conserva le immagini originali, l’audio e le versioni.

## <span id="controllare-una-registrazione-lunga-dopo-il-ripristino" class="project-doc-anchor" aria-hidden="true"></span>Controllare una registrazione lunga dopo il ripristino {#恢复后怎样核对长音频}

Durante l’assemblaggio e il ripristino, la verifica usa meno memoria temporanea e richiede ancora che i byte dell’audio originale coincidano esattamente. Se richiesto, scegli «Verifica di nuovo la prova audio importata», poi controlla la battuta associata in «Audio e messa in scena». Ascolta l’inizio e la fine e passa alla battuta successiva per escludere sovrapposizioni. Se la verifica fallisce, conserva l’originale e il backup. Controlla la versione senza sostituire l’originale con un file ricompresso.

## <span id="completion-checklist" class="project-doc-anchor" aria-hidden="true"></span><span id="checklist-di-completamento" class="project-doc-anchor" aria-hidden="true"></span>Checklist di completamento {#完成清单}

- Ogni immagine approvata ha un uso concreto, una fonte e una versione precisa; viene effettivamente visualizzata sul palco.
- Ogni clip audio approvata è stata effettivamente ascoltata e associata alla battuta corretta; musica di sottofondo ed effetti sonori non si sovrappongono per errore.
- I percorsi chiave sono stati giocati e i salvataggi caricati; i controlli riguardano l’anteprima attuale, non un esempio o una versione precedente.
- Conserva una copia di sicurezza; lascia che siano gli autori o i giocatori a giudicare la qualità artistica, senza scambiare i controlli automatici per una convalida estetica.
