import { useQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import {
  BellRing,
  CheckCircle2,
  ChevronRight,
  HelpCircle,
  LayoutDashboard,
  ListChecks,
  MapPin,
  MapPinCheck,
  Megaphone,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react'
import { getAlerts } from '@/lib/api'
import { plainError } from '@/lib/plain-error'
import { useLanguage } from '@/context/language-provider'
import { useMyUnit } from '@/hooks/use-my-unit'
import { useSession } from '@/hooks/use-session'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { DangerBadge } from '@/components/danger-badge'
import { MyReports } from '@/components/my-reports'

export const Route = createFileRoute('/home')({
  component: HomeScreen,
})

const TILE =
  'flex min-h-32 flex-col items-center gap-3 glass rounded-3xl border bg-card px-2 py-4 text-center transition-colors outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring'

function TileText({ icon: Icon, name }: { icon: LucideIcon; name: string }) {
  return (
    <>
      <span className='flex size-14 items-center justify-center rounded-full text-brand glass-chip'>
        <Icon aria-hidden className='size-6' />
      </span>
      <span className='text-sm leading-tight font-semibold sm:text-base'>
        {name}
      </span>
    </>
  )
}

function HomeScreen() {
  const { lang, t } = useLanguage()
  const { demo, user, role, token } = useSession()
  const myUnit = useMyUnit()

  const alertsQuery = useQuery({
    queryKey: ['alerts', lang, 'all', demo, Boolean(token)],
    queryFn: () => getAlerts({ lang }, token),
  })
  const alerts = (alertsQuery.data?.items ?? []).slice(0, 3)
  const firstName = user?.full_name?.split(' ')[0]

  return (
    <div className='mx-auto max-w-4xl space-y-8'>
      <header>
        <h1 className='text-3xl text-display font-bold sm:text-4xl'>
          {firstName
            ? t(`Hello, ${firstName}`, `How far, ${firstName}`)
            : t('Hello', 'How far')}
        </h1>
        {myUnit ? (
          <p className='mt-1 flex items-center gap-1.5 text-muted-foreground'>
            <MapPin aria-hidden className='size-4 shrink-0' />
            {myUnit.name}
          </p>
        ) : (
          !user && (
            <p className='mt-1 text-muted-foreground'>
              {t(
                'You can read alerts and the map without an account.',
                'You fit read alerts and map without account.'
              )}
            </p>
          )
        )}
      </header>

      {role !== 'admin' && (
        <section className='rounded-4xl p-6 wallet'>
          <h2 className='text-2xl leading-tight font-bold'>
            {t('Did you see a problem?', 'You see any wahala?')}
          </h2>
          <p className='mt-1 opacity-90'>
            {t(
              'Tell us in four short steps. Voters never see your name.',
              'Tell us for four short steps. Voters no go see your name.'
            )}
          </p>
          <Button
            asChild
            size='lg'
            className='mt-5 h-14 w-full bg-sun text-base font-bold text-black hover:bg-sun/90 sm:w-auto sm:px-8'
          >
            <Link to='/report' data-testid='home-report'>
              <Megaphone className='size-5' />
              {t('Report a problem', 'Report wahala')}
            </Link>
          </Button>
        </section>
      )}

      {role === 'observer' && (
        <section aria-labelledby='observer-tools'>
          <h2 id='observer-tools' className='text-xl font-bold'>
            {t('Your observer work', 'Your observer work')}
          </h2>
          <div className='mt-3 grid grid-cols-3 gap-3'>
            <Link to='/confirm' className={TILE}>
              <TileText
                icon={CheckCircle2}
                name={t('Confirm reports', 'Confirm reports')}
              />
            </Link>
            <Link to='/confirm' search={{ tab: 'checkin' }} className={TILE}>
              <TileText icon={MapPinCheck} name={t('Check-In', 'Check-In')} />
            </Link>
            <Link to='/confirm' search={{ tab: 'dashboard' }} className={TILE}>
              <TileText
                icon={LayoutDashboard}
                name={t('Dashboard', 'Dashboard')}
              />
            </Link>
          </div>
        </section>
      )}

      {role === 'admin' && (
        <section aria-labelledby='admin-tools'>
          <h2 id='admin-tools' className='text-xl font-bold'>
            {t('Team work', 'Team work')}
          </h2>
          <div className='mt-3 grid grid-cols-2 gap-3'>
            <Link to='/admin' className={TILE}>
              <TileText
                icon={ShieldCheck}
                name={t('All reports', 'All reports')}
              />
            </Link>
            <Link to='/confirm' search={{ tab: 'dashboard' }} className={TILE}>
              <TileText
                icon={LayoutDashboard}
                name={t('Dashboard', 'Dashboard')}
              />
            </Link>
          </div>
        </section>
      )}

      <section aria-labelledby='latest-title'>
        <div className='flex items-center justify-between gap-3'>
          <h2 id='latest-title' className='text-xl font-bold'>
            {t('Latest alerts', 'Latest alerts')}
          </h2>
          <Button asChild variant='ghost'>
            <Link to='/alerts'>
              {t('See all', 'See all')}
              <ChevronRight />
            </Link>
          </Button>
        </div>
        {alertsQuery.isError ? (
          <p
            role='alert'
            className='mt-2 rounded-3xl border border-destructive p-4'
          >
            {plainError(alertsQuery.error, t)}
          </p>
        ) : alertsQuery.isSuccess && !alerts.length ? (
          <p className='mt-2 rounded-3xl border glass bg-card p-4'>
            {t('No alert now.', 'No alert now.')}
          </p>
        ) : (
          <ul className='mt-2 space-y-3'>
            {alerts.map((alert) => (
              <li
                key={`${alert.alert_type}-${alert.id}`}
                data-testid='home-alert'
                className='space-y-2 rounded-3xl border glass bg-card p-4'
              >
                <div className='flex flex-wrap items-center gap-2'>
                  {alert.alert_type === 'all_clear' ? (
                    <Badge className='bg-emerald-700 text-white'>
                      <CheckCircle2 />
                      ALL-CLEAR
                    </Badge>
                  ) : (
                    <>
                      <Badge className='bg-sun text-black'>
                        <BellRing />
                        ALERT
                      </Badge>
                      {alert.danger_level && (
                        <DangerBadge level={alert.danger_level} />
                      )}
                    </>
                  )}
                </div>
                <p className='font-bold'>{alert.polling_unit_name}</p>
                <p lang={alert.lang}>{alert.text}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <MyReports />

      <section aria-labelledby='help-title'>
        <h2 id='help-title' className='text-xl font-bold'>
          {t('For voting day', 'For voting day')}
        </h2>
        <div className='mt-3 grid grid-cols-3 gap-3'>
          <Link to='/map' className={TILE}>
            <TileText
              icon={MapPin}
              name={t('Polling unit map', 'Polling unit map')}
            />
          </Link>
          <Link to='/help' hash='checklist' className={TILE}>
            <TileText
              icon={ListChecks}
              name={t('My checklist', 'My checklist')}
            />
          </Link>
          <Link to='/help' hash='questions' className={TILE}>
            <TileText icon={HelpCircle} name={t('Voter help', 'Voter help')} />
          </Link>
        </div>
      </section>
    </div>
  )
}
