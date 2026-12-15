import { useSyncExternalStore } from 'react'
import { WifiOff } from 'lucide-react'
import { useLanguage } from '@/context/language-provider'

function subscribe(onChange: () => void) {
  addEventListener('online', onChange)
  addEventListener('offline', onChange)
  return () => {
    removeEventListener('online', onChange)
    removeEventListener('offline', onChange)
  }
}

/** One line while the phone has no internet. Nothing is sent later by itself. */
export function OfflineStrip() {
  const { t } = useLanguage()
  const online = useSyncExternalStore(subscribe, () => navigator.onLine)
  return (
    <div role='status'>
      {!online && (
        <p
          data-testid='offline-strip'
          className='flex items-center justify-center gap-2 border-t bg-muted px-4 py-2 text-sm'
        >
          <WifiOff aria-hidden className='size-4 shrink-0' />
          {t(
            'No internet. What you see may be old, and nothing can be sent.',
            'Internet no dey. Wetin you see fit don old, and nothing fit go.'
          )}
        </p>
      )}
    </div>
  )
}
