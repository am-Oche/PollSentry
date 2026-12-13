import { useQuery } from '@tanstack/react-query'
import { getPollingUnits, type PollingUnit } from '@/lib/api'
import { useSession } from '@/hooks/use-session'

/** The polling unit saved on this account, with its real name. */
export function useMyUnit(): PollingUnit | undefined {
  const { demo, user } = useSession()
  const code = user?.polling_unit_code
  const { data } = useQuery({
    queryKey: ['polling-units', 'mine', demo, code],
    queryFn: () => getPollingUnits({ q: code ?? '' }),
    enabled: Boolean(code),
  })
  return data?.items.find((unit) => unit.code === code)
}
