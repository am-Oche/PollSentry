import { useEffect, useState } from 'react'

/** Ask the server again this often while the page is open and in front */
export const REFRESH_MS = 30_000

/** Draws the page again every half minute, so "3 min ago" stays true */
export function useNow() {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), REFRESH_MS)
    return () => clearInterval(timer)
  }, [])
  return now
}
