import { describe, expect, it } from 'vitest'
import type { IncidentSummary, PublicAlert } from '@/lib/api'
import { buildActivity } from './activity'
import { liveInGroup } from './pin-groups'

const incident = (key: string, reports: string[], last: string) =>
  ({
    incident_key: key,
    report_ids: reports,
    last_reported_at: last,
  }) as IncidentSummary
const alert = (report: string, at: string, type: PublicAlert['alert_type']) =>
  ({ report_id: report, created_at: at, alert_type: type }) as PublicAlert

describe('buildActivity', () => {
  const incidents = [
    incident('a', ['1', '2'], '2026-12-03T08:00:00Z'),
    incident('b', ['3'], '2026-12-03T09:30:00Z'),
  ]

  it('puts the newest first and joins repeated alerts of one problem', () => {
    const lines = buildActivity(incidents, [
      alert('1', '2026-12-03T09:00:00Z', 'alert'),
      alert('2', '2026-12-03T09:05:00Z', 'alert'),
      alert('1', '2026-12-03T10:00:00Z', 'all_clear'),
    ])
    expect(lines.map((line) => line.id)).toEqual([
      'all_clear:a',
      'reported:b',
      'alert:a',
      'reported:a',
    ])
    expect(lines[2].at).toBe('2026-12-03T09:05:00Z')
  })

  it('leaves out an alert whose problem is not on the map', () => {
    expect(
      buildActivity([], [alert('9', '2026-12-03T09:00:00Z', 'alert')])
    ).toEqual([])
  })
})

describe('liveInGroup', () => {
  it('counts only confirmed problems and names the most serious', () => {
    const found = liveInGroup([
      { word: 'Low', pulse: 'x' },
      { word: 'Unconfirmed' },
      { word: 'Critical', pulse: 'x' },
      { word: 'All-Clear' },
    ])
    expect(found.live).toBe(2)
    expect(found.worst?.word).toBe('Critical')
  })

  it('says nothing for a group with no confirmed problem', () => {
    expect(liveInGroup([{ word: 'Unconfirmed' }]).live).toBe(0)
  })
})
