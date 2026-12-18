type T = (en: string, pcm: string) => string

/** Nigeria time, also on a phone set to another country */
const LAGOS = 'Africa/Lagos'

/** "12 min ago". Older than a day: the date. */
export function timeAgo(iso: string, t: T): string {
  const minutes = minutesSince(iso)
  if (minutes < 1) return t('Just now', 'Just now')
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} hr ago`
  return new Date(iso).toLocaleDateString([], {
    day: 'numeric',
    month: 'short',
    timeZone: LAGOS,
  })
}

export const minutesSince = (iso: string) =>
  Math.floor((Date.now() - new Date(iso).getTime()) / 60_000)

/** "14:32 WAT" */
export const clock = (when: string | number) => `${hours(when)} WAT`

const hours = (when: string | number) =>
  new Date(when).toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: LAGOS,
  })

const day = (when: string | number, year?: 'numeric') =>
  new Date(when).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year,
    timeZone: LAGOS,
  })

/** "3 Dec 2026, 11:18 WAT" */
export const fullTime = (iso: string) => `${day(iso, 'numeric')}, ${clock(iso)}`

/** "11:18" today, "3 Dec 11:18" on any other day */
export const shortTime = (iso: string) =>
  day(iso) === day(Date.now()) ? hours(iso) : `${day(iso)} ${hours(iso)}`
