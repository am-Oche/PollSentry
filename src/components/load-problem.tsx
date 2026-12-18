import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { CloudAlert, WifiOff } from 'lucide-react'
import { isOffline, readError } from '@/lib/plain-error'
import { clock } from '@/lib/time-ago'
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
        <Button type='button' variant='outline' busy={busy} onClick={onRetry}>
          {t('Try again', 'Try again')}
        </Button>
      </div>
    </div>
  )
}

/** The last answer is still on the screen, but the newest try failed. Says how old it is. */
export function StaleNote({
  error,
  at,
  busy,
  onRetry,
}: LoadProblemProps & { at: number }) {
  const { t } = useLanguage()
  return (
    <div
      role='status'
      data-testid='stale-note'
      className='flex items-center justify-between gap-3 border-s-4 border-amber bg-amber-soft py-2 ps-3 pe-2 text-sm'
    >
      <p>
        <span className='font-semibold'>
          {isOffline(error)
            ? t('Connection lost.', 'Connection don cut.')
            : t('The server has a problem.', 'Server get problem.')}
        </span>{' '}
        {t(
          `You see what we knew at ${clock(at)}. We keep trying.`,
          `Wetin you dey see na from ${clock(at)}. We still dey try.`
        )}
      </p>
      <Button
        type='button'
        variant='outline'
        className='px-3'
        busy={busy}
        onClick={onRetry}
      >
        {t('Try now', 'Try now')}
      </Button>
    </div>
  )
}

const SLOW_MS = 10_000

/** After ten seconds grey lines say nothing. Words and a button do. */
export function SlowNote() {
  const { t } = useLanguage()
  const queryClient = useQueryClient()
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), SLOW_MS)
    return () => clearTimeout(timer)
  }, [])
  if (!slow) return null
  return (
    <div role='status' data-testid='loading-slow' className='space-y-3 py-4'>
      <p>
        {t(
          'This is taking long. Your internet may be slow.',
          'E dey take time. Maybe your internet slow.'
        )}
      </p>
      <Button
        type='button'
        variant='outline'
        onClick={() => void queryClient.refetchQueries({ type: 'active' })}
      >
        {t('Try again', 'Try again')}
      </Button>
    </div>
  )
}

/** Grey lines the size of the rows that are coming */
export function LoadingRows({ rows = 3 }: { rows?: number }) {
  const { t } = useLanguage()
  return (
    <div data-testid='loading-rows'>
      <span role='status' className='sr-only'>
        {t('Loading…', 'E dey load…')}
      </span>
      <div aria-hidden className='ps-late divide-y border-y'>
        {Array.from({ length: rows }, (_, n) => (
          <div key={n} className='animate-pulse space-y-2 py-4'>
            <div className='h-4 w-3/5 rounded-lg bg-muted' />
            <div className='h-4 w-2/5 rounded-lg bg-muted' />
          </div>
        ))}
      </div>
      <SlowNote />
    </div>
  )
}
