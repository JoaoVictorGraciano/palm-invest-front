import type { AssetFilter, Transaction, TransactionType } from '@/features/portfolio/types';
import { yearOf } from '@/utils';

/** Filtros do histórico; `'ALL'` é "Todos". */
export interface HistoryFilters {
  year: number | 'ALL';
  assetClass: AssetFilter;
  type: TransactionType | 'ALL';
}

export const DEFAULT_HISTORY_FILTERS: HistoryFilters = { year: 'ALL', assetClass: 'ALL', type: 'ALL' };

/** Transações que atendem a todos os filtros ao mesmo tempo, na ordem recebida. */
export function filterTransactions(transactions: Transaction[], filters: HistoryFilters): Transaction[] {
  return transactions.filter(
    (transaction) =>
      (filters.year === 'ALL' || yearOf(transaction.purchasedAt) === filters.year) &&
      (filters.assetClass === 'ALL' || transaction.assetClass === filters.assetClass) &&
      (filters.type === 'ALL' || transaction.type === filters.type),
  );
}
