import { useCallback, useSyncExternalStore } from 'react'

/** The same width where the top bar or side menu takes over from the bottom bar */
export const PHONE = '(max-width: 1023.98px)'

export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const media = matchMedia(query)
      media.addEventListener('change', onChange)
      return () => media.removeEventListener('change', onChange)
    },
    [query]
  )
  return useSyncExternalStore(subscribe, () => matchMedia(query).matches)
}

export const useIsPhone = () => useMediaQuery(PHONE)
