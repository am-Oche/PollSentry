import type { DangerLevel, ProblemCategory, ReportStatus } from '@/lib/api'

export interface PinLook {
  bg: string
  fg: string
}

/** Colours for the danger word the API sends. The word is always shown too. */
export const DANGER_LOOK: Record<DangerLevel, PinLook> = {
  Unconfirmed: { bg: '#fde68a', fg: '#1c1400' },
  Low: { bg: '#facc15', fg: '#1c1400' },
  Medium: { bg: '#f59e0b', fg: '#1c1400' },
  High: { bg: '#f97316', fg: '#1c0a00' },
  Critical: { bg: '#b91c1c', fg: '#ffffff' },
}

const CLOSED: PinLook = { bg: '#6b7280', fg: '#ffffff' }
export const ALL_GOOD: PinLook = { bg: '#15803d', fg: '#ffffff' }

/** Pin colour only. Violence is always red; finished or rejected is grey. */
export function pinLook(incident: {
  danger_level: DangerLevel
  category: ProblemCategory
  status: ReportStatus
  has_all_clear: boolean
}): PinLook {
  if (incident.has_all_clear || incident.status === 'rejected') return CLOSED
  if (incident.category === 'violence_intimidation') return DANGER_LOOK.Critical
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

/** Map legend, in words. */
export const PIN_LEGEND: (PinLook & { en: string; pcm: string })[] = [
  { ...ALL_GOOD, en: 'All good here', pcm: 'All good here' },
  { ...DANGER_LOOK.Unconfirmed, en: 'Unconfirmed', pcm: 'Never confirm' },
  { ...DANGER_LOOK.Low, en: 'Low', pcm: 'Low' },
  { ...DANGER_LOOK.Medium, en: 'Medium', pcm: 'Medium' },
  { ...DANGER_LOOK.High, en: 'High', pcm: 'High' },
  {
    ...DANGER_LOOK.Critical,
    en: 'Critical, or a fight',
    pcm: 'Critical, or fight',
  },
  { ...CLOSED, en: 'Finished or rejected', pcm: 'Don finish or dem reject am' },
]
