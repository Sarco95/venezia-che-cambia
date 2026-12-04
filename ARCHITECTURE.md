# ARCHITECTURE.md

## Scelta principale: Astro 7 statico + isole React
- Le pagine editoriali (capitoli, schede, metodologia) sono HTML statico generato al build,
  indicizzabile e leggibile senza JavaScript né WebGL; i grafici sono SVG generati lato server
  con D3 (moduli singoli), sempre accompagnati da tabelle.
- Solo l'atlante è un'isola React (`client:only`), caricata dove serve: la homepage pesa ~300 KB.
- Nessun backend: tutto è servito come file statici da Netlify (PMTiles con richieste HTTP Range).

Alternativa valutata: Vite + React SPA. Scartata perché la SEO e la leggibilità senza mappa sono
requisiti espliciti e l'80% delle pagine è editoriale.

## Flusso dei dati
```
fonti pubbliche ──(GitHub Actions: download, checksum, firma file)──> data/raw (cache CI)
   └─> inventory.md (struttura reale dei file)
   └─> process.py ──> data/processed (estratti) ──> data/staging/data (PMTiles, JSON, PNG)
   └─> validate.py ──(ok)──> publish.py (rinomina atomica) ──> public/data (commit su main)
public/data/manifest.json ──(Zod al build)──> pagine Astro + atlante
```
Il manifest è il contratto: il frontend non conosce le fonti, legge layer, anni, natura del
dato, legende e attribuzioni dal manifest. Un layer nuovo non richiede codice frontend.

## Atlante
- `controller.ts`: una istanza MapLibre per riquadro, mai ricreata. Al cambio d'anno cambia solo
  l'opacità (con transizione nativa); sono caricati l'istante corrente e i due adiacenti
  (precaricamento), gli altri vengono rimossi per liberare memoria GPU.
- `state.ts`: store unico (`useSyncExternalStore`) serializzato nell'hash dell'URL; ogni valore
  dell'URL è validato e ricondotto agli anni documentati.
- Confronto: seconda istanza creata solo in modalità confronto, sincronizzata su centro, zoom,
  rotazione; tendina (clip-path) o affiancato.
- Base cartografica self-hosted (estratto Protomaps/OSM, 23 MB) e glifi locali: nessuna
  richiesta a servizi terzi.

## Sicurezza
CSP con hash degli script generata da Astro (`security.csp`), `frame-ancestors` da header
Netlify; nessun segreto nel frontend; i dati dell'URL sono validati (vedi SECURITY_REPORT.md).

## Struttura delle cartelle
Vedi README.md. Le cartelle del brief non usate (es. `src/features/export`, `search`) sono
predisposte per le funzioni ancora da realizzare (PROJECT_STATUS.md).
