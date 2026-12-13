import { create } from 'zustand'
import type { Role, User } from '@/lib/api'

const DEMO_STORAGE_KEY = 'pollsentry_demo_mode_v1'
const TOUR_STORAGE_KEY = 'pollsentry_demo_tour_v1'

export const DEMO_VOTER_USER: User = {
  id: '22222222-0000-4000-8000-000000000001',
  email: 'demo-voter@pollsentry.ng',
  full_name: 'Demo Voter',
  role: 'voter',
  polling_unit_code: 'FCT/AMAC/01/001',
  created_at: '2026-12-03T07:30:00Z',
}

export const DEMO_OBSERVER_USER: User = {
  id: '22222222-0000-4000-8000-000000000002',
  email: 'demo-observer@pollsentry.ng',
  full_name: 'Demo Observer',
  role: 'observer',
  polling_unit_code: 'FCT/AMAC/02/004',
  created_at: '2026-12-03T07:35:00Z',
}

// Exists only in this browser. It can read demo rows and nothing else.
export const DEMO_ADMIN_USER: User = {
  id: '22222222-0000-4000-8000-000000000003',
  email: 'demo-admin@pollsentry.ng',
  full_name: 'Demo Admin',
  role: 'admin',
  polling_unit_code: null,
  created_at: '2026-12-03T07:40:00Z',
}

export const DEMO_USERS: Record<Role, User> = {
  voter: DEMO_VOTER_USER,
  observer: DEMO_OBSERVER_USER,
  admin: DEMO_ADMIN_USER,
}

/** The guided demo. `run` changes on every restart, so late answers are ignored. */
export interface TourState {
  open: boolean
  step: number
  run: number
  reportId: string | null
  withdrawCode: string | null
}

const freshTour = (): TourState => ({
  open: true,
  step: 0,
  run: Date.now(),
  reportId: null,
  withdrawCode: null,
})

function read(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function write(key: string, value: string | null): void {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, value)
  } catch {
    // Storage blocked: demo still works until the page closes
  }
}

function loadTour(): { role: Role; tour: TourState } {
  try {
    const saved = JSON.parse(read(TOUR_STORAGE_KEY) ?? 'null') as {
      role?: Role
      tour?: TourState
    } | null
    if (saved?.role && saved.role in DEMO_USERS && saved.tour) {
      return { role: saved.role, tour: { ...freshTour(), ...saved.tour } }
    }
  } catch {
    // Broken saved value: start fresh
  }
  return { role: 'voter', tour: freshTour() }
}

interface DemoState {
  enabled: boolean
  usingLocalFallback: boolean
  role: Role
  tour: TourState
  setEnabled: (enabled: boolean) => void
  setRole: (role: Role) => void
  setTour: (patch: Partial<TourState>) => void
  restartTour: () => void
  setUsingLocalFallback: (fallback: boolean) => void
}

export const useDemoStore = create<DemoState>()((set, get) => {
  const save = (role: Role, tour: TourState) => {
    write(TOUR_STORAGE_KEY, JSON.stringify({ role, tour }))
    set({ role, tour })
  }
  return {
    enabled: read(DEMO_STORAGE_KEY) === 'true',
    usingLocalFallback: false,
    ...loadTour(),
    setEnabled: (enabled) => {
      write(DEMO_STORAGE_KEY, enabled ? 'true' : null)
      set({ enabled, usingLocalFallback: false })
      save('voter', freshTour())
    },
    setRole: (role) => save(role, get().tour),
    setTour: (patch) => save(get().role, { ...get().tour, ...patch }),
    restartTour: () => save('voter', freshTour()),
    setUsingLocalFallback: (usingLocalFallback) => set({ usingLocalFallback }),
  }
})
