import { cn } from '@/lib/utils'

interface PillPickerProps<T extends string> {
  label: string
  options: { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
  /** Test ids become `${testId}-${value}` */
  testId?: string
  className?: string
}

/** One-of-many pills. The chosen one is solid, so it never relies on colour. */
export function PillPicker<T extends string>({
  label,
  options,
  value,
  onChange,
  testId,
  className,
}: PillPickerProps<T>) {
  return (
    <div
      role='group'
      aria-label={label}
      className={cn('flex flex-wrap gap-2', className)}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type='button'
          data-testid={testId && `${testId}-${option.value}`}
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            'min-h-12 rounded-full border px-4 text-sm font-semibold transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring',
            value === option.value
              ? 'border-primary bg-primary text-primary-foreground'
              : 'border-input bg-card hover:bg-accent'
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}
