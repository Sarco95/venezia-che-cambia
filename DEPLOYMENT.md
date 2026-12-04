# DEPLOYMENT.md — pubblicazione su Netlify

Il sito è statico e pronto per Netlify; **non è ancora stato pubblicato**. La pubblicazione,
la scelta del dominio e ogni servizio a pagamento restano decisioni della proprietaria.

## Da completare prima della pubblicazione
1. **Gestore del sito**: nome e contatto in `src/site.config.ts` (campi `nome`, `contatto`).
   Il progetto non inventa questi dati; finché sono vuoti la pagina *Il progetto* non li mostra.
2. **Licenza del codice**: scegliere (es. MIT, EUPL-1.2, AGPL-3.0), aggiungere il file `LICENSE`
   e compilare `licenzaCodice` in `src/site.config.ts`.
3. **Indirizzo definitivo**: impostare la variabile d'ambiente `SITE_URL` su Netlify
   (es. `https://venezia-che-cambia.netlify.app`): abilita URL canonici, Open Graph e sitemap.
4. **Immagine Open Graph** (`public/og.png`, 1200×630): da generare dai dati (vedi PROJECT_STATUS).
5. Capitoli 03–06 e storie: oggi marcati «in preparazione» (vedi PROJECT_STATUS).

## Collegare il repository (una volta)
1. Netlify → *Add new project* → *Import an existing project* → GitHub → `Sarco95/venezia-che-cambia`.
2. Le impostazioni sono lette da `netlify.toml`: build `npm ci && npm run build`, cartella `dist`,
   Node 22.23.5.
3. *Deploy*. Ogni push su `main` (compresi i commit automatici dei dati) ripubblica il sito.

## Verifiche dopo il primo deploy
- `curl -I -H "Range: bytes=0-126" https://<sito>/data/ghsl/edificato_1975.pmtiles` → `206 Partial Content`.
- Header `Cache-Control` su `/data/*` (1 ora, rivalidazione) e su `/_astro/*` (immutabile).
- Console del browser senza errori CSP sull'atlante.

## Limiti del piano gratuito
I dati pubblicati occupano 63 MB; una visita completa all'atlante scarica alcuni MB di tile.
Verificare nel pannello Netlify i limiti di banda del piano in uso: se il traffico crescesse,
valutare con la proprietaria uno storage separato compatibile con le richieste Range.
Nessun servizio a pagamento è stato attivato.
