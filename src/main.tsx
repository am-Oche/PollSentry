import { StrictMode } from 'react'
import ReactDOM from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider, createRouter } from '@tanstack/react-router'
import { DirectionProvider } from './context/direction-provider'
import { FontProvider } from './context/font-provider'
import { LanguageProvider } from './context/language-provider'
import { ThemeProvider } from './context/theme-provider'
import { routeTree } from './routeTree.gen'
import { useAuthStore } from './stores/auth-store'
import './styles/index.css'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
      staleTime: 5 * 1000,
      // Without internet, fail at once and say so. The default waits in silence.
      networkMode: 'always',
      refetchOnReconnect: true,
    },
    // Never keep a save and send it later without the person knowing
    mutations: { networkMode: 'always' },
  },
})

// Another person (or nobody) is signed in now: never show the last person's data
useAuthStore.subscribe((now, before) => {
  if (now.accessToken !== before.accessToken) void queryClient.resetQueries()
})

const router = createRouter({
  routeTree,
  context: { queryClient },
  defaultPreload: 'intent',
  defaultPreloadStaleTime: 0,
})

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}

// The first page is on the screen: the splash goes at once, never held back
const unwatch = router.subscribe('onRendered', () => {
  unwatch()
  const splash = document.getElementById('splash')
  splash?.classList.add('ready')
  setTimeout(() => splash?.remove(), 160)
})

// iPhones show the pressed look of a button only when the page listens for touches
document.addEventListener('touchstart', () => {}, { passive: true })

// Load the other pages' code early. If the network drops later, a tap on the
// menu still opens the page and its own "no internet" message.
window.addEventListener('load', () => {
  setTimeout(() => {
    for (const route of Object.values(router.routesById)) {
      router.loadRouteChunk(route)?.catch(() => {})
    }
  }, 2000)
})

const rootElement = document.getElementById('root')!
if (!rootElement.innerHTML) {
  const root = ReactDOM.createRoot(rootElement)
  root.render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <FontProvider>
            <DirectionProvider>
              <LanguageProvider>
                <RouterProvider router={router} />
              </LanguageProvider>
            </DirectionProvider>
          </FontProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </StrictMode>
  )
}
