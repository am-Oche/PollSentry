import { useLanguage } from '@/context/language-provider'
import { useDemoControls } from '@/hooks/use-demo-controls'
import { useSession } from '@/hooks/use-session'
import { Button } from '@/components/ui/button'

/** In the top bar on every page. Gone only while the demo is already running. */
export function TryDemoButton() {
  const { t } = useLanguage()
  const { demo } = useSession()
  const { start } = useDemoControls()
  if (demo) return null
  return (
    <Button
      type='button'
      variant='outline'
      data-testid='top-demo-button'
      onClick={start}
      className='px-3'
    >
      {t('Try demo', 'Try demo')}
    </Button>
  )
}
