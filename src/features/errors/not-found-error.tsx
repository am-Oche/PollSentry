import { Link } from '@tanstack/react-router'
import { useLanguage } from '@/context/language-provider'
import { Button } from '@/components/ui/button'

export function NotFoundError() {
  const { t } = useLanguage()
  return (
    <div className='mx-auto max-w-xl py-12'>
      <h1 className='text-2xl font-bold'>
        {t('We cannot find this page', 'We no see this page')}
      </h1>
      <p className='mt-2 text-muted-foreground'>
        {t(
          'The link may be old, or typed wrong.',
          'The link fit don old, or dem type am wrong.'
        )}
      </p>
      <Button asChild size='lg' className='mt-6'>
        <Link to='/home'>{t('Go to Home', 'Go Home')}</Link>
      </Button>
    </div>
  )
}
