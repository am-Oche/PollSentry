import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import {
  BellRing,
  CheckCircle2,
  ExternalLink,
  FileSearch,
  ShieldAlert,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  ApiError,
  confirmReport,
  createAlert,
  getReportById,
  getReports,
  runNoticeCheck,
  type ProblemCategory,
  type ReportStatus,
} from '@/mocks/api'
import { useAuthStore } from '@/stores/auth-store'
import { useLanguage } from '@/context/language-provider'
import { AuthDialog } from '@/components/auth-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'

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

function getDangerLevel(confirmedCount: number): {
  label: string
  className: string
} {
  if (confirmedCount >= 3) {
    return { label: 'High', className: 'bg-red-600 text-white' }
  }
  if (confirmedCount === 2) {
    return { label: 'Medium', className: 'bg-amber-500 text-slate-950' }
  }
  if (confirmedCount === 1) {
    return { label: 'Low', className: 'bg-yellow-300 text-slate-950' }
  }
  return { label: 'Unconfirmed (0)', className: 'bg-slate-200 text-slate-800' }
}

function ConfirmScreen() {
  const { t } = useLanguage()
  const { user, accessToken } = useAuthStore()
  const queryClient = useQueryClient()

  const [authOpen, setAuthOpen] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [confirmNote, setConfirmNote] = useState('')

  const reportsQuery = useQuery({
    queryKey: ['reports', 'confirm-screen'],
    queryFn: () => getReports(),
  })

  const reports = reportsQuery.data?.items ?? []
  const activeId = selectedId ?? reports[0]?.id ?? null

  const detailQuery = useQuery({
    queryKey: ['report', activeId],
    queryFn: () => getReportById(activeId!),
    enabled: Boolean(activeId),
  })

  const detail = detailQuery.data
  const activeReport = detail?.report

  const confirmMutation = useMutation({
    mutationFn: () =>
      confirmReport(activeId!, { note: confirmNote }, accessToken),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reports'] })
      queryClient.invalidateQueries({ queryKey: ['report', activeId] })
      setConfirmNote('')
      toast.success(
        t('Report confirmed by second observer.', 'Second observer don confirm report.')
      )
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : 'Confirm failed')
    },
  })

  const noticeMutation = useMutation({
    mutationFn: () => runNoticeCheck(activeId!, {}, accessToken),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['reports'] })
      queryClient.invalidateQueries({ queryKey: ['report', activeId] })
      if (res.result === 'matched') {
        toast.success(t(`Notice matched: ${res.notice_title}`, `Notice match: ${res.notice_title}`))
      } else {
        toast.info(t('Notice Checker: Unverified (no matching INEC notice).', 'Notice Checker: Unverified (no match).'))
      }
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : 'Notice check failed')
    },
  })

  const alertMutation = useMutation({
    mutationFn: () => createAlert(activeId!, {}, accessToken),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reports'] })
      queryClient.invalidateQueries({ queryKey: ['report', activeId] })
      queryClient.invalidateQueries({ queryKey: ['alerts'] })
      toast.success(
        t('Calm alert published to public Alerts screen.', 'Calm alert don go out for public Alerts screen.')
      )
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : 'Alert failed')
    },
  })

  // Observer Dashboard GROUP BY category + lga
  const groupedSummary = useMemo(() => {
    const groups = new Map<
      string,
      {
        category: ProblemCategory
        lga: string
        totalReports: number
        confirmedReports: number
        pollingUnits: Set<string>
      }
    >()

    for (const r of reports) {
      const key = `${r.category}::${r.lga}`
      const existing = groups.get(key) ?? {
        category: r.category,
        lga: r.lga,
        totalReports: 0,
        confirmedReports: 0,
        pollingUnits: new Set<string>(),
      }
      existing.totalReports += 1
      if (r.status === 'confirmed' || r.status === 'alerted') {
        existing.confirmedReports += 1
      }
      existing.pollingUnits.add(r.polling_unit_code)
      groups.set(key, existing)
    }

    return Array.from(groups.values()).sort(
      (a, b) => b.confirmedReports - a.confirmedReports
    )
  }, [reports])

  const isObserver = user?.role === 'observer'
  const isOwnReport = Boolean(
    user && activeReport && user.id === activeReport.reporter_id
  )
  const canConfirm = Boolean(
    isObserver &&
      activeReport &&
      !isOwnReport &&
      activeReport.status !== 'alerted'
  )
  const canSendAlert = Boolean(
    isObserver &&
      activeReport &&
      activeReport.status === 'confirmed' &&
      detail?.notice_check !== null
  )

  const statusStepLabel: Record<ReportStatus, string> = {
    reported: t('1. Unverified', '1. Unverified'),
    confirmed: t('2. Confirmed', '2. Confirmed'),
    alerted: t('3. Alert Sent', '3. Alert Sent'),
  }

  return (
    <div className='mx-auto max-w-6xl space-y-6'>
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <div>
          <h1 className='text-2xl font-bold tracking-tight'>
            {t('Screen 3 — Confirm & Notice Checker', 'Screen 3 — Confirm & Notice Checker')}
          </h1>
          <p className='text-sm text-muted-foreground'>
            {t(
              'Only a second, different observer can confirm. Alert button stays disabled until confirmed + notice check runs.',
              'Only another observer fit confirm. Alert button no go open until dem confirm + run Notice Checker.'
            )}
          </p>
        </div>

        {!isObserver && (
          <Button type='button' onClick={() => setAuthOpen(true)}>
            {t('Sign in as Observer', 'Login as Observer')}
          </Button>
        )}
      </div>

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
                    <Badge variant='outline'>{rep.status}</Badge>
                  </div>
                  <p className='mt-1 text-xs text-muted-foreground'>
                    {CATEGORY_LABEL[rep.category]} · {rep.severity}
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
                        <Badge>{statusStepLabel[activeReport.status]}</Badge>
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

                    {activeReport.photo_sha256 && (
                      <div className='rounded-lg border p-3 text-xs'>
                        <span className='font-semibold'>
                          {t('Photo SHA-256 (stored silently):', 'Photo SHA-256 lock:')}
                        </span>{' '}
                        <code className='break-all text-muted-foreground'>
                          {activeReport.photo_sha256}
                        </code>
                      </div>
                    )}

                    {activeReport.voice_url && (
                      <div className='space-y-1 rounded-lg border p-3'>
                        <p className='text-xs font-medium'>
                          {t('Voice note playback:', 'Voice note playback:')}
                        </p>
                        <audio controls src={activeReport.voice_url} className='w-full' />
                      </div>
                    )}

                    {/* Step 2A: Confirm */}
                    <div className='space-y-3 rounded-xl border p-4'>
                      <div className='flex items-center justify-between'>
                        <h3 className='flex items-center gap-2 font-semibold'>
                          <CheckCircle2 className='size-4 text-yellow-600' />
                          {t('1. Second Observer Confirmation', '1. Second Observer Confirm')}
                        </h3>
                        <span className='text-xs text-muted-foreground'>
                          {detail.confirmations.length}{' '}
                          {t('confirmation(s)', 'confirm(s)')}
                        </span>
                      </div>

                      {isOwnReport && (
                        <p className='text-xs font-medium text-destructive'>
                          {t(
                            'You submitted this report. A DIFFERENT observer must confirm it.',
                            'Na you send dis report. Another observer must confirm am.'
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
                        className='w-full sm:w-auto'
                        disabled={!canConfirm || confirmMutation.isPending}
                        onClick={() => confirmMutation.mutate()}
                      >
                        <CheckCircle2 className='size-4' />
                        {t('I confirm, this is true', 'I confirm, na true')}
                      </Button>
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
                          size='sm'
                          disabled={
                            (!isObserver && user?.role !== 'admin') ||
                            noticeMutation.isPending
                          }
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
                              {t('Unverified — no matching INEC notice found.', 'Unverified — no INEC notice match am.')}
                            </p>
                          </div>
                        )
                      ) : (
                        <p className='text-xs text-muted-foreground'>
                          {t('Notice check has not run yet.', 'Dem never run Notice Check.')}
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
                        {t(
                          'Button stays disabled until status is Confirmed AND Notice Check has run.',
                          'Button no go open until report don Confirm AND Notice Check don run.'
                        )}
                      </p>
                      <Button
                        type='button'
                        size='lg'
                        variant='default'
                        disabled={!canSendAlert || alertMutation.isPending}
                        onClick={() => alertMutation.mutate()}
                      >
                        <BellRing className='size-4' />
                        {activeReport.status === 'alerted'
                          ? t('Alert Already Sent', 'Alert Don Go Out')
                          : t('Send Calm Pidgin Alert', 'Send Calm Pidgin Alert')}
                      </Button>
                    </div>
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

        {/* Tab 2: Observer Dashboard (grouping + plain danger level) */}
        <TabsContent value='observer-dashboard' className='mt-4'>
          <Card>
            <CardHeader>
              <CardTitle className='flex items-center gap-2'>
                <ShieldAlert className='size-5' />
                {t(
                  'Observer Dashboard — Grouped by Problem & LGA',
                  'Observer Dashboard — Group by Problem & Area'
                )}
              </CardTitle>
              <CardDescription>
                {t(
                  'Plain count rule (no AI): Low = 1 confirmed, Medium = 2 confirmed, High = 3+ confirmed.',
                  'Simple count rule (no AI): Low = 1 confirmed, Medium = 2 confirmed, High = 3+ confirmed.'
                )}
              </CardDescription>
            </CardHeader>
            <CardContent className='space-y-3'>
              {groupedSummary.map((group) => {
                const danger = getDangerLevel(group.confirmedReports)
                return (
                  <div
                    key={`${group.category}-${group.lga}`}
                    className='flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4'
                  >
                    <div>
                      <p className='font-semibold'>
                        {CATEGORY_LABEL[group.category]} — {group.lga}
                      </p>
                      <p className='text-xs text-muted-foreground'>
                        {group.totalReports} report(s) across{' '}
                        {group.pollingUnits.size} polling unit(s) ·{' '}
                        {group.confirmedReports} confirmed
                      </p>
                    </div>
                    <Badge className={danger.className}>
                      {t('Danger:', 'Danger:')} {danger.label}
                    </Badge>
                  </div>
                )
              })}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <AuthDialog open={authOpen} onOpenChange={setAuthOpen} />
    </div>
  )
}
