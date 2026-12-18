import { afterEach, describe, expect, it } from 'vitest'
import {
  EMPTY_DRAFT,
  loadDrafts,
  useReportDraftStore,
} from '@/stores/report-draft-store'

const { update, clear } = useReportDraftStore.getState()
const draft = (key: 'real' | 'demo' | 'guide') =>
  useReportDraftStore.getState().drafts[key]

afterEach(() => {
  clear('real')
  clear('demo')
  clear('guide')
})

describe('unfinished report', () => {
  it('keeps real, demo and guided answers apart', () => {
    update('demo', { words: 'demo words' })
    update('guide', { words: 'guide words' })
    expect(draft('real')).toEqual(EMPTY_DRAFT)
    expect(draft('demo').words).toBe('demo words')
    const saved = sessionStorage.getItem('pollsentry_report_draft_v1')!
    expect(saved).not.toContain('guide words')
  })

  it('after a page reload keeps the words and says the photo is gone', () => {
    update('real', { words: 'hello', photo: new File(['x'], 'a.jpg') })
    expect(draft('real').lostFile).toBe(false)
    const { real } = loadDrafts()
    expect(real).toMatchObject({ words: 'hello', photo: null, lostFile: true })
    // A new photo takes the place of the lost one
    update('real', { ...real, photo: new File(['x'], 'b.jpg') })
    expect(draft('real').lostFile).toBe(false)
  })
})
