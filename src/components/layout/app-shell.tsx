import { useEffect, useRef } from 'react'
import { Link, Outlet, useLocation } from '@tanstack/react-router'
import { ROLE_WORDS } from '@/data/labels'
import { toast } from 'sonner'
import { useAuthStore } from '@/stores/auth-store'
import { useDemoStore } from '@/stores/demo-store'
import { ApiError, getMe } from '@/lib/api'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/context/language-provider'
import { useSession } from '@/hooks/use-session'
import { Button } from '@/components/ui/button'
import { DemoBar } from '@/components/demo/demo-bar'
import { DemoTour } from '@/components/demo/demo-tour'
import { ApiStatus } from '@/components/layout/api-status'
import { BrandLink } from '@/components/layout/brand-link'
import { LangSwitch, LangToggle } from '@/components/layout/lang-switch'
import {
  ADMIN_ITEM,
  CONFIRM_ITEM,
  HELP_ITEM,
  TABS,
} from '@/components/layout/nav-items'
import { TryDemoButton } from '@/components/layout/try-demo-button'
import { SkipToMain } from '@/components/skip-to-main'
import { ThemeSwitch } from '@/components/theme-switch'

/** Ask the server once per login who this is: fresh name and role, or signed out. */
function useSessionCheck() {
  const { accessToken, user, setAuth, reset } = useAuthStore()
  const { t } = useLanguage()
  const checked = useRef('')
  useEffect(() => {
    if (!accessToken || checked.current === accessToken) return
    checked.current = accessToken
    getMe(accessToken)
      .then((fresh) => {
        if (useAuthStore.getState().accessToken === accessToken) {
          setAuth(fresh, accessToken)
        }
      })
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) {
          reset()
          toast.info(
            t(
              'Your sign in has ended. Please sign in again.',
              'Your login don expire. Abeg login again.'
            )
          )
        }
      })
  }, [accessToken, user, setAuth, reset, t])
}

export function AppShell() {
  const { t } = useLanguage()
  const { demo, user, role } = useSession()
  const tourOpen = useDemoStore((s) => s.enabled && s.tour.open)
  const { pathname } = useLocation()
  useSessionCheck()

  const [home, report, map, alerts, profile] = TABS
  const sideItems = [
    home,
    report,
    map,
    alerts,
    ...(role === 'observer' || role === 'admin' ? [CONFIRM_ITEM] : []),
    ...(role === 'admin' ? [ADMIN_ITEM] : []),
    HELP_ITEM,
    profile,
  ]
  // Pages that live inside Profile on a phone keep the Profile tab lit
  const activeTab =
    TABS.find((tab) => pathname.startsWith(tab.url))?.url ??
    (pathname.startsWith('/my-report') ? report.url : profile.url)

  return (
    <div className='lg:grid lg:grid-cols-[16.5rem_minmax(0,1fr)]'>
      <SkipToMain />

      {/* Laptop: side menu */}
      <aside className='sticky top-4 m-4 me-0 hidden h-[calc(100svh-2rem)] flex-col gap-6 overflow-y-auto rounded-4xl glass-bar p-4 lg:flex'>
        <BrandLink to='/home' />
        <nav aria-label={t('Main menu', 'Main menu')}>
          <ul className='space-y-1'>
            {sideItems.map((item) => (
              <li key={item.url}>
                <Link
                  to={item.url}
                  className='flex min-h-12 items-center gap-3 rounded-full border border-transparent px-4 font-medium text-muted-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring'
                  activeProps={{
                    className: 'glass-chip font-semibold !text-brand',
                  }}
                >
                  <item.icon aria-hidden className='size-5 shrink-0' />
                  {t(item.en, item.pcm)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className='mt-auto space-y-3 text-sm'>
          {user ? (
            <div className='rounded-3xl border glass bg-card p-4'>
              <p className='truncate font-semibold'>
                {user.full_name || user.email}
              </p>
              <p className='text-muted-foreground'>
                {t(ROLE_WORDS[user.role].en, ROLE_WORDS[user.role].pcm)}
              </p>
            </div>
          ) : (
            <Button asChild className='w-full'>
              <Link to='/sign-in'>{t('Sign in', 'Login')}</Link>
            </Button>
          )}
          <p className='text-muted-foreground'>
            <ApiStatus />
          </p>
        </div>
      </aside>

      <div className='min-w-0'>
        <header className='sticky top-0 z-40 space-y-2 px-2 pt-2 lg:px-8 lg:pt-4'>
          <div className='flex h-15 items-center justify-between gap-1 rounded-full glass-bar px-2 min-[380px]:ps-3 lg:ms-auto lg:w-fit lg:gap-2'>
            <span className='lg:hidden'>
              <BrandLink to='/home' />
            </span>
            <div
              data-tour-keeps-playing
              className='flex items-center gap-1.5 lg:gap-2'
            >
              <TryDemoButton />
              <LangToggle />
              <LangSwitch className='max-sm:hidden' />
              <ThemeSwitch className='max-[350px]:hidden' />
            </div>
          </div>
          {demo && <DemoBar />}
        </header>

        <main
          id='content'
          className={cn(
            '@container/content mx-auto max-w-6xl px-4 pt-5 pb-32 lg:px-8 lg:pb-12',
            tourOpen && 'pb-96 lg:pb-96'
          )}
        >
          <Outlet />
        </main>
      </div>

      {demo && <DemoTour />}

      {/* Phone: bottom bar */}
      <nav
        aria-label={t('Main menu', 'Main menu')}
        data-testid='bottom-nav'
        className='fixed inset-x-3 bottom-[calc(0.625rem+env(safe-area-inset-bottom))] z-40 mx-auto max-w-lg rounded-full glass-bar px-2 lg:hidden'
      >
        <ul className='grid grid-cols-5'>
          {TABS.map((tab) => {
            const active = tab.url === activeTab
            return (
              <li key={tab.url}>
                <Link
                  to={tab.url}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'flex h-17 flex-col items-center justify-center gap-0.5 rounded-full text-xs outline-none focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-inset',
                    active
                      ? 'font-bold text-brand'
                      : 'font-medium text-muted-foreground'
                  )}
                >
                  <span
                    className={cn(
                      'flex h-8 w-14 items-center justify-center rounded-full',
                      active && 'bg-primary text-primary-foreground'
                    )}
                  >
                    <tab.icon aria-hidden className='size-5' />
                  </span>
                  {t(tab.en, tab.pcm)}
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>
    </div>
  )
}
