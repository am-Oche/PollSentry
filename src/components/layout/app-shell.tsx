import { useEffect, useLayoutEffect, useRef } from 'react'
import { Link, Outlet, useLocation } from '@tanstack/react-router'
import { ROLE_WORDS } from '@/data/labels'
import { ChevronDown, MapPin } from 'lucide-react'
import { toast } from 'sonner'
import { useAuthStore } from '@/stores/auth-store'
import { useDemoStore } from '@/stores/demo-store'
import { ApiError, getMe } from '@/lib/api'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/context/language-provider'
import { useMyUnit } from '@/hooks/use-my-unit'
import { useNavCounts } from '@/hooks/use-nav-counts'
import { useSession } from '@/hooks/use-session'
import { Button } from '@/components/ui/button'
import { DemoBar } from '@/components/demo/demo-bar'
import { DemoTour } from '@/components/demo/demo-tour'
import { AlertArrival } from '@/components/layout/alert-arrival'
import { ApiStatus } from '@/components/layout/api-status'
import { BrandLink } from '@/components/layout/brand-link'
import { LangToggle } from '@/components/layout/lang-switch'
import {
  activePhoneTab,
  phoneTabs,
  REPORT_ITEM,
  sideItems,
  type NavItem,
} from '@/components/layout/nav-items'
import { OfflineStrip } from '@/components/layout/offline-strip'
import { TryDemoButton } from '@/components/layout/try-demo-button'
import { SkipToMain } from '@/components/skip-to-main'
import { ThemeSwitch } from '@/components/theme-switch'

/** Tells the page how tall the top bar is now, so a pinned line can stand under it */
function useHeaderHeight() {
  const ref = useRef<HTMLElement | null>(null)
  useLayoutEffect(() => {
    const header = ref.current
    if (!header) return
    const root = document.documentElement
    const observer = new ResizeObserver(() =>
      root.style.setProperty('--header', `${header.offsetHeight}px`)
    )
    observer.observe(header)
    return () => {
      observer.disconnect()
      root.style.removeProperty('--header')
    }
  }, [])
  return ref
}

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

/** A number on a menu item. Hidden at zero, never more than "9+". */
function CountBadge({
  count,
  className,
}: {
  count: number
  className?: string
}) {
  if (!count) return null
  return (
    <span
      aria-hidden
      data-testid='nav-count'
      className={cn(
        'flex h-5 min-w-5 items-center justify-center rounded-full bg-foreground px-1 text-xs leading-none font-semibold text-background',
        className
      )}
    >
      {count > 9 ? '9+' : count}
    </span>
  )
}

/** Top bar: whose polling unit this is. Opens the polling unit list. */
function UnitLink() {
  const { t } = useLanguage()
  const myUnit = useMyUnit()
  const { demo } = useSession()
  return (
    <Link
      to='/home'
      search={{ find: true }}
      data-testid='unit-pill'
      className='inline-flex h-12 min-w-12 items-center justify-center gap-1 rounded-lg px-1 text-sm text-muted-foreground outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring lg:max-w-56 lg:px-2'
    >
      <MapPin aria-hidden className='size-4 shrink-0' />
      {/* A guest also has the Try demo button here, so a small phone has no room */}
      <span
        className={cn(
          'truncate lg:max-xl:sr-only',
          !myUnit && !demo && 'max-sm:sr-only'
        )}
      >
        {myUnit?.name ?? t('Find unit', 'Find unit')}
      </span>
      <ChevronDown aria-hidden className='size-4 shrink-0 max-sm:hidden' />
    </Link>
  )
}

export function AppShell() {
  const { t } = useLanguage()
  const { demo, user, role } = useSession()
  const tourOpen = useDemoStore((s) => s.enabled && s.tour.open)
  const { pathname } = useLocation()
  const counts = useNavCounts()
  useSessionCheck()
  const headerRef = useHeaderHeight()

  const tabs = phoneTabs(role)
  const activeTab = activePhoneTab(pathname, role)
  /** Which of the five places is lit. REPORT is a button, so it has no light. */
  const tabAt = tabs.findIndex(({ url }) => url === activeTab)
  const slot = tabAt < 2 ? tabAt : tabAt + 1
  /** Laptop: people who work through a queue get a side menu, voters a top bar */
  const worksHere = role === 'observer' || role === 'admin'
  /** The map fills the screen and does its own scrolling */
  const isMap = pathname === '/home'
  /** One task at a time: the report has its own bar with Back and Next there */
  const isReporting = pathname === '/report' && role !== 'admin'

  const countFor = (url: NavItem['url']) =>
    url === '/alerts' ? counts.alerts : url === '/confirm' ? counts.confirm : 0
  /** The words a screen reader adds for the number */
  const countWords = (url: NavItem['url']) => {
    const count = countFor(url)
    if (!count) return undefined
    return url === '/alerts'
      ? t(`Alerts, ${count} new`, `Alerts, ${count} new`)
      : t(`Confirm, ${count} waiting`, `Confirm, ${count} dey wait`)
  }

  const phoneTab = (tab: NavItem) => {
    const active = tab.url === activeTab
    return (
      <li key={tab.url} className='relative min-w-0'>
        <Link
          to={tab.url}
          aria-label={countWords(tab.url)}
          aria-current={active ? 'page' : undefined}
          className={cn(
            'flex h-14 press flex-col items-center justify-center gap-0.5 rounded-full text-xs whitespace-nowrap outline-none focus-visible:ring-[3px] focus-visible:ring-ring',
            active ? 'font-semibold text-brand' : 'text-muted-foreground'
          )}
        >
          <span className='relative flex h-7 items-center justify-center'>
            <tab.icon
              aria-hidden
              // Drawn again when the number changes, so the bell swings once
              key={tab.url === '/alerts' ? countFor(tab.url) : undefined}
              className={cn(
                'size-6',
                tab.url === '/alerts' && countFor(tab.url) > 0 && 'ps-ring'
              )}
              strokeWidth={active ? 2.5 : 2}
            />
            <CountBadge
              count={countFor(tab.url)}
              className='absolute -top-1 left-4'
            />
          </span>
          {t(tab.en, tab.pcm)}
        </Link>
      </li>
    )
  }

  const reportButton = (
    <Button asChild variant='report' className={cn(worksHere && 'w-full')}>
      <Link to='/report' data-testid='home-report'>
        <REPORT_ITEM.icon className='size-5' />
        {t('Report a problem', 'Report wahala')}
      </Link>
    </Button>
  )

  return (
    <div
      className={cn(worksHere && 'lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]')}
    >
      <SkipToMain />

      {/* Laptop, observer and team: side menu, quieter than the work beside it */}
      {worksHere && (
        <aside className='sticky top-0 hidden h-svh flex-col gap-4 overflow-y-auto border-e bg-sidebar p-4 lg:flex'>
          <BrandLink to='/home' />
          {role !== 'admin' && reportButton}
          <nav aria-label={t('Main menu', 'Main menu')}>
            <ul className='space-y-1'>
              {sideItems(role).map((item) => (
                <li key={item.url}>
                  <Link
                    to={item.url}
                    aria-label={countWords(item.url)}
                    className='flex min-h-11 press-row items-center gap-3 rounded-lg px-3 text-sm text-muted-foreground outline-none hover:bg-border/50 hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring'
                    activeProps={{
                      className:
                        'bg-sidebar-accent font-semibold !text-sidebar-accent-foreground',
                    }}
                  >
                    <item.icon aria-hidden className='size-5 shrink-0' />
                    {t(item.en, item.pcm)}
                    <CountBadge
                      count={countFor(item.url)}
                      className='ms-auto'
                    />
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div className='mt-auto space-y-2 border-t pt-4 text-sm'>
            <div
              data-tour-keeps-playing
              className='-ms-2 flex items-center justify-between'
            >
              <LangToggle />
              <ThemeSwitch />
            </div>
            <p className='truncate font-semibold'>
              {user?.full_name || user?.email}
            </p>
            {role && (
              <p className='font-semibold text-plum-text'>
                {t(ROLE_WORDS[role].en, ROLE_WORDS[role].pcm)}
              </p>
            )}
            <p className='text-muted-foreground'>
              <ApiStatus />
            </p>
          </div>
        </aside>
      )}

      <div className={cn('min-w-0', isMap && 'lg:flex lg:h-svh lg:flex-col')}>
        <header
          ref={headerRef}
          data-testid='app-header'
          className={cn(
            'sticky top-0 z-40 bg-popover',
            worksHere ? 'max-lg:border-b' : 'border-b'
          )}
        >
          <div
            className={cn(
              'flex h-14 items-center justify-between gap-2 px-4 lg:h-16',
              worksHere && 'lg:hidden',
              !isMap && 'mx-auto max-w-[70rem]'
            )}
          >
            <BrandLink to='/home' />
            {!worksHere && (
              <nav
                aria-label={t('Main menu', 'Main menu')}
                className='ms-4 me-auto hidden self-stretch lg:block'
              >
                <ul className='flex h-full gap-1'>
                  {sideItems(role).map((item) => (
                    <li key={item.url} className='flex'>
                      <Link
                        to={item.url}
                        aria-label={countWords(item.url)}
                        className='flex items-center gap-2 border-y-2 border-transparent px-3 text-sm whitespace-nowrap text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-inset'
                        activeProps={{
                          className:
                            '!border-b-primary font-semibold !text-brand',
                        }}
                      >
                        {t(item.en, item.pcm)}
                        <CountBadge count={countFor(item.url)} />
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            )}
            <div className='flex min-w-0 items-center gap-1 lg:gap-2'>
              <UnitLink />
              <div
                data-tour-keeps-playing
                className='-me-2 flex shrink-0 items-center gap-1 lg:me-0'
              >
                <LangToggle />
                <ThemeSwitch className='max-lg:hidden' />
                <TryDemoButton />
              </div>
              {!isReporting && (
                <span className='max-lg:hidden'>{reportButton}</span>
              )}
            </div>
          </div>
          {demo && <DemoBar />}
          <OfflineStrip />
          <AlertArrival />
        </header>

        <main
          id='content'
          className={cn(
            isMap
              ? 'lg:min-h-0 lg:flex-1'
              : '@container/content mx-auto px-4 pt-6 pb-32 lg:pb-12',
            !isMap && (worksHere ? 'max-w-[90rem] lg:px-8' : 'max-w-[70rem]'),
            !isMap && tourOpen && 'pb-96 lg:pb-96'
          )}
        >
          {/* Map and report hold fixed bars: those pages only fade, they never move */}
          <div
            key={pathname}
            className={cn(
              isMap || isReporting ? 'ps-fade' : 'ps-page',
              isMap && 'lg:h-full'
            )}
          >
            <Outlet />
          </div>
        </main>
      </div>

      {demo && <DemoTour />}

      {/* Phone: the page ends behind the floating menu, no words show under it */}
      {!isReporting && (
        <div
          aria-hidden
          className={cn(
            'fixed inset-x-0 bottom-0 z-35 h-[calc(2.5rem+env(safe-area-inset-bottom))] lg:hidden',
            isMap || tourOpen ? 'bg-popover' : 'bg-background'
          )}
        />
      )}
      {/* Phone: bottom bar */}
      <nav
        aria-label={t('Main menu', 'Main menu')}
        data-testid='bottom-nav'
        className={cn(
          'fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-40 mx-auto max-w-lg rounded-full p-1 floating lg:hidden',
          isReporting && 'hidden'
        )}
      >
        <ul className='relative grid grid-cols-5'>
          {/* Slides to the page you are on. The words and the bold icon say it too. */}
          <li
            role='presentation'
            data-testid='nav-indicator'
            className={cn(
              'absolute inset-y-0 start-0 w-1/5 rounded-full bg-secondary transition-[translate,opacity] duration-(--t-standard) ease-in-out',
              slot < 0 && 'opacity-0'
            )}
            style={{ translate: `${Math.max(slot, 0) * 100}%` }}
          />
          {tabs.slice(0, 2).map(phoneTab)}
          <li className='relative min-w-0'>
            <Link
              to='/report'
              data-testid='home-report'
              aria-current={activeTab === '/report' ? 'page' : undefined}
              className='flex h-14 press flex-col items-center justify-center gap-0.5 rounded-full text-xs font-semibold outline-none focus-visible:ring-[3px] focus-visible:ring-ring'
            >
              {/* Stands a little above the bar. Every page keeps room for it. */}
              <span className='-mt-8 flex size-15 items-center justify-center rounded-full border-4 border-popover bg-sun text-sun-foreground'>
                <REPORT_ITEM.icon aria-hidden className='size-6' />
              </span>
              {t('Report', 'Report')}
            </Link>
          </li>
          {tabs.slice(2).map(phoneTab)}
        </ul>
      </nav>
    </div>
  )
}
