import { useLanguage } from '@/context/language-provider'
import { useDemoControls } from '@/hooks/use-demo-controls'
import { useSession } from '@/hooks/use-session'
import { Button } from '@/components/ui/button'

/** In the top bar. Gone in the demo, and on a phone after signing in: it is in More. */
export function TryDemoButton() {
  const { t } = useLanguage()
  const { demo, user } = useSession()
  const { start } = useDemoControls()
  if (demo) return null
  return (
    <Button
      type='button'
      variant='outline'
      data-testid='top-demo-button'
      onClick={start}
      className={user ? 'px-3 max-lg:hidden' : 'px-3'}
    >
      {t('Try demo', 'Try demo')}
    </Button>
  )
}
