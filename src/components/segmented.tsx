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
  return (
    <div
      role='group'
      aria-label={label}
      className={cn(
        'grid auto-cols-fr grid-flow-col divide-x divide-input rounded-lg border border-input bg-card',
        className
      )}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type='button'
          data-testid={testId && `${testId}-${option.value}`}
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            'min-h-12 min-w-0 px-1 text-sm outline-none first:rounded-s-[7px] last:rounded-e-[7px] focus-visible:z-10 focus-visible:ring-[3px] focus-visible:ring-ring',
            value === option.value
              ? 'bg-secondary font-semibold text-secondary-foreground shadow-[inset_0_0_0_2px_var(--primary)]'
              : 'hover:bg-accent'
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}
