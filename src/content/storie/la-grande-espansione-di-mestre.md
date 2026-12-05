---
titolo: La grande espansione di Mestre
sottotitolo: Da borgo di terraferma a parte più popolosa del Comune
ordine: 1
sintesi: In meno di un secolo Mestre è passata da comune autonomo a quartiere di una città d'acqua, e da sobborgo a centro di gran parte della popolazione veneziana. Piani, ponti e dati satellitari raccontano come.
passi:
  - id: oggi
    testo: |
      Questa è la terraferma veneziana vista attraverso l'epoca del suo costruito. Ogni cella di un ettaro è colorata secondo il quinquennio in cui la superficie edificata ha raggiunto per la prima volta la metà di quella del 2020.

      È una stima satellitare a 100 metri: dice quando è cresciuto il tessuto edilizio di una zona, non quando è stato costruito ciascun edificio.
    vista: { lng: 12.24, lat: 45.49, zoom: 11.6 }
    layer: epoca-costruito
    anno: 2020
    fonti: [2]
  - id: annessione
    testo: |
      Nel **1926** Mestre perde l'autonomia comunale ed entra nel Comune di Venezia. Lo stesso anno viene interrata la testata del Canal Salso, intervento legato alla preparazione dell'area all'espansione e a un collegamento stradale più rapido con Venezia.
    vista: { lng: 12.2412, lat: 45.4938, zoom: 14.5 }
    evidenzia: m4
    fonti: [1]
  - id: ponte
    testo: |
      Nel **1933** viene inaugurato il ponte stradale verso Venezia, allora ponte del Littorio, oggi ponte della Libertà. Per la prima volta la città storica è raggiungibile in automobile dalla terraferma.
    vista: { lng: 12.2959, lat: 45.4554, zoom: 12.6 }
    fonti: [1]
  - id: piano-rosso
    testo: |
      Il primo piano regolatore di Mestre, il cosiddetto **piano Rosso**, arriva nel 1937. Maria de Fanis lo giudica tardivo rispetto a una crescita iniziata più di dieci anni prima, e lo legge come uno strumento che subordinava Mestre a Venezia.
    vista: { lng: 12.24, lat: 45.492, zoom: 13.2 }
    fonti: [1]
  - id: prg-1962
    testo: |
      Il piano regolatore generale del **1962** porta, secondo la stessa analisi, regole residenziali permissive: demolizioni di ville sostituite da condomini ed edificazione oltre il margine urbano, fino a «raddoppiare letteralmente la cubatura della città».

      La mappa mostra la superficie edificata stimata nel 1975, la prima epoca osservata dal satellite.
    vista: { lng: 12.235, lat: 45.49, zoom: 12.3 }
    layer: edificato-ghsl
    anno: 1975
    fonti: [1, 2]
  - id: misura
    testo: |
      Tra il 1975 e il 2000, le due epoche osservate più distanti, la superficie edificata stimata della municipalità di Mestre-Carpenedo cresce ancora. Il grafico distingue le epoche osservate da quelle interpolate dalla fonte e dalle proiezioni.
    vista: { lng: 12.25, lat: 45.495, zoom: 12 }
    layer: edificato-ghsl
    anno: 2000
    evidenzia: m4
    grafico: ghsl:m4
    fonti: [2]
  - id: residenti
    testo: |
      La crescita fisica ha accompagnato quella demografica. Il grafico riporta i residenti della terraferma secondo le serie storiche del Comune: dati censuari fino al 1936, anagrafici dopo.
    vista: { lng: 12.24, lat: 45.49, zoom: 11.3 }
    grafico: pop:terraferma
    fonti: [3]
  - id: dal-satellite
    testo: |
      L'immagine Sentinel-2 più recente, a 10 metri di risoluzione, permette di confrontare la città di oggi con le scene Landsat a 30 metri disponibili dal 1990 nella macchina del tempo dell'[atlante](/atlante/).
    vista: { lng: 12.245, lat: 45.488, zoom: 12.5 }
    layer: sentinel-2
    anno: 2026
    fonti: [4]
fonti:
  - titolo: M. de Fanis, «Analisi di un territorio», Insula Quaderni (pp. 24–36)
    url: https://www.insula.it/images/pdf/resource/quadernipdf/Q08-03.pdf
  - titolo: Commissione europea, JRC — GHS-BUILT-S R2023A e GHS-AGE R2025A (CC BY 4.0)
    url: https://human-settlement.emergency.copernicus.eu/ghs_buS2023.php
    note: le epoche diverse da 1975, 1990 e 2000 sono interpolate; 2025–2030 sono proiezioni
  - titolo: Comune di Venezia, Servizio Statistica — serie storiche della popolazione residente
    url: https://www.comune.venezia.it/it/content/serie-storiche
  - titolo: Copernicus Sentinel-2 Level-2A (ESA) e Landsat Collection 2 (NASA/USGS)
    url: https://sentinels.copernicus.eu/web/sentinel/missions/sentinel-2
avvertenze:
  - Le valutazioni sul piano Rosso e sul PRG del 1962 sono di Maria de Fanis e sono riportate come tali.
  - La superficie edificata GHSL è una stima a 100 m; non descrive singoli edifici né la data della loro costruzione.
---
