import { cn } from '@/lib/utils'

interface SegmentedProps<T extends string> {
  label: string
  options: { value: T; label: string }[]
  value: T | null
  onChange: (value: T) => void
  /** Test ids become `${testId}-${value}` */
  testId?: string
  className?: string
}

/** One of a few. The chosen one is bold with a thick edge, so it never relies on colour. */
export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
  testId,
  className,
}: SegmentedProps<T>) {
  const at = options.findIndex((option) => option.value === value)
  return (
    <div
      role='group'
      aria-label={label}
      className={cn(
        'relative grid auto-cols-fr grid-flow-col rounded-lg border border-input bg-card',
        className
      )}
    >
      {at >= 0 && (
        <span
          aria-hidden
          className='absolute inset-y-0 start-0 rounded-[7px] border-2 border-primary bg-secondary transition-[translate] duration-(--t-standard) ease-in-out'
          style={{
            width: `${100 / options.length}%`,
            translate: `${at * 100}%`,
          }}
        />
      )}
      {options.map((option) => (
        <button
          key={option.value}
          type='button'
          data-testid={testId && `${testId}-${option.value}`}
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            'relative min-h-12 min-w-0 rounded-[7px] px-1 text-sm transition-colors outline-none focus-visible:z-10 focus-visible:ring-[3px] focus-visible:ring-ring',
            value === option.value
              ? 'font-semibold text-secondary-foreground'
              : 'hover:bg-accent'
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}
