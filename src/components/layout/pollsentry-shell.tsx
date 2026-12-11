import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Link, Outlet, useLocation } from '@tanstack/react-router'
import {
  FlaskConical,
  HelpCircle,
  Languages,
  LogIn,
  LogOut,
  RotateCcw,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { resetDemo } from '@/lib/api'
import { getCookie } from '@/lib/cookies'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth-store'
import { useDemoStore } from '@/stores/demo-store'
import { useLanguage } from '@/context/language-provider'
import { LayoutProvider } from '@/context/layout-provider'
import { AppSidebar } from '@/components/layout/app-sidebar'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { SkipToMain } from '@/components/skip-to-main'
import { ThemeSwitch } from '@/components/theme-switch'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar'

export function PollSentryShell({ children }: { children?: React.ReactNode }) {
  const { pathname } = useLocation()
  const defaultOpen = getCookie('sidebar_state') !== 'false'
  const { lang, setLang, t } = useLanguage()
  const { user, reset } = useAuthStore()
  const { enabled: demoEnabled, setEnabled: setDemoEnabled } = useDemoStore()
  const queryClient = useQueryClient()
  const [resetting, setResetting] = useState(false)

  async function handleToggleDemo() {
    const next = !demoEnabled
    setDemoEnabled(next)
    await queryClient.invalidateQueries()
    toast.success(
      next
        ? t(
            'Demo Mode ON — using seeded sample data only (no login needed).',
            'Demo Mode ON — na seeded sample data only (no login needed).'
          )
        : t(
            'Demo Mode OFF — switched back to live data.',
            'Demo Mode OFF — back to live data.'
          )
    )
  }

  async function handleResetDemo() {
    setResetting(true)
    try {
      await resetDemo()
      await queryClient.invalidateQueries()
      toast.success(
        t(
          'Demo data cleared and seeded examples restored.',
          'Demo data don clear and fresh sample data don restore.'
        )
      )
    } catch {
      toast.error(t('Could not reset demo data.', 'Demo reset no gree work.'))
    } finally {
      setResetting(false)
    }
  }

  if (pathname === '/sign-in' || pathname === '/sign-up') {
    return (
      <div className='min-h-svh bg-muted/30 p-4'>
        <div className='mx-auto flex max-w-md items-center justify-between pt-2'>
          <Button asChild variant='ghost' size='sm'>
            <Link to='/'>{t('← Back to PollSentry', '← Go back PollSentry')}</Link>
          </Button>
          <ThemeSwitch />
        </div>
        {children ?? <Outlet />}
      </div>
    )
  }

  return (
    <LayoutProvider>
      <SidebarProvider defaultOpen={defaultOpen}>
        <SkipToMain />
        <AppSidebar />
        <SidebarInset
          className={cn(
            '@container/content',
            'has-data-[layout=fixed]:h-svh',
            'peer-data-[variant=inset]:has-data-[layout=fixed]:h-[calc(100svh-(var(--spacing)*4))]'
          )}
        >
          <Header fixed className='border-b bg-background/95 backdrop-blur [&>div]:gap-2 [&>div]:px-3 sm:[&>div]:gap-4 sm:[&>div]:px-4'>
            <div className='flex min-w-0 flex-1 items-center justify-between gap-1.5 sm:gap-2'>
              <div className='flex shrink-0 items-center gap-2'>
                <span className='text-sm font-semibold tracking-tight sm:text-base'>
                  PollSentry
                </span>
                <Badge variant='outline' className='hidden text-xs md:inline-flex'>
                  Track 4 · AI4Elections 2026
                </Badge>
              </div>

              <div className='flex shrink-0 items-center gap-1 sm:gap-2'>
                <Button
                  asChild
                  size='sm'
                  variant='ghost'
                  className='hidden h-8 px-2 text-xs font-semibold sm:inline-flex'
                >
                  <Link to='/help'>
                    <HelpCircle className='size-3.5' />
                    <span>{t('Help', 'Help')}</span>
                  </Link>
                </Button>

                {/* Clear Demo Mode Toggle (no login needed) */}
                <Button
                  type='button'
                  size='sm'
                  variant={demoEnabled ? 'default' : 'outline'}
                  aria-pressed={demoEnabled}
                  data-testid='demo-mode-toggle'
                  onClick={handleToggleDemo}
                  className={cn(
                    'h-8 px-2 text-xs font-semibold sm:px-2.5',
                    demoEnabled &&
                      'bg-amber-500 text-slate-950 hover:bg-amber-400'
                  )}
                >
                  <FlaskConical className='size-3.5' />
                  <span>
                    {demoEnabled ? (
                      t('Demo ON', 'Demo ON')
                    ) : (
                      <>
                        Demo
                        <span className='hidden min-[420px]:inline'> Mode</span>
                      </>
                    )}
                  </span>
                </Button>

                {/* English + Pidgin UI Switcher ONLY */}
                <div
                  role='group'
                  aria-label={t('Language switcher', 'Change language')}
                  className='inline-flex items-center rounded-md border bg-muted p-0.5'
                >
                  <Button
                    type='button'
                    size='sm'
                    variant={lang === 'en' ? 'default' : 'ghost'}
                    className='h-7 px-1.5 text-xs sm:px-2'
                    onClick={() => setLang('en')}
                  >
                    <Languages className='me-1 hidden size-3.5 sm:inline' />
                    EN
                  </Button>
                  <Button
                    type='button'
                    size='sm'
                    variant={lang === 'pcm' ? 'default' : 'ghost'}
                    className='h-7 px-1.5 text-xs sm:px-2'
                    onClick={() => setLang('pcm')}
                  >
                    Pidgin
                  </Button>
                </div>

                {!demoEnabled &&
                  (user ? (
                    <div className='flex items-center gap-1.5'>
                      <Badge variant='secondary' className='hidden gap-1 text-xs sm:inline-flex'>
                        <UserCheck className='size-3' />
                        <span>{user.email}</span>
                        <span className='uppercase'>({user.role})</span>
                      </Badge>
                      <Button
                        type='button'
                        size='sm'
                        variant='outline'
                        className='h-8 px-2'
                        onClick={reset}
                        aria-label={t('Sign out', 'Comot')}
                      >
                        <LogOut className='size-4' />
                        <span className='hidden sm:inline'>
                          {t('Sign out', 'Comot')}
                        </span>
                      </Button>
                    </div>
                  ) : (
                    <div className='flex items-center gap-1.5'>
                      <Button asChild size='sm' className='h-8 px-2 sm:px-3'>
                        <Link to='/sign-in'>
                          <LogIn className='size-3.5' />
                          <span className='hidden sm:inline'>
                            {t('Sign in', 'Login')}
                          </span>
                        </Link>
                      </Button>
                      <Button
                        asChild
                        size='sm'
                        variant='outline'
                        className='hidden h-8 md:inline-flex'
                      >
                        <Link to='/sign-up'>
                          <UserPlus className='size-4' />
                          <span>{t('Sign up', 'Register')}</span>
                        </Link>
                      </Button>
                    </div>
                  ))}

                <ThemeSwitch />
              </div>
            </div>
          </Header>

          {demoEnabled && (
            <div
              role='status'
              aria-live='polite'
              data-testid='demo-mode-banner'
              className='border-b border-amber-500/40 bg-amber-100 px-3 py-2.5 text-amber-950 dark:bg-amber-950/60 dark:text-amber-100 sm:px-4'
            >
              <div className='mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2'>
                <div className='flex items-center gap-2 text-xs font-medium sm:text-sm'>
                  <Badge className='bg-amber-500 text-slate-950 hover:bg-amber-500'>
                    DEMO MODE
                  </Badge>
                  <span>
                    {t(
                      'Seeded sample data only — NOT real election data. No login required.',
                      'Na sample demo data only — NO be real election data. No login needed.'
                    )}
                  </span>
                </div>
                <div className='flex items-center gap-2'>
                  <Button
                    type='button'
                    size='sm'
                    variant='outline'
                    disabled={resetting}
                    data-testid='reset-demo-button'
                    onClick={handleResetDemo}
                    className='h-8 border-amber-600/40 bg-background/80 text-xs font-semibold hover:bg-background'
                  >
                    <RotateCcw className='size-3.5' />
                    {resetting
                      ? t('Resetting...', 'Dey reset...')
                      : t('Reset Demo', 'Reset Demo')}
                  </Button>
                  <Button
                    type='button'
                    size='sm'
                    variant='ghost'
                    onClick={handleToggleDemo}
                    className='h-8 px-2 text-xs'
                  >
                    <X className='size-3.5' />
                    {t('Exit', 'Comot')}
                  </Button>
                </div>
              </div>
            </div>
          )}

          <Main id='content'>{children ?? <Outlet />}</Main>
        </SidebarInset>
      </SidebarProvider>
    </LayoutProvider>
  )
}
