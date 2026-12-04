# DATA_AUDIT.md — audit dei dati (4 dicembre 2026)

## Acquisizione (run GitHub Actions 47400695256)
63 file acquisiti, 0 errori. Per ogni file: firma verificata (ZIP/XLSX = `PK\x03\x04`, mai
pagine HTML), dimensione confrontata con `Content-Length`, SHA-256 registrato in
`data/manifests/downloads.json` (ramo `pipeline-reports`, `reports/downloads.json`).

| Fonte | File | Volume |
|---|---|---|
| GHS-BUILT-S | 24 tile (12 epoche × R4_C19, R4_C20) | ~730 MB |
| GHS-POP | 24 tile | ~1,8 GB |
| GHS-AGE | 1 archivio globale | 693 MB |
| ISPRA | xlsx dati principali 2026 | 1,7 MB |
| Istat | Limiti01012026, ASC_21, Comuni_2021 | ~140 MB |
| CCS Regione | 8 estrazioni WFS (2007–2023) | ~140 MB |

## Classificazione delle fonti
| Stato | Fonti |
|---|---|
| Acquisita e validata | GHS-BUILT-S, GHS-POP, GHS-AGE, ISPRA 2026, CCS 2007–2023, Istat confini 2026, Istat ASC 2021, OSM/Protomaps |
| Acquisita con limitazioni | Serie demografiche Comune (6 ODS caricati a mano dalla proprietaria il 4/12/2026; elaborata la serie per grandi zone 1871–2025, le altre da elaborare) |
| Disponibile ma non ancora acquisita | Landsat (Planetary Computer), Sentinel-2 (Earth Search), fotogrammi Aerofototeca 1978–2013, sezioni censuarie Istat 2021 di Venezia (scaricate, non elaborate) |
| Consultabile ma non redistribuibile | Ortofoto AGEA/TerraItaly, voli GAI/IGM/RAF |
| Non raggiungibile | dati.venezia.it, portale urbanistica comunale, Atlante della Laguna (CNR-ISMAR), mappe raster ISPRA (sinanet) |
| Licenza non verificata | CCS anni diversi dal 2012 (IODL 2.0 dichiarata in generale dall'IDT2 e nei metadati 2012) |
| Non utilizzabile senza account | Copernicus CLMS (CORINE, Urban Atlas, HRL) |

## Controlli di qualità superati
- Confine comunale: 1 poligono `027042`, geometria valida, 418,03 km² (EPSG:3035).
- Municipalità: 6 poligoni; somma aree = area comunale (scarto 0,000%).
- GHSL: per ogni epoca, somma delle municipalità = totale comunale (tolleranza 0,1%).
- ISPRA: gli stock ricostruiti rispettano esattamente i flussi netti pubblicati (test `tests/etl`).
- CCS: tutte le classi di 1° livello riconosciute (1–5), nessun poligono senza classe.
- Popolazione per zone: centro storico + estuario + terraferma = totale in tutti gli 82 anni.
- Manifest: tutte le fonti dei layer redistribuibili, anni in ordine, file presenti, PMTiles validi.

## Confini delle municipalità (`public/data/confini/`)
| Controllo | 2021 (Istat ASC liv. 1) | 2011 (12 quartieri Istat aggregati) |
|---|---|---|
| Geometrie valide | sì | sì |
| Sovrapposizioni | 0 m² | 0 m² |
| Lacune rispetto al confine comunale 2026 | 0 m² | 2,51 km² |
| Copertura del Comune | 100% | 99,40% |

Confronto 2011–2021 (differenza simmetrica): m1 0,01%, m3 0,05%, m4 0,16%, m5 0,14%,
m6 0,09%, **m2 Lido-Pellestrina 3,32% (2,51 km²)**, che coincide con la lacuna del 2011 rispetto
al confine attuale; la causa (linea di costa o confine a mare) non è documentata dalla fonte.
Versione web: scarto d'area massimo 0,039%. Il servizio ArcGIS del Comune (fonte primaria
indicata dalla proprietaria) ha risposto 403: non usato.

## Valori principali (Comune)
| Indicatore | Valore | Fonte |
|---|---|---|
| Edificato 1975 / 1990 / 2000 (osservati) | 1.997 / 2.079 / 2.255 ha | GHSL |
| Edificato 2020 (interpolato) | 2.470 ha | GHSL |
| Popolazione stimata 2020 | 262.433 | GHS-POP (stima) |
| Suolo consumato 2025 | 7.181,5 ha | ISPRA 2026 |
| Superfici artificiali 2012 → 2020 | 8.236 → 8.317 ha | CCS Regione |

## Scostamenti da indagare
- Superficie comunale: 418,03 km² (Istat 2026, EPSG:3035) contro 416,78 km² implicita in ISPRA.
  Differenza dello 0,3%, attribuibile a confini e proiezioni diverse; percentuali ISPRA riportate
  come pubblicate.
- GHS-POP contro anagrafe comunale: 1975 → 303.129 stimati contro 364.550 residenti (−16,8%);
  2020 → 262.433 contro 256.146 (+2,5%). La stima modellistica sottovaluta fortemente la
  popolazione degli anni Settanta: il sito non usa GHS-POP come popolazione, solo l'anagrafe.
