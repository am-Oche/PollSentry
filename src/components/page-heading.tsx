interface PageHeadingProps {
  title: string
  children?: React.ReactNode
  aside?: React.ReactNode
}

export function PageHeading({ title, children, aside }: PageHeadingProps) {
  return (
    <header className='flex flex-wrap items-end justify-between gap-4'>
      <div className='min-w-0'>
        <h1 className='text-3xl text-display font-bold text-balance sm:text-4xl'>
          {title}
        </h1>
        {children && (
          <p className='mt-1 max-w-[60ch] text-muted-foreground'>{children}</p>
        )}
      </div>
      {aside}
    </header>
  )
}
