import { useState } from 'react'
import { Search, X } from 'lucide-react'
import type { PollingUnit } from '@/lib/api'
import { useLanguage } from '@/context/language-provider'
import { useAllGoodWords } from '@/hooks/use-all-good-words'
import { useMyUnit } from '@/hooks/use-my-unit'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

interface UnitFinderProps {
  units: PollingUnit[]
  loaded: boolean
  onPick: (unit: PollingUnit) => void
  onClose: () => void
}

/** Polling units in our own list, with who is there. Never names the observer. */
export function UnitFinder({
  units,
  loaded,
  onPick,
  onClose,
}: UnitFinderProps) {
  const { t } = useLanguage()
  const allGoodWords = useAllGoodWords()
  const [search, setSearch] = useState('')
  const words = search.trim().toLowerCase()
  const myCode = useMyUnit()?.code
  const found = units
    .filter((unit) =>
      `${unit.name} ${unit.code} ${unit.lga}`.toLowerCase().includes(words)
    )
    .sort((a, b) => Number(b.code === myCode) - Number(a.code === myCode))

  return (
    <section data-testid='unit-finder' aria-labelledby='finder-title'>
      <div className='flex items-start justify-between gap-2'>
        <div>
          <h2 id='finder-title' className='text-lg font-bold'>
            {t('Find my polling unit', 'Find my polling unit')}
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
      <ul className='mt-4 divide-y'>
        {found.map((unit) => (
          <li key={unit.id}>
            <button
              type='button'
              data-testid='finder-unit'
              onClick={() => onPick(unit)}
              className='block w-full press-row py-3 text-start outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-inset'
            >
              {unit.code === myCode && (
                <span className='block text-sm font-semibold text-brand'>
                  {t('Your polling unit', 'Your polling unit')}
                </span>
              )}
              <span className='block font-semibold'>{unit.name}</span>
              <span className='block text-sm text-muted-foreground tabular-nums'>
                {unit.code}
              </span>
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
      <p className='mt-3 text-sm text-muted-foreground'>
        {t(
          'We never show who the observer is. Always vote at your own assigned polling unit.',
          'We no dey ever show who the observer be. Always vote for your own assigned polling unit.'
        )}
      </p>
    </section>
  )
}
