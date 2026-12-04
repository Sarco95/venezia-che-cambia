# PROJECT_STATUS.md

Aggiornato: 4 dicembre 2026, fine della prima sessione. Leggere anche CLAUDE.md.

## Stato in breve
Prima versione funzionante con dati reali, **non pubblicabile ancora**: mancano i capitoli 03–06,
le storie, le immagini per la macchina del tempo e le informazioni del gestore.

## Decisioni prese
| Decisione | Motivo |
|---|---|
| Repository pubblico `Sarco95/venezia-che-cambia`, dati via GitHub Actions | lo spazio di lavoro di Claude raggiunge solo GitHub e i registri; Actions ha accesso libero alle fonti e minuti illimitati sui repo pubblici |
| Astro 7 statico + isole React | SEO e leggibilità senza mappa (ARCHITECTURE.md) |
| Direzione «foglio di rilievo», Bodoni Moda + Source Sans 3 | DESIGN.md |
| Superfici in EPSG:3035 / Mollweide | METHODOLOGY.md |
| Ortofoto AGEA/TerraItaly escluse | solo visualizzazione nel Geoportale |
| Comune: nessun aggiramento dell'anti-bot | caricamento manuale in `data/manual/` |
| Municipalità da Istat ASC 2021 livello 1 (confronto con 2011) | il servizio ArcGIS del Comune risponde 403 ai runner e al recupero web; Istat è CC BY 4.0 |
| Densità anche sulle terre emerse | la superficie amministrativa comprende la laguna |
| Confronti CCS solo entro serie omogenee (2012–2020, 2021–2023) | cambi di metodo |

## Fatto
- [x] Censimento fonti, sonde, SOURCES.md, LICENSES.md, DATA_AUDIT.md
- [x] Pipeline: download, inventario, elaborazione, validazione, pubblicazione atomica, workflow mensile
- [x] Layer: superficie edificata 1975–2030, epoca del costruito, copertura del suolo 2007–2023
- [x] Base OSM self-hosted, confini Comune e municipalità sulla mappa
- [x] Homepage, atlante (timeline, cartiglio, graduazioni, confronto, condivisione), capitoli 01–02,
      capitolo 03 (popolazione 1871–2025), schede municipalità, confronto territori, metodologia, progetto
- [x] Test (unitari, pipeline, e2e, axe), CI, Lighthouse, tre cicli di revisione visiva

## Da fare (in ordine di priorità)
1. **Serie demografiche comunali**: ODS caricati; elaborata la serie per grandi zone 1871–2025
   (capitolo 03). Da elaborare: quartieri 1997–2025 — ora collegabili ai 12 poligoni Istat 2011
   (`public/data/confini/quartieri_venezia_2011.geojson`) tramite la legenda comunale —,
   località 2001–2025, classi d'età, famiglie; poi schede per quartiere senza attribuire dati di
   municipalità ai quartieri.
2. **Macchina del tempo per immagini**: Landsat C2 L2 da Planetary Computer (STAC anonimo + token SAS),
   un composito estivo senza nuvole per anno disponibile dal 1984, 30 m, true color; Sentinel-2 L2A
   (Earth Search) dal 2015 a 10 m. Documentare nuvolosità e date reali delle scene.
3. **Motore delle storie** (scrollytelling Markdown/MDX, versione testuale senza WebGL) e ricerca
   documentale delle sei storie (fonti già individuate in SOURCES.md).
4. Capitoli 04 (Porto Marghera: SIN, CCS classi industriali 1.2.x) , 05 (laguna: CCS classi 4–5,
   cercare dati morfologici riutilizzabili), 06 (luoghi scomparsi: solo con fonti e licenze verificate).
5. Modalità «Che cosa è cambiato?»: differenze GHSL tra epoche osservate e transizioni CCS 2012→2020.
6. Esportazione PNG (con titolo, periodo, fonte, attribuzione) e animazioni WebM via MediaRecorder.
7. Ricerca di luoghi (indice locale dai toponimi OSM della base) e selezione di aree personalizzate
   (statistiche zonali solo sui raster).
8. Prestazioni atlante su dispositivi reali; Open Graph; sitemap con `SITE_URL`.
9. Test mancanti (TEST_REPORT.md) e regressione visiva.

## Servizio ArcGIS comunale (sospeso)
Indicato dalla proprietaria: quartieri (layer 7), sestieri (5), località (4), edifici (16), civici (10)
sarebbero preziosi. Risponde 403 dai runner GitHub. Possibili strade, da decidere con lei:
chiedere al Comune la licenza e un estratto, oppure scaricare i GeoJSON dal browser e caricarli
in `data/manual/` (solo dopo aver chiarito la licenza: il servizio non la dichiara in modo leggibile).

## Bloccanti che richiedono la proprietaria
- Nome/contatto del gestore e licenza del codice (DEPLOYMENT.md).
- Eventuale account Copernicus (CORINE/Urban Atlas/HRL): solo se lo si desidera.

## Riferimenti utili
- Run della pipeline: GitHub → Actions → «Pipeline dati». Report sul ramo `pipeline-reports`.
- Capabilities WFS IDT2 salvate in `research/documents/`.
- Indici dei voli sul Comune nel WMS IDT2: `rv:1982veneziabn`, `rv:1982veneziacol`,
  `rv:1983venezia`, `rv:1994venezia`, `rv:1999venezia`.
