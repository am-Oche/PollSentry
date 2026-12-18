import { create } from 'zustand'

const STORAGE_KEY = 'pollsentry_my_unit_v1'

function load(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
}

interface MyUnitState {
  /** The real app: a guest's unit, or one the server could not save. On this phone. */
  real: string | null
  /** The demo. Gone when the page closes. */
  demo: string | null
  choose: (demo: boolean, code: string | null) => void
}

/** "Yes, this is my polling unit". Only the code of a unit in our own list. */
export const useMyUnitStore = create<MyUnitState>()((set) => ({
  real: load(),
  demo: null,
  choose: (demo, code) => {
    if (demo) {
      set({ demo: code })
      return
    }
    set({ real: code })
    try {
      if (code) localStorage.setItem(STORAGE_KEY, code)
      else localStorage.removeItem(STORAGE_KEY)
    } catch {
      // Storage blocked: it works until the page closes
    }
  },
}))
