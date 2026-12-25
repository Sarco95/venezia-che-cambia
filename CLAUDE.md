# CLAUDE.md — vincoli permanenti di "Venezia che cambia"

Atlante interattivo delle trasformazioni urbane, ambientali e sociali del Comune di Venezia.
Progetto civico, indipendente, apartitico, senza scopo di lucro. Tutto in italiano.
Non è un sito del Comune di Venezia e non deve suggerire affiliazioni inesistenti.

## Principi inderogabili (sintesi del brief)
1. Nessun dato, anno, fonte, collegamento o statistica inventati o simulati.
2. Nessuna fotografia storica generata o "ricostruita" con AI; nessun morphing tra date.
3. Ogni interpolazione, stima o proiezione è dichiarata come tale (GHSL: le epoche
   successive all'ultima osservazione sono proiezioni).
4. Precisione geografica mai superiore a quella del dato (una cella GHSL non è un edificio).
5. Nessun pulsante decorativo, nessuna funzione dichiarata se non funziona, nessun placeholder
   in produzione: se il dato manca, la funzione si disattiva e lo dice.
6. Nessuna API a pagamento, nessuna chiave nel frontend, nessun tracciamento, nessun cookie
   non necessario. Nessun servizio a pagamento attivato senza autorizzazione della proprietaria.
7. Entra nella build pubblica solo materiale con licenza verificata e redistribuibile.
8. Aggiornamenti dati atomici: mai sovrascrivere l'ultimo dataset valido senza che tutti i
   controlli siano superati; rollback sempre possibile.
9. Superfici calcolate in proiezione metrica (EPSG:32633 / EPSG:6708 o equivalente), mai in 3857.
   Raster: nodata ≠ 0, resampling "nearest"/"sum" per classi e quantità, mai bilineare su classi.
10. Stock ≠ flussi; superficie edificata ≠ suolo consumato; popolazione anagrafica ≠ censuaria.
11. Nessun dato di un livello territoriale attribuito a un livello inferiore (es. municipalità →
    quartiere).

## Ambiente
- Lo spazio di lavoro di Claude raggiunge solo GitHub e i registri npm/pip. I download dai
  portali istituzionali avvengono **solo** tramite GitHub Actions (`.github/workflows/`).
- La proprietaria lavora da Windows senza Node.js locale: build e test girano in CI/Netlify.
- Netlify: Node >= 22.23.4 (vedi `netlify.toml`).

## Architettura
- Astro 7 (output statico) + isole React 19 + TypeScript strict(est).
- MapLibre GL JS 6 + PMTiles; D3 (moduli singoli) per i grafici.
- Font self-hosted in `public/fonts/` (Archivo variabile in peso e larghezza — OFL).
- Pipeline dati Python in `scripts/etl/`, separata dal frontend; il frontend legge solo
  `public/data/` (artefatti validati) attraverso `public/data/manifest.json`.
- Dati originali e intermedi (`data/raw`, `data/processed`) non vanno mai nel repository.

## Stile
- Nessun gradiente viola/blu, glassmorphism, griglie di card, emoji, etichette in maiuscoletto
  sopra ogni titolo, frecce "→" nei pulsanti. Vedi DESIGN.md.
- Rispettare `prefers-reduced-motion`; niente scroll hijacking.

## Stato
Lo stato corrente, le decisioni prese e il lavoro rimanente sono in PROJECT_STATUS.md:
aggiornarlo alla fine di ogni sessione.
