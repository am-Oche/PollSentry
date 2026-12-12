import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import type { ReportStatus, Severity } from '@/lib/api'

export interface MapPinItem {
  id: string
  polling_unit_name: string
  latitude: number
  longitude: number
  status: ReportStatus
  severity: Severity
  report_count?: number
}

interface LeafletMapProps<T extends MapPinItem = MapPinItem> {
  center?: [number, number]
  zoom?: number
  className?: string
  /** Screen 1: draggable report pin mode */
  draggablePin?: {
    latitude: number
    longitude: number
    onChange: (lat: number, lng: number) => void
  }
  /** Screen 2: display grouped incident pins */
  reports?: T[]
  selectedReportId?: string | null
  onSelectReport?: (report: T) => void
}

const STATUS_COLOR: Record<ReportStatus, string> = {
  reported: '#64748b', // grey = Unverified / reported
  confirmed: '#eab308', // yellow = Confirmed
  alerted: '#16a34a', // green = Alert sent
  rejection_pending_review: '#f97316', // orange = Pending 2nd review
  rejected: '#dc2626', // red = Rejected
}

const SEVERITY_RING: Record<Severity, number> = {
  low: 8,
  medium: 10,
  high: 12,
  critical: 14,
}

export function LeafletMap<T extends MapPinItem = MapPinItem>({
  center = [9.0765, 7.4754],
  zoom = 12,
  className = 'h-72 w-full rounded-lg border',
  draggablePin,
  reports = [],
  selectedReportId,
  onSelectReport,
}: LeafletMapProps<T>) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<L.Map | null>(null)
  const layerGroupRef = useRef<L.LayerGroup | null>(null)
  const dragMarkerRef = useRef<L.Marker | null>(null)
  const onPinChangeRef = useRef(draggablePin?.onChange)
  const onSelectReportRef = useRef(onSelectReport)

  useEffect(() => {
    onPinChangeRef.current = draggablePin?.onChange
  }, [draggablePin?.onChange])

  useEffect(() => {
    onSelectReportRef.current = onSelectReport
  }, [onSelectReport])

  useEffect(() => {
    const el = containerRef.current
    if (!el) return

    const map = L.map(el, {
      center,
      zoom,
      zoomControl: true,
    })

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map)

    const layerGroup = L.layerGroup().addTo(map)
    mapRef.current = map
    layerGroupRef.current = layerGroup

    map.on('click', (e: L.LeafletMouseEvent) => {
      if (onPinChangeRef.current) {
        onPinChangeRef.current(
          Number(e.latlng.lat.toFixed(6)),
          Number(e.latlng.lng.toFixed(6))
        )
      }
    })

    return () => {
      map.remove()
      mapRef.current = null
      layerGroupRef.current = null
      dragMarkerRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    map.setView(center, map.getZoom())
  }, [center[0], center[1]])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    if (!draggablePin) {
      if (dragMarkerRef.current) {
        dragMarkerRef.current.remove()
        dragMarkerRef.current = null
      }
      return
    }

    const pinIcon = L.divIcon({
      className: 'pollsentry-drag-pin',
      html: `<div style="width:28px;height:28px;border-radius:9999px;background:#dc2626;border:3px solid #ffffff;box-shadow:0 2px 8px rgba(0,0,0,0.45);display:flex;align-items:center;justify-content:center;color:#fff;font-weight:700;font-size:12px;">!</div>`,
      iconSize: [28, 28],
      iconAnchor: [14, 14],
    })

    if (!dragMarkerRef.current) {
      const marker = L.marker(
        [draggablePin.latitude, draggablePin.longitude],
        {
          draggable: true,
          icon: pinIcon,
        }
      ).addTo(map)

      marker.on('dragend', () => {
        const pos = marker.getLatLng()
        onPinChangeRef.current?.(
          Number(pos.lat.toFixed(6)),
          Number(pos.lng.toFixed(6))
        )
      })
      dragMarkerRef.current = marker
    } else {
      dragMarkerRef.current.setLatLng([
        draggablePin.latitude,
        draggablePin.longitude,
      ])
    }
  }, [draggablePin?.latitude, draggablePin?.longitude, Boolean(draggablePin)])

  useEffect(() => {
    const group = layerGroupRef.current
    if (!group) return
    group.clearLayers()

    for (const report of reports) {
      const isSelected = report.id === selectedReportId
      const marker = L.circleMarker([report.latitude, report.longitude], {
        radius: SEVERITY_RING[report.severity] + (isSelected ? 3 : 0),
        color: isSelected ? '#0f172a' : '#ffffff',
        weight: isSelected ? 3 : 2,
        fillColor: STATUS_COLOR[report.status],
        fillOpacity: 0.92,
      })

      const countPart =
        report.report_count && report.report_count > 1
          ? ` · ${report.report_count} reports`
          : ''
      marker.bindTooltip(
        `${report.polling_unit_name} (${report.status.toUpperCase()}${countPart})`,
        { direction: 'top' }
      )
      marker.on('click', () => {
        onSelectReportRef.current?.(report)
      })
      marker.addTo(group)
    }
  }, [reports, selectedReportId])

  return (
    <div
      ref={containerRef}
      className={`relative z-0 isolate ${className}`}
      aria-label='Polling unit map'
      role='region'
    />
  )
}
