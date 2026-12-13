import { createFileRoute, Link } from '@tanstack/react-router'
import { useLanguage } from '@/context/language-provider'
import { SignInForm } from '@/components/auth-forms'
import { AuthPage } from '@/components/layout/auth-page'

export const Route = createFileRoute('/sign-in')({
  component: SignInScreen,
})

function SignInScreen() {
  const { t } = useLanguage()
  return (
    <AuthPage
      title={t('Sign in', 'Login')}
      text={t(
        'Report a problem, or check reports from other people.',
        'Report wahala, or check report from other people.'
      )}
      form={(finish) => <SignInForm onDone={finish} />}
    >
      <p>
        {t('No account yet?', 'You never get account?')}{' '}
        <Link
          to='/sign-up'
          className='inline-flex min-h-12 items-center rounded-full px-2 font-semibold text-brand underline underline-offset-4'
        >
          {t('Create account', 'Open account')}
        </Link>
      </p>
    </AuthPage>
  )
}
