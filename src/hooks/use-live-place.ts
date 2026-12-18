import { useCallback, useEffect, useRef, useState } from 'react'
import { distanceKm, type Place } from '@/data/map-filters'

export interface LivePlace extends Place {
  /** The phone is sure only to this many metres */
  accuracy: number
  at: number
}

export type PlaceProblem = 'denied' | 'unknown'

/** Smaller moves are only the phone being unsure, not the person walking */
const MIN_MOVE_KM = 0.004

/**
 * Where this phone is, followed while the page is open. It starts only after the person
 * said yes, stops with the page or with `stop`, and is never sent anywhere.
 */
export function useLivePlace() {
  const [place, setPlace] = useState<LivePlace>()
  const [problem, setProblem] = useState<PlaceProblem>()
  const [waiting, setWaiting] = useState(false)
  const watch = useRef<number | null>(null)

  const end = useCallback(() => {
    if (watch.current !== null) navigator.geolocation.clearWatch(watch.current)
    watch.current = null
  }, [])
  useEffect(() => end, [end])

  const start = useCallback(
    (onFirst: (place: LivePlace) => void) => {
      end()
      setProblem(undefined)
      if (!('geolocation' in navigator)) {
        setProblem('unknown')
        return
      }
      setWaiting(true)
      let first = true
      watch.current = navigator.geolocation.watchPosition(
        ({ coords: { latitude, longitude, accuracy }, timestamp }) => {
          const next = { latitude, longitude, accuracy, at: timestamp }
          setWaiting(false)
          setProblem(undefined)
          setPlace((old) =>
            old && distanceKm(old, next) < MIN_MOVE_KM
              ? { ...old, accuracy, at: timestamp }
              : next
          )
          if (first) onFirst(next)
          first = false
        },
        (err) => {
          setWaiting(false)
          setProblem(err.code === err.PERMISSION_DENIED ? 'denied' : 'unknown')
          if (err.code === err.PERMISSION_DENIED) {
            end()
            setPlace(undefined)
          }
        },
        { enableHighAccuracy: true, timeout: 20_000, maximumAge: 10_000 }
      )
    },
    [end]
  )

  const stop = useCallback(() => {
    end()
    setWaiting(false)
    setProblem(undefined)
    setPlace(undefined)
  }, [end])

  return { place, problem, waiting, start, stop }
}
