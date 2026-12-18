import { cn } from '@/lib/utils'
import { useLanguage } from '@/context/language-provider'

/** Always beside "I saw it too": a count is not a confirmation */
export function WitnessNote({ className }: { className?: string }) {
  const { t } = useLanguage()
  return (
    <p
      data-testid='witness-note'
      className={cn('text-sm text-muted-foreground', className)}
    >
      {t(
        '“I saw it too” does not confirm the report. Only a different accredited observer can confirm.',
        '“I see am too” no dey confirm the report. Na only another accredited observer fit confirm.'
      )}
    </p>
  )
}
