# TEST_REPORT.md — 5 dicembre 2026

Ambiente: build di produzione (`astro build` + `astro preview`), Chrome con WebGL software
(SwiftShader). Dati reali pubblicati dalla pipeline (griglia GHSL compresa).

| Suite | Strumento | Esito |
|---|---|---|
| Lint e formattazione | ESLint, Prettier | 0 errori |
| Tipi | `astro check`, TypeScript `strictest` | 0 errori, 0 avvisi |
| Unitari | Vitest: timeline, stato/URL, formattazione, manifest, confronto, esportazione, misura di aree | 28/28 |
| Pipeline | pytest | 9/9 |
| End-to-end | Playwright, desktop 1440×900 e mobile 390×844 | 46/46, 2 saltati (esportazione e disegno solo desktop) |
| Accessibilità | axe-core (WCAG 2.2 AA) su 12 pagine × 2 viewport | 0 violazioni |
| Sicurezza dipendenze | `npm audit --omit=dev` | 0 vulnerabilità |

Verifiche manuali di questa sessione: video MP4 1080×1080 di 20 s generato nel browser (h264,
30 fps, 19,998 s), PNG 1080×1920; screenshot di storie, cambiamenti, misura di un'area.

## Coperto dai test e2e
Homepage e salto dell'introduzione (e mancata ripetizione alla seconda visita); apertura mappa;
cambio d'anno da tastiera; natura del dato nel cartiglio (osservato/interpolato/proiezione);
URL condivisibile; riproduzione, pausa, stop, loop, velocità; confronto prima/dopo con due mappe
e tendina da tastiera; confronto affiancato; cambio di livello; schede territoriali; confronto tra
territori; storie (fonti citate esistenti, lettura senza mappa); capitoli 04–06; «Che cosa è
cambiato?»; esportazione PNG reale; misura di un'area; altezza della mappa; risposta 206 alle richieste Range sui PMTiles; overflow orizzontale; console senza errori.

## Non ancora coperto
- Durata 60 s (solo 20 s e velocità 2× testate), perdita di connessione, indisponibilità di una
  fonte esterna (il sito non chiama fonti esterne: test da scrivere sul fallback dei PMTiles).
- Viewport 360×800, 768×1024, 1024×768, 1920×1080 (testati solo con screenshot manuali a 390 e 1440).
- Regressione visiva automatica (screenshot di riferimento in `tests/visual/` da introdurre).
- Lettori di schermo reali (NVDA, VoiceOver): verifica manuale da fare.

## Revisioni estetiche documentate
1. Primo ciclo (desktop): confini comunali assenti sulla mappa, terra e acqua poco distinte,
   apertura che tagliava il Comune → aggiunti confini Comune/municipalità, contrasto, immagine
   d'apertura a destra e intera.
2. Secondo ciclo (schede): confronto CCS 2012→2023 attraverso un cambio di metodo → limitato
   alla serie omogenea 2012–2020; cifre separate, niente punti mediani.
3. Terzo ciclo (mobile): cartiglio che copriva metà mappa, comandi su due righe, anni del righello
   sovrapposti → cartiglio compatto con legenda a richiesta, comandi ridotti (zoom con le dita),
   etichette solo per anno attivo ed estremi, attribuzione sempre visibile.
