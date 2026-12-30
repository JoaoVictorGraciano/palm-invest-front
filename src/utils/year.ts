/**
 * Ano de datas locais da API (`AAAA-MM-DD` ou `AAAA-MM-DDTHH:mm:ss`). Lê o
 * texto, sem passar por `Date`, para o fuso nunca mudar o ano de uma
 * transação da virada.
 */

/** Ano do texto, ou `null` se ele não começar com uma data. */
export function yearOf(localDate: string): number | null {
  const match = /^(\d{4})-\d{2}-\d{2}/.exec(localDate);
  return match ? Number(match[1]) : null;
}

/** Anos que aparecem nas datas, sem repetição, do mais recente ao mais antigo. */
export function distinctYears(localDates: string[]): number[] {
  const years = localDates.map(yearOf).filter((year): year is number => year !== null);
  return [...new Set(years)].sort((a, b) => b - a);
}

/** Último instante do ano, no formato das datas da API. */
export function endOfYear(year: number): string {
  return `${year}-12-31T23:59:59`;
}
