import { cn } from '@/lib/utils'

interface NoticeBoxProps extends React.ComponentProps<'div'> {
  /**
   * error: it failed. careful: read this before going on. plain: good to know.
   * danger: how to stay safe.
   */
  tone?: 'error' | 'careful' | 'plain' | 'danger'
}

/** A message with a thick line on the left. The words carry the meaning. */
export function NoticeBox({
  tone = 'plain',
  className,
  ...props
}: NoticeBoxProps) {
  return (
    <div
      role={tone === 'error' ? 'alert' : undefined}
      className={cn(
        'border-s-4 py-2 ps-4 pe-2',
        {
          error: 'border-destructive text-destructive',
          careful: 'border-amber bg-amber-soft',
          plain: 'border-river bg-river-soft',
          danger: 'border-clay bg-clay-soft',
        }[tone],
        className
      )}
      {...props}
    />
  )
}
