import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { ArrowRight, MapPin, UserCheck } from 'lucide-react'
import {
  getPollingUnits,
  getReports,
  mediaUrl,
  type ReportStatus,
  type ReportSummary,
  type Severity,
} from '@/lib/api'
import { useDemoStore } from '@/stores/demo-store'
import { useLanguage } from '@/context/language-provider'
import { LeafletMap } from '@/components/leaflet-map'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

export const Route = createFileRoute('/map')({
  component: MapScreen,
})

const STATUS_BADGE: Record<ReportStatus, string> = {
  reported: 'bg-slate-500 text-white',
  confirmed: 'bg-yellow-500 text-slate-950',
  alerted: 'bg-green-600 text-white',
  rejection_pending_review: 'bg-orange-500 text-white',
  rejected: 'bg-red-600 text-white',
}

function MapScreen() {
  const { t } = useLanguage()
  const { enabled: demoEnabled } = useDemoStore()
  const [statusFilter, setStatusFilter] = useState<'all' | ReportStatus>('all')
  const [severityFilter, setSeverityFilter] = useState<'all' | Severity>('all')
  const [selectedReport, setSelectedReport] = useState<ReportSummary | null>(
    null
  )

  useEffect(() => {
    setSelectedReport(null)
  }, [demoEnabled])

  const reportsQuery = useQuery({
    queryKey: ['reports', statusFilter, severityFilter, demoEnabled],
    queryFn: () =>
      getReports({
        status: statusFilter === 'all' ? undefined : statusFilter,
        severity: severityFilter === 'all' ? undefined : severityFilter,
      }),
  })

  const pollingUnitsQuery = useQuery({
    queryKey: ['polling-units-map-presence', demoEnabled],
    queryFn: () => getPollingUnits(),
  })

  const reports = reportsQuery.data?.items ?? []
  const pollingUnits = pollingUnitsQuery.data?.items ?? []

  return (
    <div className='mx-auto max-w-6xl space-y-4'>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <div>
          <h1 className='text-2xl font-bold tracking-tight'>
            {t('Screen 2 — Incident Map', 'Screen 2 — Incident Map')}
          </h1>
          <p className='text-sm text-muted-foreground'>
            {t(
              'Click any pin to inspect the report. Reporter identity is never shown to voters.',
              'Tap any pin to see report. Nobody fit see reporter name.'
            )}
          </p>
        </div>

        <div className='flex flex-wrap items-center gap-2'>
          <Select
            value={statusFilter}
            onValueChange={(v) => setStatusFilter(v as 'all' | ReportStatus)}
          >
            <SelectTrigger className='w-40'>
              <SelectValue placeholder='Status' />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value='all'>{t('All statuses', 'All status')}</SelectItem>
              <SelectItem value='reported'>{t('Unverified', 'Unverified')}</SelectItem>
              <SelectItem value='confirmed'>{t('Confirmed', 'Confirmed')}</SelectItem>
              <SelectItem value='alerted'>{t('Alert Sent', 'Alert Sent')}</SelectItem>
              <SelectItem value='rejected'>{t('Rejected', 'Rejected')}</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={severityFilter}
            onValueChange={(v) => setSeverityFilter(v as 'all' | Severity)}
          >
            <SelectTrigger className='w-36'>
              <SelectValue placeholder='Severity' />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value='all'>{t('All severity', 'All severity')}</SelectItem>
              <SelectItem value='low'>Low</SelectItem>
              <SelectItem value='medium'>Medium</SelectItem>
              <SelectItem value='high'>High</SelectItem>
              <SelectItem value='critical'>Critical</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Status color legend */}
      <div className='flex flex-wrap items-center gap-3 text-xs'>
        <span className='inline-flex items-center gap-1.5'>
          <span className='size-3 rounded-full bg-slate-500' />
          {t('Grey = Unverified / Reported', 'Grey = Unverified')}
        </span>
        <span className='inline-flex items-center gap-1.5'>
          <span className='size-3 rounded-full bg-yellow-500' />
          {t('Yellow = Confirmed', 'Yellow = Confirmed')}
        </span>
        <span className='inline-flex items-center gap-1.5'>
          <span className='size-3 rounded-full bg-green-600' />
          {t('Green = Alert Sent', 'Green = Alert Sent')}
        </span>
        <span className='inline-flex items-center gap-1.5'>
          <span className='size-3 rounded-full bg-red-600' />
          {t('Red = Rejected', 'Red = Rejected')}
        </span>
      </div>

      <div className='grid gap-4 lg:grid-cols-3'>
        <div className='lg:col-span-2'>
          <LeafletMap
            className='h-[420px] w-full rounded-xl border'
            reports={reports}
            selectedReportId={selectedReport?.id}
            onSelectReport={setSelectedReport}
          />
        </div>

        <div className='space-y-3'>
          {selectedReport ? (
            <Card>
              <CardHeader>
                <div className='flex items-center justify-between gap-2'>
                  <Badge className={STATUS_BADGE[selectedReport.status]}>
                    {selectedReport.status}
                  </Badge>
                  <Badge variant='outline'>{selectedReport.severity}</Badge>
                </div>
                <CardTitle className='text-lg'>
                  {selectedReport.polling_unit_name}
                </CardTitle>
                <CardDescription>
                  {selectedReport.polling_unit_code} · {selectedReport.lga}
                </CardDescription>
              </CardHeader>
              <CardContent className='space-y-3'>
                <p className='text-sm'>{selectedReport.what_happened}</p>
                {selectedReport.status === 'rejected' &&
                  selectedReport.rejection_reason && (
                    <p className='rounded border border-destructive/40 bg-destructive/10 p-2 text-xs text-destructive'>
                      {t('Rejected:', 'Dem reject am:')}{' '}
                      {selectedReport.rejection_reason}
                    </p>
                  )}
                {mediaUrl(selectedReport.photo_url) && (
                  <img
                    src={mediaUrl(selectedReport.photo_url)!}
                    alt={selectedReport.polling_unit_name}
                    className='max-h-40 w-full rounded-md border object-cover'
                  />
                )}
                {mediaUrl(selectedReport.voice_url) && (
                  <audio
                    controls
                    src={mediaUrl(selectedReport.voice_url)!}
                    className='w-full'
                  />
                )}
                <div className='text-xs text-muted-foreground'>
                  {t('Confirmations:', 'Confirmations:')}{' '}
                  {selectedReport.confirmation_count} ·{' '}
                  {t('Notice check:', 'Notice check:')}{' '}
                  {selectedReport.notice_check_status}
                </div>
                <Button asChild size='lg' className='h-11 w-full'>
                  <Link to='/confirm'>
                    {t('Open in Confirm Screen', 'Go Confirm Screen')}
                    <ArrowRight className='size-4' />
                  </Link>
                </Button>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader>
                <CardTitle className='text-base'>
                  {t('Select a pin or report', 'Pick one pin or report')}
                </CardTitle>
                <CardDescription>
                  {t(
                    `${reports.length} report(s) shown on map.`,
                    `${reports.length} report(s) dey for map.`
                  )}
                </CardDescription>
              </CardHeader>
            </Card>
          )}

          <div className='max-h-72 space-y-2 overflow-y-auto'>
            {reports.map((rep) => (
              <button
                key={rep.id}
                type='button'
                onClick={() => setSelectedReport(rep)}
                className={`w-full rounded-lg border p-3 text-left transition hover:bg-muted/60 ${
                  selectedReport?.id === rep.id ? 'border-primary bg-primary/5' : ''
                }`}
              >
                <div className='flex items-center justify-between gap-2'>
                  <span className='flex items-center gap-1 text-sm font-medium'>
                    <MapPin className='size-3.5 text-muted-foreground' />
                    {rep.polling_unit_name}
                  </span>
                  <Badge className={STATUS_BADGE[rep.status]}>{rep.status}</Badge>
                </div>
                <p className='mt-1 line-clamp-2 text-xs text-muted-foreground'>
                  {rep.what_happened}
                </p>
              </button>
            ))}
          </div>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className='flex items-center gap-2 text-base'>
            <UserCheck className='size-4' />
            {t(
              'Polling Unit Observer Presence',
              'Observer Presence for Polling Units'
            )}
          </CardTitle>
          <CardDescription>
            {t(
              'Shows whether an accredited observer is currently checked in at each unit. Observer name, phone, and email are never shown to voters.',
              'E dey show whether observer dey ground for each polling unit. Nobody fit see observer name, phone, or email.'
            )}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className='grid gap-2 sm:grid-cols-2 lg:grid-cols-3'>
            {pollingUnits.map((unit) => (
              <div
                key={unit.id}
                className='flex items-start justify-between gap-2 rounded-lg border p-3'
              >
                <div className='min-w-0'>
                  <div className='text-sm font-medium'>{unit.name}</div>
                  <div className='text-xs text-muted-foreground'>
                    {unit.lga}, {unit.state}
                  </div>
                </div>
                {unit.observer_present ? (
                  <div className='shrink-0 text-right'>
                    <Badge className='bg-emerald-600 text-white'>
                      {t('Observer present', 'Observer present')}
                    </Badge>
                    {unit.observer_checked_in_at && (
                      <div className='mt-1 text-[11px] text-muted-foreground'>
                        {new Date(unit.observer_checked_in_at).toLocaleTimeString(
                          [],
                          { hour: '2-digit', minute: '2-digit' }
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <Badge variant='secondary' className='shrink-0'>
                    {t('No observer checked in yet', 'No observer checked in yet')}
                  </Badge>
                )}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
