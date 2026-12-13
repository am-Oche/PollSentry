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
  ApiError,
  followLabel,
  getMyReportStatus,
  type FollowStatus,
  type FollowStepKey,
} from '@/lib/api'
import { useAuthStore } from '@/stores/auth-store'
import { useDemoStore } from '@/stores/demo-store'
import { useLanguage } from '@/context/language-provider'
import { WithdrawReport } from '@/components/withdraw-report'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'

export const Route = createFileRoute('/my-report/$id')({
  component: MyReportScreen,
})

/** Mock and real clients throw different ApiError classes; read the code by shape. */
function apiErrorCode(err: unknown): string | null {
  if (err instanceof ApiError) return err.code
  if (
    err &&
    typeof err === 'object' &&
    'code' in err &&
    typeof (err as { code: unknown }).code === 'string'
  ) {
    return (err as { code: string }).code
  }
  return null
}

function apiErrorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message
  if (err instanceof Error) return err.message
  return ''
}

const STATUS_BADGE: Record<FollowStatus, string> = {
  waiting_confirmation: 'bg-slate-500 text-white',
  confirmed: 'bg-yellow-500 text-slate-950',
  alert_sent: 'bg-green-600 text-white',
  all_clear: 'bg-emerald-700 text-white',
  rejected: 'bg-red-600 text-white',
  withdrawn: 'bg-slate-700 text-white',
}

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
  const { accessToken } = useAuthStore()
  const { enabled: demoEnabled } = useDemoStore()

  const statusQuery = useQuery({
    queryKey: ['my-report', id, lang, demoEnabled, Boolean(accessToken)],
    queryFn: () => getMyReportStatus(id, lang, accessToken),
    retry: 1,
  })

  const data = statusQuery.data

  async function handleShare() {
    if (!data) return
    const shareText = data.share_text
    // Never share the part after '#': it holds the private withdraw code
    const shareUrl = window.location.origin + window.location.pathname
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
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
    const code = apiErrorCode(err)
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
            : apiErrorMessage(err) ||
              t('Could not load your report.', 'No fit load your report.')

    return (
      <div className='mx-auto max-w-2xl space-y-4'>
        <h1 className='text-2xl font-bold tracking-tight'>My Report</h1>
        <Card>
          <CardContent className='py-6'>
            <p className='text-sm text-muted-foreground' data-testid='my-report-error'>
              {message}
            </p>
            <div className='mt-4 flex flex-wrap gap-2'>
              <Button asChild variant='outline'>
                <Link to='/report'>{t('Report a problem', 'Report wahala')}</Link>
              </Button>
              <Button asChild variant='ghost'>
                <Link to='/'>{t('Back home', 'Go back home')}</Link>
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
        <h1 className='text-2xl font-bold tracking-tight'>My Report</h1>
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
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <div>
          <h1 className='text-2xl font-bold tracking-tight'>
            {t('My Report', 'My Report')}
          </h1>
          <p className='text-sm text-muted-foreground'>
            {t(
              'Follow your own report. Nobody sees your name here.',
              'Follow your own report. Nobody dey see your name here.'
            )}
          </p>
        </div>
        {demoEnabled && (
          <Badge variant='secondary' className='text-xs'>
            {t('Demo Mode', 'Demo Mode')}
          </Badge>
        )}
      </div>

      {/* Assigned polling unit only */}
      <Card>
        <CardHeader className='pb-2'>
          <CardTitle className='flex items-center gap-2 text-base'>
            <MapPin className='size-4' />
            {t('Assigned polling unit', 'Assigned polling unit')}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className='font-semibold' data-testid='my-report-unit'>
            {data.polling_unit_name}
          </p>
          <p className='text-sm text-muted-foreground'>{data.polling_unit_code}</p>
        </CardContent>
      </Card>

      {/* Current status word (from the API only) */}
      <Card>
        <CardHeader className='pb-2'>
          <CardDescription>
            {t('Current status', 'Current status')}
          </CardDescription>
          <CardTitle
            className='text-xl'
            data-testid='my-report-status'
            data-status={data.status}
          >
            {statusLabel}
          </CardTitle>
        </CardHeader>
        <CardContent className='flex flex-wrap items-center gap-2'>
          <Badge className={STATUS_BADGE[data.status]}>
            {t(
              data.status === 'waiting_confirmation'
                ? 'Waiting'
                : data.status === 'confirmed'
                  ? 'Confirmed'
                  : data.status === 'alert_sent'
                    ? 'Alert sent'
                    : data.status === 'all_clear'
                      ? 'All-Clear'
                      : data.status === 'withdrawn'
                        ? 'Withdrawn'
                        : 'Rejected',
              data.status === 'waiting_confirmation'
                ? 'Dey wait'
                : data.status === 'confirmed'
                  ? 'Don confirm'
                  : data.status === 'alert_sent'
                    ? 'Alert comot'
                    : data.status === 'all_clear'
                      ? 'All-Clear'
                      : data.status === 'withdrawn'
                        ? 'Don withdraw'
                        : 'Don reject'
            )}
          </Badge>
          <span className='text-sm text-muted-foreground'>
            {t('Reported', 'Reported')} {createdAt.toLocaleString()}
          </span>
          {data.labels_draft && (
            <span className='text-xs text-muted-foreground'>
              {t('(draft translation)', '(draft translation)')}
            </span>
          )}
        </CardContent>
      </Card>

      <WithdrawReport linkCode={linkCode} status={data.status} />

      {/* Timeline */}
      <Card>
        <CardHeader className='pb-2'>
          <CardTitle className='text-base'>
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
                        'flex size-8 shrink-0 items-center justify-center rounded-full border',
                        isDone
                          ? 'border-green-600 bg-green-600 text-white'
                          : isCurrent
                            ? 'border-slate-700 bg-slate-700 text-white dark:border-slate-200 dark:bg-slate-200 dark:text-slate-950'
                            : 'border-border bg-background text-muted-foreground',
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
                  <div className={index < data.steps.length - 1 ? 'pb-5 pt-1' : 'pt-1'}>
                    <p
                      className={[
                        'text-sm font-medium',
                        isDone || isCurrent ? 'text-foreground' : 'text-muted-foreground',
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

      <div className='flex flex-wrap gap-2'>
        <Button type='button' onClick={handleShare} data-testid='my-report-share'>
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
          <Link to='/report'>{t('Report another problem', 'Report another wahala')}</Link>
        </Button>
      </div>
    </div>
  )
}
