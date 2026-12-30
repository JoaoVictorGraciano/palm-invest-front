import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { MainLayout } from '@/components/layout/MainLayout';
import { AuthContext } from '@/features/auth/auth-context';
import type { AuthContextValue } from '@/features/auth/auth-context';
import { tokenStorage } from '@/lib/token-storage';

function renderLayout(overrides: Partial<AuthContextValue> = {}) {
  const auth: AuthContextValue = {
    isAuthenticated: true,
    sessionExpired: false,
    login: async () => {},
    logout: () => {},
    ...overrides,
  };
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

  render(
    <QueryClientProvider client={queryClient}>
      <AuthContext.Provider value={auth}>
        <MemoryRouter>
          <MainLayout />
        </MemoryRouter>
      </AuthContext.Provider>
    </QueryClientProvider>,
  );
}

describe('MainLayout', () => {
  it('mostra no cabeçalho o nome devolvido por GET /auth/me', async () => {
    tokenStorage.set('token-ficticio');
    const fetchMock = vi.fn<typeof fetch>(
      async () => new Response(JSON.stringify({ id: 1, nome: 'Pessoa de Teste', email: 'pessoa@exemplo.test' })),
    );
    vi.stubGlobal('fetch', fetchMock);

    renderLayout();

    expect(await screen.findByText('Pessoa de Teste')).toBeInTheDocument();
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('http://api.test/auth/me');
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer token-ficticio');
  });

  it('mostra Proventos e Impostos no menu, entre Carteira e Histórico', () => {
    vi.stubGlobal('fetch', vi.fn<typeof fetch>(async () => new Response(null, { status: 500 })));

    renderLayout();

    const links = within(screen.getByRole('navigation')).getAllByRole('link').map((link) => link.textContent);
    expect(links).toEqual(['Início', 'Carteira', 'Proventos', 'Impostos', 'Histórico']);
    expect(screen.getByRole('link', { name: 'Proventos' })).toHaveAttribute('href', '/proventos');
    expect(screen.getByRole('link', { name: 'Impostos' })).toHaveAttribute('href', '/impostos');
  });

  it('mostra no rodapé a atribuição da CoinGecko, com link para coingecko.com', () => {
    vi.stubGlobal('fetch', vi.fn<typeof fetch>(async () => new Response(null, { status: 500 })));

    renderLayout();

    const footer = screen.getByRole('contentinfo');
    expect(footer).toHaveTextContent('Dados de cripto: CoinGecko');
    const link = within(footer).getByRole('link', { name: 'CoinGecko' });
    expect(link).toHaveAttribute('href', 'https://www.coingecko.com');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('continua utilizável se /auth/me falhar: sem nome, mas com o botão Sair', async () => {
    vi.stubGlobal('fetch', vi.fn<typeof fetch>(async () => new Response(null, { status: 500 })));
    const logout = vi.fn();

    renderLayout({ logout });
    await userEvent.setup().click(screen.getByRole('button', { name: 'Sair' }));

    expect(logout).toHaveBeenCalledTimes(1);
  });
});

describe('MainLayout: menu recolhível do celular', () => {
  function stubMe() {
    vi.stubGlobal(
      'fetch',
      vi.fn<typeof fetch>(
        async () => new Response(JSON.stringify({ id: 1, nome: 'Pessoa de Teste', email: 'pessoa@exemplo.test' })),
      ),
    );
  }

  const menuButton = () => screen.getByRole('button', { name: /menu/ });
  const mobileMenu = () => screen.queryByRole('navigation', { name: 'Menu' });

  it('começa fechado; o botão "Abrir menu" mostra os links, o nome e Sair', async () => {
    stubMe();
    renderLayout();
    const user = userEvent.setup();

    expect(menuButton()).toHaveAccessibleName('Abrir menu');
    expect(menuButton()).toHaveAttribute('aria-expanded', 'false');
    expect(mobileMenu()).not.toBeInTheDocument();

    await user.click(menuButton());

    const menu = mobileMenu()!;
    expect(menuButton()).toHaveAccessibleName('Fechar menu');
    expect(menuButton()).toHaveAttribute('aria-expanded', 'true');
    expect(menuButton()).toHaveAttribute('aria-controls', menu.id);
    expect(within(menu).getAllByRole('link').map((link) => link.textContent)).toEqual([
      'Início',
      'Carteira',
      'Proventos',
      'Impostos',
      'Histórico',
    ]);
    expect(await within(menu).findByText('Pessoa de Teste')).toBeInTheDocument();
    expect(within(menu).getByRole('button', { name: 'Sair' })).toBeInTheDocument();
  });

  it('escolher um link navega e fecha o menu', async () => {
    stubMe();
    renderLayout();
    const user = userEvent.setup();

    await user.click(menuButton());
    await user.click(within(mobileMenu()!).getByRole('link', { name: 'Impostos' }));

    expect(mobileMenu()).not.toBeInTheDocument();
    expect(menuButton()).toHaveAttribute('aria-expanded', 'false');
    // No menu do desktop, o link da página atual fica marcado.
    expect(screen.getByRole('link', { name: 'Impostos' })).toHaveAttribute('aria-current', 'page');
  });

  it('Esc fecha o menu e devolve o foco ao botão "Abrir menu"', async () => {
    stubMe();
    renderLayout();
    const user = userEvent.setup();

    await user.click(menuButton());
    within(mobileMenu()!).getByRole('link', { name: 'Carteira' }).focus();
    await user.keyboard('{Escape}');

    expect(mobileMenu()).not.toBeInTheDocument();
    expect(menuButton()).toHaveAccessibleName('Abrir menu');
    expect(menuButton()).toHaveFocus();
  });

  it('o botão também fecha o menu', async () => {
    stubMe();
    renderLayout();
    const user = userEvent.setup();

    await user.click(menuButton());
    await user.click(menuButton());

    expect(mobileMenu()).not.toBeInTheDocument();
  });

  it('Sair do menu do celular encerra a sessão', async () => {
    stubMe();
    const logout = vi.fn();
    renderLayout({ logout });
    const user = userEvent.setup();

    await user.click(menuButton());
    await user.click(within(mobileMenu()!).getByRole('button', { name: 'Sair' }));

    expect(logout).toHaveBeenCalledTimes(1);
  });
});
