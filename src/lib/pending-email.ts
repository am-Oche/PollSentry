const STORAGE_KEY = 'pollsentry_email_pending_v1'

/**
 * An email that signed up on this phone and has not entered its code yet. The server
 * does not say this when a person signs in, so the phone has to remember it.
 */
export const pendingEmail = {
  is: (email: string): boolean => {
    try {
      return localStorage.getItem(STORAGE_KEY) === email.trim().toLowerCase()
    } catch {
      return false
    }
  },
  set: (email: string) => {
    try {
      localStorage.setItem(STORAGE_KEY, email.trim().toLowerCase())
    } catch {
      // Storage blocked: the code is still asked for now, only not at the next sign in
    }
  },
  clear: () => {
    try {
      localStorage.removeItem(STORAGE_KEY)
    } catch {
      // Nothing was kept
    }
  },
}
