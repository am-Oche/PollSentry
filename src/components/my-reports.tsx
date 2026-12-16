import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { CATEGORY_WORDS } from '@/data/labels'
import { ChevronRight, Megaphone } from 'lucide-react'
import { getReports } from '@/lib/api'
import { timeAgo } from '@/lib/time-ago'
import { useLanguage } from '@/context/language-provider'
import { useSession } from '@/hooks/use-session'
import { Button } from '@/components/ui/button'
import { LoadingRows, LoadProblem } from '@/components/load-problem'
import { StatusBadge } from '@/components/status-badge'

/** Your own reports. The server only ever tells you which ones are yours. */
export function MyReports({ page = false }: { page?: boolean }) {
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
  if (!mine.length) {
    if (!page) return null
    if (query.isPending) return <LoadingRows />
    if (query.isError) {
      return (
        <LoadProblem
          error={query.error}
          busy={query.isFetching}
          onRetry={() => void query.refetch()}
        />
      )
    }
    return (
      <section data-testid='my-reports-empty' className='border-y py-5'>
        <p>
          {t(
            'You have not reported anything yet.',
            'You never report anything yet.'
          )}
        </p>
        <Button asChild className='mt-4'>
          <Link to='/report'>
            <Megaphone />
            {t('Report a problem', 'Report wahala')}
          </Link>
        </Button>
      </section>
    )
  }

  return (
    <section aria-labelledby='mine-title' data-testid='my-reports'>
      <h2
        id='mine-title'
        className={page ? 'sr-only' : 'mb-3 text-lg font-bold'}
      >
        {t('My reports', 'My reports')}
      </h2>
      <ul className='divide-y border-y'>
        {(page ? mine : mine.slice(0, 5)).map((r) => (
          <li key={r.id}>
            <Link
              to='/my-report/$id'
              params={{ id: r.id }}
              className='flex min-h-16 press-row items-center gap-3 py-3 outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-inset'
            >
              <span className='min-w-0 flex-1'>
                <span className='block font-semibold'>
                  {r.polling_unit_name}
                </span>
                <span className='block text-sm text-muted-foreground'>
                  {t(
                    CATEGORY_WORDS[r.category].en,
                    CATEGORY_WORDS[r.category].pcm
                  )}{' '}
                  · {timeAgo(r.created_at, t)}
                </span>
                <span className='mt-1.5 block'>
                  <StatusBadge status={r.status} />
                </span>
              </span>
              <ChevronRight
                aria-hidden
                className='size-5 shrink-0 text-muted-foreground'
              />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
