---
title: Fai sviluppare plugin alla tua IA
lastVerified: 2026-10-09
---
<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="develop-with-your-ai" class="project-doc-anchor" aria-hidden="true"></span><span id="fai-sviluppare-plugin-alla-tua-ia" class="project-doc-anchor" aria-hidden="true"></span>Fai sviluppare plugin alla tua IA {#让自己的-ai-开发插件}

Tu descrivi l’esperienza che desideri e l’IA traduce i requisiti in codice, verifiche e pacchetti di installazione. Scegli prima un assistente di programmazione in grado di leggere e scrivere file locali ed eseguire comandi nel terminale. Se può soltanto chattare, chiedigli di fornire esplicitamente il codice sorgente e i comandi. L’esecuzione e la verifica finale spettano a te o a chi collabora con te.

## <span id="download-matching-rules" class="project-doc-anchor" aria-hidden="true"></span><span id="scaricare-lo-stesso-insieme-di-regole" class="project-doc-anchor" aria-hidden="true"></span>Scaricare lo stesso insieme di regole {#下载同一套规则}

- [Scarica il kit di sviluppo IA e lo Skill](/downloads/workshop/it/storyforge-plugin-author.zip)
- [Scarica le istruzioni generali di sviluppo](/downloads/workshop/it/developer-prompt.txt)
- [Visualizza la versione del kit e le impronte dei file](/downloads/workshop/it/developer-kit.json)

Il pacchetto di risorse contiene `SKILL.md`, le convenzioni tecniche, i tipi di interfaccia, sei guide pratiche, il codice sorgente del plugin di riferimento e una lista di controllo per la consegna. È un riferimento per lo sviluppo, non un file `.sfplugin`: non installarlo in StoryForge. Non include l’applicazione host completa né le dipendenze npm. Devi comunque completare i [passaggi per configurare l’ambiente di sviluppo e ottenere il codice](/it/workshop/develop).

## <span id="option-one-give-the-files-to-your-ai" class="project-doc-anchor" aria-hidden="true"></span><span id="metodo-1-affidare-il-compito-direttamente-all-ia" class="project-doc-anchor" aria-hidden="true"></span>Metodo 1: affidare il compito direttamente all’IA {#方法一-直接交给-ai}

Decomprimi il pacchetto di risorse e fornisci all’IA l’intera cartella `storyforge-plugin-author`. Apri `developer-prompt.txt`, aggiungi i tuoi requisiti e copia il prompt così completato nell’IA. Puoi anche copiare le istruzioni direttamente da «Sviluppo e pubblicazione» nel Laboratorio. **Se fornisci solo il prompt, senza le risorse o il repository corrispondente, l’IA potrebbe comunque sbagliare a dedurre le interfacce.**

Puoi descrivere ciò di cui hai bisogno così:

> Vorrei un plugin «Schede degli indizi» per l’opera corrente. Deve permettermi di creare, modificare ed eliminare schede, ciascuna con un nome, una descrizione e uno stato che indichi se l’indizio è stato risolto. Vorrei poter filtrare le schede per stato e ritrovarle dopo aver ricaricato la pagina. Per ora non collegarlo all’IA né a siti esterni e non fargli modificare automaticamente il testo del romanzo. Usa lo Skill di sviluppo di StoryForge e le interfacce nell’allegato e consegna il pacchetto di installazione, il codice sorgente, le istruzioni d’uso e i risultati delle prove pratiche.

Non devi specificare il database o il framework. È meglio chiarire in quale opera o mondo vuoi usare la funzione, che cosa vuoi vedere, che cosa deve succedere dopo un clic, quali contenuti vanno salvati, se servono l’IA o una connessione a Internet e quale risultato consideri sufficiente. Se hai dei dubbi, chiedi all’IA di spiegarti le opzioni.

## <span id="option-two-load-it-as-a-skill" class="project-doc-anchor" aria-hidden="true"></span><span id="metodo-2-usare-come-skill" class="project-doc-anchor" aria-hidden="true"></span>Metodo 2: usare come Skill {#方法二-用作-skill}

Se il tuo assistente di programmazione supporta `SKILL.md` in una cartella, segui la procedura di installazione delle competenze prevista dallo strumento per importare l’intera cartella estratta; non copiare un solo file. Usala come **storyforge-plugin-author**. Il supporto di una sintassi di invocazione come `$storyforge-plugin-author` dipende dallo strumento: non dare per scontato che tutte le IA funzionino allo stesso modo.

Se gli Skill non sono supportati, non è un problema: basta chiedere esplicitamente all’IA di leggere `SKILL.md` e il materiale correlato nella cartella. Questo Skill è destinato agli assistenti di programmazione esterni. Non è uno Skill creativo da installare in StoryForge e non ottiene automaticamente né l’accesso a un account di pubblicazione né i permessi di caricamento.

## <span id="expected-assistant-workflow" class="project-doc-anchor" aria-hidden="true"></span><span id="come-deve-lavorare-l-ia" class="project-doc-anchor" aria-hidden="true"></span>Come deve lavorare l’IA {#ai-应怎样工作}

1. Verificare l’API e l’SDK del pacchetto di documentazione rispetto alla versione di destinazione di StoryForge e confermare l’ambiente. Se emerge un’incompatibilità, segnalarla prima di procedere; non dare per scontato che «api=1» garantisca la compatibilità con tutte le versioni di anteprima.
2. Mettere in relazione le tue esigenze con le funzionalità disponibili pubblicamente e chiarire cosa si può fare, cosa richiede modifiche e cosa non è ancora supportato. Se non esiste un’interfaccia, proporre una funzionalità anziché modificare il codice sorgente privato dell’applicazione ospitante e spacciare il risultato per un plugin.
3. Scegliere l’esempio più simile, leggere solo il materiale pertinente e implementare il plugin in una directory dedicata.
4. Eseguire `check` e `pack`, quindi installare effettivamente il plugin e convalidare i dati in un’opera di prova separata. Se non si dispone di un browser o delle credenziali del modello, indicare con chiarezza cosa non è stato verificato.
5. Consegnare il pacchetto di installazione, il codice sorgente, il README, le informazioni su versione e dipendenze, le indicazioni su rete e costi e i verbali di accettazione. Se è necessario pubblicare, preparare il materiale secondo la [guida alla pubblicazione](/it/workshop/publish), quindi ottenere la tua autorizzazione esplicita prima di renderlo pubblico.

## <span id="recognize-a-finished-result" class="project-doc-anchor" aria-hidden="true"></span><span id="come-capire-se-e-davvero-finito" class="project-doc-anchor" aria-hidden="true"></span>Come capire se è davvero finito {#怎么判断它真的做完了}

Dovresti ricevere un file `.sfplugin` importabile, non soltanto frammenti di codice, schermate o un messaggio di «build riuscita». Dopo averlo installato seguendo le istruzioni, devi poter usare la funzionalità prevista. Salvataggio, aggiornamento della pagina, disattivazione e reinstallazione devono essere tutti verificati. Indica separatamente i risultati ottenuti usando modelli, una rete reale e servizi locali. Il superamento di una simulazione non significa che i servizi reali siano disponibili.

Per esempio, una volta completata la funzione «Schede degli indizi», dovresti poter creare due schede, modificarne lo stato, filtrarle e consultarle dopo aver ricaricato la pagina. Questo non significa che la funzione sappia già estrarre automaticamente indizi da un intero romanzo: per farlo occorre confermare separatamente l’ambito di lettura e il supporto dell’interfaccia IA.
