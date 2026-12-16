import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { ROLE_WORDS } from '@/data/labels'
import {
  CheckCircle2,
  ChevronRight,
  FlaskConical,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  MapPin,
  MapPinCheck,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react'
import { toast } from 'sonner'
import { useAuthStore } from '@/stores/auth-store'
import { useMyUnitStore } from '@/stores/my-unit-store'
import { useReportDraftStore } from '@/stores/report-draft-store'
import { updateMyName } from '@/lib/api'
import { pendingEmail } from '@/lib/pending-email'
import { plainError } from '@/lib/plain-error'
import { useLanguage } from '@/context/language-provider'
import { useDemoControls } from '@/hooks/use-demo-controls'
import { useMyUnit } from '@/hooks/use-my-unit'
import { useSession } from '@/hooks/use-session'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Facts } from '@/components/facts'
import { ApiStatus } from '@/components/layout/api-status'
import { LangSwitch } from '@/components/layout/lang-switch'
import { MyReports } from '@/components/my-reports'
import { ObserverAccess } from '@/components/observer-access'
import { PageHeading } from '@/components/page-heading'
import { ThemePicker } from '@/components/theme-switch'

type ProfileTab = 'profile' | 'settings'

export const Route = createFileRoute('/profile')({
  validateSearch: (search: Record<string, unknown>): { tab?: ProfileTab } =>
    search.tab === 'settings' ? { tab: 'settings' } : {},
  component: ProfileScreen,
})

const PANEL = 'divide-y'
const ROW =
  'flex min-h-14 w-full items-center gap-3 py-3 text-start outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-inset'

function RowText({ icon: Icon, name }: { icon: LucideIcon; name: string }) {
  return (
    <>
      <Icon aria-hidden className='size-5 shrink-0 text-muted-foreground' />
      <span className='flex-1'>{name}</span>
      <ChevronRight aria-hidden className='size-5 text-muted-foreground' />
    </>
  )
}

/** Links that depend on who is signed in. A voter sees only voter help. */
function MoreLinks() {
  const { t } = useLanguage()
  const { role } = useSession()
  return (
    <nav
      aria-label={t('More', 'More')}
      data-testid='profile-links'
      className={PANEL}
    >
      {role === 'observer' && (
        <>
          <Link to='/confirm' className={ROW}>
            <RowText
              icon={CheckCircle2}
              name={t('Confirm reports', 'Confirm reports')}
            />
          </Link>
          <Link to='/confirm' search={{ tab: 'checkin' }} className={ROW}>
            <RowText
              icon={MapPinCheck}
              name={t('Observer Check-In', 'Observer Check-In')}
            />
          </Link>
        </>
      )}
      {role === 'admin' && (
        <Link to='/admin' className={ROW}>
          <RowText icon={ShieldCheck} name={t('Team admin', 'Team admin')} />
        </Link>
      )}
      {(role === 'observer' || role === 'admin') && (
        <Link to='/confirm' search={{ tab: 'dashboard' }} className={ROW}>
          <RowText icon={LayoutDashboard} name={t('Dashboard', 'Dashboard')} />
        </Link>
      )}
      <Link to='/home' search={{ find: true }} className={ROW}>
        <RowText
          icon={MapPin}
          name={t('Find a polling unit', 'Find polling unit')}
        />
      </Link>
      <Link to='/help' className={ROW}>
        <RowText
          icon={HelpCircle}
          name={t('Voter help and checklist', 'Voter help and checklist')}
        />
      </Link>
    </nav>
  )
}

function ProfileTabContent() {
  const { t } = useLanguage()
  const { user } = useSession()
  const myUnit = useMyUnit()

  if (!user) {
    return (
      <div className='space-y-8'>
        <section>
          <h2 className='text-lg font-bold'>
            {t('You are not signed in', 'You never login')}
          </h2>
          <p className='mt-1 text-muted-foreground'>
            {t(
              'You need an account only to report or to confirm.',
              'You need account only to report or confirm.'
            )}
          </p>
          <div className='mt-4 flex gap-3 max-sm:[&>*]:flex-1'>
            <Button asChild>
              <Link to='/sign-in'>{t('Sign in', 'Login')}</Link>
            </Button>
            <Button asChild variant='outline'>
              <Link to='/sign-up'>{t('Sign up', 'Register')}</Link>
            </Button>
          </div>
        </section>
        <MoreLinks />
      </div>
    )
  }

  const facts = [
    [t('Name', 'Name'), user.full_name || t('Not added', 'You never add am')],
    [
      t('Email', 'Email'),
      pendingEmail.is(user.email)
        ? t(
            `${user.email}. Not confirmed yet: we ask for the code the next time you sign in.`,
            `${user.email}. E never confirm: we go ask for the code next time you login.`
          )
        : user.email,
    ],
    [t('Role', 'Role'), t(ROLE_WORDS[user.role].en, ROLE_WORDS[user.role].pcm)],
    [
      t('Polling unit', 'Polling unit'),
      myUnit?.name ??
        user.polling_unit_code ??
        t('Not chosen', 'You never choose am'),
    ],
  ]

  return (
    <div className='space-y-8'>
      <Facts
        data-testid='profile-facts'
        items={facts.map(([name, value]) => ({ name, value }))}
      />
      <p className='text-sm text-muted-foreground'>
        {t(
          'Only you can see this page. Voters never see your name or email.',
          'Na only you fit see this page. Voters no dey see your name or email.'
        )}
      </p>
      <ObserverAccess />
      <MyReports />
      <MoreLinks />
    </div>
  )
}

function NameForm() {
  const { t } = useLanguage()
  const { demo, user, token } = useSession()
  const { setAuth } = useAuthStore()
  const [name, setName] = useState(user?.full_name ?? '')

  const save = useMutation({
    mutationFn: () => updateMyName(name.trim(), token),
    onSuccess: (fresh) => {
      setAuth(fresh, token)
      toast.success(t('Name saved.', 'Name don save.'))
    },
  })

  if (demo) {
    return (
      <p className='text-muted-foreground'>
        {t(
          'The demo person’s name cannot change.',
          'Demo person name no fit change.'
        )}
      </p>
    )
  }

  return (
    <form
      className='space-y-3'
      onSubmit={(e) => {
        e.preventDefault()
        save.mutate()
      }}
    >
      <Label htmlFor='profile-name'>{t('Your name', 'Your name')}</Label>
      <Input
        id='profile-name'
        required
        minLength={2}
        maxLength={80}
        autoComplete='name'
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      {save.isError && (
        <p role='alert' className='font-semibold text-destructive'>
          {plainError(save.error, t)}
        </p>
      )}
      <Button
        type='submit'
        className='w-full'
        disabled={
          save.isPending ||
          name.trim().length < 2 ||
          name.trim() === (user?.full_name ?? '')
        }
      >
        {save.isPending ? t('Saving...', 'Dey save...') : t('Save', 'Save')}
      </Button>
    </form>
  )
}

function SettingsTabContent() {
  const { t } = useLanguage()
  const { demo, user } = useSession()
  const { reset } = useAuthStore()
  const { start, leave } = useDemoControls()
  const queryClient = useQueryClient()

  function signOut() {
    reset()
    // The next person on this phone must not see an unfinished report
    useReportDraftStore.getState().clear('real')
    useMyUnitStore.getState().choose(false, null)
    queryClient.clear()
    toast.success(t('You are signed out.', 'You don logout.'))
  }

  return (
    <div className='space-y-8'>
      <section className='space-y-3'>
        <h2 className='text-lg font-bold'>
          {t('App language', 'App language')}
        </h2>
        <LangSwitch />
        <p className='text-sm text-muted-foreground'>
          {t(
            'Alerts, voter help and report pictures also have Hausa, Yoruba and Igbo. Change them on those pages.',
            'Alerts, voter help and report pictures get Hausa, Yoruba and Igbo too. Change am for those pages.'
          )}
        </p>
      </section>

      <section className='space-y-3'>
        <h2 className='text-lg font-bold'>
          {t('Screen colour', 'Screen colour')}
        </h2>
        <ThemePicker />
      </section>

      {user && (
        <section className='space-y-3'>
          <h2 className='text-lg font-bold'>
            {t('Change name', 'Change name')}
          </h2>
          <NameForm key={user.id} />
        </section>
      )}

      <section className={PANEL}>
        <button
          type='button'
          data-testid='settings-demo'
          onClick={demo ? leave : start}
          className={ROW}
        >
          <RowText
            icon={FlaskConical}
            name={
              demo
                ? t('Leave the demo', 'Comot from demo')
                : t('Try the demo', 'Try demo')
            }
          />
        </button>
        {user && !demo && (
          <button
            type='button'
            data-testid='sign-out'
            onClick={signOut}
            className={`${ROW} text-destructive`}
          >
            <LogOut aria-hidden className='size-5 shrink-0' />
            {t('Sign out', 'Logout')}
          </button>
        )}
      </section>
      <p className='text-sm text-muted-foreground'>
        {t(
          'You cannot change your email or role here yet.',
          'You never fit change your email or role here.'
        )}
      </p>
      <p className='text-sm text-muted-foreground'>
        <ApiStatus />
      </p>
    </div>
  )
}

function ProfileScreen() {
  const { t } = useLanguage()
  const { tab = 'profile' } = Route.useSearch()
  const navigate = Route.useNavigate()

  return (
    <div className='mx-auto max-w-2xl space-y-5'>
      <PageHeading title={t('More', 'More')} />
      <Tabs
        value={tab}
        onValueChange={(value) =>
          navigate({
            search: value === 'settings' ? { tab: 'settings' } : {},
            replace: true,
          })
        }
      >
        <TabsList>
          <TabsTrigger value='profile'>{t('Profile', 'Profile')}</TabsTrigger>
          <TabsTrigger value='settings'>
            {t('Settings', 'Settings')}
          </TabsTrigger>
        </TabsList>
        <TabsContent value='profile' className='pt-6'>
          <ProfileTabContent />
        </TabsContent>
        <TabsContent value='settings' className='pt-6'>
          <SettingsTabContent />
        </TabsContent>
      </Tabs>
    </div>
  )
}
