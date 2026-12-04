# KNOWN_LIMITATIONS.md

## Dati
- **Nessuna fotografia aerea storica nella mappa**: le ortofoto regionali non sono riutilizzabili;
  i fotogrammi aperti (voli regionali 1978–2013) non sono ortorettificati e non sono ancora acquisiti.
  La «macchina del tempo» per immagini richiede Landsat/Sentinel-2 (da acquisire).
- **GHSL a 100 m**: non mostra singoli edifici; sottostima il tessuto minuto di Venezia insulare;
  solo 1975, 1990, 2000 sono osservati.
- **Copertura del suolo**: cambi di metodo nel 2007 e dal 2021; i confronti sono affidabili solo
  entro la serie 2012–2020 e entro 2021–2023.
- **ISPRA**: stock 2006–2024 ricavati dai flussi netti dell'edizione 2026 (identità contabile);
  denominatore ISPRA (416,78 km²) diverso da quello Istat usato altrove (418,03 km²).
- **Popolazione**: le serie anagrafiche comunali non sono ancora caricate (sito protetto da anti-bot);
  il capitolo 03 è sospeso. GHS-POP non è mostrato come popolazione.
- **Quartieri**: nessun confine ufficiale riutilizzabile trovato; le schede sono per municipalità.
- **Laguna**: l'Atlante della Laguna non è raggiungibile dai runner; il capitolo 05 è sospeso.
- **Superfici**: le densità usano la superficie amministrativa (laguna compresa).

## Funzioni non ancora realizzate
Modalità «Che cosa è cambiato?» (mappe differenziali), selezione personalizzata di un'area,
ricerca di indirizzi, esportazione di immagini e animazioni, motore delle storie in
scrollytelling, capitoli 03–06, archivio partecipato. Nessuna di queste è mostrata nell'interfaccia.

## Tecnici
- Atlante: prestazioni misurate solo con WebGL software (vedi PERFORMANCE_REPORT.md).
- Le graduazioni delle coordinate si nascondono quando la mappa è ruotata (non sarebbero esatte).
- In modalità confronto il righello del tempo è sostituito dai due selettori di anno.
