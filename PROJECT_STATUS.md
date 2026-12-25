# PROJECT_STATUS.md

Aggiornato: 25 dicembre 2026, terza sessione (nuovo stile e revisione fotografica). Leggere anche CLAUDE.md e DESIGN.md.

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

## Riprogettazione radicale: prototipo in approvazione (25/12/2026)
Brief «museo digitale»: prima mostrare, poi raccontare, infine documentare. Su richiesta della
proprietaria si realizzano prima tre elementi da approvare, su un ramo con anteprima Netlify
(non in produzione): homepage essenziale, macchina del tempo territoriale, scheda esemplare.
- **Carta topografica 1944** (U.S. Army Map Service 1:50.000, fogli 51-II Venezia e 51-I Treviso,
  pubblico dominio): georeferenziata con `scripts/etl/georef_carta.py` dalla cornice trapezoidale e
  dalle coordinate stampate (longitudine da Roma), spostamento del datum misurato sulle acque JRC
  (56 m est). Verifica visiva su Venezia, San Michele, Alberoni: scarto entro 30 m. Configurazione
  in `data/manifests/carte-storiche.json`. Foglio 51-IV escluso (cornice non misurabile), 51-III
  non presente su Commons: manca la parte di Chirignago a ovest di 12,20° E.
- **Acqua e terra 1984–2021**: JRC Global Surface Water «transitions», letto per finestra da
  GitHub Actions (`scripts/ricerca/acqua_gsw.py`), ritagliato sui confini Istat e misurato con area
  ellissoidica esatta (`scripts/etl/territorio.py`). Nel Comune: 221 ha di acqua permanente diventati
  terra, 326 ha di terra diventati acqua permanente.
- **/territorio/**: due date allineate con linea trascinabile, zoom sincronizzato, riproduzione,
  tre cambiamenti distinti (superficie edificata GHSL, acqua e terra JRC, copertura del suolo
  regionale), percorso di dieci tappe con fonti (`src/content/territorio.ts`). Senza WebGL la stessa
  pagina funziona su canvas 2D (`mappaSemplice.ts`) con immagini e cambiamenti raster.
- **Homepage**: carta 1944 e Sentinel-2 2026 allineati al pixel (`scripts/etl/ritagli_territorio.py`),
  una sola animazione d'ingresso, tre percorsi. Menu: Il territorio che cambia, La città scomparsa,
  Ieri e oggi, Dati.
- **Scheda esemplare** `/scomparsa/ponte-in-ferro-degli-scalzi/`: foto storica, foto di oggi dalla
  stessa riva, due documenti del passaggio (1934, ante 1923), cronologia con fonti, il luogo sulla
  carta 1944 e sul satellite, collegamento alla macchina del tempo.
- Strumento di ricerca: workflow `ricerca.yml` esegue script di `scripts/ricerca/` con rete e salva
  i risultati sul ramo `probe-results`.
- Da fare dopo l'approvazione: estendere il design a /scomparsa/ (archivio per categorie),
  /luoghi/ come «Ieri e oggi» (filtri per luogo, zona, periodo, tipo), area Dati; integrare i livelli
  /territorio/ nella pipeline principale dopo il ritorno del server GHSL (4 gennaio).

## Revisione editoriale e fotografica (25/12/2026)
Brief «Revisione editoriale, visiva e funzionale»: prima mostrare, poi raccontare, poi dimostrare.
- **Catalogo fotografico** (`scripts/etl/foto.py`, workflow `foto.yml`, modo `acquisisci`):
  61 luoghi in tutte le municipalità e in laguna, categorie Commons esatte in
  `data/manifests/foto-categorie.json`, più le immagini storiche geolocalizzate entro 300 m.
  Licenza, autore, data e pagina letti dalla API per ogni file; WebP 1400 e 560 px.
- **Revisione visiva**: 123 immagini scartate (fuori tema, dipinti nei musei, luoghi
  sbagliati, doppioni) in `data/manifests/foto-escluse.json`; il sito le ignora e la pipeline
  non le riacquisisce. Pubblicate: 394 fotografie, 55 anteriori al 1990.
  Ogni nuova acquisizione va rivista con i fogli di provini prima di pubblicarla.
- **Confronti curati**: 10 in `src/content/confronti.ts`, scritti guardando le immagini e con
  fatti verificati; indicati per titolo del file su Commons, che la pipeline mantiene nel
  catalogo. Nessun cursore: le inquadrature non coincidono, quindi affiancati.
- **Nuova homepage**: apertura con il confronto del campanile (1902/2019), «Prima e dopo»,
  mappa dei luoghi, macchina del tempo, storie, Venezia scomparsa, per zona, accesso ai dati.
- **Nuove pagine**: `/luoghi/` (mappa ed elenco per zona), `/luoghi/<id>/` (confronti, sequenza
  nel tempo, informazioni, luoghi vicini, visore a schermo intero), `/scomparsa/`.
- Fonti verificate e scartate: Archivio Giacomelli e Cartoteca IUAV (nessuna licenza, solo
  riproduzione su richiesta), Europeana (serve una chiave API gratuita della proprietaria).

### Obiettivi del brief non ancora raggiunti (senza inventare nulla)
- Confronti 10 su 50, sequenze ~25 (luoghi con almeno 3 foto datate), storie 6 su 30.
  Servono altre immagini storiche dello stesso punto di vista: Fortepan e Paolo Monti/BEIC per
  categoria, e accordi con Giacomelli, IUAV, Regione (aerofototeca).
- Luoghi senza immagini utilizzabili: Ospedale al Mare, Parco Bissuola, Umberto I, Petrolchimico,
  barene e valli, Fusina, Manifattura Tabacchi, Stazione Marittima, Gran Viale del Lido; La
  Fenice e l'aeroporto Marco Polo ne hanno una sola dopo la revisione.
- Punti fotografici nella macchina del tempo (livello con collegamento alle schede).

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
