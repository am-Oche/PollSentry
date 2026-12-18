import { useMutation } from '@tanstack/react-query'
import { useAuthStore } from '@/stores/auth-store'
import { useMyUnitStore } from '@/stores/my-unit-store'
import { saveMyUnit } from '@/lib/api'
import { useSession } from '@/hooks/use-session'

/**
 * "Yes, this is my polling unit". Signed in: on the account, and only when the server
 * says so. A guest and the demo: on this phone.
 */
export function useSaveUnit() {
  const { demo, token } = useSession()
  const choose = useMyUnitStore((s) => s.choose)
  return useMutation({
    mutationFn: async (code: string) => {
      if (demo || !token) {
        choose(demo, code)
        return
      }
      const fresh = await saveMyUnit(code, token)
      if (fresh.polling_unit_code !== code) {
        throw Object.assign(new Error('Not saved'), {
          code: 'PROFILE_UPDATE_FAILED',
          status: 502,
        })
      }
      useAuthStore.getState().setAuth(fresh, token)
      // The account has it now, so the copy on the phone is not needed
      choose(false, null)
    },
  })
}
