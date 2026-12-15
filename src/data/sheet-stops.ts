export type SheetStop = 'peek' | 'half' | 'full'

const ORDER: SheetStop[] = ['peek', 'half', 'full']

/** How tall the sheet is at each stop, in pixels, for this much room */
export function sheetHeights(
  room: number,
  /** Highest the sheet may go: the top bar, or the chosen pin, stays visible */
  most: number
): Record<SheetStop, number> {
  const full = Math.max(180, Math.min(room * 0.92, most))
  const half = Math.min(room * 0.5, full)
  // The first card must still fit on a short phone
  const peek = Math.min(Math.max(room * 0.18, 180), half)
  return {
    peek: Math.round(peek),
    half: Math.round(half),
    full: Math.round(full),
  }
}

/** Tapping the handle: up, up, then back down */
export function nextStop(stop: SheetStop): SheetStop {
  return ORDER[(ORDER.indexOf(stop) + 1) % ORDER.length]
}

/** Where the sheet rests after a drag. A quick flick counts as a longer drag. */
export function stopAfterDrag(
  heights: Record<SheetStop, number>,
  height: number,
  /** Pixels per second, down is more than zero */
  speed: number
): SheetStop {
  const aim = height - speed * 0.2
  return ORDER.reduce((best, stop) =>
    Math.abs(heights[stop] - aim) < Math.abs(heights[best] - aim) ? stop : best
  )
}
