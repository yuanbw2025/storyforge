---
search: false
---
<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->

> Versione storica: qui è conservato il testo originale del 4 ottobre 2026. Per lo stato attuale, consulta [l’ultima verifica](/it/updates/development-status).

# <span id="pending-development-and-branch-review" class="project-doc-anchor" aria-hidden="true"></span><span id="registro-di-sviluppo-in-attesa-di-merge-e-verifica-dei-branch" class="project-doc-anchor" aria-hidden="true"></span>Registro di sviluppo in attesa di merge e verifica dei branch {#待合并开发记录与分支核对}

> Istantanea di verifica: 2026-10-04 · ramo remoto main `dd253f85`. Questa pagina raccoglie evidenze dello sviluppo. Non è un elenco delle funzionalità rilasciate e non garantisce che tutte le alternative precedenti vengano integrate.

Dopo il merge della PR #100, sono stati ricontrollati tutti gli 86 branch locali. Escludendo il branch usato per questa manutenzione della base di conoscenza, le punte di 67 branch sono già antenate del branch principale, mentre 18 branch contengono ancora commit assenti dal branch principale. Nella tabella seguente, per «commit solo locali» si intendono i commit non contenuti in alcun branch recuperato da origin. Rebase, cherry-pick e merge possono tutti produrre voci con contenuti sovrapposti ma SHA diversi. I numeri non indicano quante funzionalità mancano. Nell’ambito di questa attività non sono stati inviati al repository remoto né integrati altri branch di sviluppo.

La [PR #100](https://github.com/yuanbw2025/storyforge/pull/100) è stata integrata nel ramo principale il 4 ottobre. I commit di punta del ramo di punta del progetto e del ramo render-cost sono ora nel ramo principale; sono state inoltre distribuite patch equivalenti a quelle di diversi rami di revisione precedenti. Le funzionalità corrispondenti sono ora documentate nella [guida alle avventure testuali](/it/features/interactive/text-adventure) e nel [registro delle modifiche](/it/updates/changelog). L’Arcipelago delle campane di marea resta una demo locale non pubblicata, non un’opera ufficiale distribuita con l’applicazione.

| Branch locale | Commit fuori dal ramo principale | Commit solo in locale | Contenuto ed esito della valutazione |
| --- | ---: | ---: | --- |
| `codex/backup-text-open-world-before-main-sync-20260906-3f38495f` | 45 | 45 | Backup del vecchio mondo aperto; 43 patch sono equivalenti a quelle del ramo principale. Verificare singolarmente le restanti, senza ripetere il merge. |
| `codex/backup-text-open-world-pre-main-rebase-20260906` | 38 | 38 | Backup del vecchio mondo aperto precedente al rebase; ha lo stesso head del branch omonimo dell’architettura di prodotto. Non dedurre l’assenza di funzionalità dai soli vecchi SHA. |
| `feat/application-dossier` | 1 | 1 | Riutilizzo delle risorse multimediali del mondo congelato nell’AVG; è lo stesso commit di fix/avg-production-world-media-reuse. Resta da verificare se un’implementazione successiva lo abbia già sostituito. |
| `feat/builtin-3d-adventure` | 9 | 9 | Opere integrate «Tracce di marea: l’ultima lampada» e «Afelio: il settimo molo», più una breve storia di salvataggio, con salvataggi separati e controlli di visualizzazione; i commit locali non sono stati inviati al remoto. |
| `feat/game-product-production-lanes` | 4 | 4 | Ciclo di vita del prodotto di gioco, ripartizione delle responsabilità di produzione e regole di instradamento per la base di conoscenza del piano generale; 4 commit di documentazione non sono ancora stati inviati al remoto. |
| `feat/independent-creation-integration` | 2 | 2 | Solo commit di merge esclusivi di questo branch; nessuna differenza nei file rispetto alla base di merge, quindi non vanno considerati nuove funzionalità. |
| `feat/mist-harbor-builtin` | 1 | 1 | Effetti sonori, colonna sonora e testi da registrare per l’AVG di Porto della Nebbia; il branch locale ha 1 commit in più rispetto a quello remoto. |
| `feat/public-product-presentation` | 53 | 53 | Vecchio branch di produzione del mondo aperto; 45 patch sono equivalenti a quelle del ramo principale. Le restanti riguardano le fonti, le regole, il protagonista e l’architettura narrativa; vanno confrontate con le implementazioni successive. |
| `feat/text-adventure-content-revision` | 1 | 1 | La patch esclusiva di questo branch per la revisione della storia e dei personaggi è già equivalente a quella del ramo principale. Conservare l’identità del commit sul vecchio branch, senza ricontarlo tra le funzionalità non consegnate. |
| `feat/text-adventure-scene-plan-revision` | 12 | 12 | Le 12 patch presenti solo in locale sono già equivalenti a quelle del ramo principale; le revisioni di scene, percorsi ed elementi visivi sono state consegnate con la PR #100. I vecchi commit non sono ancora stati rimossi. |
| `feat/text-open-world-product-architecture` | 38 | 38 | Architettura e implementazione delle meccaniche di gioco del vecchio mondo aperto, con lo stesso head del backup precedente al rebase; alcune modifiche sono equivalenti, altre richiedono una verifica manuale. |
| `fix/avg-production-world-media-reuse` | 1 | 1 | Stesso commit di feat/application-dossier; mantenere aperta la verifica sul riutilizzo delle risorse multimediali congelate. |
| `fix/home-layout-font-preview` | 3 | 3 | Layout della pagina iniziale e testi della barra laterale, con il sistema dei poteri accorpato nella sezione Origine del mondo; i commit locali non sono stati inviati al remoto. Non aggiornare in anticipo il punto di accesso nella guida del ramo principale. |
| `fix/readme-community-links` | 1 | 1 | Commit di merge esclusivo di questo branch; non usarlo per annunciare nuove funzionalità per la community. Le differenze del merge storico sono da confermare a cura dei manutentori. |
| `fix/text-adventure-repair-baseline` | 1 | 1 | La patch di correzione esclusiva di questo branch è già equivalente a quella del ramo principale; l’adeguamento della base di riferimento per le correzioni dopo le modifiche a monte è stato consegnato e non va più considerato una funzionalità mancante. |
| `fix/text-adventure-source-depth` | 1 | 1 | Il ramo principale include già un’implementazione successiva per la lettura delle fonti dedicate alle missioni, ma il patch-id della vecchia patch non è equivalente. Tenere aperta solo la verifica delle differenze, senza concludere che il ramo principale sia privo di questa funzionalità. |
| `refactor/storyforge-bronze-ui` | 3 | 0 | Il branch dell’interfaccia Bronzo è stato inviato al remoto ma non integrato; è un’alternativa storica che non sostituisce le istruzioni d’uso attuali del sito ufficiale. |
| `refactor/storyforge-ui-rebuild` | 5 | 5 | Prima ricostruzione dell’interfaccia e passaggio di consegne; i commit locali non sono stati inviati al remoto. Ci sono sovrapposizioni con l’interfaccia introdotta successivamente nel ramo principale; verificare le differenze esclusive del branch. |

## <span id="uncommitted-worktrees" class="project-doc-anchor" aria-hidden="true"></span><span id="area-di-lavoro-con-modifiche-senza-commit" class="project-doc-anchor" aria-hidden="true"></span>Area di lavoro con modifiche senza commit {#尚未提交的工作区}

- `feat/builtin-games-release`: Ci sono modifiche in staging e non in staging relative a giochi integrati, punti di accesso, risorse, dipendenze e documentazione, con alcune sovrapposizioni con `feat/builtin-3d-adventure`. I file non ancora inclusi in un commit devono essere verificati separatamente e non possono essere considerati un’istantanea pronta per il rilascio.
- `codex/wechat-articles-screenshots-20260922`: Il CSS della pagina iniziale e del layout dell’area di lavoro non è stato incluso in un commit. Spetta all’autore stabilire se si tratti di ritocchi destinati solo alle schermate o di modifiche da integrare nel prodotto.
- `feat/character-chat-recording`: È stata trovata soltanto la directory non tracciata `.vite-e2e-cache/`, classificata come cache di test e non come funzionalità mancante.

In questa fase non sono stati modificati lo spazio di lavoro originale dell’autore, i dati del browser o le risorse multimediali. Esistono soltanto file locali e un ramo: questo non dimostra che lo sviluppo sia stato completato o approvato.

## <span id="next-reconciliation" class="project-doc-anchor" aria-hidden="true"></span><span id="come-verificare-la-prossima-volta" class="project-doc-anchor" aria-hidden="true"></span>Come verificare la prossima volta {#下次如何核对}

Elenca di nuovo ogni branch locale e il relativo spazio di lavoro, aggiorna i riferimenti remoti e valuta insieme la genealogia dei branch, l’equivalenza delle patch, l’implementazione effettiva e lo stato delle PR. Poi confronta quanto emerso con le guide interessate e il registro delle modifiche. Continua a registrare in questa pagina i contenuti confermati ma non ancora integrati, senza includerli in anticipo nella descrizione delle funzionalità già rilasciate. Mantieni sincronizzate le versioni in cinese e in inglese, annota nel registro di manutenzione della documentazione l’ultimo commit del branch principale elaborato con successo e verifica separatamente che la pubblicazione del sito ufficiale sia riuscita.

Continua a leggere: [Registro delle modifiche](/it/updates/changelog) · [Versioni e compatibilità](/it/updates/compatibility).
