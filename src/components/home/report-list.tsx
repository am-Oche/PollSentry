import { Link } from '@tanstack/react-router'
import {
  isLiveAlert,
  matchesFilter,
  NEARBY_KM,
  type MapFilter,
  type Place,
} from '@/data/map-filters'
import type { IncidentSummary, PollingUnit } from '@/lib/api'
import { useLanguage } from '@/context/language-provider'
import { useSession } from '@/hooks/use-session'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { AllGoodCard } from '@/components/all-good'
import { IncidentRow } from '@/components/home/incident-row'
import { LoadProblem } from '@/components/load-problem'

interface ReportListProps {
  state: 'loading' | 'failed' | 'ready'
  /** Every report, sorted */
  all: IncidentSummary[]
  /** The ones the chosen chip lets through */
  shown: IncidentSummary[]
  filter: MapFilter
  from?: Place
  units: PollingUnit[]
  onOpen: (id: string) => void
  onShowAll: () => void
  onRetry: () => void
  error: unknown
}

/** What is in the Home sheet when no pin is chosen */
export function ReportList({
  state,
  all,
  shown,
  filter,
  from,
  units,
  onOpen,
  onShowAll,
  onRetry,
  error,
}: ReportListProps) {
  const { t } = useLanguage()
  const { demo, role, token } = useSession()
  const near = from ? all.filter((i) => matchesFilter(i, 'nearby', from)) : all
  const live = near.filter(isLiveAlert).length
  const nearWords = from ? t(' near you', ' near you') : ''

  function headline(): string {
    if (state === 'loading') {
      return t('Loading reports...', 'Dey load reports...')
    }
    if (state === 'failed') {
      return t('We cannot load the reports', 'We no fit load the reports')
    }
    if (live) {
      return `${live} confirmed ${live === 1 ? 'alert' : 'alerts'}${nearWords}`
    }
    return from
      ? t('No confirmed alert near you', 'No confirmed alert near you')
      : t('No confirmed alert now', 'No confirmed alert now')
  }

  return (
    <div className='space-y-4'>
      <div data-testid='home-summary' aria-live='polite'>
        <h2 className='text-lg leading-snug font-bold'>{headline()}</h2>
        {state === 'ready' && (
          <p className='text-sm text-muted-foreground'>
            {near.length === 1
              ? t('1 problem reported', 'Dem report 1 wahala')
              : t(
                  `${near.length} problems reported`,
                  `Dem report ${near.length} wahala`
                )}
            {from && t(` within ${NEARBY_KM} km`, ` inside ${NEARBY_KM} km`)}
          </p>
        )}
      </div>

      {state === 'loading' && (
        <div
          aria-hidden
          data-testid='home-loading'
          className='divide-y border-y'
        >
          {[1, 2, 3].map((n) => (
            <div key={n} className='space-y-2 py-4'>
              <Skeleton className='h-4 w-3/5' />
              <Skeleton className='h-4 w-2/5' />
            </div>
          ))}
        </div>
      )}

      {state === 'failed' && <LoadProblem error={error} onRetry={onRetry} />}

      {state === 'ready' && !shown.length && (
        <div data-testid='home-empty' className='space-y-3 border-t pt-4'>
          <p>
            {filter === 'all'
              ? t(
                  'No report yet. That does not mean every place is safe.',
                  'No report yet. E no mean say everywhere safe.'
                )
              : filter === 'nearby'
                ? t(
                    'No report near here yet. That does not mean the area is safe.',
                    'No report near here yet. E no mean say the area safe.'
                  )
                : t('Nothing in this list now.', 'Nothing dey this list now.')}
          </p>
          {filter !== 'all' ? (
            <Button type='button' variant='outline' onClick={onShowAll}>
              {t('Show all', 'Show all')}
            </Button>
          ) : (
            role !== 'admin' && (
              <Button asChild variant='outline'>
                <Link to='/report'>
                  {t('Report a problem', 'Report wahala')}
                </Link>
              </Button>
            )
          )}
        </div>
      )}

      {shown.length > 0 && (
        <ul className='divide-y border-y'>
          {shown.map((inc) => (
            <IncidentRow
              key={inc.incident_key}
              incident={inc}
              from={from}
              onOpen={() => onOpen(inc.incident_key)}
            />
          ))}
        </ul>
      )}
      <p className='text-sm text-muted-foreground'>
        {t(
          'One person alone can never send an alert. A different observer must confirm first.',
          'One person alone no fit send alert. Another observer must confirm first.'
        )}
      </p>

      {role !== 'admin' && (
        <AllGoodCard
          key={demo ? 'demo' : 'real'}
          units={units}
          token={token}
          demo={demo}
        />
      )}
    </div>
  )
}
