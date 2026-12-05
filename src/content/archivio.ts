/**
 * Archivio dei luoghi scomparsi o trasformati (capitolo 06). Ogni voce ha posizione, cronologia,
 * descrizione e fonti verificate (research/storie/). Le immagini sono solo fotografie o stampe
 * autentiche da Wikimedia Commons con licenza letta dalla API (scripts/etl/immagini.py): se manca
 * un'immagine libera, la voce lo dichiara invece di sostituirla.
 * Le coordinate indicano il luogo con precisione da quartiere, non il perimetro dell'edificio.
 */
export interface VoceArchivio {
  id: string;
  nome: string;
  dove: string;
  lng: number;
  lat: number;
  stato: 'scomparso' | 'trasformato' | 'in attesa';
  cronologia: { anno: string; evento: string; fonte: number }[];
  descrizione: string;
  /** id dell'immagine in public/images/archivio/indice.json */
  immagine?: string;
  fonti: { titolo: string; url: string }[];
}

export const ARCHIVIO: VoceArchivio[] = [
  {
    id: 'ospedale-umberto-primo',
    nome: 'Ospedale Umberto I',
    dove: 'Mestre, area di Castelvecchio',
    lng: 12.2378,
    lat: 45.4954,
    stato: 'in attesa',
    cronologia: [
      { anno: '1906', evento: 'Inaugurazione, il 16 aprile', fonte: 1 },
      { anno: '2008', evento: 'Primi reparti del nuovo ospedale dell’Angelo, a maggio', fonte: 1 },
      {
        anno: '2008',
        evento: 'Chiude l’ultimo reparto, il pronto soccorso, il 14 giugno',
        fonte: 2,
      },
      {
        anno: '2024',
        evento: 'Il Consiglio comunale adotta il Masterplan Castelvecchio',
        fonte: 3,
      },
    ],
    descrizione:
      'Per un secolo l’ospedale della terraferma. Dal trasferimento all’Angelo l’area, nel centro di Mestre, è rimasta inutilizzata; il progetto di recupero è ancora discusso.',
    fonti: [
      {
        titolo: 'Finestre sull’Arte, sull’ex ospedale Umberto I',
        url: 'https://www.finestresullarte.info/attualita/mestre-progetto-riqualificazione-ex-ospedale-umberto-i-divide-citta',
      },
      {
        titolo: 'Consiglio comunale di Venezia, interrogazione n. 681',
        url: 'https://consiglio2020.comune.venezia.it/pdf/atti_ispettivi/1/663_interrogazione_681.pdf',
      },
      {
        titolo: 'Comune di Venezia, Masterplan Castelvecchio, Relazione storica (2024)',
        url: 'https://portale.comune.venezia.it/utilities/delibereconsiglio/files/2024/DC_2024_53_038_2769_Elab%2005_RelazioneStorica.pdf',
      },
    ],
  },
  {
    id: 'manifattura-tabacchi',
    nome: 'Manifattura Tabacchi',
    dove: 'Venezia, piazzale Roma',
    lng: 12.317,
    lat: 45.436,
    stato: 'trasformato',
    cronologia: [
      { anno: '1786', evento: 'Avvio della costruzione', fonte: 1 },
      { anno: '1884', evento: 'Passa ai Monopoli di Stato', fonte: 1 },
      {
        anno: '1996',
        evento: 'Chiude a febbraio con 178 addetti; la acquista il Comune',
        fonte: 1,
      },
      { anno: '2014', evento: 'Vi si trasferisce il tribunale penale', fonte: 1 },
    ],
    descrizione:
      'Fabbrica di tabacchi per oltre due secoli, oggi parte della cittadella della giustizia. I lavori di recupero non sono conclusi.',
    immagine: 'manifattura-tabacchi',
    fonti: [
      {
        titolo: 'il Nord Est, «Archeologia industriale: la Manifattura Tabacchi» (28/9/2021)',
        url: 'https://www.ilnordest.it/economia/imprese/archeologia-industriale-viaggio-nella-venezia-che-non-ce-piu-la-manifattura-tabacchi-e6kxkog7',
      },
    ],
  },
  {
    id: 'molino-stucky',
    nome: 'Molino Stucky',
    dove: 'Venezia, Giudecca',
    lng: 12.32,
    lat: 45.428,
    stato: 'trasformato',
    cronologia: [
      { anno: '1895', evento: 'Completamento del mulino', fonte: 1 },
      { anno: '1955', evento: 'Chiusura', fonte: 1 },
      { anno: '2007', evento: 'Riapre come albergo', fonte: 1 },
    ],
    descrizione:
      'Il grande mulino industriale della Giudecca resta fermo per mezzo secolo. La fotografia lo mostra durante l’incendio che colpì il cantiere di restauro, nella data indicata dall’autore dello scatto.',
    immagine: 'molino-stucky',
    fonti: [
      {
        titolo: 'Historic Hotels Worldwide, storia del Molino Stucky',
        url: 'https://www.historichotels.org/hotels-resorts/hilton-molino-stucky-venice/history',
      },
    ],
  },
  {
    id: 'gasometri',
    nome: 'Gasometri di San Francesco della Vigna',
    dove: 'Venezia, Castello',
    lng: 12.346,
    lat: 45.44,
    stato: 'in attesa',
    cronologia: [
      { anno: '1840', evento: 'Avvio dei lavori dell’officina del gas', fonte: 1 },
      { anno: '1843', evento: 'Il gas illumina piazza San Marco', fonte: 1 },
    ],
    descrizione:
      'Prima sede dell’azienda del gas cittadina. Restano due vecchi gasometri descritti come a lungo in disuso.',
    immagine: 'gasometri',
    fonti: [
      {
        titolo: 'Campaign for a Living Venice (2020)',
        url: 'https://campaignforalivingvenice.org/2020/03/21/venice-the-vera-da-pozzo-painted-by-canaletto-and-guardi-is-found/',
      },
      {
        titolo: 'Insula Quaderni (p. 39)',
        url: 'https://www.insula.it/images/pdf/resource/quadernipdf/Q04-05.pdf',
      },
    ],
  },
  {
    id: 'ex-saffa',
    nome: 'Area ex Saffa',
    dove: 'Venezia, Cannaregio',
    lng: 12.321,
    lat: 45.443,
    stato: 'trasformato',
    cronologia: [
      { anno: '1981–1985', evento: 'Prime residenze sul sito industriale', fonte: 1 },
      { anno: '1998–2001', evento: 'Secondo intervento residenziale', fonte: 1 },
    ],
    descrizione:
      'Un sito industriale vicino alla stazione convertito in case su progetto di Gregotti Associati. Gli anni di attività della fabbrica non sono documentati nelle fonti consultate.',
    immagine: 'ex-saffa',
    fonti: [
      {
        titolo: 'Divisare, Gregotti Associati — Ex Saffa',
        url: 'https://divisare.com/projects/381962-gregotti-associati-marianna-tedeschini-ex-saffa',
      },
    ],
  },
  {
    id: 'fenice-1837',
    nome: 'La sala della Fenice',
    dove: 'Venezia, San Marco',
    lng: 12.334,
    lat: 45.434,
    stato: 'trasformato',
    cronologia: [
      { anno: '1790–1792', evento: 'Costruzione del teatro', fonte: 1 },
      { anno: '1836', evento: 'Primo incendio', fonte: 1 },
      { anno: '1996', evento: 'Incendio doloso del 29 gennaio', fonte: 1 },
      { anno: '2003', evento: 'Riapertura il 14 dicembre, su progetto di Aldo Rossi', fonte: 2 },
    ],
    descrizione:
      'La sala di oggi è una ricostruzione: quella distrutta nel 1996 non esiste più. L’immagine è una stampa del 1837 conservata al Museo Correr; non abbiamo trovato fotografie libere della sala prima del 1996.',
    immagine: 'fenice-1837',
    fonti: [
      {
        titolo: 'Teatro La Fenice, storia breve',
        url: 'https://www.teatrolafenice.it/wp-content/uploads/2020/02/storiaFeniceBreve.pdf',
      },
      {
        titolo: 'Domus, «Restored Fenice reopens in Venice» (2003)',
        url: 'https://domusweb.it/en/architecture/2003/12/15/restored-fenice-reopens-in-venice.amp.html',
      },
    ],
  },
];
