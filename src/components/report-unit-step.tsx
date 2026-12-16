import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { PLAIN_PIN } from '@/data/danger'
import { Check, LocateFixed, Lock, Search } from 'lucide-react'
import { getPollingUnits, type PollingUnit } from '@/lib/api'
import { readError } from '@/lib/plain-error'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/context/language-provider'
import { useMyUnit } from '@/hooks/use-my-unit'
import { useSession } from '@/hooks/use-session'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { LeafletMap, type MapPin } from '@/components/leaflet-map'
import { LoadingRows, LoadProblem } from '@/components/load-problem'

function UnitText({ unit, note }: { unit: PollingUnit; note?: string }) {
  return (
    <span>
      {note && (
        <span className='block text-sm text-muted-foreground'>{note}</span>
      )}
      <span className='block leading-snug font-semibold'>{unit.name}</span>
      <span className='block text-sm text-muted-foreground'>
        {unit.lga}, {unit.state}
      </span>
      <span className='block text-sm text-muted-foreground tabular-nums'>
        {unit.code}
      </span>
    </span>
  )
}

function UnitButton({
  unit,
  note,
  onClick,
}: {
  unit: PollingUnit
  note?: string
  onClick: () => void
}) {
  return (
    <button
      type='button'
      data-testid='unit-option'
      data-code={unit.code}
      onClick={onClick}
      className='block min-h-16 w-full press-row py-3 text-start outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-inset'
    >
      <UnitText unit={unit} note={note} />
    </button>
  )
}

/** The polling unit on the map, its pin already in place. Nothing to move. */
export function UnitPinMap({
  unit,
  category = 'place',
}: {
  unit: PollingUnit
  category?: MapPin['category']
}) {
  const { t } = useLanguage()
  const pin = useMemo<MapPin[]>(
    () => [
      {
        id: unit.code,
        latitude: unit.latitude,
        longitude: unit.longitude,
        category,
        word: t('Your polling unit', 'Your polling unit'),
        label: unit.name,
        ...PLAIN_PIN,
      },
    ],
    [unit, category, t]
  )
  return (
    <div data-testid='auto-pin' className='space-y-3'>
      <LeafletMap
        pins={pin}
        className='h-56 overflow-hidden rounded-xl border'
      />
      <p
        data-testid='auto-pin-note'
        className='flex items-start gap-2 text-sm text-muted-foreground'
      >
        <Lock aria-hidden className='mt-0.5 size-4 shrink-0' />
        {t(
          'The pin is set from your polling unit. You do not need to move anything.',
          'Pin don enter your polling unit by itself. You no need move anything.'
        )}
      </p>
    </div>
  )
}

function ChosenUnit({
  unit,
  children,
}: {
  unit: PollingUnit
  children?: React.ReactNode
}) {
  const { t } = useLanguage()
  return (
    <div className='space-y-4'>
      <div
        data-testid='chosen-unit'
        className='flex items-center justify-between gap-3 rounded-lg border border-primary bg-secondary px-4 py-3'
      >
        <UnitText unit={unit} note={t('You chose', 'You choose')} />
        <Check aria-hidden className='size-6 shrink-0 text-brand' />
      </div>
      {children}
      <UnitPinMap unit={unit} />
    </div>
  )
}

interface ReportUnitStepProps {
  selected: PollingUnit | null
  onSelect: (unit: PollingUnit | null) => void
  /** Shown under the chosen polling unit */
  children?: React.ReactNode
}

/** The person says which polling unit they are inside. The pin follows by itself. */
export function ReportUnitStep({
  selected,
  onSelect,
  children,
}: ReportUnitStepProps) {
  const { t } = useLanguage()
  const { demo } = useSession()
  const myUnit = useMyUnit()
  const [search, setSearch] = useState('')
  const [finding, setFinding] = useState(false)
  const [nearest, setNearest] = useState<PollingUnit | null>(null)
  const [gpsNote, setGpsNote] = useState('')

  const unitsQuery = useQuery({
    queryKey: ['polling-units', search, demo],
    queryFn: () => getPollingUnits({ q: search.trim(), limit: 20 }),
  })
  const units = (unitsQuery.data?.items ?? []).filter(
    (unit) => search || unit.code !== myUnit?.code
  )

  // Location only suggests a name. The person still says yes or no.
  function findNearest() {
    const failed = () => {
      setFinding(false)
      setGpsNote(
        t(
          'Your phone did not share its location. Pick your polling unit from the list.',
          'Your phone no share location. Pick your polling unit from the list.'
        )
      )
    }
    setGpsNote('')
    setNearest(null)
    if (!navigator.geolocation) return failed()
    setFinding(true)
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        try {
          const { items } = await getPollingUnits({
            lat: coords.latitude,
            lng: coords.longitude,
            limit: 1,
          })
          setNearest(items[0] ?? null)
        } catch (err) {
          setGpsNote(readError(err, t))
        } finally {
          setFinding(false)
        }
      },
      failed,
      { enableHighAccuracy: true, timeout: 15000 }
    )
  }

  if (selected) {
    return (
      <>
        <ChosenUnit unit={selected}>{children}</ChosenUnit>
        <Button
          type='button'
          variant='ghost'
          className='w-full'
          data-testid='change-unit'
          onClick={() => onSelect(null)}
        >
          {t('This is not my polling unit', 'This one no be my polling unit')}
        </Button>
      </>
    )
  }

  return (
    <div className='space-y-4'>
      <p>
        {t(
          'Choose the polling unit you are inside now.',
          'Choose the polling unit wey you dey inside now.'
        )}
      </p>

      {myUnit && !search && (
        <div className='border-y'>
          <UnitButton
            unit={myUnit}
            note={t('Your saved polling unit', 'The polling unit wey you save')}
            onClick={() => onSelect(myUnit)}
          />
        </div>
      )}

      {nearest ? (
        <div data-testid='gps-suggestion' className='space-y-3 border-y py-4'>
          <p className='font-semibold'>
            {t('Are you at', 'You dey')} {nearest.name}?
          </p>
          <div className='grid grid-cols-2 gap-2'>
            <Button
              type='button'
              variant='secondary'
              onClick={() => onSelect(nearest)}
            >
              {t('Yes', 'Yes')}
            </Button>
            <Button
              type='button'
              variant='outline'
              onClick={() => setNearest(null)}
            >
              {t('No', 'No')}
            </Button>
          </div>
        </div>
      ) : (
        <Button
          type='button'
          variant='outline'
          className='w-full'
          busy={finding}
          onClick={findNearest}
        >
          <LocateFixed />
          {finding
            ? t('Looking...', 'Dey look...')
            : t('Find polling unit near me', 'Find polling unit near me')}
        </Button>
      )}
      {gpsNote && (
        <p role='status' className='text-sm'>
          {gpsNote}
        </p>
      )}

      <div className='space-y-2'>
        <Label htmlFor='unit-search'>
          {t('Or search by name', 'Or search the name')}
        </Label>
        <div className='relative'>
          <Search
            aria-hidden
            className='absolute top-3.5 left-3 size-5 text-muted-foreground'
          />
          <Input
            id='unit-search'
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder='Wuse, Kubwa, Bwari'
            className='ps-10'
          />
        </div>
      </div>

      {unitsQuery.isPending && <LoadingRows />}
      {unitsQuery.isError && (
        <LoadProblem
          error={unitsQuery.error}
          busy={unitsQuery.isFetching}
          onRetry={() => void unitsQuery.refetch()}
        />
      )}
      {unitsQuery.isSuccess && !units.length && (
        <p>
          {t(
            'No polling unit with that name in our list.',
            'No polling unit with that name dey our list.'
          )}
        </p>
      )}
      <ul className={cn('divide-y', units.length > 0 && 'border-y')}>
        {units.map((unit) => (
          <li key={unit.id}>
            <UnitButton unit={unit} onClick={() => onSelect(unit)} />
          </li>
        ))}
      </ul>
    </div>
  )
}
