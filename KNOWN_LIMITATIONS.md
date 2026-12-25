# KNOWN_LIMITATIONS.md

## Dati
- **Nessuna fotografia aerea storica**: le ortofoto regionali (AGEA, TerraItaly) non sono
  riutilizzabili; i voli regionali sul Comune (`rv:1982veneziabn`, `rv:1982veneziacol`,
  `rv:1983venezia`, `rv:1994venezia`, `rv:1999venezia`) sono solo indici di fotogrammi su stampa,
  senza immagini scaricabili né licenza dichiarata (verifica WFS del 5/12/2026; il server regionale
  non risponde ai runner GitHub).
- **Satellite**: nessuna scena Landsat estiva adeguata per il 1984, il 2005 e il 2010 nemmeno con
  gli anni vicini (1985–86, 2003–06, 2008–11) e la stagione 15 maggio–15 settembre; quegli anni
  mancano dalla macchina del tempo. La risoluzione è 30 m (Landsat) o 10 m (Sentinel-2): marea,
  torbidità e stagione cambiano l'aspetto della laguna da una scena all'altra.
- **GHSL a 100 m**: non mostra singoli edifici; sottostima il tessuto minuto di Venezia insulare;
  solo 1975, 1990 e 2000 sono osservati. La mappa delle variazioni copre anche i comuni vicini,
  ma le quantità riguardano solo il Comune.
- **Copertura del suolo**: cambi di metodo nel 2007 e dal 2021; confronti solo entro 2012–2020 e
  2021–2023.
- **ISPRA**: stock 2006–2024 ricavati dai flussi netti; denominatore diverso da quello Istat.
- **Quartieri**: 12 poligoni Istat 2011; il quartiere 7 delle serie comunali (Cavallino-Treporti)
  è comune autonomo dal 2 aprile 1999 ed è escluso. Lido-Pellestrina ha superficie diversa tra
  2011 e 2021: la differenza è dichiarata, la causa non è documentata.
- **Laguna**: nessuna cartografia delle barene con licenza aperta; le serie morfologiche vengono da
  studi diversi e non sono messe in un'unica serie.
- **SIN di Porto Marghera**: si mostra il perimetro come ambito amministrativo; non esistono nel
  sito dati sulle aree effettivamente contaminate o bonificate.
- **Misura di un'area**: solo superficie edificata GHSL, metodo del centro della cella, almeno 20
  celle; nessuna stima di popolazione. Il disegno richiede mouse o tocco; con la tastiera si
  usano i territori della ricerca.

## Tecnici
- Il video si registra in tempo reale: la scheda deve restare in primo piano. Il formato è MP4 dove
  il browser lo supporta, altrimenti WebM.
- Prestazioni misurate solo con WebGL software (PERFORMANCE_REPORT.md).
- Le graduazioni delle coordinate si nascondono quando la mappa è ruotata.

## Fotografie dei luoghi (dicembre 2026)
- Le immagini vengono quasi tutte da Wikimedia Commons: molti luoghi hanno solo fotografie
  recenti, e le poche storiche raramente riprendono lo stesso punto di vista. Per questo i
  confronti sono affiancati e non sovrapposti con un cursore.
- Le date sono quelle dichiarate nella pagina del file; «circa» indica un anno stimato dalla
  categoria o dal titolo. Una data di scansione può sfuggire: segnalare gli errori.
- Le immagini trovate per vicinanza geografica sono indicate come «nei dintorni»: mostrano la
  zona, non necessariamente l'edificio.
- Dipinti e incisioni sono documenti iconografici, non fotografie: le didascalie lo dicono.
