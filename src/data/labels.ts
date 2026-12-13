import type { ProblemCategory, QueueLevel, Role, Severity } from '@/lib/api'

type Words = { en: string; pcm: string }

/** Plain words for API values, used on every screen. */
export const CATEGORY_WORDS: Record<ProblemCategory, Words> = {
  vote_buying: { en: 'Vote buying', pcm: 'Dem dey buy vote' },
  violence_intimidation: { en: 'Fight or threat', pcm: 'Fight or threat' },
  missing_materials: { en: 'Missing materials', pcm: 'Materials no dey' },
  late_start: { en: 'Late start', pcm: 'Voting start late' },
  fake_inec_notice: { en: 'Fake notice', pcm: 'Fake notice' },
  other: { en: 'Other problem', pcm: 'Another wahala' },
}

export const SEVERITY_WORDS: Record<Severity, Words> = {
  low: { en: 'Small', pcm: 'Small' },
  medium: { en: 'Medium', pcm: 'Medium' },
  high: { en: 'Serious', pcm: 'E serious' },
  critical: { en: 'Very serious', pcm: 'E serious well well' },
}

export const QUEUE_WORDS: Record<QueueLevel, Words> = {
  short: { en: 'Short', pcm: 'Short' },
  medium: { en: 'Medium', pcm: 'Medium' },
  long: { en: 'Long', pcm: 'Long' },
}

export const ROLE_WORDS: Record<Role, Words> = {
  voter: { en: 'Voter', pcm: 'Voter' },
  observer: { en: 'Observer', pcm: 'Observer' },
  admin: { en: 'Team admin', pcm: 'Team admin' },
}
