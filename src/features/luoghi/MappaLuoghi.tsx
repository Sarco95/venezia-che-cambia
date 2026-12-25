/**
 * Mappa dei luoghi documentati: un punto per luogo, colorato per municipalità; il tocco apre una
 * scheda con miniatura e collegamento. L'elenco della pagina contiene gli stessi luoghi, quindi la
 * mappa non è mai l'unico accesso (tastiera, lettori di schermo, assenza di WebGL).
 */
import { useEffect, useRef, useState } from 'react';
import { Popup } from 'maplibre-gl';
import { ControlloreMappa, webglDisponibile } from '../map/controller';
import { preferisceMovimentoRidotto } from '../map/useStore';
import 'maplibre-gl/dist/maplibre-gl.css';
import './luoghi.css';

export interface PuntoLuogo {
  id: string;
  nome: string;
  municipalita: string;
  lng: number;
  lat: number;
  miniatura: string | null;
  anni: string;
}

interface Props {
  punti: PuntoLuogo[];
  basemap: string | null;
  territori: string | null;
  vista?: { lng: number; lat: number; zoom: number };
  altezza?: string;
}

export default function MappaLuoghi({
  punti,
  basemap,
  territori,
  vista,
  altezza = '70svh',
}: Props) {
  const cont = useRef<HTMLDivElement>(null);
  const [webgl] = useState(() => webglDisponibile());

  useEffect(() => {
    if (!webgl || !cont.current) return;
    const c = new ControlloreMappa({
      container: cont.current,
      basemap,
      territori,
      vista: { lng: 12.3, lat: 45.45, zoom: 10.6, bearing: 0, ...vista },
      ridotto: preferisceMovimentoRidotto(),
      interattiva: true,
    });
    c.map.scrollZoom.disable();
    const popup = new Popup({ closeButton: true, maxWidth: '16rem', offset: 10 });
    c.map.on('load', () => {
      c.map.addSource('luoghi', {
        type: 'geojson',
        data: {
          type: 'FeatureCollection',
          features: punti.map((p) => ({
            type: 'Feature',
            properties: { id: p.id },
            geometry: { type: 'Point', coordinates: [p.lng, p.lat] },
          })),
        },
      });
      c.map.addLayer({
        id: 'luoghi-alone',
        type: 'circle',
        source: 'luoghi',
        paint: { 'circle-radius': 11, 'circle-color': '#93A0FF', 'circle-opacity': 0.25 },
      });
      c.map.addLayer({
        id: 'luoghi',
        type: 'circle',
        source: 'luoghi',
        paint: {
          'circle-radius': 5.5,
          'circle-color': '#E3EBE7',
          'circle-stroke-color': '#2A3CF5',
          'circle-stroke-width': 2.5,
        },
      });
      c.map.on('mouseenter', 'luoghi', () => (c.map.getCanvas().style.cursor = 'pointer'));
      c.map.on('mouseleave', 'luoghi', () => (c.map.getCanvas().style.cursor = ''));
      c.map.on('click', 'luoghi', (e) => {
        const id = e.features?.[0]?.properties?.['id'] as string | undefined;
        const p = punti.find((x) => x.id === id);
        if (!p) return;
        const box = document.createElement('a');
        box.href = `/luoghi/${p.id}/`;
        box.className = 'popup-luogo';
        if (p.miniatura) {
          const img = document.createElement('img');
          img.src = p.miniatura;
          img.alt = '';
          box.append(img);
        }
        const t = document.createElement('strong');
        t.textContent = p.nome;
        const a = document.createElement('span');
        a.textContent = p.anni;
        box.append(t, a);
        popup.setLngLat([p.lng, p.lat]).setDOMContent(box).addTo(c.map);
      });
    });
    return () => c.distruggi();
  }, [webgl, punti, basemap, territori, vista]);

  if (!webgl) return null;
  return (
    <div
      ref={cont}
      className="mappa-luoghi"
      style={{ height: altezza }}
      role="region"
      aria-label="Mappa dei luoghi documentati: lo stesso elenco è disponibile sotto la mappa"
    />
  );
}
