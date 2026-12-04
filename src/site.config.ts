/**
 * Informazioni sul gestore del sito. Vanno compilate dalla proprietaria prima della
 * pubblicazione: il progetto non inventa nomi, indirizzi o denominazioni legali.
 * Finché un campo è null, la relativa riga non compare e DEPLOYMENT.md lo segnala.
 */
export const GESTORE: {
  nome: string | null;
  contatto: string | null;
  licenzaCodice: { nome: string; url: string } | null;
} = {
  nome: null,
  contatto: null,
  licenzaCodice: null,
};
