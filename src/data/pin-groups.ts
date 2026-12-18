export interface PinSpot {
  id: string
  /** Pixels on the map at the zoom in use */
  x: number
  y: number
  /** The most urgent pin gives its group the colour */
  priority: number
}

/**
 * Pins that would lie on top of each other become one group. The chosen pin always
 * stands alone. Pins at the very same polling unit stay together but are no cluster:
 * no zoom could ever pull them apart, so the map stands them side by side.
 */
export function groupPins<T extends PinSpot>(
  pins: T[],
  reach: number,
  selectedId?: string | null
): T[][] {
  const chosen = pins.find((pin) => pin.id === selectedId)
  const sameSpot = (a: T, b: T) => a.x === b.x && a.y === b.y
  const groups: T[][] = []
  const byUrgency = [...pins].sort((a, b) => b.priority - a.priority)
  for (const pin of byUrgency) {
    const open = groups.find(([lead]) => {
      if (sameSpot(lead, pin)) return true
      if (chosen && (sameSpot(lead, chosen) || sameSpot(pin, chosen))) {
        return false
      }
      return Math.hypot(lead.x - pin.x, lead.y - pin.y) < reach
    })
    if (open) open.push(pin)
    else groups.push([pin])
  }
  return groups
}

const DANGER_ORDER = ['Low', 'Medium', 'High', 'Critical']

/** Confirmed problems that are still on in this group, and the most serious of them */
export function liveInGroup<T extends { pulse?: string; word: string }>(
  group: T[]
): { live: number; worst?: T } {
  const live = group.filter((pin) => pin.pulse)
  const [worst] = [...live].sort(
    (a, b) => DANGER_ORDER.indexOf(b.word) - DANGER_ORDER.indexOf(a.word)
  )
  return { live: live.length, worst }
}

/** More than one place in it, so a tap can zoom in and pull it apart */
export const isCluster = (group: PinSpot[]) =>
  group.some((pin) => pin.x !== group[0].x || pin.y !== group[0].y)
