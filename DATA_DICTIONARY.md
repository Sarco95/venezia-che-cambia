# DATA_DICTIONARY.md

Artefatti pubblicati in `public/data/` (letti dal frontend).

## manifest.json
Schema validato da `src/lib/validation/manifest.ts` (Zod) a ogni build.

| Campo | Tipo | Significato |
|---|---|---|
| `schema` | 1 | versione del contratto |
| `generato_il` | ISO 8601 | data dell'elaborazione |
| `build_id` | stringa | id del run GitHub Actions |
| `fonti[]` | Fonte | id, nome, ente, url_pagina, url_download, licenza, url_licenza, attribuzione, acquisito_il, versione, periodo, stato, redistribuibile, note |
| `layers[]` | Layer | livelli della mappa (sotto) |
| `indicatori` | percorso | `indicatori.json` |
| `territori` | percorso | `territori.geojson` |
| `basemap` | oggetto | sorgente PMTiles, attribuzione, id fonte |

### Layer
| Campo | Significato |
|---|---|
| `id` | identificativo stabile, usato negli URL (`#l=`) |
| `gruppo` | immagini, costruito, suolo, popolazione, laguna, riferimento |
| `tipo` | `raster` (immagini), `raster-dati` (classi colorate), `vettoriale` |
| `codifica` | per i vettoriali `source-layer:proprietà` (es. `ccs:l1`) |
| `istanti[]` | anno, etichetta, natura, sorgente (PMTiles), risoluzione_m, note |
| `confronto_pixel` | se il confronto prima/dopo sovrapposto è ammesso |
| `legenda` | classi (valore, etichetta, colore) o scala continua |

## indicatori.json
Chiavi: `comune`, `m1` … `m6` (municipalità secondo `COD_ASC1` Istat).

| Campo | Unità | Fonte | Note |
|---|---|---|---|
| `area_km2` | km² | Istat | EPSG:3035, superficie amministrativa |
| `censimento_2021.POP21` | persone | Istat ASC 2021 | residenti al censimento permanente |
| `censimento_2021.FAM21` | famiglie | Istat | |
| `censimento_2021.ABI21` | abitazioni | Istat | |
| `censimento_2021.EDI21` | edifici | Istat | |
| `ghsl[].edificato_m2` | m² | GHS-BUILT-S | somma zonale |
| `ghsl[].popolazione_stimata` | persone | GHS-POP | stima modellistica |
| `ghsl[].natura` | — | GHSL | osservazione / interpolazione / proiezione |
| `ccs[anno][classe]` | ettari | CCS Regione | classi 1–5 del 1° livello Corine |
| `ispra.stock_ettari[anno]` | ettari | ISPRA 2026 | solo `comune`; 2025 pubblicato, altri derivati |
| `ispra.stock_percentuale[anno]` | % | ISPRA 2026 | sul riferimento ISPRA |
| `ispra.flussi[]` | ettari | ISPRA 2026 | voce, da, a, ettari |
| `ispra.anni_pubblicati`, `anni_derivati` | — | | trasparenza sulla ricostruzione |

## confini/
| File | Contenuto |
|---|---|
| `municipalita_venezia_2021.geojson` | 6 municipalità, Istat ASC 2021 livello 1, EPSG:4326, 7 decimali (alta precisione) |
| `municipalita_venezia_2011.geojson` | municipalità 2011 ricostruite aggregando i 12 quartieri Istat ASC 2011 secondo la legenda ufficiale del Comune |
| `quartieri_venezia_2011.geojson` | 12 quartieri (delimitazione 1997–2005), Istat ASC 2011, alta precisione |
| `municipalita_venezia_web.geojson` | versione 2021 semplificata con topologia condivisa, solo per la visualizzazione |
| `municipalita_venezia_metadata.json` | fonte, checksum, CRS e campi originali, controlli (validità, sovrapposizioni, lacune, copertura), confronto 2011–2021, scarto d'area della versione web |

Proprietà: `id` (`m1`…`m6` = `COD_ASC1`), `nome`, `area_amministrativa_km2` (EPSG:3035), `parti`.

## indicatori.json → superfici
`superfici.terre_km2` (classi CCS 1–3), `zone_umide_km2` (classe 4), `acque_km2` (classe 5),
`anno`: ripartizione della superficie amministrativa secondo l'ultima carta di copertura.

## territori.geojson
EPSG:4326, semplificato (tolleranza 0,00008°, ~7 m) solo per la visualizzazione.
Proprietà: `id`, `nome`, `tipo` (`comune`/`municipalita`), `area_km2` (calcolata prima della semplificazione).

## Classi della copertura del suolo (1° livello Corine)
| Codice | Classe |
|---|---|
| 1 | Superfici artificiali |
| 2 | Superfici agricole |
| 3 | Boschi e ambienti seminaturali |
| 4 | Zone umide |
| 5 | Corpi idrici |

## Classi GHS-AGE
1 prima del 1975 · 2 1975–80 · 3 1980–85 · 4 1985–90 · 5 1990–95 · 6 1995–2000 · 7 2000–05 ·
8 2005–10 · 9 2010–15 · 10 2015–20 · 0 non edificato · 255 nodata.
