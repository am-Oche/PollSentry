import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import type { Activity } from '@/data/activity'
import {
  isLiveAlert,
  MAP_FILTERS,
  matchesFilter,
  NEARBY_KM,
  type MapFilter,
  type Place,
} from '@/data/map-filters'
import { History, List } from 'lucide-react'
import type { IncidentSummary, PollingUnit } from '@/lib/api'
import { useLanguage } from '@/context/language-provider'
import { useSession } from '@/hooks/use-session'
import { Button } from '@/components/ui/button'
import { AllGoodCard } from '@/components/all-good'
import { ActivityFeed } from '@/components/home/activity-feed'
import { IncidentRow } from '@/components/home/incident-row'
import { LoadingRows, LoadProblem, StaleNote } from '@/components/load-problem'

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
  activity: Activity[]
  /** When the newest try failed: what is shown comes from this time */
  staleAt?: number
  busy: boolean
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
  activity,
  staleAt,
  busy,
}: ReportListProps) {
  const { t } = useLanguage()
  const { demo, role, token } = useSession()
  const [view, setView] = useState<'places' | 'latest'>('places')
  const latest = view === 'latest' && activity.length > 0
  const filterName = MAP_FILTERS.find((item) => item.value === filter)!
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
      <div className='flex items-start justify-between gap-2'>
        <div data-testid='home-summary' aria-live='polite' className='min-w-0'>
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
        {state === 'ready' && activity.length > 0 && (
          <Button
            type='button'
            variant='ghost'
            data-testid='home-view'
            className='-me-3 -mt-2 px-3 text-brand'
            onClick={() => setView(latest ? 'places' : 'latest')}
          >
            {latest ? <List /> : <History />}
            {latest ? t('Places', 'Places') : t('Latest', 'Latest')}
          </Button>
        )}
      </div>

      {staleAt !== undefined && (
        <StaleNote error={error} at={staleAt} busy={busy} onRetry={onRetry} />
      )}

      {state === 'loading' && <LoadingRows />}

      {state === 'failed' && (
        <LoadProblem error={error} busy={busy} onRetry={onRetry} />
      )}

      {latest && (
        <section className='ps-fade'>
          <h3 className='mb-2 font-semibold'>
            {t('Latest on the map', 'Latest for the map')}
          </h3>
          <ActivityFeed items={activity} onOpen={onOpen} />
        </section>
      )}

      {!latest && state === 'ready' && !shown.length && (
        <div
          data-testid='home-empty'
          data-filter={filter}
          className='space-y-3 border-t pt-4'
        >
          <p>
            {
              {
                all: t(
                  'No report yet. That does not mean every place is safe.',
                  'No report yet. E no mean say everywhere safe.'
                ),
                nearby: t(
                  'No report near here yet. That does not mean the area is safe.',
                  'No report near here yet. E no mean say the area safe.'
                ),
                confirmed: t(
                  'No confirmed report is waiting for its alert now.',
                  'No report wey don confirm dey wait for alert now.'
                ),
                alerts: t(
                  'No alert is on now. Unconfirmed reports may still be on the map.',
                  'No alert dey on now. Report wey never confirm fit still dey the map.'
                ),
                all_clear: t(
                  'No All-Clear yet. An observer sends it when a problem ends.',
                  'No All-Clear yet. Observer go send am when wahala finish.'
                ),
              }[filter]
            }
          </p>
          {filter !== 'all' && all.length > 0 && (
            <p className='text-sm text-muted-foreground'>
              {t(
                `The filter “${filterName.en}” hides ${all.length} on the map.`,
                `Filter “${filterName.pcm}” dey hide ${all.length} for the map.`
              )}
            </p>
          )}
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

      {!latest && shown.length > 0 && (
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
