interface StepBarProps {
  at: number
  total: number
}

/** How far along. The words "Step 2 of 4" always stand beside it. */
export function StepBar({ at, total }: StepBarProps) {
  return (
    <div aria-hidden className='grid auto-cols-fr grid-flow-col gap-1'>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className='h-1 bg-border'>
          <span
            className='ps-grow block h-full bg-primary'
            style={{ '--grow-x': i <= at ? 1 : 0 } as React.CSSProperties}
          />
        </span>
      ))}
    </div>
  )
}
