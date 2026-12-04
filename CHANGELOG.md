# CHANGELOG.md

## 0.1.0 — 4 dicembre 2026
Prima versione funzionante, non ancora pubblicata.

### Dati
- Censimento delle fonti con sonde automatiche dai runner GitHub (ramo `probe-results`).
- Pipeline riproducibile su GitHub Actions: 63 file acquisiti e verificati (GHSL BUILT-S, POP, AGE;
  ISPRA 2026; CCS Regione 2007–2023; Istat confini 2026 e aree subcomunali 2021; OSM/Protomaps).
- Indicatori per Comune e sei municipalità; tile PMTiles; pubblicazione atomica con validazione.

### Sito
- Direzione artistica «foglio di rilievo» (DESIGN.md): cartiglio, graduazioni reali, righello del tempo.
- Homepage con apertura su epoche documentate, saltabile e mostrata una sola volta.
- Atlante: livelli Superficie edificata (12 epoche), Epoca del costruito, Copertura del suolo
  (8 edizioni); riproduzione 20/60 s, velocità, loop, tastiera; confronto a tendina e affiancato;
  URL condivisibili; base cartografica e glifi self-hosted.
- Capitoli 01 e 02, schede delle municipalità, confronto tra territori, Dati e metodologia, Il progetto.
- Capitolo 03 con la serie anagrafica 1871–2025 caricata dalla proprietaria.
- Test: 21 unitari, 9 pipeline, 30 end-to-end con axe; CI su GitHub Actions.
