# File caricati a mano dalla proprietaria

Qui arrivano i file che i runner non possono scaricare (siti con protezione anti-bot, servizi
che rispondono 403). Il servizio ArcGIS del Comune **non va interrogato** dalla pipeline.

## Procedura per un futuro file del Comune (quartieri, sestieri, località, edifici…)
1. **Licenza prima di tutto.** Annotare in `SOURCES.md` la licenza dichiarata dal Comune (atto,
   pagina o risposta scritta). Senza licenza redistribuibile il file può servire solo a controlli
   interni e non entra in `public/`.
2. **Caricare il file originale** in `data/manual/<fonte>/` senza modificarlo (GeoJSON, GeoPackage
   o Shapefile zippato), con un `LEGGIMI.txt`: provenienza, data di scaricamento, sistema di
   riferimento dichiarato, nome dello strato.
3. **Registrare la fonte** in `scripts/etl/datasets.py` (tipo `manuale`, licenza, attribuzione):
   l'inventario calcola SHA-256 e dimensione.
4. **Elaborare** in `scripts/etl/process.py` con una funzione dedicata: riproiezione esplicita,
   controllo di validità delle geometrie, confronto delle superfici in EPSG:3035 con i confini
   Istat (scarto da dichiarare in METHODOLOGY.md se supera l'1%).
5. **Validare** in `scripts/etl/validate.py` (numero di elementi atteso, identificativi univoci,
   copertura del Comune) e pubblicare solo con la pipeline (`stage=publish`): mai copiare a mano
   in `public/data/`.
6. Non attribuire mai dati di un livello superiore a un livello inferiore (CLAUDE.md, principio 11).
