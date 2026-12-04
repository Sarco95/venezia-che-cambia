/**
 * Markdown minimo e sicuro per i passi delle storie: paragrafi, **grassetto**, *corsivo* e
 * [collegamenti](https://…). Il testo viene prima interamente sottoposto a escape: nessun HTML
 * scritto nei contenuti arriva alla pagina.
 */
const escape = (s: string) =>
  s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

export function inline(testo: string): string {
  return escape(testo)
    .replace(
      /\[([^\]]+)\]\((https:\/\/[^\s)]+|\/[^\s)]*)\)/g,
      (_, t: string, u: string) => `<a href="${u}">${t}</a>`,
    )
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>');
}

export function paragrafi(testo: string): string {
  return testo
    .trim()
    .split(/\n\s*\n/)
    .map((p) => `<p>${inline(p.replace(/\s*\n\s*/g, ' '))}</p>`)
    .join('');
}
