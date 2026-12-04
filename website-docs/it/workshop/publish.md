---
title: Pubblicare e mantenere i plugin
lastVerified: 2026-10-09
---
<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="publish-and-maintain-plugins" class="project-doc-anchor" aria-hidden="true"></span><span id="pubblicare-e-mantenere-i-plugin" class="project-doc-anchor" aria-hidden="true"></span>Pubblicare e mantenere i plugin {#发布与维护插件}

Al momento il Laboratorio non offre servizi di caricamento con accesso, pagamento, valutazione o revisione automatica. Puoi condividere i file di installazione, mantenere un tuo catalogo statico o richiedere l’inserimento ufficiale. Il repository del codice sorgente, il pacchetto di installazione e il catalogo del Laboratorio sono tre cose distinte: il codice sorgente serve alla manutenzione, `.sfplugin` all’installazione e il JSON del catalogo a trovare e scaricare i pacchetti.

## <span id="prepare-a-release" class="project-doc-anchor" aria-hidden="true"></span><span id="preparativi-per-la-pubblicazione" class="project-doc-anchor" aria-hidden="true"></span>Preparativi per la pubblicazione {#发布前准备}

Prepara il pacchetto di installazione con il relativo checksum SHA-256, l’ID e la versione del plugin, le API e gli SDK supportati e il commit dell’applicazione host usato per i test, l’autore e la licenza, l’elenco esatto delle dipendenze, le istruzioni d’uso e le schermate, la posizione del codice sorgente, le note di aggiornamento e il metodo per segnalare problemi. Specifica se servono un modello, l’accesso alla rete, una chiave o un programma locale, dove vengono salvati i dati e cosa rimane dopo la disinstallazione.

Verifica l’installazione autonoma, l’aggiornamento della pagina, l’isolamento tra opere, la disattivazione seguita dalla riattivazione, la disinstallazione seguita dalla reinstallazione, il backup e il ripristino, gli aggiornamenti di versione e il ripristino dopo un errore. Verifica separatamente i casi che coinvolgono dipendenze, sostituzioni, IA o servizi esterni. I materiali di pubblicazione non devono contenere manoscritti, chiavi API, percorsi assoluti locali o backup di test privati.

## <span id="route-one-share-the-package" class="project-doc-anchor" aria-hidden="true"></span><span id="opzione-1-condividere-il-file-di-installazione" class="project-doc-anchor" aria-hidden="true"></span>Opzione 1: condividere il file di installazione {#路径一-分享安装文件}

1. Segui il [tutorial di sviluppo](/it/workshop/develop) per generare un file `.sfplugin` e conserva il digest restituito da `pack`.
2. Ospita il pacchetto di installazione in un tuo punto di download oppure invialo agli utenti tramite il canale che preferisci, insieme alle istruzioni e al digest.
3. Gli utenti scaricano il file originale, scelgono **Installa da file** nel Laboratorio, selezionano un’opera o un mondo e attivano il plugin. Se sono presenti dipendenze, fornisci anche le versioni esatte.

Questo metodo non dipende da un server di directory. È possibile allegare anche un archivio ZIP del codice sorgente, ma deve riportare la dicitura «Per lo sviluppo; non installabile direttamente». SHA-256 serve a verificare l’integrità dei file: non è una firma che attesta l’identità dell’autore né una prova di una verifica di sicurezza.

## <span id="route-two-maintain-a-community-catalog" class="project-doc-anchor" aria-hidden="true"></span><span id="opzione-2-curare-il-catalogo-della-community" class="project-doc-anchor" aria-hidden="true"></span>Opzione 2: curare il catalogo della community {#路径二-维护社区目录}

Colloca `catalog.json` e i file dei pacchetti a un indirizzo HTTPS statico sotto il tuo controllo, per esempio:

```text
catalog.json
packages/yourname.chapter-checklist-0.1.0.sfplugin
```

Di seguito trovi il modello del catalogo. Sostituisci l’ID, la versione e gli altri valori con quelli effettivi del manifest del pacchetto di installazione e sostituisci `digest` con l’hash di 64 caratteri esadecimali in minuscolo prodotto durante la creazione del pacchetto. Le stringhe segnaposto non possono essere usate per l’installazione.

```json
{
  "format": 1,
  "name": "Il mio catalogo di plugin",
  "entries": [{
    "id": "yourname.chapter-checklist",
    "version": "0.1.0",
    "name": "Promemoria per il controllo dei capitoli",
    "description": "Salva un elenco di controllo delle revisioni ai capitoli dell’opera corrente",
    "author": "La tua firma",
    "kind": "feature",
    "owner": "work",
    "url": "packages/yourname.chapter-checklist-0.1.0.sfplugin",
    "digest": "Sostituisci con l’hash SHA256 effettivo di 64 caratteri",
    "dependencies": {}
  }]
}
```

Tutte le dipendenze devono comparire nello stesso catalogo con le loro versioni esatte. Gli URL dei pacchetti possono essere relativi all’indirizzo del catalogo. Devono restituire direttamente i byte del file, non una pagina di accesso o un reindirizzamento al download. Sia i server del catalogo sia quelli dei pacchetti di installazione devono consentire la lettura tra origini diverse dal sito di StoryForge (CORS). Un catalogo con la stessa origine dell’app locale può usare l’indirizzo HTTP attuale; per i cataloghi esterni è necessario HTTPS.

Nel browser, apri «Aggiungi catalogo della comunità» nel Laboratorio, inserisci l’URL completo del JSON del catalogo e fai clic su **Leggi catalogo**. Completa il download, installa le dipendenze e verifica l’attivazione. Il fatto che la pagina si apra in una nuova scheda non significa che la lettura da un’origine diversa funzioni. L’intero catalogo non deve superare 1 MB né 1.000 voci. Per i limiti di dimensione dei pacchetti, consulta le linee guida di sviluppo.

## <span id="route-three-request-official-listing" class="project-doc-anchor" aria-hidden="true"></span><span id="percorso-3-richiedi-inclusione-ufficiale" class="project-doc-anchor" aria-hidden="true"></span>Percorso 3: Richiedi inclusione ufficiale {#路径三-申请官方收录}

Apri una PR nel [repository StoryForge](https://github.com/yuanbw2025/storyforge) con `main` come ramo di destinazione. Verifica prima che l’host includa la [PR #113](https://github.com/yuanbw2025/storyforge/pull/113) e indica il commit dell’host e le versioni dell’API e dell’SDK effettivamente testati.

Aggiungi metadati accurati a `entries` in `public/workshop/catalog.json`, senza modificare le voci esistenti. È consigliabile usare un collegamento a un file immutabile sotto il tuo controllo e accessibile via HTTPS, allegando il codice sorgente, la licenza, le schermate, la versione effettivamente testata, le dipendenze, le funzionalità di rete e i verbali di migrazione e collaudo. Una PR è solo una richiesta di inclusione. I responsabili della manutenzione decidono se accoglierla dopo aver verificato l’autorizzazione dell’autore, le funzionalità, i dati e le condizioni di distribuzione. La pubblicazione automatica non è garantita.

La rigenerazione degli esempi ufficiali conserva le voci del catalogo della community. Chi si occupa della manutenzione deve comunque verificare le differenze nel catalogo, la disponibilità delle dipendenze e gli indirizzi immutabili dei pacchetti. Il generatore non sostituisce le verifiche di affidabilità o dei contenuti.

Se non sai come aprire una PR, puoi iniziare da [Suggerimenti sulle funzionalità](/it/feedback/feature): spiega a cosa serve il plugin, condividi il codice sorgente e il link per scaricarlo e chiedi aiuto a chi si occupa della manutenzione. Non inviare chiavi o bozze private nei feedback pubblici.

## <span id="release-an-update" class="project-doc-anchor" aria-hidden="true"></span><span id="pubblicare-una-nuova-versione" class="project-doc-anchor" aria-hidden="true"></span>Pubblicare una nuova versione {#发布新版本}

Mantieni stabile l’ID e incrementa la versione `x.y.z`. I byte dei file di una versione già pubblicata devono rimanere invariati. Anche se cambia solo il testo, pubblica una nuova versione con una nuova impronta e conserva il vecchio pacchetto per consentire il ripristino delle opere precedenti.

Le modifiche alla struttura dei dati richiedono di incrementare la versione dello schema e implementare una migrazione dei soli dati. Fornisci registri di esito positivo, errore e ripristino nel passaggio dai dati precedenti a quelli nuovi. La definizione non può cambiare senza preavviso mantenendo la stessa versione dello schema. Quando aggiorni le dipendenze, blocca le versioni esatte e verifica che i pacchetti del bundle funzionino insieme. Il Laboratorio non esegue automaticamente aggiornamenti in background o migrazioni, né attiva automaticamente nuove versioni.

Spiega la sequenza: disattivare il componente consumatore, cambiare versione del fornitore e reinstallare il consumatore compatibile. Non chiedere agli utenti di eliminare il database del browser per aggiornare. Se una release è difettosa, comunica le versioni interessate e la procedura di ripristino, preserva i dati degli autori e non nascondere il problema sostituendo i file senza cambiare versione.
