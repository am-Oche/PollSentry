import { useQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { CATEGORY_WORDS } from '@/data/labels'
import { ArrowLeft, ChevronRight, UserCheck } from 'lucide-react'
import { formatWitnessLabel, getReports, type ReportSummary } from '@/lib/api'
import { plainError } from '@/lib/plain-error'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/context/language-provider'
import { useSession } from '@/hooks/use-session'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { CategoryChip } from '@/components/category-icon'
import { ObserverCheckIn } from '@/components/observer-checkin'
import { ObserverDashboard } from '@/components/observer-dashboard'
import { PageHeading } from '@/components/page-heading'
import { ReportReview } from '@/components/report-review'
import { StatusBadge } from '@/components/status-badge'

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
  reports,
  openId,
}: {
  title: string
  reports: ReportSummary[]
  openId?: string
}) {
  const { lang, t } = useLanguage()
  const { user } = useSession()
  if (!reports.length) return null
  return (
    <section className='space-y-2'>
      <h2 className='font-bold'>
        {title} ({reports.length})
      </h2>
      <ul className='space-y-2'>
        {reports.map((report) => (
          <li key={report.id}>
            <Link
              to='/confirm'
              search={{ report: report.id }}
              data-testid='report-row'
              data-report={report.id}
              aria-current={openId === report.id ? 'true' : undefined}
              className={cn(
                'flex items-center gap-3 rounded-3xl border glass bg-card p-4 transition-colors outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring',
                openId === report.id && 'border-primary ring-1 ring-primary'
              )}
            >
              <CategoryChip category={report.category} />
              <span className='min-w-0 flex-1 space-y-1.5'>
                <span className='block leading-snug font-bold'>
                  {report.polling_unit_name}
                </span>
                <span className='block text-sm text-muted-foreground'>
                  {t(
                    CATEGORY_WORDS[report.category].en,
                    CATEGORY_WORDS[report.category].pcm
                  )}{' '}
                  · {formatWitnessLabel(report.witness_count ?? 0, lang)}
                </span>
                <span className='flex flex-wrap gap-1.5'>
                  <StatusBadge status={report.status} />
                  {user?.id === report.reporter_id && (
                    <span className='text-sm font-semibold text-sun-text'>
                      {t('Your own report', 'Your own report')}
                    </span>
                  )}
                </span>
              </span>
              <ChevronRight aria-hidden className='size-5 shrink-0' />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

function CheckTab({ openId }: { openId?: string }) {
  const { t } = useLanguage()
  const { demo, token } = useSession()
  const reportsQuery = useQuery({
    queryKey: ['reports', 'confirm-screen', demo, Boolean(token)],
    queryFn: () => getReports(undefined, token),
  })
  const reports = reportsQuery.data?.items ?? []
  const waiting = (r: ReportSummary) =>
    r.status === 'reported' || r.status === 'confirmed'

  return (
    <div className='lg:grid lg:grid-cols-[22rem_minmax(0,1fr)] lg:gap-8'>
      {/* Phone: the list, or one report. Laptop: both. */}
      <div className={cn('space-y-6', openId && 'max-lg:hidden')}>
        {reportsQuery.isError && (
          <p role='alert' className='rounded-3xl border border-destructive p-4'>
            {plainError(reportsQuery.error, t)}
          </p>
        )}
        {reportsQuery.isSuccess && !reports.length && (
          <p>{t('No reports yet.', 'No report yet.')}</p>
        )}
        <ReportList
          title={t('Waiting for you', 'E dey wait for you')}
          reports={reports.filter(waiting)}
          openId={openId}
        />
        <ReportList
          title={t('Alerted or rejected', 'Alert don go, or dem reject am')}
          reports={reports.filter((r) => !waiting(r))}
          openId={openId}
        />
      </div>

      <div className={cn(!openId && 'max-lg:hidden')}>
        {openId ? (
          <>
            <Button asChild variant='ghost' className='-ms-4 mb-2 lg:hidden'>
              <Link to='/confirm' data-testid='back-to-list'>
                <ArrowLeft />
                {t('All reports', 'All reports')}
              </Link>
            </Button>
            <ReportReview key={openId} reportId={openId} />
          </>
        ) : (
          <p className='rounded-3xl border border-dashed p-10 text-center text-muted-foreground'>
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
  return (
    <div
      data-testid='observers-only'
      className='mx-auto max-w-xl rounded-4xl border glass bg-card p-6 text-center'
    >
      <UserCheck aria-hidden className='mx-auto size-12 text-brand' />
      <h1 className='mt-3 text-2xl font-bold'>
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
            'You cannot confirm your own report. The alert opens only after you confirm and check the notice.',
            'You no fit confirm your own report. Alert go open only after you confirm and check notice.'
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
        <TabsList
          className={cn(
            'grid w-full sm:w-fit',
            isObserver ? 'grid-cols-3' : 'grid-cols-2',
            report && 'max-lg:hidden'
          )}
        >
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
