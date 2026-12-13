import { type QueryClient } from '@tanstack/react-query'
import { createRootRouteWithContext, useLocation } from '@tanstack/react-router'
import { Toaster } from '@/components/ui/sonner'
import { AppShell } from '@/components/layout/app-shell'
import { SiteShell } from '@/components/layout/site-shell'
import { NavigationProgress } from '@/components/navigation-progress'
import { GeneralError } from '@/features/errors/general-error'
import { NotFoundError } from '@/features/errors/not-found-error'

const SITE_PAGES = ['/', '/sign-in', '/sign-up']

function Root() {
  const { pathname } = useLocation()
  return (
    <>
      <NavigationProgress />
      {SITE_PAGES.includes(pathname) ? <SiteShell /> : <AppShell />}
      <Toaster duration={4500} position='top-center' />
    </>
  )
}

export const Route = createRootRouteWithContext<{
  queryClient: QueryClient
}>()({
  component: Root,
  notFoundComponent: NotFoundError,
  errorComponent: GeneralError,
})
