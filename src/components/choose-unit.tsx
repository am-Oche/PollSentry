import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Search } from 'lucide-react'
import { useMyUnitStore } from '@/stores/my-unit-store'
import { getPollingUnits, type PollingUnit } from '@/lib/api'
import { plainError } from '@/lib/plain-error'
import { useLanguage } from '@/context/language-provider'
import { useSaveUnit } from '@/hooks/use-save-unit'
import { useSession } from '@/hooks/use-session'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { LoadingRows, LoadProblem } from '@/components/load-problem'
import { UnitPinMap } from '@/components/report-unit-step'
import { UnitPlate } from '@/components/unit-plate'

/** Yes or no to one polling unit. Yes is saved first, and only then does it say so. */
export function ConfirmUnit({
  unit,
  bare = false,
  onSaved,
  onNo,
}: {
  unit: PollingUnit
  /** The name stands above it already */
  bare?: boolean
  onSaved: () => void
  onNo: () => void
}) {
  const { t } = useLanguage()
  const { demo } = useSession()
  const keepHere = useMyUnitStore((s) => s.choose)
  const save = useSaveUnit()
  return (
    <div data-testid='confirm-unit' className='space-y-4'>
      <h3 className='text-lg font-bold'>
        {t('Is this your polling unit?', 'This na your polling unit?')}
      </h3>
      <UnitPlate unit={unit} bare={bare} />
      {save.isError && (
        <div
          role='alert'
          className='space-y-2 border-s-4 border-destructive ps-3'
        >
          <p className='font-semibold text-destructive'>
            {plainError(save.error, t)}
          </p>
          <Button
            type='button'
            variant='outline'
            data-testid='unit-keep-here'
            onClick={() => {
              keepHere(demo, unit.code)
              onSaved()
            }}
          >
            {t('Keep it on this phone only', 'Keep am for this phone only')}
          </Button>
        </div>
      )}
      <div className='grid gap-2'>
        <Button
          type='button'
          size='lg'
          data-testid='unit-yes'
          busy={save.isPending}
          onClick={() => save.mutate(unit.code, { onSuccess: onSaved })}
        >
          {save.isPending
            ? t('Saving...', 'Dey save...')
            : t('Yes, save my unit', 'Yes, save my unit')}
        </Button>
        <Button
          type='button'
          size='lg'
          variant='outline'
          data-testid='unit-no'
          disabled={save.isPending}
          onClick={onNo}
        >
          {t('No, choose another', 'No, choose another one')}
        </Button>
      </div>
    </div>
  )
}

/** Type, pick, say yes. The question right after the email is confirmed. */
export function ChooseUnit({
  onDone,
}: {
  onDone: (unit?: PollingUnit) => void
}) {
  const { t } = useLanguage()
  const { demo } = useSession()
  const [search, setSearch] = useState('')
  const [picked, setPicked] = useState<PollingUnit>()
  const unitsQuery = useQuery({
    queryKey: ['polling-units', search.trim(), demo],
    queryFn: () => getPollingUnits({ q: search.trim(), limit: 20 }),
    placeholderData: (old) => old,
  })
  const units = unitsQuery.data?.items ?? []

  if (picked) {
    return (
      <div className='ps-forward space-y-4'>
        <ConfirmUnit
          unit={picked}
          onSaved={() => onDone(picked)}
          onNo={() => setPicked(undefined)}
        />
        <UnitPinMap unit={picked} />
      </div>
    )
  }

  return (
    <div data-testid='choose-unit' className='space-y-4'>
      <div className='space-y-2'>
        <Label htmlFor='unit-search'>
          {t('Name, area or code', 'Name, area or code')}
        </Label>
        <div className='relative'>
          <Search
            aria-hidden
            className='absolute top-3.5 left-3 size-5 text-muted-foreground'
          />
          <Input
            id='unit-search'
            type='search'
            autoComplete='off'
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder='Wuse, Kubwa, 01/001'
            className='ps-10'
          />
        </div>
        <p className='text-sm text-muted-foreground'>
          {t(
            'Your voter card shows the ward and unit numbers. Never type your VIN or card number here: we do not need it.',
            'Your voter card dey show the ward and unit numbers. No ever type your VIN or card number here: we no need am.'
          )}
        </p>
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
        <p className='border-y py-4'>
          {t(
            'That unit is not in the PollSentry list yet. You can go on without it.',
            'That unit never dey PollSentry list. You fit go on without am.'
          )}
        </p>
      )}
      {units.length > 0 && (
        <ul className='divide-y border-y'>
          {units.map((unit) => (
            <li key={unit.id}>
              <button
                type='button'
                data-testid='choose-unit-option'
                data-code={unit.code}
                onClick={() => setPicked(unit)}
                className='block w-full press-row py-3 text-start outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-inset'
              >
                <span className='block font-semibold'>{unit.name}</span>
                <span className='block text-sm text-muted-foreground'>
                  {unit.lga}, {unit.state}
                </span>
                <span className='unit-code'>{unit.code}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <Button
        type='button'
        variant='ghost'
        className='w-full'
        data-testid='unit-skip'
        onClick={() => onDone()}
      >
        {t('Skip for now', 'Skip for now')}
      </Button>
      <p className='text-sm text-muted-foreground'>
        {t(
          'This is the PollSentry list, not the INEC register.',
          'Na PollSentry list be this, no be INEC register.'
        )}{' '}
        <a
          href='https://www.inecnigeria.org/'
          target='_blank'
          rel='noreferrer'
          className='font-semibold text-river-text underline underline-offset-4'
        >
          {t('Open the INEC website', 'Open INEC website')}
        </a>
      </p>
    </div>
  )
}
