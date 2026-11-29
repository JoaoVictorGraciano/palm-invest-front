import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import type { Portfolio } from '@/types';
import { calculateTotalReturn, formatCurrency, formatPercentage, sumIncomeOfAssets } from '@/utils';

interface DashboardSummaryCardsProps {
  portfolio: Portfolio;
  /** Proventos líquidos recebidos por ticker, de todos os anos; `undefined` se indisponível. */
  incomeByTicker?: ReadonlyMap<string, number>;
}

function resultColor(value: number) {
  return value >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400';
}

/** Cards da posição de hoje. O resultado de um ano fica em `YearResult`. */
export function DashboardSummaryCards({ portfolio, incomeByTicker }: DashboardSummaryCardsProps) {
  // Rentabilidade sobre o investido: só posições atuais e os proventos delas.
  const heldIncome = incomeByTicker ? sumIncomeOfAssets(portfolio.assets, incomeByTicker) : undefined;
  const returnOnInvested = calculateTotalReturn(portfolio.totalInvested, portfolio.profit, heldIncome ?? 0);

  const cards = [
    { label: 'Patrimônio total', value: formatCurrency(portfolio.currentValue) },
    { label: 'Total investido', value: formatCurrency(portfolio.totalInvested) },
    {
      label: 'Lucro em aberto',
      value: formatCurrency(portfolio.profit),
      detail: `${formatPercentage(portfolio.profitPercentage)} sobre o investido`,
      colorClass: resultColor(portfolio.profit),
    },
    {
      label: 'Rentabilidade com proventos',
      value: heldIncome === undefined ? '—' : formatPercentage(returnOnInvested.totalPercentage),
      detail:
        heldIncome === undefined
          ? 'Lucro em aberto + proventos'
          : `Em aberto ${formatPercentage(returnOnInvested.appreciationPercentage)} + proventos ${formatPercentage(returnOnInvested.incomePercentage, 'pt-BR', 'never')}`,
      colorClass: heldIncome === undefined ? undefined : resultColor(returnOnInvested.total),
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      {cards.map((card) => (
        <Card key={card.label}>
          <CardHeader className="pb-0">
            <CardTitle className="text-sm font-normal text-muted-foreground">{card.label}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className={cn('text-xl font-semibold tabular-nums', card.colorClass)}>{card.value}</p>
            {card.detail && <p className="text-xs text-muted-foreground">{card.detail}</p>}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
