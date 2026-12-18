import { type ErrorComponentProps } from '@tanstack/react-router'
import { useLanguage } from '@/context/language-provider'
import { Button } from '@/components/ui/button'
import { LoadProblem } from '@/components/load-problem'

/** A page broke while it opened. Answers already typed on this phone are kept. */
export function GeneralError({ error, reset }: ErrorComponentProps) {
  const { t } = useLanguage()
  return (
    <main className='mx-auto max-w-xl space-y-6 px-4 py-12'>
      <h1 className='text-2xl font-bold'>
        {t('This page did not open', 'This page no open')}
      </h1>
      <LoadProblem error={error} onRetry={reset} />
      <Button asChild variant='ghost' className='-ms-3 px-3'>
        <a href='/home'>{t('Go to Home', 'Go Home')}</a>
      </Button>
    </main>
  )
}
