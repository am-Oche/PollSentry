import { Link, Outlet, useLocation } from '@tanstack/react-router'
import { useLanguage } from '@/context/language-provider'
import { useSession } from '@/hooks/use-session'
import { Button } from '@/components/ui/button'
import { ApiStatus } from '@/components/layout/api-status'
import { BrandLink } from '@/components/layout/brand-link'
import { LangToggle } from '@/components/layout/lang-switch'
import { OfflineStrip } from '@/components/layout/offline-strip'
import { TryDemoButton } from '@/components/layout/try-demo-button'
import { SkipToMain } from '@/components/skip-to-main'
import { ThemeSwitch } from '@/components/theme-switch'

/** Public website pages: landing, sign in, sign up. No app tabs here. */
export function SiteShell() {
  const { t } = useLanguage()
  const { user } = useSession()
  const { pathname } = useLocation()
  return (
    <>
      <SkipToMain />
      <header className='sticky top-0 z-40 border-b bg-popover'>
        <div className='mx-auto flex h-14 max-w-[70rem] items-center justify-between gap-2 px-4 lg:h-16'>
          <BrandLink />
          <div className='flex shrink-0 items-center gap-1 sm:gap-2'>
            <LangToggle />
            <ThemeSwitch className='max-sm:hidden' />
            {user ? (
              <Button asChild variant='outline' className='max-sm:hidden'>
                <Link to='/home'>{t('Open app', 'Open app')}</Link>
              </Button>
            ) : (
              <>
                <Button asChild variant='ghost' className='max-sm:hidden'>
                  <Link to='/sign-in'>{t('Sign in', 'Login')}</Link>
                </Button>
                <Button asChild variant='ghost' className='max-sm:hidden'>
                  <Link to='/sign-up'>{t('Sign up', 'Register')}</Link>
                </Button>
              </>
            )}
            <TryDemoButton />
          </div>
        </div>
        <OfflineStrip />
      </header>
      <main id='content' className='mx-auto max-w-[70rem] px-4'>
        <div key={pathname} className='ps-page'>
          <Outlet />
        </div>
      </main>
      <footer className='mt-12 border-t'>
        <div className='mx-auto flex max-w-[70rem] flex-col gap-2 px-4 py-6 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between'>
          <p>
            {t(
              'PollSentry is not INEC and does not send reports to INEC.',
              'PollSentry no be INEC, and e no dey send report go INEC.'
            )}
          </p>
          <ApiStatus />
        </div>
      </footer>
    </>
  )
}
