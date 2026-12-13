import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, LocateFixed, LogOut, MapPinCheck } from 'lucide-react'
import { toast } from 'sonner'
import {
  checkInObserver,
  checkOutObserver,
  getMyObserverCheckIn,
  getPollingUnits,
} from '@/lib/api'
import { plainError } from '@/lib/plain-error'
import { useLanguage } from '@/context/language-provider'
import { useSession } from '@/hooks/use-session'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

const shortTime = (iso: string) =>
  new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

/** "I am here": observers only. Location is optional and never shown as numbers. */
export function ObserverCheckIn() {
  const { t } = useLanguage()
  const { demo, user, token } = useSession()
  const queryClient = useQueryClient()
  const [pickedUnit, setPickedUnit] = useState<string | null>(null)
  const [place, setPlace] = useState<GeolocationCoordinates | null>(null)
  const [placeNote, setPlaceNote] = useState('')

  const unitsQuery = useQuery({
    queryKey: ['polling-units', 'checkin-list', demo],
    queryFn: () => getPollingUnits({ limit: 50 }),
  })
  const statusQuery = useQuery({
    queryKey: ['observer-checkin', 'me', demo, user?.id, token],
    queryFn: () => getMyObserverCheckIn(token),
  })
  const active = statusQuery.data?.active
  const history = statusQuery.data?.history ?? []
  const unitCode = pickedUnit ?? user?.polling_unit_code ?? ''

  const refresh = () => {
    for (const key of [
      'observer-checkin',
      'polling-units',
      'polling-units-map-presence',
      'admin',
    ]) {
      queryClient.invalidateQueries({ queryKey: [key] })
    }
  }

  const checkIn = useMutation({
    mutationFn: () =>
      checkInObserver(
        {
          polling_unit_code: unitCode,
          latitude: place?.latitude ?? null,
          longitude: place?.longitude ?? null,
        },
        token
      ),
    onSuccess: (res) => {
      refresh()
      toast.success(
        t(
          `Checked in at ${res.polling_unit_name}.`,
          `You don check in for ${res.polling_unit_name}.`
        )
      )
    },
    onError: (err) => toast.error(plainError(err, t)),
  })

  const checkOut = useMutation({
    mutationFn: () => checkOutObserver(token),
    onSuccess: (res) => {
      refresh()
      toast.success(
        t(
          `Checked out of ${res.polling_unit_name}.`,
          `You don check out from ${res.polling_unit_name}.`
        )
      )
    },
    onError: (err) => toast.error(plainError(err, t)),
  })

  function addPlace() {
    const failed = () =>
      setPlaceNote(
        t(
          'Your phone did not share its location. You can still check in.',
          'Your phone no share location. You still fit check in.'
        )
      )
    if (!navigator.geolocation) return failed()
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      setPlace(coords)
      setPlaceNote('')
    }, failed)
  }

  return (
    <div className='max-w-2xl space-y-5' data-testid='observer-checkin-card'>
      <div className='rounded-4xl p-5 wallet'>
        <p className='text-sm font-semibold opacity-90'>
          {t('You are now', 'Where you dey now')}
        </p>
        <p
          data-testid={active ? 'active-checkin-badge' : undefined}
          className='mt-1 text-2xl leading-tight font-bold'
        >
          {active
            ? t(
                `Checked in: ${active.polling_unit_name}`,
                `Checked in: ${active.polling_unit_name}`
              )
            : t('Not checked in', 'You never check in')}
        </p>
        <p className='mt-1 text-sm opacity-90'>
          {t(
            'Voters see only that an observer is there. They never see who.',
            'Voters go only see say observer dey there. Dem no go see who.'
          )}
        </p>
        {active && (
          <Button
            type='button'
            variant='outline'
            data-testid='observer-checkout-button'
            className='mt-4 border-transparent bg-white text-[#084730] hover:bg-white/90 hover:text-[#084730]'
            disabled={checkOut.isPending}
            onClick={() => checkOut.mutate()}
          >
            <LogOut />
            {t('Check out', 'Check out')}
          </Button>
        )}
      </div>

      <div className='space-y-4 rounded-3xl border glass bg-card p-4 sm:p-5'>
        <div className='space-y-2'>
          <Label htmlFor='checkin-unit'>
            {t('Which polling unit are you at?', 'Which polling unit you dey?')}
          </Label>
          <Select value={unitCode} onValueChange={setPickedUnit}>
            <SelectTrigger
              id='checkin-unit'
              className='w-full min-w-0 [&>span]:truncate'
            >
              <SelectValue
                placeholder={t('Choose polling unit', 'Choose polling unit')}
              />
            </SelectTrigger>
            <SelectContent>
              {(unitsQuery.data?.items ?? []).map((unit) => (
                <SelectItem
                  key={unit.id}
                  value={unit.code}
                  className='min-h-12'
                >
                  {unit.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button
          type='button'
          variant='outline'
          className='w-full'
          onClick={addPlace}
        >
          {place ? <Check /> : <LocateFixed />}
          {place
            ? t('Location added', 'Location don add')
            : t('Add my location (optional)', 'Add my location (if you want)')}
        </Button>
        {placeNote && (
          <p role='status' className='text-sm'>
            {placeNote}
          </p>
        )}
        <Button
          type='button'
          size='lg'
          className='w-full'
          data-testid='observer-checkin-button'
          disabled={
            !unitCode ||
            checkIn.isPending ||
            active?.polling_unit_code === unitCode
          }
          onClick={() => checkIn.mutate()}
        >
          <MapPinCheck />
          {checkIn.isPending
            ? t('Checking in...', 'Dey check in...')
            : t('I am here. Check in', 'I dey here. Check in')}
        </Button>
        <p className='text-sm text-muted-foreground'>
          {t(
            'Checking in at a new polling unit checks you out of the old one.',
            'If you check in for new polling unit, e go check you out from the old one.'
          )}
        </p>
      </div>

      {history.length > 0 && (
        <section aria-labelledby='checkin-history'>
          <h3 id='checkin-history' className='text-lg font-bold'>
            {t('Your check-ins', 'Your check-ins')}
          </h3>
          <ul className='mt-2 divide-y rounded-3xl border glass bg-card px-4'>
            {history.slice(0, 4).map((entry) => (
              <li key={entry.id} className='py-3'>
                <p className='font-semibold'>{entry.polling_unit_name}</p>
                <p className='text-sm text-muted-foreground'>
                  {t('In', 'In')} {shortTime(entry.checked_in_at)} ·{' '}
                  {entry.checked_out_at
                    ? `${t('Out', 'Out')} ${shortTime(entry.checked_out_at)}`
                    : t('Still there', 'Still dey there')}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
