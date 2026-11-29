import { useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { HistoryFilterBar } from '@/features/portfolio/components/HistoryFilterBar';
import { HistorySkeleton } from '@/features/portfolio/components/HistorySkeleton';
import { TransactionHistoryTable } from '@/features/portfolio/components/TransactionHistoryTable';
import { useRememberedHistoryFilters } from '@/features/portfolio/hooks/useRememberedHistoryFilters';
import { useTransactionHistory } from '@/features/portfolio/hooks/useTransactionHistory';
import { DEFAULT_HISTORY_FILTERS, filterTransactions } from '@/features/portfolio/services/history-filter';
import type { HistoryFilters } from '@/features/portfolio/services/history-filter';
import { distinctYears } from '@/utils';

export function HistoryPage() {
  const { transactions, isLoading, isError, refetch } = useTransactionHistory();
  const [savedFilters, setFilters] = useRememberedHistoryFilters();

  const years = useMemo(
    () => distinctYears(transactions.map((transaction) => transaction.purchasedAt)),
    [transactions],
  );

  // O ano lembrado pode não existir mais (transações excluídas, outra conta): vale "Todos".
  const filters = useMemo<HistoryFilters>(
    () =>
      savedFilters.year === 'ALL' || years.includes(savedFilters.year)
        ? savedFilters
        : { ...savedFilters, year: 'ALL' },
    [savedFilters, years],
  );

  const filtered = useMemo(() => filterTransactions(transactions, filters), [transactions, filters]);

  return (
    <section className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-16">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">Histórico de transações</h1>
        <p className="text-muted-foreground">Extrato completo de compras e vendas registradas na carteira.</p>
      </div>

      {isLoading && <HistorySkeleton />}

      {isError && !isLoading && (
        <div className="flex flex-col items-start gap-3 rounded-lg border border-dashed p-8 text-sm text-muted-foreground">
          <p>Não foi possível carregar o extrato agora. Tente novamente em instantes.</p>
          <Button size="sm" variant="outline" onClick={() => refetch()}>
            Tentar novamente
          </Button>
        </div>
      )}

      {!isLoading && !isError && transactions.length > 0 && (
        <div className="flex flex-col gap-3">
          <HistoryFilterBar filters={filters} years={years} onChange={setFilters} />
          <p role="status" className="text-sm text-muted-foreground">
            {filtered.length === transactions.length
              ? `${transactions.length} ${transactions.length === 1 ? 'transação' : 'transações'}`
              : `${filtered.length} de ${transactions.length} ${transactions.length === 1 ? 'transação' : 'transações'}`}
          </p>
        </div>
      )}

      {!isLoading &&
        !isError &&
        (transactions.length > 0 && filtered.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed p-8 text-sm text-muted-foreground">
            <p>Nenhuma transação com esses filtros.</p>
            <Button size="sm" variant="outline" onClick={() => setFilters(DEFAULT_HISTORY_FILTERS)}>
              Limpar filtros
            </Button>
          </div>
        ) : (
          <TransactionHistoryTable transactions={filtered} />
        ))}
    </section>
  );
}
