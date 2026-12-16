import { nextStop, sheetHeights, stopAfterDrag } from '@/data/sheet-stops'
import { describe, expect, it } from 'vitest'

describe('home sheet stops', () => {
  it('rests at 200 pixels or more, 50 and 92 percent', () => {
    expect(sheetHeights(1000, 2000)).toEqual({
      peek: 200,
      half: 500,
      full: 920,
    })
  })

  it('never goes over the top bar, and stays in order on a short phone', () => {
    for (const room of [400, 504, 676, 780]) {
      const { peek, half, full } = sheetHeights(room, room - 120)
      expect(full).toBeLessThanOrEqual(room - 120)
      expect(peek).toBeLessThanOrEqual(half)
      expect(half).toBeLessThanOrEqual(full)
    }
  })

  it('goes to the nearest stop after a drag, or the next one after a flick', () => {
    const heights = { peek: 150, half: 400, full: 700 }
    expect(stopAfterDrag(heights, 380, 0)).toBe('half')
    expect(stopAfterDrag(heights, 200, -900)).toBe('half')
    expect(stopAfterDrag(heights, 390, 1500)).toBe('peek')
  })

  it('goes round when the handle is tapped', () => {
    expect(nextStop('peek')).toBe('half')
    expect(nextStop('half')).toBe('full')
    expect(nextStop('full')).toBe('peek')
  })
})
