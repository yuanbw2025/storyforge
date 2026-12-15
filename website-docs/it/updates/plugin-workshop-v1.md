<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="plugins-and-workshop-1-0-trial-brief" class="project-doc-anchor" aria-hidden="true"></span><span id="presentazione-dell-anteprima-1-0-di-plugin-e-laboratorio" class="project-doc-anchor" aria-hidden="true"></span>Presentazione dell’anteprima 1.0 di plugin e Laboratorio {#插件与创意工坊-1-0-体验版简报}

> Data di verifica: 2026-10-08 · Commit di sviluppo `53c276f3` · API 1 / SDK 0.1 (anteprima per sviluppatori).

::: warning 2026-10-08 Istantanea storica del collaudo
Questa pagina conserva il registro delle verifiche del 2026-10-08. Per la procedura attuale consulta la [guida al laboratorio](/it/workshop/); per lo stato aggiornato della consegna e dei controlli consulta la PR.

Al momento della verifica, la [PR #113](https://github.com/yuanbw2025/storyforge/pull/113) era ancora una bozza non unita. Verifica aggiuntiva alle 16:14 (ora di Pechino): la [CI remota](https://github.com/yuanbw2025/storyforge/actions/runs/37734889246) era fallita. Dei test di regressione nel browser, 229 sono stati superati, 1 non è riuscito e 2 sono stati saltati. Il percorso completo nel mondo aperto testuale non ha ottenuto l’esito di combattimento atteso ed è fallito anche al nuovo tentativo. La causa resta da individuare, quindi non si può attribuire direttamente il problema al plugin. Quanto segue descrive l’implementazione e la verifica locale su questo ramo; non significa che queste funzionalità siano già disponibili nel ramo main attuale, in una versione ufficiale o nell’app online. «1.0» identifica la versione di anteprima del plugin e del Laboratorio, non un nuovo numero di versione ufficiale di StoryForge.
:::

I plugin permettono agli autori della community di combinare interfacce, logica di elaborazione, dati propri, attività di IA e strumenti esterni in pacchetti funzionali autonomi che gli utenti possono attivare per singola opera o mondo. Il Laboratorio consente di scoprire e cercare i plugin, installarli da file, confermarne l’attendibilità, attivarli e disattivarli, disinstallarli e gestirne le versioni. Si riduce così la necessità di integrare tutte le funzionalità della community nel progetto principale. Questa versione adotta la gestione locale e la distribuzione tramite un catalogo HTTPS statico, senza richiedere un server di creazione online.

## <span id="implemented-trial-scope" class="project-doc-anchor" aria-hidden="true"></span><span id="ambito-dell-esperienza-implementata" class="project-doc-anchor" aria-hidden="true"></span>Ambito dell’esperienza implementata {#已实现的体验范围}

Il framework dei plugin gestisce l’integrazione delle funzionalità, le combinazioni esatte delle dipendenze, l’archiviazione dei dati, gli aggiornamenti e il ripristino. Il Laboratorio permette di scoprire e gestire i plugin. I primi moduli sostituibili sono **Storia del mondo** e **Progressione narrativa**. L’area di lavoro dedicata alla storia può richiamare un servizio di calendario indipendente per verificare che più plugin funzionino insieme. Gli altri prodotti per autori offrono un’area di lavoro generica per i plugin; ciò non significa che gli algoritmi specializzati di ogni prodotto siano sostituibili.

La consegna include **12 pacchetti di riferimento** per usi quali servizi di calendario, appunti, cronologie, flussi narrativi, schede di contenuto, raccolte di pacchetti, ispirazione tramite IA, festività del mondo, regole dei giochi di ruolo da tavolo e strumenti MCP. I pacchetti di riferimento servono a mostrare le interfacce e a convalidare i tipi di estensione. Non limitano la comunità allo sviluppo di queste sole funzionalità e non costituiscono dipendenze stabili di terze parti.

## <span id="how-to-try-it" class="project-doc-anchor" aria-hidden="true"></span><span id="come-provarlo" class="project-doc-anchor" aria-hidden="true"></span>Come provarlo {#如何试用}

I passaggi seguenti si applicano alle build di sviluppo che includono i commit sopra indicati.

1. Apri `/workshop/discover` sotto il percorso di base dell’app di sviluppo. Per esempio, se l’app è distribuita sotto `/storyforge/`, usa `/storyforge/workshop/discover`. L’accesso è nascosto per impostazione predefinita. Fai clic su «Attiva l’anteprima di sviluppo del Laboratorio» per mostrarlo nella pagina iniziale.
2. Nel Laboratorio, scegli «Crea un’opera di prova» o «Crea un mondo di prova». Dopo la conferma, verranno creati contenuti di test separati e verrà attivato il plugin di riferimento. La creazione dell’esempio non richiama l’IA e non consuma la quota del modello.
3. Prova ad aggiungere una voce alla cronologia, a modificare una nota e ad aggiornare la pagina. Poi, in «Installati», prova a disattivare il plugin, a riavviare oppure a disinstallarlo e reinstallarlo, e verifica il ripristino dell’interfaccia e dei dati. Per un’installazione normale, installa il plugin da un file o una directory `.sfplugin`, seleziona un’opera o un mondo e conferma esplicitamente che ritieni attendibile il plugin prima di attivarlo. L’installazione in sé non esegue il codice del plugin.
4. Prima di usare le funzioni di IA, configura il tuo modello. L’autore deve avviare esplicitamente l’operazione, esaminare le proposte e poi confermare la scrittura. Gli strumenti esterni vengono eseguiti solo dopo una conferma tramite l’app host. Se serve un programma locale, configura separatamente il bridge locale facoltativo.

I pacchetti di installazione dei plugin sono memorizzati nei dati del sito del browser in uso. Se cambi browser, porta o indirizzo del sito, non vengono migrati automaticamente. Per l’uso normale dei plugin non serve installare Node o Python. Il bridge stdio locale facoltativo richiede Node.js 22+, elenchi di origini e comandi consentiti e un token di abbinamento temporaneo.

## <span id="how-developers-deliver-a-plugin" class="project-doc-anchor" aria-hidden="true"></span><span id="come-effettuano-la-consegna-gli-sviluppatori" class="project-doc-anchor" aria-hidden="true"></span>Come effettuano la consegna gli sviluppatori {#开发者如何交付}

Gli sviluppatori creano i plugin con l’SDK pubblico, dichiarano interfacce, strutture dati, dipendenze e capacità necessarie e, dopo la verifica, li impacchettano come file `.sfplugin`. Il codice e le dipendenze sono inclusi nel pacchetto. Durante l’installazione non viene eseguito npm install e non vengono scaricate dipendenze di esecuzione da un CDN. L’ambiente di sviluppo usa la versione di Node e le dipendenze specificate nel repository.

In questo repository della versione di sviluppo, il flusso di base è il seguente:

```sh
node tools/plugin-sdk/cli.mjs create ../my-plugin
node tools/plugin-sdk/cli.mjs check ../my-plugin
node tools/plugin-sdk/cli.mjs pack ../my-plugin ../my-plugin.sfplugin
```

La comunità può distribuire file o gestire una directory HTTPS statica. L’inserimento nella directory ufficiale avviene tramite PR. Per sostituire moduli specializzati occorre comunque progettare un’interfaccia per ciascun modulo. I plugin non devono dipendere direttamente dai componenti privati, dallo Store, dal database o dai moduli IA interni dell’applicazione host. Per i dettagli sulle interfacce e gli esempi completi, consulta la versione specifica della guida allo sviluppo indicata alla fine del documento.

## <span id="changes-to-the-existing-project" class="project-doc-anchor" aria-hidden="true"></span><span id="modifiche-al-progetto-esistente" class="project-doc-anchor" aria-hidden="true"></span>Modifiche al progetto esistente {#对现有项目的改动}

Questa estensione della base tecnica condivisa riguarda l’installazione, i dati, l’interfaccia e i flussi di esecuzione, non solo la pagina di download. Restano invariati i confini di appartenenza dei dati di opere, mondi, risorse multimediali e pubblicazioni di prodotti. I plugin non aggirano i flussi di archiviazione dei mondi, di definizione della destinazione dei prodotti e di esecuzione dei prodotti.

| Area | Modifiche e impatto nel ramo di sviluppo |
| --- | --- |
| Database e backup | Aggiunte 5 tabelle relative ai plugin. Versione del database: 10 → 11; versione dei backup: 14 → 15. Nel database si aggiungono soltanto tabelle; per i backup completi di versione 14 è previsto un percorso di conversione. Questo non rende compatibili i backup danneggiati o gli altri formati obsoleti. |
| Infrastruttura dei plugin | SDK, caricamento dei pacchetti, convalida delle dichiarazioni, gestione delle dipendenze, blocco delle versioni, migrazione e ripristino. I dati propri dei plugin sono isolati per opera o mondo. |
| Interfaccia dei prodotti | Un laboratorio nascosto per impostazione predefinita, un punto di accesso alle estensioni disattivabile, le prime sostituzioni per la cronologia e la progressione della storia, nonché uno spazio di lavoro comune ai prodotti per autori. |
| IA e governance dei dati | Si riutilizzano tre registri: contesto, campi scrivibili e ciclo di vita delle tabelle. L’IA genera prima le proposte, che vengono scritte solo dopo la conferma dell’autore. L’esecuzione continua a usare le registrazioni esistenti di Harness. |
| Mondi e pubblicazioni dei prodotti | La semantica dei plugin confluisce nelle voci del mondo dopo la conferma dell’autore; le modifiche successive non vengono sincronizzate automaticamente. Le regole del gioco di ruolo da tavolo vengono congelate insieme alla versione del prodotto tramite l’interfaccia RulePack esistente. Le pubblicazioni e le sessioni precedenti mantengono la versione originale. |
| Funzionalità esterne | Client MCP, consultazione e annullamento delle attività e bridge stdio locale facoltativo. Non vengono aggiunti account, pagamenti o servizi di creazione online. |

## <span id="data-retention-and-recovery" class="project-doc-anchor" aria-hidden="true"></span><span id="conservazione-e-ripristino-dei-dati" class="project-doc-anchor" aria-hidden="true"></span>Conservazione e ripristino dei dati {#数据保留与恢复}

Disattivare o disinstallare un plugin non elimina i dati creativi. Le copie di backup dell’opera includono configurazione, dati, contratti e registri operativi, ma **non includono pacchetti di installazione eseguibili**. Dopo l’importazione, i plugin sono disattivati per impostazione predefinita e vengono eseguiti solo dopo aver reinstallato la versione corrispondente e aver dato conferma. Le proposte precedenti dell’IA, le modifiche dell’autore e i risultati degli strumenti sono conservati come registrazioni di sola lettura. I permessi di scrittura sull’opera originale e il controllo delle attività esterne non vengono ripristinati automaticamente.

L’identità dell’installazione comprende la versione esatta e l’hash SHA-256. Le dipendenze sono vincolate a versioni specifiche e un contenuto con byte diversi non può sovrascrivere un’installazione della stessa versione. La migrazione scrive in una nuova generazione di dati e vi passa solo dopo una convalida riuscita. Se la convalida non riesce, i dati precedenti vengono conservati. Anche il ripristino mantiene le modifiche più recenti anziché sovrascriverle con uno stato precedente. Se manca un plugin, l’opera e i suoi dati vengono conservati, ma le interazioni specifiche del plugin possono essere ripristinate solo con il plugin corrispondente.

L’avvio sicuro salta il caricamento dei plugin prima dell’esecuzione. Per accedervi, usa la «Modalità provvisoria» del Laboratorio oppure aggiungi `?safe-plugins=1` all’URL dell’app, quindi disattiva il plugin difettoso. Non può interrompere un ciclo infinito già in corso sul thread principale.

## <span id="current-limits" class="project-doc-anchor" aria-hidden="true"></span><span id="limiti-attuali" class="project-doc-anchor" aria-hidden="true"></span>Limiti attuali {#当前限制}

- I plugin nativi dell’interfaccia vengono eseguiti con la stessa origine dell’applicazione host e sono considerati codice attendibile. Le dichiarazioni delle capacità costituiscono un contratto d’interfaccia, **non una sandbox di sicurezza che protegge dal codice malevolo**. Installa solo plugin provenienti da fonti affidabili.
- L’SDK è ancora un’anteprima per sviluppatori e la compatibilità a lungo termine tra versioni principali non è ancora garantita. Un ambiente di lavoro generico non implica che i componenti interni di tutti i moduli specializzati siano già sostituibili.
- Questa versione non include MCP Apps, sampling, roots, un protocollo standard per i plugin Worker, aggiornamenti automatici in background, account online, pagamenti, valutazioni o caricamenti su un server.
- I test di regressione per IA e HTTP usano simulazioni ripetibili e non hanno utilizzato i modelli a pagamento dell’autore. Il superamento dei test non garantisce né la qualità dei modelli reali né la disponibilità dei servizi esterni.
- La durata della memoria a lungo termine, le prestazioni su dispositivi diversi e la distribuzione su Windows e Linux restano da verificare.

## <span id="validation-and-evidence-limits" class="project-doc-anchor" aria-hidden="true"></span><span id="risultati-della-verifica-e-limiti-delle-evidenze" class="project-doc-anchor" aria-hidden="true"></span>Risultati della verifica e limiti delle evidenze {#验证结果与证据边界}

Di seguito sono riportati i **risultati locali del commit di sviluppo `53c276f3`**, registrati nel resoconto di consegna e nei log corrispondenti. Non si tratta di test del plugin rieseguiti per questo aggiornamento della base di conoscenza, né possono sostituire la verifica finale di accettazione della PR nell’ambiente remoto.

| Verifica | Risultati registrati |
| --- | --- |
| CI locale completa | Superati 784 file di test e 4.252 test; superati anche i controlli di architettura, registro, documentazione, tipi, build e dimensioni. |
| Suite completa di regressione nel browser | 230 test superati, 2 saltati; i casi CSP e PWA offline sono stati superati separatamente nella build di produzione. |
| Test di accettazione del plugin di produzione per il commit finale | 14 test superati, 1 saltato; questa fixture di prodotto riservata allo sviluppo è stata verificata con la suite completa nell’ambiente di sviluppo. |
| Flussi di sviluppo e gestione dei dati | Creazione, verifica e pacchettizzazione dell’SDK e rifiuto delle importazioni fuori ambito; i test di regressione coprono composizione dei plugin, ripristino, isolamento delle importazioni e migrazione di versione. |
| Funzionalità esterne | IA e HTTP sono stati simulati; un sottoprocesso locale con stdio è stato verificato su macOS. |

I dati sulle prestazioni sono campioni raccolti su un’unica macchina di sviluppo: avvii a freddo alternati, con 2 serie di riscaldamento e 12 di misurazione. Senza plugin, il tempo mediano per avere il DOM della pagina iniziale pronto è passato da 463,7 a 470,6 ms (+1,49%) e il primo rendering di contenuto da 176 a 184 ms (+4,55%); con i plugin disattivati il runtime del Laboratorio non è stato caricato. Con la combinazione standard di plugin, il campione di inserimento del testo principale comprendeva 59 eventi, con un tempo di risposta al 95º percentile di circa 16,3 ms. Non sono state osservate attività superiori a 50 ms sul thread principale. Questi risultati non garantiscono le prestazioni su tutti i dispositivi.

Il passo successivo è verificare installazione, utilizzo, disattivazione, aggiornamento e ripristino con dati di prove indipendenti. I riscontri serviranno poi a migliorare il laboratorio, le interfacce dei moduli specialistici, il funzionamento prolungato e la verifica multipiattaforma, e a chiarire la politica di compatibilità. Per lo stato dell’integrazione nel ramo principale e della messa online continuano a fare fede le PR e gli esiti della distribuzione.

## <span id="pinned-references" class="project-doc-anchor" aria-hidden="true"></span><span id="materiali-a-versione-fissa" class="project-doc-anchor" aria-hidden="true"></span>Materiali a versione fissa {#固定版本资料}

- [PR #113: codice e stato attuale dei controlli](https://github.com/yuanbw2025/storyforge/pull/113)
- [Commit di consegna 53c276f3](https://github.com/yuanbw2025/storyforge/commit/53c276f350e66e58a9e83fc3a3f7b4826b5632d7)
- [Guida allo sviluppo di plugin](https://github.com/yuanbw2025/storyforge/blob/53c276f350e66e58a9e83fc3a3f7b4826b5632d7/docs/guides/PLUGIN-DEVELOPMENT.md)
- [Plugin e Laboratorio: tabella di marcia della fase 1](https://github.com/yuanbw2025/storyforge/blob/53c276f350e66e58a9e83fc3a3f7b4826b5632d7/docs/roadmap/PLUGIN-WORKSHOP-V1.md)

Continua a leggere: [Note di sviluppo in attesa di integrazione](/it/updates/development-status) · [Registro delle modifiche](/it/updates/changelog) · [Backup e ripristino](/it/guides/backup-restore).
