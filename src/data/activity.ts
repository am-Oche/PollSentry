import type { IncidentSummary, PublicAlert } from '@/lib/api'

export interface Activity {
  id: string
  kind: 'reported' | 'alert' | 'all_clear'
  at: string
  incident: IncidentSummary
}

/**
 * What happened, newest first, from the two public lists. One line for each problem
 * and kind, so ten reports of the same problem are one line. Never a person's name.
 * The server does not say when a report was confirmed, so there is no line for that.
 */
export function buildActivity(
  incidents: IncidentSummary[],
  alerts: PublicAlert[],
  most = 12
): Activity[] {
  const lines = new Map<string, Activity>()
  const add = (
    kind: Activity['kind'],
    at: string,
    incident: IncidentSummary
  ) => {
    const id = `${kind}:${incident.incident_key}`
    const old = lines.get(id)
    if (!old || old.at < at) lines.set(id, { id, kind, at, incident })
  }
  for (const incident of incidents) {
    add('reported', incident.last_reported_at, incident)
  }
  for (const alert of alerts) {
    const incident = incidents.find((i) =>
      i.report_ids.includes(alert.report_id)
    )
    if (!incident) continue
    add(
      alert.alert_type === 'all_clear' ? 'all_clear' : 'alert',
      alert.created_at,
      incident
    )
  }
  return [...lines.values()]
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, most)
}
