import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import type { ProblemCategory } from '@/lib/api'
import { cn } from '@/lib/utils'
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
  /** Polling unit code */
  unit?: string
  /** Word under the pin, so colour is never the only sign */
  word: string
  /** Full sentence for screen readers and hover */
  label: string
  bg: string
  fg: string
}

interface LeafletMapProps {
  pins: MapPin[]
  selectedId?: string | null
  onSelect?: (id: string) => void
  className?: string
}

const ABUJA: L.LatLngTuple = [9.0765, 7.4754]
const PIN_STEP = 64

/**
 * Plain Leaflet + OpenStreetMap in its normal colours. People can move the map,
 * zoom it and tap a pin. Nobody can place or drag a pin: pins are polling units.
 */
export function LeafletMap({
  pins,
  selectedId,
  onSelect,
  className,
}: LeafletMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<L.Map | null>(null)
  const layerRef = useRef<L.LayerGroup | null>(null)
  const picturesRef = useRef<HTMLDivElement | null>(null)
  const onSelectRef = useRef(onSelect)
  const shownRef = useRef('')

  useEffect(() => {
    onSelectRef.current = onSelect
  }, [onSelect])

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
    const layer = layerRef.current
    if (!layer) return
    layer.clearLayers()

    const atSpot = new Map<string, number>()
    for (const pin of pins) {
      // Two things at one polling unit share a spot: stand them side by side
      const spot = `${pin.latitude},${pin.longitude}`
      const nth = atSpot.get(spot) ?? 0
      atSpot.set(spot, nth + 1)

      const icon = document.createElement('div')
      icon.style.display = 'contents'
      const dot = document.createElement('span')
      dot.className = 'ps-pin-dot'
      dot.style.background = pin.bg
      dot.style.color = pin.fg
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
      const word = document.createElement('span')
      word.className = 'ps-pin-word'
      word.textContent = pin.word
      if (pin.pulse) {
        const pulse = document.createElement('span')
        pulse.className = 'ps-pin-pulse'
        pulse.style.setProperty('--pulse', pin.pulse)
        icon.append(pulse)
      }
      icon.append(dot, word)

      const selected = pin.id === selectedId
      const marker = L.marker([pin.latitude, pin.longitude], {
        alt: pin.label,
        interactive: Boolean(onSelectRef.current),
        keyboard: Boolean(onSelectRef.current),
        zIndexOffset: selected ? 1000 : 0,
        icon: L.divIcon({
          className: cn('ps-pin', selected && 'ps-pin-selected'),
          html: icon,
          iconSize: [PIN_STEP, 72],
          // The tip of the drop sits on the polling unit
          iconAnchor: [PIN_STEP / 2 - nth * PIN_STEP, 50],
        }),
      })
      if (onSelectRef.current) {
        marker.on('click', () => onSelectRef.current?.(pin.id))
      }
      marker.addTo(layer)
      const el = marker.getElement()
      el?.setAttribute('aria-label', pin.label)
      if (pin.unit) el?.setAttribute('data-unit', pin.unit)
      if (pin.category) el?.setAttribute('data-category', pin.category)
    }
  }, [pins, selectedId])

  // Show every pin when the set of places changes, not on every refresh
  useEffect(() => {
    const map = mapRef.current
    const places = pins.map((p) => `${p.latitude},${p.longitude}`).join('|')
    if (!map || !places || shownRef.current === places) return
    shownRef.current = places
    map.fitBounds(L.latLngBounds(pins.map((p) => [p.latitude, p.longitude])), {
      // Room for the zoom buttons and the word under each pin
      paddingTopLeft: [90, 70],
      paddingBottomRight: [40, 50],
      maxZoom: 15,
      animate: false,
    })
  }, [pins])

  // Keep the chosen pin clear of the card that covers part of the map
  useEffect(() => {
    const map = mapRef.current
    const chosen = pins.find((p) => p.id === selectedId)
    if (!map || !chosen) return
    const point = map.project([chosen.latitude, chosen.longitude])
    const { x, y } = map.getSize()
    const shift = x < 640 ? L.point(0, y * 0.3) : L.point(x * 0.2, 0)
    map.panTo(map.unproject(point.add(shift)))
    // Only when the choice changes, not on every refetch
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId])

  return (
    <>
      <PinPictures ref={picturesRef} />
      <div
        ref={containerRef}
        role='region'
        aria-label='Polling unit map'
        className={cn('ps-map relative isolate z-0 w-full', className)}
      />
    </>
  )
}
