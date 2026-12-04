/**
 * Tendina del confronto prima/dopo: la mappa «dopo» è sovrapposta e ritagliata.
 * Utilizzabile con trascinamento (mouse e touch) e da tastiera.
 */
import { useEffect, useRef, useState } from 'react';

interface Props {
  /** riceve la posizione (0–100) a ogni spostamento: il genitore ritaglia la mappa «dopo» */
  onCambia: (pos: number) => void;
  etichettaA: string;
  etichettaB: string;
}

export default function Tendina({ onCambia, etichettaA, etichettaB }: Props) {
  const [pos, setPos] = useState(50);
  const trascina = useRef(false);
  const maniglia = useRef<HTMLDivElement>(null);

  useEffect(() => {
    onCambia(pos);
  }, [pos, onCambia]);

  const daEvento = (clientX: number) => {
    const box = maniglia.current?.parentElement?.getBoundingClientRect();
    if (!box) return;
    setPos(Math.min(100, Math.max(0, ((clientX - box.left) / box.width) * 100)));
  };

  return (
    <div
      ref={maniglia}
      className="tendina"
      style={{ left: `${pos}%` }}
      role="slider"
      tabIndex={0}
      aria-label={`Confronto: a sinistra ${etichettaA}, a destra ${etichettaB}`}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pos)}
      aria-valuetext={`${Math.round(pos)}% della mappa mostra ${etichettaA}`}
      onKeyDown={(e) => {
        const passo = e.shiftKey ? 10 : 2;
        if (e.key === 'ArrowLeft') setPos((p) => Math.max(0, p - passo));
        else if (e.key === 'ArrowRight') setPos((p) => Math.min(100, p + passo));
        else if (e.key === 'Home') setPos(0);
        else if (e.key === 'End') setPos(100);
        else return;
        e.preventDefault();
      }}
      onPointerDown={(e) => {
        trascina.current = true;
        (e.target as HTMLElement).setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => trascina.current && daEvento(e.clientX)}
      onPointerUp={() => (trascina.current = false)}
      onPointerCancel={() => (trascina.current = false)}
    >
      <span className="tendina__presa" aria-hidden="true" />
    </div>
  );
}
