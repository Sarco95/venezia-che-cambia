# DESIGN.md — direzione artistica

## Il soggetto

Un secolo di trasformazioni del Comune di Venezia letto attraverso documenti reali:
fotogrammi aerei, ortofoto, carte tecniche, raster satellitari, serie anagrafiche.
Il pubblico è misto (cittadini, giornalisti, insegnanti, urbanisti) e il compito primario del
sito è far **vedere** un cambiamento e far capire **da quale documento** lo si vede.

Il materiale visivo del soggetto non è lo skyline: è il **foglio tecnico** — la tavoletta della
Carta Tecnica Regionale, il fotogramma con i numeri di volo a margine, la carta idrografica della
laguna con le batimetriche, il cartiglio in basso a destra che dice chi ha rilevato, quando e a che
scala. È lì che il progetto trova la sua identità.

## Tre direzioni valutate

### A. «Foglio di rilievo» — scelta
L'interfaccia è un foglio cartografico tecnico. La mappa occupa il campo del foglio; i margini
portano le **graduazioni delle coordinate reali** della vista corrente (si aggiornano con pan e
zoom); in basso a destra il **cartiglio** riporta anno, fonte, risoluzione, licenza e grado di
affidabilità del layer attivo. La timeline è una **scala grafica**: un righello su cui compaiono
tacche solo negli anni effettivamente documentati, quindi la distanza irregolare tra le tacche
diventa essa stessa informazione (si vede dove la documentazione si dirada).
Elemento memorabile: il cartiglio vivo + il righello del tempo con le tacche irregolari.
Funzione, non decorazione: il brief chiede che fonte, periodo e risoluzione siano sempre visibili
accanto al dato; il cartiglio è il modo cartograficamente nativo di farlo.

### B. «Lastra»
Camera oscura: provini a contatto, numeri di fotogramma sui bordi della pellicola, timeline come
striscia di negativi. Forte ma dipende dall'avere fotogrammi reali per ogni anno; senza, la
metafora mente. Scartata come direzione principale; il linguaggio del provino resta disponibile
per il capitolo 06 («La città scomparsa»), dove le fotografie ci sono per definizione.

### C. «Stratigrafia di marea»
Bande orizzontali come un'asta idrometrica o una carota di sedimenti; ogni epoca uno strato.
Troppo astratta come impianto generale, ma la sua idea migliore viene assorbita in A:
la **scala cromatica delle epoche** del costruito (prima epoca in cui una cella risulta edificata)
è costruita come una sequenza di strati, dal più antico (scuro, freddo) al più recente (chiaro,
caldo), e la legenda è disegnata come una sezione stratigrafica, non come una fila di quadratini.

## Token

### Colore
| Nome | Hex | Ruolo |
|---|---|---|
| Antracite | `#151C20` | campo della mappa, fondo dell'atlante |
| Carta | `#F1E9DA` | pagine editoriali, margini del foglio |
| Inchiostro | `#1E2A30` | testo su carta (contrasto 12,9:1 su Carta) |
| Blu laguna | `#1F4A5C` | acqua nella base cartografica, collegamenti, focus |
| Verde barena | `#9BC8C3` | stato attivo su fondo scuro, linee di confine |
| Ocra | `#D9AE72` | **solo il tempo**: anno selezionato, tacca attiva, cursore |
| Mattone | `#C85D4B` | **solo i dati**: aumento di suolo consumato / perdita |

Decisione rispetto al brief: la palette indicativa (carta antica + antracite + ocra + mattone)
rischia di cadere nel cliché «crema + serif + terracotta». Per evitarlo: il fondo dominante del
prodotto è l'antracite della mappa, non la carta; il mattone non è mai un colore d'accento
dell'interfaccia (niente pulsanti mattone) ma ha un significato fisso nei dati; l'ocra ha un solo
significato, il tempo. Ogni colore dell'interfaccia vuol dire una cosa sola.

Scale dati: sequenziali e divergenti scelte per daltonismo (derivate da cividis/viridis e da una
divergente blu-mattone con punto neutro chiaro), sempre con legenda numerica e alternativa testuale.

### Tipografia
- **Bodoni Moda** (variabile, asse ottico 6–96, OFL): titoli, anni, grandi numeri. È un Bodoni,
  cioè la tradizione tipografica italiana degli atlanti e delle tavole a stampa; l'asse ottico
  permette anni giganti ad alto contrasto e titoletti leggibili con lo stesso disegno.
- **Source Sans 3** (variabile, OFL): testo, interfaccia, dati. Cifre tabellari (`tnum`) per
  coordinate, valori e tabelle; nessun monospazio.
- Scala modulare 1,25 (terza maggiore) su base 17 px: 13,6 · 17 · 21,25 · 26,6 · 33,2 · 41,5 · 51,9 · 64,8.
  Gli anni del racconto usano la misura «display» fluida fino a 18 rem.
- Niente maiuscoletto spaziato sopra ai titoli; le etichette sono in tondo, minuscole iniziali.

### Layout
Atlante (desktop):
```
+--+--------------------------------------------------------+--+
|  | 45°30'                    45°31'                  45°32'|  |  <- graduazioni reali
|  |                                                        |  |
|  |                    CAMPO DELLA MAPPA                   |  |
|  |                                                        |  |
|  |                                         +-------------+|  |
|  |                                         | CARTIGLIO   ||  |
|  |                                         | 1954 · fonte||  |
|  +--------------------------------------------------------+  |
|   ‖   |      |  |  |  |  |  |    |    |        |         ▲    |  <- righello del tempo
+--------------------------------------------------------------+
```
Il pannello livelli è un margine sinistro ripiegabile, non un riquadro galleggiante.

Mobile: il foglio perde i margini graduati laterali (resta la graduazione superiore), il
cartiglio diventa una riga espandibile sopra il righello; il righello è scorrevole a pollice
con tacche da 44 px minimi.

Pagine editoriali: colonna di testo a sinistra (max 66 caratteri), margine destro largo per note
di fonte allineate al paragrafo (come note a margine di un atlante), immagini a tutta larghezza.

### Principi
1. Ogni elemento strutturale codifica un'informazione (graduazioni = coordinate vere; tacche =
   anni documentati; cartiglio = provenienza).
2. Una sola sequenza animata non richiesta dall'utente: l'apertura della homepage.
3. Il movimento risponde all'utente e mostra che cosa è cambiato (cambio anno, confronto).
4. Il sito deve essere bello anche fermo: con `prefers-reduced-motion` l'apertura diventa
   una composizione statica di due date.

## Logo
Marchio sintetico: due rettangoli sovrapposti e sfalsati, come due fogli di rilievo di date
diverse posati l'uno sull'altro, con l'area di sovrapposizione campita — la differenza tra due
tempi. Logotipo «Venezia che cambia» in Bodoni Moda a ottica alta.

## Revisioni
Registro dei cicli di revisione (screenshot in `tests/visual/`): vedi sezione in PROJECT_STATUS.md.
