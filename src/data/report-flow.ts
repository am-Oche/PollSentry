import type { PollingUnit, ProblemCategory, Severity } from '@/lib/api'

/** A person starts with the picture: it is the easiest question. */
export const REPORT_STEPS = ['picture', 'unit', 'proof', 'send'] as const
export type ReportStep = (typeof REPORT_STEPS)[number]
/** The guided demo asks the place first, because its recorded voice says so. */
export const GUIDE_STEPS: readonly ReportStep[] = [
  'unit',
  'picture',
  'proof',
  'send',
]

export const toReportStep = (value: unknown) =>
  REPORT_STEPS.find((step) => step === value)

// Same rule as the server
export const MIN_LETTERS = 5

export interface ReportAnswers {
  category: ProblemCategory | null
  severity: Severity | null
  unit: PollingUnit | null
  words: string
  photo: File | null
  video: File | null
  voice: { blob: Blob; url: string } | null
}

export type Missing = 'category' | 'severity' | 'unit' | 'words'

/** The first thing this step still needs, or null when it is complete */
export function missingIn(
  step: ReportStep,
  answers: ReportAnswers
): Missing | null {
  switch (step) {
    case 'picture':
      if (!answers.category) return 'category'
      return answers.severity ? null : 'severity'
    case 'unit':
      return answers.unit ? null : 'unit'
    case 'proof': {
      const file = answers.photo || answers.video || answers.voice
      return file || answers.words.trim().length >= MIN_LETTERS ? null : 'words'
    }
    default:
      return null
  }
}

/** A link or a page reload may ask for a late step. Never jump over a missing answer. */
export function allowedStep(
  wanted: ReportStep,
  answers: ReportAnswers
): ReportStep {
  const before = REPORT_STEPS.slice(0, REPORT_STEPS.indexOf(wanted))
  return before.find((step) => missingIn(step, answers)) ?? wanted
}
