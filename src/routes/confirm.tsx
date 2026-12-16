import { useQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { CATEGORY_WORDS } from '@/data/labels'
import { ArrowLeft, ChevronRight } from 'lucide-react'
import { formatWitnessLabel, getReports, type ReportSummary } from '@/lib/api'
import { timeAgo } from '@/lib/time-ago'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/context/language-provider'
import { useSession } from '@/hooks/use-session'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { CategoryIcon } from '@/components/category-icon'
import { LoadingRows, LoadProblem } from '@/components/load-problem'
import { ObserverAccess } from '@/components/observer-access'
import { ObserverCheckIn } from '@/components/observer-checkin'
import { ObserverDashboard } from '@/components/observer-dashboard'
import { PageHeading } from '@/components/page-heading'
import { ReportReview } from '@/components/report-review'
import { AllClearBadge, StatusBadge } from '@/components/status-badge'

type ConfirmTab = 'check' | 'checkin' | 'dashboard'
interface ConfirmSearch {
  /** The exact report to open, for example from a tapped map pin */
  report?: string
  tab?: ConfirmTab
}

export const Route = createFileRoute('/confirm')({
  validateSearch: (search: Record<string, unknown>): ConfirmSearch => ({
    report: typeof search.report === 'string' ? search.report : undefined,
    tab:
      search.tab === 'checkin' || search.tab === 'dashboard'
        ? search.tab
        : undefined,
  }),
  component: ConfirmScreen,
})

function ReportList({
  title,
  note,
  reports,
  openId,
}: {
  title: string
  note?: string
  reports: ReportSummary[]
  openId?: string
}) {
  const { lang, t } = useLanguage()
  if (!reports.length) return null
  return (
    <section>
      <h2 className='font-semibold'>
        {title} ({reports.length})
      </h2>
      {note && <p className='text-sm text-muted-foreground'>{note}</p>}
      <ul className='mt-2 divide-y border-y'>
        {reports.map((report) => {
          const chosen = openId === report.id
          const witnesses = report.witness_count ?? 0
          return (
            <li key={report.id}>
              <Link
                to='/confirm'
                search={{ report: report.id }}
                data-testid='report-row'
                data-report={report.id}
                aria-current={chosen ? 'true' : undefined}
                className={cn(
                  'flex press-row items-start gap-3 py-3 outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-inset lg:border-s-4 lg:border-transparent lg:ps-3 lg:pe-2',
                  chosen && 'bg-accent lg:border-primary'
                )}
              >
                <CategoryIcon
                  category={report.category}
                  className='mt-0.5 size-5 shrink-0 text-muted-foreground'
                />
                <span className='min-w-0 flex-1'>
                  <span className='block font-semibold break-words'>
                    {report.polling_unit_name}
                  </span>
                  <span className='block text-sm text-muted-foreground'>
                    {t(
                      CATEGORY_WORDS[report.category].en,
                      CATEGORY_WORDS[report.category].pcm
                    )}{' '}
                    · {timeAgo(report.created_at, t)}
                  </span>
                  {witnesses > 0 && (
                    <span className='block text-sm text-muted-foreground'>
                      {formatWitnessLabel(witnesses, lang)}
                    </span>
                  )}
                  <span className='mt-1.5 block'>
                    {report.has_all_clear ? (
                      <AllClearBadge />
                    ) : (
                      <StatusBadge status={report.status} />
                    )}
                  </span>
                </span>
                <ChevronRight
                  aria-hidden
                  className='mt-0.5 size-5 shrink-0 text-muted-foreground lg:hidden'
                />
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function CheckTab({ openId }: { openId?: string }) {
  const { t } = useLanguage()
  const { demo, token, user } = useSession()
  const reportsQuery = useQuery({
    queryKey: ['reports', 'confirm-screen', demo, Boolean(token)],
    queryFn: () => getReports(undefined, token),
  })
  const reports = reportsQuery.data?.items ?? []
  const isOwn = (r: ReportSummary) => Boolean(user && r.reporter_id === user.id)
  const others = reports.filter((r) => !isOwn(r))
  const byStatus = (...statuses: ReportSummary['status'][]) =>
    others.filter((r) => statuses.includes(r.status))

  return (
    <div className='lg:grid lg:grid-cols-[minmax(0,22rem)_minmax(0,44rem)] lg:gap-10'>
      {/* Phone: the list, or one report. Laptop: both. */}
      <div className={cn('space-y-8', openId && 'max-lg:hidden')}>
        {reportsQuery.isPending && <LoadingRows rows={4} />}
        {reportsQuery.isError && (
          <LoadProblem
            error={reportsQuery.error}
            busy={reportsQuery.isFetching}
            onRetry={() => void reportsQuery.refetch()}
          />
        )}
        {reportsQuery.isSuccess && !reports.length && (
          <p data-testid='confirm-empty' className='border-y py-5'>
            {t(
              'No report to check now. New ones show here.',
              'No report to check now. New one go show here.'
            )}
          </p>
        )}
        <ReportList
          title={t('Waiting to be checked', 'E dey wait make you check am')}
          reports={byStatus('reported')}
          openId={openId}
        />
        <ReportList
          title={t('Confirmed, alert not sent', 'Don confirm, alert never go')}
          reports={byStatus('confirmed')}
          openId={openId}
        />
        <ReportList
          title={t('Your own reports', 'Your own reports')}
          note={t(
            'A different observer must check these.',
            'Another observer must check these ones.'
          )}
          reports={reports.filter(isOwn)}
          openId={openId}
        />
        <ReportList
          title={t('Alerted or rejected', 'Alert don go, or dem reject am')}
          reports={byStatus('alerted', 'rejected', 'rejection_pending_review')}
          openId={openId}
        />
      </div>

      <div className={cn('min-w-0', !openId && 'max-lg:hidden')}>
        {openId ? (
          <>
            <Button
              asChild
              variant='ghost'
              className='-ms-3 mb-2 px-3 lg:hidden'
            >
              <Link to='/confirm' data-testid='back-to-list'>
                <ArrowLeft />
                {t('All reports', 'All reports')}
              </Link>
            </Button>
            <ReportReview key={openId} reportId={openId} />
          </>
        ) : (
          <p className='py-10 text-center text-muted-foreground'>
            {t(
              'Choose a report from the list.',
              'Choose one report from the list.'
            )}
          </p>
        )}
      </div>
    </div>
  )
}

function ObserversOnly() {
  const { t } = useLanguage()
  const { user } = useSession()
  if (user?.observer_status === 'pending') {
    return (
      <div data-testid='observers-only' className='max-w-xl space-y-6'>
        <PageHeading title={t('Check and confirm', 'Check am, confirm am')}>
          {t(
            'Closed for you until the PollSentry team approves your account.',
            'E lock for you until PollSentry team approve your account.'
          )}
        </PageHeading>
        <div className='rounded-xl bg-plum-soft p-5'>
          <ObserverAccess />
        </div>
        <Button asChild variant='outline'>
          <Link to='/home'>{t('Go to Home', 'Go Home')}</Link>
        </Button>
      </div>
    )
  }
  return (
    <div data-testid='observers-only' className='max-w-xl'>
      <h1 className='text-2xl text-display font-bold'>
        {t('This page is for observers', 'This page na for observers')}
      </h1>
      <p className='mt-2 text-muted-foreground'>
        {user
          ? t(
              'Your account is a voter account. You can report and follow your own report.',
              'Your account na voter account. You fit report and follow your own report.'
            )
          : t(
              'Sign in with an observer account to confirm reports.',
              'Login with observer account to confirm report.'
            )}
      </p>
      <Button asChild size='lg' className='mt-5'>
        {user ? (
          <Link to='/home'>{t('Go to Home', 'Go Home')}</Link>
        ) : (
          <Link to='/sign-in'>{t('Sign in', 'Login')}</Link>
        )}
      </Button>
    </div>
  )
}

function ConfirmScreen() {
  const { t } = useLanguage()
  const { role } = useSession()
  const { report, tab = 'check' } = Route.useSearch()
  const navigate = Route.useNavigate()

  if (role !== 'observer' && role !== 'admin') return <ObserversOnly />

  const isObserver = role === 'observer'
  const shown = !isObserver && tab === 'checkin' ? 'check' : tab

  return (
    <div className='space-y-5'>
      <div className={cn(report && 'max-lg:hidden')}>
        <PageHeading title={t('Check and confirm', 'Check am, confirm am')}>
          {t(
            'Look, confirm, check the notice, then send the alert. You cannot confirm your own report.',
            'Look am, confirm am, check notice, then send alert. You no fit confirm your own report.'
          )}
        </PageHeading>
      </div>
      <Tabs
        value={shown}
        onValueChange={(value) =>
          navigate({
            search: value === 'check' ? {} : { tab: value as ConfirmTab },
          })
        }
      >
        <TabsList className={cn(report && 'max-lg:hidden')}>
          <TabsTrigger value='check'>{t('To check', 'To check')}</TabsTrigger>
          {isObserver && (
            <TabsTrigger value='checkin'>
              {t('Check-In', 'Check-In')}
            </TabsTrigger>
          )}
          <TabsTrigger value='dashboard'>
            {t('Dashboard', 'Dashboard')}
          </TabsTrigger>
        </TabsList>
        <TabsContent value='check' className='pt-4'>
          <CheckTab openId={report} />
        </TabsContent>
        {isObserver && (
          <TabsContent value='checkin' className='pt-4'>
            <ObserverCheckIn />
          </TabsContent>
        )}
        <TabsContent value='dashboard' className='pt-4'>
          <ObserverDashboard />
        </TabsContent>
      </Tabs>
    </div>
  )
}
