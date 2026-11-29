import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PortfolioPage } from '@/features/portfolio/PortfolioPage';
import { compositionByCost } from '@/features/portfolio/services/composition';
import { getHoldingsFromTransactions } from '@/features/portfolio/services/holdings';
import { toTransaction } from '@/features/portfolio/services/transactions.api';
import { buy, stubProventosApi } from '@/features/proventos/test/fake-proventos-api';
import type { FakeProvento, FakeTransaction } from '@/features/proventos/test/fake-proventos-api';
import { chooseOption, optionLabels } from '@/test/select';
import { endOfYear } from '@/utils';

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

let nextId = 1;
function tx(
  type: 'BUY' | 'SELL',
  symbol: string,
  assetClass: string,
  date: string,
  quantity: number,
  price: number,
  extra: Partial<FakeTransaction> = {},
): FakeTransaction {
  return { ...buy(symbol, assetClass, date, price), id: String(nextId++), type, quantity, ...extra };
}

const TRANSACTIONS = [
  tx('BUY', 'PETR4', 'STOCK', '2024-03-01T10:00:00', 100, 10, { fee: 50 }),
  // VALE3: comprada em 2024 e vendida por inteiro em 2025.
  tx('BUY', 'VALE3', 'STOCK', '2024-05-01T10:00:00', 10, 60),
  tx('SELL', 'VALE3', 'STOCK', '2025-04-01T10:00:00', 10, 70, { lucroRealizado: 100 }),
  tx('SELL', 'PETR4', 'STOCK', '2025-12-31T23:59:59', 20, 15, { lucroRealizado: 90 }),
  // Depois de 31/12/2025: não conta para a posição de 2025.
  tx('SELL', 'PETR4', 'STOCK', '2026-01-01T00:00:00', 50, 20, { lucroRealizado: 475 }),
  tx('BUY', 'HGLG11', 'FII', '2026-02-01T10:00:00', 5, 150),
];

function provento(id: number, assetSymbol: string, dataPagamento: string, valorBruto: number): FakeProvento {
  return {
    id,
    assetSymbol,
    assetClass: 'STOCK',
    tipo: 'DIVIDENDO',
    dataPagamento,
    valorBruto,
    irRetido: 0,
    observacao: null,
  };
}

const PROVENTOS = [
  provento(1, 'PETR4', '2024-08-01', 7),
  provento(2, 'PETR4', '2025-08-01', 30),
  provento(3, 'VALE3', '2025-03-01', 4),
  provento(4, 'PETR4', '2026-08-01', 500),
];

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <PortfolioPage />
    </QueryClientProvider>,
  );
  return userEvent.setup();
}

const positionSelect = () => screen.findByRole('combobox', { name: 'Posição em' });

/** Texto com os espaços não separáveis do Intl trocados por espaços comuns. */
function text(element: Element | null | undefined) {
  return (element?.textContent ?? '').replace(/\s/g, ' ');
}

function card(label: string) {
  return text(screen.getByText(label, { selector: 'dt' }).parentElement);
}

function tableRows(table: HTMLElement) {
  return within(table)
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell').map(text));
}

describe('Carteira: "Posição em"', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 10, 29, 12));
  });

  function stub() {
    return stubProventosApi({ transactions: TRANSACTIONS, proventos: PROVENTOS, quotes: { PETR4: 20, HGLG11: 160 } });
  }

  it('começa em "Hoje" e oferece 31/12 de cada ano com transação, menos o atual', async () => {
    stub();
    const user = renderPage();

    const select = await positionSelect();
    expect(select).toHaveTextContent('Hoje');
    expect(await optionLabels(user, select)).toEqual(['Hoje', '31/12/2025', '31/12/2024']);
  });

  it('em 31/12 mostra a situação pelo custo, só com as transações até a data e os resultados do ano', async () => {
    const { callsTo } = stub();
    const user = renderPage();

    await chooseOption(user, await positionSelect(), '31/12/2025');

    expect(await screen.findByRole('heading', { name: 'Situação em 31/12/2025' })).toBeInTheDocument();
    expect(screen.getByText('Valores de mercado só na posição de hoje.')).toBeInTheDocument();
    expect(callsTo('GET', '/api/proventos').map(([input]) => new URL(String(input)).search)).toContain('?ano=2025');

    const table = screen.getByRole('table', { name: 'Situação em 31/12/2025' });
    await waitFor(() =>
      // PETR4: 100 − 20 (às 23:59:59 ainda conta); custo com a taxa: (1.000 + 50) / 100 = 10,50.
      // VALE3 zerou em abril e HGLG11 só foi comprado em 2026: não aparecem.
      expect(tableRows(table)).toEqual([
        ['PETR4', 'Ação', '80', 'R$ 10,50', 'R$ 840,00', 'R$ 90,00', 'R$ 30,00', 'R$ 120,00'],
      ]),
    );

    // Os cards também contam VALE3, vendida por inteiro no ano.
    expect(card('Custo total')).toContain('R$ 840,00');
    expect(card('Lucro realizado em 2025')).toContain('R$ 190,00');
    expect(card('Proventos em 2025')).toContain('R$ 34,00');
    expect(card('Resultado em 2025')).toContain('R$ 224,00');
  });

  it('em 31/12 esconde cotação, valor atual, lucro em aberto, a lixeira e "Valorização por ativo"', async () => {
    stub();
    const user = renderPage();
    expect(await screen.findByRole('heading', { name: 'Valorização por ativo' })).toBeInTheDocument();

    await chooseOption(user, await positionSelect(), '31/12/2025');
    await screen.findByRole('heading', { name: 'Situação em 31/12/2025' });

    expect(screen.getByRole('heading', { name: 'Composição pelo custo em 31/12/2025' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Valorização por ativo' })).not.toBeInTheDocument();
    for (const label of ['Cotação atual', 'Valor atual', 'Lucro em aberto', 'Resultado total']) {
      expect(screen.queryByText(label)).not.toBeInTheDocument();
    }
    expect(screen.queryByRole('button', { name: /Remover/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Nova transação' })).toBeInTheDocument();
  });

  it('voltar para "Hoje" traz os valores de mercado e o histórico inteiro', async () => {
    stub();
    const user = renderPage();

    await chooseOption(user, await positionSelect(), '31/12/2024');
    await screen.findByRole('heading', { name: 'Situação em 31/12/2024' });
    await chooseOption(user, await positionSelect(), 'Hoje');

    expect(await screen.findByRole('heading', { name: 'Valorização por ativo' })).toBeInTheDocument();
    expect(card('Lucro realizado')).toContain('R$ 665,00');
    await waitFor(() => expect(card('Proventos')).toContain('R$ 541,00'));
  });

  it('ao trocar de ano, mostra "—" enquanto os proventos do novo ano carregam', async () => {
    const { fetchMock } = stub();
    const original = fetchMock.getMockImplementation()!;
    let release = () => {};
    const gate = new Promise<void>((resolve) => (release = resolve));
    fetchMock.mockImplementation(async (input, init) => {
      if (new URL(String(input)).search === '?ano=2024') await gate;
      return original(input, init);
    });
    const user = renderPage();

    await chooseOption(user, await positionSelect(), '31/12/2025');
    await waitFor(() => expect(card('Proventos em 2025')).toContain('R$ 34,00'));

    await chooseOption(user, await positionSelect(), '31/12/2024');
    expect(card('Proventos em 2024')).toContain('—');
    expect(card('Resultado em 2024')).toContain('—');

    release();
    await waitFor(() => expect(card('Proventos em 2024')).toContain('R$ 7,00'));
  });

  it('um ano em que tudo já tinha sido vendido mostra a carteira vazia e o resultado do ano', async () => {
    stubProventosApi({
      transactions: [
        tx('BUY', 'VALE3', 'STOCK', '2025-01-10T10:00:00', 10, 60),
        tx('SELL', 'VALE3', 'STOCK', '2025-04-01T10:00:00', 10, 70, { lucroRealizado: 100 }),
      ],
    });
    const user = renderPage();

    await chooseOption(user, await positionSelect(), '31/12/2025');

    expect(await screen.findByText('Nenhum ativo em carteira em 31/12/2025.')).toBeInTheDocument();
    expect(card('Lucro realizado em 2025')).toContain('R$ 100,00');
  });

  it('só com transações do ano atual, não há seletor', async () => {
    stubProventosApi({ transactions: [tx('BUY', 'PETR4', 'STOCK', '2026-01-10T10:00:00', 1, 10)], quotes: { PETR4: 20 } });
    renderPage();

    await screen.findByRole('heading', { name: 'Valorização por ativo' });
    expect(screen.queryByRole('combobox', { name: 'Posição em' })).not.toBeInTheDocument();
  });
});

describe('compositionByCost', () => {
  it('usa quantidade × custo médio na data, do maior para o menor', () => {
    const holdings = getHoldingsFromTransactions(
      TRANSACTIONS.map((transaction) => toTransaction(transaction as Parameters<typeof toTransaction>[0])),
      { until: endOfYear(2024) },
    );

    expect(compositionByCost(holdings)).toEqual([
      { name: 'PETR4', value: 1050 },
      { name: 'VALE3', value: 600 },
    ]);
  });
});
