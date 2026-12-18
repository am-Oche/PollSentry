import { QUEUE_WORDS } from '@/data/labels'
import type { AllGoodSummary, QueueLevel } from '@/lib/api'
import { useLanguage } from '@/context/language-provider'

export const QUEUE_LEVELS: QueueLevel[] = ['short', 'medium', 'long']

/** Grouped count for one polling unit, in words. Empty when nobody tapped. */
export function useAllGoodWords() {
  const { t } = useLanguage()
  return (summary?: AllGoodSummary): string => {
    if (!summary?.total || !summary.latest_at) return ''
    const queues = QUEUE_LEVELS.filter((level) => summary[level] > 0)
      .map(
        (level) =>
          `${t(QUEUE_WORDS[level].en, QUEUE_WORDS[level].pcm)} (${summary[level]})`
      )
      .join(', ')
    const time = new Date(summary.latest_at).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    })
    return `${summary.total} · ${t('Queue', 'Queue')}: ${queues} · ${t('Last tap', 'Last tap')} ${time}`
  }
}
