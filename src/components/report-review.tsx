import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { CATEGORY_WORDS, SEVERITY_WORDS } from '@/data/labels'
import { REPORT_STATUS } from '@/data/report-status'
import {
  Ban,
  BellRing,
  CheckCircle2,
  Eye,
  FileSearch,
  Lock,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  confirmReport,
  createAlert,
  formatWitnessLabel,
  getIncidents,
  getReportById,
  mediaUrl,
  rejectReport,
  runNoticeCheck,
  sendAllClear,
} from '@/lib/api'
import { plainError } from '@/lib/plain-error'
import { fullTime, shortTime } from '@/lib/time-ago'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/context/language-provider'
import { useSession } from '@/hooks/use-session'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Lifecycle, NotConfirmed } from '@/components/lifecycle'
import { LoadingRows, LoadProblem } from '@/components/load-problem'
import { NoticeBox } from '@/components/notice-box'
import { NoticeSource } from '@/components/notice-source'
import { PhotoVerifyButton } from '@/components/photo-verify'
import { PinnedReport } from '@/components/pinned-report'
import { StageMark } from '@/components/stage-mark'
import { AllClearBadge, StatusBadge } from '@/components/status-badge'

function Step({
  number,
  title,
  state,
  children,
}: {
  number: number
  title: string
  state: 'done' | 'now' | 'locked'
  children: React.ReactNode
}) {
  return (
    <li
      data-testid={`review-step-${number}`}
      data-state={state}
      className={cn(
        'flex gap-4 py-5',
        state === 'locked' && 'text-muted-foreground'
      )}
    >
      <StageMark state={state === 'locked' ? 'later' : state}>
        {state === 'locked' ? <Lock className='size-4' /> : number}
      </StageMark>
      <div className='min-w-0 flex-1 space-y-3'>
        <h3 className='pt-0.5 text-lg leading-snug font-bold'>{title}</h3>
        {children}
      </div>
    </li>
  )
}

/** One report: look at it, then confirm, check the notice, alert, all-clear. */
export function ReportReview({ reportId }: { reportId: string }) {
  const { lang, t } = useLanguage()
  const { demo, user, role, token } = useSession()
  const queryClient = useQueryClient()
  const [note, setNote] = useState('')
  const [reason, setReason] = useState('')
  const [rejecting, setRejecting] = useState(false)

  const detailQuery = useQuery({
    queryKey: ['report', reportId, demo, Boolean(token)],
    queryFn: () => getReportById(reportId, token),
    retry: 1,
  })

  // Other reports the API counts together with this one
  const incidentsQuery = useQuery({
    queryKey: ['incidents', 'dashboard', demo, Boolean(token)],
    queryFn: () => getIncidents(undefined, token),
  })
  const group =
    incidentsQuery.data?.items.find((inc) => inc.report_ids.includes(reportId))
      ?.report_ids ?? []

  // The server decides. This only sends the request and shows its answer.
  const action = useMutation({
    mutationFn: ({
      send,
    }: {
      name: 'confirm' | 'reject' | 'notice' | 'alert' | 'all-clear'
      send: () => Promise<unknown>
      done: string
    }) => send(),
    onSuccess: (_, { done }) => {
      for (const key of ['reports', 'incidents', 'report', 'alerts', 'admin']) {
        queryClient.invalidateQueries({ queryKey: [key] })
      }
      setRejecting(false)
      toast.success(done)
    },
    onError: (err) => toast.error(plainError(err, t)),
  })

  const busy = (name: string) =>
    action.isPending && action.variables.name === name

  if (detailQuery.isError && !detailQuery.data) {
    return (
      <LoadProblem
        error={detailQuery.error}
        busy={detailQuery.isFetching}
        onRetry={() => void detailQuery.refetch()}
      />
    )
  }
  if (!detailQuery.data) {
    return <LoadingRows rows={4} />
  }

  const { report, notice_check, alert, all_clear, confirmations } =
    detailQuery.data
  const isObserver = role === 'observer'
  const isOwn = Boolean(user && report.reporter_id === user.id)
  const { status } = report
  const confirmed = status === 'confirmed' || status === 'alerted'
  const closed = status === 'rejected' || status === 'rejection_pending_review'
  const needsMatch =
    report.category === 'fake_inec_notice' && notice_check?.result !== 'matched'
  const cleared = Boolean(all_clear || report.has_all_clear)

  // More than one observer may confirm, each of them once
  const canReject =
    isObserver && !isOwn && (status === 'reported' || status === 'confirmed')
  const canConfirm =
    canReject && !confirmations.some((c) => c.confirmer_id === user?.id)
  const canCheckNotice = !closed && (isObserver || role === 'admin')
  const canAlert =
    isObserver && status === 'confirmed' && Boolean(notice_check) && !needsMatch
  const canClear = isObserver && !isOwn && status === 'alerted' && !cleared

  const photo = mediaUrl(report.photo_url)
  const video = mediaUrl(report.video_url)
  const voice = mediaUrl(report.voice_url)
  const category = CATEGORY_WORDS[report.category]
  const severity = SEVERITY_WORDS[report.severity]

  return (
    <article data-testid='report-review' data-report={report.id}>
      <header>
        <div key={cleared ? 'over' : status} className='ps-fade'>
          {cleared ? <AllClearBadge /> : <StatusBadge status={status} />}
        </div>
        <h2
          data-testid='review-place'
          className='mt-2 text-2xl leading-tight font-bold break-words'
        >
          {report.polling_unit_name}
        </h2>
        <p className='text-sm text-muted-foreground tabular-nums'>
          {report.polling_unit_code}
        </p>
        <p className='mt-1 text-muted-foreground'>
          {t(category.en, category.pcm)} · {fullTime(report.created_at)}
        </p>
        {/* The reporter's own choice. The danger word comes from the count, not from this. */}
        <p
          data-testid='reporter-severity'
          className='text-sm text-muted-foreground'
        >
          {t('The reporter said:', 'The person wey report talk say:')}{' '}
          {t(severity.en, severity.pcm)}
        </p>
        {report.is_anonymous && (
          <p
            data-testid='anonymous-badge'
            className='text-sm text-muted-foreground'
          >
            {t('Anonymous report', 'Anonymous report')}
          </p>
        )}
      </header>

      {!closed && (
        <Lifecycle
          className='mt-5'
          reported={report.created_at}
          confirmed={{
            done: confirmed,
            at: confirmations.map((c) => c.created_at).sort()[0],
          }}
          alerted={{ done: status === 'alerted', at: alert?.created_at }}
          allClear={{ done: cleared, at: all_clear?.created_at }}
        />
      )}

      <NotConfirmed status={status} className='mt-5' />

      {group.length > 1 && (
        <nav
          aria-label={t('Same problem', 'Same wahala')}
          data-testid='report-group'
          className='mt-5 rounded-lg bg-river-soft p-4'
        >
          <p className='font-semibold'>
            {t(
              `${group.length} reports about the same problem`,
              `${group.length} reports for the same wahala`
            )}
          </p>
          <div className='mt-2 flex flex-wrap gap-2'>
            {group.map((id, i) => (
              <Button
                key={id}
                asChild
                variant={id === reportId ? 'secondary' : 'outline'}
              >
                <Link
                  to='/confirm'
                  search={{ report: id }}
                  aria-current={id === reportId ? 'true' : undefined}
                >
                  {t('Report', 'Report')} {i + 1}
                </Link>
              </Button>
            ))}
          </div>
        </nav>
      )}

      <div className='mt-5 space-y-4'>
        <p
          data-testid='review-words'
          className='text-lg leading-relaxed break-words'
        >
          {report.what_happened}
        </p>
        {status === 'rejected' && report.rejection_reason && (
          <NoticeBox>
            <strong>{t('Why it was rejected:', 'Why dem reject am:')}</strong>{' '}
            {report.rejection_reason}
          </NoticeBox>
        )}
        {photo && (
          <img
            src={photo}
            alt={t('Photo from the report', 'Photo wey come with the report')}
            className='max-h-80 w-full rounded-xl border object-cover'
          />
        )}
        {report.photo_sha256 && (
          <PhotoVerifyButton
            key={report.id}
            reportId={report.id}
            token={token}
            demo={demo}
          />
        )}
        {video && (
          <video controls src={video} className='max-h-72 w-full rounded-xl' />
        )}
        {voice && <audio controls src={voice} className='w-full' />}
        <p
          data-testid='confirm-witness-count'
          className='flex items-start gap-2 text-sm text-muted-foreground'
        >
          <Eye aria-hidden className='mt-0.5 size-4 shrink-0' />
          <span>
            {formatWitnessLabel(report.witness_count ?? 0, lang)}.{' '}
            {t(
              'This helps you decide. It does not confirm the report.',
              'E go help you decide. E no confirm the report.'
            )}
          </span>
        </p>
      </div>

      {role === 'admin' && (
        <NoticeBox className='mt-5'>
          {t(
            'You are on the team. Only observers can confirm, alert or send All-Clear.',
            'You be team. Na only observer fit confirm, alert or send All-Clear.'
          )}
        </NoticeBox>
      )}

      <PinnedReport
        className='mt-6'
        category={report.category}
        unit={report.polling_unit_name}
      >
        <time
          dateTime={report.created_at}
          className='shrink-0 text-muted-foreground tabular-nums'
        >
          {shortTime(report.created_at)}
        </time>
      </PinnedReport>
      <ol className='divide-y'>
        <Step
          number={1}
          title={
            confirmed
              ? t('Confirmed', 'E don confirm')
              : closed
                ? t(REPORT_STATUS[status].en, REPORT_STATUS[status].pcm)
                : t('Is it true?', 'E true?')
          }
          state={confirmed || closed ? 'done' : 'now'}
        >
          {isOwn && !confirmed && !closed && (
            <NoticeBox tone='careful' data-testid='own-report-blocked'>
              {t(
                'You sent this report, so you cannot confirm it. A different observer must.',
                'Na you send this report, so you no fit confirm am. Another observer must do am.'
              )}
            </NoticeBox>
          )}
          {(status === 'reported' ||
            (status === 'confirmed' && canConfirm)) && (
            <>
              {canConfirm && (
                <p
                  data-testid='different-observer'
                  className='text-muted-foreground'
                >
                  {t(
                    'Somebody else sent this report, so you can confirm it.',
                    'Na another person send this report, so you fit confirm am.'
                  )}
                </p>
              )}
              <Label htmlFor='confirm-note'>
                {t('Your note (optional)', 'Your note (if you want)')}
              </Label>
              <Textarea
                id='confirm-note'
                rows={2}
                value={note}
                disabled={!canConfirm}
                onChange={(e) => setNote(e.target.value)}
                placeholder={t(
                  'Example: I am here and I can see it.',
                  'Example: I dey here, I see am.'
                )}
              />
              <Button
                type='button'
                size='lg'
                variant={canConfirm && !confirmed ? 'default' : 'outline'}
                data-testid='confirm-button'
                className='w-full'
                disabled={!canConfirm || action.isPending}
                busy={busy('confirm')}
                onClick={() =>
                  action.mutate({
                    name: 'confirm',
                    send: () =>
                      confirmReport(
                        reportId,
                        { note: note.trim() || undefined },
                        token
                      ),
                    done: t(
                      'Confirmed. No alert has gone out yet.',
                      'E don confirm. Alert never go out yet.'
                    ),
                  })
                }
              >
                <CheckCircle2 />
                {busy('confirm')
                  ? t('Confirming...', 'Dey confirm...')
                  : confirmed
                    ? t('I confirm it too', 'I confirm am too')
                    : t('Yes, it is true', 'Yes, na true')}
              </Button>
            </>
          )}
          {canReject && !rejecting && (
            <Button
              type='button'
              variant='ghost'
              data-testid='reject-open'
              className='-ms-3 px-3 text-destructive'
              onClick={() => setRejecting(true)}
            >
              <Ban />
              {t('No, reject this report', 'No, reject this report')}
            </Button>
          )}
          {canReject && rejecting && (
            <div className='space-y-2 border-t pt-4'>
              <Label htmlFor='reject-reason'>
                {t('Why are you rejecting it?', 'Why you dey reject am?')}
              </Label>
              <Textarea
                id='reject-reason'
                rows={2}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
              <div className='grid grid-cols-2 gap-2'>
                <Button
                  type='button'
                  variant='outline'
                  onClick={() => setRejecting(false)}
                >
                  {t('Go back', 'Go back')}
                </Button>
                <Button
                  type='button'
                  variant='destructive'
                  data-testid='reject-button'
                  disabled={reason.trim().length < 3 || action.isPending}
                  busy={busy('reject')}
                  onClick={() =>
                    action.mutate({
                      name: 'reject',
                      send: () =>
                        rejectReport(
                          reportId,
                          { reason: reason.trim() },
                          token
                        ),
                      done: t('Report rejected.', 'Report don reject.'),
                    })
                  }
                >
                  {t('Reject', 'Reject')}
                </Button>
              </div>
            </div>
          )}
        </Step>

        <Step
          number={2}
          title={t('Notice Checker', 'Notice Checker')}
          state={notice_check ? 'done' : closed ? 'locked' : 'now'}
        >
          {notice_check ? (
            <NoticeSource check={notice_check} />
          ) : (
            <p className='text-muted-foreground'>
              {t(
                'Compare this report with official notices we saved. It never guesses.',
                'Compare this report with official notice wey we save. E no dey guess.'
              )}
            </p>
          )}
          <Button
            type='button'
            variant={
              notice_check
                ? 'ghost'
                : confirmed && canCheckNotice
                  ? 'default'
                  : 'outline'
            }
            data-testid='notice-button'
            className={notice_check ? '-ms-3 px-3' : 'w-full'}
            disabled={!canCheckNotice || action.isPending}
            busy={busy('notice')}
            onClick={() =>
              action.mutate({
                name: 'notice',
                send: () => runNoticeCheck(reportId, {}, token),
                done: t('Notice check is done.', 'Notice check don finish.'),
              })
            }
          >
            <FileSearch />
            {busy('notice')
              ? t('Checking...', 'Dey check...')
              : notice_check
                ? t('Check again', 'Check again')
                : t('Run notice check', 'Run notice check')}
          </Button>
        </Step>

        <Step
          number={3}
          title={
            status === 'alerted'
              ? t('Alert sent', 'Alert don go')
              : t('Send the alert', 'Send the alert')
          }
          state={status === 'alerted' ? 'done' : canAlert ? 'now' : 'locked'}
        >
          {status !== 'alerted' && (
            <>
              <p data-testid='alert-help' className='text-muted-foreground'>
                {canAlert
                  ? t(
                      'Voters see it at once, without any name. You cannot take it back. Only an All-Clear can end it.',
                      'Voters go see am sharp sharp, no name inside. You no fit take am back. Na only All-Clear fit end am.'
                    )
                  : confirmed && notice_check && needsMatch
                    ? t(
                        'A fake-notice alert needs a matched official notice first.',
                        'Alert for fake notice need official notice wey match first.'
                      )
                    : t(
                        'Opens after the report is confirmed and the notice check has run.',
                        'E go open after report don confirm and notice check don run.'
                      )}
              </p>
              <Button
                type='button'
                size='lg'
                variant={canAlert ? 'default' : 'outline'}
                data-testid='alert-button'
                className='w-full'
                disabled={!canAlert || action.isPending}
                busy={busy('alert')}
                onClick={() =>
                  action.mutate({
                    name: 'alert',
                    send: () => createAlert(reportId, {}, token),
                    done: t(
                      'Alert sent. Voters can see it now.',
                      'Alert don go. Voters fit see am now.'
                    ),
                  })
                }
              >
                <BellRing />
                {busy('alert')
                  ? t('Sending alert...', 'Alert dey go...')
                  : t('Send alert to voters', 'Send alert give voters')}
              </Button>
            </>
          )}
        </Step>

        <Step
          number={4}
          title={
            cleared
              ? t('All-Clear sent', 'All-Clear don go')
              : t('All-Clear: it is finished', 'All-Clear: wahala don finish')
          }
          state={cleared ? 'done' : canClear ? 'now' : 'locked'}
        >
          {all_clear ? (
            <p>
              {lang === 'pcm'
                ? all_clear.translations.pcm
                : all_clear.translations.en}
            </p>
          ) : (
            !cleared && (
              <>
                <p className='text-muted-foreground'>
                  {isOwn
                    ? t(
                        'You sent this report. A different observer must send the All-Clear.',
                        'Na you send this report. Another observer must send All-Clear.'
                      )
                    : t(
                        'After the alert, tell voters when voting is safe again.',
                        'After alert, tell voters when voting don safe again.'
                      )}
                </p>
                <Button
                  type='button'
                  size='lg'
                  variant={canClear ? 'default' : 'outline'}
                  data-testid='send-all-clear-button'
                  className='w-full'
                  disabled={!canClear || action.isPending}
                  busy={busy('all-clear')}
                  onClick={() =>
                    action.mutate({
                      name: 'all-clear',
                      send: () => sendAllClear(reportId, token),
                      done: t('All-Clear sent.', 'All-Clear don go.'),
                    })
                  }
                >
                  <CheckCircle2 />
                  {busy('all-clear')
                    ? t('Sending All-Clear...', 'All-Clear dey go...')
                    : t('Send All-Clear', 'Send All-Clear')}
                </Button>
              </>
            )
          )}
        </Step>
      </ol>
    </article>
  )
}
