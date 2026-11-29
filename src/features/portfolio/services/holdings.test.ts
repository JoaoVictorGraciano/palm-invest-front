import { describe, expect, it } from 'vitest';
import { ASSET_CLASS } from '@/types';
import { getAvailableQuantity, getHoldingsFromTransactions } from '@/features/portfolio/services/holdings';
import { TRANSACTION_TYPE } from '@/features/portfolio/types';
import type { Transaction } from '@/features/portfolio/types';
import { sumRealizedByTicker } from '@/features/portfolio/hooks/useRealizedProfitByTicker';
import { endOfYear } from '@/utils';

function transaction(overrides: Partial<Transaction>): Transaction {
  return {
    id: crypto.randomUUID(),
    ticker: 'PETR4',
    name: 'PETR4',
    assetClass: ASSET_CLASS.STOCK,
    type: TRANSACTION_TYPE.BUY,
    quantity: 100,
    pricePaid: 10,
    purchasedAt: '2025-01-01T10:00:00',
    broker: '',
    fee: 0,
    observation: '',
    realizedProfit: null,
    ...overrides,
  };
}

describe('getHoldingsFromTransactions', () => {
  it('calcula o custo médio ponderado de duas compras', () => {
    const [holding] = getHoldingsFromTransactions([
      transaction({ quantity: 100, pricePaid: 10 }),
      transaction({ quantity: 300, pricePaid: 20, purchasedAt: '2025-02-01T10:00:00' }),
    ]);

    expect(holding).toMatchObject({ ticker: 'PETR4', quantity: 400, averageCost: 17.5, assetClass: ASSET_CLASS.STOCK });
  });

  it('embute as taxas da compra no custo médio', () => {
    const [holding] = getHoldingsFromTransactions([transaction({ quantity: 10, pricePaid: 10, fee: 5 })]);

    expect(holding.averageCost).toBe(10.5);
  });

  it('venda reduz a quantidade sem alterar o custo médio, mesmo fora de ordem na lista', () => {
    const [holding] = getHoldingsFromTransactions([
      transaction({ type: TRANSACTION_TYPE.SELL, quantity: 40, pricePaid: 50, purchasedAt: '2025-03-01T10:00:00' }),
      transaction({ quantity: 100, pricePaid: 10 }),
    ]);

    expect(holding).toMatchObject({ quantity: 60, averageCost: 10 });
  });

  it('posição zerada some da carteira', () => {
    const holdings = getHoldingsFromTransactions([
      transaction({ quantity: 100 }),
      transaction({ type: TRANSACTION_TYPE.SELL, quantity: 100, purchasedAt: '2025-03-01T10:00:00' }),
      transaction({ ticker: 'BTC', name: 'BTC', assetClass: ASSET_CLASS.CRYPTO, quantity: 1 }),
    ]);

    expect(holdings.map((holding) => holding.ticker)).toEqual(['BTC']);
  });

  describe('compra e venda no mesmo instante (a API lista a mais recente primeiro, então a venda vem antes)', () => {
    const SAME = '2025-05-10T10:00:00';

    it('a compra conta antes da venda: compra e venda iguais zeram a posição', () => {
      const holdings = getHoldingsFromTransactions([
        transaction({ id: '2', type: TRANSACTION_TYPE.SELL, quantity: 100, pricePaid: 12, purchasedAt: SAME }),
        transaction({ id: '1', quantity: 100, pricePaid: 10, purchasedAt: SAME }),
      ]);

      expect(holdings).toEqual([]);
    });

    it('o custo médio usa a compra do mesmo instante antes de reduzir a quantidade', () => {
      const [holding] = getHoldingsFromTransactions([
        transaction({ id: '3', type: TRANSACTION_TYPE.SELL, quantity: 100, pricePaid: 30, purchasedAt: SAME }),
        transaction({ id: '2', quantity: 100, pricePaid: 20, purchasedAt: SAME }),
        transaction({ id: '1', quantity: 100, pricePaid: 10 }),
      ]);

      expect(holding).toMatchObject({ quantity: 100, averageCost: 15 });
    });

    it('é o mesmo instante também quando a API omite os segundos', () => {
      const holdings = getHoldingsFromTransactions([
        transaction({ id: '2', type: TRANSACTION_TYPE.SELL, quantity: 100, purchasedAt: '2025-05-10T10:00' }),
        transaction({ id: '1', quantity: 100, purchasedAt: SAME }),
      ]);

      expect(holdings).toEqual([]);
    });
  });

  it('mantém a classe do ativo (FII, ETF, BDR) na posição, como ativo da B3', () => {
    const holdings = getHoldingsFromTransactions([
      transaction({ ticker: 'MXRF11', name: 'MXRF11', assetClass: ASSET_CLASS.FII }),
      transaction({ ticker: 'BOVA11', name: 'BOVA11', assetClass: ASSET_CLASS.ETF }),
      transaction({ ticker: 'AAPL34', name: 'AAPL34', assetClass: ASSET_CLASS.BDR }),
    ]);

    expect(holdings.map((holding) => [holding.ticker, holding.assetClass])).toEqual([
      ['MXRF11', 'FII'],
      ['BOVA11', 'ETF'],
      ['AAPL34', 'BDR'],
    ]);
    expect(holdings.every((holding) => 'exchange' in holding && holding.exchange === 'B3')).toBe(true);
  });

  describe('posição na data de corte', () => {
    const until = endOfYear(2025);

    it('venda e compra depois de 31/12 não contam', () => {
      const transactions = [
        transaction({ quantity: 100, pricePaid: 10, purchasedAt: '2025-03-01T10:00:00' }),
        transaction({ type: TRANSACTION_TYPE.SELL, quantity: 60, purchasedAt: '2026-01-01T00:00:00' }),
        transaction({ quantity: 100, pricePaid: 50, purchasedAt: '2026-02-01T10:00:00' }),
      ];

      expect(getHoldingsFromTransactions(transactions, { until })).toMatchObject([{ quantity: 100, averageCost: 10 }]);
      expect(getHoldingsFromTransactions(transactions)[0].quantity).toBe(140);
    });

    it('31/12 às 23:59:59 ainda conta, inclusive com fração de segundo', () => {
      const holdings = getHoldingsFromTransactions(
        [
          transaction({ quantity: 10, purchasedAt: '2025-12-31T23:59:59' }),
          transaction({ ticker: 'VALE3', quantity: 5, purchasedAt: '2025-12-31T23:59:59.7' }),
          transaction({ ticker: 'ITUB4', quantity: 1, purchasedAt: '2026-01-01T00:00' }),
        ],
        { until },
      );

      expect(holdings.map((holding) => holding.ticker)).toEqual(['PETR4', 'VALE3']);
    });

    it('posição zerada antes da data some, mesmo que tenha sido recomprada depois', () => {
      const transactions = [
        transaction({ quantity: 100, purchasedAt: '2025-01-10T10:00:00' }),
        transaction({ type: TRANSACTION_TYPE.SELL, quantity: 100, purchasedAt: '2025-11-10T10:00:00' }),
        transaction({ quantity: 30, pricePaid: 20, purchasedAt: '2026-03-10T10:00:00' }),
      ];

      expect(getHoldingsFromTransactions(transactions, { until })).toEqual([]);
      expect(getHoldingsFromTransactions(transactions)).toMatchObject([{ quantity: 30, averageCost: 20 }]);
    });

    it('usa a mesma regra de custo: taxas incluídas, e o custo recomeça quando a posição zera', () => {
      const [holding] = getHoldingsFromTransactions(
        [
          transaction({ quantity: 100, pricePaid: 10, purchasedAt: '2024-01-10T10:00:00' }),
          transaction({ type: TRANSACTION_TYPE.SELL, quantity: 100, purchasedAt: '2024-06-10T10:00:00' }),
          transaction({ quantity: 10, pricePaid: 30, fee: 5, purchasedAt: '2025-02-10T10:00:00' }),
        ],
        { until },
      );

      expect(holding).toMatchObject({ quantity: 10, averageCost: 30.5 });
    });
  });

  it('getAvailableQuantity devolve o saldo do ticker, ou 0 se não houver posição', () => {
    const transactions = [transaction({ quantity: 100 })];

    expect(getAvailableQuantity(transactions, 'petr4')).toBe(100);
    expect(getAvailableQuantity(transactions, 'VALE3')).toBe(0);
  });
});

describe('sumRealizedByTicker', () => {
  const sell = (ticker: string, realizedProfit: number, purchasedAt: string) =>
    transaction({ ticker, type: TRANSACTION_TYPE.SELL, realizedProfit, purchasedAt });
  const transactions = [
    sell('PETR4', 100, '2025-12-31T23:59:59'),
    sell('PETR4', 40, '2026-01-01T00:00:00'),
    sell('VALE3', -30, '2025-06-01T10:00:00'),
    transaction({}),
  ];

  it('sem ano, soma todo o histórico; com ano, só as vendas daquele ano', () => {
    expect([...sumRealizedByTicker(transactions)]).toEqual([['PETR4', 140], ['VALE3', -30]]);
    expect([...sumRealizedByTicker(transactions, 2025)]).toEqual([['PETR4', 100], ['VALE3', -30]]);
    expect([...sumRealizedByTicker(transactions, 2026)]).toEqual([['PETR4', 40]]);
  });
});
