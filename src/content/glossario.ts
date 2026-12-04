/** Glossario per non specialisti (pagina Dati e metodologia). Testi originali del progetto. */
export const GLOSSARIO: { termine: string; definizione: string }[] = [
  {
    termine: 'Superficie edificata',
    definizione:
      'La parte di suolo coperta dalla proiezione al suolo degli edifici. Nel GHSL è stimata da immagini satellitari e riportata in metri quadrati per cella di 100 × 100 m.',
  },
  {
    termine: 'Superficie urbanizzata',
    definizione:
      'L’insieme delle aree occupate da usi urbani: edifici, ma anche strade, piazzali, servizi, verde urbano. È più ampia della superficie edificata.',
  },
  {
    termine: 'Suolo consumato',
    definizione:
      'Secondo ISPRA, il suolo coperto in modo artificiale (edifici, strade, piazzali, cantieri, serre…), in modo permanente o reversibile. Comprende quindi molto più dei soli edifici.',
  },
  {
    termine: 'Superficie impermeabilizzata',
    definizione:
      'La parte di suolo consumato sigillata in modo permanente, che non lascia più passare acqua: asfalto, cemento, coperture.',
  },
  {
    termine: 'Densità abitativa',
    definizione:
      'Residenti divisi per superficie. A Venezia conta molto quale superficie si usa: quella amministrativa include la laguna, quella delle sole terre emerse è molto minore.',
  },
  {
    termine: 'Popolazione residente',
    definizione:
      'Le persone iscritte all’anagrafe del Comune a una certa data. È il dato pubblicato dall’ufficio statistica comunale.',
  },
  {
    termine: 'Popolazione censuaria',
    definizione:
      'La popolazione contata dall’Istat al censimento. Può differire da quella anagrafica per tempi di registrazione e revisioni.',
  },
  {
    termine: 'Dato osservato',
    definizione: 'Un valore ricavato da una rilevazione effettiva riferita a quella data.',
  },
  {
    termine: 'Stima',
    definizione:
      'Un valore calcolato da un modello statistico a partire da altri dati, con un margine di incertezza.',
  },
  {
    termine: 'Interpolazione',
    definizione:
      'Una stima tra due rilevazioni: il valore di un anno intermedio viene ricostruito da quelli prima e dopo. Non è una misura di quell’anno.',
  },
  {
    termine: 'Proiezione',
    definizione:
      'Uno scenario futuro calcolato dalla fonte. Non è un’osservazione e può non realizzarsi.',
  },
  {
    termine: 'Ortofotografia',
    definizione:
      'Una fotografia aerea corretta geometricamente in modo che ogni punto abbia la posizione giusta su una carta. Solo le ortofoto si possono sovrapporre con precisione tra date diverse.',
  },
  {
    termine: 'Risoluzione spaziale',
    definizione:
      'La dimensione del più piccolo elemento distinguibile in un dato: una cella di 100 m non può mostrare il singolo edificio.',
  },
];
