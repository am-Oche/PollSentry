import {
  allowedStep,
  GUIDE_STEPS,
  missingIn,
  REPORT_STEPS,
  type ReportAnswers,
} from '@/data/report-flow'
import { describe, expect, it } from 'vitest'
import type { PollingUnit } from '@/lib/api'

const none: ReportAnswers = {
  category: null,
  severity: null,
  unit: null,
  words: '',
  photo: null,
  video: null,
  voice: null,
}
const picture = { category: 'late_start', severity: 'high' } as const
const unit = { code: 'FCT/AMAC/01/001' } as PollingUnit

describe('report steps', () => {
  it('starts with the picture, but the guided demo starts with the place', () => {
    expect(REPORT_STEPS[0]).toBe('picture')
    expect(GUIDE_STEPS[0]).toBe('unit')
    expect([...GUIDE_STEPS].sort()).toEqual([...REPORT_STEPS].sort())
  })

  it('says what is missing in each step', () => {
    expect(missingIn('picture', none)).toBe('category')
    expect(missingIn('picture', { ...none, category: 'other' })).toBe(
      'severity'
    )
    expect(missingIn('unit', none)).toBe('unit')
    expect(missingIn('proof', { ...none, words: '  abc ' })).toBe('words')
    expect(missingIn('proof', { ...none, words: 'abcde' })).toBeNull()
    expect(
      missingIn('proof', { ...none, photo: new File([], 'a.jpg') })
    ).toBeNull()
  })

  it('never opens a step when an earlier answer is missing', () => {
    expect(allowedStep('send', none)).toBe('picture')
    expect(allowedStep('send', { ...none, ...picture })).toBe('unit')
    expect(allowedStep('send', { ...none, ...picture, unit })).toBe('proof')
    const all = { ...none, ...picture, unit, words: 'People dey wait' }
    expect(allowedStep('send', all)).toBe('send')
    expect(allowedStep('picture', none)).toBe('picture')
  })
})
