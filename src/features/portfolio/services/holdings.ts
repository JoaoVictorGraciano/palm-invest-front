import { ASSET_CLASS, isB3AssetClass } from '@/types';
import { TRANSACTION_TYPE } from '@/features/portfolio/types';
import type { AssetHolding, Transaction } from '@/features/portfolio/types';

/** Data/hora local com segundos: "2025-03-10T13:00" e "2025-03-10T13:00:00" são o mesmo instante. */
function toInstant(localDateTime: string): string {
  return localDateTime.length === 16 ? `${localDateTime}:00` : localDateTime;
}

function compareText(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/**
 * Ordem da linha do tempo, igual à da API (`LinhaDoTempo.ORDEM`): por data
 * e, no mesmo instante, compra antes de venda; o id desempata o resto.
 */
export function compareByTimeline(a: Transaction, b: Transaction): number {
  const sellLast = (transaction: Transaction) => (transaction.type === TRANSACTION_TYPE.SELL ? 1 : 0);

  return (
    compareText(toInstant(a.purchasedAt), toInstant(b.purchasedAt)) ||
    sellLast(a) - sellLast(b) ||
    a.id.localeCompare(b.id, undefined, { numeric: true })
  );
}

/**
 * Agrega as transações por ticker em posições (`AssetHolding`), processando
 * o histórico em ordem cronológica (`compareByTimeline`):
 * - Compras recalculam o custo médio ponderado, com as taxas embutidas no
 *   custo (`Σ(quantidade × preço + taxa) / Σ(quantidade)`).
 * - Vendas apenas reduzem a quantidade em estoque; o custo médio da posição
 *   remanescente não muda (prática contábil padrão de custo médio).
 * Um ticker cuja quantidade final chega a zero (ou menos) não aparece mais
 * na carteira.
 *
 * Com `until` (data de corte local, ex: "2025-12-31T23:59:59"), só entram as
 * transações até esse instante, inclusive: é a posição naquela data.
 */
export function getHoldingsFromTransactions(
  transactions: Transaction[],
  { until }: { until?: string } = {},
): AssetHolding[] {
  const transactionsByTicker = new Map<string, Transaction[]>();

  for (const transaction of transactions) {
    // Até o segundo: uma fração depois de 23:59:59 ainda é do mesmo dia.
    if (until !== undefined && toInstant(transaction.purchasedAt).slice(0, until.length) > until) continue;

    const group = transactionsByTicker.get(transaction.ticker) ?? [];
    group.push(transaction);
    transactionsByTicker.set(transaction.ticker, group);
  }

  const holdings: AssetHolding[] = [];

  for (const [ticker, group] of transactionsByTicker) {
    const sorted = [...group].sort(compareByTimeline);

    let quantity = 0;
    let averageCost = 0;

    for (const transaction of sorted) {
      if (transaction.type === TRANSACTION_TYPE.SELL) {
        quantity = Math.max(0, quantity - transaction.quantity);
      } else {
        const totalCost =
          quantity * averageCost + transaction.quantity * transaction.pricePaid + transaction.fee;
        quantity += transaction.quantity;
        averageCost = quantity === 0 ? 0 : totalCost / quantity;
      }
    }

    if (quantity <= 0) continue;

    const mostRecent = sorted[sorted.length - 1];
    const base = {
      id: `holding-${ticker.toLowerCase()}`,
      ticker,
      name: mostRecent.name,
      quantity,
      averageCost,
    };

    holdings.push(
      isB3AssetClass(mostRecent.assetClass)
        ? { ...base, assetClass: mostRecent.assetClass, exchange: 'B3' }
        : { ...base, assetClass: ASSET_CLASS.CRYPTO },
    );
  }

  return holdings;
}

/** Quantidade em estoque de um ticker, derivada do histórico (0 se não houver posição). */
export function getAvailableQuantity(transactions: Transaction[], ticker: string): number {
  const normalizedTicker = ticker.trim().toUpperCase();
  const holding = getHoldingsFromTransactions(transactions).find((item) => item.ticker === normalizedTicker);
  return holding?.quantity ?? 0;
}
