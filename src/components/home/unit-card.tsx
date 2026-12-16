import { Link } from '@tanstack/react-router'
import { distanceKm, type Place } from '@/data/map-filters'
import { Check, ExternalLink, Route } from 'lucide-react'
import { useMyUnitStore } from '@/stores/my-unit-store'
import type { PollingUnit } from '@/lib/api'
import { useLanguage } from '@/context/language-provider'
import { useMyUnit } from '@/hooks/use-my-unit'
import { useSession } from '@/hooks/use-session'
import { Button } from '@/components/ui/button'
import { NoticeBox } from '@/components/notice-box'

/** "850 m" or "3.2 km". Round numbers, because the line is straight and no road. */
function farWords(km: number) {
  if (km < 1) return `${Math.max(10, Math.round(km * 100) * 10)} m`
  return km < 10 ? `${km.toFixed(1)} km` : `${Math.round(km)} km`
}

/** The way to one polling unit in Google Maps. It carries no name and no account. */
const directions = ({ latitude, longitude }: PollingUnit) =>
  `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}&travelmode=walking`

interface UnitCardProps {
  unit: PollingUnit
  here?: Place
  /** A confirmed problem there is serious and still on: never send a person to it */
  unsafe: boolean
  onGuide: () => void
}

/** One question, one answer. Then the way to your own polling unit, no other one. */
export function UnitCard({ unit, here, unsafe, onGuide }: UnitCardProps) {
  const { t } = useLanguage()
  const { demo } = useSession()
  const myUnit = useMyUnit()
  const choose = useMyUnitStore((s) => s.choose)
  const mine = myUnit?.code === unit.code

  if (unsafe) return <KeepAway />

  return (
    <section
      data-testid='unit-card'
      data-mine={mine}
      aria-labelledby='unit-card-title'
      className='mt-4 space-y-3 rounded-xl bg-surface-muted p-4'
    >
      <div key={String(mine)} className='ps-fade'>
        <h3
          id='unit-card-title'
          className='flex items-center gap-2 font-semibold'
        >
          {mine && <Check aria-hidden className='size-5 text-brand' />}
          {mine
            ? t('This is your polling unit', 'This na your polling unit')
            : t('Is this your polling unit?', 'This na your polling unit?')}
        </h3>
        <p className='mt-1 text-sm'>
          {t(
            'You can only vote at your assigned unit. PollSentry will never send you to another one.',
            'Na only your assigned unit you fit vote. PollSentry no go ever send you go another one.'
          )}
        </p>
      </div>

      {mine ? (
        <>
          {here && (
            <p data-testid='guide-distance' className='text-sm font-semibold'>
              {t(
                `About ${farWords(distanceKm(here, unit))} away. The yellow line is a guide, not a road.`,
                `E far reach like ${farWords(distanceKm(here, unit))}. The yellow line na guide, no be road.`
              )}
            </p>
          )}
          <div className='flex flex-wrap gap-2'>
            {!here && (
              <Button
                type='button'
                variant='outline'
                data-testid='show-guide'
                className='flex-1 px-3'
                onClick={onGuide}
              >
                <Route />
                {t('Show guide line', 'Show guide line')}
              </Button>
            )}
            <Button
              asChild
              variant='outline'
              className='flex-1 px-3 text-river-text'
            >
              <a
                href={directions(unit)}
                target='_blank'
                rel='noreferrer'
                data-testid='directions'
              >
                <ExternalLink />
                {t('Open in Google Maps', 'Open for Google Maps')}
              </a>
            </Button>
          </div>
          <p className='text-sm text-muted-foreground'>
            {t(
              'The pin comes from the PollSentry list and can be a little off.',
              'The pin come from PollSentry list, e fit shift small.'
            )}
          </p>
        </>
      ) : (
        <div className='grid gap-2 sm:grid-cols-2 lg:grid-cols-1'>
          <Button
            type='button'
            data-testid='unit-yes'
            onClick={() => choose(demo, unit.code)}
          >
            {t('Yes, this is my unit', 'Yes, na my unit')}
          </Button>
          <Button asChild variant='outline'>
            <Link to='/home' search={{ find: true }} data-testid='unit-no'>
              {t('No, choose another', 'No, choose another one')}
            </Link>
          </Button>
        </div>
      )}
    </section>
  )
}

/** In place of the way there, while a serious confirmed problem is still on */
export function KeepAway() {
  const { t } = useLanguage()
  return (
    <NoticeBox tone='danger' data-testid='keep-away' className='mt-4'>
      <strong>
        {t('Keep your distance for now.', 'No go near there for now.')}
      </strong>{' '}
      {t(
        'Wait for the All-Clear or an INEC official. Do not go to another polling unit to vote.',
        'Wait for All-Clear or INEC official. No go another polling unit go vote.'
      )}
    </NoticeBox>
  )
}
