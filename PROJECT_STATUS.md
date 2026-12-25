# PROJECT_STATUS.md

Aggiornato: 25 dicembre 2026, terza sessione (nuovo stile). Leggere anche CLAUDE.md e DESIGN.md.

## Stato in breve
Sito completo nelle funzioni previste dal brief, con dati reali e validati. Restano da decidere
con la proprietaria il gestore del sito e la licenza del codice (DEPLOYMENT.md), e da fare la
revisione estetica della homepage (sezione 7 del brief, troncata).

## Decisioni prese
| Decisione | Motivo |
|---|---|
| Repository pubblico, dati solo via GitHub Actions | lo spazio di lavoro raggiunge solo GitHub e i registri |
| Astro 7 statico + isole React; MapLibre 6 + PMTiles | ARCHITECTURE.md |
| Superfici in EPSG:3035 / Mollweide | METHODOLOGY.md |
| Municipalità e quartieri da Istat (ASC 2021, aree subcomunali 2011) | ArcGIS comunale: HTTP 403, da non ritentare |
| Macchina del tempo: Landsat C2 L2 (30 m) e Sentinel-2 L2A (10 m), scena estiva meno nuvolosa sul Comune | unica serie aperta e redistribuibile dal 1984 |
| Voli aerei regionali 1982–1999 esclusi | il WFS espone solo l'indice dei fotogrammi (stampe a richiesta), senza immagini né licenza |
| «Che cosa è cambiato?»: GHSL solo tra 1975, 1990, 2000; CCS solo entro 2012–2020 e 2021–2023 | epoche osservate e serie omogenee |
| Storie in Markdown (collezione Astro) con un solo componente di scorrimento | testo completo nel HTML, mappa facoltativa |
| Immagini d'archivio solo da Commons con licenza letta dalla API | principio 7 |
| Video: passaggio tra anni attraverso il nero, mai dissolvenza incrociata | nessun morphing tra date |
| Misura di aree: solo superficie edificata GHSL, metodo del centro della cella, minimo 20 celle | precisione non superiore al dato; nessuna demografia per aree arbitrarie |

## Terza sessione (25/12/2026)
- Nuovo stile scelto dalla proprietaria tra tre proposte: apertura satellitare trascinabile,
  Comune disegnato con le celle reali da un ettaro, colori di laguna, Archivo (DESIGN.md).
- **Incidente dati**: il server GHSL del JRC è fuori servizio fino al 4 gennaio 2027
  («temporarily unavailable», verificato con sonda) e la cache dei dati originali era scaduta;
  un run ha pubblicato un manifest senza livelli GHSL. Ripristinati i dati validi precedenti e
  aggiunto il controllo di regressione in `validate.py` (con test).
- **Da fare dopo il 4 gennaio**: rilanciare la pipeline (`stage=publish`) per generare i ritagli
  ampi e verticali dell'apertura (`sat_*_ampia.webp`, `sat_*_verticale.webp`); fino ad allora la
  homepage usa le immagini dell'intero Comune ingrandite.

## Seconda sessione (5/12/2026)
- Macchina del tempo satellitare (Landsat 1990–2026, Sentinel-2 2017–2026) con sensore, data, ora,
  nuvolosità nel cartiglio; etichette del righello senza sovrapposizioni.
- Modalità «Che cosa è cambiato?» con mappe e quantità per Comune e municipalità; variazione dei
  residenti per quartiere.
- Serie per 12 quartieri (1997–2025) e 95 località nelle schede; ricerca locale; «Vedi sulla mappa».
- Motore delle storie e sei storie documentate (`src/content/storie/`, ricerca in `research/storie/`).
- Capitoli 04 (lavoro e SIN), 05 (laguna), 06 (archivio dei luoghi scomparsi con immagini Commons).
- Esportazione PNG e video MP4/WebM 16:9, 9:16, 1:1, 20 o 60 s.
- Misura di un'area disegnata (griglia GHSL pubblicata e validata dalla pipeline).
- Correzione: mappe a tutta altezza indipendentemente dall'ordine dei CSS (con test).

## Da fare
1. Revisione estetica (brief §7): apertura della homepage con la sequenza satellitare
   (`public/data/home/`), fluidità delle animazioni su dispositivi reali.
2. Controllare a mano sui PDF le pagine citate di D'Alpaos 2010 e la contraddizione 158/64 km².
3. Archivio dei luoghi: Ospedale al Mare, tram del ponte, Forte Marghera (serve una seconda fonte).
4. Open Graph e sitemap con `SITE_URL` (DEPLOYMENT.md).

## Bloccanti che richiedono la proprietaria
- Nome/contatto del gestore e licenza del codice (DEPLOYMENT.md).

## Riferimenti utili
- Pipeline: Actions → «Pipeline dati» (`stage=publish`); report sul ramo `pipeline-reports`.
- Sonde delle fonti: `probe.yml` con `lista=…`, risultati sul ramo `probe-results`.
- Immagini d'archivio: `data/manifests/immagini-commons.tsv` → workflow «Immagini d'archivio».
- File del Comune futuri: procedura in `data/manual/README.md`.
