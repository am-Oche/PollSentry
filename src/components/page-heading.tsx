interface PageHeadingProps {
  title: string
  /** One line that adds something the title does not say */
  children?: React.ReactNode
  /** Search, filter or an action. Always on the right on a laptop. */
  aside?: React.ReactNode
}

/** The same start for every page: title left, controls right */
export function PageHeading({ title, children, aside }: PageHeadingProps) {
  return (
    <header className='flex flex-wrap items-end justify-between gap-x-6 gap-y-4'>
      <div className='min-w-0'>
        <h1 className='text-[1.75rem] text-display font-bold text-balance lg:text-[2.25rem]'>
          {title}
        </h1>
        {children && (
          <p className='mt-2 max-w-[65ch] text-muted-foreground'>{children}</p>
        )}
      </div>
      {aside}
    </header>
  )
}
