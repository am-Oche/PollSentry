import { cn } from '@/lib/utils'

interface NoticeBoxProps extends React.ComponentProps<'div'> {
  /** error: it failed. careful: read this before going on. plain: good to know. */
  tone?: 'error' | 'careful' | 'plain'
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
          careful: 'border-sun bg-sun-soft',
          plain: 'border-input',
        }[tone],
        className
      )}
      {...props}
    />
  )
}
