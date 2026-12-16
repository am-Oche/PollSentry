import { CATEGORY_WORDS } from '@/data/labels'
import { distanceKm, isLiveAlert, type Place } from '@/data/map-filters'
import { REPORT_STATUS } from '@/data/report-status'
import type { IncidentSummary } from '@/lib/api'
import { timeAgo } from '@/lib/time-ago'
import { useLanguage } from '@/context/language-provider'
import { CategoryIcon } from '@/components/category-icon'
import { IncidentTag } from '@/components/status-badge'

interface IncidentRowProps {
  incident: IncidentSummary
  from?: Place
  onOpen: () => void
}

/** One problem in the Home list: where, what, when, and one tag */
export function IncidentRow({ incident, from, onOpen }: IncidentRowProps) {
  const { t } = useLanguage()
  const { category, confirmed_count: confirmed, status } = incident
  const km = from && distanceKm(from, incident)
  const facts = [
    t(CATEGORY_WORDS[category].en, CATEGORY_WORDS[category].pcm),
    km !== undefined && (km < 0.1 ? 'under 0.1 km' : `${km.toFixed(1)} km`),
    timeAgo(incident.last_reported_at, t),
  ].filter(Boolean)

  return (
    <li data-testid={isLiveAlert(incident) ? 'home-alert' : undefined}>
      <button
        type='button'
        data-testid='map-incident-card'
        onClick={onOpen}
        className='flex w-full press-row items-start gap-3 py-3 text-start outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-inset'
      >
        <CategoryIcon
          category={category}
          className='mt-0.5 size-5 shrink-0 text-muted-foreground'
        />
        <span className='min-w-0 flex-1'>
          <span className='block font-semibold'>
            {incident.polling_unit_name}
          </span>
          <span className='block text-sm text-muted-foreground'>
            {facts.join(' · ')}
          </span>
          {status === 'reported' && (
            <span className='block text-sm text-muted-foreground'>
              {t(
                'Waiting for a different observer',
                'Dey wait for another observer'
              )}
            </span>
          )}
          {confirmed > 0 && (
            <span className='block text-sm text-muted-foreground'>
              {status === 'alerted' &&
                `${t(REPORT_STATUS.alerted.en, REPORT_STATUS.alerted.pcm)} · `}
              {t(`Confirmed by ${confirmed}`, `${confirmed} don confirm am`)}
            </span>
          )}
          <span className='mt-1.5 block'>
            <IncidentTag incident={incident} />
          </span>
        </span>
      </button>
    </li>
  )
}
