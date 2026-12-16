import { DANGER_TINT } from '@/data/danger'
import type { DangerLevel } from '@/lib/api'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/context/language-provider'
import { Badge } from '@/components/ui/badge'

// How many bars to draw for each word. The word itself always comes from the API.
const BARS: Record<DangerLevel, number> = {
  Unconfirmed: 0,
  Low: 1,
  Medium: 2,
  High: 3,
  Critical: 4,
}

export function DangerBadge({
  level,
  wordOnly = false,
  ...props
}: {
  level: DangerLevel
  /** In a column that is already called Danger */
  wordOnly?: boolean
} & React.ComponentProps<'span'>) {
  const { t } = useLanguage()
  const { bg, fg } = DANGER_TINT[level]
  return (
    <Badge
      variant='outline'
      className={
        level === 'Unconfirmed' ? 'border-input' : 'border-transparent'
      }
      style={{ backgroundColor: bg, color: fg }}
      {...props}
    >
      <span aria-hidden className='flex items-end gap-0.5'>
        {[1, 2, 3, 4].map((bar) => (
          <span
            key={bar}
            style={{ height: 3 + bar * 2 }}
            className={cn(
              'w-1 rounded-xs bg-current',
              bar > BARS[level] && 'opacity-30'
            )}
          />
        ))}
      </span>
      {!wordOnly && `${t('Danger', 'Danger')}: `}
      {level}
    </Badge>
  )
}
