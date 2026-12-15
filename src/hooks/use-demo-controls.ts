import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { useDemoStore } from '@/stores/demo-store'
import { useReportDraftStore } from '@/stores/report-draft-store'
import { resetDemo } from '@/lib/api'

function forgetDemoDraft() {
  useReportDraftStore.getState().clear('demo')
  useReportDraftStore.getState().clear('guide')
}

/** Demo Mode on, off, and back to clean sample data. */
export function useDemoControls() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const { setEnabled, restartTour } = useDemoStore()

  async function start() {
    setEnabled(true)
    await queryClient.resetQueries()
    await navigate({ to: '/home' })
  }

  async function leave() {
    setEnabled(false)
    forgetDemoDraft()
    await queryClient.resetQueries()
    await navigate({ to: '/' })
  }

  async function reset() {
    await resetDemo()
    forgetDemoDraft()
    restartTour()
    await queryClient.resetQueries()
    await navigate({ to: '/home' })
  }

  return { start, leave, reset }
}
