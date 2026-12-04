# METHODOLOGY.md

Metodo tecnico della pipeline (`scripts/etl/`). La versione divulgativa è la pagina
*Dati e metodologia* del sito (`src/pages/metodologia/index.astro`).

## Principi
- Le superfici si calcolano in proiezione equivalente: **EPSG:3035** (ETRS89-LAEA) per i vettori,
  la proiezione nativa **Mollweide (ESRI:54009)** per i raster GHSL, già equivalente. Mai in EPSG:3857.
- Denominatore territoriale unico: superficie amministrativa Istat al 1/1/2026 (laguna inclusa),
  418,03 km² calcolata in EPSG:3035. ISPRA usa un proprio riferimento (416,78 km², ricavato da
  stock e percentuale 2025): le percentuali ISPRA sono riportate così come pubblicate.
- Raster di classi e quantità: ricampionamento *nearest*, nodata preservato e distinto da zero.
- Ogni istante temporale porta la sua natura: `osservazione`, `interpolazione`, `stima`,
  `proiezione`, `documento`.

## Confini
- Comune: `Com01012026_WGS84.shp` (Istat), `PRO_COM_T = 027042`, `make_valid`.
- Municipalità: aree subcomunali Istat 2021, livello 1, `PRO_COM = 27042`, sei poligoni.
  Controllo: somma delle aree delle municipalità = area comunale (scarto 0,000% al 4/12/2026).

## GHSL
- Mosaico delle tile R4_C19 e R4_C20 sulla finestra del Comune (+2 km), per ogni epoca.
- Statistiche zonali con `exactextract` (copertura frazionaria esatta delle celle di bordo),
  somma dei m² edificati / abitanti stimati. Controllo: somma municipalità = totale comunale
  (tolleranza 0,1%).
- Tile per la mappa: quota edificata per classi (5–15, 15–30, 30–50, 50–75, >75%), celle sotto
  il 5% trasparenti; PNG con trasparenza in PMTiles, zoom 8–13.
- GHS-AGE: ritaglio della finestra dal mosaico globale, classi 1–10 (prima del 1975 … 2015–2020),
  0 = non edificato (trasparente), 255 = nodata.

## Copertura del suolo (CCS, Regione del Veneto)
- WFS GetFeature SHAPE-ZIP filtrato sul riquadro del Comune (EPSG:4326), poi ritaglio esatto
  sul confine comunale.
- Classe di 1° livello: `lc_i_lvl` (2007–2020) o `clc_lvl_1` (2021–2023).
- Superfici per classe nel Comune e per municipalità (overlay in EPSG:3035).
- Cambi di metodo dichiarati: 2007 (edizione «splus») e 2021 (nuova struttura Corine a 5 livelli).
- Tile vettoriali con tippecanoe (`-Z8 -z15`, `--detect-shared-borders`), attributi `l1`, `cod`, `descr`.

## Consumo di suolo (ISPRA, edizione 2026)
- Stock pubblicato: solo 2025. Flussi pubblicati: lordo, ripristino, netto per 2006–12, 2012–15,
  e annuali 2015–2025.
- Ricostruzione degli stock: S(t₀) = S(t₁) − N(t₀,t₁), dove N è il consumo netto pubblicato.
  È un'identità contabile della stessa edizione, non una stima; gli anni ricavati sono elencati in
  `anni_derivati` in `indicatori.json`.

## Validazioni incrociate (al 4/12/2026)
| Controllo | Esito |
|---|---|
| Σ municipalità GHSL = Comune (ogni epoca, edificato e popolazione) | superato |
| Σ aree municipalità = area Comune | 418,03 = 418,03 km² |
| GHS-POP 2020 (stima) vs residenti anagrafici | da completare quando saranno caricate le serie comunali |

## Aggiornamento e rollback
- `npm run data:download` → `process` → `validate` → `publish`; in CI il workflow `Pipeline dati`.
- `publish` copia in una cartella temporanea e la rinomina su `public/data` solo se la
  validazione è superata; la versione precedente va in `data/backup/<timestamp>`.
- In CI il commit dei dati avviene solo dopo una validazione superata; rollback con `git revert`
  del commit «Dati: aggiornamento validato».
