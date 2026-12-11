import { create } from 'zustand'
import type { User } from '@/lib/api'

const DEMO_STORAGE_KEY = 'pollsentry_demo_mode_v1'

export const DEMO_VOTER_USER: User = {
  id: '22222222-0000-4000-8000-000000000001',
  email: 'demo-voter@pollsentry.ng',
  role: 'voter',
  polling_unit_code: 'FCT/AMAC/01/001',
  created_at: '2026-12-03T07:30:00Z',
}

export const DEMO_OBSERVER_USER: User = {
  id: '22222222-0000-4000-8000-000000000002',
  email: 'demo-observer@pollsentry.ng',
  role: 'observer',
  polling_unit_code: 'FCT/AMAC/02/004',
  created_at: '2026-12-03T07:35:00Z',
}

function loadDemoEnabled(): boolean {
  try {
    return localStorage.getItem(DEMO_STORAGE_KEY) === 'true'
  } catch {
    return false
  }
}

function saveDemoEnabled(enabled: boolean): void {
  try {
    if (enabled) {
      localStorage.setItem(DEMO_STORAGE_KEY, 'true')
    } else {
      localStorage.removeItem(DEMO_STORAGE_KEY)
    }
  } catch {
    // ignore storage errors
  }
}

interface DemoState {
  enabled: boolean
  usingLocalFallback: boolean
  setEnabled: (enabled: boolean) => void
  toggle: () => void
  setUsingLocalFallback: (fallback: boolean) => void
}

export const useDemoStore = create<DemoState>()((set, get) => ({
  enabled: loadDemoEnabled(),
  usingLocalFallback: false,
  setEnabled: (enabled) => {
    saveDemoEnabled(enabled)
    set({ enabled, usingLocalFallback: enabled ? get().usingLocalFallback : false })
  },
  toggle: () => {
    const next = !get().enabled
    saveDemoEnabled(next)
    set({ enabled: next, usingLocalFallback: next ? get().usingLocalFallback : false })
  },
  setUsingLocalFallback: (usingLocalFallback) => set({ usingLocalFallback }),
}))
