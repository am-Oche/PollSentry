import { useNavigate } from '@tanstack/react-router'
import { useAuthStore } from '@/stores/auth-store'
import { useDemoStore } from '@/stores/demo-store'
import { useLanguage } from '@/context/language-provider'
import { useDemoControls } from '@/hooks/use-demo-controls'
import { Button } from '@/components/ui/button'
import { PageHeading } from '@/components/page-heading'

interface AuthPageProps {
  title: string
  text: string
  form: (finish: () => void) => React.ReactNode
  /** After signing up, ask for the polling unit when it was skipped */
  askUnit?: boolean
  /** The link to the other page */
  children: React.ReactNode
}

/** Shared frame for the sign in and sign up pages: one column, one action */
export function AuthPage({
  title,
  text,
  form,
  askUnit = false,
  children,
}: AuthPageProps) {
  const navigate = useNavigate()
  const demo = useDemoControls()
  const { t } = useLanguage()

  function finish() {
    // A real login always leaves sample data behind
    useDemoStore.getState().setEnabled(false)
    // A new person with no polling unit yet: that is the first question
    const known = useAuthStore.getState().user?.polling_unit_code
    void navigate({
      to: '/home',
      search: askUnit && !known ? { find: true } : {},
    })
  }

  return (
    <div className='mx-auto w-full max-w-md space-y-6 py-8 sm:py-12'>
      <PageHeading title={title}>{text}</PageHeading>
      {form(finish)}
      <div>
        {children}
        <Button
          type='button'
          variant='ghost'
          onClick={demo.start}
          className='-ms-2 px-2 text-brand underline underline-offset-4'
        >
          {t('Try the demo, no account', 'Try demo, no need account')}
        </Button>
      </div>
    </div>
  )
}
