import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Check, LocateFixed, Lock, Search } from 'lucide-react'
import { getPollingUnits, type PollingUnit } from '@/lib/api'
import { plainError } from '@/lib/plain-error'
import { useLanguage } from '@/context/language-provider'
import { useMyUnit } from '@/hooks/use-my-unit'
import { useSession } from '@/hooks/use-session'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { LeafletMap, type MapPin } from '@/components/leaflet-map'

function UnitText({ unit, note }: { unit: PollingUnit; note?: string }) {
  return (
    <span>
      {note && (
        <span className='block text-sm font-semibold text-brand'>{note}</span>
      )}
      <span className='block text-lg leading-snug font-semibold'>
        {unit.name}
      </span>
      <span className='block text-sm text-muted-foreground'>
        {unit.lga}, {unit.state}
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
      className='block min-h-16 w-full rounded-3xl border glass bg-card px-4 py-3 text-left transition-colors outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring'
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
        bg: '#111111',
        fg: '#ffffff',
      },
    ],
    [unit, category, t]
  )
  return (
    <div data-testid='auto-pin' className='space-y-3'>
      <LeafletMap
        pins={pin}
        className='h-64 overflow-hidden rounded-3xl border-[6px] glass bg-card'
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

function ChosenUnit({ unit }: { unit: PollingUnit }) {
  const { t } = useLanguage()
  return (
    <div className='space-y-4'>
      <div
        data-testid='chosen-unit'
        className='flex items-center justify-between gap-3 rounded-2xl border border-primary bg-card px-4 py-3 ring-1 ring-primary'
      >
        <UnitText unit={unit} note={t('You chose', 'You choose')} />
        <Check aria-hidden className='size-6 shrink-0 text-brand' />
      </div>
      <UnitPinMap unit={unit} />
    </div>
  )
}

interface ReportUnitStepProps {
  selected: PollingUnit | null
  onSelect: (unit: PollingUnit | null) => void
}

/** The person says which polling unit they are inside. The pin follows by itself. */
export function ReportUnitStep({ selected, onSelect }: ReportUnitStepProps) {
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
          setGpsNote(plainError(err, t))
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
        <ChosenUnit unit={selected} />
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
        <UnitButton
          unit={myUnit}
          note={t('Your saved polling unit', 'The polling unit wey you save')}
          onClick={() => onSelect(myUnit)}
        />
      )}

      {nearest ? (
        <div
          data-testid='gps-suggestion'
          className='space-y-3 rounded-3xl border glass bg-card p-4'
        >
          <p className='text-lg font-semibold'>
            {t('Are you at', 'You dey')} {nearest.name}?
          </p>
          <div className='grid grid-cols-2 gap-2'>
            <Button type='button' onClick={() => onSelect(nearest)}>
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
          disabled={finding}
          onClick={findNearest}
        >
          <LocateFixed />
          {finding
            ? t('Looking...', 'Dey look...')
            : t('Find polling unit near me', 'Find polling unit near me')}
        </Button>
      )}
      {gpsNote && (
        <p role='status' className='text-sm font-medium'>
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
            className='absolute top-3.5 left-4 size-5 text-muted-foreground'
          />
          <Input
            id='unit-search'
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder='Wuse, Kubwa, Bwari'
            className='ps-11'
          />
        </div>
      </div>

      {unitsQuery.isError && (
        <p role='alert' className='font-medium text-destructive'>
          {plainError(unitsQuery.error, t)}
        </p>
      )}
      {unitsQuery.isSuccess && !units.length && (
        <p className='text-sm'>
          {t(
            'No polling unit with that name in our list.',
            'No polling unit with that name dey our list.'
          )}
        </p>
      )}
      <ul className='space-y-2'>
        {units.map((unit) => (
          <li key={unit.id}>
            <UnitButton unit={unit} onClick={() => onSelect(unit)} />
          </li>
        ))}
      </ul>
    </div>
  )
}
