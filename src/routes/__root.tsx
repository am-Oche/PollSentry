import { type QueryClient } from '@tanstack/react-query'
import { createRootRouteWithContext } from '@tanstack/react-router'
import { Toaster } from '@/components/ui/sonner'
import { NavigationProgress } from '@/components/navigation-progress'
import { PollSentryShell } from '@/components/layout/pollsentry-shell'
import { GeneralError } from '@/features/errors/general-error'
import { NotFoundError } from '@/features/errors/not-found-error'

export const Route = createRootRouteWithContext<{
  queryClient: QueryClient
}>()({
  component: () => (
    <>
      <NavigationProgress />
      <PollSentryShell />
      <Toaster duration={4500} />
    </>
  ),
  notFoundComponent: NotFoundError,
  errorComponent: GeneralError,
})
