# SOURCES.md — censimento delle fonti

Censimento eseguito il 4 dicembre 2026: ricerca documentale (pagine ufficiali, metadati,
note legali) e sonde automatiche dai runner GitHub Actions (`.github/workflows/probe.yml`,
risultati sul ramo `probe-results`). La tabella è generata da `scripts/etl/sources.py`
con `python3 scripts/etl/run.py sources`; il catalogo completo, con file, dimensioni e
checksum SHA-256, è in `data/manifests/sources.json`.

<!-- tabella:inizio -->
| ID | Fonte | Ente | Licenza | Periodo | Redistribuibile | Stato |
|---|---|---|---|---|---|---|
| `ghsl-built-s` | [GHS-BUILT-S R2023A — superficie edificata, 100 m, epoche 1975–2030](https://human-settlement.emergency.copernicus.eu/ghs_buS2023.php) | Commissione europea, Joint Research Centre | CC BY 4.0 | 1975–2030 (osservate 1975, 1990, 2000; interpolate le altre fino al 2020; 2025 e 2030 proiezioni) | sì | acquisita e validata |
| `ghsl-pop` | [GHS-POP R2023A — popolazione residente stimata, 100 m](https://human-settlement.emergency.copernicus.eu/ghs_pop2023.php) | Commissione europea, Joint Research Centre | CC BY 4.0 | 1975–2030 (modello di disaggregazione; 2025 e 2030 proiezioni) | sì | acquisita e validata |
| `ghsl-age` | [GHS-AGE R2025A — epoca dominante del costruito (1975–2020)](https://human-settlement.emergency.copernicus.eu/) | Commissione europea, Joint Research Centre | CC BY 4.0 | prima del 1980, 1980–90, 1990–2000, 2000–10, 2010–20 | sì | acquisita e validata |
| `ispra-consumo-suolo-2026` | [Consumo di suolo — indicatori comunali 2006–2025 (edizione 2026)](https://www.snpambiente.it/pubblicazioni/report-snpa/consumo-di-suolo-ecosistemi-urbani-e-stato-del-territorio-edizione-2026/) | ISPRA / Sistema nazionale per la protezione dell'ambiente (SNPA) | CC BY 4.0 | 2006, 2012, 2015–2025 | sì | acquisita e validata |
| `rv-ccs` | [Carta di copertura del suolo del Veneto (CCS)](https://idt2.regione.veneto.it/) | Regione del Veneto | IODL 2.0 | 2007, 2012, 2015, 2018, 2020, 2021, 2022, 2023 | sì | acquisita e validata |
| `rv-aerofototeca` | [Aerofototeca regionale — voli regionali 1978–2013](https://idt2.regione.veneto.it/portfolio/aereofototeca/) | Regione del Veneto | IODL 2.0 (solo voli regionali 1978–2013) | 1978–2013 (voli regionali) | sì | acquisita e validata |
| `rv-ortofoto` | [Ortofoto AGEA 2012–2024 e TerraItaly 2003, 2006–07 (servizi WMS regionali)](https://idt2.regione.veneto.it/condizioni_utilizzo_geoportale/) | Regione del Veneto / AGEA / Compagnia Generale Ripreseaeree | Tutti i diritti riservati — solo visualizzazione nel Geoportale regionale |  | no | consultabile ma non redistribuibile |
| `cve-popolazione` | [Serie storiche della popolazione residente (anagrafe comunale)](https://www.comune.venezia.it/it/content/serie-storiche) | Comune di Venezia — Servizio Elettorale e Leva Militare, Statistica | Riproduzione consentita con citazione della fonte | 1871–2025 (zone); 1997–2025 (quartieri); 2001–2025 (località) | sì | acquisita e validata |
| `istat-confini` | [Confini delle unità amministrative a fini statistici](https://www.istat.it/notizia/confini-delle-unita-amministrative-a-fini-statistici-al-1-gennaio-2018-2/) | Istat | CC BY 4.0 | confini al 1° gennaio 2026 | sì | acquisita e validata |
| `istat-basi-2021` | [Basi territoriali e aree subcomunali 2021](https://www.istat.it/notizia/basi-territoriali-e-variabili-censuarie/) | Istat | CC BY 4.0 | censimento permanente 2021 | sì | acquisita e validata |
| `osm` | [OpenStreetMap — base cartografica (estratto Protomaps)](https://www.openstreetmap.org/copyright) | Contributori di OpenStreetMap; build Protomaps | ODbL 1.0 | stato attuale alla data di acquisizione | sì | acquisita e validata |
<!-- tabella:fine -->

## Fonti in uso: dettaglio

### JRC — Global Human Settlement Layer (CC BY 4.0)
- GHS-BUILT-S R2023A, 100 m, Mollweide (ESRI:54009), unità: m² edificati per cella.
  Tile R4_C19 e R4_C20 per le 12 epoche 1975–2030 da
  `https://jeodpp.jrc.ec.europa.eu/ftp/jrc-opendata/GHSL/GHS_BUILT_S_GLOBE_R2023A/`.
- Natura delle epoche (GHSL Data Package 2023, doi:10.2760/098587): osservate 1975, 1990, 2000
  (Landsat; 2014 e 2018 ancorano l'interpolazione ma non sono epoche del prodotto multitemporale);
  interpolate 1980, 1985, 1995, 2005, 2010, 2015, 2020; proiezioni 2025, 2030.
- GHS-POP R2023A, 100 m: stima modellistica di popolazione, usata solo come confronto.
- GHS-AGE R2025A (5 anni), 100 m: epoca in cui la cella raggiunge metà dell'edificato 2020.

### ISPRA / SNPA — Consumo di suolo, edizione 2026 (CC BY 4.0)
- `consumo_suolo_2026_dati_principali.xlsx`, foglio `Comuni_2006_2025`, riga `PRO_COM = 27042`.
- Pubblica lo stock del solo 2025 e i flussi (lordo, ripristino, netto) dal 2006: gli stock
  precedenti sono ricavati a ritroso (vedi METHODOLOGY.md).
- Le mappe raster nazionali (sinanet groupware) non erano raggiungibili al censimento.

### Regione del Veneto — IDT2 (IODL 2.0)
- Carta di copertura del suolo 2007, 2012, 2015, 2018, 2020, 2021, 2022, 2023 via WFS
  `https://idt2-geoserver.regione.veneto.it/geoserver/wfs` (SHAPE-ZIP, filtro bbox).
- Attribuzione obbligatoria: «Regione del Veneto – L.R. n. 28/76 – Formazione della Carta Tecnica Regionale».
- Aerofototeca: ~90.000 fotogrammi, 93 voli 1929–2013; in IODL 2.0 solo i voli regionali
  1978–2013 (~72.000 fotogrammi). Fotogrammi singoli non ortorettificati.
  Esclusi GAI 1954–55, IGM, RAF 1944–45 (solo consultazione). Il download diretto dei
  fotogrammi avviene tramite il visualizzatore; un URL programmatico non è ancora verificato.
- Indici dei voli sul Comune presenti nel WMS (solo impronte): `rv:1982veneziabn`,
  `rv:1982veneziacol`, `rv:1983venezia`, `rv:1994venezia`, `rv:1999venezia`.

### Istat (CC BY 4.0)
- Confini al 1/1/2026 (non generalizzati), `Com01012026_WGS84.shp`, EPSG:32632.
- Aree subcomunali 2011 (`ASC2011_WGS84.zip`): per il confronto dei confini 2011–2021.
- Aree subcomunali 2021, livello 1: le **sei municipalità** di Venezia
  (`PRO_COM = 27042`, `COD_ASC1` 1–6) con POP21, FAM21, ABI21, EDI21.
- `Comuni_2021.zip` contiene `Venezia_indicatori_2021_sezioni.xlsx` (non ancora elaborato).

### OpenStreetMap / Protomaps (ODbL)
- Estratto della build giornaliera Protomaps (schema 4) sul riquadro del Comune, zoom ≤ 15.

### Comune di Venezia
- Serie storiche demografiche in ODS (1871–2025 per zone; quartieri 1997–2025; località
  2001–2025; classi d'età; famiglie). Riproduzione consentita citando
  «Comune di Venezia - Servizio Elettorale e Leva Militare, Statistica».
- **Il sito comunale è protetto da un sistema anti-bot (Imperva)**: i runner ricevono una
  pagina di blocco al posto dei file. Non viene aggirato: i file vanno caricati a mano in
  `data/manual/cve-popolazione/` (vedi DEPLOYMENT.md). Stato: disponibile ma non ancora acquisita.
- Open data comunale (dati.venezia.it) e portale urbanistica: non raggiungibili (anti-bot / 403).
- **Servizio ArcGIS REST della cartografia di base** (indicato dalla proprietaria il 4/12/2026):
  `https://arcgis-prd.comune.venezia.it/arcgis/rest/services/MAPPE_BASE/Cartografia_di_base_a_Colori_WGS84_NEW/MapServer`
  (layer 0 confine, 2 municipalità `A_SCOM_NOM`, 3 centri abitati, 4 località, 5 sestieri,
  6 insulario, 7 quartieri, 8 isolati, 10 civici, 16 edifici) e catalogo Geocortex.
  Sonda dai runner GitHub: **HTTP 403 Forbidden** su servizio, layer, query, `/arcgis/rest/info`,
  percorso alternativo `/server/rest/` e Geocortex; anche il recupero web di Anthropic riceve un
  errore. Licenza non leggibile. Stato: non raggiungibile. Fallback: Istat ASC 2021 e 2011.

## Macchina del tempo territoriale (dicembre 2026)
- U.S. Army Map Service, Italy 1:50.000 serie 4229, fogli 51-II «Venezia» (1ª ed. 1944) e 51-I
  «Treviso» (2ª ed. 1944), compilati da carte IGM 1:25.000 e revisionati con foto aeree 1943.
  Scansioni Perry-Castañeda Library (University of Texas) su Wikimedia Commons. Pubblico dominio.
- JRC Global Surface Water v1.4, livello «transitions» 1984–2021 (Pekel et al., Nature 540, 2016).
- Fotografie della scheda del ponte in ferro degli Scalzi: Wikimedia Commons (CC0, CC BY-SA 3.0,
  pubblico dominio Brooklyn Museum), crediti nella pagina.

## Catalogo fotografico dei luoghi (dicembre 2026)
Wikimedia Commons, per categoria del luogo e per vicinanza geografica (API `geosearch`, 300 m),
con revisione visiva di ogni immagine. Licenze dei 394 file pubblicati:
CC BY-SA 4.0 140, CC BY-SA 3.0 58, Public domain 57, CC BY 2.0 40, CC0 40, CC BY 3.0 35, CC BY 4.0 10, CC BY-SA 2.0 8, CC BY 3.0 it 2, CC BY 2.5 2, CC BY-SA 2.5 ca 1, CC BY-SA 2.5 1.
Tra le fonti originarie dei file: Fortepan (CC BY-SA 3.0), Paolo Monti / Fondo BEIC (CC BY-SA 4.0),
ETH-Bibliothek Zürich (pubblico dominio), Rijksmuseum, NARA, Library of Congress.
Autore, licenza, data e pagina di origine di ogni immagine sono in
`public/images/catalogo/indice.json` e nella didascalia sul sito.

## Fonti non utilizzabili
| Fonte | Motivo |
|---|---|
| Ortofoto AGEA 2012–2024, TerraItaly 2003 e 2006–07 (WMS regionali) | Solo visualizzazione nel Geoportale; riproduzione vietata |
| Voli GAI 1954–55, IGM, RAF 1944–45 | Solo consultazione |
| Google Maps / Google Earth | Non redistribuibili |
| Copernicus CLMS (CORINE, Urban Atlas, HRL) | Download con account (EU Login/CDSE); da valutare con la proprietaria |
| USGS Landsat su AWS | Bucket a pagamento per il richiedente (requester-pays) |
| Archivio Giacomelli | Nessuna licenza dichiarata; riproduzioni solo su richiesta |
| Cartoteca e fototeca IUAV | Fotogrammi richiesti uno per volta via posta elettronica; nessuna licenza |
| Europeana | Richiede una chiave API (gratuita) intestata alla proprietaria |

## Acquisite nella seconda sessione
- Landsat Collection 2 L2 (Planetary Computer) e Sentinel-2 L2A (Earth Search): acquisite, scene
  documentate nel ramo `pipeline-reports` (`satellite-scenes.json`).
- Voli regionali 1982–1999 sul Comune: esclusi (solo indice di fotogrammi su stampa, senza licenza).
- Fonti delle storie e dei capitoli 04–06: elencate, con numero di pagina dove disponibile, nel
  frontmatter di ogni storia (`src/content/storie/*.md`), in `src/content/archivio.ts` e nelle
  schede di ricerca `research/storie/`. Conflitti tra fonti dichiarati nelle pagine.
- Immagini d'archivio: Wikimedia Commons, licenza (pubblico dominio, CC BY-SA 3.0/4.0) e autore
  letti dalla API a ogni aggiornamento (`scripts/etl/immagini.py`, `public/images/archivio/indice.json`).

## Fonti candidate (non ancora acquisite)
- Atlante della Laguna (CNR-ISMAR, `cigno.ve.ismar.cnr.it`): non raggiungibile, licenza non dichiarata.
- Batimetria multibeam 2013 di canali e bocche (IEDA, CC BY 4.0): utile per il capitolo 05.
