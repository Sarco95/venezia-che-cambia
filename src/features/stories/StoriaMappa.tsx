/**
 * Mappa di una storia: segue lo scorrimento del testo. Un solo componente per tutte le storie.
 * Il testo resta leggibile da solo: la mappa è un accompagnamento, mai un passaggio obbligato.
 * Niente scroll hijacking: lo scorrimento è quello del browser; la mappa reagisce ai passi visibili.
 */
import { useEffect, useRef, useState } from 'react';
import type { Layer } from '../../lib/validation/manifest';
import { ControlloreMappa, webglDisponibile } from '../map/controller';
import { preferisceMovimentoRidotto } from '../map/useStore';
import 'maplibre-gl/dist/maplibre-gl.css';
import './storia.css';

export interface PassoMappa {
  id: string;
  vista: { lng: number; lat: number; zoom: number; bearing: number };
  layer?: string | undefined;
  anno?: number | undefined;
  evidenzia?: string | undefined;
}

interface Props {
  passi: PassoMappa[];
  layers: Layer[];
  basemap: string | null;
  territori: string | null;
}

export default function StoriaMappa({ passi, layers, basemap, territori }: Props) {
  const cont = useRef<HTMLDivElement>(null);
  const ctrl = useRef<ControlloreMappa | null>(null);
  const [webgl] = useState(() => webglDisponibile());
  const [attivo, setAttivo] = useState<string | null>(passi[0]?.id ?? null);

  useEffect(() => {
    // senza WebGL la storia passa da sola alla lettura del solo testo
    if (!webgl) document.querySelector('.storia')?.classList.add('storia--solo-testo');
  }, [webgl]);

  useEffect(() => {
    if (!webgl || !cont.current || !passi[0]) return;
    const ridotto = preferisceMovimentoRidotto();
    const c = new ControlloreMappa({
      container: cont.current,
      basemap,
      territori,
      vista: passi[0].vista,
      ridotto,
      interattiva: true,
    });
    c.map.scrollZoom.disable(); // la rotella scorre il racconto, non la mappa
    ctrl.current = c;
    const osservatore = new IntersectionObserver(
      (voci) => {
        const visibile = voci
          .filter((v) => v.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        const id = visibile?.target.getAttribute('data-passo');
        if (id) setAttivo(id);
      },
      { rootMargin: '-40% 0px -40% 0px', threshold: [0, 0.25, 0.5] },
    );
    document.querySelectorAll('[data-passo]').forEach((el) => osservatore.observe(el));
    return () => {
      osservatore.disconnect();
      c.distruggi();
      ctrl.current = null;
    };
  }, [webgl, basemap, territori, passi]);

  useEffect(() => {
    const c = ctrl.current;
    const p = passi.find((x) => x.id === attivo);
    if (!c || !p) return;
    document
      .querySelectorAll('[data-passo]')
      .forEach((el) =>
        el.classList.toggle('passo--attivo', el.getAttribute('data-passo') === p.id),
      );
    c.vaiA(p.vista);
    const layer = p.layer ? layers.find((l) => l.id === p.layer) : undefined;
    if (layer) c.impostaLayer(layer, p.anno ?? layer.istanti[layer.istanti.length - 1]?.anno ?? 0);
    else c.svuota();
    c.evidenzia(p.evidenzia ?? null);
  }, [attivo, passi, layers]);

  if (!webgl) return null;
  const p = passi.find((x) => x.id === attivo);
  const layer = p?.layer ? layers.find((l) => l.id === p.layer) : undefined;
  const ist = layer?.istanti.find((i) => i.anno === p?.anno);
  return (
    <div className="storia-mappa" aria-hidden="true" inert>
      <div ref={cont} className="storia-mappa__canvas" />
      {layer && ist && (
        <p className="storia-mappa__cartiglio">
          <span className="num storia-mappa__anno">{ist.etichetta ?? ist.anno}</span>
          <span>
            {layer.titolo}
            {ist.sensore ? `, ${ist.sensore}` : ''}
            {ist.risoluzione_m ? `, ${ist.risoluzione_m} m` : ''}
          </span>
        </p>
      )}
      <p className="storia-mappa__attr">
        {layer ? layer.attribuzione : '© OpenStreetMap contributors'}
      </p>
    </div>
  );
}
