import { useQuery } from '@tanstack/react-query'
import { useDemoStore } from '@/stores/demo-store'
import { healthCheck } from '@/lib/api'
import { useLanguage } from '@/context/language-provider'

export function ApiStatus() {
  const { t } = useLanguage()
  const { enabled: demoEnabled } = useDemoStore()
  const healthQuery = useQuery({
    queryKey: ['health'],
    queryFn: healthCheck,
    retry: 1,
    staleTime: 30_000,
  })
  const ok = !demoEnabled && healthQuery.data?.ok

  return (
    <span className='inline-flex items-center gap-2'>
      <span
        aria-hidden
        className={
          ok ? 'size-2 rounded-full bg-brand' : 'size-2 rounded-full bg-amber'
        }
      />
      {demoEnabled
        ? t('Demo Mode (sample data)', 'Demo Mode (sample data)')
        : ok
          ? t('Live data connected', 'Live data dey online')
          : healthQuery.isLoading
            ? t('Checking live data...', 'Dey check live data...')
            : t('Live data not reachable', 'Live data no reach')}
    </span>
  )
}
