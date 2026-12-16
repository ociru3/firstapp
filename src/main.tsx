import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider, createRouter } from '@tanstack/react-router'
import '@fontsource-variable/bricolage-grotesque'
import '@fontsource/ibm-plex-sans/400.css'
import '@fontsource/ibm-plex-sans/500.css'
import '@fontsource/ibm-plex-sans/600.css'
import './styles.css'
import { routeTree } from './routeTree.gen'

const queryClient = new QueryClient()

const router = createRouter({
  routeTree,
  context: { queryClient },
  defaultPreload: 'intent',
  // TanStack Query owns caching, so loaders always run and defer to it.
  defaultPreloadStaleTime: 0,
  scrollRestoration: true,
  defaultPendingComponent: () => (
    <div className="loading" role="status">
      <div className="skeleton" />
      <span className="visually-hidden">Carregando</span>
    </div>
  ),
  defaultErrorComponent: ({ error }) => (
    <div className="alert" role="alert">
      Não foi possível carregar esta página: {error instanceof Error ? error.message : String(error)}
    </div>
  ),
  defaultNotFoundComponent: () => (
    <div className="empty">
      <h1>Página não encontrada</h1>
      <a className="btn" href="/">
        Voltar ao início
      </a>
    </div>
  ),
})

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}

createRoot(document.getElementById('app')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
)
