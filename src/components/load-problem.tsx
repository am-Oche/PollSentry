import { CloudAlert, WifiOff } from 'lucide-react'
import { isOffline, readError } from '@/lib/plain-error'
import { useLanguage } from '@/context/language-provider'
import { Button } from '@/components/ui/button'

interface LoadProblemProps {
  error: unknown
  onRetry: () => void
  /** A request is already running again */
  busy?: boolean
}

/** A page or list that did not load: no internet, or the server has a problem */
export function LoadProblem({ error, onRetry, busy }: LoadProblemProps) {
  const { t } = useLanguage()
  const offline = isOffline(error)
  // The phone has internet, but our server does not answer
  const serverAway = offline && navigator.onLine
  const Icon = offline && !serverAway ? WifiOff : CloudAlert
  return (
    <div
      role='alert'
      data-testid={offline ? 'load-offline' : 'load-error'}
      className='flex items-start gap-3 border-y py-5'
    >
      <Icon aria-hidden className='mt-0.5 size-5 shrink-0 text-destructive' />
      <div className='space-y-3'>
        <div>
          <p className='font-semibold'>
            {serverAway
              ? t('We cannot reach the server', 'We no fit reach the server')
              : offline
                ? t('No internet connection', 'Internet no dey')
                : t('This did not load', 'This one no load')}
          </p>
          <p className='text-muted-foreground'>{readError(error, t)}</p>
        </div>
        <Button
          type='button'
          variant='outline'
          disabled={busy}
          onClick={onRetry}
        >
          {t('Try again', 'Try again')}
        </Button>
      </div>
    </div>
  )
}

/** Grey lines the size of the rows that are coming */
export function LoadingRows({ rows = 3 }: { rows?: number }) {
  const { t } = useLanguage()
  return (
    <div data-testid='loading-rows' className='divide-y border-y'>
      <span role='status' className='sr-only'>
        {t('Loading…', 'E dey load…')}
      </span>
      {Array.from({ length: rows }, (_, n) => (
        <div key={n} aria-hidden className='animate-pulse space-y-2 py-4'>
          <div className='h-4 w-3/5 rounded-lg bg-muted' />
          <div className='h-4 w-2/5 rounded-lg bg-muted' />
        </div>
      ))}
    </div>
  )
}
