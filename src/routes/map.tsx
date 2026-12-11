import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { ArrowRight, Eye, MapPin, UserCheck } from 'lucide-react'
import { toast } from 'sonner'
import {
  ApiError,
  formatWitnessLabel,
  getPollingUnits,
  getReports,
  mediaUrl,
  toggleWitness,
  type ReportStatus,
  type ReportSummary,
  type Severity,
} from '@/lib/api'
import { useAuthStore } from '@/stores/auth-store'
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
  const { lang, t } = useLanguage()
  const { accessToken } = useAuthStore()
  const { enabled: demoEnabled } = useDemoStore()
  const queryClient = useQueryClient()
  const [statusFilter, setStatusFilter] = useState<'all' | ReportStatus>('all')
  const [severityFilter, setSeverityFilter] = useState<'all' | Severity>('all')
  const [selectedReport, setSelectedReport] = useState<ReportSummary | null>(
    null
  )

  useEffect(() => {
    setSelectedReport(null)
  }, [demoEnabled])

  const reportsQuery = useQuery({
    queryKey: ['reports', statusFilter, severityFilter, demoEnabled, Boolean(accessToken)],
    queryFn: () =>
      getReports(
        {
          status: statusFilter === 'all' ? undefined : statusFilter,
          severity: severityFilter === 'all' ? undefined : severityFilter,
        },
        accessToken
      ),
  })

  const witnessMutation = useMutation({
    mutationFn: (reportId: string) => toggleWitness(reportId, accessToken),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['reports'] })
      queryClient.invalidateQueries({ queryKey: ['alerts'] })
      queryClient.invalidateQueries({ queryKey: ['report', res.report_id] })
      toast.success(
        res.witnessed_by_me
          ? t('Witness added (count only, no name shown).', 'Witness count don add.')
          : t('Witness removed.', 'Witness don comot.')
      )
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError
          ? err.message
          : t('Could not update witness count.', 'No fit update witness count.')
      )
    },
  })

  function handleWitnessTap(reportId: string) {
    if (!demoEnabled && !accessToken) {
      toast.info(
        t(
          'Sign in first to tap "I saw it too" (prevents spam; your name is never shown).',
          'Abeg login first to tap "I saw it too" (nobody go see your name).'
        )
      )
      return
    }
    witnessMutation.mutate(reportId)
  }

  const pollingUnitsQuery = useQuery({
    queryKey: ['polling-units-map-presence', demoEnabled],
    queryFn: () => getPollingUnits(),
  })

  const reports = reportsQuery.data?.items ?? []
  const activeSelectedReport = selectedReport
    ? reports.find((r) => r.id === selectedReport.id) ?? selectedReport
    : null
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
            selectedReportId={activeSelectedReport?.id}
            onSelectReport={setSelectedReport}
          />
        </div>

        <div className='space-y-3'>
          {activeSelectedReport ? (
            <Card>
              <CardHeader>
                <div className='flex items-center justify-between gap-2'>
                  <Badge className={STATUS_BADGE[activeSelectedReport.status]}>
                    {activeSelectedReport.status}
                  </Badge>
                  <Badge variant='outline'>{activeSelectedReport.severity}</Badge>
                </div>
                <CardTitle className='text-lg'>
                  {activeSelectedReport.polling_unit_name}
                </CardTitle>
                <CardDescription>
                  {activeSelectedReport.polling_unit_code} · {activeSelectedReport.lga}
                </CardDescription>
              </CardHeader>
              <CardContent className='space-y-3'>
                <p className='text-sm'>{activeSelectedReport.what_happened}</p>
                {activeSelectedReport.status === 'rejected' &&
                  activeSelectedReport.rejection_reason && (
                    <p className='rounded border border-destructive/40 bg-destructive/10 p-2 text-xs text-destructive'>
                      {t('Rejected:', 'Dem reject am:')}{' '}
                      {activeSelectedReport.rejection_reason}
                    </p>
                  )}
                {mediaUrl(activeSelectedReport.photo_url) && (
                  <img
                    src={mediaUrl(activeSelectedReport.photo_url)!}
                    alt={activeSelectedReport.polling_unit_name}
                    className='max-h-40 w-full rounded-md border object-cover'
                  />
                )}
                {mediaUrl(activeSelectedReport.voice_url) && (
                  <audio
                    controls
                    src={mediaUrl(activeSelectedReport.voice_url)!}
                    className='w-full'
                  />
                )}
                <div className='text-xs text-muted-foreground'>
                  {t('Confirmations:', 'Confirmations:')}{' '}
                  {activeSelectedReport.confirmation_count} ·{' '}
                  {t('Notice check:', 'Notice check:')}{' '}
                  {activeSelectedReport.notice_check_status}
                </div>
                <div className='flex items-center gap-1.5 text-xs font-medium text-muted-foreground'>
                  <Eye className='size-3.5' />
                  <span>
                    {formatWitnessLabel(activeSelectedReport.witness_count ?? 0, lang)}
                  </span>
                </div>
                {activeSelectedReport.status !== 'rejected' &&
                  activeSelectedReport.status !== 'rejection_pending_review' && (
                    <Button
                      type='button'
                      size='lg'
                      variant={
                        activeSelectedReport.witnessed_by_me ? 'default' : 'outline'
                      }
                      aria-pressed={Boolean(activeSelectedReport.witnessed_by_me)}
                      data-testid='map-witness-button'
                      disabled={witnessMutation.isPending}
                      className='h-11 w-full'
                      onClick={() => handleWitnessTap(activeSelectedReport.id)}
                    >
                      <Eye className='size-4' />
                      {activeSelectedReport.witnessed_by_me
                        ? t('I saw it too (Recorded)', 'I see am too (Added)')
                        : t('I saw it too', 'I see am too')}
                    </Button>
                  )}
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
                <p className='mt-1.5 flex items-center gap-1 text-[11px] font-medium text-muted-foreground'>
                  <Eye className='size-3' />
                  <span>{formatWitnessLabel(rep.witness_count ?? 0, lang)}</span>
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
