import { useState } from 'react'
import type { Activity } from '@/data/activity'
import { CATEGORY_WORDS } from '@/data/labels'
import { BellRing, CheckCircle2, CircleDashed } from 'lucide-react'
import { formatReportCount } from '@/lib/api'
import { timeAgo } from '@/lib/time-ago'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/context/language-provider'

const ICON = {
  reported: CircleDashed,
  alert: BellRing,
  all_clear: CheckCircle2,
}

/** What happened, newest first. The same facts as the map, for people who read or listen. */
export function ActivityFeed({
  items,
  onOpen,
}: {
  items: Activity[]
  onOpen: (incidentKey: string) => void
}) {
  const { lang, t } = useLanguage()
  // Only a line that arrives while the person looks may move
  const [first] = useState(() => new Set(items.map((item) => item.id)))

  return (
    <ol data-testid='activity-feed' className='divide-y border-y'>
      {items.map(({ id, kind, at, incident }) => {
        const Icon = ICON[kind]
        const count = formatReportCount(incident.report_count, lang)
        const what = {
          reported: t(`Reported (${count})`, `Dem report am (${count})`),
          alert: t(
            'Alert sent after a different observer confirmed',
            'Alert don go after another observer confirm am'
          ),
          all_clear: t(
            'All-Clear sent. The problem is over.',
            'All-Clear don go. Wahala don finish.'
          ),
        }[kind]
        return (
          <li key={id} className={cn(!first.has(id) && 'ps-page')}>
            <button
              type='button'
              data-testid='activity-line'
              data-kind={kind}
              onClick={() => onOpen(incident.incident_key)}
              className='flex w-full press-row items-start gap-3 py-3 text-start outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-inset'
            >
              <Icon
                aria-hidden
                className={cn(
                  'mt-0.5 size-5 shrink-0',
                  {
                    reported: 'text-amber-text',
                    alert: 'text-river-text',
                    all_clear: 'text-brand',
                  }[kind]
                )}
              />
              <span className='min-w-0 flex-1'>
                <span className='block font-semibold'>{what}</span>
                <span className='block text-sm text-muted-foreground'>
                  {incident.polling_unit_name} ·{' '}
                  {t(
                    CATEGORY_WORDS[incident.category].en,
                    CATEGORY_WORDS[incident.category].pcm
                  )}
                </span>
                <time
                  dateTime={at}
                  className='block text-sm text-muted-foreground'
                >
                  {timeAgo(at, t)}
                </time>
              </span>
            </button>
          </li>
        )
      })}
    </ol>
  )
}
