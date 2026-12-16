import { useEffect, useRef, useState } from 'react'
import { groupPins, isCluster, liveInGroup } from '@/data/pin-groups'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import type { ProblemCategory } from '@/lib/api'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/context/language-provider'
import { PinPictures } from '@/components/category-icon'

export interface MapPin {
  id: string
  latitude: number
  longitude: number
  /** A problem shows its own picture, 'place' a school. Other pins show `mark`. */
  category?: ProblemCategory | 'place'
  mark?: string
  /** How many reports, in a small circle. Hidden for 0 and 1. */
  count?: number
  /** Colour of a calm, slow ring. Only for a confirmed problem. */
  pulse?: string
  /** open: nobody confirmed it, a broken edge. over: All-Clear, a green tick. */
  state?: 'open' | 'over'
  /** Polling unit code */
  unit?: string
  /** A higher number lies on top and gives a group its colour */
  priority?: number
  /** Word under the chosen pin, so colour is never the only sign */
  word: string
  /** Full sentence for screen readers and hover */
  label: string
  bg: string
  fg: string
  /** Border colour, white when not given */
  edge?: string
}

/** How much of the map lies under other things, in pixels */
export interface MapCover {
  top: number
  bottom: number
}

/** Go to this spot. `at` changes when the person asks again. */
export interface MapFocus {
  latitude: number
  longitude: number
  at: number
}

interface Spot {
  latitude: number
  longitude: number
}

interface LeafletMapProps {
  pins: MapPin[]
  selectedId?: string | null
  onSelect?: (id: string) => void
  cover?: MapCover
  focus?: MapFocus
  /** Where this phone is. Drawn on this phone only. */
  here?: Spot & { accuracy?: number }
  /** A straight guide line from `here` to this place */
  guideTo?: Spot
  /** How far, shown in the middle of the line */
  guideWords?: string
  /** Only for a map with very few pins. Elsewhere the words would collide. */
  showWords?: boolean
  className?: string
}

const NO_COVER: MapCover = { top: 0, bottom: 0 }
const ABUJA: L.LatLngTuple = [9.0765, 7.4754]
const PIN_STEP = 48
/** Closer than this many pixels, pins would hide each other */
const PIN_REACH = 46

/**
 * Plain Leaflet + OpenStreetMap in its normal colours. People can move the map,
 * zoom it and tap a pin. Nobody can place or drag a pin: pins are polling units.
 */
export function LeafletMap({
  pins,
  selectedId,
  onSelect,
  cover = NO_COVER,
  focus,
  here,
  guideTo,
  guideWords,
  showWords = false,
  className,
}: LeafletMapProps) {
  const { t } = useLanguage()
  const containerRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<L.Map | null>(null)
  const layerRef = useRef<L.LayerGroup | null>(null)
  const picturesRef = useRef<HTMLDivElement | null>(null)
  const onSelectRef = useRef(onSelect)
  const coverRef = useRef(cover)
  const shownRef = useRef('')
  const [zoom, setZoom] = useState(11)

  useEffect(() => {
    onSelectRef.current = onSelect
    coverRef.current = cover
  }, [onSelect, cover])

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const map = L.map(el, {
      center: ABUJA,
      zoom: 11,
      zoomSnap: 0.5,
      // The page must still scroll when the mouse is over the map
      scrollWheelZoom: false,
    })
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map)
    map.on('zoomend', () => setZoom(map.getZoom()))
    mapRef.current = map
    layerRef.current = L.layerGroup().addTo(map)
    return () => {
      map.remove()
      mapRef.current = null
      layerRef.current = null
      shownRef.current = ''
    }
  }, [])

  useEffect(() => {
    const map = mapRef.current
    const layer = layerRef.current
    if (!map || !layer) return
    layer.clearLayers()

    const place = (icon: L.DivIcon, at: L.LatLngTuple, label: string) => {
      const marker = L.marker(at, {
        icon,
        alt: label,
        interactive: Boolean(onSelectRef.current),
        keyboard: Boolean(onSelectRef.current),
      }).addTo(layer)
      marker.getElement()?.setAttribute('aria-label', label)
      return marker
    }

    const spots = pins.map((pin) => {
      const { x, y } = map.project([pin.latitude, pin.longitude], zoom)
      return { ...pin, x, y, priority: pin.priority ?? 0 }
    })
    for (const group of groupPins(spots, PIN_REACH, selectedId)) {
      if (isCluster(group)) {
        const [urgent] = group
        const { live, worst } = liveInGroup(group)
        const html = document.createElement('div')
        html.style.display = 'contents'
        html.append(String(group.length))
        const inside =
          worst &&
          t(
            `${live} confirmed · ${worst.word}`,
            `${live} don confirm · ${worst.word}`
          )
        if (inside) {
          const word = document.createElement('span')
          word.className = 'ps-cluster-word'
          word.textContent = inside
          html.append(word)
        }
        const icon = L.divIcon({
          className: 'ps-cluster',
          html,
          iconSize: [44, 44],
        })
        const marker = place(
          icon,
          [urgent.latitude, urgent.longitude],
          t(
            `${group.length} places close together${inside ? `, ${inside}` : ''}. Zoom in`,
            `${group.length} places dey close together${inside ? `, ${inside}` : ''}. Zoom in`
          )
        )
        marker
          .getElement()
          ?.style.setProperty(
            '--cluster-edge',
            worst?.bg ?? urgent.edge ?? urgent.bg
          )
        marker.on('click', () => {
          const { top, bottom } = coverRef.current
          map.fitBounds(
            L.latLngBounds(group.map((p) => [p.latitude, p.longitude])),
            {
              paddingTopLeft: [60, top + 60],
              paddingBottomRight: [60, bottom + 60],
            }
          )
        })
        continue
      }

      // Two things at one polling unit share a spot: stand them side by side
      group.forEach((pin, nth) => {
        const selected = pin.id === selectedId
        const icon = document.createElement('div')
        icon.style.display = 'contents'
        const dot = document.createElement('span')
        dot.className = 'ps-pin-dot'
        dot.style.background = pin.bg
        dot.style.color = pin.fg
        if (pin.edge) dot.style.setProperty('--pin-edge', pin.edge)
        const mark = document.createElement('span')
        const picture =
          pin.category &&
          picturesRef.current?.querySelector(`[data-category=${pin.category}]`)
        if (picture) mark.append(picture.cloneNode(true))
        else mark.textContent = pin.mark ?? ''
        dot.append(mark)
        if (pin.count && pin.count > 1) {
          const count = document.createElement('span')
          count.className = 'ps-pin-count'
          count.textContent = String(pin.count)
          icon.append(count)
        }
        if (pin.state === 'over') {
          const tick = document.createElement('span')
          tick.className = 'ps-pin-tick'
          icon.append(tick)
        }
        if (pin.pulse) {
          const pulse = document.createElement('span')
          pulse.className = 'ps-pin-pulse'
          pulse.style.setProperty('--pulse', pin.pulse)
          icon.append(pulse)
        }
        icon.append(dot)
        if (selected || showWords) {
          const word = document.createElement('span')
          word.className = 'ps-pin-word'
          word.textContent = pin.word
          icon.append(word)
        }

        const marker = place(
          L.divIcon({
            className: cn('ps-pin', selected && 'ps-pin-selected'),
            html: icon,
            iconSize: [PIN_STEP, PIN_STEP],
            // The tip of the drop sits on the polling unit
            iconAnchor: [PIN_STEP / 2 - nth * PIN_STEP, 43],
          }),
          [pin.latitude, pin.longitude],
          pin.label
        )
        marker.setZIndexOffset(selected ? 10_000 : pin.priority * 1000)
        if (onSelectRef.current) {
          marker.on('click', () => onSelectRef.current?.(pin.id))
        }
        const el = marker.getElement()
        if (pin.state) el?.setAttribute('data-state', pin.state)
        if (pin.unit) el?.setAttribute('data-unit', pin.unit)
        if (pin.category) el?.setAttribute('data-category', pin.category)
      })
    }
  }, [pins, selectedId, showWords, zoom, t])

  // Its own layer: the pins are drawn again at every zoom, this is not
  const hereAt = here && `${here.latitude},${here.longitude}`
  const fittedRef = useRef<string | undefined>(undefined)
  const walkedRef = useRef<string | undefined>(undefined)
  const guideAt = guideTo && `${guideTo.latitude},${guideTo.longitude}`
  useEffect(() => {
    const map = mapRef.current
    if (!map || !here) return
    const own = L.layerGroup().addTo(map)
    const start: L.LatLngTuple = [here.latitude, here.longitude]
    const pixels = ([a, b]: L.LatLngTuple[], at: number) =>
      map.project(a, at).distanceTo(map.project(b, at))
    const walked = walkedRef.current !== hereAt
    walkedRef.current = hereAt
    if (guideTo) {
      const line: L.LatLngTuple[] = [
        start,
        [guideTo.latitude, guideTo.longitude],
      ]
      for (const className of ['ps-guide-edge', 'ps-guide']) {
        L.polyline(line, { className, interactive: false }).addTo(own)
      }
      // Too short for a label: the pin and the dot would lie under it
      if (guideWords && pixels(line, zoom) > 150) {
        L.marker(L.latLngBounds(line).getCenter(), {
          icon: L.divIcon({
            className: 'ps-guide-far',
            html: guideWords,
            iconSize: [66, 28],
          }),
          interactive: false,
          keyboard: false,
        }).addTo(own)
      }
    }
    // Show the whole line once. While the person walks the map stays as they left it,
    // and comes closer only when the line has become too short to see.
    const short =
      guideTo &&
      walked &&
      map.getZoom() < 16 &&
      pixels([start, [guideTo.latitude, guideTo.longitude]], map.getZoom()) <
        130
    if (guideTo && (short || fittedRef.current !== guideAt)) {
      const { top, bottom } = coverRef.current
      const line: L.LatLngTuple[] = [
        start,
        [guideTo.latitude, guideTo.longitude],
      ]
      map.fitBounds(L.latLngBounds(line), {
        // Clear of the zoom and location buttons, with the word under the pin
        paddingTopLeft: [90, top + 60],
        paddingBottomRight: [165, bottom + 60],
        maxZoom: 17,
      })
    }
    fittedRef.current = guideAt
    if (here.accuracy && here.accuracy > 15) {
      L.circle(start, {
        radius: here.accuracy,
        className: 'ps-here-around',
        interactive: false,
      }).addTo(own)
    }
    L.marker(start, {
      icon: L.divIcon({ className: 'ps-here', iconSize: [20, 20] }),
      interactive: false,
      keyboard: false,
      alt: t('You are here', 'You dey here'),
    }).addTo(own)
    return () => {
      own.remove()
    }
    // Only when one of the two places changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hereAt, here?.accuracy, guideAt, guideWords, zoom, t])

  // Show every pin when the set of places changes, not on every refresh
  useEffect(() => {
    const map = mapRef.current
    const places = pins.map((p) => `${p.latitude},${p.longitude}`).join('|')
    if (!map || !places || shownRef.current === places) return
    shownRef.current = places
    map.fitBounds(L.latLngBounds(pins.map((p) => [p.latitude, p.longitude])), {
      // Room for the zoom buttons and the pins at the edge
      paddingTopLeft: [90, cover.top + 80],
      paddingBottomRight: onSelect
        ? [80, cover.bottom + 100]
        : [50, cover.bottom + 40],
      // One pin alone still needs known places around it on the Home map
      maxZoom: onSelect ? 13 : 15,
      animate: false,
    })
    // The cover only matters at the moment the places change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pins])

  // Keep the chosen pin clear of the card that covers part of the map
  useEffect(() => {
    const map = mapRef.current
    const chosen = pins.find((p) => p.id === selectedId)
    if (!map || !chosen) return
    const point = map.project([chosen.latitude, chosen.longitude])
    // The pin goes to the middle of the part a person can see
    const shift = L.point(0, (cover.bottom - cover.top) / 2 - 2)
    map.panTo(map.unproject(point.add(shift)))
    // When the choice or the free part changes, not on every refetch
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, cover.top, cover.bottom])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !focus) return
    const zoom = Math.max(map.getZoom(), 14)
    const point = map.project([focus.latitude, focus.longitude], zoom)
    const shift = L.point(0, (cover.bottom - cover.top) / 2)
    map.setView(map.unproject(point.add(shift), zoom), zoom)
    // Only when the person asks
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus])

  return (
    <>
      <PinPictures ref={picturesRef} />
      <div
        ref={containerRef}
        role='region'
        aria-label='Polling unit map'
        style={
          {
            '--map-top': `${cover.top}px`,
            '--map-bottom': `${cover.bottom}px`,
          } as React.CSSProperties
        }
        className={cn('ps-map relative isolate z-0 w-full', className)}
      />
    </>
  )
}
