import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { AssetClassFilter } from '@/features/portfolio/components/AssetClassFilter';
import { AssetTable } from '@/features/portfolio/components/AssetTable';
import { ContributionDialog } from '@/features/portfolio/components/ContributionDialog';
import { PastPosition } from '@/features/portfolio/components/PastPosition';
import { PortfolioSkeleton } from '@/features/portfolio/components/PortfolioSkeleton';
import { PositionSelect } from '@/features/portfolio/components/PositionSelect';
import { PortfolioSummaryCards } from '@/features/portfolio/components/PortfolioSummaryCards';
import { PortfolioCharts } from '@/features/portfolio/components/PortfolioCharts'; // 🚀 IMPORTAMOS SEU NOVO GRÁFICO AQUI!
import { usePortfolio } from '@/features/portfolio/hooks/usePortfolio';
import { useRealizedProfitByTicker } from '@/features/portfolio/hooks/useRealizedProfitByTicker';
import { useTransactions } from '@/features/portfolio/hooks/useTransactions';
import { getHoldingsFromTransactions } from '@/features/portfolio/services/holdings';
import type { AssetFilter } from '@/features/portfolio/types';
import { useProventosByTicker } from '@/features/proventos/hooks/useProventosByTicker';
import { distinctYears, endOfYear } from '@/utils';

export function PortfolioPage() {
  const { portfolio, isLoading, isError, isFetching, refetch } = usePortfolio();
  const { data: transactions } = useTransactions();

  // "Posição em": anos passados com transação. Se o ano escolhido deixar de existir, volta para hoje.
  const pastYears = useMemo(() => {
    const currentYear = new Date().getFullYear();
    return distinctYears((transactions ?? []).map((transaction) => transaction.purchasedAt)).filter(
      (year) => year < currentYear,
    );
  }, [transactions]);
  const [chosenYear, setChosenYear] = useState<number | null>(null);
  const positionYear = chosenYear !== null && pastYears.includes(chosenYear) ? chosenYear : null;

  const pastHoldings = useMemo(
    () =>
      positionYear === null
        ? []
        : getHoldingsFromTransactions(transactions ?? [], { until: endOfYear(positionYear) }),
    [transactions, positionYear],
  );

  // Hoje: todo o histórico. Em data passada: só o ano escolhido.
  const incomeByTicker = useProventosByTicker(positionYear ?? undefined);
  const realizedByTicker = useRealizedProfitByTicker(positionYear ?? undefined);
  const [filter, setFilter] = useState<AssetFilter>('ALL');

  const filteredAssets = useMemo(() => {
    if (!portfolio) return [];
    if (filter === 'ALL') return portfolio.assets;
    return portfolio.assets.filter((asset) => asset.assetClass === filter);
  }, [portfolio, filter]);

  return (
    <section className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-16">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-2">
          <h1 className="text-3xl font-semibold tracking-tight">{portfolio?.name ?? 'Minha Carteira'}</h1>
          <p className="text-muted-foreground">
            Acompanhe a performance consolidada dos seus ativos.
            {isFetching && !isLoading && positionYear === null && ' Atualizando cotações…'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {pastYears.length > 0 && <PositionSelect value={positionYear} years={pastYears} onChange={setChosenYear} />}
          <ContributionDialog />
        </div>
      </div>

      {isLoading && positionYear === null && <PortfolioSkeleton />}

      {isError && !isLoading && (
        <div className="flex flex-col items-start gap-3 rounded-lg border border-dashed p-8 text-sm text-muted-foreground">
          <p>Não foi possível carregar sua carteira agora. Tente novamente em instantes.</p>
          <Button size="sm" variant="outline" onClick={() => refetch()}>
            Tentar novamente
          </Button>
        </div>
      )}

      {positionYear !== null && !isError && (
        <PastPosition
          year={positionYear}
          holdings={pastHoldings}
          realizedByTicker={realizedByTicker}
          incomeByTicker={incomeByTicker}
          filter={filter}
          onFilterChange={setFilter}
        />
      )}

      {portfolio && !isLoading && positionYear === null && (
        <>
          <PortfolioSummaryCards
            portfolio={portfolio}
            realizedByTicker={realizedByTicker}
            incomeByTicker={incomeByTicker}
          />
          
          {/* 🚀 E COLOCAMOS ELE NA TELA AQUI: */}
          <PortfolioCharts portfolio={portfolio} />
          
          <div className="flex flex-col gap-4">
            <AssetClassFilter value={filter} onChange={setFilter} />
            <AssetTable assets={filteredAssets} realizedByTicker={realizedByTicker} incomeByTicker={incomeByTicker} />
          </div>
        </>
      )}
    </section>
  );
}