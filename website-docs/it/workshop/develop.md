---
title: Sviluppa il tuo primo plugin
lastVerified: 2026-10-09
---
<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="build-your-first-plugin" class="project-doc-anchor" aria-hidden="true"></span><span id="sviluppa-il-tuo-primo-plugin" class="project-doc-anchor" aria-hidden="true"></span>Sviluppa il tuo primo plugin {#开发第一个插件}

Obiettivo: crea una «Nota di revisione dei capitoli» autonoma che salvi l’elenco delle modifiche dell’opera corrente, così da poterlo consultare anche dopo un ricaricamento o una reinstallazione. Usa questo esempio per imparare l’intero processo di consegna, poi sostituiscilo con una qualsiasi delle tue esigenze supportate.

Versioni attuali: API 1 e SDK 0.1. Leggi prima la [panoramica delle funzionalità](/it/workshop/). Per tutti i campi e il ciclo di vita fanno fede il [contratto tecnico](https://github.com/yuanbw2025/storyforge/blob/main/docs/guides/PLUGIN-DEVELOPMENT.md) e il file locale `tools/plugin-sdk/index.d.ts`. L’SDK non è ancora stato pubblicato su npm; non eseguire `npm install @storyforge/plugin-sdk` aspettandoti di trovare un pacchetto ufficiale.

## <span id="_1-prepare-the-environment" class="project-doc-anchor" aria-hidden="true"></span><span id="_1-preparare-l-ambiente-di-sviluppo" class="project-doc-anchor" aria-hidden="true"></span>1 Preparare l’ambiente di sviluppo {#_1-准备开发环境}

Ti servono Git, Node.js 24 e npm, oltre a un editor di codice o a un’IA di programmazione in grado di modificare i file. Un’IA che può solo chattare e non può eseguire comandi può aiutarti a scrivere codice, ma non può creare il pacchetto né verificare l’installazione al posto tuo.

Recupera lo stato attuale del ramo principale in una nuova directory. In un repository esistente non sovrascrivere le modifiche non salvate e non forzare un cambio di ramo che le farebbe perdere:

```sh
git clone --branch main --single-branch https://github.com/yuanbw2025/storyforge.git storyforge-plugin-dev
cd storyforge-plugin-dev
npm ci
```

Qui viene clonato il ramo principale. Le funzionalità del Laboratorio sono ancora in anteprima per sviluppatori. Dopo aver recuperato il codice, annota il risultato di `git rev-parse HEAD` per mantenere allineati l’applicazione host, l’SDK e il pacchetto di documentazione. Non mescolare tipi e implementazioni di versioni diverse.

## <span id="_2-create-independent-source" class="project-doc-anchor" aria-hidden="true"></span><span id="_2-creare-la-propria-directory-del-codice-sorgente" class="project-doc-anchor" aria-hidden="true"></span>2 Creare la propria directory del codice sorgente {#_2-创建自己的源码目录}

Esegui dalla radice del repository StoryForge:

```sh
node tools/plugin-sdk/cli.mjs create ../chapter-checklist
```

La nuova directory non deve già esistere. Contiene `manifest.json`, `src/index.tsx` e `package.json` per lo sviluppo. La CLI userà i tipi e gli strumenti di compilazione già installati nel repository di StoryForge; l’esempio minimo non richiede di installare di nuovo le dipendenze nella directory del plugin. Il codice sorgente del plugin è conservato separatamente dal repository host e può avere un proprio repository Git.

## <span id="_3-change-identity-and-ui" class="project-doc-anchor" aria-hidden="true"></span><span id="_3-modificare-l-identita-e-l-interfaccia" class="project-doc-anchor" aria-hidden="true"></span>3 Modificare l’identità e l’interfaccia {#_3-修改身份和界面}

Apri il file `manifest.json` del nuovo plugin, **lascia invariati gli altri campi del modello** e modifica questi valori:

```json
{
  "id": "yourname.chapter-checklist",
  "version": "0.1.0",
  "name": "Promemoria per il controllo dei capitoli",
  "description": "Salva un elenco di controllo per la revisione dei capitoli dell’opera corrente",
  "author": "La tua firma",
  "license": "MIT"
}
```

Il frammento qui sopra mostra i campi da modificare, non il manifest completo. Sostituisci `yourname` con un tuo spazio dei nomi in lettere inglesi minuscole. Per `license`, scegli una licenza che hai diritto di usare e con cui sei disposto a pubblicare. Dopo la prima pubblicazione, mantieni invariato l’ID del plugin e cambia il numero di versione per gli aggiornamenti.

Cambia `views[0].title` in «Nota di verifica del capitolo». In `src/index.tsx`, modifica il titolo del pannello, la descrizione e il testo segnaposto. Mantieni la lettura, il salvataggio, i messaggi di errore e la gestione di `expectedRevision` del modello e completa prima una versione installabile. Il campo da salvare resta `text` nello schema `note`: non serve modificare la struttura dei dati per cambiare i testi.

**Effetto**: Nell’area di lavoro del plugin, l’utente vede il tuo titolo e un campo per inserire la lista di controllo, che salva nell’opera corrente. Il plugin non esamina né modifica automaticamente il testo dei capitoli. Per leggere altri contenuti definitivi, verifica prima se l’SDK mette a disposizione un’interfaccia apposita. Non consultare il database interno senza autorizzazione.

## <span id="_4-check-and-package" class="project-doc-anchor" aria-hidden="true"></span><span id="_4-verifica-e-creazione-del-pacchetto" class="project-doc-anchor" aria-hidden="true"></span>4 Verifica e creazione del pacchetto {#_4-检查与打包}

Torna alla radice del repository di StoryForge:

```sh
node tools/plugin-sdk/cli.mjs check ../chapter-checklist
node tools/plugin-sdk/cli.mjs pack ../chapter-checklist ../yourname.chapter-checklist-0.1.0.sfplugin
```

`check` verifica il manifesto, la tipizzazione rigorosa e il pacchetto finale; `pack` ripete i controlli e produce il pacchetto di installazione e la relativa somma di controllo SHA-256. Un esito positivo indica che i controlli statici sono stati superati; le interazioni e la correttezza dei dati devono ancora essere verificate nel passaggio successivo. Non comprimere manualmente i file TypeScript per poi cambiare l’estensione dell’archivio.

Il pacchetto contiene una factory JavaScript autonoma e le risorse, e condivide l’istanza di React dell’applicazione host. Importa solo tipi da `@storyforge/plugin-sdk`; non importare direttamente componenti, store, database o IA interna dell’host. Le importazioni da CDN in fase di esecuzione sono vietate. Colloca le risorse in `assets/` e accedi tramite `ctx.resources.url()`. Se serve una libreria di terze parti in puro JavaScript, installa la dipendenza nella directory del plugin, bloccane la versione e verifica che possa essere inclusa nel bundle ed eseguita nel browser. Durante l’installazione del plugin da parte dell’utente non vengono eseguiti né npm né Python.

## <span id="_5-verify-in-an-isolated-work" class="project-doc-anchor" aria-hidden="true"></span><span id="_5-installazione-e-collaudo-in-un-opera-indipendente" class="project-doc-anchor" aria-hidden="true"></span>5 Installazione e collaudo in un’opera indipendente {#_5-在独立作品安装验收}

Esegui `npm run dev -- --host 127.0.0.1` nel repository e apri il Laboratorio all’indirizzo mostrato nel terminale. Crea un’opera di prova in un nuovo profilo del browser dedicato ai test, senza usare il progetto reale a cui sta lavorando l’autore.

Segui la [guida all’installazione](/it/workshop/install) per importare il file `.sfplugin` generato, seleziona l’opera corrente e attiva il plugin. Verifica almeno quanto segue:

- Inserisci «Approfondire la motivazione nel capitolo 3», salva e aggiorna la pagina. Il contenuto è ancora presente e la voce non è visibile in un’altra opera.
- Disattiva e riattiva. Il contenuto è ancora presente. Disinstalla, reinstalla dal file originale e attiva. Il contenuto è leggibile.
- Esporta un backup completo e importalo in un ambiente di test separato. Verifica che sia disattivato per impostazione predefinita e che il contenuto sia leggibile dopo la reinstallazione.
- Se si apportano modifiche contemporaneamente in due schede, il salvataggio di una versione obsoleta deve segnalare un conflitto anziché sovrascrivere il contenuto senza avvisare.
- È possibile usarlo su uno schermo stretto; gli errori sono visibili; l’avvio sicuro consente di saltare il caricamento.

Dopo aver modificato il codice, incrementa la versione del pacchetto e ricrealo, quindi provalo passando esplicitamente alla nuova versione. Se modifichi lo schema, devi implementare e verificare una migrazione; non cancellare i dati del browser per aggirare un errore di aggiornamento. Registra ciò che ha effettivamente superato le prove, ciò che non le ha superate e ciò che non è stato verificato, quindi [pubblica](/it/workshop/publish).

## <span id="_6-extend-the-feature" class="project-doc-anchor" aria-hidden="true"></span><span id="_6-amplia-le-tue-funzionalita" class="project-doc-anchor" aria-hidden="true"></span>6 Amplia le tue funzionalità {#_6-扩展你的功能}

| Esigenza | Interfacce e regole |
| --- | --- |
| Dati propri e interfacce complesse | `ui` + `data`: il manifest dichiara viste e schemi; gli aggiornamenti includono la revisione letta |
| Cronologia del mondo o progressione della storia | `domain.history`, slot `history` o `story-timeline`; un solo sostituto per destinazione |
| Proposte strutturate dell’IA | `aiTasks` + `ai.propose`: solo il contesto registrato; l’autore avvia e conferma |
| Riuso di funzionalità tra plugin | `provides` o `consumes` + `services`: versioni esatte delle dipendenze e stesso record titolare |
| Voci del mondo e regole per il gioco di ruolo da tavolo | `worldSemantics` o `rulePacks`: adozione esplicita per le voci e congelamento alla pubblicazione per le regole |
| Servizi esterni | `network` o `connectors`: dichiarare le origini e gli strumenti e spiegare l’uso della rete, i costi e l’ambiente di esecuzione |

La versione del formato del manifesto, quella dell’SDK, quella del plug-in e quella dello schema dei record hanno funzioni diverse e non vanno confuse. I pacchetti sono limitati a 16 MiB compressi, 32 MiB decompressi e 256 file; i dati strutturati usano un sottoinsieme delimitato dello schema. Per le regole esatte e le firme delle interfacce, consulta all’occorrenza le convenzioni tecniche e i file dei tipi. Non lasciare che l’IA ipotizzi metodi inesistenti.
