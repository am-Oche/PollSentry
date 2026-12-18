import { clock } from '@/lib/time-ago'
import { useLanguage } from '@/context/language-provider'

interface MapClockProps {
  at: number
  stale: boolean
  demo: boolean
  bottom: number
}

/** On the map: how fresh it is. In the demo it says the pins are samples. */
export function MapClock({ at, stale, demo, bottom }: MapClockProps) {
  const { t } = useLanguage()
  if (!at) return null
  return (
    <p
      data-testid='map-clock'
      data-stale={stale}
      // The colour is here because `floating` brings its own
      style={{ bottom, ...(stale && { background: 'var(--amber-soft)' }) }}
      className='absolute left-4 z-10 flex min-h-12 flex-col justify-center rounded-lg px-3 text-xs floating'
    >
      <span className='font-semibold'>
        {demo
          ? t('Sample data', 'Sample data')
          : stale
            ? t('Old, from', 'Old one, from')
            : t('Updated', 'Updated')}
      </span>
      <span className='tabular-nums'>{clock(at)}</span>
    </p>
  )
}
