# Piano di sviluppo

Ogni fase richiede una build di produzione e i test pertinenti. I test di accettazione usano i versi de L'Infinito come caso di riferimento.

| Fase | Consegna | Verifica |
| --- | --- | --- |
| 1. Core | Dashboard, importazione con anteprima, editor e lettura, ChordPro, PDF, libreria locale e backup. | Vitest per conversioni, paginazione e persistenza. React Testing Library per interazioni dell'editor. Playwright per importazione, modifica, esportazione, salvataggio e ripristino reali. |
| 2. Motore | Atmosfere e generi, teoria, progressioni, tonalità e trasposizione. | Test di scale, analisi, ordinamento deterministico, diteggiature e conservazione delle qualità nei cambi di tonalità. |
| 3. Generatore | Inserimento testo, atmosfere e generi, alternative, distribuzione e rigenerazione. | Test per testo e controlli, tonalità, progressioni, battute, accordi bloccati e rigenerazione. |
| 4. Player | Tone.js, strumenti locali, pattern, metronomo, loop, controlli temporali ed esportazione MIDI. | Test della sequenza degli eventi e prova Playwright di avvio, pausa, stop e gestione del contesto audio. |
| 5. Completamento | Cache offline, pacchetto installabile, ottimizzazione e verifica completa. | Build, suite completa e riapertura dell'app installata con rete disconnessa. |

Il progetto include le Fasi 1–3. La checklist dettagliata è in [docs/TEST_PLAN.md](docs/TEST_PLAN.md).
