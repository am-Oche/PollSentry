import { Link, Outlet } from '@tanstack/react-router'
import { useLanguage } from '@/context/language-provider'
import { useSession } from '@/hooks/use-session'
import { Button } from '@/components/ui/button'
import { ApiStatus } from '@/components/layout/api-status'
import { BrandLink } from '@/components/layout/brand-link'
import { LangSwitch, LangToggle } from '@/components/layout/lang-switch'
import { TryDemoButton } from '@/components/layout/try-demo-button'
import { SkipToMain } from '@/components/skip-to-main'
import { ThemeSwitch } from '@/components/theme-switch'

/** Public website pages: landing, sign in, sign up. No app tabs here. */
export function SiteShell() {
  const { t } = useLanguage()
  const { user } = useSession()
  return (
    <>
      <SkipToMain />
      <header className='sticky top-0 z-40 px-2 pt-2 sm:px-4 sm:pt-3'>
        <div className='mx-auto flex h-15 max-w-6xl items-center justify-between gap-1 rounded-full glass-bar px-2 min-[380px]:ps-3'>
          <BrandLink />
          <div className='flex shrink-0 items-center gap-1.5 sm:gap-2'>
            <TryDemoButton />
            <LangToggle />
            <LangSwitch className='max-sm:hidden' />
            <ThemeSwitch className='max-[350px]:hidden' />
            {user ? (
              <Button asChild className='max-sm:hidden'>
                <Link to='/home'>{t('Open app', 'Open app')}</Link>
              </Button>
            ) : (
              <>
                <Button asChild variant='ghost' className='max-sm:hidden'>
                  <Link to='/sign-in'>{t('Sign in', 'Login')}</Link>
                </Button>
                <Button asChild className='max-sm:hidden'>
                  <Link to='/sign-up'>{t('Sign up', 'Register')}</Link>
                </Button>
              </>
            )}
          </div>
        </div>
      </header>
      <main id='content' className='px-4'>
        <Outlet />
      </main>
      <footer className='mt-16 px-2 pb-3 sm:px-4'>
        <div className='mx-auto flex max-w-6xl flex-col gap-2 rounded-4xl glass-bar px-5 py-5 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between'>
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
