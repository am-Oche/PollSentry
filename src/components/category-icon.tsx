import { CATEGORY_WORDS } from '@/data/labels'
import {
  CircleQuestionMark,
  Clock,
  createLucideIcon,
  FileWarning,
  HandCoins,
  HandFist,
  School,
  type LucideIcon,
} from 'lucide-react'
import type { ProblemCategory } from '@/lib/api'
import { cn } from '@/lib/utils'

// Our own drawing: the ready-made ballot box has a tick on it, which looks like "fine"
const BallotBox = createLucideIcon('ballot-box', [
  ['path', { d: 'M8 11V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v7', key: 'paper' }],
  ['path', { d: 'M10.5 6.5h3', key: 'line' }],
  [
    'path',
    {
      d: 'M5.5 8 3 12.5V20a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1v-7.5L18.5 8',
      key: 'box',
    },
  ],
  ['path', { d: 'M3 12.5h18', key: 'lid' }],
])

/** One picture per problem: the same on the picker, the map pins and every card. */
const CATEGORY_ICONS: Record<ProblemCategory, LucideIcon> = {
  violence_intimidation: HandFist,
  missing_materials: BallotBox,
  vote_buying: HandCoins,
  late_start: Clock,
  fake_inec_notice: FileWarning,
  other: CircleQuestionMark,
}

export function CategoryIcon({
  category,
  ...props
}: { category: ProblemCategory } & React.ComponentProps<LucideIcon>) {
  const Icon = CATEGORY_ICONS[category]
  return <Icon aria-hidden data-category={category} {...props} />
}

/** The picture on a round glass chip, for cards. The words always stand beside it. */
export function CategoryChip({
  category,
  className,
}: {
  category: ProblemCategory
  className?: string
}) {
  return (
    <span
      className={cn(
        'flex size-12 shrink-0 items-center justify-center rounded-full text-brand glass-chip',
        className
      )}
    >
      <CategoryIcon category={category} className='size-6' />
    </span>
  )
}

/** Hidden copies that the Leaflet map clones into its pins */
export function PinPictures({ ref }: { ref: React.Ref<HTMLDivElement> }) {
  return (
    <div ref={ref} hidden>
      <School data-category='place' />
      {(Object.keys(CATEGORY_WORDS) as ProblemCategory[]).map((category) => (
        <CategoryIcon key={category} category={category} />
      ))}
    </div>
  )
}
