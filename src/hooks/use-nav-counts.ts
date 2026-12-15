import { useQuery } from '@tanstack/react-query'
import { useAlertReadStore } from '@/stores/alert-read-store'
import { getAlerts, getReports, type PublicAlert } from '@/lib/api'
import { useLanguage } from '@/context/language-provider'
import { useSession } from '@/hooks/use-session'

/** An alert and its All-Clear are two messages, so each has its own key */
export const alertKey = (alert: PublicAlert) =>
  `${alert.alert_type ?? 'alert'}:${alert.id}`

/** Every public alert, in the app language. Home and the menus share it. */
export function usePublicAlerts() {
  const { lang } = useLanguage()
  const { demo, token } = useSession()
  return useQuery({
    queryKey: ['alerts', lang, 'all', demo, Boolean(token)],
    queryFn: () => getAlerts({ lang }, token),
  })
}

/** Numbers on the menu: alerts not read on this phone, reports nobody confirmed */
export function useNavCounts() {
  const { demo, role, token, user } = useSession()
  const read = useAlertReadStore((s) => s.read)
  const alertsQuery = usePublicAlerts()
  const reportsQuery = useQuery({
    queryKey: ['reports', 'confirm-screen', demo, Boolean(token)],
    queryFn: () => getReports(undefined, token),
    enabled: role === 'observer',
  })
  const alerts = (alertsQuery.data?.items ?? []).filter(
    (alert) => !read.includes(alertKey(alert))
  ).length
  const confirm =
    role === 'observer'
      ? (reportsQuery.data?.items ?? []).filter(
          (r) => r.status === 'reported' && r.reporter_id !== user?.id
        ).length
      : 0
  return { alerts, confirm }
}
