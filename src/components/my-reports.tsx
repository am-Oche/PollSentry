import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { CATEGORY_WORDS } from '@/data/labels'
import { ChevronRight } from 'lucide-react'
import { getReports } from '@/lib/api'
import { useLanguage } from '@/context/language-provider'
import { useSession } from '@/hooks/use-session'
import { StatusBadge } from '@/components/status-badge'

/** Your own reports. The server only ever tells you which ones are yours. */
export function MyReports() {
  const { t } = useLanguage()
  const { demo, user, token } = useSession()
  const query = useQuery({
    queryKey: ['reports', 'mine', demo, user?.id, token],
    queryFn: () => getReports(undefined, token),
    enabled: Boolean(user),
  })
  const mine = (query.data?.items ?? []).filter(
    (r) => r.reporter_id === user?.id
  )
  if (!mine.length) return null

  return (
    <section aria-labelledby='mine-title' data-testid='my-reports'>
      <h2 id='mine-title' className='text-xl font-bold'>
        {t('My reports', 'My reports')}
      </h2>
      <ul className='mt-3 divide-y overflow-hidden rounded-3xl border glass bg-card'>
        {mine.slice(0, 5).map((r) => (
          <li key={r.id}>
            <Link
              to='/my-report/$id'
              params={{ id: r.id }}
              className='flex min-h-16 items-center gap-3 px-4 py-3 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-inset'
            >
              <span className='min-w-0 flex-1'>
                <span className='block truncate font-semibold'>
                  {r.polling_unit_name}
                </span>
                <span className='block text-sm text-muted-foreground'>
                  {t(
                    CATEGORY_WORDS[r.category].en,
                    CATEGORY_WORDS[r.category].pcm
                  )}
                </span>
              </span>
              <StatusBadge status={r.status} />
              <ChevronRight aria-hidden className='size-5 shrink-0' />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
