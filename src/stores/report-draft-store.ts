import type { ReportAnswers } from '@/data/report-flow'
import { create } from 'zustand'

/** Real, demo and guided answers never mix */
export type DraftKey = 'real' | 'demo' | 'guide'

export interface ReportDraft extends ReportAnswers {
  anonymous: boolean
  /** The signed-in person who wrote it. Nobody else may see it. */
  userId: string | null
  /** A photo, video or voice note was here, but the page was loaded again */
  lostFile: boolean
}

export const EMPTY_DRAFT: ReportDraft = {
  category: null,
  severity: null,
  unit: null,
  words: '',
  photo: null,
  video: null,
  voice: null,
  anonymous: false,
  userId: null,
  lostFile: false,
}

type Drafts = Record<DraftKey, ReportDraft>

// This tab only: closing it removes the answers
const STORAGE_KEY = 'pollsentry_report_draft_v1'

const hasFile = (draft: ReportDraft) =>
  Boolean(draft.photo || draft.video || draft.voice)

export function loadDrafts(): Drafts {
  const drafts = { real: EMPTY_DRAFT, demo: EMPTY_DRAFT, guide: EMPTY_DRAFT }
  try {
    const saved = JSON.parse(
      sessionStorage.getItem(STORAGE_KEY) ?? '{}'
    ) as Partial<Drafts>
    for (const key of ['real', 'demo'] as const) {
      const draft = saved[key]
      if (draft && typeof draft.words === 'string') {
        drafts[key] = { ...EMPTY_DRAFT, ...draft }
      }
    }
  } catch {
    // Broken or blocked storage: start empty
  }
  return drafts
}

function save({ real, demo }: Drafts) {
  // Files cannot be kept here, only the fact that there was one
  const plain = (draft: ReportDraft) => ({
    ...draft,
    photo: null,
    video: null,
    voice: null,
    lostFile: draft.lostFile || hasFile(draft),
  })
  try {
    sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ real: plain(real), demo: plain(demo) })
    )
  } catch {
    // Storage blocked: the answers still stay until the page closes
  }
}

interface ReportDraftState {
  drafts: Drafts
  update: (key: DraftKey, patch: Partial<ReportDraft>) => void
  clear: (key: DraftKey) => void
}

/** The answers of an unfinished report. Going back or to another page keeps them. */
export const useReportDraftStore = create<ReportDraftState>()((set, get) => {
  const put = (key: DraftKey, draft: ReportDraft) => {
    const { drafts } = get()
    const oldVoice = drafts[key].voice
    if (oldVoice && oldVoice !== draft.voice) URL.revokeObjectURL(oldVoice.url)
    const next = { ...drafts, [key]: draft }
    save(next)
    set({ drafts: next })
  }
  return {
    drafts: loadDrafts(),
    update: (key, patch) => {
      const draft = { ...get().drafts[key], ...patch }
      // A new file takes the place of the lost one
      put(key, hasFile(draft) ? { ...draft, lostFile: false } : draft)
    },
    clear: (key) => put(key, EMPTY_DRAFT),
  }
})
