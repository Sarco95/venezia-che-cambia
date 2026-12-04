/** Formattazione numerica italiana, coerente in tutto il sito. */

const nf = (max: number, min = 0) =>
  new Intl.NumberFormat('it-IT', {
    maximumFractionDigits: max,
    minimumFractionDigits: min,
    useGrouping: 'always',
  });

export function formatIntero(v: number | null | undefined): string {
  if (v == null || !Number.isFinite(v)) return 'n.d.';
  return nf(0).format(Math.round(v));
}

export function formatDecimale(v: number | null | undefined, cifre = 1): string {
  if (v == null || !Number.isFinite(v)) return 'n.d.';
  return nf(cifre, cifre).format(v);
}

export function formatPercentuale(v: number | null | undefined, cifre = 1): string {
  if (v == null || !Number.isFinite(v)) return 'n.d.';
  return `${nf(cifre, cifre).format(v)}%`;
}

/** Differenza in punti percentuali, con segno esplicito. */
export function formatPuntiPercentuali(v: number | null | undefined, cifre = 1): string {
  if (v == null || !Number.isFinite(v)) return 'n.d.';
  const s = nf(cifre, cifre).format(Math.abs(v));
  return `${v > 0 ? '+' : v < 0 ? '−' : ''}${s} p.p.`;
}

/** Variazione con segno (usa il segno meno tipografico). */
export function formatVariazione(v: number | null | undefined, cifre = 0): string {
  if (v == null || !Number.isFinite(v)) return 'n.d.';
  const s = nf(cifre, cifre).format(Math.abs(v));
  return `${v > 0 ? '+' : v < 0 ? '−' : ''}${s}`;
}

export function formatEttari(mq: number | null | undefined): string {
  if (mq == null || !Number.isFinite(mq)) return 'n.d.';
  const ha = mq / 10_000;
  return `${ha >= 100 ? formatIntero(ha) : formatDecimale(ha, 1)} ha`;
}

export function formatMetri(m: number): string {
  if (m >= 1000) return `${formatDecimale(m / 1000, m % 1000 === 0 ? 0 : 1)} km per pixel`;
  return `${formatIntero(m)} m per pixel`;
}

/** Variazione percentuale tra due valori; null se il valore iniziale è zero o mancante. */
export function variazionePercentuale(
  da: number | null | undefined,
  a: number | null | undefined,
): number | null {
  if (da == null || a == null || !Number.isFinite(da) || !Number.isFinite(a) || da === 0)
    return null;
  return ((a - da) / da) * 100;
}
