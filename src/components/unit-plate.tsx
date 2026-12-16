import type { PollingUnit } from '@/lib/api'
import { useLanguage } from '@/context/language-provider'

/**
 * A polling unit code in its four parts, in the order a voter card shows them. A code
 * with another shape stays in one piece: a part is never guessed.
 */
export function UnitPlate({
  unit,
  bare = false,
}: {
  unit: PollingUnit
  /** Only the code: the name is already on the screen */
  bare?: boolean
}) {
  const { t } = useLanguage()
  const parts = unit.code.split('/')
  const names = [
    t('State', 'State'),
    'LGA',
    t('Ward', 'Ward'),
    t('Unit', 'Unit'),
  ]
  return (
    <div data-testid='unit-plate'>
      {!bare && (
        <>
          <p className='text-lg leading-snug font-bold'>{unit.name}</p>
          <p className='mb-3 text-sm text-muted-foreground'>
            {unit.lga}, {unit.state}
          </p>
        </>
      )}
      {parts.length === names.length ? (
        <dl className='grid grid-cols-4 divide-x rounded-lg border bg-card text-center text-card-foreground'>
          {parts.map((part, i) => (
            <div key={names[i]} className='flex flex-col px-1 py-2'>
              <dt className='text-xs text-muted-foreground'>{names[i]}</dt>
              <dd className='unit-code text-base'>{part}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className='unit-code'>{unit.code}</p>
      )}
    </div>
  )
}
