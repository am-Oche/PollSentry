import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { buildActivity } from '@/data/activity'
import {
  ALL_GOOD,
  pinLook,
  pinPriority,
  pinPulse,
  pinState,
  PLAIN_PIN,
} from '@/data/danger'
import { CATEGORY_WORDS } from '@/data/labels'
import {
  distanceKm,
  farWords,
  isUnsafe,
  MAP_FILTERS,
  matchesFilter,
  sortIncidents,
  type MapFilter,
  type Place,
} from '@/data/map-filters'
import { REPORT_STATUS } from '@/data/report-status'
import { sheetHeights, type SheetStop } from '@/data/sheet-stops'
import { Check, LocateFixed, Search } from 'lucide-react'
import { useDemoStore } from '@/stores/demo-store'
import {
  formatReportCount,
  getIncidents,
  getPollingUnits,
  type IncidentSummary,
} from '@/lib/api'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/context/language-provider'
import { useIsPhone } from '@/hooks/use-is-phone'
import { useLivePlace } from '@/hooks/use-live-place'
import { useMyUnit } from '@/hooks/use-my-unit'
import { usePublicAlerts } from '@/hooks/use-nav-counts'
import { REFRESH_MS, useNow } from '@/hooks/use-now'
import { useSession } from '@/hooks/use-session'
import { Button } from '@/components/ui/button'
import { FilterPanel } from '@/components/filter-panel'
import { LocationPrimer } from '@/components/home/location-primer'
import { MapClock } from '@/components/home/map-clock'
import { MapLegend } from '@/components/home/map-legend'
import { PlaceDetail } from '@/components/home/place-detail'
import { ReportList } from '@/components/home/report-list'
import { UnitFinder } from '@/components/home/unit-finder'
import {
  LeafletMap,
  type MapFocus,
  type MapPin,
} from '@/components/leaflet-map'
import { MapSheet } from '@/components/map-sheet'

interface HomeSearch {
  find?: true
  /** Open the place of this report, for example from an alert */
  report?: string
  /** Open this polling unit, for example right after it was saved */
  unit?: string
}

export const Route = createFileRoute('/home')({
  validateSearch: (search: Record<string, unknown>): HomeSearch => ({
    ...(search.find === true && { find: true }),
    ...(typeof search.report === 'string' && { report: search.report }),
    ...(typeof search.unit === 'string' && { unit: search.unit }),
  }),
  component: HomeScreen,
})

const unitPinId = (code: string) => `unit:${code}`
const CONTROLS_HEIGHT = 48
/** The chosen pin with its word, plus a little air */
const PIN_ROOM = 96

/** Pixels the bars take from the map. Measured, because the bars change height. */
function useRoom(isPhone: boolean) {
  const rootRef = useRef<HTMLDivElement | null>(null)
  const guideStep = useDemoStore((s) =>
    s.enabled && s.tour.open ? s.tour.step : -1
  )
  const [room, setRoom] = useState({
    height: 700,
    header: 64,
    guide: 0,
    foot: 88,
  })

  useLayoutEffect(() => {
    const root = rootRef.current
    if (!root || !isPhone) return
    const header = document.querySelector('[data-testid=app-header]')
    const card =
      guideStep < 0 ? null : document.querySelector('[data-testid=demo-tour]')
    const menu = document.querySelector('[data-testid=bottom-nav]')
    const measure = () => {
      // The menu floats over the map and the sheet
      const foot = menu
        ? Math.round(window.innerHeight - menu.getBoundingClientRect().top) + 12
        : 0
      setRoom({
        height: root.clientHeight - foot,
        foot,
        header: Math.round(header?.getBoundingClientRect().bottom ?? 0),
        guide: Math.round(card?.getBoundingClientRect().bottom ?? 0),
      })
    }
    const observer = new ResizeObserver(measure)
    for (const el of [root, header, card, menu]) if (el) observer.observe(el)
    measure()
    return () => observer.disconnect()
  }, [isPhone, guideStep])

  return { rootRef, room }
}

function HomeScreen() {
  const { lang, t } = useLanguage()
  const { demo, token } = useSession()
  const { find, report, unit: unitInLink } = Route.useSearch()
  useNow()
  const navigate = Route.useNavigate()
  const isPhone = useIsPhone()
  const myUnit = useMyUnit()
  const { rootRef, room } = useRoom(isPhone)
  const headingRef = useRef<HTMLHeadingElement | null>(null)

  const [filter, setFilter] = useState<MapFilter>('all')
  const [chosenId, setSelectedId] = useState<string | null>(null)
  const [stops, setStops] = useState<
    Record<'list' | 'detail' | 'find', SheetStop>
  >({ list: 'peek', detail: 'half', find: 'full' })
  const live = useLivePlace()
  const here = live.place
  const [filterOpen, setFilterOpen] = useState(false)
  const [primerOpen, setPrimerOpen] = useState(false)
  const [focus, setFocus] = useState<MapFocus>()
  const from: Place | undefined = here ?? myUnit

  const incidentsQuery = useQuery({
    queryKey: ['incidents', 'all', 'all', demo, Boolean(token)],
    queryFn: () => getIncidents(undefined, token),
    refetchInterval: REFRESH_MS,
  })
  const unitsQuery = useQuery({
    queryKey: ['polling-units-map-presence', demo],
    queryFn: () => getPollingUnits(),
  })
  const alertsQuery = usePublicAlerts()

  const all = useMemo(
    () => sortIncidents(incidentsQuery.data?.items ?? [], from),
    [incidentsQuery.data, from]
  )
  const shown = useMemo(
    () => all.filter((inc) => matchesFilter(inc, filter, from)),
    [all, filter, from]
  )
  const units = useMemo(() => unitsQuery.data?.items ?? [], [unitsQuery.data])

  const linked = report
    ? shown.find((inc) => inc.report_ids.includes(report))
    : undefined
  const selectedId =
    chosenId ??
    linked?.incident_key ??
    (unitInLink ? unitPinId(unitInLink) : null)
  const selected = shown.find((inc) => inc.incident_key === selectedId)
  const selectedUnit = units.find((unit) =>
    selected
      ? unit.code === selected.polling_unit_code
      : unitPinId(unit.code) === selectedId
  )
  const alertFor = (inc: IncidentSummary, allClear: boolean) =>
    alertsQuery.data?.items.find(
      (alert) =>
        inc.report_ids.includes(alert.report_id) &&
        (alert.alert_type === 'all_clear') === allClear
    )
  const activity = useMemo(
    () => buildActivity(all, alertsQuery.data?.items ?? []),
    [all, alertsQuery.data]
  )

  const pins = useMemo<MapPin[]>(
    () => [
      ...shown.map((inc) => ({
        id: inc.incident_key,
        latitude: inc.latitude,
        longitude: inc.longitude,
        category: inc.category,
        count: inc.report_count,
        unit: inc.polling_unit_code,
        word: inc.has_all_clear ? 'All-Clear' : inc.danger_level,
        label: `${inc.polling_unit_name}. ${t(CATEGORY_WORDS[inc.category].en, CATEGORY_WORDS[inc.category].pcm)}. ${formatReportCount(inc.report_count, lang)}. Danger: ${inc.danger_level}. ${t(REPORT_STATUS[inc.status].en, REPORT_STATUS[inc.status].pcm)}`,
        ...pinLook(inc),
        pulse: pinPulse(inc),
        state: pinState(inc),
        priority: pinPriority(inc),
      })),
      ...units
        .filter(
          (unit) =>
            (filter === 'all' && unit.all_good?.total) ||
            unitPinId(unit.code) === selectedId
        )
        .map((unit): MapPin => {
          const place = {
            id: unitPinId(unit.code),
            latitude: unit.latitude,
            longitude: unit.longitude,
          }
          const good = unit.all_good?.total
          return good
            ? {
                ...place,
                mark: String(good),
                word: 'All good',
                label: `${unit.name}. All good here: ${good}`,
                ...ALL_GOOD,
              }
            : {
                ...place,
                category: 'place',
                word:
                  unit.code === myUnit?.code
                    ? t('My polling unit', 'My polling unit')
                    : t('Polling unit', 'Polling unit'),
                label: unit.name,
                ...PLAIN_PIN,
              }
        }),
    ],
    [shown, units, filter, selectedId, myUnit, lang, t]
  )

  function closeFinder() {
    if (find || report || unitInLink)
      void navigate({ search: {}, replace: true })
  }

  function close() {
    setSelectedId(null)
    if (report || unitInLink) void navigate({ search: {}, replace: true })
  }

  function open(id: string) {
    setSelectedId(id)
    setStops((old) => ({ ...old, detail: 'half' }))
    closeFinder()
    requestAnimationFrame(() =>
      headingRef.current?.focus({ preventScroll: true })
    )
  }

  function choose(next: MapFilter) {
    if (next === 'nearby' && !from) {
      setPrimerOpen(true)
      return
    }
    setSelectedId(null)
    setFilter(next)
    closeFinder()
  }

  /** Is a confirmed, serious problem still on at this polling unit? */
  const unsafeAt = (code?: string) =>
    all.some((inc) => inc.polling_unit_code === code && isUnsafe(inc))
  // Only ever to the person's own polling unit, and never into danger
  const guideTo =
    here &&
    !selected &&
    selectedUnit &&
    selectedUnit.code === myUnit?.code &&
    !unsafeAt(selectedUnit.code)
      ? selectedUnit
      : undefined

  /** Only after the person said yes to our own question */
  function locate() {
    setPrimerOpen(false)
    live.start(({ latitude, longitude }) => {
      // Asked from my own unit: keep it open, the line shows the way
      if (selectedUnit && !selected) return
      setFilter('nearby')
      setFocus({ latitude, longitude, at: Date.now() })
    })
  }

  // How much of the map is free, and how tall the sheet may be
  const controlsTop = room.header + 8
  const top = Math.max(controlsTop + CONTROLS_HEIGHT, room.guide)
  const mode = find ? 'find' : selected || selectedUnit ? 'detail' : 'list'
  const heights = sheetHeights(
    room.height,
    mode === 'detail'
      ? room.height - top - PIN_ROOM
      : room.height - Math.max(room.header, room.guide) - 8
  )
  const stop = stops[mode]
  // A full list hides the map anyway: do not push the map around for it
  const bottom =
    heights[mode !== 'detail' && stop === 'full' ? 'half' : stop] + room.foot
  const cover = useMemo(
    () => (isPhone ? { top, bottom } : { top: 0, bottom: 0 }),
    [isPhone, top, bottom]
  )

  /** The newest try failed, but an older answer is still on the screen */
  const stale = incidentsQuery.isError && Boolean(incidentsQuery.data)

  const filterName = MAP_FILTERS.find((item) => item.value === filter)!
  const controls = (
    <div className='flex gap-2'>
      <Button
        asChild
        variant='outline'
        className='min-w-0 flex-1 justify-start px-3 font-normal text-muted-foreground max-lg:border-border max-lg:shadow-float'
      >
        <Link to='/home' search={{ find: true }}>
          <Search className='size-5' />
          <span className='truncate'>
            {t('Find a polling unit', 'Find polling unit')}
          </span>
        </Link>
      </Button>
      <FilterPanel
        open={filterOpen}
        onOpenChange={setFilterOpen}
        title={t('Show on the map', 'Show for map')}
        label={
          filter === 'all'
            ? t('Filter', 'Filter')
            : t(filterName.en, filterName.pcm)
        }
        active={filter !== 'all'}
        className='max-lg:border-border max-lg:shadow-float'
      >
        <ul className='divide-y'>
          {MAP_FILTERS.map((item) => {
            const on = filter === item.value
            // No number when we do not know a place to measure from
            const count =
              incidentsQuery.isSuccess && (item.value !== 'nearby' || from)
                ? all.filter((i) => matchesFilter(i, item.value, from)).length
                : null
            return (
              <li key={item.value}>
                <button
                  type='button'
                  aria-pressed={on}
                  data-testid={`filter-${item.value}`}
                  onClick={() => {
                    setFilterOpen(false)
                    choose(item.value)
                  }}
                  className={cn(
                    'flex min-h-12 w-full press-row items-center gap-3 rounded-lg px-2 text-start outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring',
                    on && 'font-semibold text-brand'
                  )}
                >
                  <Check
                    aria-hidden
                    className={cn('size-5', !on && 'invisible')}
                  />
                  <span className='flex-1'>{t(item.en, item.pcm)}</span>
                  {count !== null && (
                    <span className='text-muted-foreground tabular-nums'>
                      {count}
                    </span>
                  )}
                </button>
              </li>
            )
          })}
        </ul>
      </FilterPanel>
    </div>
  )

  const content =
    mode === 'find' ? (
      <UnitFinder
        units={units}
        incidents={all}
        loaded={unitsQuery.isSuccess}
        onClose={closeFinder}
        onPick={(unit) => {
          setFilter('all')
          open(unitPinId(unit.code))
        }}
      />
    ) : mode === 'detail' ? (
      <PlaceDetail
        incident={selected}
        unit={selectedUnit}
        alert={selected && alertFor(selected, false)}
        allClear={selected && alertFor(selected, true)}
        happening={all.filter(
          (inc) => inc.polling_unit_code === selectedUnit?.code
        )}
        guide={{
          here,
          problem: live.problem,
          waiting: live.waiting,
          // After a first try the phone itself has asked: no second question from us
          onStart: live.problem ? locate : () => setPrimerOpen(true),
          onStop: live.stop,
        }}
        updatedAt={incidentsQuery.dataUpdatedAt}
        unsafe={unsafeAt(selectedUnit?.code)}
        onOpen={open}
        headingRef={headingRef}
        onClose={close}
      />
    ) : (
      <ReportList
        placeProblem={live.problem}
        state={
          incidentsQuery.data
            ? 'ready'
            : incidentsQuery.isError
              ? 'failed'
              : 'loading'
        }
        all={all}
        shown={shown}
        filter={filter}
        from={from}
        units={units}
        here={here}
        onOpen={open}
        onOpenUnit={(unit) => open(unitPinId(unit.code))}
        onShowAll={() => choose('all')}
        activity={activity}
        staleAt={stale ? incidentsQuery.dataUpdatedAt : undefined}
        busy={incidentsQuery.isFetching}
        error={incidentsQuery.error ?? unitsQuery.error}
        onRetry={() => {
          void incidentsQuery.refetch()
          void unitsQuery.refetch()
        }}
      />
    )

  return (
    <div
      ref={rootRef}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && mode === 'detail') close()
      }}
      className='max-lg:fixed max-lg:inset-x-0 max-lg:top-0 max-lg:bottom-0 max-lg:overflow-hidden lg:grid lg:h-full lg:grid-cols-[24rem_minmax(0,1fr)]'
    >
      <h1 className='sr-only'>{t('Map of reports', 'Map of reports')}</h1>

      {!isPhone && (
        <div className='flex min-h-0 flex-col border-e bg-card'>
          <div className='border-b p-4'>{controls}</div>
          <div
            data-testid='home-panel'
            className='min-h-0 flex-1 overflow-y-auto px-4 pt-4 pb-8'
          >
            {content}
          </div>
        </div>
      )}

      <div className='max-lg:absolute max-lg:inset-0 lg:relative lg:min-h-0'>
        <LeafletMap
          className='h-full'
          pins={pins}
          selectedId={selectedId}
          onSelect={open}
          cover={cover}
          focus={focus}
          here={here}
          guideTo={guideTo}
          guideWords={guideTo && here && farWords(distanceKm(here, guideTo))}
        />
        {!(isPhone && selectedId) && (
          <>
            <MapClock
              at={incidentsQuery.dataUpdatedAt}
              stale={stale}
              demo={demo}
              bottom={cover.bottom + 28}
            />
            <MapLegend bottom={cover.bottom + 28} />
          </>
        )}
        <Button
          type='button'
          size='icon'
          variant='outline'
          data-testid='locate-button'
          aria-label={
            here || !myUnit
              ? t('Show where I am', 'Show where I dey')
              : t('Show my polling unit', 'Show my polling unit')
          }
          onClick={() => {
            if (from) {
              const { latitude, longitude } = from
              setFocus({ latitude, longitude, at: Date.now() })
            } else setPrimerOpen(true)
          }}
          style={{ bottom: cover.bottom + 28 }}
          className='absolute right-4 z-10 border-border shadow-float'
        >
          <LocateFixed className='size-5' />
        </Button>
      </div>

      {isPhone && (
        <>
          <div
            className='absolute inset-x-4 z-10'
            style={{ top: controlsTop, height: CONTROLS_HEIGHT }}
          >
            {controls}
          </div>
          <MapSheet
            label={t('Reports', 'Reports')}
            stop={stop}
            heights={heights}
            foot={room.foot}
            onStop={(next) => setStops((old) => ({ ...old, [mode]: next }))}
            contentKey={`${mode}:${selectedId}`}
          >
            {content}
          </MapSheet>
        </>
      )}

      <LocationPrimer
        open={primerOpen}
        onOpenChange={setPrimerOpen}
        onAllow={locate}
      />
    </div>
  )
}
