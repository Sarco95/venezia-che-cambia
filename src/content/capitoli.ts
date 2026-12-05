/** I sei capitoli tematici: domanda guida e livelli dell'atlante pertinenti. */
export interface Capitolo {
  numero: string;
  slug: string;
  titolo: string;
  domanda: string;
  /** id dei layer del manifest che rispondono alla domanda */
  layers: string[];
  /** true quando il capitolo ha contenuti verificati sufficienti per essere pubblicato */
  pronto: boolean;
}

export const CAPITOLI: Capitolo[] = [
  {
    numero: '01',
    slug: 'la-citta-costruita',
    titolo: 'La città costruita',
    domanda: 'Quanto è cresciuta fisicamente la città?',
    layers: ['edificato-ghsl', 'epoca-costruito'],
    pronto: true,
  },
  {
    numero: '02',
    slug: 'la-terra-che-scompare',
    titolo: 'La terra che scompare',
    domanda: 'Quanto territorio naturale abbiamo perso o recuperato?',
    layers: ['copertura-suolo'],
    pronto: true,
  },
  {
    numero: '03',
    slug: 'la-citta-delle-persone',
    titolo: 'La città delle persone',
    domanda: 'Come è cambiata la popolazione rispetto alla città costruita?',
    layers: ['edificato-ghsl'],
    pronto: true,
  },
  {
    numero: '04',
    slug: 'la-citta-che-produce',
    titolo: 'La città che produce',
    domanda: 'Come sono cambiati i luoghi del lavoro?',
    layers: ['copertura-suolo', 'landsat', 'sentinel-2'],
    pronto: true,
  },
  {
    numero: '05',
    slug: 'la-laguna-che-cambia',
    titolo: 'La laguna che cambia',
    domanda: 'Come si è trasformato il rapporto tra terra e acqua?',
    layers: ['landsat', 'sentinel-2'],
    pronto: true,
  },
  {
    numero: '06',
    slug: 'la-citta-scomparsa',
    titolo: 'La città scomparsa',
    domanda: 'Che cosa non esiste più?',
    layers: [],
    pronto: true,
  },
];
