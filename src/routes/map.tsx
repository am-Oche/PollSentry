import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { ArrowRight, Eye, MapPin, UserCheck } from 'lucide-react'
import { toast } from 'sonner'
import {
  ApiError,
  DANGER_BADGE_CLASS,
  formatReportCount,
  formatWitnessLabel,
  getIncidents,
  getPollingUnits,
  mediaUrl,
  toggleWitness,
  type IncidentSummary,
  type ReportStatus,
  type Severity,
} from '@/lib/api'
import { useAuthStore } from '@/stores/auth-store'
import { useDemoStore } from '@/stores/demo-store'
import { useLanguage } from '@/context/language-provider'
import { AllGoodCard, AllGoodCount } from '@/components/all-good'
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
  const { user, accessToken } = useAuthStore()
  const { enabled: demoEnabled } = useDemoStore()
  const queryClient = useQueryClient()
  const [statusFilter, setStatusFilter] = useState<'all' | ReportStatus>('all')
  const [severityFilter, setSeverityFilter] = useState<'all' | Severity>('all')
  const [selectedIncident, setSelectedIncident] =
    useState<IncidentSummary | null>(null)

  useEffect(() => {
    setSelectedIncident(null)
  }, [demoEnabled])

  const incidentsQuery = useQuery({
    queryKey: ['incidents', statusFilter, severityFilter, demoEnabled, Boolean(accessToken)],
    queryFn: () =>
      getIncidents(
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
      queryClient.invalidateQueries({ queryKey: ['incidents'] })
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

  const incidents = incidentsQuery.data?.items ?? []
  const mapPins = incidents.map((inc) => ({
    ...inc,
    id: inc.incident_key,
  }))
  const activeSelectedIncident = selectedIncident
    ? incidents.find((i) => i.incident_key === selectedIncident.incident_key) ??
      selectedIncident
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
            reports={mapPins}
            selectedReportId={activeSelectedIncident?.incident_key}
            onSelectReport={(pin) => {
              const found = incidents.find((i) => i.incident_key === pin.id)
              if (found) setSelectedIncident(found)
            }}
          />
        </div>

        <div className='space-y-3'>
          {activeSelectedIncident ? (
            <Card>
              <CardHeader>
                <div className='flex flex-wrap items-center justify-between gap-2'>
                  <div className='flex flex-wrap items-center gap-1.5'>
                    <Badge className={STATUS_BADGE[activeSelectedIncident.status]}>
                      {activeSelectedIncident.status}
                    </Badge>
                    <Badge variant='secondary' data-testid='map-incident-report-count'>
                      {formatReportCount(activeSelectedIncident.report_count, lang)}
                    </Badge>
                  </div>
                  <div className='flex flex-wrap items-center gap-1.5'>
                    <Badge
                      variant='outline'
                      className={DANGER_BADGE_CLASS[activeSelectedIncident.danger_level]}
                    >
                      Danger: {activeSelectedIncident.danger_level}
                    </Badge>
                    <Badge variant='outline'>{activeSelectedIncident.severity}</Badge>
                  </div>
                </div>
                <CardTitle className='text-lg'>
                  {activeSelectedIncident.polling_unit_name}
                </CardTitle>
                <CardDescription>
                  {activeSelectedIncident.polling_unit_code} ·{' '}
                  {activeSelectedIncident.lga}
                </CardDescription>
              </CardHeader>
              <CardContent className='space-y-3'>
                <p className='text-sm'>{activeSelectedIncident.what_happened}</p>
                {mediaUrl(activeSelectedIncident.photo_url) && (
                  <img
                    src={mediaUrl(activeSelectedIncident.photo_url)!}
                    alt={activeSelectedIncident.polling_unit_name}
                    className='max-h-40 w-full rounded-md border object-cover'
                  />
                )}
                {mediaUrl(activeSelectedIncident.voice_url) && (
                  <audio
                    controls
                    src={mediaUrl(activeSelectedIncident.voice_url)!}
                    className='w-full'
                  />
                )}
                <div className='text-xs text-muted-foreground'>
                  {t('Confirmations:', 'Confirmations:')}{' '}
                  {activeSelectedIncident.confirmed_count} ·{' '}
                  {t('Notice check:', 'Notice check:')}{' '}
                  {activeSelectedIncident.notice_check_status}
                </div>
                <div className='flex items-center gap-1.5 text-xs font-medium text-muted-foreground'>
                  <Eye className='size-3.5' />
                  <span>
                    {formatWitnessLabel(activeSelectedIncident.witness_count, lang)}
                  </span>
                </div>
                {activeSelectedIncident.status !== 'rejected' &&
                  activeSelectedIncident.status !== 'rejection_pending_review' && (
                    <Button
                      type='button'
                      size='lg'
                      variant={
                        activeSelectedIncident.witnessed_by_me
                          ? 'default'
                          : 'outline'
                      }
                      aria-pressed={activeSelectedIncident.witnessed_by_me}
                      data-testid='map-witness-button'
                      disabled={witnessMutation.isPending}
                      className='h-11 w-full'
                      onClick={() =>
                        handleWitnessTap(activeSelectedIncident.primary_report_id)
                      }
                    >
                      <Eye className='size-4' />
                      {activeSelectedIncident.witnessed_by_me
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
                  {t('Select a pin or incident', 'Pick one pin or incident')}
                </CardTitle>
                <CardDescription>
                  {t(
                    `${incidents.length} grouped incident(s) shown on map.`,
                    `${incidents.length} grouped incident(s) dey for map.`
                  )}
                </CardDescription>
              </CardHeader>
            </Card>
          )}

          <div className='max-h-72 space-y-2 overflow-y-auto'>
            {incidents.map((inc) => (
              <button
                key={inc.incident_key}
                type='button'
                data-testid='map-incident-card'
                onClick={() => setSelectedIncident(inc)}
                className={`w-full rounded-lg border p-3 text-left transition hover:bg-muted/60 ${
                  activeSelectedIncident?.incident_key === inc.incident_key
                    ? 'border-primary bg-primary/5'
                    : ''
                }`}
              >
                <div className='flex flex-wrap items-center justify-between gap-2'>
                  <span className='flex items-center gap-1 text-sm font-medium'>
                    <MapPin className='size-3.5 text-muted-foreground' />
                    {inc.polling_unit_name}
                  </span>
                  <div className='flex items-center gap-1.5'>
                    <Badge variant='secondary'>
                      {formatReportCount(inc.report_count, lang)}
                    </Badge>
                    <Badge className={STATUS_BADGE[inc.status]}>
                      {inc.status}
                    </Badge>
                  </div>
                </div>
                <p className='mt-1 line-clamp-2 text-xs text-muted-foreground'>
                  {inc.what_happened}
                </p>
                <div className='mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] font-medium text-muted-foreground'>
                  <span className='flex items-center gap-1'>
                    <Eye className='size-3' />
                    <span>{formatWitnessLabel(inc.witness_count, lang)}</span>
                  </span>
                  <span>Danger: {inc.danger_level}</span>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {(demoEnabled || user?.role !== 'admin') && (
        <AllGoodCard
          key={demoEnabled ? 'demo' : 'real'}
          units={pollingUnits}
          token={accessToken}
          demo={demoEnabled}
        />
      )}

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
                  <AllGoodCount summary={unit.all_good} />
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
