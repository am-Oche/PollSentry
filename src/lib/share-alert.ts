import { toast } from 'sonner'
import { useDemoStore } from '@/stores/demo-store'
import type { PublicAlert } from '@/lib/api'

type T = (en: string, pcm: string) => string

/** Opens the phone's own share sheet. The text never has a name or a phone number. */
export async function shareAlert(alert: PublicAlert, t: T) {
  const prefix =
    alert.alert_type === 'all_clear'
      ? 'PollSentry ALL-CLEAR'
      : 'PollSentry Alert'
  // A sample must never look like a real alert in somebody's chat
  const demo = useDemoStore.getState().enabled ? 'DEMO, NOT REAL. ' : ''
  const text = `${demo}${prefix} (${alert.polling_unit_name}): ${alert.text}`
  const url = `${window.location.origin}/alerts?alert=${encodeURIComponent(`${alert.alert_type ?? 'alert'}:${alert.id}`)}`
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share({
        title: `${demo}${prefix}: ${alert.polling_unit_name}`,
        text,
        url,
      })
      return
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return
    }
  }
  try {
    await navigator.clipboard.writeText(`${text}\n${url}`)
    toast.success(
      t(
        'Alert copied to clipboard for sharing.',
        'Alert don copy so you fit share am.'
      )
    )
  } catch {
    toast.info(text)
  }
}
