import { ALL_GOOD, DANGER_LOOK, pinLook, pinPulse } from '@/data/danger'
import { describe, expect, it } from 'vitest'
import type { DangerLevel } from '@/lib/api'

const incident = {
  danger_level: 'Low' as DangerLevel,
  category: 'late_start' as const,
  status: 'reported' as const,
  has_all_clear: false,
}

describe('map pin colours', () => {
  it('uses the danger word from the API and never green for a problem', () => {
    for (const level of Object.keys(DANGER_LOOK) as DangerLevel[]) {
      const look = pinLook({ ...incident, danger_level: level })
      expect(look).toEqual(DANGER_LOOK[level])
      expect(look.bg).not.toBe(ALL_GOOD.bg)
    }
  })

  it('shows a fight in red, and a finished or rejected problem in grey', () => {
    const fight = { ...incident, category: 'violence_intimidation' as const }
    expect(pinLook(fight)).toEqual(DANGER_LOOK.Critical)
    const closed = pinLook({ ...fight, has_all_clear: true })
    expect(closed).not.toEqual(DANGER_LOOK.Critical)
    expect(pinLook({ ...incident, status: 'rejected' })).toEqual(closed)
  })
})

describe('map pin ring', () => {
  it('rings only a confirmed, unfinished problem, in the colour of its level', () => {
    const base = { ...incident, danger_level: 'High' as const }
    for (const status of ['confirmed', 'alerted'] as const) {
      expect(pinPulse({ ...base, status })).toBe(DANGER_LOOK.High.bg)
      expect(pinPulse({ ...base, status, has_all_clear: true })).toBeUndefined()
    }
    for (const status of ['reported', 'rejected'] as const) {
      expect(pinPulse({ ...base, status })).toBeUndefined()
    }
    expect(
      pinPulse({ ...base, status: 'confirmed', danger_level: 'Unconfirmed' })
    ).toBeUndefined()
  })
})
