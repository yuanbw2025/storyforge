# Opere di esempio integrate

Gli esempi sono disponibili nella sezione «Opere di esempio» della nuova pagina iniziale e nella biblioteca delle opere di ciascun prodotto. Non è necessario creare prima un’opera o un mondo.

| Categoria | Contenuti disponibili | Esperienza attuale |
| --- | --- | --- |
| Narrativa breve | Il sale cresce dalla memoria, Piove sul molo sette, L’ufficio oggetti smarriti alle quattro del mattino, Radio Marea | Leggere il testo integrale, scaricarlo in formato Markdown o creare una copia autonoma per vivere l’esperienza di narrativa breve |
| Sceneggiatura | Capolinea del turno di notte, Rimborso in sette minuti, Un omicidio per un tael d’argento, Il tavolo zero del matrimonio | Leggere le sceneggiature complete o scaricarle in formato Fountain |
| Fumetto | Prima che smetta di piovere, Hai da accendere?, Prima degli spari, Alle quattro del mattino la luna viene a comprare il pane | Leggere le pagine effettive o scaricarle in formato PDF o CBZ |
| Fumetto animato | Echi dell’ultimo autobus | Storyboard di preproduzione e pacchetti operativi per ogni inquadratura; il video finale non è ancora disponibile |
| Area di lavoro per la narrativa lunga | Le 8 opere originali da cui sono tratti le sceneggiature e i fumetti qui sopra | Leggere le opere originali o creare copie modificabili; le opere originali sono di narrativa breve e non sono indicate come opere complete di narrativa lunga |
| AVG | Porto Nebbia: La campana della marea perduta | Storia integrata con percorsi ramificati, senza bisogno di API |
| Gioco di ruolo da tavolo | Porto Nebbia: L’ultima luce | Creare un salvataggio indipendente usando il pacchetto di pubblicazione in `public/games`; chi conduce la partita deve configurare un modello |
| Cittadina IA | Dopo il faro della linea di marea: Borgo della Marea di Ritorno | Usare il prototipo della comunità in `public/prototypes`; dopo l’installazione si può giocare e salvare. Per i dialoghi con l’IA è necessario configurare un modello |

La consultazione di un esempio statico non scrive nel database dell’utente. I servizi esistenti di importazione nell’area di lavoro o nel prodotto vengono chiamati solo quando l’utente fa esplicitamente clic per creare una copia di prova, installare il gioco o avviarlo. Né l’esempio originale né l’opera originale dell’utente vengono sovrascritti. Il testo integrale dell’opera di narrativa breve viene salvato come corpo del testo importato in una bozza modificabile. Non vengono creati falsi record di produzione con IA o di pubblicazione.

I giochi derivati dai mondi usano pacchetti di rilascio del prodotto congelati. Ogni gioco ha salvataggi di partita e risorse multimediali propri e non riscrive dati nel mondo. Le licenze e le dichiarazioni di provenienza esistenti dei prototipi della comunità restano in vigore. I contenuti di esempio si caricano su richiesta. La presentazione usa le copertine e i contenuti effettivi delle opere, non schermate del vecchio editor.

Il punto di ingresso dell’implementazione è `src/components/examples/ExampleLibrary.tsx`; le fonti restano questa directory e `public/games`, `public/prototypes` e `public/demo-assets`. Le nuove copie dei giochi di ruolo da tavolo della community usano il tipo di opera Gioco di ruolo da tavolo. Anche i pacchetti di pubblicazione importati in precedenza si trovano nella raccolta dei giochi di ruolo da tavolo. Per giocare si riutilizza la logica originale del tavolo di gioco e dei checkpoint, integrata nella nuova interfaccia. Non vengono aggiunti tabelle, schemi o nuove chiamate ai modelli. I test di regressione in `tests/e2e/example-library.spec.ts` coprono la visualizzazione della raccolta vuota, il testo integrale e il download, i fumetti su dispositivi mobili, l’isolamento delle copie importate, il ripristino dei backup, i pacchetti di pubblicazione danneggiati e il punto di accesso per giocare effettivamente.
