import { lazy, Suspense } from 'react'
import { cn } from '@/lib/utils'

const Map = lazy(() =>
  import('@/components/leaflet-map').then((m) => ({ default: m.LeafletMap }))
)

/**
 * The same map, loaded after the words. The first page must be ready to take a report
 * before any map is. The empty box has the map's size, so nothing jumps.
 */
export function LazyMap(props: React.ComponentProps<typeof Map>) {
  return (
    <Suspense
      fallback={
        <div aria-hidden className={cn('ps-map w-full', props.className)} />
      }
    >
      <Map {...props} />
    </Suspense>
  )
}
