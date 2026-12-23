<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="install-and-launch" class="project-doc-anchor" aria-hidden="true"></span><span id="installazione-e-avvio" class="project-doc-anchor" aria-hidden="true"></span>Installazione e avvio {#安装与启动}

## <span id="cambiare-la-lingua-dell-applicazione" class="project-doc-anchor" aria-hidden="true"></span>Cambiare la lingua dell’applicazione {#切换应用语言}

Il ramo main attuale offre 简体中文, English, Français, Deutsch, Italiano ed Español. Scegli la lingua in fondo alla barra laterale iniziale o in Impostazioni generali → Lingua → Lingua dell’applicazione. Su mobile, apri prima il menu iniziale. Controlla pulsanti e messaggi aggiornati; la scelta resta dopo il ricaricamento. Al primo accesso viene usata la lingua del browser, oppure l’inglese se non supportata.

![Italiano selezionato come lingua dell’applicazione nelle impostazioni](/images/tutorials/it/settings/language-settings.png)

Il cambio non traduce manoscritti, titoli, modelli personalizzati o risposte già ricevute. Un’attività suddivisa in corso mantiene la lingua fissata all’avvio. Per usare una nuova lingua, gestisci prima l’attività originale, poi avviane esplicitamente una nuova. I giochi inclusi e le loro pagine dedicate mantengono le proprie lingue. Il menu superiore della guida offre tutte e sei le versioni.

## <span id="versione-del-database-incompatibile-all-avvio" class="project-doc-anchor" aria-hidden="true"></span>Versione del database incompatibile all’avvio {#启动时提示数据库版本不兼容}

Conserva l’errore e l’ambiente originale. Non svuotare il database, eliminare i dati o cambiare continuamente porta. Se i dati provengono da una versione più recente, usa una versione compatibile all’indirizzo o nella cartella utente originale; conserva le copie di backup originali. Dopo la correzione, ricarica dalla pagina di errore. Se fallisce ancora, segnala versione e diagnostica. La correzione limita la versione di apertura senza aggiungere migrazioni; vedi [compatibilità](/it/updates/compatibility).

## <span id="collegare-un-agente-locale-dopo-l-avvio-dal-codice-sorgente" class="project-doc-anchor" aria-hidden="true"></span>Collegare un agente locale dopo l’avvio dal codice sorgente {#源码启动后连接本地agent}

Il ramo principale integra ora StoryForge MCP. Dopo l’avvio, apri «Impostazioni generali → StoryForge MCP», scegli l’ambito e copia la configurazione del client. Mantieni online la finestra di autorizzazione. La sola connessione non avvia attività del modello. Segui la [guida pratica a MCP](/it/guides/local-agent-mcp) e consulta le [note sulla compatibilità](/it/updates/compatibility) per sapere quali funzioni include il pacchetto della versione pubblicata.

## <span id="choose-a-run-method-before-downloading" class="project-doc-anchor" aria-hidden="true"></span><span id="scegli-una-modalita-di-esecuzione-prima-di-scaricare" class="project-doc-anchor" aria-hidden="true"></span>Scegli una modalità di esecuzione prima di scaricare {#下载前先选一种运行方式}

- **Vuoi solo usare l’applicazione:** Scegli il programma di installazione o lo ZIP portatile adatto al tuo dispositivo. Estrai completamente il pacchetto portatile, poi esegui il file di avvio al suo interno. Non eseguire i comandi di installazione da sorgente.
- **Vuoi mantenere l’app aggiornata con Git o svilupparla:** Segui la procedura da codice sorgente qui sotto e assicurati di avere Node.js 24. Anche lo ZIP `Source code` contiene codice sorgente: non è un pacchetto portatile con un ambiente di esecuzione incluso.
- **Vuoi solo vedere l’interfaccia:** Usa la pagina dimostrativa qui sotto. Prima di iniziare a creare sul serio, verifica le funzionalità disponibili e dove vengono salvati i dati.

Dopo aver scaricato il file dalla pagina ufficiale di rilascio, usa `SHA256SUMS.txt` per verificarne il nome e la somma di controllo. Su Windows puoi usare `Get-FileHash "file-scaricato" -Algorithm SHA256`; su macOS usa `shasum -a 256 "file-scaricato"`; su Linux usa `sha256sum "file-scaricato"`. Confronta solo file con lo stesso nome. Se le somme di controllo non coincidono, conserva traccia del download e verifica nuovamente la fonte. Non proseguire con l’installazione.

**Avvio della versione portatile.** Estrai l’intero archivio e apri `README.it.txt` nella cartella principale. I pacchetti in sei lingue includono anche `README.txt` (cinese), `README.en.txt`, `README.fr.txt`, `README.de.txt` e `README.es.txt`. Segui le istruzioni nella tua lingua e lascia aperta la finestra del server. Se vedi solo un errore di caricamento, consulta la [risoluzione dei problemi](/it/guides/troubleshooting).

## <span id="update-an-existing-git-checkout" class="project-doc-anchor" aria-hidden="true"></span><span id="come-aggiornare-il-codice-sorgente-gia-presente-in-git" class="project-doc-anchor" aria-hidden="true"></span>Come aggiornare il codice sorgente già presente in Git {#已有-git-源码怎样更新}

Salva prima la tua opera ed esporta una copia di sicurezza completa, poi esegui `git status --short --branch` nella directory del codice sorgente. Se hai modifiche locali o rami che hai creato, conservali e chiedi all’agente locale di verificare le differenze, senza sovrascriverli. Se l’albero di lavoro è pulito e segue il ramo remoto corretto, esegui prima `git fetch --all --prune`, poi aggiorna con `git pull --ff-only`. Se l’avanzamento rapido viene rifiutato, fermati e controlla le differenze tra i rami; non usare un reset o un push forzato per eliminare l’avviso. Se le dipendenze sono cambiate, esegui `npm ci`, poi riavvia l’applicazione allo stesso indirizzo.

Conserva i dati dell’app anche quando esegui l’aggiornamento con il pacchetto di installazione. Quando passi dal browser all’app client, esporta prima le opere e poi importale. Usare lo stesso account non le trasferisce automaticamente.


## <span id="email-login-in-new-clients" class="project-doc-anchor" aria-hidden="true"></span><span id="accesso-tramite-email-nel-nuovo-client" class="project-doc-anchor" aria-hidden="true"></span>Accesso tramite email nel nuovo client {#新版客户端邮箱登录}

Al primo utilizzo della nuova versione del codice sorgente o di un pacchetto di installazione che include questa funzionalità, devi accedere con un codice di verifica inviato via email. Puoi usare un account della community già esistente; la prima verifica di un nuovo indirizzo email completa la registrazione. I download e la clonazione tramite Git restano pubblici e i pacchetti di installazione precedenti non cambiano.

1. Apri l’app, inserisci il tuo indirizzo email e fai clic su «Invia codice di verifica».
2. Nella stessa pagina, inserisci il codice dell’email più recente e fai clic su «Verifica e accedi». Se non ricevi l’email, controlla la cartella spam e attendi la fine del conto alla rovescia prima di richiedere un nuovo invio.
3. L’accesso rimane attivo su questo dispositivo e puoi continuare a creare offline. Dovrai ripetere la verifica dopo un lungo periodo offline, se esci dall’account o se la sessione del tuo account viene revocata.

In Impostazioni, «Account StoryForge» consente di cambiare account e di disconnettersi. L’account non sincronizza automaticamente le opere locali con altri dispositivi e il cambio di account non isola né cancella le opere già presenti su questo dispositivo. Se condividi il dispositivo, usa account separati del sistema operativo. Se l’accesso non riesce, seleziona «Apri prima le opere locali esistenti» per accedere all’area di lavoro esistente e continuare a salvare ed esportare. Non cancellare i dati dell’app per risolvere problemi di accesso.


## <span id="condividere-l-accesso-locale-tra-porte-del-codice-sorgente-e-desktop" class="project-doc-anchor" aria-hidden="true"></span>Condividere l’accesso locale tra porte del codice sorgente e desktop {#源码多端口与桌面共用本机登录}

Il servizio del codice sorgente, il pacchetto portatile e il servizio locale desktop che incorporano questa correzione principale possono condividere la cache dell'account dell'**utente del SO attuale**. Le autenticazioni esistenti vengono ripristinate dopo un normale riavvio del servizio; il cambio di ramo o di porta non richiede una nuova autenticazione. Le pagine web ospitate normali e Android utilizzano ancora l'archiviazione di accesso originale.

- La condivisione dell'account non implica la condivisione dei lavori: le librerie dei lavori e le impostazioni del modello su indirizzi e porta del browser diversi rimangono indipendenti. Esportare prima di migrare; non fare affidamento sul cambio della porta per recuperare i lavori.
- L'uscita salva lo stato di uscita; le finestre vecchie non possono ripristinare le credenziali già uscite; le altre finestre aggiornano l'identità quando tornano in primo piano. Per i computer condivisi, usare utenti di sistema separati.
- Il pulsante "Invia codice" nella pagina di accesso mostra indicazioni di invio in corso, raffreddamento e validità fornite dal servizio. Dopo l'aggiornamento della stessa scheda, è possibile continuare a inserire il codice della richiesta originale; il codice stesso non viene salvato. La velocità di arrivo delle email dipende ancora dal servizio email effettivo.
- Quando la scrittura della cache dell'account non riesce, l'errore viene mantenuto. Prima verificare lo stato dello storage locale; non eliminare i lavori o richiedere ripetutamente il codice di verifica per la risoluzione dei problemi.

Vedi le PR [#939](https://github.com/yuanbw2025/storyforge/pull/939), [#940](https://github.com/yuanbw2025/storyforge/pull/940) e [#956](https://github.com/yuanbw2025/storyforge/pull/956) per l'implementazione e le successive correzioni di ripristino.

## <span id="current-stable-version-v4-0-12" class="project-doc-anchor" aria-hidden="true"></span><span id="versione-stabile-attuale-v4-0-12" class="project-doc-anchor" aria-hidden="true"></span>Versione stabile attuale: v4.0.12 {#当前稳定版-v4-0-12}

Scarica la [v4.0.12](https://github.com/yuanbw2025/storyforge/releases/tag/v4.0.12) e verificala con `SHA256SUMS.txt`. Su Arch x86_64 usa `sudo pacman -U StoryForge-4.0.12-arch-x64.pkg.tar.zst`; sulle altre distribuzioni Linux puoi usare lo ZIP portatile. Prima di aggiornare, salva le modifiche ed esporta un backup completo. Conserva la directory utente quando sostituisci l’applicazione. Per i dettagli, consulta la pagina [Compatibilità tra versioni](/it/updates/compatibility).

<details>
<summary>Prime istruzioni di installazione (archivio)</summary>

## <span id="november-21-released-v4-0-8-and-arch-desktop-package" class="project-doc-anchor" aria-hidden="true"></span><span id="_21-novembre-versione-stabile-v4-0-8-e-pacchetto-desktop-per-arch" class="project-doc-anchor" aria-hidden="true"></span>21 novembre: versione stabile v4.0.8 e pacchetto desktop per Arch {#_11月21日-正式-v4-0-8-与-arch-桌面包}

[v4.0.8](https://github.com/yuanbw2025/storyforge/releases/tag/v4.0.8) è stata rilasciata ufficialmente e aggiunge il pacchetto desktop `StoryForge-4.0.8-arch-x64.pkg.tar.zst` per Arch Linux x86_64. Dopo aver scaricato e verificato `SHA256SUMS.txt`, esegui `sudo pacman -U StoryForge-4.0.8-arch-x64.pkg.tar.zst` su Arch e conferma l’installazione quando il sistema lo chiede. Sulle altre distribuzioni Linux puoi continuare a usare lo ZIP portatile. Il launcher e l’icona inclusi nel pacchetto, così come il download degli aggiornamenti dall’app, restano accessibili dai punti di accesso esistenti. Poiché si tratta della prima versione per Arch, non ci sono ancora conclusioni sull’aggiornamento sopra una versione precedente. Non tutte le configurazioni Wayland o GPU sono state convalidate.

La versione per Windows, le due versioni per Mac, quella per Android e i pacchetti portatili per tutte e quattro le piattaforme si trovano sulla stessa pagina ufficiale. Prima di aggiornare, salva il lavoro ed esporta un backup completo, quindi installa la nuova versione sopra quella esistente e conserva la cartella utente. v4.0.9 è ancora una bozza; le prossime funzionalità del client, come il monitoraggio dei riscontri, sono in attesa del rilascio ufficiale. Per le date e il codice sorgente fissato, consulta le [note di compatibilità](/it/updates/compatibility).

## <span id="november-19-mainline-startup-and-arch-preparation" class="project-doc-anchor" aria-hidden="true"></span><span id="_19-novembre-comportamento-dell-installazione-dal-ramo-principale-e-preparazione-per-arch" class="project-doc-anchor" aria-hidden="true"></span>19 novembre: comportamento dell’installazione dal ramo principale e preparazione per Arch {#_11月19日-主干安装行为与-arch-准备}

Nel ramo principale, l’accordo con l’utente si trova in fondo alle Impostazioni, è compresso per impostazione predefinita ed è consultabile offline. Al primo avvio non è più obbligatorio spuntare una casella, e consultare l’accordo non attiva automaticamente l’invio di segnalazioni. Le schede dei temi e i titoli delle Impostazioni sono più compatti. La procedura di primo avvio della versione v4.0.7 già pubblicata rimane quella prevista da quella versione. In base a #467/#468.

Il pacchetto desktop `.pkg.tar.zst` per Arch Linux x86_64 e la verifica dell’installazione e degli aggiornamenti con pacman sono in preparazione per la v4.0.8. Il pacchetto non è ancora stato rilasciato ufficialmente; per la v4.0.7 su Linux, continua a scegliere lo ZIP portatile. Non dedurre dalle bozze di rilascio quali pacchetti siano scaricabili. Consulta [Compatibilità delle versioni](/it/updates/compatibility). Riferimento: #476.


</details>

Dalla [pagina di download dell’ultima versione](https://github.com/yuanbw2025/storyforge/releases/latest), scegli un pacchetto di installazione del client o un file ZIP portatile. Su Windows e Mac puoi installare il client desktop. Su Android usa l’APK. Per Arch x86_64 è disponibile un pacchetto desktop; per le altre distribuzioni Linux usa il file ZIP portatile. Il pacchetto portatile include l’ambiente di esecuzione e le risorse multimediali integrate, quindi non serve installare prima un ambiente di sviluppo.

## <span id="windows-android-clients-in-development" class="project-doc-anchor" aria-hidden="true"></span>Client per Windows, macOS e Android {#开发中的-windows-android-客户端}

La versione [v4.0.12](https://github.com/yuanbw2025/storyforge/releases/tag/v4.0.12) è stata rilasciata ufficialmente e include programmi di installazione per desktop, un pacchetto desktop per Arch, un APK per Android e ZIP portatili per quattro piattaforme. Il rilascio per iOS è rimandato per questa versione. Prima di aggiornare, salva le modifiche ed esporta un backup completo. Per i dettagli, consulta [Compatibilità delle versioni](/it/updates/compatibility).

| Dispositivo | File da scaricare | Installazione |
|---|---|---|
| Windows x64 | `StoryForge-4.0.12-windows-x64-setup.exe` | Esegui il programma di installazione |
| Mac con chip della serie M | `StoryForge-4.0.12-macos-arm64.dmg` | Trascina StoryForge in «Applicazioni» |
| Mac con chip Intel | `StoryForge-4.0.12-macos-x64.dmg` | Trascina StoryForge in «Applicazioni» |
| Android | `StoryForge-4.0.12-android.apk` | Consenti l’installazione di app da questa fonte di download, quindi conferma l’installazione |

Il programma di installazione per Windows non dispone ancora di un certificato dell’editore. La versione per macOS è firmata localmente e non è ancora stata autenticata da Apple. Il sistema potrebbe chiederti di autorizzarne esplicitamente l’apertura. Verifica prima la fonte ufficiale di distribuzione e la somma di controllo. Non disattivare le protezioni di sicurezza a livello di sistema.

L’accordo con l’utente si trova in fondo alle Impostazioni. Espandilo per leggerlo offline. Consultarlo non attiva automaticamente l’invio di segnalazioni. Per segnalare un bug o suggerire una funzionalità, vai a «Impostazioni generali → Problemi e suggerimenti».

Il client verifica la disponibilità di aggiornamenti dopo l’avvio. Nelle Impostazioni trovi anche «Verifica aggiornamenti», «Scarica aggiornamento» e «Installa aggiornamento». Salva le modifiche e termina le attività di generazione prima di installare. Su Windows, esegui il programma di installazione. Su Android, conferma l’installazione quando richiesto dal sistema. Su macOS, apri il DMG scaricato e verificato, poi sostituisci la vecchia versione nella cartella Applicazioni. Se la verifica o il download non riescono, puoi continuare a usare la versione corrente.

La prima volta che passi dal browser all’app, esporta prima il JSON completo, poi importalo esplicitamente nell’app. Il browser e l’app salvano le opere separatamente e i dispositivi non si sincronizzano automaticamente. Prima di aggiornare, conserva una copia di backup e installa l’aggiornamento direttamente sulla versione esistente, senza disinstallare l’app né cancellarne i dati. Su Android, i servizi dei modelli devono usare HTTPS e non è possibile usare l’accesso a Codex locale del computer o i backup in cartelle. Durante le generazioni prolungate, tieni l’app in primo piano. Al layout per dispositivi mobili e alla funzione di esportazione dedicata continuano ad applicarsi le attuali limitazioni di compatibilità.

## <span id="portable-packages-no-node-js-installation" class="project-doc-anchor" aria-hidden="true"></span><span id="pacchetto-portatile-non-e-necessario-installare-node-js" class="project-doc-anchor" aria-hidden="true"></span>Pacchetto portatile: non è necessario installare Node.js {#便携包-无需安装-node-js}

| Computer | ZIP da scegliere | File di avvio dopo l’estrazione |
|---|---|---|
| Windows a 64 bit | `StoryForge-vX.Y.Z-windows-x64.zip` | Fai doppio clic su `Start-StoryForge.cmd` |
| Mac con chip della serie M | `StoryForge-vX.Y.Z-macos-arm64.zip` | Fai doppio clic su `Start-StoryForge.command` |
| Mac con chip Intel | `StoryForge-vX.Y.Z-macos-x64.zip` | Fai doppio clic su `Start-StoryForge.command` |
| Linux x64 | `StoryForge-vX.Y.Z-linux-x64.zip` | Esegui `bash Start-StoryForge.sh` nella cartella estratta |

1. Scarica lo ZIP adatto al tuo computer ed **estrai prima l’intera cartella**. Non avviare l’applicazione direttamente dall’archivio.
2. Apri il file di avvio corrispondente. Il pacchetto include già Node.js e l’interfaccia compilata: non serve eseguire `npm install`.
3. Il browser aprirà `http://localhost:1111/storyforge/`. Se non si apre automaticamente, visita manualmente questo indirizzo.
4. Lascia in esecuzione la finestra di avvio durante l’uso; premi `Ctrl+C` per uscire. Se la porta è occupata, arresta prima il vecchio servizio. Il programma non cambia porta automaticamente.

Se macOS impedisce l’avvio con un doppio clic, esegui `bash Start-StoryForge.command` in un terminale aperto nella cartella estratta. Su macOS o Linux, se lo strumento di estrazione non ha mantenuto i permessi di esecuzione, esegui prima `chmod +x runtime/node`. Il pacchetto portatile non è un programma di installazione di sistema firmato.

Dalla pagina iniziale puoi provare le opere integrate, come «Porto della nebbia: le campane della marea perduta», senza usare un’API per i modelli. Per creare con l’IA, [configura il tuo servizio di modelli](/it/getting-started/model-config). Il pacchetto locale include un proxy con la stessa origine per i fornitori di modelli. Per collegare un abbonamento Codex devi comunque installare separatamente Codex CLI e accedervi. La distribuzione in pacchetto non cambia il grado di maturità del prodotto: le funzionalità in anteprima restano contrassegnate come tali.

Il file `SHA256SUMS.txt` nella pagina del rilascio consente di verificare l’integrità dello ZIP scaricato. Nel pacchetto, `release.json` indica la versione, il commit del codice sorgente, la piattaforma e la somma di controllo di Node.js.

## <span id="developers-or-other-architectures-run-the-source" class="project-doc-anchor" aria-hidden="true"></span><span id="per-sviluppatori-o-altre-architetture-usare-il-codice-sorgente" class="project-doc-anchor" aria-hidden="true"></span>Per sviluppatori o altre architetture: usare il codice sorgente {#开发者或其他架构-使用源码}

L'attuale trunk utilizza **Node.js 24.15.0 o una versione di patch 24.x successiva** e npm. In primo luogo, esegui `node --version` per verificare; soddisfare la versione principale "24" ma con una patch obsoleta potrebbe non soddisfare i requisiti delle dipendenze di build. Dopo aver aggiornato Node, riapri il terminale ed esegui `npm ci` nella directory del sorgente:

```bash
git clone -c core.longpaths=true https://github.com/yuanbw2025/storyforge.git
cd storyforge
npm ci
npm run dev
```

Su Windows, usa Git for Windows e scegli un percorso più breve per la directory. Il comando di clonazione indicato sopra abilita i percorsi lunghi per questo repository prima del checkout. Se compare `Filename too long` o si verifica un errore fatale durante il checkout, fermati e non eseguire npm. Conserva la directory incompleta e le modifiche locali al suo interno, quindi clona il repository in una nuova directory per evitare di sovrascrivere i file. Ora `npm run dev` si rifiuta di avviare Vite se mancano file sorgente o di configurazione essenziali; questo controllo non garantisce che tutti i file siano integri. Consulta la [documentazione sulla configurazione della clonazione con Git](https://git-scm.com/docs/git-clone#Documentation/git-clone.txt--ckeyvalue).

Anche senza Git puoi scaricare [l’ultimo ZIP del codice sorgente di main](https://github.com/yuanbw2025/storyforge/archive/refs/heads/main.zip), estrarlo ed eseguire gli stessi comandi `npm ci` e `npm run dev`. Per ottenere una versione specifica del codice sorgente, usa `Source code (zip)` nella pagina delle versioni pubblicate.

L’indirizzo predefinito è anche in questo caso `http://localhost:1111/storyforge/`. Lo ZIP del codice sorgente non include le dipendenze: per installarle serve una connessione a Internet. È un file distinto dallo ZIP portatile indicato sopra.

## <span id="online-use-and-work-data" class="project-doc-anchor" aria-hidden="true"></span><span id="versione-online-e-dati-delle-opere" class="project-doc-anchor" aria-hidden="true"></span>Versione online e dati delle opere {#在线版与作品数据}

L’[applicazione online](https://yuanbw.vercel.app/storyforge/) conserva attualmente una copia precedente. Prima di aggiornare, consulta la [compatibilità delle versioni](/it/updates/compatibility) per conoscere le build verificate e i limiti del trasferimento dei dati ancora da verificare. La [pagina dimostrativa del progetto sul sito ufficiale](https://storyforge-lab.com/storyforge/) ha l’IA e i servizi esterni disattivati. È utile per dare una prima occhiata all’interfaccia, ma non può sostituire la versione locale completa.

Prima di eseguire l’aggiornamento, esporta un [backup JSON completo](/it/guides/backup-restore) dalla versione precedente. Le tue opere sono salvate nel browser attuale. I dati precedenti restano disponibili nello stesso browser, allo stesso indirizzo `http://localhost:1111`. I dati non vengono trasferiti automaticamente tra la versione online e quella locale, né tra indirizzi, porte o browser diversi. Non cancellare i dati del sito per eseguire l’aggiornamento. L’esportazione del testo principale non sostituisce un backup completo.

Quando si legge da cartelle locali o vi si scrive, il supporto del browser per la File System Access API può influire sul funzionamento di alcune funzionalità. Passaggio successivo: [Inizia in cinque minuti](/it/getting-started/quick-start).
