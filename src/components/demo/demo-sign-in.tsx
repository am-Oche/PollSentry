import { LogIn } from 'lucide-react'
import { useLanguage } from '@/context/language-provider'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

/**
 * A picture of signing in, for the guided demo. The boxes cannot be typed in by a
 * person, so nobody puts a real password here, and nothing is ever sent.
 */
export function DemoSignIn({ onDone }: { onDone: () => void }) {
  const { t } = useLanguage()
  return (
    <div
      data-testid='demo-sign-in'
      className='space-y-4 rounded-4xl border glass bg-card p-5'
    >
      <div>
        <h2 className='text-2xl font-bold'>{t('Sign in', 'Login')}</h2>
        <p className='text-sm text-muted-foreground'>
          {t(
            'Sample account. This is not a real login.',
            'Na sample account. E no be real login.'
          )}
        </p>
      </div>
      <div className='space-y-2'>
        <Label htmlFor='demo-email'>{t('Email', 'Email')}</Label>
        <Input id='demo-email' readOnly autoComplete='off' />
      </div>
      <div className='space-y-2'>
        <Label htmlFor='demo-password'>{t('Password', 'Password')}</Label>
        <Input
          id='demo-password'
          readOnly
          defaultValue='********'
          autoComplete='off'
        />
      </div>
      <Button
        type='button'
        size='lg'
        className='w-full'
        data-testid='demo-sign-in-button'
        onClick={onDone}
      >
        <LogIn />
        {t('Sign in', 'Login')}
      </Button>
    </div>
  )
}
