import { Link, Outlet, createRootRouteWithContext } from '@tanstack/react-router'
import type { QueryClient } from '@tanstack/react-query'
import { IconHome, IconPix, IconSeal, IconStatement } from '../components/Icons'
import { useResetDemo } from '../lib/queries'

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  component: RootLayout,
})

function RootLayout() {
  const reset = useResetDemo()
  return (
    <div className="shell">
      <aside className="sidebar">
        <Link to="/" className="brand">
          <IconSeal />
          Cofre
        </Link>
        <nav className="nav" aria-label="Principal">
          <Link to="/" activeOptions={{ exact: true }}>
            <IconHome />
            Início
          </Link>
          <Link to="/extrato">
            <IconStatement />
            Extrato
          </Link>
          <Link to="/pix">
            <IconPix />
            Pix
          </Link>
        </nav>
        <div className="sidebar-foot">
          <p>Banco de demonstração. Nenhum dinheiro real é movimentado.</p>
          <button
            type="button"
            className="link-button"
            onClick={() => {
              if (confirm('Apagar seus Pix e voltar aos dados iniciais?')) reset.mutate()
            }}
            disabled={reset.isPending}
          >
            {reset.isPending ? 'Restaurando…' : 'Restaurar dados iniciais'}
          </button>
        </div>
      </aside>
      <main className="main">
        <Outlet />
      </main>
    </div>
  )
}
