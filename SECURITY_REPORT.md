# SECURITY_REPORT.md — 4 dicembre 2026

| Area | Stato |
|---|---|
| Segreti | Nessuna chiave o credenziale nel frontend né nel repository; la pipeline usa solo fonti anonime. Secret scanning e push protection di GitHub attivi. |
| CSP | Meta CSP generata da Astro con hash SHA-256 degli script inline: `default-src 'self'`, script solo dal sito e con hash, `worker-src 'self' blob:` (worker di MapLibre), `connect-src 'self'`, `object-src 'none'`, `form-action 'none'`. `frame-ancestors 'self'` via header Netlify. Attributi `style` ammessi (`style-src-attr 'unsafe-inline'`) per le posizioni calcolate di tacche e legende. |
| Header | `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` restrittiva, `X-Frame-Options: SAMEORIGIN` (netlify.toml). |
| XSS | Nessun HTML iniettato: React e Astro fanno l'escape; il JSON incorporato nella pagina di confronto ha `<` codificato; i contenuti editoriali sono nel codice, non inseriti dagli utenti. |
| URL | Lo stato nell'hash è validato: layer solo tra quelli del manifest, anni ricondotti a quelli documentati, coordinate e zoom limitati, territorio con regex `^[a-z0-9-]{1,40}$` (test unitari). |
| Pipeline | Nomi di file sanificati (`safe_name`, test contro il path traversal); solo URL `http(s)` da elenchi versionati; firma dei file verificata prima dell'uso; limite di dimensione per download; `subprocess` senza shell. |
| Dipendenze | `npm audit`: 0 vulnerabilità (produzione e sviluppo). Versioni Python bloccate in `scripts/requirements.txt`; lockfile npm. |
| Privacy | Nessun cookie, analytics, pixel o risorsa di terze parti; `localStorage` solo per il flag dell'introduzione. |
| CI | Workflow con permessi minimi (`contents: read` per le verifiche; `contents: write` solo per la pipeline dati che pubblica). |

Da completare: revisione periodica delle dipendenze (Dependabot è disattivato: attivarlo dalle
impostazioni del repository se desiderato).
