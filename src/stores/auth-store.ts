import { create } from 'zustand'
import type { User } from '@/mocks/api'

const AUTH_STORAGE_KEY = 'pollsentry_auth_v1'

interface StoredAuth {
  user: User | null
  accessToken: string
}

function loadStoredAuth(): StoredAuth {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY)
    if (!raw) return { user: null, accessToken: '' }
    const parsed = JSON.parse(raw) as StoredAuth
    return {
      user: parsed.user ?? null,
      accessToken: parsed.accessToken ?? '',
    }
  } catch {
    return { user: null, accessToken: '' }
  }
}

function saveStoredAuth(data: StoredAuth) {
  try {
    if (!data.user || !data.accessToken) {
      localStorage.removeItem(AUTH_STORAGE_KEY)
    } else {
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(data))
    }
  } catch {
    // ignore storage errors
  }
}

interface AuthState {
  user: User | null
  accessToken: string
  setAuth: (user: User, accessToken: string) => void
  reset: () => void
}

const initial = loadStoredAuth()

export const useAuthStore = create<AuthState>()((set) => ({
  user: initial.user,
  accessToken: initial.accessToken,
  setAuth: (user, accessToken) => {
    saveStoredAuth({ user, accessToken })
    set({ user, accessToken })
  },
  reset: () => {
    saveStoredAuth({ user: null, accessToken: '' })
    set({ user: null, accessToken: '' })
  },
}))
