import { CHECKLIST_ITEMS, CHECKLIST_STRINGS } from '@/data/election-checklist'
import { beforeEach, describe, expect, it } from 'vitest'
import { render } from 'vitest-browser-react'
import { ElectionChecklist } from '@/components/election-checklist'

const LANGS = ['pcm', 'ha', 'yo', 'ig', 'en'] as const
const items = Object.values(CHECKLIST_ITEMS).flatMap((phases) =>
  Object.values(phases).flat()
)

describe('election-day checklist', () => {
  beforeEach(() => localStorage.clear())

  it('has every text in all 5 languages and unique ids', () => {
    for (const text of [
      ...items.map((item) => item.text),
      ...Object.values(CHECKLIST_STRINGS),
    ]) {
      for (const lang of LANGS) expect(text[lang].trim()).not.toBe('')
    }
    expect(new Set(items.map((item) => item.id)).size).toBe(items.length)
  })

  it('never mentions INEC, police, or EC8A', () => {
    const all = JSON.stringify([items, CHECKLIST_STRINGS])
    expect(all).not.toMatch(/inec|police|ec8a|result sheet/i)
  })

  it('saves ticks on the device only, restores them, and clears them', async () => {
    const first = await render(<ElectionChecklist lang='en' />)
    await first.getByLabelText('I have my voter card (PVC).').click()
    await expect
      .element(first.getByTestId('checklist-progress'))
      .toHaveTextContent('Done: 1/8')
    expect(localStorage.length).toBe(1)
    expect(localStorage.getItem('pollsentry_checklist_v1')).toBe('["v-card"]')
    await first.unmount()

    const second = await render(<ElectionChecklist lang='pcm' />)
    await expect
      .element(second.getByTestId('checklist-progress'))
      .toHaveTextContent('1/8')
    await second.getByTestId('checklist-clear').click()
    await expect
      .element(second.getByTestId('checklist-progress'))
      .toHaveTextContent('0/8')
  })
})
