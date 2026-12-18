import type { IncidentSummary } from '@/lib/api'

export type MapFilter = 'all' | 'nearby' | 'confirmed' | 'alerts' | 'all_clear'

export const MAP_FILTERS: { value: MapFilter; en: string; pcm: string }[] = [
  { value: 'all', en: 'All', pcm: 'All' },
  { value: 'nearby', en: 'Nearby', pcm: 'Near me' },
  { value: 'confirmed', en: 'Confirmed', pcm: 'Don confirm' },
  { value: 'alerts', en: 'Alerts', pcm: 'Alerts' },
  { value: 'all_clear', en: 'All-Clear', pcm: 'All-Clear' },
]

export const NEARBY_KM = 10

export interface Place {
  latitude: number
  longitude: number
}

export function distanceKm(a: Place, b: Place): number {
  const rad = (deg: number) => (deg * Math.PI) / 180
  const h =
    Math.sin(rad(b.latitude - a.latitude) / 2) ** 2 +
    Math.cos(rad(a.latitude)) *
      Math.cos(rad(b.latitude)) *
      Math.sin(rad(b.longitude - a.longitude) / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(h))
}

/** "850 m" or "3.2 km". Round numbers, because the line is straight and no road. */
export function farWords(km: number): string {
  if (km < 0.995) return `${Math.max(10, Math.round(km * 100) * 10)} m`
  return km < 10 ? `${km.toFixed(1)} km` : `${Math.round(km)} km`
}

/** An alert that is still on. After the All-Clear it is not one any more. */
export const isLiveAlert = (inc: IncidentSummary) =>
  inc.status === 'alerted' && !inc.has_all_clear

/** Confirmed, still on, and a danger to people. No words may lead a person there. */
export const isUnsafe = (inc: IncidentSummary) =>
  (inc.status === 'confirmed' || inc.status === 'alerted') &&
  !inc.has_all_clear &&
  (inc.category === 'violence_intimidation' ||
    inc.danger_level === 'High' ||
    inc.danger_level === 'Critical')

export function matchesFilter(
  inc: IncidentSummary,
  filter: MapFilter,
  from: Place | undefined
): boolean {
  switch (filter) {
    case 'nearby':
      return Boolean(from && distanceKm(from, inc) <= NEARBY_KM)
    case 'confirmed':
      return inc.status === 'confirmed' && !inc.has_all_clear
    case 'alerts':
      return isLiveAlert(inc)
    case 'all_clear':
      return inc.has_all_clear
    default:
      return true
  }
}

function rank(inc: IncidentSummary): number {
  if (isLiveAlert(inc)) return 0
  if (inc.has_all_clear) return 3
  if (inc.status === 'confirmed') return 1
  return inc.status === 'reported' ? 2 : 4
}

/** Live alerts first, then nearest, then newest */
export function sortIncidents(
  incidents: IncidentSummary[],
  from: Place | undefined
): IncidentSummary[] {
  return [...incidents].sort(
    (a, b) =>
      rank(a) - rank(b) ||
      (from ? distanceKm(from, a) - distanceKm(from, b) : 0) ||
      b.last_reported_at.localeCompare(a.last_reported_at)
  )
}
