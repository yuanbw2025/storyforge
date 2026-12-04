---
title: Installare e usare i plugin
lastVerified: 2026-10-09
---
<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="install-and-use-plugins" class="project-doc-anchor" aria-hidden="true"></span><span id="installare-e-usare-i-plugin" class="project-doc-anchor" aria-hidden="true"></span>Installare e usare i plugin {#安装与使用插件}

Ambito: anteprima di sviluppo dei plugin 1.0. Verifica prima di usare una versione che includa il Laboratorio. Per lo stato attuale, consulta la [pagina iniziale del Laboratorio](/it/workshop/). Al primo utilizzo, ti consigliamo di usare un’opera di prova separata e di esportare prima un [backup completo](/it/guides/backup-restore) delle opere importanti.

## <span id="open-workshop-and-try-the-examples" class="project-doc-anchor" aria-hidden="true"></span><span id="apri-il-laboratorio-e-provalo" class="project-doc-anchor" aria-hidden="true"></span>Apri il Laboratorio e provalo {#打开工坊并体验}

1. Apri `workshop` aggiungendolo dopo il percorso dell’app nell’indirizzo attuale di StoryForge. Ad esempio, se l’app locale è all’indirizzo `http://localhost:5173/storyforge/`, il Laboratorio è all’indirizzo `http://localhost:5173/storyforge/workshop`. Mantieni il tuo dominio, la tua porta e il percorso della tua app, senza copiare l’indirizzo di qualcun altro.
2. Fai clic su **Attiva l’anteprima per sviluppatori del Laboratorio**. In seguito potrai accedere al Laboratorio dalla pagina iniziale.
3. In **Scopri i plugin**, seleziona **Crea un’opera di esempio** o **Crea un mondo di esempio**, leggi il messaggio di conferma e procedi con la creazione. Verranno creati contenuti di prova separati e installato un plugin di riferimento, senza chiamare l’IA.
4. Nell’opera prova «Appunti di scrittura»; nel mondo prova «Banco di lavoro per la storia del mondo». Salva una voce, aggiorna la pagina per verificare che sia ancora presente, poi prova a disattivare il plugin.

**Risultato atteso**: la nota viene salvata con l’opera corrente. L’area di lavoro della storia mostra la cronologia e il servizio di calendario ne fornisce il formato delle date. Dopo la disattivazione del plugin della storia, i contenuti già inseriti nella storia ufficiale restano consultabili nel pannello ufficiale.

## <span id="install-a-plugin" class="project-doc-anchor" aria-hidden="true"></span><span id="installare-un-plugin" class="project-doc-anchor" aria-hidden="true"></span>Installare un plugin {#安装一个插件}

### <span id="download-from-a-catalog" class="project-doc-anchor" aria-hidden="true"></span><span id="scarica-dal-catalogo" class="project-doc-anchor" aria-hidden="true"></span>Scarica dal catalogo {#从目录下载}

1. In **Scopri i plugin**, cerca il nome del plugin e consulta le informazioni sull’autore, lo scopo, l’ambito e le dipendenze.
2. Fai clic su **Scarica e installa**. Verranno scaricate anche le dipendenze nelle versioni esatte indicate nel catalogo. Il codice non è ancora attivo.
3. Vai a **Installati**. In alto seleziona lo spazio di lavoro e, secondo l’ambito del plugin, **Opera corrente** o **Mondo corrente**.
4. Fai clic su **Attiva**, leggi l’avviso relativo all’affidabilità e poi fai clic su **Considera attendibile e attiva**.
5. Apri il **Banco di lavoro dei plugin** oppure vai alla pagina **Storia del mondo** o **Sviluppo della storia** che il plugin sostituisce.

### <span id="install-a-shared-file" class="project-doc-anchor" aria-hidden="true"></span><span id="installare-da-un-file-che-ti-ha-inviato-qualcun-altro" class="project-doc-anchor" aria-hidden="true"></span>Installare da un file che ti ha inviato qualcun altro {#从别人发来的文件安装}

Scarica il file `.sfplugin` originale fornito dall’autore e fai clic su **Installa da file** nel Laboratorio. Non estrarlo per poi trascinarlo nel Laboratorio e non usare un archivio ZIP del codice sorgente o un pacchetto di risorse di sviluppo come pacchetto del plugin. Se ci sono dipendenze, procurati e installa prima le versioni esatte indicate dall’autore, poi segui i passaggi qui sopra per attivare il plugin.

### <span id="read-a-community-catalog" class="project-doc-anchor" aria-hidden="true"></span><span id="aggiungi-una-directory-della-comunita" class="project-doc-anchor" aria-hidden="true"></span>Aggiungi una directory della comunità {#添加社区目录}

In **Scopri plugin**, inserisci l’indirizzo HTTPS del file JSON fornito dall’autore nel campo dell’indirizzo del catalogo della community, poi fai clic su **Carica catalogo**. È l’indirizzo del file del catalogo, non quello della pagina iniziale del progetto, della pagina di visualizzazione di un file su GitHub o di una pagina di download. Caricare il catalogo non equivale a installare un plugin, tanto meno a considerarlo attendibile o ad attivarlo.

## <span id="update-disable-and-uninstall" class="project-doc-anchor" aria-hidden="true"></span><span id="aggiornamenti-e-disattivazione" class="project-doc-anchor" aria-hidden="true"></span>Aggiornamenti e disattivazione {#更新与停用}

- **Disattiva**: in «Installati», disattiva il plugin per l’opera o il mondo corrente. L’operazione non elimina alcun record e non ha effetti automatici sulle altre opere.
- **Aggiorna**: esegui prima una copia di sicurezza, disattiva i plugin che dipendono da questo e poi disattiva il plugin stesso. Dopo aver installato il nuovo pacchetto, fai clic su **Passa a questa versione**. Una volta completata la migrazione, riattiva i plugin nell’ordine delle dipendenze. Non sovrascrivere i file che l’autore ha già pubblicato per la stessa versione.
- **Disinstalla**: rimuovi dal browser il pacchetto installato senza eliminare i dati di creazione. Se il pacchetto è ancora attivo in altre opere, disattivalo nei rispettivi ambiti e poi riprova a disinstallarlo.
- **Ripristina**: consulta le generazioni precedenti dei dati in «Ripristino dati e registro delle operazioni». Se ti serve un pacchetto precedente, installa la versione corrispondente. Il ripristino conserva le modifiche più recenti apportate prima del ripristino. Per i dettagli, consulta [Risoluzione dei problemi e ripristino](/it/workshop/troubleshooting).

## <span id="saving-and-moving-devices" class="project-doc-anchor" aria-hidden="true"></span><span id="salvare-e-cambiare-dispositivo" class="project-doc-anchor" aria-hidden="true"></span>Salvare e cambiare dispositivo {#保存和换设备}

I pacchetti dei plugin sono salvati nel database locale associato all’indirizzo attuale nel browser. Ogni opera o mondo salva le proprie impostazioni di attivazione e i propri record. Cambiare browser, porta o indirizzo del sito non comporta la migrazione automatica di questi dati.

Un backup completo dell’opera conserva i dati dei plugin e i contratti di versione, ma **non include i pacchetti eseguibili dei plugin**. Quando cambi dispositivo, conserva il backup e i pacchetti di installazione originali. Dopo l’importazione, i plugin sono disattivati per impostazione predefinita: reinstalla le versioni corrispondenti e conferma che le consideri attendibili. Le precedenti proposte dell’IA e i risultati degli strumenti vengono conservati in sola lettura. Le vecchie attività esterne non riprendono automaticamente.

## <span id="ai-and-external-tools" class="project-doc-anchor" aria-hidden="true"></span><span id="usare-l-ia-o-strumenti-esterni" class="project-doc-anchor" aria-hidden="true"></span>Usare l’IA o strumenti esterni {#使用-ai-或外部工具}

Per le normali note e cronologie non occorre configurare un modello. Per usare un plugin di IA, configura un modello, avvia esplicitamente il plugin nel pannello host, poi esamina e modifica le proposte prima di confermare il salvataggio. Le proposte non confermate non costituiscono contenuto ufficiale. I costi dipendono dal servizio del modello.

Gli strumenti MCP mostrano la destinazione, i parametri e la schermata di conferma. Potrebbe essere necessario avviare o autenticare separatamente i servizi esterni. Non inserire i token dell’host nei manifesti dei plugin o nei backup. Le funzionalità dichiarate come interrogazioni di rete inviano le richieste ai siti web corrispondenti: leggi prima le indicazioni dell’autore. In caso di errore, non continuare a fare clic alla cieca su «Riprova»; consulta i [passaggi per la risoluzione dei problemi](/it/workshop/troubleshooting).
