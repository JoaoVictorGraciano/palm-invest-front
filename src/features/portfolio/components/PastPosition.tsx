import { useMemo } from 'react';
import { AssetClassFilter } from '@/features/portfolio/components/AssetClassFilter';
import { CompositionChart } from '@/features/portfolio/components/CompositionChart';
import { compositionByCost } from '@/features/portfolio/services/composition';
import type { AssetFilter, AssetHolding } from '@/features/portfolio/types';
import { cn } from '@/lib/utils';
import { ASSET_CLASS_LABEL, formatCurrency, sumByTicker } from '@/utils';

interface PastPositionProps {
  year: number;
  /** Posição em 31/12 do ano. */
  holdings: AssetHolding[];
  /** Lucro realizado por ticker, só das vendas do ano. */
  realizedByTicker?: ReadonlyMap<string, number>;
  /** Proventos líquidos por ticker, só do ano; `undefined` enquanto carregam ou se falharem. */
  incomeByTicker?: ReadonlyMap<string, number>;
  filter: AssetFilter;
  onFilterChange: (filter: AssetFilter) => void;
}

function resultColor(value: number) {
  return value >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400';
}

/** Valor em reais, ou "—" enquanto não houver dado. */
function Money({ value, colored = false }: { value: number | undefined; colored?: boolean }) {
  if (value === undefined) return <>—</>;
  return <span className={cn(colored && resultColor(value))}>{formatCurrency(value)}</span>;
}

function add(a: number | undefined, b: number | undefined): number | undefined {
  return a === undefined || b === undefined ? undefined : a + b;
}

/**
 * Carteira em 31/12 de um ano passado: só custo (quantidade, custo médio e
 * custo total), com o lucro realizado e os proventos daquele ano. Cotação,
 * valor atual e lucro em aberto não existem para uma data passada. Sem
 * exclusão de ativo aqui: ela apagaria também o histórico posterior à data.
 */
export function PastPosition({
  year,
  holdings,
  realizedByTicker,
  incomeByTicker,
  filter,
  onFilterChange,
}: PastPositionProps) {
  const date = `31/12/${year}`;
  const totalCost = holdings.reduce((sum, holding) => sum + holding.quantity * holding.averageCost, 0);
  const realized = realizedByTicker && sumByTicker(realizedByTicker);
  const income = incomeByTicker && sumByTicker(incomeByTicker);

  const slices = useMemo(() => compositionByCost(holdings), [holdings]);
  const visible = filter === 'ALL' ? holdings : holdings.filter((holding) => holding.assetClass === filter);

  const cards = [
    { label: 'Custo total', value: totalCost, detail: `Das posições em ${date}`, colored: false },
    { label: `Lucro realizado em ${year}`, value: realized, detail: 'Nas vendas do ano', colored: true },
    { label: `Proventos em ${year}`, value: income, detail: 'Líquidos recebidos no ano', colored: true },
    { label: `Resultado em ${year}`, value: add(realized, income), detail: 'Realizado + proventos do ano', colored: true },
  ];

  return (
    <>
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-semibold tracking-tight">Situação em {date}</h2>
        <p className="text-sm text-muted-foreground">Valores de mercado só na posição de hoje.</p>
      </div>

      <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {cards.map((card) => (
          <div key={card.label} className="rounded-lg border bg-card p-4 text-card-foreground">
            <dt className="text-sm text-muted-foreground">{card.label}</dt>
            <dd className="text-lg font-semibold tabular-nums">
              <Money value={card.value} colored={card.colored} />
            </dd>
            <dd className="text-xs text-muted-foreground">{card.detail}</dd>
          </div>
        ))}
      </dl>

      {holdings.length === 0 ? (
        <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
          Nenhum ativo em carteira em {date}.
        </p>
      ) : (
        <>
          <CompositionChart title={`Composição pelo custo em ${date}`} valueLabel="Custo total" slices={slices} />

          <div className="flex flex-col gap-4">
            <AssetClassFilter value={filter} onChange={onFilterChange} />
            {visible.length === 0 ? (
              <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
                Nenhum ativo encontrado nesta categoria.
              </p>
            ) : (
              <div className="flex flex-col gap-2">
                <div className="overflow-x-auto rounded-lg border">
                  <table className="w-full text-sm" aria-label={`Situação em ${date}`}>
                    <thead>
                      <tr className="border-b bg-muted/50 text-left text-muted-foreground">
                        <th className="px-4 py-3 font-medium">Ativo</th>
                        <th className="px-4 py-3 font-medium">Classe</th>
                        <th className="px-4 py-3 text-right font-medium">Quantidade</th>
                        <th className="px-4 py-3 text-right font-medium">Custo médio</th>
                        <th className="px-4 py-3 text-right font-medium">Custo total</th>
                        <th className="px-4 py-3 text-right font-medium">Lucro realizado em {year}</th>
                        <th className="px-4 py-3 text-right font-medium">Proventos em {year}</th>
                        <th className="px-4 py-3 text-right font-medium">Resultado em {year}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visible.map((holding) => {
                        const assetRealized = realizedByTicker && (realizedByTicker.get(holding.ticker) ?? 0);
                        const assetIncome = incomeByTicker && (incomeByTicker.get(holding.ticker) ?? 0);

                        return (
                          <tr key={holding.id} className="border-b last:border-0">
                            <td className="px-4 py-3 font-medium">{holding.ticker}</td>
                            <td className="px-4 py-3">
                              <span className="rounded-full border px-2 py-0.5 text-xs text-muted-foreground">
                                {ASSET_CLASS_LABEL[holding.assetClass]}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-right">{holding.quantity}</td>
                            <td className="px-4 py-3 text-right">{formatCurrency(holding.averageCost)}</td>
                            <td className="px-4 py-3 text-right font-medium">
                              {formatCurrency(holding.quantity * holding.averageCost)}
                            </td>
                            <td className="px-4 py-3 text-right whitespace-nowrap">
                              <Money value={assetRealized} colored />
                            </td>
                            <td className="px-4 py-3 text-right whitespace-nowrap">
                              <Money value={assetIncome} />
                            </td>
                            <td className="px-4 py-3 text-right font-medium whitespace-nowrap">
                              <Money value={add(assetRealized, assetIncome)} colored />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <p className="text-xs text-muted-foreground">
                  Custo médio com as taxas, só com as transações até {date}. Lucro realizado, proventos e resultado
                  contam só {year}; os cards também incluem ativos vendidos por inteiro no ano.
                </p>
              </div>
            )}
          </div>
        </>
      )}
    </>
  );
}
