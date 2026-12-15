import { useQuery } from '@tanstack/react-query'
import { createFileRoute, Link, useLocation } from '@tanstack/react-router'
import {
  BellRing,
  Check,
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
  getMyReportStatus,
  type ApiError,
  type FollowStepKey,
} from '@/lib/api'
import { fullTime } from '@/lib/time-ago'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/context/language-provider'
import { useSession } from '@/hooks/use-session'
import { Button } from '@/components/ui/button'
import { LoadingRows, LoadProblem } from '@/components/load-problem'
import { PageHeading } from '@/components/page-heading'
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

function MyReportScreen() {
  const { id } = Route.useParams()
  const linkCode = useLocation({ select: (l) => l.hash.replace(/^#/, '') })
  const { lang, t } = useLanguage()
  const { demo, token } = useSession()

  const statusQuery = useQuery({
    queryKey: ['my-report', id, lang, demo, Boolean(token)],
    queryFn: () => getMyReportStatus(id, lang, token),
    retry: 1,
  })

  const data = statusQuery.data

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
      <header>
        <h1 className='text-sm font-semibold text-muted-foreground'>
          {t('My Report', 'My Report')}
        </h1>
        <p
          className='mt-1 text-2xl leading-tight font-bold'
          data-testid='my-report-status'
          data-status={data.status}
        >
          {statusLabel}
        </p>
        <p className='mt-2' data-testid='my-report-unit'>
          {data.polling_unit_name}
        </p>
        <p className='text-sm text-muted-foreground'>
          {t('Reported', 'You report am')} {fullTime(data.created_at)}
          {data.labels_draft &&
            ` ${t('(draft translation)', '(draft translation)')}`}
        </p>
      </header>

      <section aria-labelledby='next-title'>
        <h2 id='next-title' className='text-lg font-bold'>
          {t('What happens next', 'Wetin go happen next')}
        </h2>
        <p className='text-sm text-muted-foreground'>
          {t(
            'One person alone can never trigger an alert. A different observer must confirm.',
            'One person alone no fit trigger alert. Another observer must confirm.'
          )}
        </p>
        <ol className='mt-4' data-testid='my-report-timeline'>
          {data.steps.map((step, index) => {
            const Icon = STEP_ICON[step.key]
            const isDone = step.state === 'done'
            const isCurrent = step.state === 'current'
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
                  <span
                    className={cn(
                      'flex size-8 shrink-0 items-center justify-center rounded-full border border-input text-muted-foreground',
                      isDone &&
                        'border-primary bg-primary text-primary-foreground',
                      isCurrent && 'border-2 border-primary bg-card text-brand'
                    )}
                  >
                    {isDone ? (
                      <Check aria-hidden className='size-4' />
                    ) : (
                      <Icon aria-hidden className='size-4' />
                    )}
                  </span>
                  {!isLast && (
                    <span
                      className={cn(
                        'w-0.5 flex-1',
                        isDone ? 'bg-primary' : 'bg-border'
                      )}
                    />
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
