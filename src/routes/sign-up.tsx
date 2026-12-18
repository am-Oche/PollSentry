import { createFileRoute, Link } from '@tanstack/react-router'
import { useLanguage } from '@/context/language-provider'
import { SignUpFlow } from '@/components/sign-up-flow'

export const Route = createFileRoute('/sign-up')({
  component: SignUpScreen,
})

function SignUpScreen() {
  const { t } = useLanguage()
  return (
    <SignUpFlow>
      <p>
        {t('Already have an account?', 'You don get account before?')}{' '}
        <Link
          to='/sign-in'
          className='inline-flex min-h-12 items-center rounded-lg px-2 font-semibold text-brand underline underline-offset-4'
        >
          {t('Sign in', 'Login')}
        </Link>
      </p>
    </SignUpFlow>
  )
}
