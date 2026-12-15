import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { toggleWitness } from '@/lib/api'
import { plainError } from '@/lib/plain-error'
import { useLanguage } from '@/context/language-provider'
import { useSession } from '@/hooks/use-session'

/** "I saw it too": only a count. It never confirms a report. */
export function useWitness() {
  const { t } = useLanguage()
  const { demo, token } = useSession()
  const queryClient = useQueryClient()
  const mutation = useMutation({
    mutationFn: (reportId: string) => toggleWitness(reportId, token),
    onSuccess: (res) => {
      for (const key of ['incidents', 'reports', 'alerts']) {
        queryClient.invalidateQueries({ queryKey: [key] })
      }
      queryClient.invalidateQueries({ queryKey: ['report', res.report_id] })
      toast.success(
        res.witnessed_by_me
          ? t(
              'Added. Your name is not shown.',
              'E don add. Nobody see your name.'
            )
          : t('Removed.', 'E don comot.')
      )
    },
    onError: (err) => toast.error(plainError(err, t)),
  })

  function tap(reportId: string, onDone?: () => void) {
    if (!demo && !token) {
      toast.info(
        t(
          'Sign in first. Your name is never shown.',
          'Abeg login first. Nobody go see your name.'
        )
      )
      return
    }
    mutation.mutate(reportId, { onSuccess: onDone })
  }

  return { tap, pending: mutation.isPending }
}
