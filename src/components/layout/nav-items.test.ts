import { describe, expect, it } from 'vitest'
import { activePhoneTab, phoneTabs } from '@/components/layout/nav-items'

describe('phone bottom bar', () => {
  it('gives each person their own work tab, always four beside REPORT', () => {
    const work = (['voter', 'observer', 'admin', null] as const).map((role) => {
      expect(phoneTabs(role)).toHaveLength(4)
      return phoneTabs(role)[2].url
    })
    expect(work).toEqual(['/my-report', '/confirm', '/admin', '/my-report'])
  })

  it('lights the tab of the page that is open', () => {
    expect(activePhoneTab('/my-report/abc', 'voter')).toBe('/my-report')
    expect(activePhoneTab('/confirm', 'observer')).toBe('/confirm')
    expect(activePhoneTab('/confirm', 'admin')).toBe('/admin')
    expect(activePhoneTab('/report', 'voter')).toBe('/report')
    expect(activePhoneTab('/help', 'voter')).toBe('/profile')
  })
})
