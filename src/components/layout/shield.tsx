/** The PollSentry mark: a shield, and the tick a second person puts in it */
export function Shield(props: React.ComponentProps<'svg'>) {
  return (
    <svg viewBox='0 0 32 32' aria-hidden {...props}>
      <path
        fill='currentColor'
        d='M16 1.5 28 6v9.2c0 7.2-4.9 12.6-12 15.3C8.9 27.8 4 22.4 4 15.2V6z'
      />
      <path
        fill='none'
        stroke='var(--sun)'
        strokeWidth='3.2'
        strokeLinecap='round'
        strokeLinejoin='round'
        d='m10.5 16 4 4 7.5-8'
      />
    </svg>
  )
}
