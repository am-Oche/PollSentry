import { useQuery } from '@tanstack/react-query'
import { useMyUnitStore } from '@/stores/my-unit-store'
import { getPollingUnits, type PollingUnit } from '@/lib/api'
import { useSession } from '@/hooks/use-session'

/** The polling unit the person said yes to on this phone, or the one on the account. */
export function useMyUnit(): PollingUnit | undefined {
  const { demo, user } = useSession()
  const chosen = useMyUnitStore((s) => (demo ? s.demo : s.real))
  const code = chosen ?? user?.polling_unit_code
  const { data } = useQuery({
    queryKey: ['polling-units', 'mine', demo, code],
    queryFn: () => getPollingUnits({ q: code ?? '' }),
    enabled: Boolean(code),
  })
  return data?.items.find((unit) => unit.code === code)
}
