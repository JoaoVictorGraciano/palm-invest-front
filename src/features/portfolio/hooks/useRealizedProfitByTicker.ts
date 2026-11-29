import { useMemo } from 'react';
import { useTransactions } from '@/features/portfolio/hooks/useTransactions';
import type { Transaction } from '@/features/portfolio/types';
import { yearOf } from '@/utils';

/**
 * Lucro realizado somado por ticker, com todas as vendas (inclusive de ativos
 * já vendidos por inteiro). Com `year`, só as vendas daquele ano.
 */
export function sumRealizedByTicker(transactions: Transaction[], year?: number): Map<string, number> {
  const totals = new Map<string, number>();
  for (const transaction of transactions) {
    if (transaction.realizedProfit === null) continue;
    if (year !== undefined && yearOf(transaction.purchasedAt) !== year) continue;
    totals.set(transaction.ticker, (totals.get(transaction.ticker) ?? 0) + transaction.realizedProfit);
  }
  return totals;
}

/** Lucro realizado por ticker, vindo de `lucroRealizado` das vendas na API; com `year`, só daquele ano. */
export function useRealizedProfitByTicker(year?: number): ReadonlyMap<string, number> | undefined {
  const { data } = useTransactions();
  return useMemo(() => (data ? sumRealizedByTicker(data, year) : undefined), [data, year]);
}
