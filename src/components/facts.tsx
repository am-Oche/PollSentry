import { cn } from '@/lib/utils'

interface Fact {
  name: string
  value: React.ReactNode
  testId?: string
}

/** Names on the left, facts on the right, a thin line between rows */
export function Facts({
  items,
  className,
  ...props
}: {
  items: (Fact | false | null | undefined)[]
} & React.ComponentProps<'dl'>) {
  return (
    <dl
      className={cn('divide-y divide-foreground/10 text-sm', className)}
      {...props}
    >
      {items.map(
        (item) =>
          item && (
            <div
              key={item.name}
              className='grid grid-cols-[8rem_minmax(0,1fr)] gap-4 py-3'
            >
              <dt className='text-muted-foreground'>{item.name}</dt>
              <dd data-testid={item.testId} className='break-words'>
                {item.value}
              </dd>
            </div>
          )
      )}
    </dl>
  )
}
