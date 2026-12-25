/**
 * Confronti fotografici curati: coppie di fotografie dello stesso luogo in epoche diverse, scelte
 * guardando le immagini, con un testo che dice soltanto ciò che si vede o ciò che le fonti
 * documentano. Le immagini sono indicate con il titolo del file su Wikimedia Commons, stabile tra
 * un'acquisizione e l'altra: se una manca dal catalogo il confronto non viene mostrato.
 */
export interface ConfrontoCurato {
  luogo: string;
  /** titolo del file su Commons, «File:…» */
  prima: string;
  dopo: string;
  titolo: string;
  testo: string;
  /** in evidenza nella homepage */
  evidenza?: boolean;
}

export const CONFRONTI: ConfrontoCurato[] = [
  {
    luogo: 'piazza-san-marco',
    prima: "File:Ruins of St Mark's Campanile.jpg",
    dopo: 'File:Venice, Piazza San Marco (from west wing) 2.jpg',
    titolo: 'Il campanile che non c’era',
    testo:
      'Il 14 luglio 1902 il campanile di San Marco crollò su se stesso: la prima immagine mostra le macerie. Fu ricostruito «com’era e dov’era» e inaugurato il 25 aprile 1912; quello che si vede oggi ha poco più di un secolo.',
    evidenza: true,
  },
  {
    luogo: 'ponte-degli-scalzi',
    prima:
      'File:The Visit of King Victor Emmanuel to Venice, Decorated Bridge over the Grand Canal - ILN 1866.jpg',
    dopo: 'File:Venice, Italy (2025) - 414 (cropped).jpg',
    titolo: 'Dal ferro alla pietra',
    testo:
      'Nel 1866, per la visita di Vittorio Emanuele II dopo l’annessione del Veneto, il ponte davanti agli Scalzi è quello in ferro costruito nel 1858. Fu sostituito nel 1934 dal ponte in pietra d’Istria progettato da Eugenio Miozzi, quello di oggi.',
  },
  {
    luogo: 'ponte-della-liberta',
    prima: 'File:Veduta generale del ponte attraverso la Veneta Laguna.jpg',
    dopo: 'File:Venezia - Ponte della ferrovia sulla Laguna.jpg',
    titolo: 'Dal progetto al ponte',
    testo:
      'A sinistra il progetto del 1836 dell’ingegnere Tommaso Meduna per il primo collegamento stabile fra Venezia e la terraferma; a destra il ponte ferroviario, aperto nel 1846, in una cartolina dei primi del Novecento. Per quasi novant’anni Venezia si raggiunse da terra solo in treno.',
  },
  {
    luogo: 'ponte-della-liberta',
    prima: 'File:Venezia - Ponte della ferrovia sulla Laguna.jpg',
    dopo: 'File:Via della Libertà. Fortepan 93432.jpg',
    titolo: 'Accanto ai binari, la strada',
    testo:
      'Agli inizi del Novecento sul ponte corre solo la ferrovia. Nel 1933 le si affiancò il ponte stradale, inaugurato come Ponte Littorio e poi chiamato della Libertà: nella fotografia del 1972 le automobili viaggiano accanto ai binari.',
  },
  {
    luogo: 'molino-stucky',
    prima: 'File:Boats, Italy - scan01.jpg',
    dopo: 'File:Canal giudecca.JPG',
    titolo: 'Il mulino diventato albergo',
    testo:
      'Nel 2000 il Molino Stucky, chiuso dal 1955, è ancora un grande edificio vuoto in fondo alla Giudecca. I lavori di recupero, interrotti dall’incendio del 15 aprile 2003, si conclusero nel 2007 con l’apertura di un albergo: nel 2013 la sagoma è la stessa, l’uso no.',
  },
  {
    luogo: 'rialto-mercato',
    prima: 'File:Venezia la nuova Pescheria.jpg',
    dopo: 'File:Venezia-Murano-Burano, Venezia, Italy - panoramio (381).jpg',
    titolo: 'Una pescheria «antica» del Novecento',
    testo:
      'Nel 1902 la nuova Pescheria di Rialto è ancora un disegno: il progetto del pittore Cesare Laurenti con l’architetto Domenico Rupolo, approvato dal Consiglio comunale nel 1900 al posto della tettoia in ferro. Fu completata nel 1907: l’aspetto gotico è un’invenzione del primo Novecento.',
  },
  {
    luogo: 'aeroporto-nicelli',
    prima:
      'File:ETH-BIB-Flughafen von Venedig auf dem Lido di Venezia-Weitere-LBS MH02-39-0010.tif',
    dopo: 'File:Aerial image of the Venezia-Lido airfield.jpg',
    titolo: 'L’aeroporto di Venezia era al Lido',
    testo:
      'Nella fotografia aerea svizzera del 1934 il campo di volo di San Nicolò è indicato come l’aeroporto di Venezia. Oggi la pista c’è ancora, circondata da alberi, case e stabilimenti balneari; il traffico di linea si è spostato a Tessera.',
  },
  {
    luogo: 'malamocco',
    prima:
      'File:Veduta del porto de Malamocco ai lidi di Venezia - F. Tironi pinxit ; A. Sandi scul. LCCN2006676698.jpg',
    dopo: 'File:06b bocca di malamocco.jpg',
    titolo: 'La bocca di porto di Malamocco',
    testo:
      'Nella veduta incisa da A. Sandi su disegno di F. Tironi (1819) il porto di Malamocco è un approdo di velieri. Nel 2012 nella stessa bocca di porto si costruisce la conca di navigazione del sistema MOSE, per far passare le grandi navi quando le paratoie sono alzate.',
  },
  {
    luogo: 'santa-marta',
    prima: 'File:Luigi Querena Santa Marta im Abendrot 1859.jpg',
    dopo: 'File:Venezia 2009 - Chiesa di Santa Marta - Foto di Paolo Steffan.jpg',
    titolo: 'Santa Marta, dalla laguna al porto',
    testo:
      'Nel dipinto di Luigi Querena (1859) la chiesa di Santa Marta sta sul bordo della laguna, con le barche tirate a riva. Nella fotografia del 2009 la chiesa, sconsacrata, è chiusa fra gli edifici e i piazzali dell’area portuale.',
  },
  {
    luogo: 'chirignago',
    prima: 'File:Cadastral map of Chirignago, 1841.jpg',
    dopo: 'File:RAF aerial photo of Chirignago, 1944.jpg',
    titolo: 'Chirignago fra il catasto e la guerra',
    testo:
      'La mappa catastale del 1841 descrive un paese di campi e strade poderali. Un secolo dopo la ricognizione aerea della RAF del 1944 fotografa la stessa campagna segnata dai bombardamenti e dalle trincee anticarro.',
  },
];
