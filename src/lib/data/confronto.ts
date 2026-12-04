/** Righe del confronto tra due territori: funzioni pure, testate. */
import type { Territorio } from './indicatori';
import { formatDecimale, formatEttari, formatIntero, formatPercentuale, formatPuntiPercentuali, formatVariazione } from '../format/numeri';

export interface RigaConfronto { etichetta: string; a: string; b: string; diff: string }

const quotaClasse = (t: Territorio, anno: string, cl: string): number | null => {
  const v = t.ccs?.[anno];
  if (!v) return null;
  const tot = Object.values(v).reduce((s, x) => s + x, 0);
  return tot > 0 ? ((v[cl] ?? 0) / tot) * 100 : null;
};

export function confrontoRighe(a: Territorio, b: Territorio, annoGhsl: number): RigaConfronto[] {
  const righe: RigaConfronto[] = [];
  righe.push({ etichetta: 'Superficie (km²)', a: formatDecimale(a.area_km2, 1), b: formatDecimale(b.area_km2, 1), diff: formatVariazione(a.area_km2 - b.area_km2, 1) });
  const pa = a.censimento_2021?.POP21, pb = b.censimento_2021?.POP21;
  if (pa != null || pb != null) {
    righe.push({ etichetta: 'Residenti, censimento 2021', a: formatIntero(pa), b: formatIntero(pb), diff: pa != null && pb != null ? formatVariazione(pa - pb) : 'n.d.' });
    const da = pa != null ? pa / a.area_km2 : null, db = pb != null ? pb / b.area_km2 : null;
    righe.push({ etichetta: 'Residenti per km² (superficie amministrativa)', a: formatIntero(da), b: formatIntero(db), diff: da != null && db != null ? formatVariazione(da - db) : 'n.d.' });
  }
  const ga = a.ghsl?.find((x) => x.anno === annoGhsl)?.edificato_m2, gb = b.ghsl?.find((x) => x.anno === annoGhsl)?.edificato_m2;
  if (ga != null && gb != null) {
    righe.push({ etichetta: `Superficie edificata stimata ${annoGhsl}`, a: formatEttari(ga), b: formatEttari(gb), diff: formatEttari(ga - gb) });
    const qa = (ga / 1e6 / a.area_km2) * 100, qb = (gb / 1e6 / b.area_km2) * 100;
    righe.push({ etichetta: `Quota edificata della superficie ${annoGhsl}`, a: formatPercentuale(qa), b: formatPercentuale(qb), diff: formatPuntiPercentuali(qa - qb) });
  }
  const anni = Object.keys(a.ccs ?? {}).sort();
  const ultimo = anni[anni.length - 1];
  if (ultimo) {
    const qa = quotaClasse(a, ultimo, '1'), qb = quotaClasse(b, ultimo, '1');
    righe.push({ etichetta: `Superfici artificiali ${ultimo} (CCS)`, a: formatPercentuale(qa), b: formatPercentuale(qb), diff: qa != null && qb != null ? formatPuntiPercentuali(qa - qb) : 'n.d.' });
    const ga2 = quotaClasse(a, ultimo, '2'), gb2 = quotaClasse(b, ultimo, '2');
    righe.push({ etichetta: `Superfici agricole ${ultimo} (CCS)`, a: formatPercentuale(ga2), b: formatPercentuale(gb2), diff: ga2 != null && gb2 != null ? formatPuntiPercentuali(ga2 - gb2) : 'n.d.' });
  }
  return righe;
}
