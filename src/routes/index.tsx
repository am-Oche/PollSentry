import { useQuery, useQueryClient } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import {
  AlertTriangle,
  ArrowRight,
  BellRing,
  CheckCircle2,
  FlaskConical,
  HelpCircle,
  ListChecks,
  LogIn,
  MapPin,
  ShieldCheck,
} from 'lucide-react'
import { toast } from 'sonner'
import { getAlerts, getReports } from '@/lib/api'
import { useAuthStore } from '@/stores/auth-store'
import { useDemoStore } from '@/stores/demo-store'
import { useLanguage } from '@/context/language-provider'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'

export const Route = createFileRoute('/')({
  component: LandingScreen,
})

function LandingScreen() {
  const { t } = useLanguage()
  const { user } = useAuthStore()
  const { enabled: demoEnabled, setEnabled: setDemoEnabled } = useDemoStore()
  const queryClient = useQueryClient()

  const reportsQuery = useQuery({
    queryKey: ['reports', 'all', demoEnabled],
    queryFn: () => getReports(),
    retry: 1,
  })

  const alertsQuery = useQuery({
    queryKey: ['alerts', 'pcm', demoEnabled],
    queryFn: () => getAlerts({ lang: 'pcm' }),
    retry: 1,
  })

  async function handleStartDemo() {
    setDemoEnabled(true)
    await queryClient.invalidateQueries()
    toast.success(
      t(
        'Demo Mode ON — try reporting, confirming, and viewing alerts with no login.',
        'Demo Mode ON — try report, confirm, and alerts without login.'
      )
    )
  }

  const totalReports = reportsQuery.data?.total ?? 0
  const confirmedCount =
    reportsQuery.data?.items.filter(
      (r) => r.status === 'confirmed' || r.status === 'alerted'
    ).length ?? 0
  const totalAlerts = alertsQuery.data?.total ?? 0

  return (
    <div className='mx-auto max-w-4xl space-y-6'>
      {/* Hero */}
      <section className='rounded-2xl border bg-card p-6 shadow-xs sm:p-8'>
        <div className='flex flex-wrap items-center gap-2'>
          <Badge variant='secondary' className='gap-1'>
            <ShieldCheck className='size-3.5' />
            PollSentry · AI4Elections 2026
          </Badge>
          <Badge variant='outline'>
            {t('Verified 2-Person Rule', 'Two-Person Check Rule')}
          </Badge>
        </div>

        <h1 className='mt-4 text-3xl font-bold tracking-tight sm:text-4xl'>
          {t(
            'Report polling unit problems. Confirm before alerting voters.',
            'Report polling unit wahala. Second observer must confirm before alert go out.'
          )}
        </h1>

        <p className='mt-3 max-w-2xl text-base text-muted-foreground'>
          {t(
            'Voters report what they see at their polling unit, a different observer confirms it with Notice Checker, and voters receive a calm alert in Nigerian languages.',
            'Voters go report wetin happen for polling unit, another observer go confirm am with Notice Checker, then calm Pidgin alert go show for everybody.'
          )}
        </p>

        <div className='mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap'>
          <Button asChild size='lg' className='h-12 text-base font-semibold'>
            <Link to='/report'>
              <AlertTriangle className='size-5' />
              {t('Report a problem', 'Report wahala')}
              <ArrowRight className='size-4' />
            </Link>
          </Button>

          <Button
            asChild
            size='lg'
            variant='secondary'
            className='h-12 text-base font-semibold'
          >
            <Link to='/alerts'>
              <BellRing className='size-5' />
              {t('View Public Alerts (No Login)', 'See Public Alerts (No Login)')}
            </Link>
          </Button>

          <Button asChild size='lg' variant='outline' className='h-12 text-base'>
            <Link to='/map'>
              <MapPin className='size-5' />
              {t('Open Threat Map', 'Open Map')}
            </Link>
          </Button>

          <Button asChild size='lg' variant='outline' className='h-12 text-base'>
            <Link to='/help'>
              <HelpCircle className='size-5' />
              {t('Voter Help (Q&A)', 'Voter Help (Q&A)')}
            </Link>
          </Button>

          <Button asChild size='lg' variant='outline' className='h-12 text-base'>
            <Link to='/help' hash='checklist'>
              <ListChecks className='size-5' />
              {t('Election-day Checklist', 'Election-day Checklist')}
            </Link>
          </Button>

          {!demoEnabled && (
            <Button
              type='button'
              size='lg'
              variant='outline'
              data-testid='landing-demo-button'
              onClick={handleStartDemo}
              className='h-12 border-amber-500/60 bg-amber-50 text-base font-semibold text-amber-950 hover:bg-amber-100 dark:bg-amber-950/40 dark:text-amber-100'
            >
              <FlaskConical className='size-5' />
              {t('Try Demo Mode (No Login)', 'Try Demo Mode (No Login)')}
            </Button>
          )}

          {!user && !demoEnabled && (
            <Button
              asChild
              size='lg'
              variant='outline'
              className='h-12 text-base font-semibold'
            >
              <Link to='/sign-in'>
                <LogIn className='size-5' />
                {t('Sign in / Create account', 'Login / Open account')}
              </Link>
            </Button>
          )}
        </div>
      </section>

      {!demoEnabled && (reportsQuery.isError || alertsQuery.isError) && (
        <div
          role='status'
          className='rounded-lg border border-amber-500/40 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:bg-amber-950/30 dark:text-amber-200'
        >
          {t(
            'Live backend server is not reachable yet. Start FastAPI on port 8000 to see live reports and alerts.',
            'Backend server never start yet. Start FastAPI for port 8000 to see live reports and alerts.'
          )}
        </div>
      )}

      {/* Live Summary Strip */}
      <section className='grid grid-cols-1 gap-4 sm:grid-cols-3'>
        <Card>
          <CardHeader className='pb-2'>
            <CardDescription>
              {t('Reports Submitted', 'Reports Wey Dem Send')}
            </CardDescription>
            <CardTitle className='text-3xl'>{totalReports}</CardTitle>
          </CardHeader>
          <CardContent className='text-xs text-muted-foreground'>
            {t('Abuja / FCT polling units', 'Abuja / FCT polling units')}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className='pb-2'>
            <CardDescription>
              {t('Observer Confirmed', 'Observer Don Confirm')}
            </CardDescription>
            <CardTitle className='text-3xl'>{confirmedCount}</CardTitle>
          </CardHeader>
          <CardContent className='text-xs text-muted-foreground'>
            {t('Verified by a second person', 'Different observer confirm am')}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className='pb-2'>
            <CardDescription>
              {t('Calm Alerts Live', 'Calm Alerts Wey Dey Live')}
            </CardDescription>
            <CardTitle className='text-3xl'>{totalAlerts}</CardTitle>
          </CardHeader>
          <CardContent className='text-xs text-muted-foreground'>
            {t('Pidgin · Hausa · Yoruba · Igbo', 'Pidgin · Hausa · Yoruba · Igbo')}
          </CardContent>
        </Card>
      </section>

      {/* Exactly 3 Steps */}
      <section className='grid grid-cols-1 gap-4 md:grid-cols-3'>
        <Card>
          <CardHeader>
            <Badge className='w-fit' variant='outline'>
              {t('Step 1', 'Step 1')}
            </Badge>
            <CardTitle className='flex items-center gap-2 text-lg'>
              <AlertTriangle className='size-5 text-amber-600' />
              {t('Report', 'Report')}
            </CardTitle>
          </CardHeader>
          <CardContent className='text-sm text-muted-foreground'>
            {t(
              'A voter or observer picks their polling unit, pins the spot, describes what happened, and optionally attaches a photo (hashed SHA-256) or voice note.',
              'Voter or observer pick polling unit, drop pin for map, talk wetin happen, and fit add photo or voice note.'
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <Badge className='w-fit' variant='outline'>
              {t('Step 2', 'Step 2')}
            </Badge>
            <CardTitle className='flex items-center gap-2 text-lg'>
              <CheckCircle2 className='size-5 text-yellow-600' />
              {t('Confirm', 'Confirm')}
            </CardTitle>
          </CardHeader>
          <CardContent className='text-sm text-muted-foreground'>
            {t(
              'A second, different observer verifies on ground and runs Notice Checker against official INEC notices. One person alone can never send an alert.',
              'Another different observer check am and run Notice Checker. One person alone no fit send alert.'
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <Badge className='w-fit' variant='outline'>
              {t('Step 3', 'Step 3')}
            </Badge>
            <CardTitle className='flex items-center gap-2 text-lg'>
              <BellRing className='size-5 text-green-600' />
              {t('Alert', 'Alert')}
            </CardTitle>
          </CardHeader>
          <CardContent className='text-sm text-muted-foreground'>
            {t(
              'Only after confirmation, voters see a short, calm Pidgin alert on the Alert screen — with reporter identity hidden and easy share options.',
              'Only after confirmation, voters go see short calm Pidgin alert — nobody go see reporter name.'
            )}
          </CardContent>
        </Card>
      </section>
    </div>
  )
}
