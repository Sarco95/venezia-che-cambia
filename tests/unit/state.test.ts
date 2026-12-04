import { describe, expect, it } from 'vitest';
import {
  annoValido,
  createStore,
  leggiHash,
  scriviHash,
  VISTA_INIZIALE,
  type StatoAtlante,
} from '../../src/features/map/state';
import { layerProva } from './fixture';

const pred: StatoAtlante = {
  layerId: 'prova',
  anno: 1975,
  annoB: 2030,
  modalita: 'esplora',
  tipoConfronto: 'tendina',
  vista: VISTA_INIZIALE,
  territorio: null,
  cambio: null,
};

describe('stato dell’atlante e URL condivisibili', () => {
  it('va e torna dall’hash senza perdite', () => {
    const s: StatoAtlante = {
      ...pred,
      anno: 1990,
      annoB: 2020,
      modalita: 'confronto',
      tipoConfronto: 'affiancato',
      vista: { lng: 12.25, lat: 45.48, zoom: 13.5, bearing: 30 },
      territorio: 'marghera',
      cambio: null,
    };
    const r = leggiHash(scriviHash(s), [layerProva], pred);
    expect(r).toEqual({ ...s, vista: { lng: 12.25, lat: 45.48, zoom: 13.5, bearing: 30 } });
  });
  it('porta un anno non documentato all’anno documentato più vicino', () => {
    expect(annoValido(layerProva, 1987)).toBe(1990);
    expect(annoValido(layerProva, 1982)).toBe(1975);
    expect(leggiHash('#l=prova&a=2008', [layerProva], pred).anno).toBe(2000);
  });
  it('ignora valori non validi o malevoli', () => {
    const r = leggiHash('#l=<script>&a=abc&m=hack&v=999,999,99&t=../../etc', [layerProva], pred);
    expect(r.layerId).toBe('prova');
    expect(r.anno).toBe(1975);
    expect(r.modalita).toBe('esplora');
    expect(r.vista.lng).toBeLessThanOrEqual(13.2);
    expect(r.vista.zoom).toBeLessThanOrEqual(18);
    expect(r.territorio).toBeNull();
  });
  it('notifica solo i cambiamenti effettivi', () => {
    const st = createStore(pred);
    let n = 0;
    st.subscribe(() => n++);
    st.set({ anno: 1975 });
    expect(n).toBe(0);
    st.set({ anno: 1990 });
    expect(n).toBe(1);
  });
});
