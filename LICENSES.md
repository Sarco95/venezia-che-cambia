# LICENSES.md

Le licenze sono distinte per tipo di materiale. Nessuna licenza generale del progetto
prevale su quelle dei singoli materiali.

## Codice del sito
**Da scegliere a cura della proprietaria** (vedi DEPLOYMENT.md). Finché non è scelta, il
repository pubblico non concede diritti di riuso del codice oltre a quelli di legge.

## Dati (in `public/data/`)
| Dataset | Licenza | Attribuzione richiesta |
|---|---|---|
| GHS-BUILT-S, GHS-POP R2023A; GHS-AGE R2025A | CC BY 4.0 | citazioni con DOI (vedi SOURCES.md); indicare le modifiche |
| Consumo di suolo ISPRA/SNPA 2026 | CC BY 4.0 | © Report ambientali SNPA, 50/2026 – ISBN 978-88-448-0443-5 |
| Carta di copertura del suolo, Regione del Veneto | IODL 2.0 | Regione del Veneto – L.R. n. 28/76 – Formazione della Carta Tecnica Regionale |
| Confini e basi territoriali Istat | CC BY 4.0 | Fonte: Istat |
| Carte U.S. Army Map Service 1:50.000 (1944), fogli 51-I e 51-II | Pubblico dominio (governo USA) | Scansione Perry-Castañeda Library, University of Texas |
| JRC Global Surface Water v1.4 (transitions) | uso libero con citazione (Copernicus) | Pekel et al., Nature 540, 2016 |
| OpenStreetMap (base cartografica) | ODbL 1.0 | © OpenStreetMap contributors — il database derivato resta ODbL |
| Serie demografiche Comune di Venezia (quando caricate) | riproduzione con citazione | Comune di Venezia - Servizio Elettorale e Leva Militare, Statistica |

Gli elaborati derivati (indicatori, tile, confini semplificati) sono distribuiti alle stesse
condizioni delle fonti da cui derivano. Le attribuzioni sono mostrate accanto a ogni mappa
(cartiglio e riga di attribuzione) e nella pagina *Dati e metodologia*.

## Materiali esclusi dalla build pubblica
Ortofoto AGEA/TerraItaly (tutti i diritti riservati), voli GAI/IGM/RAF, immagini Google.

## Caratteri (in `public/fonts/` e `public/glyphs/`)
| Carattere | Licenza | File |
|---|---|---|
| Archivo (Omnibus-Type) | SIL OFL 1.1 | `public/licenses/OFL-Archivo.txt` |
| Noto Sans (glifi SDF della mappa, da protomaps/basemaps-assets) | SIL OFL 1.1 | `public/licenses/OFL-NotoSans-glyphs.txt` |

## Librerie
| Libreria | Licenza |
|---|---|
| MapLibre GL JS 6 | BSD-3-Clause (`public/licenses/MapLibre-GL-JS.txt`) |
| PMTiles (JS) | BSD-3-Clause |
| React 19 | MIT |
| Astro 7 | MIT |
| D3 (d3-scale, d3-shape, d3-array, d3-format) | ISC |
| Zod | MIT |
| Pipeline Python: rasterio, GDAL, geopandas, shapely, pyproj, exactextract, rio-pmtiles, pandas, numpy | BSD/MIT/Apache |
| tippecanoe | BSD-2-Clause |

## Immagini
Il sito non contiene fotografie. Le immagini dell'apertura sono rese dai dati GHSL (CC BY 4.0)
e dai confini Istat (CC BY 4.0) dalla pipeline.
