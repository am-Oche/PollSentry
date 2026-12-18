import { createFileRoute, redirect } from '@tanstack/react-router'

// The map is Home now. Old links and bookmarks still work.
export const Route = createFileRoute('/map')({
  beforeLoad: () => {
    throw redirect({ to: '/home', replace: true })
  },
})
