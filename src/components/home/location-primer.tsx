import { LocateFixed } from 'lucide-react'
import { useLanguage } from '@/context/language-provider'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog'

/** Says why before the phone itself asks. "Not now" leaves everything working. */
export function LocationPrimer({
  open,
  onOpenChange,
  onAllow,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onAllow: () => void
}) {
  const { t } = useLanguage()
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-testid='location-primer' className='text-center'>
        <LocateFixed aria-hidden className='mx-auto size-6 text-brand' />
        <DialogTitle className='mx-auto'>
          {t('Show reports near you?', 'Make we show reports near you?')}
        </DialogTitle>
        <DialogDescription className='text-base'>
          {t(
            'Your phone will ask for your location. It stays on this phone. Nobody else sees it.',
            'Your phone go ask for your location. E go stay for this phone. Nobody else go see am.'
          )}
        </DialogDescription>
        <Button type='button' size='lg' onClick={onAllow}>
          {t('Allow', 'Allow')}
        </Button>
        <Button
          type='button'
          size='lg'
          variant='ghost'
          onClick={() => onOpenChange(false)}
        >
          {t('Not now', 'Not now')}
        </Button>
      </DialogContent>
    </Dialog>
  )
}
