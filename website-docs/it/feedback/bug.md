---
title: Segnalazione di bug
description: Invia una segnalazione di bug per StoryForge
---
<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->

# <span id="bug-report" class="project-doc-anchor" aria-hidden="true"></span><span id="segnalazione-di-bug" class="project-doc-anchor" aria-hidden="true"></span>Segnalazione di bug {#bug-报告}

## <span id="provide-reproducible-information-not-only-it-does-not-work" class="project-doc-anchor" aria-hidden="true"></span><span id="fornisci-dettagli-sufficienti-per-riprodurre-il-problema-anziche-scrivere-solo-«non-funziona»" class="project-doc-anchor" aria-hidden="true"></span>Fornisci dettagli sufficienti per riprodurre il problema, anziché scrivere solo «non funziona» {#填写到可以复现-而不是只写-不能用}

1. Cerca prima lo stesso problema. Se coincidono il sintomo, la versione e le condizioni che lo innescano, puoi aggiungere informazioni al ticket originale. Se non sai se la causa è la stessa, spiega le differenze.
2. Indica nel titolo il punto di accesso e il sintomo, ad esempio «Messaggio di salvataggio non riuscito dopo l’adozione nel capitolo 2 di Narrativa lunga». Specifica la versione, il sistema, la modalità di esecuzione e i moduli interessati. Per i problemi relativi al modello, indica il tipo di servizio e il nome del modello, ma non la chiave.
3. Scrivi i passaggi per riprodurre il problema nell’ordine dei clic: quale opera di prova apri, a quale pagina accedi, che azione esegui e quando si verifica l’errore. Indica separatamente il risultato atteso e quello effettivo, senza presentare le ipotesi sulla causa come fatti.
4. Nelle schermate o nei log conserva il messaggio di errore e il contesto necessario, ma rimuovi i dati degli account, le chiavi, i manoscritti privati e qualsiasi materiale che non vuoi rendere pubblico. Non caricare la tua unica copia di backup.
5. Controlla il contenuto del modulo qui sotto prima di inviarlo e conserva il link al ticket restituito in caso di successo. Se la richiesta scade o l’esito è sconosciuto, controlla prima la ricevuta e il ticket originale, poi riprova con la stessa bozza per evitare invii duplicati.

Questa pagina web crea una **issue pubblica su GitHub**. Nell’app, «Problemi e suggerimenti» invia le segnalazioni alla casella privata dei manutentori: la visibilità è quindi diversa. Se chiedi aiuto a un agente locale, puoi incaricarlo di verificare se ci sono duplicati, rimuovere i dati sensibili, inviare la segnalazione direttamente tramite il canale ufficiale e darti il numero o il link. Non serve ripetere la segnalazione nella chat di gruppo.


## <span id="controllare-gli-aggiornamenti-dopo-una-disconnessione-e-capire-gli-avvisi-non-letti" class="project-doc-anchor" aria-hidden="true"></span>Controllare gli aggiornamenti dopo una disconnessione e capire gli avvisi non letti {#断网后怎样查看进展-为什么标为已读后还有未读}

1. All’invio nell’app, seleziona «Ricevi aggiornamenti su questa segnalazione». Nel browser o client originale apri «Impostazioni generali → Problemi e suggerimenti → Le mie segnalazioni». Cerca il titolo e il numero della ricevuta. Puoi anche fare clic su «Visualizza le mie segnalazioni» nella notifica.
2. Senza rete puoi leggere le voci salvate. Quando torni online, attendi che «Controlla aggiornamenti» sia disponibile e usalo se necessario. La finestra aperta dalla notifica resta visibile anche se una pagina in background non si carica. Non occorre inviare di nuovo la segnalazione.
3. «Più tardi» nasconde solo la notifica. «Segna come letto» conferma la lettura dell’aggiornamento visualizzato per quella voce. Se stai leggendo che la verifica è in corso mentre un’altra finestra riceve il risultato, il nuovo messaggio resta da leggere. Leggilo e segnalo come letto.
4. Per non ricevere altri aggiornamenti su quella segnalazione, seleziona «Interrompi monitoraggio e rimuovi» nella sua voce. Se sei offline, l’operazione termina alla riconnessione. Entrambe le azioni interrogano solo la voce selezionata. Le altre restano indipendenti.

## <span id="perche-il-controllo-degli-aggiornamenti-puo-richiedere-tempo" class="project-doc-anchor" aria-hidden="true"></span>Perché il controllo degli aggiornamenti può richiedere tempo {#点了检查进展-为什么还要等}

In «Le mie segnalazioni» premi una volta «Controlla aggiornamenti». Se è già in corso una verifica in un’altra finestra o in background, il controllo manuale attende e poi esamina le voci ancora da aggiornare, anche quelle con controlli automatici in pausa. Usa il numero della ricevuta per trovare l’ultimo aggiornamento ed evitare duplicati.

Dopo «Interrompi monitoraggio e rimuovi», la voce può restare visibile in attesa della conferma del server. Resta online per il tentativo successivo. Puoi controllare le altre segnalazioni. Una richiesta fallita non conferma l’interruzione.

## <span id="november-27-follow-up-my-feedback-network-state" class="project-doc-anchor" aria-hidden="true"></span><span id="aggiunta-del-27-novembre-stato-della-connessione-di-«i-miei-feedback»" class="project-doc-anchor" aria-hidden="true"></span>Aggiunta del 27 novembre: stato della connessione di «I miei feedback» {#_11月27日追加-我的反馈-联网状态}

In «I miei feedback», il pulsante «Controlla l’avanzamento» e l’avviso di disconnessione si aggiornano non appena la connessione cade o viene ripristinata. Quando sei offline, le segnalazioni esistenti restano disponibili e non vengono inviate richieste di verifica. Al ripristino della connessione riprende la procedura di recupero esistente, entro i limiti previsti. Lo stato di lettura, la deduplicazione dei promemoria, l’interruzione del monitoraggio e i periodi di conservazione restano invariati. Se compare l’avviso di disconnessione, controlla prima la rete invece di inviare più volte la stessa segnalazione. Riferimento: #691.


Se possibile, descrivi il problema in modo che sia riproducibile, indica i passaggi per riprodurlo e specifica il risultato atteso. Prima di inviare schermate o log, rimuovi le informazioni sensibili come chiavi API, token e password.

Nella v4.0.2 puoi compilare il modulo e confermarne l’invio in «Impostazioni generali → Problemi e suggerimenti → Segnala un problema». I commenti inviati dall’app arrivano nella casella di posta privata di chi si occupa della manutenzione. Puoi anche inviare direttamente una proposta tramite «Suggerisci una funzionalità», anche se l’app non si è arrestata in modo anomalo. Puoi visualizzare in anteprima il riepilogo del guasto e poi decidere se allegarlo. Consulta le [istruzioni](/it/guides/troubleshooting#下载版的问题与故障反馈).

Monitoraggio delle segnalazioni: al momento dell’invio puoi selezionare «Ricevi aggiornamenti sullo stato di questa segnalazione» per ogni voce. In «Le mie segnalazioni» puoi poi vedere quali sono state prese in carico, quali sono in fase di analisi, quali sono state integrate e sono in attesa di rilascio, e quali versioni correttive sono state verificate. L’app esegue un controllo limitato all’avvio, quando torna in primo piano o quando si connette a Internet. «Visualizza più tardi» impedisce che lo stesso aggiornamento riappaia; «Segna come letto» viene registrato separatamente. La consegna immediata non è garantita quando l’app è chiusa. Vai a «Impostazioni generali → Problemi e suggerimenti → Le mie segnalazioni». Per le versioni disponibili e la procedura di aggiornamento sicuro, consulta [Compatibilità delle versioni](/it/updates/compatibility).

I dati di monitoraggio sono conservati solo nel browser o nel client in uso, per un massimo di 90 giorni. Se cancelli i dati del browser, perderai le credenziali. Puoi interrompere il monitoraggio; se sei offline, la revoca resterà in sospeso. La scadenza o l’indisponibilità non significa che il problema sia stato risolto. I feedback per cui in precedenza non avevi scelto il monitoraggio non ti verranno associati automaticamente.

**Il modulo web qui sotto crea una segnalazione pubblica su GitHub.** Se usi «Apri il modulo ufficiale di feedback con il riepilogo», controlla le «Informazioni aggiuntive» prima dell’invio ed elimina ciò che non vuoi rendere pubblico. Per i dettagli sulla privacy, consulta l’[accordo di utilizzo del client](/it/guides/privacy#开发中的应用内反馈与使用统计).

<FeedbackForm type="bug" />
