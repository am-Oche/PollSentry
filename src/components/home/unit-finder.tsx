import { useState } from 'react'
import { isUnsafe } from '@/data/map-filters'
import { Search, X } from 'lucide-react'
import type { IncidentSummary, PollingUnit } from '@/lib/api'
import { useLanguage } from '@/context/language-provider'
import { useAllGoodWords } from '@/hooks/use-all-good-words'
import { useMyUnit } from '@/hooks/use-my-unit'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

interface UnitFinderProps {
  units: PollingUnit[]
  /** What is reported, to say it beside each polling unit */
  incidents: IncidentSummary[]
  loaded: boolean
  onPick: (unit: PollingUnit) => void
  onClose: () => void
}

/** Polling units in our own list, with who is there. Never names the observer. */
export function UnitFinder({
  units,
  incidents,
  loaded,
  onPick,
  onClose,
}: UnitFinderProps) {
  const { t } = useLanguage()
  const allGoodWords = useAllGoodWords()
  const [search, setSearch] = useState('')
  const words = search.trim().toLowerCase()
  const myCode = useMyUnit()?.code
  const found = units.filter((unit) =>
    `${unit.name} ${unit.code} ${unit.lga}`.toLowerCase().includes(words)
  )
  const groups = [
    {
      name: t('My polling unit', 'My polling unit'),
      items: found.filter((unit) => unit.code === myCode),
    },
    {
      name: myCode && t('Other polling units', 'Other polling units'),
      note:
        myCode &&
        t(
          'Looking at one does not change yours.',
          'To look another one no dey change your own.'
        ),
      items: found.filter((unit) => unit.code !== myCode),
    },
  ].filter(({ items }) => items.length)

  /** Only confirmed problems that are still on. Never "safe": nobody can know that. */
  function problemsAt(code: string) {
    const on = incidents.filter(
      (inc) =>
        inc.polling_unit_code === code &&
        inc.confirmed_count > 0 &&
        !inc.has_all_clear
    )
    if (!on.length) return null
    return (
      <span
        className={
          on.some(isUnsafe)
            ? 'block text-sm font-semibold text-clay-text'
            : 'block text-sm font-semibold text-amber-text'
        }
      >
        {on.length === 1
          ? t('1 confirmed problem now', '1 confirmed wahala now')
          : t(
              `${on.length} confirmed problems now`,
              `${on.length} confirmed wahala now`
            )}
      </span>
    )
  }

  return (
    <section data-testid='unit-finder' aria-labelledby='finder-title'>
      <div className='flex items-start justify-between gap-2'>
        <div>
          <h2 id='finder-title' className='text-xl font-bold'>
            {myCode
              ? t('Look at a polling unit', 'Look one polling unit')
              : t('Find my polling unit', 'Find my polling unit')}
          </h2>
          <p className='text-sm text-muted-foreground'>
            {t(
              'From the PollSentry list only. This is not the INEC voter check.',
              'Na PollSentry list only. E no be INEC voter check.'
            )}{' '}
            {t(
              'Your voter card shows the unit code. We never ask for your card number.',
              'Your voter card dey show the unit code. We no dey ever ask for your card number.'
            )}
          </p>
        </div>
        <Button
          type='button'
          size='icon'
          variant='ghost'
          className='-me-3 -mt-2'
          aria-label={t('Close', 'Close')}
          onClick={onClose}
        >
          <X className='size-5' />
        </Button>
      </div>
      <div className='relative mt-3'>
        <Search
          aria-hidden
          className='absolute top-3.5 left-3 size-5 text-muted-foreground'
        />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label={t('Search polling unit', 'Search polling unit')}
          placeholder={t('Name or code', 'Name or code')}
          className='ps-10'
        />
      </div>
      {loaded && !found.length && (
        <div className='mt-4'>
          <p>
            {t(
              'We do not see that unit in our list.',
              'We no see that unit for our list.'
            )}
          </p>
          <Button
            type='button'
            variant='outline'
            className='mt-3'
            onClick={() => setSearch('')}
          >
            {t('Try another spelling', 'Try another spelling')}
          </Button>
        </div>
      )}
      {groups.map(({ name, note, items }) => (
        <section key={name || 'all'} className='mt-5'>
          {name && <h3 className='font-bold'>{name}</h3>}
          {note && <p className='text-sm text-muted-foreground'>{note}</p>}
          <ul className='mt-1 divide-y border-y'>
            {items.map((unit) => (
              <li key={unit.id}>
                <button
                  type='button'
                  data-testid='finder-unit'
                  onClick={() => onPick(unit)}
                  className='block w-full press-row py-3 text-start outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-inset'
                >
                  <span className='block font-semibold'>{unit.name}</span>
                  <span className='unit-code'>{unit.code}</span>
                  {problemsAt(unit.code)}
                  <span className='block text-sm text-muted-foreground'>
                    {unit.lga}, {unit.state} ·{' '}
                    {unit.observer_present
                      ? t('An observer is here now', 'Observer dey here now')
                      : t('No observer here yet', 'Observer never reach here')}
                  </span>
                  {!!unit.all_good?.total && (
                    <span className='block text-sm text-muted-foreground'>
                      All good here: {allGoodWords(unit.all_good)}
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <p className='mt-3 text-sm text-muted-foreground'>
        {t(
          'We never show who the observer is. Always vote at your own assigned polling unit.',
          'We no dey ever show who the observer be. Always vote for your own assigned polling unit.'
        )}
      </p>
    </section>
  )
}
