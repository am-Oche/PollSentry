interface StageMarkProps {
  state: 'done' | 'now' | 'later'
  size?: number
  /** A number or small icon, until the step is done */
  children?: React.ReactNode
}

/** A round mark for one step. The words beside it always say the same. */
export function StageMark({ state, size = 32, children }: StageMarkProps) {
  return (
    <span
      aria-hidden
      data-state={state}
      className='ps-mark text-sm'
      style={{ width: size, height: size }}
    >
      <svg viewBox='0 0 32 32'>
        <circle className='ps-mark-ring' cx='16' cy='16' r='14.5' />
        <circle className='ps-mark-fill' cx='16' cy='16' r='16' />
        <path
          className='ps-mark-tick'
          d='M9.5 16.5l4.5 4.5L22.5 12'
          pathLength='1'
        />
      </svg>
      {children && <span className='ps-mark-in'>{children}</span>}
    </span>
  )
}
