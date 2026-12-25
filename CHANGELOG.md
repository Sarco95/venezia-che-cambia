# CHANGELOG.md

## 0.3.0 — 25 dicembre 2026
### Sito
- Nuovo stile (Archivo, colori di laguna) e homepage riordinata: prima le immagini, poi i dati.
- Pagine dei luoghi (`/luoghi/`), Venezia scomparsa (`/scomparsa/`), visore a schermo intero.
- 10 confronti fotografici curati con testo verificato.
### Dati
- Catalogo fotografico: 394 immagini con licenza verificata per 61 luoghi, dopo la revisione visiva.
- Controllo di regressione: la pipeline non pubblica più un manifest con livelli mancanti.
### Test
- 54 end-to-end (desktop e mobile) con axe anche sulle nuove pagine; 28 unitari; 10 pipeline.

## 0.2.0 — 5 dicembre 2026
### Dati
- Macchina del tempo satellitare: Landsat 1990–2026 (30 m) e Sentinel-2 2017–2026 (10 m).
- Prodotti di variazione: GHSL tra epoche osservate, transizioni CCS entro serie omogenee.
- Residenti per quartiere 1997–2025 e per località 2001–2025; statistiche GHSL e CCS per quartiere.
- Griglia GHSL per la misura di aree; immagini d'archivio Commons con licenza verificata.
### Sito
- «Che cosa è cambiato?», ricerca locale, «Misura un'area», esportazione PNG e video.
- Sei storie a scorrimento; capitoli 04, 05 e 06.
- Correzione: mappe ridotte a 300 px quando l'ordine dei CSS cambiava.
- Test: 28 unitari, 9 pipeline, 46 end-to-end (2 saltati su mobile per scelta) con axe.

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
