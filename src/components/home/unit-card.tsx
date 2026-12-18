import { useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { distanceKm, farWords } from '@/data/map-filters'
import { Check, ExternalLink, Eye, LocateOff, Route } from 'lucide-react'
import { useMyUnitStore } from '@/stores/my-unit-store'
import type { PollingUnit } from '@/lib/api'
import { clock } from '@/lib/time-ago'
import { useLanguage } from '@/context/language-provider'
import type { LivePlace, PlaceProblem } from '@/hooks/use-live-place'
import { useMyUnit } from '@/hooks/use-my-unit'
import { useSaveUnit } from '@/hooks/use-save-unit'
import { useSession } from '@/hooks/use-session'
import { Button } from '@/components/ui/button'
import { ConfirmUnit } from '@/components/choose-unit'
import { NoticeBox } from '@/components/notice-box'

/** The way to one polling unit in Google Maps. It carries no name and no account. */
const directions = ({ latitude, longitude }: PollingUnit) =>
  `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}&travelmode=walking`

/** What Home knows about where this phone is */
export interface Guide {
  here?: LivePlace
  problem?: PlaceProblem
  waiting: boolean
  onStart: () => void
  onStop: () => void
}

/** Saved on this phone but not on the account: say so, and offer to try again */
function SavedWhere({ code }: { code: string }) {
  const { t } = useLanguage()
  const { demo, user } = useSession()
  const onPhone = useMyUnitStore((s) => s.real)
  const save = useSaveUnit()
  if (demo || onPhone !== code) return null
  return (
    <div
      data-testid='unit-on-phone'
      className='flex flex-wrap items-center justify-between gap-x-3 text-sm text-muted-foreground'
    >
      <p>
        {save.isError
          ? t('Still not on your account.', 'E never enter your account.')
          : t('Saved on this phone only.', 'E save for this phone only.')}
      </p>
      {user && (
        <Button
          type='button'
          variant='ghost'
          className='-me-3 px-3 text-brand'
          busy={save.isPending}
          onClick={() => save.mutate(code)}
        >
          {t('Save to my account', 'Save am for my account')}
        </Button>
      )}
    </div>
  )
}

/** My own polling unit: how far, the guide line, and Google Maps for the real road */
export function MyUnitCard({
  unit,
  guide,
}: {
  unit: PollingUnit
  guide: Guide
}) {
  const { t } = useLanguage()
  const { here, problem, waiting, onStart, onStop } = guide
  const km = here && distanceKm(here, unit)
  const near = km !== undefined && km < 0.05
  return (
    <section
      data-testid='unit-card'
      data-mine
      aria-label={t('The way there', 'The way to reach there')}
      className='mt-4 space-y-3 rounded-xl bg-sun-soft p-4'
    >
      {km !== undefined && here ? (
        <div role='status'>
          <p
            data-testid='guide-distance'
            className='text-2xl font-bold tracking-tight tabular-nums'
          >
            {near
              ? t('You are at the pin', 'You don reach the pin')
              : t(`About ${farWords(km)} away`, `E far reach ${farWords(km)}`)}
          </p>
          <p className='mt-1 text-sm'>
            {t(
              'The gold line is a guide line, not road directions.',
              'The gold line na guide line, no be road directions.'
            )}
          </p>
          <p className='text-sm text-muted-foreground tabular-nums'>
            {t(
              `Your place at ${clock(here.at)}, sure to ${Math.round(here.accuracy)} m. It moves with you.`,
              `Where you dey by ${clock(here.at)}, sure reach ${Math.round(here.accuracy)} m. E dey move with you.`
            )}
          </p>
        </div>
      ) : problem ? (
        <p role='status' data-testid='place-problem' className='text-sm'>
          {problem === 'denied'
            ? t(
                'Your phone is not sharing its location, so there is no gold line. You can allow it in your browser settings. Google Maps still works.',
                'Your phone no dey share location, so gold line no dey. You fit allow am for your browser settings. Google Maps still dey work.'
              )
            : t(
                'Your phone cannot find where you are now. Go outside and try again, or use Google Maps.',
                'Your phone no fit find where you dey now. Go outside try again, or use Google Maps.'
              )}
        </p>
      ) : (
        <p className='text-sm'>
          {t(
            'See how far it is from you, with a gold guide line on the map.',
            'See how e far reach from you, with gold guide line for the map.'
          )}
        </p>
      )}
      <div className='flex flex-wrap gap-2'>
        {!here && problem !== 'denied' && (
          <Button
            type='button'
            variant='outline'
            data-testid='show-guide'
            className='flex-1 px-3'
            busy={waiting}
            onClick={onStart}
          >
            <Route />
            {waiting
              ? t('Finding you...', 'Dey find you...')
              : problem
                ? t('Try again', 'Try again')
                : t('Show guide line', 'Show guide line')}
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
      {here && (
        <Button
          type='button'
          variant='ghost'
          data-testid='stop-guide'
          className='-ms-3 px-3'
          onClick={onStop}
        >
          <LocateOff />
          {t('Stop following me', 'Stop to dey follow me')}
        </Button>
      )}
      <p className='text-sm text-muted-foreground'>
        {t(
          'Your location stays on this phone. The pin comes from the PollSentry list and can be a little off.',
          'Your location dey stay for this phone. The pin come from PollSentry list, e fit shift small.'
        )}
      </p>
      <SavedWhere code={unit.code} />
    </section>
  )
}

/**
 * A polling unit that is not the person's own. With no unit saved yet: is it yours?
 * With one saved: that one stays, and a change asks the same question again.
 */
export function OtherUnitCard({ unit }: { unit: PollingUnit }) {
  const { t } = useLanguage()
  const myUnit = useMyUnit()
  const navigate = useNavigate()
  const [changing, setChanging] = useState(false)

  if (!myUnit || changing) {
    return (
      <section
        data-testid='unit-card'
        className='ps-fade mt-5 space-y-3 rounded-xl bg-surface-muted p-4'
      >
        {changing && myUnit && (
          <p className='text-sm'>
            {t(
              `This replaces ${myUnit.name} as your saved unit.`,
              `This one go replace ${myUnit.name} as your saved unit.`
            )}
          </p>
        )}
        <ConfirmUnit
          bare
          unit={unit}
          onSaved={() => setChanging(false)}
          onNo={() => {
            if (changing) setChanging(false)
            else void navigate({ to: '/home', search: { find: true } })
          }}
        />
        <p className='text-sm'>
          {t(
            'You can only vote at your assigned unit. PollSentry will never send you to another one.',
            'Na only your assigned unit you fit vote. PollSentry no go ever send you go another one.'
          )}
        </p>
      </section>
    )
  }
  return (
    <section data-testid='other-unit' className='mt-5'>
      <p className='text-sm'>
        {t(
          `Your saved unit is still ${myUnit.name}. That is the only place you can vote.`,
          `Your saved unit still be ${myUnit.name}. Na only there you fit vote.`
        )}
      </p>
      <Button
        type='button'
        variant='ghost'
        data-testid='unit-change'
        className='-ms-3 px-3 text-brand'
        onClick={() => setChanging(true)}
      >
        {t('My saved unit is wrong', 'My saved unit no correct')}
      </Button>
    </section>
  )
}

/** Which unit this is, before anything else about it */
export function WhoseUnit({ code }: { code: string }) {
  const { t } = useLanguage()
  const myUnit = useMyUnit()
  if (!myUnit) return null
  const mine = myUnit.code === code
  return (
    <p
      data-testid='whose-unit'
      data-mine={mine}
      className={
        mine
          ? 'mb-1 flex items-center gap-1.5 text-sm font-semibold text-brand'
          : 'mb-1 flex items-center gap-1.5 text-sm font-semibold text-slate-text'
      }
    >
      {mine ? (
        <Check aria-hidden className='size-4' />
      ) : (
        <Eye aria-hidden className='size-4' />
      )}
      {mine
        ? t('My polling unit', 'My polling unit')
        : t('Viewing another unit', 'You dey look another unit')}
    </p>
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
