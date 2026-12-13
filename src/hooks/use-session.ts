import { useAuthStore } from '@/stores/auth-store'
import { DEMO_USERS, useDemoStore } from '@/stores/demo-store'
import type { Role, User } from '@/lib/api'

interface Session {
  demo: boolean
  user: User | null
  role: Role | null
  /** Empty in Demo Mode, so a demo screen can never use a real login */
  token: string
}

/** Who is using the app now: the demo person, the signed-in person, or nobody. */
export function useSession(): Session {
  const { user, accessToken } = useAuthStore()
  const { enabled: demo, role: demoRole } = useDemoStore()
  if (demo) {
    return { demo, user: DEMO_USERS[demoRole], role: demoRole, token: '' }
  }
  const signedIn = user && accessToken ? user : null
  return {
    demo,
    user: signedIn,
    role: signedIn?.role ?? null,
    token: signedIn ? accessToken : '',
  }
}
