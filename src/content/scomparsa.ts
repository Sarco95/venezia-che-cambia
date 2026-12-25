/**
 * Schede di Venezia scomparsa (archivio fotografico esplorabile). Ogni scheda: una fotografia
 * storica autentica, la fotografia di oggi dello stesso luogo quando esiste, la posizione, la
 * trasformazione in poche righe, la cronologia essenziale e le fonti. Le immagini sono copie
 * locali di file di Wikimedia Commons con licenza letta dalla pagina del file.
 */
export type CategoriaScomparsa =
  'scomparso' | 'trasformato' | 'senza la funzione originaria' | 'abbandonato';

export interface ImmagineScheda {
  file: string;
  w: number;
  h: number;
  anno: string;
  /** cosa mostra, in una riga */
  didascalia: string;
  autore: string;
  licenza: string;
  url_licenza?: string;
  pagina: string;
}

export interface Scheda {
  id: string;
  nome: string;
  categoria: CategoriaScomparsa;
  dove: string;
  lng: number;
  lat: number;
  /** anni di vita della funzione originaria, se noti */
  arco: string;
  sintesi: string;
  trasformazione: string;
  storica: ImmagineScheda;
  oggi?: ImmagineScheda;
  /** documenti del passaggio tra prima e dopo (cantiere, demolizione) */
  intermedie?: ImmagineScheda[];
  /** ritagli allineati della carta 1944 e del satellite attorno al luogo (scripts/etl/ritagli_territorio.py) */
  posizione?: { carta: string; satellite: string; w: number; h: number };
  /** le due fotografie riprendono il luogo dallo stesso punto di vista */
  stessaInquadratura: boolean;
  cronologia: { anno: string; evento: string; fonte: number }[];
  fonti: { titolo: string; url: string }[];
}

export const SCHEDE: Scheda[] = [
  {
    id: 'ponte-in-ferro-degli-scalzi',
    nome: 'Il ponte in ferro degli Scalzi',
    categoria: 'scomparso',
    dove: 'Canal Grande, davanti alla chiesa degli Scalzi e alla stazione di Santa Lucia (Cannaregio e Santa Croce)',
    lng: 12.3228,
    lat: 45.4411,
    arco: '1858–1934',
    sintesi:
      'Per settantasei anni chi arrivava in treno attraversava il Canal Grande su un ponte di ferro. Oggi al suo posto c’è un arco di pietra.',
    trasformazione:
      'Il ponte fu costruito nel 1858 dall’ingegnere inglese Alfred Neville, durante il governo austriaco, per collegare la nuova stazione ferroviaria al resto della città. Era una travatura metallica bassa e diritta, gemella di quella che Neville aveva costruito all’Accademia. Nel 1932 cominciarono i lavori del ponte in pietra d’Istria progettato da Eugenio Miozzi: un solo arco di 40 metri, completato il 28 ottobre 1934, che sostituì il ponte in ferro. Del primo ponte non resta nulla sul posto.',
    storica: {
      file: '/images/scomparsa/scalzi-ferro.webp',
      w: 1378,
      h: 889,
      anno: 'prima del 1934',
      didascalia:
        'Il ponte in ferro davanti alla facciata della chiesa degli Scalzi, con le gondole in primo piano.',
      autore: 'autore sconosciuto, file caricato da Maspez',
      licenza: 'CC0',
      url_licenza: 'https://creativecommons.org/publicdomain/zero/1.0/',
      pagina: 'https://commons.wikimedia.org/wiki/File:Scalzi_Neville_1858.jpg',
    },
    oggi: {
      file: '/images/scomparsa/scalzi-oggi.webp',
      w: 1600,
      h: 1200,
      anno: '2006',
      didascalia: 'Il ponte in pietra di Eugenio Miozzi, dalla stessa riva del canale.',
      autore: 'Lothar John',
      licenza: 'CC BY-SA 3.0',
      url_licenza: 'https://creativecommons.org/licenses/by-sa/3.0',
      pagina:
        'https://commons.wikimedia.org/wiki/File:Venezia-Murano-Burano,_Venezia,_Italy_-_panoramio_(116).jpg',
    },
    stessaInquadratura: false,
    intermedie: [
      {
        file: '/images/scomparsa/scalzi-1934.webp',
        w: 910,
        h: 559,
        anno: '1934',
        didascalia:
          'I due ponti insieme: il nuovo arco in pietra si alza accanto al ponte in ferro (anno indicato nel titolo del file).',
        autore: 'autore sconosciuto, file caricato da Maspez',
        licenza: 'CC0',
        url_licenza: 'https://creativecommons.org/publicdomain/zero/1.0/',
        pagina: 'https://commons.wikimedia.org/wiki/File:Scalzi_1934.jpg',
      },
      {
        file: '/images/scomparsa/scalzi-goodyear.webp',
        w: 1200,
        h: 1108,
        anno: 'prima del 1923',
        didascalia: 'La chiesa degli Scalzi; a sinistra il vecchio ponte austriaco in ferro.',
        autore: 'William Henry Goodyear, Brooklyn Museum',
        licenza: 'Pubblico dominio',
        pagina: 'https://commons.wikimedia.org/wiki/File:S03_06_01_027_image_3360.jpg',
      },
    ],
    posizione: {
      carta: '/images/scomparsa/scalzi-posizione-carta.webp',
      satellite: '/images/scomparsa/scalzi-posizione-satellite.webp',
      w: 600,
      h: 608,
    },
    cronologia: [
      {
        anno: '1858',
        evento: 'Alfred Neville costruisce il ponte in ferro verso la stazione ferroviaria.',
        fonte: 1,
      },
      {
        anno: '1932',
        evento: 'Il 4 maggio iniziano i lavori del ponte in pietra di Eugenio Miozzi.',
        fonte: 2,
      },
      {
        anno: '1934',
        evento: 'Il 28 ottobre il nuovo ponte è completato e sostituisce quello in ferro.',
        fonte: 2,
      },
    ],
    fonti: [
      {
        titolo: 'Wikipedia, «Ponte degli Scalzi»',
        url: 'https://en.wikipedia.org/wiki/Ponte_degli_Scalzi',
      },
      {
        titolo: 'Structurae, «Ponte degli Scalzi»',
        url: 'https://structurae.net/en/structures/scalzi-bridge',
      },
      {
        titolo: 'Wikimedia Commons, Category:Ponte degli Scalzi (Venice)',
        url: 'https://commons.wikimedia.org/wiki/Category:Ponte_degli_Scalzi_(Venice)',
      },
    ],
  },
];
