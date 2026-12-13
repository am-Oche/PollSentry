import { useQuery } from '@tanstack/react-query'
import { createFileRoute, Link, useLocation } from '@tanstack/react-router'
import {
  BellRing,
  CheckCircle2,
  Circle,
  Clock,
  Inbox,
  MapPin,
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
import { plainError } from '@/lib/plain-error'
import { useLanguage } from '@/context/language-provider'
import { useSession } from '@/hooks/use-session'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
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

  if (statusQuery.isError) {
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
            : plainError(err, t)

    return (
      <div className='mx-auto max-w-2xl space-y-4'>
        <h1 className='text-3xl text-display font-bold sm:text-4xl'>
          My Report
        </h1>
        <Card>
          <CardContent className='py-6'>
            <p
              className='text-sm text-muted-foreground'
              data-testid='my-report-error'
            >
              {message}
            </p>
            <div className='mt-4 flex flex-wrap gap-2'>
              <Button asChild variant='outline'>
                <Link to='/report'>
                  {t('Report a problem', 'Report wahala')}
                </Link>
              </Button>
              <Button asChild variant='ghost'>
                <Link to='/home'>{t('Back home', 'Go back home')}</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
        <WithdrawReport linkCode={linkCode} />
      </div>
    )
  }

  if (!data) {
    return (
      <div className='mx-auto max-w-2xl space-y-4'>
        <h1 className='text-3xl text-display font-bold sm:text-4xl'>
          My Report
        </h1>
        <Card>
          <CardContent className='py-6 text-sm text-muted-foreground'>
            {t('Loading your report status...', 'Dey load your status...')}
          </CardContent>
        </Card>
      </div>
    )
  }

  const statusLabel = followLabel(data.status_label, lang)
  const createdAt = new Date(data.created_at)

  return (
    <div className='mx-auto max-w-2xl space-y-4'>
      <PageHeading title={t('My Report', 'My Report')}>
        {t(
          'Follow your own report. Nobody sees your name here.',
          'Follow your own report. Nobody dey see your name here.'
        )}
      </PageHeading>

      {/* The status word comes from the API only */}
      <section className='rounded-4xl p-5 wallet sm:p-7'>
        <p className='font-semibold opacity-90' data-testid='my-report-unit'>
          {data.polling_unit_name}
        </p>
        <p
          className='mt-1 text-3xl leading-tight font-bold'
          data-testid='my-report-status'
          data-status={data.status}
        >
          {statusLabel}
        </p>
        <p className='mt-2 text-sm opacity-90'>
          {t('Reported', 'You report am')} {createdAt.toLocaleString()}
          {data.labels_draft &&
            ` ${t('(draft translation)', '(draft translation)')}`}
        </p>
      </section>

      {/* Timeline */}
      <Card>
        <CardHeader className='pb-2'>
          <CardTitle className='text-xl'>
            {t('What happens next', 'Wetin go happen next')}
          </CardTitle>
          <CardDescription>
            {t(
              'One person alone can never trigger an alert. A different observer must confirm.',
              'One person alone no fit trigger alert. Another observer must confirm.'
            )}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ol className='space-y-0' data-testid='my-report-timeline'>
            {data.steps.map((step, index) => {
              const Icon = STEP_ICON[step.key]
              const isDone = step.state === 'done'
              const isCurrent = step.state === 'current'
              return (
                <li
                  key={step.key}
                  data-testid={`my-report-step-${step.key}`}
                  data-state={step.state}
                  className='flex gap-3'
                >
                  <div className='flex flex-col items-center'>
                    <span
                      className={[
                        'flex size-10 shrink-0 items-center justify-center rounded-full border',
                        isDone
                          ? 'border-primary bg-primary text-primary-foreground'
                          : isCurrent
                            ? 'border-sun bg-sun text-black'
                            : 'border-border bg-popover text-muted-foreground',
                      ].join(' ')}
                    >
                      {isDone ? (
                        <CheckCircle2 className='size-4' />
                      ) : isCurrent ? (
                        <Icon className='size-4' />
                      ) : (
                        <Circle className='size-4' />
                      )}
                    </span>
                    {index < data.steps.length - 1 && (
                      <span className='w-px flex-1 bg-border' />
                    )}
                  </div>
                  <div
                    className={
                      index < data.steps.length - 1 ? 'pt-2 pb-6' : 'pt-2'
                    }
                  >
                    <p
                      className={[
                        'text-base font-semibold',
                        isDone || isCurrent
                          ? 'text-foreground'
                          : 'text-muted-foreground',
                      ].join(' ')}
                    >
                      {followLabel(step.labels, lang)}
                    </p>
                    {isCurrent && (
                      <p className='text-xs text-muted-foreground'>
                        {t('Now', 'Now')}
                      </p>
                    )}
                  </div>
                </li>
              )
            })}
          </ol>
        </CardContent>
      </Card>

      <WithdrawReport linkCode={linkCode} status={data.status} />

      <div className='grid gap-2 sm:flex sm:flex-wrap'>
        <Button
          type='button'
          onClick={handleShare}
          data-testid='my-report-share'
        >
          <Share2 className='size-4' />
          {t('Share status', 'Share status')}
        </Button>
        <Button
          type='button'
          variant='outline'
          onClick={() => statusQuery.refetch()}
          data-testid='my-report-refresh'
        >
          <RefreshCw className='size-4' />
          {t('Check again', 'Check again')}
        </Button>
        <Button asChild variant='outline'>
          <Link to='/map'>
            <MapPin className='size-4' />
            {t('Open map', 'Open map')}
          </Link>
        </Button>
        <Button asChild variant='ghost'>
          <Link to='/report'>
            {t('Report another problem', 'Report another wahala')}
          </Link>
        </Button>
      </div>
    </div>
  )
}
