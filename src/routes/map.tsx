import { useEffect, useMemo, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { ALL_GOOD, PIN_LEGEND, pinLook, pinPulse } from '@/data/danger'
import { CATEGORY_WORDS, SEVERITY_WORDS } from '@/data/labels'
import { REPORT_STATUS } from '@/data/report-status'
import { ArrowRight, Eye, Megaphone, UserCheck, UserX, X } from 'lucide-react'
import { toast } from 'sonner'
import {
  formatReportCount,
  formatWitnessLabel,
  getIncidents,
  getPollingUnits,
  mediaUrl,
  toggleWitness,
  type PollingUnit,
  type ReportStatus,
  type Severity,
} from '@/lib/api'
import { plainError } from '@/lib/plain-error'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/context/language-provider'
import { useSession } from '@/hooks/use-session'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { AllGoodCard, AllGoodCount } from '@/components/all-good'
import { CategoryChip } from '@/components/category-icon'
import { DangerBadge } from '@/components/danger-badge'
import { LeafletMap, type MapPin } from '@/components/leaflet-map'
import { PageHeading } from '@/components/page-heading'
import { StatusBadge } from '@/components/status-badge'

export const Route = createFileRoute('/map')({
  component: MapScreen,
})

const unitPinId = (code: string) => `unit:${code}`

function ObserverHere({ unit }: { unit: PollingUnit | undefined }) {
  const { t } = useLanguage()
  const Icon = unit?.observer_present ? UserCheck : UserX
  return (
    <p className='flex items-center gap-2 text-sm'>
      <Icon
        aria-hidden
        className={cn(
          'size-5 shrink-0',
          unit?.observer_present ? 'text-brand' : 'text-muted-foreground'
        )}
      />
      {unit?.observer_present
        ? t('An observer is here now', 'Observer dey here now')
        : t('No observer here yet', 'Observer never reach here')}
    </p>
  )
}

function MapScreen() {
  const { lang, t } = useLanguage()
  const { demo, role, token } = useSession()
  const queryClient = useQueryClient()
  const [statusFilter, setStatusFilter] = useState<'all' | ReportStatus>('all')
  const [severityFilter, setSeverityFilter] = useState<'all' | Severity>('all')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const mapBoxRef = useRef<HTMLDivElement | null>(null)
  const sheetRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (!selectedId) return
    sheetRef.current?.scrollTo({ top: 0 })
    sheetRef.current?.focus({ preventScroll: true })
    mapBoxRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [selectedId])

  const incidentsQuery = useQuery({
    queryKey: ['incidents', statusFilter, severityFilter, demo, Boolean(token)],
    queryFn: () =>
      getIncidents(
        {
          status: statusFilter === 'all' ? undefined : statusFilter,
          severity: severityFilter === 'all' ? undefined : severityFilter,
        },
        token
      ),
  })
  const unitsQuery = useQuery({
    queryKey: ['polling-units-map-presence', demo],
    queryFn: () => getPollingUnits(),
  })

  const incidents = useMemo(
    () => incidentsQuery.data?.items ?? [],
    [incidentsQuery.data]
  )
  const units = useMemo(() => unitsQuery.data?.items ?? [], [unitsQuery.data])

  const pins = useMemo<MapPin[]>(
    () => [
      ...incidents.map((inc) => ({
        id: inc.incident_key,
        latitude: inc.latitude,
        longitude: inc.longitude,
        category: inc.category,
        count: inc.report_count,
        unit: inc.polling_unit_code,
        word: inc.danger_level,
        label: `${inc.polling_unit_name}. ${t(CATEGORY_WORDS[inc.category].en, CATEGORY_WORDS[inc.category].pcm)}. ${formatReportCount(inc.report_count, lang)}. Danger: ${inc.danger_level}. ${t(REPORT_STATUS[inc.status].en, REPORT_STATUS[inc.status].pcm)}`,
        ...pinLook(inc),
        pulse: pinPulse(inc),
      })),
      ...units
        .filter((unit) => unit.all_good?.total)
        .map((unit) => ({
          id: unitPinId(unit.code),
          latitude: unit.latitude,
          longitude: unit.longitude,
          mark: String(unit.all_good!.total),
          word: 'All good',
          label: `${unit.name}. All good here: ${unit.all_good!.total}`,
          ...ALL_GOOD,
        })),
    ],
    [incidents, units, lang, t]
  )

  const selected = incidents.find((i) => i.incident_key === selectedId)
  const selectedUnit = units.find((unit) =>
    selected
      ? unit.code === selected.polling_unit_code
      : unitPinId(unit.code) === selectedId
  )

  const witnessMutation = useMutation({
    mutationFn: (reportId: string) => toggleWitness(reportId, token),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['incidents'] })
      queryClient.invalidateQueries({ queryKey: ['reports'] })
      queryClient.invalidateQueries({ queryKey: ['alerts'] })
      queryClient.invalidateQueries({ queryKey: ['report', res.report_id] })
      toast.success(
        res.witnessed_by_me
          ? t(
              'Added. Your name is not shown.',
              'E don add. Nobody see your name.'
            )
          : t('Removed.', 'E don comot.')
      )
    },
    onError: (err) => toast.error(plainError(err, t)),
  })

  function handleWitnessTap(reportId: string) {
    if (!demo && !token) {
      toast.info(
        t(
          'Sign in first. Your name is never shown.',
          'Abeg login first. Nobody go see your name.'
        )
      )
      return
    }
    witnessMutation.mutate(reportId)
  }

  const sheetName = selected?.polling_unit_name ?? selectedUnit?.name

  return (
    <div className='space-y-5'>
      <PageHeading title={t('Map', 'Map')}>
        {t(
          'Tap a pin to see what is happening there.',
          'Tap any pin to see wetin dey happen there.'
        )}
      </PageHeading>

      <div className='grid grid-cols-2 gap-3 sm:max-w-md'>
        <Select
          value={statusFilter}
          onValueChange={(v) => setStatusFilter(v as 'all' | ReportStatus)}
        >
          <SelectTrigger
            aria-label={t('Show by status', 'Show by status')}
            className='w-full min-w-0'
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value='all'>
              {t('Every status', 'Every status')}
            </SelectItem>
            {(['reported', 'confirmed', 'alerted', 'rejected'] as const).map(
              (status) => (
                <SelectItem key={status} value={status}>
                  {t(REPORT_STATUS[status].en, REPORT_STATUS[status].pcm)}
                </SelectItem>
              )
            )}
          </SelectContent>
        </Select>
        <Select
          value={severityFilter}
          onValueChange={(v) => setSeverityFilter(v as 'all' | Severity)}
        >
          <SelectTrigger
            aria-label={t('Show by how serious', 'Show by how e serious')}
            className='w-full min-w-0'
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value='all'>{t('Any level', 'Any level')}</SelectItem>
            {(Object.keys(SEVERITY_WORDS) as Severity[]).map((level) => (
              <SelectItem key={level} value={level}>
                {t(SEVERITY_WORDS[level].en, SEVERITY_WORDS[level].pcm)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {(incidentsQuery.isError || unitsQuery.isError) && (
        <p role='alert' className='rounded-2xl border border-destructive p-4'>
          {plainError(incidentsQuery.error ?? unitsQuery.error, t)}
        </p>
      )}

      <div
        ref={mapBoxRef}
        className='relative scroll-mt-44 overflow-hidden rounded-4xl border-[6px] glass bg-card'
      >
        <LeafletMap
          className='h-[68svh] max-h-[680px] min-h-[440px]'
          pins={pins}
          selectedId={selectedId}
          onSelect={setSelectedId}
        />

        {/* Card from the bottom on phones, floating card on wide screens */}
        {sheetName && (
          <section
            ref={sheetRef}
            tabIndex={-1}
            aria-label={sheetName}
            data-testid='map-sheet'
            onKeyDown={(e) => {
              if (e.key === 'Escape') setSelectedId(null)
            }}
            className='absolute inset-x-2 bottom-2 z-10 max-h-[74%] animate-in overflow-y-auto overscroll-contain rounded-3xl p-4 text-popover-foreground glass-sheet outline-none fade-in slide-in-from-bottom-8 sm:inset-x-auto sm:right-4 sm:bottom-4 sm:w-96'
          >
            <div className='flex items-start gap-3'>
              <div
                data-testid='map-sheet-problem'
                className='flex min-w-0 flex-1 items-center gap-3'
              >
                {selected && (
                  <CategoryChip
                    category={selected.category}
                    className='size-14'
                  />
                )}
                <div className='min-w-0'>
                  <h2 className='text-xl leading-tight font-bold'>
                    {sheetName}
                  </h2>
                  {selected && (
                    <p
                      data-testid='map-sheet-category'
                      className='mt-0.5 font-semibold text-muted-foreground'
                    >
                      {t(
                        CATEGORY_WORDS[selected.category].en,
                        CATEGORY_WORDS[selected.category].pcm
                      )}
                    </p>
                  )}
                </div>
              </div>
              <Button
                type='button'
                size='icon'
                variant='ghost'
                aria-label={t('Close', 'Close')}
                onClick={() => setSelectedId(null)}
              >
                <X className='size-5' />
              </Button>
            </div>

            {selected && (
              <>
                <div className='mt-2 flex flex-wrap items-center gap-2'>
                  <DangerBadge
                    level={selected.danger_level}
                    data-testid='map-sheet-danger'
                    className='px-3 py-1.5 text-base font-bold'
                  />
                  <Badge
                    variant='secondary'
                    data-testid='map-incident-report-count'
                    className='px-3 py-1.5 text-base font-bold'
                  >
                    {formatReportCount(selected.report_count, lang)}
                  </Badge>
                </div>
                <div
                  data-testid='map-sheet-status'
                  className='mt-2 flex w-fit flex-wrap gap-2'
                >
                  {selected.confirmed_count > 0 &&
                    selected.status !== 'confirmed' && (
                      <StatusBadge status='confirmed' />
                    )}
                  <StatusBadge status={selected.status} />
                </div>
                <p className='mt-3'>{selected.what_happened}</p>
              </>
            )}

            <div className='mt-3 space-y-1.5 border-t pt-3'>
              <ObserverHere unit={selectedUnit} />
              <AllGoodCount summary={selectedUnit?.all_good} />
              {selected && (
                <p className='flex items-center gap-2 text-sm'>
                  <Eye
                    aria-hidden
                    className='size-5 shrink-0 text-muted-foreground'
                  />
                  {formatWitnessLabel(selected.witness_count, lang)}
                </p>
              )}
            </div>

            {selected && (
              <div className='mt-4 space-y-3'>
                {role === 'observer' && (
                  <Button asChild size='lg' className='w-full'>
                    <Link
                      to='/confirm'
                      search={{ report: selected.primary_report_id }}
                      data-testid='open-confirm'
                    >
                      {t('Open Confirm', 'Open Confirm')}
                      <ArrowRight className='size-5' />
                    </Link>
                  </Button>
                )}
                {selected.status !== 'rejected' &&
                  selected.status !== 'rejection_pending_review' && (
                    <Button
                      type='button'
                      variant={selected.witnessed_by_me ? 'default' : 'outline'}
                      aria-pressed={selected.witnessed_by_me}
                      data-testid='map-witness-button'
                      disabled={witnessMutation.isPending}
                      className='w-full'
                      onClick={() =>
                        handleWitnessTap(selected.primary_report_id)
                      }
                    >
                      <Eye />
                      {selected.witnessed_by_me
                        ? t('I saw it too (added)', 'I see am too (don add)')
                        : t('I saw it too', 'I see am too')}
                    </Button>
                  )}
                <div className='flex flex-wrap gap-2'>
                  <Badge variant='outline'>
                    {selected.notice_check_status === 'matched'
                      ? t('Notice: matched', 'Notice: e match')
                      : selected.notice_check_status === 'unverified'
                        ? t('Notice: unverified', 'Notice: unverified')
                        : t('Notice: not checked yet', 'Notice: never check')}
                  </Badge>
                </div>
                {mediaUrl(selected.photo_url) && (
                  <img
                    src={mediaUrl(selected.photo_url)!}
                    alt={t(
                      'Photo from the report',
                      'Photo wey come with the report'
                    )}
                    className='max-h-48 w-full rounded-2xl border object-cover'
                  />
                )}
                {mediaUrl(selected.voice_url) && (
                  <audio
                    controls
                    src={mediaUrl(selected.voice_url)!}
                    className='w-full'
                  />
                )}
              </div>
            )}
          </section>
        )}
      </div>

      <section aria-labelledby='legend-title'>
        <h2 id='legend-title' className='font-semibold'>
          {t('What the pin colours mean', 'Wetin pin colour mean')}
        </h2>
        <ul className='mt-2 flex flex-wrap gap-x-5 gap-y-2 text-sm'>
          {PIN_LEGEND.map((item) => (
            <li key={item.en} className='flex items-center gap-2'>
              <span
                aria-hidden
                className='size-4 rounded-full border border-black/30'
                style={{ background: item.bg }}
              />
              {t(item.en, item.pcm)}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby='incident-list-title'>
        <h2 id='incident-list-title' className='text-xl font-bold'>
          {t('All problems', 'All wahala')} ({incidents.length})
        </h2>
        {incidentsQuery.isSuccess && !incidents.length && (
          <p className='mt-2 text-muted-foreground'>
            {t('No problem reported here.', 'Nobody don report wahala.')}
          </p>
        )}
        <div className='mt-3 grid gap-3 md:grid-cols-2'>
          {incidents.map((inc) => (
            <button
              key={inc.incident_key}
              type='button'
              data-testid='map-incident-card'
              aria-pressed={selectedId === inc.incident_key}
              onClick={() => setSelectedId(inc.incident_key)}
              className={cn(
                'flex items-start gap-3 rounded-3xl border glass bg-card p-4 text-left transition-colors outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring',
                selectedId === inc.incident_key &&
                  'border-primary ring-1 ring-primary'
              )}
            >
              <CategoryChip category={inc.category} />
              <span className='min-w-0 space-y-2'>
                <span className='block font-semibold'>
                  {inc.polling_unit_name}
                </span>
                <span className='block text-sm text-muted-foreground'>
                  {t(
                    CATEGORY_WORDS[inc.category].en,
                    CATEGORY_WORDS[inc.category].pcm
                  )}{' '}
                  · {formatReportCount(inc.report_count, lang)}
                </span>
                <span className='flex flex-wrap gap-1.5'>
                  <DangerBadge level={inc.danger_level} />
                  <StatusBadge status={inc.status} />
                </span>
              </span>
            </button>
          ))}
        </div>
        <Button asChild variant='outline' className='mt-3 max-sm:w-full'>
          <Link to='/report'>
            <Megaphone />
            {t('Report a problem', 'Report wahala')}
          </Link>
        </Button>
      </section>

      {role !== 'admin' && (
        <AllGoodCard
          key={demo ? 'demo' : 'real'}
          units={units}
          token={token}
          demo={demo}
        />
      )}

      <section aria-labelledby='presence-title'>
        <h2 id='presence-title' className='text-xl font-bold'>
          {t('Where observers are', 'Where observers dey')}
        </h2>
        <p className='text-sm text-muted-foreground'>
          {t(
            'We never show who the observer is.',
            'We no dey ever show who the observer be.'
          )}
        </p>
        <ul className='mt-3 divide-y overflow-hidden rounded-3xl border glass bg-card'>
          {units.map((unit) => (
            <li
              key={unit.id}
              className='flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3'
            >
              <span>
                <span className='block font-medium'>{unit.name}</span>
                <AllGoodCount summary={unit.all_good} />
              </span>
              <ObserverHere unit={unit} />
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
