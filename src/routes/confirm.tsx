import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, createFileRoute } from '@tanstack/react-router'
import {
  type ColumnDef,
  type SortingState,
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
} from '@tanstack/react-table'
import {
  Ban,
  BellRing,
  CheckCircle2,
  Crosshair,
  ExternalLink,
  Eye,
  FileSearch,
  LogOut,
  MapPinCheck,
  ShieldAlert,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  ApiError,
  DANGER_BADGE_CLASS,
  checkInObserver,
  checkOutObserver,
  confirmReport,
  createAlert,
  formatReportCount,
  formatWitnessLabel,
  getIncidents,
  getMyObserverCheckIn,
  getPollingUnits,
  getReportById,
  getReports,
  mediaUrl,
  rejectReport,
  runNoticeCheck,
  sendAllClear,
  type IncidentSummary,
  type ProblemCategory,
  type ReportStatus,
} from '@/lib/api'
import { useAuthStore } from '@/stores/auth-store'
import { DEMO_OBSERVER_USER, useDemoStore } from '@/stores/demo-store'
import { useLanguage } from '@/context/language-provider'
import { DataTableColumnHeader } from '@/components/data-table'
import { PhotoVerifyButton } from '@/components/photo-verify'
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'

export const Route = createFileRoute('/confirm')({
  component: ConfirmScreen,
})

const CATEGORY_LABEL: Record<ProblemCategory, string> = {
  vote_buying: 'Vote buying',
  violence_intimidation: 'Violence / Intimidation',
  missing_materials: 'Missing materials',
  late_start: 'Late start',
  fake_inec_notice: 'Fake INEC notice',
  other: 'Other',
}

function ConfirmScreen() {
  const { lang, t } = useLanguage()
  const { user, accessToken } = useAuthStore()
  const { enabled: demoEnabled } = useDemoStore()
  const queryClient = useQueryClient()

  const effectiveUser = demoEnabled ? DEMO_OBSERVER_USER : user
  const isObserver = effectiveUser?.role === 'observer'

  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [confirmNote, setConfirmNote] = useState('')
  const [rejectReason, setRejectReason] = useState('')
  const [checkInPuCode, setCheckInPuCode] = useState(
    effectiveUser?.polling_unit_code || 'FCT/AMAC/01/001'
  )
  const [checkInGps, setCheckInGps] = useState<{ lat: number; lng: number } | null>(
    null
  )
  const [sorting, setSorting] = useState<SortingState>([
    { id: 'confirmedReports', desc: true },
  ])

  useEffect(() => {
    setSelectedId(null)
  }, [demoEnabled])

  const pollingUnitsQuery = useQuery({
    queryKey: ['polling-units', 'checkin-list', demoEnabled],
    queryFn: () => getPollingUnits({ limit: 20 }),
  })

  const checkInStatusQuery = useQuery({
    queryKey: ['observer-checkin', 'me', demoEnabled, effectiveUser?.id],
    queryFn: () => getMyObserverCheckIn(accessToken),
    enabled: isObserver && (demoEnabled || Boolean(accessToken)),
  })

  const checkInMutation = useMutation({
    mutationFn: () =>
      checkInObserver(
        {
          polling_unit_code: checkInPuCode,
          latitude: checkInGps?.lat ?? null,
          longitude: checkInGps?.lng ?? null,
        },
        accessToken
      ),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['observer-checkin'] })
      queryClient.invalidateQueries({ queryKey: ['polling-units'] })
      queryClient.invalidateQueries({ queryKey: ['admin', 'observer-checkins'] })
      toast.success(
        t(
          `Checked in at ${res.polling_unit_name}.`,
          `You don check in for ${res.polling_unit_name}.`
        )
      )
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : 'Check-in failed')
    },
  })

  const checkOutMutation = useMutation({
    mutationFn: () => checkOutObserver(accessToken),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['observer-checkin'] })
      queryClient.invalidateQueries({ queryKey: ['polling-units'] })
      queryClient.invalidateQueries({ queryKey: ['admin', 'observer-checkins'] })
      toast.success(
        t(
          `Checked out of ${res.polling_unit_name}. History kept.`,
          `You don check out from ${res.polling_unit_name}. History dey intact.`
        )
      )
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : 'Check-out failed')
    },
  })

  function handleOptionalGps() {
    if (!navigator.geolocation) {
      toast.error(t('GPS unavailable; checking in without GPS.', 'GPS no dey; check in still go work.'))
      return
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCheckInGps({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        })
        toast.success(t('GPS coordinates attached (optional).', 'GPS location don attach.'))
      },
      () => {
        toast.info(t('GPS skipped — GPS is optional for check-in.', 'GPS no compulsory for check-in.'))
      }
    )
  }

  const reportsQuery = useQuery({
    queryKey: ['reports', 'confirm-screen', demoEnabled, Boolean(accessToken)],
    queryFn: () => getReports(undefined, accessToken),
  })

  const incidentsQuery = useQuery({
    queryKey: ['incidents', 'confirm-dashboard', demoEnabled, Boolean(accessToken)],
    queryFn: () => getIncidents(undefined, accessToken),
  })

  const reports = reportsQuery.data?.items ?? []
  const incidents = incidentsQuery.data?.items ?? []
  const activeId = selectedId ?? reports[0]?.id ?? null

  const detailQuery = useQuery({
    queryKey: ['report', activeId, demoEnabled, Boolean(accessToken)],
    queryFn: () => getReportById(activeId!, accessToken),
    enabled: Boolean(activeId),
  })

  const detail = detailQuery.data
  const activeReport = detail?.report

  const confirmMutation = useMutation({
    mutationFn: () =>
      confirmReport(
        activeId!,
        { note: confirmNote.trim() || undefined },
        accessToken ?? ''
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reports'] })
      queryClient.invalidateQueries({ queryKey: ['incidents'] })
      queryClient.invalidateQueries({ queryKey: ['report', activeId] })
      setConfirmNote('')
      toast.success(
        t(
          'Report confirmed by second observer.',
          'Second observer don confirm report.'
        )
      )
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : 'Confirm failed')
    },
  })

  const rejectMutation = useMutation({
    mutationFn: () =>
      rejectReport(activeId!, { reason: rejectReason.trim() }, accessToken ?? ''),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reports'] })
      queryClient.invalidateQueries({ queryKey: ['incidents'] })
      queryClient.invalidateQueries({ queryKey: ['report', activeId] })
      setRejectReason('')
      toast.success(
        t('Report marked as rejected.', 'Dem don reject dis report.')
      )
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : 'Reject failed')
    },
  })

  const noticeMutation = useMutation({
    mutationFn: () => runNoticeCheck(activeId!, {}, accessToken ?? ''),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['reports'] })
      queryClient.invalidateQueries({ queryKey: ['incidents'] })
      queryClient.invalidateQueries({ queryKey: ['report', activeId] })
      if (res.result === 'matched') {
        toast.success(
          t(
            `Notice matched: ${res.notice_title}`,
            `Notice match: ${res.notice_title}`
          )
        )
      } else {
        toast.info(
          t(
            'Notice Checker: Unverified (no matching official notice).',
            'Notice Checker: Unverified (no match).'
          )
        )
      }
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : 'Notice check failed')
    },
  })

  const alertMutation = useMutation({
    mutationFn: () => createAlert(activeId!, {}, accessToken ?? ''),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reports'] })
      queryClient.invalidateQueries({ queryKey: ['incidents'] })
      queryClient.invalidateQueries({ queryKey: ['report', activeId] })
      queryClient.invalidateQueries({ queryKey: ['alerts'] })
      toast.success(
        t(
          'Calm alert published to public Alerts screen.',
          'Calm alert don go out for public Alerts screen.'
        )
      )
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : 'Alert failed')
    },
  })

  const allClearMutation = useMutation({
    mutationFn: () => sendAllClear(activeId!, accessToken ?? ''),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reports'] })
      queryClient.invalidateQueries({ queryKey: ['incidents'] })
      queryClient.invalidateQueries({ queryKey: ['report', activeId] })
      queryClient.invalidateQueries({ queryKey: ['alerts'] })
      toast.success(
        t(
          'All-Clear published to public Alerts screen.',
          'All-Clear don go out for public Alerts screen.'
        )
      )
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : 'All-Clear failed')
    },
  })

  // Observer Dashboard rows come directly from API grouped incidents (never derived client-side)
  const groupColumns = useMemo<ColumnDef<IncidentSummary>[]>(
    () => [
      {
        accessorKey: 'polling_unit_name',
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            title={t('Polling Unit', 'Polling Unit')}
          />
        ),
        cell: ({ row }) => (
          <div>
            <div className='font-medium'>{row.original.polling_unit_name}</div>
            <div className='text-xs text-muted-foreground'>
              {row.original.polling_unit_code} · {row.original.lga}
            </div>
          </div>
        ),
      },
      {
        accessorKey: 'category',
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            title={t('Problem Type', 'Problem Type')}
          />
        ),
        cell: ({ row }) => (
          <span className='font-medium'>
            {CATEGORY_LABEL[row.original.category]}
          </span>
        ),
      },
      {
        accessorKey: 'report_count',
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            title={t('Reports', 'Reports')}
          />
        ),
        cell: ({ row }) => (
          <Badge variant='secondary' data-testid='dashboard-report-count'>
            {formatReportCount(row.original.report_count, lang)}
          </Badge>
        ),
      },
      {
        accessorKey: 'confirmed_count',
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            title={t('Confirmed', 'Confirmed')}
          />
        ),
      },
      {
        accessorKey: 'witness_count',
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            title={t('Witnesses', 'Witnesses')}
          />
        ),
        cell: ({ row }) => (
          <span className='text-xs text-muted-foreground'>
            {formatWitnessLabel(row.original.witness_count, lang)}
          </span>
        ),
      },
      {
        id: 'danger',
        accessorKey: 'danger_level',
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            title={t('Danger Level', 'Danger Level')}
          />
        ),
        cell: ({ row }) => (
          <Badge
            variant='outline'
            data-testid='dashboard-danger-level'
            className={DANGER_BADGE_CLASS[row.original.danger_level]}
          >
            {row.original.danger_level}
          </Badge>
        ),
      },
    ],
    [lang, t]
  )

  const dashboardTable = useReactTable({
    data: incidents,
    columns: groupColumns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  })

  const canModerate = Boolean(
    effectiveUser &&
      (effectiveUser.role === 'observer' || effectiveUser.role === 'admin')
  )
  const isOwnReport = Boolean(
    effectiveUser && activeReport && effectiveUser.id === activeReport.reporter_id
  )
  const canConfirmOrReject = Boolean(
    isObserver &&
      activeReport &&
      !isOwnReport &&
      activeReport.status !== 'alerted' &&
      activeReport.status !== 'rejected' &&
      activeReport.status !== 'rejection_pending_review'
  )

  const fakeNoticeBlocked = Boolean(
    activeReport?.category === 'fake_inec_notice' &&
      detail?.notice_check?.result !== 'matched'
  )

  const canSendAlert = Boolean(
    isObserver &&
      activeReport &&
      activeReport.status === 'confirmed' &&
      detail?.notice_check !== null &&
      !fakeNoticeBlocked
  )

  const showAllClearSection = Boolean(
    activeReport &&
      (activeReport.status === 'confirmed' || activeReport.status === 'alerted')
  )
  const allClearSent = Boolean(detail?.all_clear || activeReport?.has_all_clear)
  const canSendAllClear = Boolean(
    isObserver &&
      activeReport &&
      !isOwnReport &&
      activeReport.status === 'alerted' &&
      !allClearSent
  )

  const statusStepLabel: Record<ReportStatus, string> = {
    reported: t('1. Unverified', '1. Unverified'),
    confirmed: t('2. Confirmed', '2. Confirmed'),
    alerted: t('3. Alert Sent', '3. Alert Sent'),
    rejection_pending_review: t('Pending 2nd Review', 'Pending 2nd Review'),
    rejected: t('Rejected', 'Rejected'),
  }

  const photoHref = mediaUrl(activeReport?.photo_url)
  const videoHref = mediaUrl(activeReport?.video_url)
  const voiceHref = mediaUrl(activeReport?.voice_url)

  return (
    <div className='mx-auto max-w-6xl space-y-6'>
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <div>
          <h1 className='text-2xl font-bold tracking-tight'>
            {t(
              'Screen 3 — Confirm & Notice Checker',
              'Screen 3 — Confirm & Notice Checker'
            )}
          </h1>
          <p className='text-sm text-muted-foreground'>
            {t(
              'Only a second, different observer can confirm or reject. Alert button stays disabled until confirmed + notice check runs.',
              'Only another observer fit confirm or reject. Alert button no go open until dem confirm + run Notice Checker.'
            )}
          </p>
        </div>

        {demoEnabled ? (
          <Badge variant='secondary' className='text-xs'>
            {t(
              `Demo Observer (${DEMO_OBSERVER_USER.email})`,
              `Demo Observer (${DEMO_OBSERVER_USER.email})`
            )}
          </Badge>
        ) : (
          !isObserver && (
            <Button asChild size='lg' className='h-11'>
              <Link to='/sign-in'>
                {t('Sign in as Observer', 'Login as Observer')}
              </Link>
            </Button>
          )
        )}
      </div>

      {/* Observer Check-In (Observer only; GPS optional; history preserved) */}
      {isObserver && (
        <Card data-testid='observer-checkin-card'>
          <CardHeader className='pb-3'>
            <div className='flex flex-wrap items-center justify-between gap-2'>
              <div>
                <CardTitle className='flex items-center gap-2 text-lg'>
                  <MapPinCheck className='size-5 text-emerald-600' />
                  {t('Observer Check-In', 'Observer Check-In')}
                </CardTitle>
                <CardDescription>
                  {t(
                    'Accredited observers tap Check In on arrival (GPS optional). Checking in at a new unit automatically checks you out of the old one.',
                    'Observers go tap Check In when dem reach polling unit (GPS optional). If you check in for new unit, e go check you out from old one.'
                  )}
                </CardDescription>
              </div>
              {checkInStatusQuery.data?.active ? (
                <Badge
                  data-testid='active-checkin-badge'
                  className='bg-emerald-600 text-white hover:bg-emerald-600'
                >
                  {t(
                    `Checked in: ${checkInStatusQuery.data.active.polling_unit_name}`,
                    `Checked in: ${checkInStatusQuery.data.active.polling_unit_name}`
                  )}
                </Badge>
              ) : (
                <Badge variant='outline'>
                  {t('Not checked in', 'Never check in')}
                </Badge>
              )}
            </div>
          </CardHeader>
          <CardContent className='space-y-4'>
            <div className='flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center'>
              <Select value={checkInPuCode} onValueChange={setCheckInPuCode}>
                <SelectTrigger
                  aria-label='Check-in polling unit'
                  className='h-11 w-full min-w-0 sm:flex-1 [&>span]:truncate'
                >
                  <SelectValue placeholder='Select polling unit' />
                </SelectTrigger>
                <SelectContent>
                  {(pollingUnitsQuery.data?.items ?? []).map((pu) => (
                    <SelectItem key={pu.id} value={pu.code}>
                      {pu.name} ({pu.code})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Button
                type='button'
                variant='outline'
                size='lg'
                className='h-11'
                onClick={handleOptionalGps}
              >
                <Crosshair className='size-4' />
                {checkInGps
                  ? `${checkInGps.lat}, ${checkInGps.lng}`
                  : t('Add GPS (Optional)', 'Add GPS (Optional)')}
              </Button>
            </div>

            <div className='flex flex-wrap items-center gap-2'>
              <Button
                type='button'
                size='lg'
                data-testid='observer-checkin-button'
                className='h-11 bg-emerald-600 text-white hover:bg-emerald-700'
                disabled={
                  checkInMutation.isPending ||
                  checkInStatusQuery.data?.active?.polling_unit_code === checkInPuCode
                }
                onClick={() => checkInMutation.mutate()}
              >
                <MapPinCheck className='size-4' />
                {checkInMutation.isPending
                  ? t('Checking in...', 'Dey check in...')
                  : t("I'm here — Check In", "I'm here — Check In")}
              </Button>

              {checkInStatusQuery.data?.active && (
                <Button
                  type='button'
                  size='lg'
                  variant='outline'
                  data-testid='observer-checkout-button'
                  className='h-11'
                  disabled={checkOutMutation.isPending}
                  onClick={() => checkOutMutation.mutate()}
                >
                  <LogOut className='size-4' />
                  {checkOutMutation.isPending
                    ? t('Checking out...', 'Dey check out...')
                    : t('Check Out', 'Check Out')}
                </Button>
              )}
            </div>

            {Boolean(checkInStatusQuery.data?.history.length) && (
              <div className='space-y-1.5 border-t pt-3'>
                <p className='text-xs font-semibold text-muted-foreground'>
                  {t('Check-In History (kept, never deleted):', 'Check-In History:')}
                </p>
                <div className='space-y-1 text-xs'>
                  {checkInStatusQuery.data!.history.slice(0, 4).map((entry) => (
                    <div
                      key={entry.id}
                      className='flex flex-wrap items-center justify-between gap-2 rounded bg-muted/40 px-2.5 py-1.5'
                    >
                      <span className='font-medium'>{entry.polling_unit_name}</span>
                      <span className='text-muted-foreground'>
                        In: {new Date(entry.checked_in_at).toLocaleTimeString()} ·{' '}
                        {entry.checked_out_at
                          ? `Out: ${new Date(entry.checked_out_at).toLocaleTimeString()}`
                          : t('Active now', 'Dey there now')}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <Tabs defaultValue='confirm-queue'>
        <TabsList>
          <TabsTrigger value='confirm-queue'>
            {t('Confirm Queue', 'Confirm Queue')} ({reports.length})
          </TabsTrigger>
          <TabsTrigger value='observer-dashboard'>
            {t('Observer Dashboard (Grouped)', 'Observer Dashboard (Grouped)')}
          </TabsTrigger>
        </TabsList>

        <TabsContent value='confirm-queue' className='mt-4'>
          <div className='grid gap-4 lg:grid-cols-3'>
            {/* Report List */}
            <div className='space-y-2'>
              {reports.map((rep) => (
                <button
                  key={rep.id}
                  type='button'
                  onClick={() => setSelectedId(rep.id)}
                  className={`w-full rounded-lg border p-3 text-left transition hover:bg-muted/60 ${
                    activeId === rep.id
                      ? 'border-primary bg-primary/5 ring-1 ring-primary'
                      : ''
                  }`}
                >
                  <div className='flex items-center justify-between gap-2'>
                    <span className='text-sm font-semibold'>
                      {rep.polling_unit_name}
                    </span>
                    <Badge
                      variant={
                        rep.status === 'rejected' ? 'destructive' : 'outline'
                      }
                    >
                      {rep.status}
                    </Badge>
                  </div>
                  <p className='mt-1 text-xs text-muted-foreground'>
                    {CATEGORY_LABEL[rep.category]} · {rep.severity} ·{' '}
                    {formatWitnessLabel(rep.witness_count ?? 0, lang)}
                  </p>
                </button>
              ))}
            </div>

            {/* Detail & Actions */}
            <div className='lg:col-span-2'>
              {activeReport && detail ? (
                <Card>
                  <CardHeader>
                    <div className='flex flex-wrap items-center justify-between gap-2'>
                      <div className='flex flex-wrap gap-2'>
                        <Badge
                          variant={
                            activeReport.status === 'rejected'
                              ? 'destructive'
                              : 'default'
                          }
                        >
                          {statusStepLabel[activeReport.status]}
                        </Badge>
                        <Badge variant='outline'>
                          {CATEGORY_LABEL[activeReport.category]}
                        </Badge>
                        <Badge variant='secondary'>{activeReport.severity}</Badge>
                      </div>
                      <span className='text-xs text-muted-foreground'>
                        {new Date(activeReport.created_at).toLocaleString()}
                      </span>
                    </div>
                    <CardTitle className='text-xl'>
                      {activeReport.polling_unit_name}
                    </CardTitle>
                    <CardDescription>
                      {activeReport.polling_unit_code} · {activeReport.lga},{' '}
                      {activeReport.state}
                    </CardDescription>
                  </CardHeader>

                  <CardContent className='space-y-5'>
                    <div className='rounded-lg border bg-muted/30 p-3 text-sm'>
                      {activeReport.what_happened}
                    </div>

                    <div
                      data-testid='confirm-witness-count'
                      className='flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/20 px-3 py-2 text-xs'
                    >
                      <span className='flex items-center gap-1.5 font-semibold'>
                        <Eye className='size-4 text-muted-foreground' />
                        {formatWitnessLabel(activeReport.witness_count ?? 0, lang)}
                      </span>
                      <span className='text-muted-foreground'>
                        {t(
                          'Supporting evidence only — does not confirm or trigger an alert.',
                          'Na supporting proof only — e no fit confirm or trigger alert.'
                        )}
                      </span>
                    </div>

                    {activeReport.status === 'rejected' &&
                      activeReport.rejection_reason && (
                        <div className='rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive'>
                          <span className='font-semibold'>
                            {t('Rejection reason:', 'Why dem reject am:')}
                          </span>{' '}
                          {activeReport.rejection_reason}
                        </div>
                      )}

                    {photoHref && (
                      <div className='space-y-2 rounded-lg border p-3'>
                        <img
                          src={photoHref}
                          alt={activeReport.polling_unit_name}
                          className='max-h-60 w-full rounded-md object-cover'
                        />
                      </div>
                    )}

                    {canModerate && activeReport.photo_sha256 && (
                      <PhotoVerifyButton
                        key={activeReport.id}
                        reportId={activeReport.id}
                        token={accessToken}
                        demo={demoEnabled}
                        categoryLabel={CATEGORY_LABEL}
                      />
                    )}

                    {activeReport.photo_sha256 && (
                      <div className='rounded-lg border p-3 text-xs'>
                        <span className='font-semibold'>
                          {t(
                            'Photo SHA-256 (stored silently):',
                            'Photo SHA-256 lock:'
                          )}
                        </span>{' '}
                        <code className='break-all text-muted-foreground'>
                          {activeReport.photo_sha256}
                        </code>
                      </div>
                    )}

                    {videoHref && (
                      <div className='rounded-lg border p-3'>
                        <video controls src={videoHref} className='max-h-60 w-full rounded' />
                      </div>
                    )}

                    {voiceHref && (
                      <div className='space-y-1 rounded-lg border p-3'>
                        <p className='text-xs font-medium'>
                          {t('Voice note playback:', 'Voice note playback:')}
                        </p>
                        <audio controls src={voiceHref} className='w-full' />
                      </div>
                    )}

                    {/* Step 2A: Confirm or Reject */}
                    <div className='space-y-4 rounded-xl border p-4'>
                      <div className='flex items-center justify-between'>
                        <h3 className='flex items-center gap-2 font-semibold'>
                          <CheckCircle2 className='size-4 text-yellow-600' />
                          {t(
                            '1. Second Observer Decision',
                            '1. Second Observer Decision'
                          )}
                        </h3>
                        <span className='text-xs text-muted-foreground'>
                          {detail.confirmations.length}{' '}
                          {t('confirmation(s)', 'confirm(s)')}
                        </span>
                      </div>

                      {isOwnReport && (
                        <p className='text-xs font-medium text-destructive'>
                          {t(
                            'You submitted this report. A DIFFERENT observer must confirm or reject it.',
                            'Na you send dis report. Another observer must confirm or reject am.'
                          )}
                        </p>
                      )}

                      <Textarea
                        rows={2}
                        value={confirmNote}
                        onChange={(e) => setConfirmNote(e.target.value)}
                        placeholder={t(
                          'Optional observer verification note...',
                          'Optional note from observer...'
                        )}
                      />

                      <Button
                        type='button'
                        size='lg'
                        className='h-11 w-full sm:w-auto'
                        disabled={!canConfirmOrReject || confirmMutation.isPending}
                        onClick={() => confirmMutation.mutate()}
                      >
                        <CheckCircle2 className='size-4' />
                        {t('I confirm, this is true', 'I confirm, na true')}
                      </Button>

                      <div className='space-y-2 border-t pt-4'>
                        <p className='text-xs font-medium text-muted-foreground'>
                          {t(
                            'Or reject a false / duplicate report with a reason (min 3 chars):',
                            'Or reject false report with reason (min 3 letters):'
                          )}
                        </p>
                        <Textarea
                          rows={2}
                          value={rejectReason}
                          onChange={(e) => setRejectReason(e.target.value)}
                          placeholder={t(
                            'Reason for rejecting this report...',
                            'Why you dey reject dis report...'
                          )}
                        />
                        <Button
                          type='button'
                          size='lg'
                          variant='destructive'
                          className='h-11 w-full sm:w-auto'
                          disabled={
                            !canConfirmOrReject ||
                            rejectReason.trim().length < 3 ||
                            rejectMutation.isPending
                          }
                          onClick={() => rejectMutation.mutate()}
                        >
                          <Ban className='size-4' />
                          {t('Reject Report', 'Reject Report')}
                        </Button>
                      </div>
                    </div>

                    {/* Step 2B: Notice Checker */}
                    <div className='space-y-3 rounded-xl border p-4'>
                      <div className='flex flex-wrap items-center justify-between gap-2'>
                        <h3 className='flex items-center gap-2 font-semibold'>
                          <FileSearch className='size-4 text-blue-600' />
                          {t('2. Notice Checker', '2. Notice Checker')}
                        </h3>
                        <Button
                          type='button'
                          variant='outline'
                          size='lg'
                          className='h-11'
                          disabled={!canModerate || noticeMutation.isPending}
                          onClick={() => noticeMutation.mutate()}
                        >
                          {t('Run Notice Check', 'Check Notice')}
                        </Button>
                      </div>

                      {detail.notice_check ? (
                        detail.notice_check.result === 'matched' ? (
                          <div className='rounded-lg border border-green-600/30 bg-green-500/10 p-3 text-sm'>
                            <p className='font-semibold text-green-700 dark:text-green-400'>
                              Matched: {detail.notice_check.notice_title}
                            </p>
                            {detail.notice_check.source_url && (
                              <a
                                href={detail.notice_check.source_url}
                                target='_blank'
                                rel='noreferrer'
                                className='mt-1 inline-flex items-center gap-1 text-xs underline'
                              >
                                {detail.notice_check.source_url}
                                <ExternalLink className='size-3' />
                              </a>
                            )}
                          </div>
                        ) : (
                          <div className='rounded-lg border bg-muted p-3 text-sm'>
                            <p className='font-semibold'>
                              {t(
                                'Unverified — no matching official INEC notice found.',
                                'Unverified — no INEC notice match am.'
                              )}
                            </p>
                          </div>
                        )
                      ) : (
                        <p className='text-xs text-muted-foreground'>
                          {t(
                            'Notice check has not run yet.',
                            'Dem never run Notice Check.'
                          )}
                        </p>
                      )}
                    </div>

                    {/* Step 3: Send Alert (DISABLED until confirmed + notice check) */}
                    <div className='space-y-2 rounded-xl border p-4'>
                      <h3 className='flex items-center gap-2 font-semibold'>
                        <BellRing className='size-4 text-green-600' />
                        {t('3. Publish Calm Alert', '3. Send Calm Alert')}
                      </h3>
                      <p className='text-xs text-muted-foreground'>
                        {fakeNoticeBlocked
                          ? t(
                              'Fake INEC notice alerts require a MATCHED Notice Check result before publishing.',
                              'Fake INEC notice must get MATCHED Notice Check before alert fit comot.'
                            )
                          : t(
                              'Button stays disabled until status is Confirmed AND Notice Check has run.',
                              'Button no go open until report don Confirm AND Notice Check don run.'
                            )}
                      </p>
                      <Button
                        type='button'
                        size='lg'
                        className='h-12 w-full sm:w-auto'
                        disabled={!canSendAlert || alertMutation.isPending}
                        onClick={() => alertMutation.mutate()}
                      >
                        <BellRing className='size-4' />
                        {activeReport.status === 'alerted'
                          ? t('Alert Already Sent', 'Alert Don Go Out')
                          : t('Send Calm Pidgin Alert', 'Send Calm Pidgin Alert')}
                      </Button>
                    </div>

                    {/* Step 4: Send All-Clear (observer only, different observer, after Alert) */}
                    {showAllClearSection && (
                      <div className='space-y-3 rounded-xl border border-emerald-600/30 bg-emerald-50/40 p-4 dark:bg-emerald-950/20'>
                        <h3 className='flex items-center gap-2 font-semibold text-emerald-900 dark:text-emerald-200'>
                          <CheckCircle2 className='size-4 text-emerald-600' />
                          {t(
                            '4. All-Clear (Problem Resolved)',
                            '4. All-Clear (Wahala Don Finish)'
                          )}
                        </h3>
                        <p className='text-xs text-muted-foreground'>
                          {isOwnReport
                            ? t(
                                'You reported this incident. A DIFFERENT observer must send the All-Clear.',
                                'Na you report dis matter. Another observer must send All-Clear.'
                              )
                            : allClearSent
                              ? t(
                                  'All-Clear is live on the public Alerts screen.',
                                  'All-Clear don live for public Alerts screen.'
                                )
                              : activeReport.status !== 'alerted'
                                ? t(
                                    'Publish the Alert first. Once resolved, a different observer can send All-Clear.',
                                    'Send Alert first. When problem don settle, another observer fit send All-Clear.'
                                  )
                                : t(
                                    'When voting resumes safely at this polling unit, send an All-Clear to voters.',
                                    'When voting don start back well, send All-Clear give voters.'
                                  )}
                        </p>

                        {detail.all_clear && (
                          <p className='rounded-lg border border-emerald-600/20 bg-background/80 p-3 text-sm'>
                            {detail.all_clear.translations.pcm}
                          </p>
                        )}

                        <Button
                          type='button'
                          size='lg'
                          data-testid='send-all-clear-button'
                          className='h-12 w-full bg-emerald-600 text-white hover:bg-emerald-700 sm:w-auto'
                          disabled={!canSendAllClear || allClearMutation.isPending}
                          onClick={() => allClearMutation.mutate()}
                        >
                          <CheckCircle2 className='size-4' />
                          {allClearSent
                            ? t('All-Clear Already Sent', 'All-Clear Don Go Out')
                            : allClearMutation.isPending
                              ? t('Sending All-Clear...', 'Dey send All-Clear...')
                              : t('Send All-Clear', 'Send All-Clear')}
                        </Button>
                      </div>
                    )}
                  </CardContent>
                </Card>
              ) : (
                <Card>
                  <CardContent className='py-8 text-center text-sm text-muted-foreground'>
                    {t('No report selected.', 'No report selected.')}
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
        </TabsContent>

        {/* Tab 2: Observer Dashboard (grouping + plain danger level in shadcn-admin Table) */}
        <TabsContent value='observer-dashboard' className='mt-4'>
          <Card>
            <CardHeader>
              <CardTitle className='flex items-center gap-2'>
                <ShieldAlert className='size-5' />
                {t(
                  'Observer Dashboard — Grouped Incidents',
                  'Observer Dashboard — Grouped Incidents'
                )}
              </CardTitle>
              <CardDescription>
                {t(
                  'Duplicate reports at the same polling unit, category, and close time window are grouped by the API. Danger word comes from confirmed count only.',
                  'Duplicate reports for same polling unit, category, and close time dey group together from API. Danger word come from confirmed count only.'
                )}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {/* Mobile summary cards (<768px) so Polling Unit, "5 reports", and API Danger word never clip */}
              <div className='space-y-2.5 md:hidden'>
                {incidents.length ? (
                  incidents.map((inc) => (
                    <div
                      key={inc.incident_key}
                      className='space-y-2 rounded-lg border p-3'
                    >
                      <div className='flex flex-wrap items-center justify-between gap-2'>
                        <span className='text-sm font-semibold'>
                          {inc.polling_unit_name}
                        </span>
                        <Badge
                          variant='secondary'
                          data-testid='dashboard-report-count'
                        >
                          {formatReportCount(inc.report_count, lang)}
                        </Badge>
                      </div>
                      <div className='flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground'>
                        <span>
                          {CATEGORY_LABEL[inc.category]} · {inc.lga}
                        </span>
                        <span>
                          {t('Confirmed:', 'Confirmed:')} {inc.confirmed_count}
                        </span>
                      </div>
                      <div className='flex flex-wrap items-center justify-between gap-2'>
                        <span className='text-xs text-muted-foreground'>
                          {formatWitnessLabel(inc.witness_count, lang)}
                        </span>
                        <Badge
                          variant='outline'
                          data-testid='dashboard-danger-level'
                          className={DANGER_BADGE_CLASS[inc.danger_level]}
                        >
                          Danger: {inc.danger_level}
                        </Badge>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className='py-6 text-center text-sm text-muted-foreground'>
                    {t('No reports yet.', 'No reports yet.')}
                  </p>
                )}
              </div>

              <div className='hidden rounded-md border md:block'>
                <Table>
                  <TableHeader>
                    {dashboardTable.getHeaderGroups().map((headerGroup) => (
                      <TableRow key={headerGroup.id}>
                        {headerGroup.headers.map((header) => (
                          <TableHead key={header.id}>
                            {header.isPlaceholder
                              ? null
                              : flexRender(
                                  header.column.columnDef.header,
                                  header.getContext()
                                )}
                          </TableHead>
                        ))}
                      </TableRow>
                    ))}
                  </TableHeader>
                  <TableBody>
                    {dashboardTable.getRowModel().rows.length ? (
                      dashboardTable.getRowModel().rows.map((row) => (
                        <TableRow key={row.id}>
                          {row.getVisibleCells().map((cell) => (
                            <TableCell key={cell.id}>
                              {flexRender(
                                cell.column.columnDef.cell,
                                cell.getContext()
                              )}
                            </TableCell>
                          ))}
                        </TableRow>
                      ))
                    ) : (
                      <TableRow>
                        <TableCell
                          colSpan={groupColumns.length}
                          className='h-24 text-center text-muted-foreground'
                        >
                          {t('No reports yet.', 'No reports yet.')}
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
