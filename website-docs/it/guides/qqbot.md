---
title: Guida all’uso del bot di StoryForge
description: Archivio delle istruzioni per l’uso del bot per gruppi QQ, ora disattivato
lastVerified: 2026-12-02
---
<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->

# <span id="storyforge-qq-bot-guide" class="project-doc-anchor" aria-hidden="true"></span><span id="guida-all-uso-del-bot-di-storyforge" class="project-doc-anchor" aria-hidden="true"></span>Guida all’uso del bot di StoryForge {#故事熔炉-bot-使用说明}

::: warning Servizio disattivato: le informazioni che seguono sono solo a titolo storico
Il bot del gruppo QQ è stato rimosso il 28 novembre 2026 per decisione del team di manutenzione. Non risponde più alle domande, non genera più immagini e non invia più notifiche sugli aggiornamenti. Non seguire più le istruzioni qui sotto per cercare il bot o attendere in coda. Per i problemi relativi al progetto, usa il [canale di feedback ufficiale](/it/feedback/). Per gli aggiornamenti, consulta il [registro delle modifiche](/it/updates/changelog). Le istruzioni del 12 ottobre sono riportate qui sotto per aiutarti a riconoscere le vecchie registrazioni.
:::


Di seguito è descritta una funzionalità dismessa. Il bot di StoryForge era l’assistente del progetto StoryForge nei gruppi QQ e offriva **risposte alle domande sul progetto, notifiche sugli aggiornamenti e generazione di immagini da testo**. Questo articolo si applica ai gruppi in cui il bot era stato aggiunto e configurato dai responsabili della manutenzione. Il contenuto è stato verificato rispetto alle funzionalità operative il **12 ottobre 2026**.

Questo assistente di gruppo funziona in modo indipendente. I membri del gruppo non devono inserire una chiave API del modello e l’assistente non può leggere né intervenire sulle opere che hai salvato nell’app StoryForge. Per le impostazioni dei modelli nell’app, consulta [Configurazione dei modelli e delle API](/it/getting-started/model-config).

## <span id="_1-mention-the-bot" class="project-doc-anchor" aria-hidden="true"></span><span id="_1-come-chiamare-il-bot" class="project-doc-anchor" aria-hidden="true"></span>1. Come chiamare il bot {#_1-怎么叫机器人}

Digita `@` nel campo dei messaggi di QQ e seleziona **«故事熔炉bot»** dall’elenco dei membri. Puoi anche cercare il bot con parole chiave come «故事» o «熔炉» e poi selezionarlo. Inserisci quindi una domanda o un comando.

**Devi selezionare il bot.** Copiare soltanto il testo `@故事熔炉bot` dagli esempi qui sotto potrebbe non attivarlo. Il bot non interviene spontaneamente nelle normali conversazioni. Menzionalo con @ prima di fare una domanda o usare un comando.

## <span id="_2-project-q-a" class="project-doc-anchor" aria-hidden="true"></span><span id="_2-domande-e-risposte-sul-progetto" class="project-doc-anchor" aria-hidden="true"></span>2. Domande e risposte sul progetto {#_2-项目答疑}

Fai la tua domanda menzionando direttamente il bot con @. Non servono altri comandi. Per esempio:

```text
@故事熔炉bot Che cos’è StoryForge? Da dove comincio se sono alle prime armi?
@故事熔炉bot Come si configura un modello?
@故事熔炉bot Come faccio a creare copie di sicurezza delle mie opere e a esportarle?
@故事熔炉bot Quali funzionalità sono state aggiornate di recente?
```

Rispondiamo a domande sul progetto, sulle funzionalità e sui limiti, sui primi passi, sull’installazione, sulla configurazione dei modelli, sul backup e sull’esportazione, sui problemi comuni e sui progressi dello sviluppo. In caso di problemi, indica **la funzionalità interessata, i passaggi seguiti e il testo del messaggio di errore**.

Per le domande generiche, al momento vengono elaborati solo i primi **1.000 caratteri** di ogni domanda. Se il registro degli errori è lungo, riassumi prima il problema, poi fornisci le informazioni necessarie in più messaggi. Questo limite non si applica alle descrizioni per la generazione di immagini.

Il bot può usare **i messaggi pertinenti della chat di gruppo degli ultimi 10 minuti** per comprendere il contesto, ma non ricorda l’intera discussione e non ha una memoria a lungo termine delle chat. Le risposte si basano sulla base di conoscenze pubblica e sui materiali di GitHub. Le affermazioni dei membri del gruppo non sostituiscono i fatti verificati sul progetto.

La sincronizzazione delle informazioni può richiedere tempo e le risposte possono essere inesatte. L’aggiornamento del ramo principale del codice, il rilascio di una nuova versione e la distribuzione sul sito ufficiale sono stati distinti. Una risposta non garantisce che una funzionalità sia già disponibile online.

## <span id="_3-public-commands" class="project-doc-anchor" aria-hidden="true"></span><span id="_3-istruzioni-pubbliche" class="project-doc-anchor" aria-hidden="true"></span>3. Istruzioni pubbliche {#_3-公开指令}

Inizia ogni comando con una @menzione del bot.

| Comando | Funzione |
| --- | --- |
| `/帮助` | Consultare le istruzioni e i comandi per i membri ordinari |
| `/状态` | Verificare se le domande e risposte sono attive e consultare lo stato delle iscrizioni agli aggiornamenti e della sincronizzazione della base di conoscenza |
| `/最新` | Consultare gli ultimi aggiornamenti sincronizzati del ramo principale su GitHub, dei pacchetti di rilascio e del sito ufficiale |
| `/生图` descrizione | Generare un’immagine a partire da una descrizione testuale completa |

Per esempio: `@故事熔炉bot /最新`.

## <span id="_4-text-to-image-generation" class="project-doc-anchor" aria-hidden="true"></span><span id="_4-generazione-di-immagini-da-testo" class="project-doc-anchor" aria-hidden="true"></span>4. Generazione di immagini da testo {#_4-文字生图}

### <span id="basic-use-and-resolution" class="project-doc-anchor" aria-hidden="true"></span><span id="uso-di-base-e-dimensioni" class="project-doc-anchor" aria-hidden="true"></span>Uso di base e dimensioni {#基本用法与尺寸}

```text
@故事熔炉bot /生图 Un gatto rosso è seduto vicino a una finestra e guarda il cielo stellato, stile da albo illustrato, senza testo
@故事熔炉bot /生图 16:9 Una città sospesa sopra un mare di nuvole, luce del mattino, resa cinematografica
@故事熔炉bot /生图 4K 2:3 Una persona adulta con un trench blu scuro, figura intera, entrambi i piedi e le scarpe completamente nell’inquadratura, fotografia realistica
```

- Genera **una sola immagine** alla volta e invia direttamente l’immagine, non un link.
- In assenza di indicazioni, **le proporzioni vengono scelte automaticamente in base alla descrizione e la dimensione predefinita è 2K**. Puoi specificare `1K、2K、3K、4K`; dimensione e proporzioni possono essere indicate in qualsiasi ordine.
- Proporzioni supportate: `1:1、16:9、9:16、3:4、4:3、2:3、3:2、21:9`. Sono le proporzioni e le fasce dimensionali supportate dal modello; non sono garantite dimensioni esatte in pixel a piacere.
- **Il bot non impone limiti di caratteri ai prompt e non tronca di sua iniziativa le descrizioni delle immagini**. Restano validi il limite per singolo messaggio di QQ e quelli del servizio del modello. Se la descrizione diventa troppo lunga, indica prima i requisiti essenziali ed evita ripetizioni o contraddizioni.
- Sono accettati `/生图，` descrizione e `/生图：` descrizione. Il comando `/生图` è comunque necessario: scrivere soltanto «Disegnami un’immagine» non avvia la generazione.
- Al momento è supportata solo **la generazione di immagini da testo**. Non è possibile caricare un’immagine di riferimento per modificarla, né vengono aggiunti automaticamente alla descrizione il contesto o le immagini della chat di gruppo. Includi tutti i requisiti in ogni comando.

### <span id="automatic-prompt-refinement" class="project-doc-anchor" aria-hidden="true"></span><span id="perfezionamento-automatico-dei-prompt" class="project-doc-anchor" aria-hidden="true"></span>Perfezionamento automatico dei prompt {#自动细化提示词}

Prima della generazione, il bot integra i requisiti non specificati per composizione, proporzioni, stile, sfondo, illuminazione e qualità dell’immagine, mantenendo intatta la descrizione originale. **Le richieste esplicite dell’utente hanno la precedenza**.

Per esempio, se la descrizione di un personaggio cita tacchi alti, scarpe e calze o gambe in evidenza senza specificare l’inquadratura, viene privilegiata la figura intera. Se scrivi esplicitamente «ritratto a mezza figura», l’inquadratura resta a mezza figura. Se le scarpe devono essere visibili, scrivi «figura intera, con entrambi i piedi e le scarpe interamente nell’inquadratura», senza aggiungere «ritratto a mezza figura».

Se il servizio di rifinitura non riesce, la generazione prosegue con il modello di base e la descrizione del risultato lo segnala. La rifinitura e la generazione delle immagini sono entrambe gestite dal servizio di modelli Agnes; non è garantito che ogni immagine riproduca con precisione tutti i dettagli.

### <span id="queue-and-result-attribution" class="project-doc-anchor" aria-hidden="true"></span><span id="accodamento-e-assegnazione-dei-risultati" class="project-doc-anchor" aria-hidden="true"></span>Accodamento e assegnazione dei risultati {#排队与结果归属}

L’attività è stata accettata solo quando ricevi «**Aggiunta alla coda di generazione immagini**» insieme a un numero di attività. L’avviso indica quante attività precedono la tua.

- La stessa persona può inviare più **descrizioni diverse** di seguito, per esempio una per un gatto arancione, una per un gatto giallo e una per un gatto nero, senza aspettare che l’immagine precedente sia pronta.
- Tra tutti i gruppi viene generata una sola immagine alla volta e le richieste vengono elaborate nell’ordine di arrivo. **Il limite di attività non completate è di 5 per persona nello stesso gruppo, 10 in questo gruppo e 20 in totale**.
- Una descrizione identica inviata dallo stesso membro non viene accettata di nuovo mentre è in coda o in fase di generazione. I duplicati vengono bloccati anche nei 60 secondi successivi all’accettazione. Questo intervallo non si applica alle descrizioni diverse, e membri diversi possono inviare ciascuno la stessa descrizione.
- Se la richiesta è un duplicato o la coda è piena, il bot spiega il motivo e mostra il messaggio «**Questa richiesta non è stata aggiunta alla coda**». Queste richieste non verranno aggiunte automaticamente in seguito. Inviale di nuovo quando le condizioni sono soddisfatte. Ogni persona può ricevere al massimo un avviso con il motivo ogni 30 secondi: inviare ripetutamente la stessa richiesta non fa comparire un avviso ogni volta.
- Al termine, **l’immagine, il numero dell’attività, il riepilogo della descrizione e il nickname di chi ha inviato la richiesta (se fornito da QQ) vengono riuniti in un unico risultato con immagine e testo**. Al momento si usa un semplice nickname per indicare a chi appartiene il risultato. Non sono disponibili notifiche affidabili tramite menzione @ nativa di QQ né citazioni affidabili del messaggio originale. Controlla il numero dell’attività e la descrizione per identificare l’immagine.

Il tempo in coda si aggiunge a quello di elaborazione. Il perfezionamento e la generazione possono richiedere decine di secondi o più: il risultato non è immediato. Non inviare di nuovo la stessa attività solo perché l’immagine non è ancora pronta. Una lunga attesa in coda può anche superare il limite di tempo entro cui QQ consente di rispondere al comando originale. La consegna del risultato dipende in ultima analisi dalle autorizzazioni e dalle restrizioni della piattaforma.

### <span id="upload-and-delivery-failures" class="project-doc-anchor" aria-hidden="true"></span><span id="cosa-fare-se-il-caricamento-o-l-invio-non-riesce" class="project-doc-anchor" aria-hidden="true"></span>Cosa fare se il caricamento o l’invio non riesce? {#上传与发送失败怎么办}

| Messaggio o situazione | Significato e cosa fare |
| --- | --- |
| Nuovo tentativo di caricamento, una sola volta | L’immagine è stata generata, ma un errore temporaneo di rete ha interrotto il caricamento su QQ. Il bot riproverà una volta con la stessa immagine. Attendi. |
| Immagine generata, ma caricamento su QQ non riuscito | Il caricamento non è ancora riuscito. L’immagine non è stata inviata al gruppo e l’attività è terminata. Puoi ripresentare la richiesta più tardi. |
| QQ ha rifiutato l’invio, con un codice di errore | Generazione e caricamento sono completati, ma la piattaforma ha rifiutato l’invio finale al gruppo. L’attività è terminata. Modifica la descrizione e ripresenta la richiesta, oppure comunica al manutentore il numero dell’attività e il codice di errore. |
| Esito della generazione incerto | Un passaggio, come la chiamata all’API di generazione, non ha restituito un risultato verificabile. L’immagine non verrà rigenerata automaticamente. Controlla più tardi i messaggi del gruppo prima di decidere se ripresentare la richiesta. |
| Nessuna risposta | Verifica di aver effettivamente menzionato il bot con @ e usato `/生图`. Controlla gli avvisi di accodamento o rifiuto, attendi un po’ e poi consulta `/状态`. Evita invii ripetuti consecutivi. |

In caso di errore temporaneo di caricamento è possibile fare al massimo un altro tentativo, con un’attesa massima di 60 secondi per tentativo. Il nuovo tentativo riutilizza soltanto l’immagine già generata e **non ne genera una nuova**. Il caricamento non viene ripetuto automaticamente in caso di problemi di autorizzazione, limiti di quota o rifiuto esplicito. Se non è chiaro se l’invio finale al gruppo sia riuscito, non si procede a un nuovo invio senza conferma. Una volta accertato il fallimento, il blocco antidupli­cati per questa descrizione viene rimosso e l’elaborazione del resto della coda prosegue. Se chi gestisce il servizio lo sospende o se il servizio si riavvia mentre è in corso la generazione, alcune attività possono interrompersi e non verranno rieseguite automaticamente.

## <span id="_5-updates-and-knowledge-synchronization" class="project-doc-anchor" aria-hidden="true"></span><span id="_5-notifiche-di-aggiornamento-e-sincronizzazione-dei-materiali" class="project-doc-anchor" aria-hidden="true"></span>5. Notifiche di aggiornamento e sincronizzazione dei materiali {#_5-更新通知与资料同步}

Dopo che il responsabile della manutenzione avrà attivato l’iscrizione agli aggiornamenti per questo gruppo:

- Il registro degli aggiornamenti della base di conoscenza viene controllato ogni giorno alle **20:00, ora di Pechino**. Le notifiche vengono inviate solo quando ci sono nuove voci.
- Gli aggiornamenti del ramo principale su GitHub e dei pacchetti di rilascio vengono controllati separatamente, di norma ogni **5 minuti** circa.
- Gli aggiornamenti precedenti all’iscrizione non vengono inviati retroattivamente. Modificare solo il testo di una voce già presente non attiva una notifica di nuova voce.
- Su QQ il bot deve essere autorizzato a inviare messaggi di propria iniziativa. La consegna delle notifiche dipende anche dalle autorizzazioni e dai limiti di invio della piattaforma. Se non ricevi una notifica, menziona il bot con @ e usa `/最新` per controllare direttamente.

I materiali di assistenza vengono sincronizzati integralmente ogni **30 minuti** circa e la pagina del registro delle modifiche si aggiorna normalmente ogni **5 minuti** circa. In caso di guasto di rete, i materiali precedenti restano disponibili. Se il ritardo è significativo, un avviso segnala che i materiali potrebbero non essere aggiornati. La documentazione appena caricata nella base di conoscenza potrebbe non comparire subito nell’indice dell’assistenza.

## <span id="_6-flood-protection-and-privacy" class="project-doc-anchor" aria-hidden="true"></span><span id="_6-prevenzione-dell-invio-massivo-di-messaggi-e-privacy" class="project-doc-anchor" aria-hidden="true"></span>6. Prevenzione dell’invio massivo di messaggi e privacy {#_6-防刷屏与隐私}

- Non c’è un limite giornaliero al numero di domande. Per le domande ordinarie, **devono passare almeno 10 secondi nello stesso gruppo e 15 secondi per lo stesso membro**. A protezione del servizio sono previsti anche una coda e limiti alla frequenza di invio. Le richieste troppo ravvicinate possono essere ignorate.
- La generazione di immagini segue le regole separate di accodamento e protezione dai duplicati descritte sopra. Ripetere un caricamento non richiama il modello di generazione di immagini.
- Il bot non invia link in nessun messaggio di testo nei gruppi. Per le fonti vengono mostrati solo i nomi dei documenti. I link web di questa pagina sono destinati alla consultazione nella base di conoscenza.
- I normali messaggi delle chat di gruppo degli ultimi 10 minuti vengono conservati temporaneamente nella memoria del server. Vengono eliminati alla scadenza e cancellati al riavvio. Non viene conservata una cronologia a lungo termine delle chat di gruppo. Le domande in attesa di risposta che menzionano il bot con @ e le descrizioni delle immagini da generare vengono inserite brevemente nella coda privata delle attività del server. Il testo originale viene eliminato alla conclusione dell’attività, anche se non è stata completata. Restano invece i dati operativi, tra cui gli ID delle attività, gli stati, i registri di invio e, per alcune attività, i nomi visualizzati di chi le ha inviate.
- Per rispondere alle domande, **la domanda corrente, i passaggi pertinenti della chat di gruppo e i materiali pubblici vengono inviati ad Agnes**. Per la generazione di immagini, la descrizione testuale viene inviata ad Agnes perché la perfezioni e generi l’immagine. Le immagini generate transitano in memoria e vengono caricate su QQ per essere pubblicate nel gruppo. Non vengono salvate sul sito ufficiale né nella base di conoscenza del progetto. Per conservare un’immagine a lungo termine, salva tu stesso quella ricevuta su QQ.

**Non inviare chiavi API, password, manoscritti privati o altre informazioni sensibili.** Il bot non può intervenire sui server, modificare progetti o svolgere attività amministrative per conto di nessuno, né può accedere direttamente a opere personali o file locali. Il fatto che l’assistente del gruppo possa generare immagini non significa che l’app web StoryForge disponga automaticamente dello stesso servizio.
