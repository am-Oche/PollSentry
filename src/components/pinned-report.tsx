import { CATEGORY_WORDS } from '@/data/labels'
import { useDemoStore } from '@/stores/demo-store'
import type { ProblemCategory } from '@/lib/api'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/context/language-provider'
import { CategoryIcon } from '@/components/category-icon'

interface PinnedReportProps extends React.ComponentProps<'div'> {
  category: ProblemCategory
  /** The polling unit, when it is already known */
  unit?: string
  /** A time or a Change button, on the right */
  children?: React.ReactNode
}

/** What this is about. It stays under the top bar while the person answers. */
export function PinnedReport({
  category,
  unit,
  children,
  className,
  ...props
}: PinnedReportProps) {
  const { t } = useLanguage()
  // The guide card needs the room on a phone
  const guided = useDemoStore((s) => s.enabled && s.tour.open)
  const words = t(CATEGORY_WORDS[category].en, CATEGORY_WORDS[category].pcm)
  return (
    <div
      data-testid='pinned-report'
      className={cn(
        'z-10 flex min-h-12 items-center gap-3 rounded-lg bg-slate-soft px-3 py-1.5 text-sm text-foreground',
        !guided && 'sticky top-(--header)',
        className
      )}
      {...props}
    >
      <CategoryIcon
        category={category}
        className='size-5 shrink-0 text-slate-text'
      />
      <p className='min-w-0 flex-1 leading-snug'>
        <span className='block font-semibold'>{words}</span>
        {unit && <span className='block truncate'>{unit}</span>}
      </p>
      {children}
    </div>
  )
}
