# TEST_REPORT.md — 4 dicembre 2026

Ambiente: build di produzione (`astro build` + `astro preview`), Chrome for Testing 158 con
WebGL software (SwiftShader). Dati reali pubblicati dal run 47404120507.

| Suite | Strumento | Esito |
|---|---|---|
| Lint e formattazione | ESLint 10 (typescript-eslint strict, react-hooks), Prettier | 0 errori |
| Tipi | `astro check`, TypeScript 5.9 `strictest` | 0 errori, 0 avvisi |
| Unitari | Vitest: timeline, stato/URL, formattazione, manifest, confronto | 21/21 |
| Pipeline | pytest: path traversal, HTML al posto di ZIP/CSV, natura GHSL, coerenza manifest, somme municipalità, coerenza stock/flussi ISPRA | 9/9 |
| End-to-end | Playwright, desktop 1440×900 e mobile 390×844 | 30/30 (anche in CI su GitHub) |
| Accessibilità | axe-core (WCAG 2.0/2.1/2.2 A e AA) su 7 pagine × 2 viewport | 0 violazioni |
| Sicurezza dipendenze | `npm audit` | 0 vulnerabilità |

## Coperto dai test e2e
Homepage e salto dell'introduzione (e mancata ripetizione alla seconda visita); apertura mappa;
cambio d'anno da tastiera; natura del dato nel cartiglio (osservato/interpolato/proiezione);
URL condivisibile; riproduzione, pausa, stop, loop, velocità; confronto prima/dopo con due mappe
e tendina da tastiera; confronto affiancato; cambio di livello; schede territoriali; confronto tra
territori; risposta 206 alle richieste Range sui PMTiles; overflow orizzontale; console senza errori.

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
