import { useEffect, useId, useRef, useState } from 'react';
import { LogOutIcon, MenuIcon, XIcon } from 'lucide-react';
import { NavLink, Outlet } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/features/auth/auth-context';
import { useCurrentUser } from '@/features/auth/hooks/useCurrentUser';
import { cn } from '@/lib/utils';

const NAV_ITEMS = [
  { to: '/', label: 'Início' },
  { to: '/carteira', label: 'Carteira' },
  { to: '/proventos', label: 'Proventos' },
  { to: '/impostos', label: 'Impostos' },
  { to: '/historico', label: 'Histórico' },
];

/**
 * Cabeçalho com o menu. No desktop (a partir de `md`), os links ficam na
 * linha do cabeçalho. No celular eles não cabem: um botão "Abrir menu" mostra
 * os links num painel logo abaixo, que fecha ao escolher um link ou com Esc
 * (o foco volta para o botão).
 */
export function MainLayout() {
  const { logout } = useAuth();
  const { data: user } = useCurrentUser();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuId = useId();
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!menuOpen) return;

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      setMenuOpen(false);
      menuButtonRef.current?.focus();
    }

    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [menuOpen]);

  return (
    <div className="flex min-h-svh flex-col bg-background text-foreground">
      <header className="border-b">
        <nav className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
          <div className="flex items-center gap-6">
            <span className="font-semibold tracking-tight">Palm Invest</span>
            <div className="hidden gap-4 md:flex">
              {NAV_ITEMS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  className={({ isActive }) =>
                    cn(
                      'text-sm text-muted-foreground transition-colors hover:text-foreground',
                      isActive && 'font-medium text-foreground'
                    )
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </div>
          </div>

          <div className="hidden min-w-0 items-center gap-2 md:flex">
            {user?.nome && (
              <span className="max-w-48 truncate text-sm text-muted-foreground" title={user.email}>
                {user.nome}
              </span>
            )}
            <Button type="button" variant="ghost" size="sm" onClick={logout}>
              <LogOutIcon />
              Sair
            </Button>
          </div>

          <Button
            ref={menuButtonRef}
            type="button"
            variant="ghost"
            size="icon-sm"
            className="md:hidden"
            aria-label={menuOpen ? 'Fechar menu' : 'Abrir menu'}
            aria-expanded={menuOpen}
            aria-controls={menuId}
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <XIcon /> : <MenuIcon />}
          </Button>
        </nav>

        {menuOpen && (
          <nav id={menuId} aria-label="Menu" className="border-t px-4 pb-4 md:hidden">
            <ul className="flex flex-col py-2">
              {NAV_ITEMS.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.to === '/'}
                    onClick={() => setMenuOpen(false)}
                    className={({ isActive }) =>
                      cn(
                        'block rounded-md px-2 py-2.5 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground',
                        isActive && 'font-medium text-foreground'
                      )
                    }
                  >
                    {item.label}
                  </NavLink>
                </li>
              ))}
            </ul>
            <div className="flex min-w-0 items-center justify-between gap-2 border-t pt-3">
              <span className="truncate text-sm text-muted-foreground" title={user?.email}>
                {user?.nome}
              </span>
              <Button type="button" variant="ghost" size="sm" onClick={logout}>
                <LogOutIcon />
                Sair
              </Button>
            </div>
          </nav>
        )}
      </header>
      <main className="flex-1">
        <Outlet />
      </main>
      {/* Atribuição exigida pelos termos de uso da API gratuita da CoinGecko. */}
      <footer className="border-t">
        <div className="mx-auto max-w-5xl px-4 py-4 text-xs text-muted-foreground">
          Dados de cripto:{' '}
          <a
            href="https://www.coingecko.com"
            target="_blank"
            rel="noopener noreferrer"
            className="underline underline-offset-4 hover:text-foreground"
          >
            CoinGecko
          </a>
        </div>
      </footer>
    </div>
  );
}
