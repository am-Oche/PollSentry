import { Link, Outlet, useLocation } from '@tanstack/react-router'
import { Languages, LogIn, LogOut, UserCheck, UserPlus } from 'lucide-react'
import { getCookie } from '@/lib/cookies'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth-store'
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
          <Header fixed className='border-b bg-background/95 backdrop-blur'>
            <div className='flex flex-1 items-center justify-between gap-2'>
              <div className='flex items-center gap-2'>
                <span className='font-semibold tracking-tight sm:text-base'>
                  PollSentry
                </span>
                <Badge variant='outline' className='hidden text-xs sm:inline-flex'>
                  Track 4 · AI4Elections 2026
                </Badge>
              </div>

              <div className='flex items-center gap-2'>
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
                    className='h-7 px-2 text-xs'
                    onClick={() => setLang('en')}
                  >
                    <Languages className='me-1 size-3.5' />
                    EN
                  </Button>
                  <Button
                    type='button'
                    size='sm'
                    variant={lang === 'pcm' ? 'default' : 'ghost'}
                    className='h-7 px-2 text-xs'
                    onClick={() => setLang('pcm')}
                  >
                    Pidgin
                  </Button>
                </div>

                {user ? (
                  <div className='flex items-center gap-1.5'>
                    <Badge variant='secondary' className='gap-1 text-xs'>
                      <UserCheck className='size-3' />
                      <span className='hidden sm:inline'>{user.email}</span>
                      <span className='uppercase'>({user.role})</span>
                    </Badge>
                    <Button
                      type='button'
                      size='sm'
                      variant='outline'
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
                    <Button asChild size='sm'>
                      <Link to='/sign-in'>
                        <LogIn className='size-4' />
                        <span>{t('Sign in', 'Login')}</span>
                      </Link>
                    </Button>
                    <Button
                      asChild
                      size='sm'
                      variant='outline'
                      className='hidden sm:inline-flex'
                    >
                      <Link to='/sign-up'>
                        <UserPlus className='size-4' />
                        <span>{t('Sign up', 'Register')}</span>
                      </Link>
                    </Button>
                  </div>
                )}

                <ThemeSwitch />
              </div>
            </div>
          </Header>

          <Main id='content'>{children ?? <Outlet />}</Main>
        </SidebarInset>
      </SidebarProvider>
    </LayoutProvider>
  )
}
