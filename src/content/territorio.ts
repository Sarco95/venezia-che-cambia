/**
 * Percorso guidato della macchina del tempo territoriale. Ogni tappa inquadra un luogo, sceglie
 * le due date da confrontare e, se serve, il cambiamento da evidenziare. I testi dicono ciò che si
 * vede nelle due immagini e ciò che le fonti documentano; le cifre «nel riquadro» sono calcolate
 * sul livello JRC Global Surface Water (1984–2021) entro il rettangolo della tappa.
 * Gli identificativi delle date sono quelli costruiti in src/pages/territorio/index.astro.
 */
import type { Tappa } from '../features/territorio/tipi';

export const TAPPE: Tappa[] = [
  {
    id: 'comune',
    titolo: 'Ottant’anni di territorio',
    zona: 'Il Comune',
    riquadro: [12.2, 45.335, 12.455, 45.53],
    prima: 'carta-1944',
    dopo: 'sentinel-2-2026',
    testo:
      'A sinistra la carta topografica stampata dall’esercito americano nel 1944, ricavata dai rilievi italiani e aggiornata con foto aeree del 1943. A destra il satellite Sentinel-2 nell’estate 2026. La carta è un disegno, non una fotografia, ed è posizionata con un errore di qualche decina di metri: serve a riconoscere ciò che c’era e ciò che non c’era ancora.',
    fonti: ['U.S. Army Map Service, fogli 51-I e 51-II (1944)', 'Copernicus Sentinel-2'],
  },
  {
    id: 'mestre',
    titolo: 'Mestre, dai campi alla città',
    zona: 'Mestre e Carpenedo',
    riquadro: [12.205, 45.472, 12.275, 45.5],
    prima: 'carta-1944',
    dopo: 'sentinel-2-2026',
    testo:
      'Nel 1944 Mestre è un centro raccolto attorno alla piazza e alla ferrovia, circondato da campi, fossi e case sparse. Aveva perso l’autonomia comunale nel 1926; il piano regolatore del 1962 consentì di costruire oltre il margine urbano. Quasi tutti i campi della carta, oggi, sono quartieri.',
    fonti: [
      'M. de Fanis, «Analisi di un territorio», Insula Quaderni',
      'carta AMS 1944',
      'Sentinel-2 2026',
    ],
  },
  {
    id: 'marghera',
    titolo: 'Il porto costruito sulle barene',
    zona: 'Marghera',
    riquadro: [12.215, 45.418, 12.3, 45.47],
    prima: 'carta-1944',
    dopo: 'sentinel-2-2026',
    testo:
      'Nel 1944 la Prima zona industriale, nata dalla convenzione del 1917, è già scavata nei suoi canali; a sud e a ovest la carta disegna ancora barene, valli e campi. Lì dal 1950 entra in produzione la Seconda zona. Il canale Malamocco–Marghera, che porta le petroliere attraverso la laguna senza passare da San Marco, fu scavato soprattutto tra il 1966 e il 1968.',
    fonti: [
      'G. Zazzara, Italia contemporanea 284 (2017)',
      'Provveditorato OO.PP., studio sul canale Malamocco–Marghera (va.mite.gov.it)',
      'carta AMS 1944',
    ],
  },
  {
    id: 'tronchetto',
    titolo: 'Un’isola dove c’era acqua',
    zona: 'Venezia',
    riquadro: [12.29, 45.432, 12.33, 45.45],
    prima: 'carta-1944',
    dopo: 'sentinel-2-2026',
    testo:
      'Accanto a piazzale Roma, nel 1944, la carta mostra soltanto laguna e i moli della stazione marittima. Il Tronchetto, l’«isola nuova» dei parcheggi, è un’isola artificiale costruita negli anni Sessanta.',
    fonti: ['Wikipedia, voce «Tronchetto»', 'carta AMS 1944', 'Sentinel-2 2026'],
  },
  {
    id: 'san-giuliano',
    titolo: 'Dalle barene al parco',
    zona: 'Mestre e Carpenedo',
    riquadro: [12.25, 45.46, 12.3, 45.488],
    prima: 'carta-1944',
    dopo: 'sentinel-2-2026',
    testo:
      'Nella carta del 1944 il bordo della laguna verso Venezia è fatto di barene e canali. Negli anni Sessanta vi finiscono le scorie di Porto Marghera; dopo un concorso e un piano guida, il parco di San Giuliano apre per parti tra il 2001 e il 2004 ed è ancora in ampliamento.',
    fonti: ['V. Resto, Insula Quaderni', 'Comune di Venezia, relazione 2024', 'carta AMS 1944'],
  },
  {
    id: 'sacche',
    titolo: 'Le sacche: la città che cresce sull’acqua',
    zona: 'Giudecca e Castello',
    riquadro: [12.29, 45.418, 12.37, 45.44],
    prima: 'carta-1944',
    dopo: 'sentinel-2-2026',
    testo:
      'Sant’Elena, a est, e Sacca Fisola, all’estremità della Giudecca, sono terreni ricavati dalla laguna tra Otto e Novecento. Nel 1944 la carta le disegna già: Sant’Elena è urbanizzata dal 1923, Sacca Fisola lo sarà dal 1956. Confronta il loro margine con quello di oggi.',
    fonti: ['S. Barizza (2011)', 'P. Gardin, Insula Quaderni', 'carta AMS 1944'],
  },
  {
    id: 'tresse',
    titolo: 'Un’isola fatta di fanghi',
    zona: 'Laguna centrale',
    riquadro: [12.245, 45.41, 12.3, 45.445],
    prima: 'carta-1944',
    dopo: 'sentinel-2-2026',
    sovrapposizione: 'acqua-terra',
    testo:
      'L’isola delle Tresse è stata costruita per accogliere i sedimenti dragati dai canali portuali. Nella carta del 1944 al suo posto c’è acqua bassa con il canale delle Tresse. In arancione la laguna diventata terra tra il 1984 e il 2021: circa 20 ettari nel riquadro.',
    fonti: [
      'Ministero dell’Ambiente, documentazione VIA (va.mite.gov.it)',
      'JRC Global Surface Water',
    ],
  },
  {
    id: 'tessera',
    titolo: 'L’aeroporto sul bordo della laguna',
    zona: 'Favaro Veneto',
    riquadro: [12.32, 45.485, 12.38, 45.52],
    prima: 'carta-1944',
    dopo: 'sentinel-2-2026',
    sovrapposizione: 'acqua-terra',
    testo:
      'Dove oggi c’è la pista dell’aeroporto, la carta del 1944 segna campi, la strada per Tessera e, sul bordo della laguna, le «Barene di Tessera». In arancione la superficie che era acqua permanente nel 1984 e non lo è più nel 2021: circa 37 ettari nel riquadro, quasi tutti a sud-est della pista. Il dato satellitare registra il passaggio da acqua a terra, non dice se si tratti di riempimenti o di barene.',
    fonti: [
      'U.S. Army Map Service, foglio 51-I (1944)',
      'JRC Global Surface Water',
      'Sentinel-2 2026',
    ],
  },
  {
    id: 'lido',
    titolo: 'Il MOSE alla bocca di Lido',
    zona: 'Lido',
    riquadro: [12.38, 45.405, 12.45, 45.445],
    prima: 'landsat-1990',
    dopo: 'sentinel-2-2026',
    sovrapposizione: 'acqua-terra',
    testo:
      'I lavori per le barriere mobili iniziano il 14 maggio 2003; il 3 ottobre 2020 il MOSE si alza per la prima volta. Alla bocca di Lido è comparsa un’isola artificiale al centro del canale e i moli si sono allargati: in arancione circa 23 ettari di acqua diventati terra tra il 1984 e il 2021.',
    fonti: [
      'Camera dei Deputati, dossier MOSE (2011)',
      'Sky TG24, 3/10/2020',
      'JRC Global Surface Water',
    ],
  },
  {
    id: 'laguna-nord',
    titolo: 'Le barene che si assottigliano',
    zona: 'Laguna nord',
    riquadro: [12.36, 45.46, 12.5, 45.53],
    prima: 'landsat-1990',
    dopo: 'sentinel-2-2026',
    sovrapposizione: 'acqua-terra',
    testo:
      'Attorno a Burano e Torcello, in azzurro, le superfici che nel 1984 erano terra e nel 2021 sono acqua: circa 157 ettari d’acqua permanente e 577 d’acqua stagionale nel riquadro. Le barene si allagano con la marea, che il satellite non separa del tutto: va letto come tendenza, non come misura del singolo bordo.',
    fonti: ['JRC Global Surface Water', 'L. D’Alpaos (2010) per la storia delle barene'],
  },
];
