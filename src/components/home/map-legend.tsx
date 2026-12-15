import { PIN_LEGEND } from '@/data/danger'
import { Info } from 'lucide-react'
import { useLanguage } from '@/context/language-provider'
import { Button } from '@/components/ui/button'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'

/** What the pin colours mean, behind one button on the map */
export function MapLegend({ bottom }: { bottom: number }) {
  const { t } = useLanguage()
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          type='button'
          variant='outline'
          data-testid='map-legend'
          style={{ bottom }}
          className='absolute right-20 z-10 border-border px-3 shadow-float'
        >
          <Info className='size-5' />
          {t('Legend', 'Legend')}
        </Button>
      </PopoverTrigger>
      <PopoverContent align='end' side='top' className='space-y-3'>
        <p className='font-bold'>
          {t('What the pin colours mean', 'Wetin pin colour mean')}
        </p>
        <ul className='space-y-2 text-sm'>
          {PIN_LEGEND.map((item) => (
            <li key={item.en} className='flex items-center gap-3'>
              <span
                aria-hidden
                className='size-4 rounded-full border border-foreground/40'
                style={{ background: item.bg }}
              />
              {t(item.en, item.pcm)}
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  )
}
