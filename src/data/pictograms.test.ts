import {
  getAvailablePictogramLanguages,
  PICTOGRAM_CATEGORIES,
  SEVERITY_SCALE,
} from '@/data/pictograms'
import { describe, expect, it } from 'vitest'

describe('picture picker', () => {
  it('has 6 problems, 4 danger levels and 5 languages, always with words', () => {
    const langs = getAvailablePictogramLanguages()
    expect(langs).toEqual(['pcm', 'ha', 'yo', 'ig', 'en'])
    expect(PICTOGRAM_CATEGORIES).toHaveLength(6)
    expect(SEVERITY_SCALE).toHaveLength(4)
    for (const lang of langs) {
      for (const item of PICTOGRAM_CATEGORIES) {
        expect(item.translations[lang]?.shortLabel.trim()).toBeTruthy()
      }
      for (const item of SEVERITY_SCALE) {
        expect(item.translations[lang]?.trim()).toBeTruthy()
      }
    }
  })
})
