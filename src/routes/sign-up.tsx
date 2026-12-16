import { createFileRoute, Link } from '@tanstack/react-router'
import { useLanguage } from '@/context/language-provider'
import { SignUpForm } from '@/components/auth-forms'
import { AuthPage } from '@/components/layout/auth-page'

export const Route = createFileRoute('/sign-up')({
  component: SignUpScreen,
})

function SignUpScreen() {
  const { t } = useLanguage()
  return (
    <AuthPage
      askUnit
      title={t('Create account', 'Open account')}
      text={t(
        'Free. You need it only to report or to confirm.',
        'E free. You need am only to report or confirm.'
      )}
      form={(finish) => <SignUpForm onDone={finish} />}
    >
      <p>
        {t('Already have an account?', 'You don get account before?')}{' '}
        <Link
          to='/sign-in'
          className='inline-flex min-h-12 items-center rounded-full px-2 font-semibold text-brand underline underline-offset-4'
        >
          {t('Sign in', 'Login')}
        </Link>
      </p>
    </AuthPage>
  )
}
