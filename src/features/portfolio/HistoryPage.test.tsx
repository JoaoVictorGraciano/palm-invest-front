import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { HistoryPage } from '@/features/portfolio/HistoryPage';
import { filterTransactions } from '@/features/portfolio/services/history-filter';
import { toTransaction } from '@/features/portfolio/services/transactions.api';
import type { TransactionDto } from '@/features/portfolio/services/transactions.api';

const STORAGE_KEY = 'palm-invest:history-filters';

function dto(
  id: number,
  type: 'BUY' | 'SELL',
  assetSymbol: string,
  assetClass: TransactionDto['assetClass'],
  transactionDate: string,
): TransactionDto {
  return { id, type, assetSymbol, assetClass, quantity: 10, price: 10, transactionDate, broker: 'CLEAR', fee: 0 };
}

// Como a API devolve: da mais recente para a mais antiga. Não há transações em 2024.
const TRANSACTIONS = [
  dto(6, 'SELL', 'BTC', 'CRYPTO', '2026-02-01T10:00:00'),
  dto(5, 'BUY', 'HGLG11', 'FII', '2026-01-01T00:00:00'),
  dto(4, 'SELL', 'PETR4', 'STOCK', '2025-12-31T23:59:59'),
  dto(3, 'BUY', 'BTC', 'CRYPTO', '2025-06-01T10:00:00'),
  dto(2, 'BUY', 'PETR4', 'STOCK', '2025-03-01T10:00:00'),
  dto(1, 'BUY', 'PETR4', 'STOCK', '2023-03-01T10:00:00'),
];

async function renderPage(transactions: TransactionDto[] = TRANSACTIONS) {
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>(async (input) => {
      const url = new URL(String(input));
      if (url.origin !== 'http://api.test' || url.pathname !== '/api/transactions') {
        throw new Error(`Chamada inesperada no teste: ${url}`);
      }
      return new Response(JSON.stringify(transactions));
    }),
  );
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <HistoryPage />
    </QueryClientProvider>,
  );
  await screen.findByRole('group', { name: 'Filtrar por ano' });
  return userEvent.setup();
}

const YEAR = 'Filtrar por ano';
const CLASS = 'Filtrar por classe de ativo';
const TYPE = 'Filtrar por tipo de transação';

function chip(group: string, name: string) {
  return within(screen.getByRole('group', { name: group })).getByRole('button', { name });
}

function selected(group: string) {
  return within(screen.getByRole('group', { name: group })).getByRole('button', { pressed: true }).textContent;
}

/** Símbolo e tipo de cada linha visível. */
function rows() {
  return screen
    .getAllByRole('row')
    .slice(1)
    .map((row) => {
      const cells = within(row).getAllByRole('cell');
      return `${cells[1].textContent} ${cells[2].firstElementChild?.textContent}`;
    });
}

describe('filterTransactions', () => {
  it('combina ano, classe e tipo', () => {
    const ids = (filters: Parameters<typeof filterTransactions>[1]) =>
      filterTransactions(TRANSACTIONS.map(toTransaction), filters).map((transaction) => transaction.id);

    expect(ids({ year: 'ALL', assetClass: 'ALL', type: 'ALL' })).toHaveLength(6);
    expect(ids({ year: 2025, assetClass: 'ALL', type: 'ALL' })).toEqual(['4', '3', '2']);
    expect(ids({ year: 2025, assetClass: 'STOCK', type: 'ALL' })).toEqual(['4', '2']);
    expect(ids({ year: 2025, assetClass: 'STOCK', type: 'BUY' })).toEqual(['2']);
    expect(ids({ year: 2026, assetClass: 'STOCK', type: 'BUY' })).toEqual([]);
  });
});

describe('HistoryPage: filtros', () => {
  it('começa em "Todos" e oferece só os anos com transações, do mais recente ao mais antigo', async () => {
    await renderPage();

    const years = within(screen.getByRole('group', { name: YEAR })).getAllByRole('button');
    expect(years.map((button) => button.textContent)).toEqual(['Todos', '2026', '2025', '2023']);
    expect([selected(YEAR), selected(CLASS), selected(TYPE)]).toEqual(['Todos', 'Todos', 'Todos']);
    expect(screen.getByRole('status')).toHaveTextContent('6 transações');
    expect(rows()).toHaveLength(6);
  });

  it('os filtros combinam entre si e a contagem acompanha', async () => {
    const user = await renderPage();

    await user.click(chip(YEAR, '2025'));
    expect(rows()).toEqual(['Venda PETR4', 'Compra BTC', 'Compra PETR4']);
    expect(screen.getByRole('status')).toHaveTextContent('3 de 6 transações');

    await user.click(chip(CLASS, 'Ações'));
    expect(rows()).toEqual(['Venda PETR4', 'Compra PETR4']);

    await user.click(chip(TYPE, 'Venda'));
    expect(rows()).toEqual(['Venda PETR4']);
    expect(screen.getByRole('status')).toHaveTextContent('1 de 6 transações');
  });

  it('sem resultados, mostra a mensagem, e "Limpar filtros" volta para todos', async () => {
    const user = await renderPage();

    await user.click(chip(YEAR, '2023'));
    await user.click(chip(CLASS, 'Cripto'));

    expect(screen.getByText('Nenhuma transação com esses filtros.')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('0 de 6 transações');
    expect(screen.queryByRole('table')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Limpar filtros' }));
    expect(rows()).toHaveLength(6);
  });

  it('lembra os últimos filtros ao voltar para a página', async () => {
    const user = await renderPage();
    await user.click(chip(YEAR, '2025'));
    await user.click(chip(TYPE, 'Compra'));
    cleanup();

    await renderPage();

    expect([selected(YEAR), selected(CLASS), selected(TYPE)]).toEqual(['2025', 'Todos', 'Compra']);
    expect(rows()).toEqual(['Compra BTC', 'Compra PETR4']);
  });

  it('um ano lembrado que não tem mais transações volta para "Todos"', async () => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ year: 2019, assetClass: 'FII', type: 'ALL' }));

    await renderPage();

    expect([selected(YEAR), selected(CLASS)]).toEqual(['Todos', 'FIIs']);
    expect(rows()).toEqual(['Compra HGLG11']);
  });

  it('valores inválidos guardados no navegador são ignorados', async () => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ year: 'x', assetClass: 'OUTRA', type: 7 }));

    await renderPage();

    expect([selected(YEAR), selected(CLASS), selected(TYPE)]).toEqual(['Todos', 'Todos', 'Todos']);
  });

  it('sem nenhuma transação, mantém a mensagem de histórico vazio, sem filtros', async () => {
    vi.stubGlobal('fetch', vi.fn<typeof fetch>(async () => new Response('[]')));
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <HistoryPage />
      </QueryClientProvider>,
    );

    expect(await screen.findByText('Nenhuma transação registrada ainda.')).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: YEAR })).not.toBeInTheDocument();
  });
});
