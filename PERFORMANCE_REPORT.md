# PERFORMANCE_REPORT.md — 4 dicembre 2026

Misure con Lighthouse 13.7 (profilo mobile predefinito: rete e CPU rallentate), build di
produzione servita da `astro preview`, Chrome 158 headless con WebGL **software** (SwiftShader).

| Pagina | Prestazioni | Accessibilità | Best practice | SEO | LCP | CLS | TBT | Peso |
|---|---|---|---|---|---|---|---|---|
| Homepage | 100 | 100 | 100 | 100 | 1,7 s | 0 | 0 ms | 297 KiB |
| Atlante | 60 | 100 | 100 | 100 | 3,8 s | 0 | 2.580 ms | 867 KiB |
| Scheda Mestre-Carpenedo | 100 | 100 | 100 | 100 | 0,8 s | 0 | 0 ms | 84 KiB |

**Obiettivi non ancora raggiunti sull'atlante** (LCP ≤ 2,5 s, interazione fluida): il tempo di
blocco è dominato dall'avvio di MapLibre e dal rendering WebGL software, che in questo ambiente
di test non ha GPU. Va rimisurato su dispositivi reali di fascia media; interventi previsti:
- divisione del bundle (React 212 KB + MapLibre ~1,1 MB non compressi) e caricamento posticipato
  dei pannelli;
- stato di caricamento statico (aggiunto dopo la misura, da rimisurare).

## Budget
| Voce | Budget | Attuale |
|---|---|---|
| JS iniziale pagine editoriali | ≤ 30 KB | ~10 KB (menu, confronto) |
| JS atlante (non compresso) | ≤ 1,4 MB | 1,34 MB + worker 0,5 MB |
| Immagini homepage | ≤ 400 KB | 4 PNG a 16 colori, 38–44 KB l'una (164 KB in tutto; differite tranne la prima) |
| Singolo file di dati | ≤ 95 MB | max 23 MB (base OSM) |
| Dati pubblicati totali | ≤ 900 MB | 63 MB |
| Tile per vista iniziale | — | da misurare su dispositivo reale |

## Scelte che pesano a favore
Font self-hosted in WOFF2 (4 file, 157 KB, `font-display: swap`, due precaricati); grafici SVG
lato server; nessun servizio terzo; PMTiles con richieste Range (una sola connessione per
archivio); solo l'istante corrente e i due adiacenti caricati in GPU; animazione dell'apertura
saltata con `prefers-reduced-motion` e con `Save-Data`.
