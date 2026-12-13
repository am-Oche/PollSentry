import {
  REPORT_STAGES,
  stepVoice,
  TOUR_STEPS,
  VOICE_LANGS,
} from '@/data/demo-tour'
import { describe, expect, it } from 'vitest'

describe('demo guide', () => {
  it('has 10 steps with words in English and Pidgin', () => {
    expect(TOUR_STEPS).toHaveLength(10)
    for (const { title, script } of TOUR_STEPS) {
      for (const words of [title, script]) {
        expect(words.en.trim()).not.toBe('')
        expect(words.pcm.trim()).not.toBe('')
      }
    }
  })

  it('goes voter, then observer, then admin, and the report never goes back', () => {
    const order = ['voter', 'observer', 'admin']
    const roles = TOUR_STEPS.map((s) => order.indexOf(s.role))
    const stages = TOUR_STEPS.map((s) => REPORT_STAGES.indexOf(s.stage))
    for (const list of [roles, stages]) {
      expect(list).toEqual([...list].sort((a, b) => a - b))
    }
    expect(new Set(roles)).toEqual(new Set([0, 1]))
    // The admin only looks, at the very end
    const admin = TOUR_STEPS.flatMap((s, i) =>
      s.cues.filter((c) => c.asAdmin).map(() => i)
    )
    expect(admin).toEqual([9])
    // The voter part can only report: confirming needs the observer
    for (const step of TOUR_STEPS.filter((s) => s.role === 'voter')) {
      expect(['none', 'reported']).toContain(step.stage)
    }
  })

  it('moves in order, and only the observer taps confirm, alert or All-Clear', () => {
    for (const { role, cues } of TOUR_STEPS) {
      expect(cues.length).toBeGreaterThan(0)
      const times = cues.map((c) => c.at)
      expect(times).toEqual([...times].sort((a, b) => a - b))
      expect(times.every((at) => at >= 0 && at < 1)).toBe(true)
      for (const { find, tap } of cues) {
        if (tap && /confirm-button|alert-button|all-clear/.test(find)) {
          expect(role).toBe('observer')
        }
      }
    }
  })

  it('has a real sound file for every step', async () => {
    for (const lang of VOICE_LANGS) {
      for (const i of TOUR_STEPS.keys()) {
        const { voice, url } = stepVoice(lang, i)
        expect(voice).toBe(lang)
        const res = await fetch(url)
        expect(res.headers.get('content-type')).toContain('audio')
      }
    }
  })

  it('says the voice is English when Pidgin is not recorded', () => {
    expect(stepVoice('pcm', 0)).toEqual({
      voice: 'en',
      url: '/audio/demo/en-1.mp3',
    })
  })
})
