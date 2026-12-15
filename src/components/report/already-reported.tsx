import { useQuery } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { Eye } from 'lucide-react'
import {
  formatReportCount,
  getIncidents,
  type PollingUnit,
  type ProblemCategory,
} from '@/lib/api'
import { useLanguage } from '@/context/language-provider'
import { useSession } from '@/hooks/use-session'
import { useWitness } from '@/hooks/use-witness'
import { Button } from '@/components/ui/button'

interface AlreadyReportedProps {
  unit: PollingUnit
  category: ProblemCategory
  /** The person joined the count, so this report is not needed */
  onJoined: () => void
}

/** Same problem, same polling unit: offer the count first. It shows no names. */
export function AlreadyReported({
  unit,
  category,
  onJoined,
}: AlreadyReportedProps) {
  const { lang, t } = useLanguage()
  const { demo, token } = useSession()
  const navigate = useNavigate()
  const witness = useWitness()
  // The same list the Home map uses
  const { data } = useQuery({
    queryKey: ['incidents', 'all', 'all', demo, Boolean(token)],
    queryFn: () => getIncidents(undefined, token),
  })
  const same = data?.items.find(
    (inc) =>
      inc.polling_unit_code === unit.code &&
      inc.category === category &&
      !inc.has_all_clear &&
      ['reported', 'confirmed', 'alerted'].includes(inc.status)
  )
  if (!same) return null

  return (
    <section
      data-testid='already-reported'
      aria-labelledby='already-title'
      className='space-y-3 rounded-lg border border-sun bg-sun-soft p-4'
    >
      <div>
        <h3 id='already-title' className='font-semibold'>
          {t(
            'This problem is already reported here',
            'Dem don already report this wahala here'
          )}
        </h3>
        <p className='text-sm'>
          {formatReportCount(same.report_count, lang)}.{' '}
          {same.witnessed_by_me
            ? t(
                'You already added yourself to the count.',
                'You don already add yourself to the count.'
              )
            : t(
                'You can add yourself to the count instead. Or tap Next to send your own report.',
                'You fit add yourself to the count instead. Or tap Next to send your own report.'
              )}
        </p>
      </div>
      {!same.witnessed_by_me && (
        <Button
          type='button'
          variant='outline'
          className='w-full'
          data-testid='already-saw-it-too'
          disabled={witness.pending}
          onClick={() =>
            witness.tap(same.primary_report_id, () => {
              void navigate({ to: '/home' }).then(onJoined)
            })
          }
        >
          <Eye />
          {t('I saw it too', 'I see am too')}
        </Button>
      )}
    </section>
  )
}
