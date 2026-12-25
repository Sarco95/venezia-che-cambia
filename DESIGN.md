# DESIGN.md — direzione artistica

## Il soggetto
Un secolo di trasformazioni del Comune di Venezia letto attraverso documenti reali: immagini
satellitari, celle GHSL da un ettaro, carte di copertura del suolo, serie anagrafiche.
Il compito primario del sito è far **vedere** un cambiamento e far capire **da quale dato** lo si vede.

## Seconda direzione (dicembre 2026): «Scansione + Ettaro»
La prima direzione («foglio di rilievo»: carta crema, Bodoni, ocra) è stata giudicata dalla
proprietaria vetusta e troppo simile a un'estetica generata. Sono state proposte tre direzioni con
dati reali (Ettaro, Scansione, Marea); la scelta è un incrocio:
- **dalla Scansione**: l'apertura è il satellite a tutto schermo, due estati separate da una linea
  che si trascina (anche da tastiera), anni giganti in carattere condensato ai lati della linea;
- **dall'Ettaro**: il Comune disegnato con le sue celle reali da 100 m, un punto per cella con area
  proporzionale alla superficie edificata. È il linguaggio grafico che dice da sé la precisione
  del dato («un punto non è un edificio») ed è anche il marchio;
- **dalla Marea**: i colori della laguna, verde d'acqua chiaro per le pagine e petrolio profondo
  per i campi scuri.

### Colore
| Nome (variabile CSS) | Hex | Ruolo |
|---|---|---|
| Petrolio (`--antracite`) | `#0A2A30` | campi scuri: atlante, mappe, sezione storie |
| Acqua chiara (`--carta`) | `#E3EBE7` | fondo delle pagine |
| Inchiostro (`--inchiostro`) | `#0B2F36` | testo (contrasto ≈ 12:1 sul fondo) |
| Inchiostro tenue (`--inchiostro-2`) | `#4A666C` | note e fonti (≥ 4,5:1) |
| Segnale (`--ocra`) | `#2A3CF5` sul chiaro, `#93A0FF` sullo scuro | **il cambiamento e il tempo scelto**: celle nuove, anno attivo, tacca attiva |
| Mattone (`--mattone`) | `#D9482B` | **solo nei dati**: perdita, artificializzazione |

I nomi storici delle variabili restano per non toccare decine di file; il significato è quello
della tabella. Ogni colore dell'interfaccia vuol dire una cosa sola.

### Tipografia
Una sola famiglia, **Archivo** (Omnibus-Type, OFL), variabile in peso (100–900) e larghezza
(62–125%), self-hosted:
- **espansa e pesante** (118%, 750–820) per titoli e marchio;
- **condensata** (64%, 720–800) per anni e grandi cifre: gli anni dell'apertura e del cartiglio,
  le misure, i numeri dei capitoli;
- **normale** per testo e interfaccia.
Niente maiuscoletto spaziato, niente monospazio, niente punti mediani come separatori.

### Movimento
1. Una sola sequenza non richiesta: all'apertura la linea della scansione scorre una volta verso
   il centro per mostrarsi; con `prefers-reduced-motion` resta ferma.
2. Tra epoche o date diverse non ci sono mai stati intermedi animati: le celle cambiano di colpo,
   il video passa per il nero, le immagini si confrontano solo affiancate.
3. Il resto del movimento risponde all'utente.

### Marchio
Nove celle da un ettaro: sette nel colore del testo, due nel colore del segnale, già costruite e
costruite dopo. Logotipo «Venezia che cambia» in Archivo espanso.

### Atlante
Il campo della mappa resta scuro (petrolio) con graduazioni delle coordinate reali, cartiglio
con anno condensato, fonte, sensore e risoluzione, righello con tacche solo negli anni documentati.
