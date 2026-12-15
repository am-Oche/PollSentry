type T = (en: string, pcm: string) => string

/** "12 min ago". Older than a day: the date. */
export function timeAgo(iso: string, t: T): string {
  const minutes = Math.floor((Date.now() - new Date(iso).getTime()) / 60_000)
  if (minutes < 1) return t('Just now', 'Just now')
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} hr ago`
  return new Date(iso).toLocaleDateString([], {
    day: 'numeric',
    month: 'short',
  })
}

/** "Dec 3, 2026, 11:18 AM" */
export const fullTime = (iso: string) =>
  new Date(iso).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })
