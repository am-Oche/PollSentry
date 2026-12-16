import {
  farWords,
  isUnsafe,
  matchesFilter,
  sortIncidents,
} from '@/data/map-filters'
import { describe, expect, it } from 'vitest'
import type { IncidentSummary } from '@/lib/api'

const make = (over: Partial<IncidentSummary>) =>
  ({
    incident_key: 'a',
    latitude: 9.07,
    longitude: 7.47,
    status: 'reported',
    has_all_clear: false,
    last_reported_at: '2026-12-15T08:00:00Z',
    ...over,
  }) as IncidentSummary

describe('home map filters', () => {
  it('does not call a finished alert an alert', () => {
    const live = make({ status: 'alerted' })
    const done = make({ status: 'alerted', has_all_clear: true })
    expect(matchesFilter(live, 'alerts', undefined)).toBe(true)
    expect(matchesFilter(done, 'alerts', undefined)).toBe(false)
    expect(matchesFilter(done, 'all_clear', undefined)).toBe(true)
  })

  it('calls a place unsafe only while a confirmed danger is still on', () => {
    const fight = {
      category: 'violence_intimidation',
      danger_level: 'Low',
    } as const
    const of = (over: object) => isUnsafe(make({ ...fight, ...over }))
    expect(of({ status: 'alerted' })).toBe(true)
    expect(of({ status: 'confirmed' })).toBe(true)
    expect(of({ status: 'reported' })).toBe(false)
    expect(of({ status: 'alerted', has_all_clear: true })).toBe(false)
    expect(of({ status: 'alerted', category: 'late_start' })).toBe(false)
  })

  it('shows nearby only when it knows a place to measure from', () => {
    const here = { latitude: 9.07, longitude: 7.47 }
    expect(matchesFilter(make({}), 'nearby', undefined)).toBe(false)
    expect(matchesFilter(make({}), 'nearby', here)).toBe(true)
    expect(matchesFilter(make({ latitude: 9.4 }), 'nearby', here)).toBe(false)
  })

  it('puts a live alert first and a rejected report last', () => {
    const order = sortIncidents(
      [
        make({ incident_key: 'rejected', status: 'rejected' }),
        make({ incident_key: 'waiting' }),
        make({ incident_key: 'alert', status: 'alerted' }),
      ],
      undefined
    ).map((inc) => inc.incident_key)
    expect(order).toEqual(['alert', 'waiting', 'rejected'])
  })
})

describe('farWords', () => {
  it('says metres when near and kilometres when far', () => {
    expect(farWords(0)).toBe('10 m')
    expect(farWords(0.376)).toBe('380 m')
    expect(farWords(0.999)).toBe('1.0 km')
    expect(farWords(1.14)).toBe('1.1 km')
    expect(farWords(23.6)).toBe('24 km')
  })
})
