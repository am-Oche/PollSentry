import type { ReportStatus } from '@/lib/api'
import { shortTime } from '@/lib/time-ago'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/context/language-provider'
import { NoticeBox } from '@/components/notice-box'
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
  /** Say under the line, in words, where it stands now */
  say?: boolean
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
  say = false,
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

  const now = allClear.done
    ? t(
        'The problem is over. You vote at your own polling unit, as always.',
        'Wahala don finish. Na your own polling unit you go vote, as always.'
      )
    : alerted.done
      ? t(
          'Voters can see the alert. The All-Clear comes when an observer says it is over.',
          'Voters fit see the alert. All-Clear go come when observer talk say e don finish.'
        )
      : confirmed.done
        ? t(
            'A different accredited observer confirmed it. No alert has been sent yet.',
            'Another accredited observer don confirm am. Alert never go yet.'
          )
        : t(
            'Waiting for a different accredited observer. No alert has been sent.',
            'Dey wait for another accredited observer. Alert never go.'
          )

  const line = (
    <ol
      data-testid='lifecycle'
      aria-label={t('What has happened so far', 'Wetin don happen so far')}
      className={cn('grid grid-cols-4', !say && className)}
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
          {done && at ? (
            <time
              dateTime={at}
              className='block text-xs font-semibold tabular-nums'
            >
              {shortTime(at)}
            </time>
          ) : (
            // Never a guessed time: not yet, or the server does not say when
            <span aria-hidden className='block text-xs text-muted-foreground'>
              —
            </span>
          )}
        </li>
      ))}
    </ol>
  )
  if (!say) return line
  return (
    <div className={className}>
      {line}
      <p data-testid='lifecycle-now' className='mt-3 font-semibold'>
        {now}
      </p>
      <p className='mt-1 text-xs text-muted-foreground'>
        {t(
          'Times are Nigeria time (WAT). “—” means not yet, or no time given.',
          'Time na Nigeria time (WAT). “—” mean say e never happen, or no time dey.'
        )}
      </p>
    </div>
  )
}

/** An observer said no. That is shown too: it proves that the check is real. */
export function NotConfirmed({
  status,
  className,
}: {
  status: ReportStatus
  className?: string
}) {
  const { t } = useLanguage()
  if (status !== 'rejected' && status !== 'rejection_pending_review') {
    return null
  }
  return (
    <NoticeBox data-testid='not-confirmed' className={className}>
      {status === 'rejected'
        ? t(
            'An observer checked this report and rejected it. No alert was sent.',
            'Observer check this report, e reject am. No alert go out.'
          )
        : t(
            'One observer rejected this report. It waits for a second check. No alert was sent.',
            'One observer reject this report. E dey wait for second check. No alert go out.'
          )}
    </NoticeBox>
  )
}
