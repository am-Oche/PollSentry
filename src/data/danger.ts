import type { DangerLevel, ReportStatus } from '@/lib/api'

export interface PinLook {
  bg: string
  fg: string
  /** Pin border, white when not given */
  edge?: string
}

/** Colours for the danger word the API sends. The word is always shown too. */
export const DANGER_LOOK: Record<DangerLevel, PinLook> = {
  // Hollow: nobody has confirmed it, so it must never look as strong as an alert
  Unconfirmed: {
    bg: 'var(--pin-open)',
    fg: 'var(--pin-open-text)',
    edge: 'var(--pin-open-edge)',
  },
  Low: { bg: 'var(--danger-low)', fg: 'var(--danger-text)' },
  Medium: { bg: 'var(--danger-medium)', fg: 'var(--danger-text)' },
  High: { bg: 'var(--danger-high)', fg: 'var(--danger-text)' },
  Critical: { bg: 'var(--danger-critical)', fg: 'var(--pin-text)' },
}

const CLOSED: PinLook = { bg: 'var(--pin-closed)', fg: 'var(--pin-text)' }
export const ALL_GOOD: PinLook = {
  bg: 'var(--pin-good)',
  fg: 'var(--pin-text)',
}
export const PLAIN_PIN: PinLook = {
  bg: 'var(--pin-unit)',
  fg: 'var(--pin-text)',
}

/** Pin colour only: the API's danger word, or grey when finished or rejected. */
export function pinLook(incident: {
  danger_level: DangerLevel
  status: ReportStatus
  has_all_clear: boolean
}): PinLook {
  if (incident.has_all_clear || incident.status === 'rejected') return CLOSED
  return DANGER_LOOK[incident.danger_level]
}

/**
 * A confirmed problem that is not finished gets a slow ring on the map. The colour
 * is the danger level from the API. Unconfirmed and finished pins stay still.
 */
export function pinPulse(incident: {
  danger_level: DangerLevel
  status: ReportStatus
  has_all_clear: boolean
}): string | undefined {
  const live = incident.status === 'confirmed' || incident.status === 'alerted'
  if (!live || incident.has_all_clear) return undefined
  if (incident.danger_level === 'Unconfirmed') return undefined
  return DANGER_LOOK[incident.danger_level].bg
}

/** Broken edge while nobody confirmed it, a still green tick after the All-Clear */
export function pinState(incident: {
  status: ReportStatus
  has_all_clear: boolean
}): 'open' | 'over' | undefined {
  if (incident.has_all_clear) return 'over'
  return incident.status === 'reported' ||
    incident.status === 'rejection_pending_review'
    ? 'open'
    : undefined
}

/** Which pin lies on top: live alert, confirmed, not confirmed, finished */
export function pinPriority(incident: {
  status: ReportStatus
  has_all_clear: boolean
}): number {
  if (incident.has_all_clear || incident.status === 'rejected') return 1
  if (incident.status === 'alerted') return 4
  return incident.status === 'confirmed' ? 3 : 2
}

/** Map legend, in words. */
export const PIN_LEGEND: (PinLook & { en: string; pcm: string })[] = [
  { ...ALL_GOOD, en: 'All good here', pcm: 'All good here' },
  { ...DANGER_LOOK.Unconfirmed, en: 'Unconfirmed', pcm: 'Never confirm' },
  { ...DANGER_LOOK.Low, en: 'Low', pcm: 'Low' },
  { ...DANGER_LOOK.Medium, en: 'Medium', pcm: 'Medium' },
  { ...DANGER_LOOK.High, en: 'High', pcm: 'High' },
  {
    ...DANGER_LOOK.Critical,
    en: 'Critical',
    pcm: 'Critical',
  },
  { ...CLOSED, en: 'Finished or rejected', pcm: 'Don finish or dem reject am' },
]
