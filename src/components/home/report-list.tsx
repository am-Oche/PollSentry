import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import type { Activity } from '@/data/activity'
import {
  distanceKm,
  farWords,
  isLiveAlert,
  isUnsafe,
  MAP_FILTERS,
  matchesFilter,
  NEARBY_KM,
  type MapFilter,
  type Place,
} from '@/data/map-filters'
import { ChevronRight, History, List, MapPin } from 'lucide-react'
import type { IncidentSummary, PollingUnit } from '@/lib/api'
import { useLanguage } from '@/context/language-provider'
import type { PlaceProblem } from '@/hooks/use-live-place'
import { useMyUnit } from '@/hooks/use-my-unit'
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
  here?: Place
  placeProblem?: PlaceProblem
  onOpen: (id: string) => void
  onOpenUnit: (unit: PollingUnit) => void
  onShowAll: () => void
  onRetry: () => void
  error: unknown
  activity: Activity[]
  /** When the newest try failed: what is shown comes from this time */
  staleAt?: number
  busy: boolean
}

/** The person's own polling unit, always in the same place, with what is confirmed there */
function MyUnitRow({
  incidents,
  here,
  onOpen,
}: {
  incidents?: IncidentSummary[]
  here?: Place
  onOpen: (unit: PollingUnit) => void
}) {
  const { t } = useLanguage()
  const unit = useMyUnit()
  const look =
    'flex w-full press-row items-center gap-3 rounded-xl px-4 py-3 text-start outline-none focus-visible:ring-[3px] focus-visible:ring-ring'
  if (!unit) {
    return (
      <Link
        to='/home'
        search={{ find: true }}
        data-testid='my-unit-row'
        className={`${look} bg-surface-muted`}
      >
        <MapPin aria-hidden className='size-6 shrink-0 text-slate-text' />
        <span className='min-w-0 flex-1'>
          <span className='block font-semibold'>
            {t('Choose my polling unit', 'Choose my polling unit')}
          </span>
          <span className='block text-sm text-muted-foreground'>
            {t(
              'Then you see what is confirmed there, and the way.',
              'Then you go see wetin don confirm there, and the way.'
            )}
          </span>
        </span>
        <ChevronRight aria-hidden className='size-5 shrink-0' />
      </Link>
    )
  }
  const on = (incidents ?? []).filter(
    (inc) =>
      inc.polling_unit_code === unit.code &&
      inc.confirmed_count > 0 &&
      !inc.has_all_clear
  )
  const unsafe = on.some(isUnsafe)
  return (
    <button
      type='button'
      data-testid='my-unit-row'
      data-unsafe={unsafe}
      onClick={() => onOpen(unit)}
      className={`${look} ${unsafe ? 'bg-clay-soft' : on.length ? 'bg-amber-soft' : 'bg-secondary'}`}
    >
      <MapPin
        aria-hidden
        className={`size-6 shrink-0 ${unsafe ? 'text-clay-text' : on.length ? 'text-amber-text' : 'text-brand'}`}
      />
      <span className='min-w-0 flex-1'>
        <span className='block text-sm'>
          {t('My polling unit', 'My polling unit')}
        </span>
        <span className='block leading-snug font-bold'>{unit.name}</span>
        {incidents && (
          <span className='block text-sm'>
            {unsafe
              ? t(
                  'Confirmed problem. Keep your distance.',
                  'Confirmed wahala. No go near there.'
                )
              : on.length
                ? t('Confirmed problem now', 'Confirmed wahala dey now')
                : t('No confirmed problem now', 'No confirmed wahala now')}
            {here && !unsafe && ` · ${farWords(distanceKm(here, unit))}`}
          </span>
        )}
      </span>
      <ChevronRight aria-hidden className='size-5 shrink-0' />
    </button>
  )
}

/** What is in the Home sheet when no pin is chosen */
export function ReportList({
  state,
  all,
  shown,
  filter,
  from,
  units,
  here,
  placeProblem,
  onOpen,
  onOpenUnit,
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
          <h2 className='text-xl leading-tight font-bold'>{headline()}</h2>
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

      {placeProblem && (
        <p role='status' className='rounded-lg bg-amber-soft p-3 text-sm'>
          {t(
            'Your phone did not share its location. The map still works.',
            'Your phone no share location. The map still dey work.'
          )}
        </p>
      )}

      {role !== 'admin' && (
        <MyUnitRow
          incidents={state === 'ready' ? all : undefined}
          here={here}
          onOpen={onOpenUnit}
        />
      )}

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
