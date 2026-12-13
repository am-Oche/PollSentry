import { useNavigate } from '@tanstack/react-router'
import { FlaskConical } from 'lucide-react'
import { useDemoStore } from '@/stores/demo-store'
import { useLanguage } from '@/context/language-provider'
import { useDemoControls } from '@/hooks/use-demo-controls'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'

interface AuthPageProps {
  title: string
  text: string
  form: (finish: () => void) => React.ReactNode
  /** The link to the other page */
  children: React.ReactNode
}

/** Shared frame for the sign in and sign up pages */
export function AuthPage({ title, text, form, children }: AuthPageProps) {
  const navigate = useNavigate()
  const demo = useDemoControls()
  const { t } = useLanguage()

  function finish() {
    // A real login always leaves sample data behind
    useDemoStore.getState().setEnabled(false)
    void navigate({ to: '/home' })
  }

  return (
    <div className='mx-auto w-full max-w-md space-y-5 py-8 sm:py-12'>
      <header>
        <h1 className='text-3xl text-display font-bold'>{title}</h1>
        <p className='mt-1 text-muted-foreground'>{text}</p>
      </header>
      <Card>
        <CardContent>{form(finish)}</CardContent>
      </Card>
      <div className='space-y-2 text-center'>
        {children}
        <Button type='button' variant='outline' onClick={demo.start}>
          <FlaskConical />
          {t('Try the demo, no account', 'Try demo, no need account')}
        </Button>
      </div>
    </div>
  )
}
