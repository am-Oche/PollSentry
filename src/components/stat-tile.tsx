import { cn } from '@/lib/utils'

interface StatTileProps {
  label: string
  /** Shows a dash until the number is known */
  value: number | undefined
  note?: string
  className?: string
}

export function StatTile({ label, value, note, className }: StatTileProps) {
  return (
    <div className={cn('rounded-3xl border glass bg-card p-4', className)}>
      <p className='text-sm text-muted-foreground'>{label}</p>
      <p className='text-4xl text-display font-bold tabular-nums'>
        {value ?? '—'}
      </p>
      {note && <p className='text-xs text-muted-foreground'>{note}</p>}
    </div>
  )
}
