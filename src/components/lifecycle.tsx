import { shortTime } from '@/lib/time-ago'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/context/language-provider'
import { StageMark } from '@/components/stage-mark'

interface Stage {
  /** It happened */
  done: boolean
  /** When. Left out when the server does not say. */
  at?: string | null
}

interface LifecycleProps extends React.ComponentProps<'ol'> {
  reported: string
  confirmed: Stage
  alerted: Stage
  allClear: Stage
}

/**
 * The life of one problem: Reported, Confirmed, Alert, All-Clear, each with its time.
 * The whole line stays after the end, so everybody can see how it finished.
 */
export function Lifecycle({
  reported,
  confirmed,
  alerted,
  allClear,
  className,
  ...props
}: LifecycleProps) {
  const { t } = useLanguage()
  const stages: (Stage & { name: string })[] = [
    { name: t('Reported', 'Reported'), done: true, at: reported },
    { name: t('Confirmed', 'Don confirm'), ...confirmed },
    { name: t('Alert sent', 'Alert don go'), ...alerted },
    { name: 'All-Clear', ...allClear },
  ]
  const next = stages.findIndex((stage) => !stage.done)

  return (
    <ol
      data-testid='lifecycle'
      aria-label={t('What has happened so far', 'Wetin don happen so far')}
      className={cn('grid grid-cols-4', className)}
      {...props}
    >
      {stages.map(({ name, done, at }, i) => (
        <li
          key={i}
          data-state={done ? 'done' : i === next ? 'now' : 'later'}
          className='relative min-w-0 pe-1 text-sm leading-tight'
        >
          {i > 0 && (
            <span
              aria-hidden
              className='absolute end-full top-[11px] me-0.5 h-0.5 w-[calc(100%-1.75rem)] bg-border'
            >
              <span
                className='ps-grow block h-full bg-primary'
                style={{ '--grow-x': done ? 1 : 0 } as React.CSSProperties}
              />
            </span>
          )}
          <StageMark
            size={24}
            state={done ? 'done' : i === next ? 'now' : 'later'}
          />
          <span
            className={cn(
              'mt-1 block text-xs sm:text-sm',
              done ? 'font-semibold' : 'text-muted-foreground'
            )}
          >
            {name}
            {!done && (
              <span className='sr-only'>
                {' '}
                {t('(not yet)', '(never happen)')}
              </span>
            )}
          </span>
          {done && at && (
            <time
              dateTime={at}
              className='block text-xs text-muted-foreground tabular-nums'
            >
              {shortTime(at)}
            </time>
          )}
        </li>
      ))}
    </ol>
  )
}
