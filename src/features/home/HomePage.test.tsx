import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HomePage } from '@/features/home/HomePage';
import { emptyResultados } from '@/features/impostos/test/fake-resultados-api';
import { buy, stubProventosApi } from '@/features/proventos/test/fake-proventos-api';
import type { FakeProvento, FakeTransaction } from '@/features/proventos/test/fake-proventos-api';
import { chooseOption, optionLabels } from '@/test/select';

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

const sell = (id: string, date: string, quantity: number, lucroRealizado: number): FakeTransaction => ({
  ...buy('PETR4', 'STOCK', date, 15),
  id,
  type: 'SELL',
  quantity,
  lucroRealizado,
});

// PETR4: 10 a R$ 10 em 2024; 2 vendidas na virada de 2025 e 3 em 2026. Cotada a R$ 20.
const TRANSACTIONS = [
  buy('PETR4', 'STOCK', '2024-05-01T10:00:00', 10),
  sell('s1', '2025-12-31T23:59:59', 2, 10),
  sell('s2', '2026-01-01T00:00:00', 3, -40),
];

function provento(id: number, dataPagamento: string, valorBruto: number, irRetido = 0): FakeProvento {
  return {
    id,
    assetSymbol: 'PETR4',
    assetClass: 'STOCK',
    tipo: 'JCP',
    dataPagamento,
    valorBruto,
    irRetido,
    observacao: null,
  };
}

const PROVENTOS = [provento(1, '2025-06-01', 20, 3), provento(2, '2026-06-01', 8)];
const IMPOSTO: Record<number, number> = { 2025: 1.5, 2026: 750 };

/** API falsa com proventos, transações e resultados; `gate` segura uma resposta até ser liberada. */
function stub({ gate }: { gate?: { match: (url: URL) => boolean; until: Promise<void> } } = {}) {
  const api = stubProventosApi({ transactions: TRANSACTIONS, proventos: PROVENTOS, quotes: { PETR4: 20 } });
  const original = api.fetchMock.getMockImplementation()!;
  api.fetchMock.mockImplementation(async (input, init) => {
    const url = new URL(String(input));
    if (gate?.match(url)) await gate.until;
    if (url.pathname !== '/api/resultados') return original(input, init);

    const ano = Number(url.searchParams.get('ano'));
    const resultados = emptyResultados(ano);
    return new Response(
      JSON.stringify({ ...resultados, totalAno: { ...resultados.totalAno, impostoEstimado: IMPOSTO[ano] ?? 0 } }),
    );
  });
  return api;
}

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return userEvent.setup();
}

/** Texto com os espaços não separáveis do Intl trocados por espaços comuns. */
function text(element: Element) {
  return (element.textContent ?? '').replace(/\s/g, ' ');
}

const year = (ano: number) => screen.findByRole('region', { name: `Resultado em ${ano}` });

describe('Dashboard: "Hoje" e "Resultado em [ano]"', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 10, 29, 12));
  });

  it('começa no ano atual, com realizado, proventos e imposto do ano; o imposto não é descontado', async () => {
    const { fetchMock } = stub();
    renderPage();

    const section = await year(2026);
    await waitFor(() => expect(text(section)).toContain('Imposto estimadoR$ 750,00'));
    expect(text(section)).toContain(
      'Realizado + proventos do ano-R$ 32,00Lucro realizado-R$ 40,00Proventos líquidosR$ 8,00Imposto estimadoR$ 750,00',
    );
    expect(text(section)).toContain('O imposto não é descontado do resultado. Estimativa para organização.');
    expect(fetchMock.mock.calls.some(([input]) => String(input).endsWith('/api/resultados?ano=2026'))).toBe(true);
  });

  it('trocar o ano muda só o resultado do ano; "Hoje" continua igual', async () => {
    stub();
    const user = renderPage();
    const today = await screen.findByRole('region', { name: 'Hoje' });
    const select = within(await year(2026)).getByRole('combobox', { name: 'Ano' });
    await waitFor(async () => expect(await optionLabels(user, select)).toEqual(['2026', '2025', '2024']));
    // Com os proventos já carregados: 5 × R$ 20 e custo de R$ 50; (50 + 25) / 50.
    await waitFor(() => expect(text(today)).toContain('+150,00%'));
    const before = text(today);
    expect(before).toContain('Patrimônio totalR$ 100,00');
    expect(before).toContain('Total investidoR$ 50,00');
    expect(before).toContain('Lucro em abertoR$ 50,00');

    await chooseOption(user, select, '2025');

    const section = await year(2025);
    await waitFor(() =>
      expect(text(section)).toContain(
        'Realizado + proventos do anoR$ 27,00Lucro realizadoR$ 10,00Proventos líquidosR$ 17,00Imposto estimadoR$ 1,50',
      ),
    );
    expect(text(screen.getByRole('region', { name: 'Hoje' }))).toBe(before);
  });

  it('um ano sem vendas nem proventos mostra zero', async () => {
    stub();
    const user = renderPage();
    const select = within(await year(2026)).getByRole('combobox', { name: 'Ano' });
    await waitFor(async () => expect(await optionLabels(user, select)).toContain('2024'));

    await chooseOption(user, select, '2024');

    const section = await year(2024);
    await waitFor(() =>
      expect(text(section)).toContain(
        'Realizado + proventos do anoR$ 0,00Lucro realizadoR$ 0,00Proventos líquidosR$ 0,00Imposto estimadoR$ 0,00',
      ),
    );
  });

  it('ao trocar de ano, mostra "—" em vez dos valores do ano anterior enquanto carrega', async () => {
    let release = () => {};
    const until = new Promise<void>((resolve) => (release = resolve));
    stub({ gate: { match: (url) => url.searchParams.get('ano') === '2025', until } });
    const user = renderPage();
    const select = within(await year(2026)).getByRole('combobox', { name: 'Ano' });
    await waitFor(async () => expect(await optionLabels(user, select)).toContain('2025'));

    await chooseOption(user, select, '2025');

    const section = await year(2025);
    expect(text(section)).toContain(
      'Realizado + proventos do ano—Lucro realizadoR$ 10,00Proventos líquidos—Imposto estimado—',
    );

    release();
    await waitFor(() => expect(text(section)).toContain('Imposto estimadoR$ 1,50'));
  });
});
