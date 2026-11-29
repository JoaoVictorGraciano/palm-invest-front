import { describe, expect, it } from 'vitest';
import { ASSET_CLASS } from '@/types';
import { getAvailableQuantity, getHoldingsFromTransactions } from '@/features/portfolio/services/holdings';
import { TRANSACTION_TYPE } from '@/features/portfolio/types';
import type { Transaction } from '@/features/portfolio/types';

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

  it('getAvailableQuantity devolve o saldo do ticker, ou 0 se não houver posição', () => {
    const transactions = [transaction({ quantity: 100 })];

    expect(getAvailableQuantity(transactions, 'petr4')).toBe(100);
    expect(getAvailableQuantity(transactions, 'VALE3')).toBe(0);
  });
});
