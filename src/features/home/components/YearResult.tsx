import { useMemo, useState } from 'react';
import { YearSelect } from '@/components/YearSelect';
import { Card, CardContent } from '@/components/ui/card';
import { useResultados } from '@/features/impostos/hooks/useResultados';
import { TAX_DISCLAIMER } from '@/features/impostos/utils/impostos';
import { useRealizedProfitByTicker } from '@/features/portfolio/hooks/useRealizedProfitByTicker';
import { useTransactions } from '@/features/portfolio/hooks/useTransactions';
import { useProventosResumo } from '@/features/proventos/hooks/useProventos';
import { availableYears } from '@/features/proventos/utils/proventos';
import { cn } from '@/lib/utils';
import { formatCurrency, sumByTicker } from '@/utils';

function resultColor(value: number) {
  return value >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400';
}

/**
 * Resultado de um ano: lucro realizado nas vendas, proventos líquidos e
 * imposto estimado. O imposto é só uma estimativa e não é descontado do
 * resultado. Um valor que não carregou (ou que ainda é do ano anterior)
 * aparece como "—".
 */
export function YearResult() {
  const [year, setYear] = useState(() => new Date().getFullYear());
  const { data: transactions } = useTransactions();
  const years = useMemo(
    () => availableYears((transactions ?? []).map((transaction) => transaction.purchasedAt)),
    [transactions],
  );

  const realizedByTicker = useRealizedProfitByTicker(year);
  const proventos = useProventosResumo(year);
  const resultados = useResultados(year);

  const realized = realizedByTicker && sumByTicker(realizedByTicker);
  const income = proventos.isPlaceholderData ? undefined : proventos.data?.totalLiquido;
  const tax = resultados.isPlaceholderData ? undefined : resultados.data?.totalAno.impostoEstimado;
  const result = realized === undefined || income === undefined ? undefined : realized + income;

  const parts = [
    { label: 'Lucro realizado', value: realized, colored: true },
    { label: 'Proventos líquidos', value: income, colored: true },
    { label: 'Imposto estimado', value: tax, colored: false },
  ];

  return (
    <section aria-label={`Resultado em ${year}`} className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1">
          <h2 className="text-lg font-semibold tracking-tight">Resultado em {year}</h2>
          <p className="text-sm text-muted-foreground">Só o que aconteceu no ano: vendas, proventos e imposto.</p>
        </div>
        <YearSelect value={year} years={years} onChange={setYear} />
      </div>

      <Card>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Realizado + proventos do ano</p>
              <p className={cn('text-2xl font-semibold tabular-nums', result !== undefined && resultColor(result))}>
                {result === undefined ? '—' : formatCurrency(result)}
              </p>
            </div>
            <dl className="grid grid-cols-3 gap-4 text-sm sm:gap-8">
              {parts.map((part) => (
                <div key={part.label}>
                  <dt className="text-xs text-muted-foreground">{part.label}</dt>
                  <dd
                    className={cn(
                      'font-medium tabular-nums',
                      part.colored && part.value !== undefined && resultColor(part.value),
                    )}
                  >
                    {part.value === undefined ? '—' : formatCurrency(part.value)}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
          <p className="text-xs text-muted-foreground">
            O imposto não é descontado do resultado. {TAX_DISCLAIMER}
          </p>
        </CardContent>
      </Card>
    </section>
  );
}
