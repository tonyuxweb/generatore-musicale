# SONGBOOK

Editor in italiano per generare, modificare e stampare canzonieri per chitarra. Lo studio si apre nell'area di lavoro con un esempio in testo *Lorem Ipsum*. Il progetto usa React, TypeScript, Vite, Tailwind CSS, Lucide, Zustand, jsPDF e IndexedDB.

## Avvio

Serve Node.js 22.12 o successivo. Da questa cartella esegui:

```sh
npm ci
npm run dev
```

Apri l'indirizzo che stampa Vite. Per una build di produzione esegui:

```sh
npm run build
npm run preview
```

`dist/` contiene il sito statico e i suoi asset. Puoi servirlo da un'origine HTTP locale o pubblicarlo su un hosting statico. Il browser gestisce elaborazione, file, anteprima e archivio locale. Font, diagrammi e librerie sono inclusi nella build. Generazione, editor ed esportazione funzionano a rete disconnessa dopo il caricamento delle risorse. La riapertura offline di un'app installata è prevista nella Fase 5.

## Pubblicazione su GitHub Pages

Il workflow in `.github/workflows/pages.yml` compila e pubblica il sito automaticamente a ogni push su `main`. In GitHub, apri **Settings > Pages** e imposta **Build and deployment > Source** su **GitHub Actions**. Dopo il primo deploy, il sito sarà disponibile su [https://tonyuxweb.github.io/generatore-musicale/](https://tonyuxweb.github.io/generatore-musicale/).

## Generare gli accordi da un testo

1. Apri **Accordi da testo** nel menu laterale oppure **Genera accordi da testo** dalla Dashboard.
2. Incolla una poesia o un testo, oppure importa un TXT. Usa righe vuote per separare le strofe. I marcatori `[Strofa]`, `[Ritornello]` e `[Bridge]` indicano il tipo di sezione. Il testo originale è disponibile nell'editor.
3. Scegli atmosfera e genere. Per impostazione iniziale la tonalità è automatica e l'assegnazione usa un accordo e una battuta per riga. In **Impostazioni avanzate** puoi scegliere tonalità, distribuzione (fino a quattro accordi per riga) e durata iniziale dei versi.
4. Premi **Genera accordi**, confronta le tre proposte e apri quella che preferisci nell'editor. Da lì puoi trasporre il brano, bloccare singoli accordi e rigenerare tutto il canzoniere o una sezione.

## Pattern di strumming

Apri **Strumming** dal menu per consultare pattern predefiniti in 3/4 e 4/4. Puoi regolare il tempo, vedere le pennate in giù, in su e le pause, e ascoltare il ritmo in anteprima.

## Pattern fingerstyle

Apri **Fingerstyle** dal menu per seguire arpeggi in 3/4 e 4/4, vedere quale dito pizzica ogni corda e ascoltare l’anteprima a tempo regolabile.

## Allenamento velocità

Apri **Allenamento velocità** dal menu per esercitarti con un metronomo progressivo. Scegli tempo iniziale e traguardo, incremento, battute per ogni tempo e metro 3/4 o 4/4. Puoi inserire battute senza click, mantenere il tempo, scendere di un passo e consultare il record salvato localmente per esercizio. I tasti **Spazio**, **H** e **B** controllano avvio/arresto, mantenimento e riduzione del tempo.

## Accordi per chitarra

Apri **Accordi** dal menu per consultare le forme più comuni, organizzate in facili e intermedie. Usa la ricerca per trovare un accordo; quando disponibili, puoi scorrere le diteggiature alternative o visualizzarne una semplificata.

## Importare, modificare e salvare

- Dall'area di lavoro scegli **Nuovo brano** per iniziare da una riga vuota. Modifica titolo, autore, tonalità, BPM, metro e capotasto nei dettagli.
- In **Importa brano** carica JSON Sonicaura, JSON Songbook, ChordPro (`.pro`, `.cho`, `.chopro`) o TXT. Controlla anteprima e avvisi e scegli **Apri nell’editor**. Per un brano importato, **Testo originale** mostra la sorgente conservata.
- Nell'editor puoi riordinare righe e sezioni, duplicare sezioni, cambiare battute, collocare più accordi su un verso e bloccarli. **Modalità lettura** espande il canzoniere per consultarlo su tablet. Le diteggiature disponibili sono mostrate sotto i versi.
- **Esporta** scarica JSON, ChordPro o PDF A4. Nel PDF puoi scegliere modello, diagrammi, font standard, margini, colori, intestazione, piè di pagina e numerazione. I font PDF standard coprono i caratteri italiani e hanno copertura limitata per gli altri alfabeti. JSON e ChordPro conservano i dati in UTF-8.
- **Salva brano** aggiunge il brano a **I miei canzonieri**. Imposta il campo **Raccolta** per raggruppare e filtrare i brani. La libreria appartiene all'origine corrente del browser. Un backup JSON trasferisce i brani tra browser o origini. Il ripristino aggiunge i nuovi record e aggiorna quelli con lo stesso ID.
- **Impostazioni** cambia tema e offre un collegamento all'archivio.

## Test

```sh
npm test
npx playwright install chromium
npm run test:e2e
```

Vitest include test dei formati, IndexedDB, PDF, diteggiature, teoria musicale, motore armonico e interazioni React. Playwright compila il sito, avvia un'anteprima statica locale e verifica anche generazione offline, trasposizione, rigenerazione, salvataggio ed esportazione. Il caso principale usa i versi de *L’Infinito*.

## Progetto e roadmap

Il piano traccia Core, motore armonico, generazione, player e installazione offline. [Architettura](ARCHITECTURE.md) · [Modello dati](DATA_MODEL.md) · [Piano di sviluppo](DEVELOPMENT_PLAN.md) · [Piano dei test](docs/TEST_PLAN.md) · [Schemi JSON](docs/schemas)
