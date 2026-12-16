import { useQuery } from '@tanstack/react-query'
import { createFileRoute, Link, useLocation } from '@tanstack/react-router'
import { CATEGORY_WORDS } from '@/data/labels'
import {
  BellRing,
  CheckCircle2,
  Clock,
  Inbox,
  RefreshCw,
  Share2,
  ShieldCheck,
  UserCheck,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  followLabel,
  getIncidents,
  getMyReportStatus,
  type ApiError,
  type FollowStepKey,
  type IncidentSummary,
} from '@/lib/api'
import { fullTime, shortTime } from '@/lib/time-ago'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/context/language-provider'
import { usePublicAlerts } from '@/hooks/use-nav-counts'
import { REFRESH_MS } from '@/hooks/use-now'
import { useSession } from '@/hooks/use-session'
import { Button } from '@/components/ui/button'
import { CategoryIcon } from '@/components/category-icon'
import { LoadingRows, LoadProblem, StaleNote } from '@/components/load-problem'
import { PageHeading } from '@/components/page-heading'
import { StageMark } from '@/components/stage-mark'
import { IncidentTag } from '@/components/status-badge'
import { WithdrawReport } from '@/components/withdraw-report'

export const Route = createFileRoute('/my-report/$id')({
  component: MyReportScreen,
})

const STEP_ICON: Record<FollowStepKey, typeof Inbox> = {
  received: Inbox,
  waiting_confirmation: Clock,
  confirmed: UserCheck,
  alert_sent: BellRing,
  all_clear: ShieldCheck,
}

declare module '@tanstack/react-router' {
  interface HistoryState {
    /** Opened by "Send report": show the receipt first */
    justSent?: true
  }
}

/** What voters see now, so the person knows their name is not there */
function Receipt({
  incident,
  loading,
}: {
  incident?: IncidentSummary
  loading: boolean
}) {
  const { t } = useLanguage()
  return (
    <section
      data-testid='report-receipt'
      className='ps-page rounded-xl bg-secondary p-4'
    >
      <h2 role='status' className='flex items-center gap-2 font-bold'>
        <CheckCircle2 aria-hidden className='size-5 shrink-0 text-brand' />
        {t('Your report is saved', 'Your report don save')}
      </h2>
      {/* Keeps the place, so the page does not jump when the preview comes */}
      {loading && <div aria-hidden className='h-28' />}
      {incident && (
        <>
          <p className='mt-3 text-sm'>
            {t('Voters see only this:', 'Na only this voters dey see:')}
          </p>
          <div className='mt-1 flex items-start gap-3 rounded-lg bg-card p-3'>
            <CategoryIcon
              category={incident.category}
              className='mt-0.5 size-5 shrink-0 text-muted-foreground'
            />
            <div className='min-w-0 space-y-1'>
              <p className='font-semibold break-words'>
                {incident.polling_unit_name}
              </p>
              <p className='text-sm break-words'>{incident.what_happened}</p>
              <p className='text-sm text-muted-foreground tabular-nums'>
                {fullTime(incident.last_reported_at)}
              </p>
              <IncidentTag incident={incident} />
            </div>
          </div>
        </>
      )}
      <p className='mt-3 text-sm'>
        {t('No name and no phone number.', 'No name, no phone number.')}{' '}
        <strong>
          {t(
            'A different observer must confirm before any alert.',
            'Another observer must confirm before any alert.'
          )}
        </strong>
      </p>
    </section>
  )
}

function MyReportScreen() {
  const { id } = Route.useParams()
  const linkCode = useLocation({ select: (l) => l.hash.replace(/^#/, '') })
  const justSent = useLocation({ select: (l) => l.state.justSent })
  const { lang, t } = useLanguage()
  const { demo, token } = useSession()

  const statusQuery = useQuery({
    queryKey: ['my-report', id, lang, demo, Boolean(token)],
    queryFn: () => getMyReportStatus(id, lang, token),
    retry: 1,
    refetchInterval: REFRESH_MS,
  })

  const data = statusQuery.data
  const incidentsQuery = useQuery({
    queryKey: ['incidents', 'all', 'all', demo, Boolean(token)],
    queryFn: () => getIncidents(undefined, token),
  })
  const incident = incidentsQuery.data?.items.find((i) =>
    i.report_ids.includes(id)
  )

  const alerts = usePublicAlerts().data?.items
  const sentAt = (allClear: boolean) =>
    alerts?.find(
      (a) =>
        (incident?.report_ids ?? [id]).includes(a.report_id) &&
        (a.alert_type === 'all_clear') === allClear
    )?.created_at
  /** Only times the server gave. A step without one shows no time. */
  const times: Partial<Record<FollowStepKey, string | null>> = {
    received: data?.created_at,
    confirmed: data?.confirmed_at,
    alert_sent: sentAt(false),
    all_clear: sentAt(true),
  }

  async function handleShare() {
    if (!data) return
    const shareText = data.share_text
    // Never share the part after '#': it holds the private withdraw code
    const shareUrl = window.location.origin + window.location.pathname
    if (
      typeof navigator !== 'undefined' &&
      typeof navigator.share === 'function'
    ) {
      try {
        await navigator.share({
          title: 'PollSentry',
          text: shareText,
          url: shareUrl,
        })
        return
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return
      }
    }
    try {
      await navigator.clipboard.writeText(`${shareText}\n${shareUrl}`)
      toast.success(
        t(
          'Status copied to clipboard for sharing.',
          'Status don copy so you fit share am.'
        )
      )
    } catch {
      toast.info(shareText)
    }
  }

  if (statusQuery.isError && !data) {
    const err = statusQuery.error
    const { code } = err as Partial<ApiError>
    const message =
      code === 'REPORT_NOT_FOUND'
        ? t(
            'This report does not exist (or the demo data was reset).',
            'This report no dey (or demo don reset).'
          )
        : code === 'NOT_REPORT_OWNER'
          ? t(
              'You can only follow your own report.',
              'You fit follow only your own report.'
            )
          : code === 'UNAUTHORIZED'
            ? t(
                'Sign in to follow your report.',
                'Abeg login first to follow your report.'
              )
            : ''

    return (
      <div className='mx-auto max-w-2xl space-y-8'>
        <PageHeading title={t('My Report', 'My Report')} />
        <div data-testid='my-report-error'>
          {message ? (
            <div className='space-y-4 border-y py-5'>
              <p>{message}</p>
              <div className='flex flex-wrap gap-2'>
                {code === 'UNAUTHORIZED' && (
                  <Button asChild>
                    <Link to='/sign-in'>{t('Sign in', 'Login')}</Link>
                  </Button>
                )}
                <Button asChild variant='outline'>
                  <Link to='/home'>{t('Back home', 'Go back home')}</Link>
                </Button>
              </div>
            </div>
          ) : (
            <LoadProblem
              error={err}
              busy={statusQuery.isFetching}
              onRetry={() => void statusQuery.refetch()}
            />
          )}
        </div>
        <WithdrawReport linkCode={linkCode} />
      </div>
    )
  }

  if (!data) {
    return (
      <div className='mx-auto max-w-2xl space-y-8'>
        <PageHeading title={t('My Report', 'My Report')} />
        <LoadingRows rows={5} />
      </div>
    )
  }

  const statusLabel = followLabel(data.status_label, lang)

  return (
    <div className='mx-auto max-w-2xl space-y-8'>
      {/* The status word comes from the API only */}
      <header data-testid='report-stub' className='panel'>
        <div className='px-5 pt-5 pb-4'>
          <h1 className='text-sm font-semibold text-muted-foreground'>
            {t('My Report', 'My Report')}
            {demo && ` · ${t('Sample data', 'Sample data')}`}
          </h1>
          <p
            className='mt-1 text-[1.75rem] text-display font-bold'
            data-testid='my-report-status'
            data-status={data.status}
          >
            {statusLabel}
          </p>
          {data.labels_draft && (
            <p className='text-sm text-muted-foreground'>
              {t('Draft translation', 'Draft translation')}
            </p>
          )}
          <p className='mt-3 font-semibold' data-testid='my-report-unit'>
            {data.polling_unit_name}
          </p>
          {/* Keeps its line, so nothing jumps when the words come */}
          <p className='unit-code'>{data.polling_unit_code}</p>
          <p className='min-h-5 text-sm text-muted-foreground'>
            {incident &&
              t(
                CATEGORY_WORDS[incident.category].en,
                CATEGORY_WORDS[incident.category].pcm
              )}
          </p>
        </div>
        <dl className='ps-tear grid grid-cols-2 gap-4 px-5 py-4 text-sm'>
          <div>
            <dt className='text-muted-foreground'>
              {t('Report number', 'Report number')}
            </dt>
            <dd
              data-testid='my-report-number'
              className='text-base font-semibold tabular-nums'
            >
              {id.slice(-6).toUpperCase()}
            </dd>
          </div>
          <div>
            <dt className='text-muted-foreground'>
              {t('Reported', 'You report am')}
            </dt>
            <dd className='font-semibold tabular-nums'>
              {fullTime(data.created_at)}
            </dd>
          </div>
        </dl>
      </header>

      {statusQuery.isError && (
        <StaleNote
          error={statusQuery.error}
          at={statusQuery.dataUpdatedAt}
          busy={statusQuery.isFetching}
          onRetry={() => void statusQuery.refetch()}
        />
      )}
      {justSent && (
        <Receipt incident={incident} loading={incidentsQuery.isPending} />
      )}

      <section aria-labelledby='next-title'>
        <h2 id='next-title' className='text-lg font-bold'>
          {t('What happens next', 'Wetin go happen next')}
        </h2>
        <p
          className={cn(
            'mt-2 text-sm',
            data.status === 'waiting_confirmation'
              ? 'rounded-lg bg-amber-soft p-3'
              : 'text-muted-foreground'
          )}
        >
          {t(
            'One person alone can never trigger an alert. A different accredited observer must confirm.',
            'One person alone no fit trigger alert. Another accredited observer must confirm.'
          )}
        </p>
        <ol className='mt-4' data-testid='my-report-timeline'>
          {data.steps.map((step, index) => {
            const Icon = STEP_ICON[step.key]
            const isDone = step.state === 'done'
            const isCurrent = step.state === 'current'
            const at = isDone || isCurrent ? times[step.key] : undefined
            const isLast = index === data.steps.length - 1
            return (
              <li
                key={step.key}
                data-testid={`my-report-step-${step.key}`}
                data-state={step.state}
                aria-current={isCurrent ? 'step' : undefined}
                className='flex gap-3'
              >
                <span className='flex flex-col items-center'>
                  <StageMark
                    state={isDone ? 'done' : isCurrent ? 'now' : 'later'}
                  >
                    <Icon
                      className={cn(
                        'size-4',
                        isCurrent ? 'text-brand' : 'text-muted-foreground'
                      )}
                    />
                  </StageMark>
                  {!isLast && (
                    <span className='w-0.5 flex-1 bg-border'>
                      <span
                        className='ps-grow block h-full bg-primary'
                        style={
                          { '--grow-y': isDone ? 1 : 0 } as React.CSSProperties
                        }
                      />
                    </span>
                  )}
                </span>
                <p
                  className={cn(
                    'pt-1',
                    !isLast && 'pb-6',
                    isCurrent && 'font-semibold',
                    !isDone && !isCurrent && 'text-muted-foreground'
                  )}
                >
                  {followLabel(step.labels, lang)}
                  {at && (
                    <time
                      dateTime={at}
                      className='block text-sm font-semibold tabular-nums'
                    >
                      {shortTime(at)} WAT
                    </time>
                  )}
                  {isCurrent && (
                    <span className='block text-sm font-normal text-muted-foreground'>
                      {t('We are here now', 'Na here we dey now')}
                    </span>
                  )}
                </p>
              </li>
            )
          })}
        </ol>
      </section>

      <div className='grid gap-2 sm:flex sm:flex-wrap'>
        <Button
          type='button'
          variant='outline'
          onClick={handleShare}
          data-testid='my-report-share'
        >
          <Share2 />
          {t('Share status', 'Share status')}
        </Button>
        <Button
          type='button'
          variant='outline'
          busy={statusQuery.isFetching}
          onClick={() => statusQuery.refetch()}
          data-testid='my-report-refresh'
        >
          <RefreshCw />
          {t('Check again', 'Check again')}
        </Button>
        <Button asChild variant='ghost'>
          <Link to='/report'>
            {t('Report another problem', 'Report another wahala')}
          </Link>
        </Button>
      </div>

      <WithdrawReport linkCode={linkCode} status={data.status} />
    </div>
  )
}
