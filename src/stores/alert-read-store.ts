import { create } from 'zustand'

const STORAGE_KEY = 'pollsentry_alerts_read_v1'
const MOST = 500

function load(): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')
    return Array.isArray(saved)
      ? saved.filter((id): id is string => typeof id === 'string')
      : []
  } catch {
    return []
  }
}

interface AlertReadState {
  read: string[]
  markRead: (ids: string[]) => void
}

/** Alerts this phone has already shown. Kept on the phone only. */
export const useAlertReadStore = create<AlertReadState>()((set, get) => ({
  read: load(),
  markRead: (ids) => {
    const { read } = get()
    const fresh = ids.filter((id) => !read.includes(id))
    if (!fresh.length) return
    const next = [...read, ...fresh].slice(-MOST)
    set({ read: next })
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    } catch {
      // Storage blocked: the count still works until the page closes
    }
  },
}))
