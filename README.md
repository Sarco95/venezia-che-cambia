# Venezia che cambia

**Atlante interattivo delle trasformazioni urbane, ambientali e sociali del Comune di Venezia.**
*Il tempo lascia tracce. I dati le rendono visibili.*

Progetto civico indipendente, apartitico e senza scopo di lucro. Non è un sito del Comune di
Venezia né di altri enti. Stato dei lavori: [PROJECT_STATUS.md](PROJECT_STATUS.md).

## Struttura
| Cartella | Contenuto |
|---|---|
| `src/` | sito Astro 7 + isole React (mappa, timeline, confronto) |
| `src/features/map/` | atlante: controller MapLibre, stato, cartiglio, graduazioni |
| `src/features/timeline/` | righello del tempo (logica pura + componente) |
| `src/pages/` | pagine: home, atlante, trasformazioni, territori, metodologia, progetto, storie |
| `public/data/` | dati validati pubblicati dalla pipeline (manifest, PMTiles, indicatori) |
| `scripts/etl/` | pipeline Python: download, inventario, elaborazione, validazione, pubblicazione |
| `.github/workflows/` | `data.yml` (pipeline dati), `ci.yml` (verifiche), `probe.yml` (sonda fonti) |
| `tests/` | `unit/` (Vitest), `e2e/` (Playwright + axe), `etl/` (pytest) |

## Requisiti
- Node.js ≥ 22.23.4 e npm.
- Per la pipeline dati: Python ≥ 3.12, `pip install -r scripts/requirements.txt`, più
  `tippecanoe` e la CLI `pmtiles` (go-pmtiles). Su Windows usare WSL 2 (Ubuntu) oppure,
  più semplicemente, eseguire la pipeline su GitHub Actions (nessuna installazione locale).

## Comandi
```bash
npm ci                 # installa le dipendenze
npm run dev            # sviluppo locale su http://localhost:4321
npm run lint           # ESLint + Prettier
npm run typecheck      # astro check (TypeScript strictest)
npm test               # test unitari (Vitest)
npm run test:etl       # test della pipeline (pytest)
npm run test:e2e       # test end-to-end e accessibilità (Playwright + axe)
npm run build          # build statica in dist/
npm run preview        # anteprima della build
npm run data:download  # scarica le fonti in data/raw (checksum, ripresa, verifica formato)
npm run data:process   # elabora in data/staging
npm run data:validate  # controlli di qualità
npm run data:publish   # sostituzione atomica di public/data (con backup)
npm run data:sources   # rigenera data/manifests/sources.json e la tabella di SOURCES.md
```
`npm run test:e2e` usa il Chromium di Playwright (`npx playwright install chromium`); in
alternativa un Chrome già installato: `PW_CHROME=/percorso/chrome npm run test:e2e`.

## Aggiornare i dati (consigliato: GitHub Actions)
1. GitHub → *Actions* → **Pipeline dati** → *Run workflow*.
2. Fase `inventory` per controllare i file, `process` per elaborare senza pubblicare,
   `publish` per pubblicare. Il workflow gira anche il 3 di ogni mese.
3. Report, inventari e log sono sul ramo `pipeline-reports`. `public/data` su `main` cambia
   solo se tutti i controlli sono superati (commit «Dati: aggiornamento validato»).

**File del Comune di Venezia**: il sito comunale blocca i download automatici. Scaricare a
mano i file indicati in `data/manual/cve-popolazione/LEGGIMI.txt` e caricarli nella stessa
cartella su GitHub (*Add file → Upload files*): la pipeline li userà al run successivo.

## Ripristinare una versione precedente dei dati
`git revert <commit «Dati: aggiornamento validato»>` e push: Netlify ripubblica la versione
precedente. In locale, `publish` conserva anche le versioni sostituite in `data/backup/`.

## Aggiungere un livello cartografico
1. Registrare la fonte in `scripts/etl/sources.py` (licenza e attribuzione verificate) e i file in
   `scripts/etl/datasets.py`.
2. Scrivere il passo di elaborazione in `scripts/etl/process.py` che produca PMTiles in
   `data/staging/data/` e restituisca la definizione del layer (vedi `tile_ghsl_age`).
3. Aggiungerlo a `risultati["layers_extra"]`: `manifest_build.py` lo inserisce nel manifest,
   `validate.py` controlla file, licenze e ordine degli anni. Nessuna modifica al frontend:
   la mappa legge i layer dal manifest.

## Aggiungere una storia
Il motore narrativo non è ancora implementato (vedi PROJECT_STATUS.md). Le storie saranno file
Markdown/MDX in `src/content/storie/` con frontmatter di passi (vista, anno, layer, fonti).

## Pubblicare su Netlify
Vedi [DEPLOYMENT.md](DEPLOYMENT.md).

## Documentazione
[ARCHITECTURE](ARCHITECTURE.md) · [DESIGN](DESIGN.md) · [SOURCES](SOURCES.md) ·
[DATA_AUDIT](DATA_AUDIT.md) · [METHODOLOGY](METHODOLOGY.md) · [LICENSES](LICENSES.md) ·
[DATA_DICTIONARY](DATA_DICTIONARY.md) · [TEST_REPORT](TEST_REPORT.md) ·
[PERFORMANCE_REPORT](PERFORMANCE_REPORT.md) · [SECURITY_REPORT](SECURITY_REPORT.md) ·
[DEPLOYMENT](DEPLOYMENT.md) · [KNOWN_LIMITATIONS](KNOWN_LIMITATIONS.md) · [CHANGELOG](CHANGELOG.md)
