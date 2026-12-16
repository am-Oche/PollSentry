import { useEffect, useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { createFileRoute, useRouter } from '@tanstack/react-router'
import { DEMO_UNIT, DEMO_WORDS } from '@/data/demo-tour'
import { CATEGORY_WORDS } from '@/data/labels'
import {
  allowedStep,
  GUIDE_STEPS,
  MIN_LETTERS,
  missingIn,
  REPORT_STEPS,
  toReportStep,
  type Missing,
  type ReportStep,
} from '@/data/report-flow'
import { RotateCcw } from 'lucide-react'
import { toast } from 'sonner'
import {
  EMPTY_DRAFT,
  useReportDraftStore,
  type DraftKey,
  type ReportDraft,
} from '@/stores/report-draft-store'
import { createReport, getPollingUnits } from '@/lib/api'
import { plainError } from '@/lib/plain-error'
import { useLanguage } from '@/context/language-provider'
import { useSession } from '@/hooks/use-session'
import { AuthDialog } from '@/components/auth-dialog'
import { DemoSignIn } from '@/components/demo/demo-sign-in'
import { PageHeading } from '@/components/page-heading'
import { PinnedReport } from '@/components/pinned-report'
import { ReportProblemStep } from '@/components/report-problem-step'
import { ReportUnitStep } from '@/components/report-unit-step'
import { AlreadyReported } from '@/components/report/already-reported'
import { ReportBar } from '@/components/report/report-bar'
import { ReportCheckStep } from '@/components/report/report-check-step'
import { ReportProofStep } from '@/components/report/report-proof-step'

declare module '@tanstack/react-router' {
  interface HistoryState {
    /** This page was opened from the report step before it */
    fromReportStep?: true
  }
}

interface ReportSearch {
  /** Only the guided demo uses this, to open one step with sample data in it */
  guide?: ReportStep
  /** Each step has its own address, so the phone's Back button moves one step */
  step?: ReportStep
  /** Opened from "Change" on the last step: go straight back there */
  change?: true
}

export const Route = createFileRoute('/report')({
  validateSearch: (search: Record<string, unknown>): ReportSearch => {
    const guide = toReportStep(search.guide)
    const step = toReportStep(search.step)
    return {
      ...(guide && { guide }),
      ...(step && { step }),
      ...(search.change === true && { change: true }),
    }
  },
  component: ReportScreen,
})

const TITLES: Record<ReportStep, { en: string; pcm: string }> = {
  picture: { en: 'What did you see?', pcm: 'Wetin you see?' },
  unit: { en: 'Where are you?', pcm: 'Where you dey?' },
  proof: { en: 'Tell us more', pcm: 'Tell us more' },
  send: { en: 'Check and send', pcm: 'Check am, send am' },
}

const MISSING: Record<Missing, { en: string; pcm: string }> = {
  category: {
    en: 'Choose one picture first.',
    pcm: 'Choose one picture first.',
  },
  severity: {
    en: 'Choose how serious it is.',
    pcm: 'Choose how e serious reach.',
  },
  unit: {
    en: 'Choose your polling unit first.',
    pcm: 'Choose your polling unit first.',
  },
  words: {
    en: 'Write a few words, or add a photo, video or voice note.',
    pcm: 'Write small thing, or add photo, video or voice note.',
  },
}

/** The answers of this report. They stay when the person leaves the page. */
function useDraft(guided: boolean) {
  const { demo, user } = useSession()
  const { drafts, update, clear } = useReportDraftStore()
  const key: DraftKey = guided ? 'guide' : demo ? 'demo' : 'real'
  const saved = drafts[key]
  const userId = key === 'real' ? (user?.id ?? null) : null
  const othersDraft = Boolean(userId && saved.userId && saved.userId !== userId)

  // Somebody else signed in: remove the old answers. A guest who signs in keeps them.
  useEffect(() => {
    if (othersDraft) clear(key)
    else if (userId && saved !== EMPTY_DRAFT && !saved.userId) {
      update(key, { userId })
    }
  }, [othersDraft, userId, saved, key, clear, update])

  return {
    draft: othersDraft ? EMPTY_DRAFT : saved,
    change: (patch: Partial<ReportDraft>) => update(key, patch),
    clear: () => clear(key),
  }
}

function ReportScreen() {
  const { t } = useLanguage()
  const { demo, role, user, token } = useSession()
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  const router = useRouter()
  const queryClient = useQueryClient()
  const fillDraft = useReportDraftStore((s) => s.update)

  const guide = demo ? search.guide : undefined
  const changing = search.change === true
  const { draft, change, clear } = useDraft(Boolean(guide))
  const [problem, setProblem] = useState<{ step: ReportStep; text: string }>()
  const [guideReady, setGuideReady] = useState<ReportStep>()
  const [signedInFor, setSignedInFor] = useState<ReportStep>()
  const [authOpen, setAuthOpen] = useState(false)
  const [recording, setRecording] = useState(false)
  const titleRef = useRef<HTMLHeadingElement | null>(null)

  const order = guide ? GUIDE_STEPS : REPORT_STEPS
  const wanted = search.step ?? guide ?? order[0]
  const step = guide ? wanted : allowedStep(wanted, draft)
  const at = order.indexOf(step)
  const { unit, category, severity } = draft
  // Back slides the other way
  const [moved, setMoved] = useState({ at, way: '' })
  if (moved.at !== at) {
    setMoved({ at, way: at > moved.at ? 'ps-forward' : 'ps-back' })
  }
  const started = draft !== EMPTY_DRAFT && (category || unit || draft.words)

  useEffect(() => {
    if (!guide) return
    let current = true
    getPollingUnits({ q: DEMO_UNIT })
      .then(({ items }) => {
        if (!current || !items[0]) return
        const index = GUIDE_STEPS.indexOf(guide)
        fillDraft('guide', {
          ...EMPTY_DRAFT,
          unit: index > 0 ? items[0] : null,
          category: index > 1 ? 'vote_buying' : null,
          severity: index > 1 ? 'high' : null,
          words: index > 2 ? DEMO_WORDS : '',
        })
        setProblem(undefined)
        if (guide === 'unit') setSignedInFor(undefined)
        setGuideReady(guide)
      })
      .catch(() => undefined) // The empty form is still a fair picture of this step
    return () => {
      current = false
    }
  }, [guide, fillDraft])

  // A new step starts at its top, and a screen reader hears its question
  const shownStep = useRef(step)
  useEffect(() => {
    if (shownStep.current === step) return
    shownStep.current = step
    window.scrollTo({ top: 0 })
    titleRef.current?.focus({ preventScroll: true })
  }, [step])

  function answer(patch: Partial<ReportDraft>) {
    setProblem(undefined)
    change(patch)
  }

  // Somebody who does not write can send a photo, video or voice note instead
  const typed = draft.words.trim()
  const whatHappened =
    typed.length >= MIN_LETTERS || !category
      ? typed
      : `${CATEGORY_WORDS[category].en}. See the photo, video or voice note.`

  const submit = useMutation({
    mutationFn: () => {
      if (!unit || !category || !severity) {
        throw new Error(
          t('Something is missing. Go back.', 'Something dey miss. Go back.')
        )
      }
      return createReport(
        {
          polling_unit_name: unit.name,
          polling_unit_code: unit.code,
          // Always the polling unit's own place, never a spot the person chose
          latitude: unit.latitude,
          longitude: unit.longitude,
          what_happened: whatHappened,
          category,
          severity,
          photo: draft.photo,
          video: draft.video,
          voice: draft.voice?.blob,
          is_anonymous: draft.anonymous,
        },
        token
      )
    },
    onSuccess: async (res) => {
      void queryClient.invalidateQueries({ queryKey: ['reports'] })
      void queryClient.invalidateQueries({ queryKey: ['incidents'] })
      // The private code travels after '#', which browsers never send to a server
      await navigate({
        to: '/my-report/$id',
        params: { id: res.report.id },
        hash: res.withdraw_code,
        state: { justSent: true },
        replace: true,
      })
      clear()
    },
    onError: (err) => setProblem({ step, text: plainError(err, t) }),
  })

  function whatIsMissing(): string {
    if (step === 'proof' && recording) {
      return t('Stop the recording first.', 'Stop the recording first.')
    }
    const missing = missingIn(step, draft)
    return missing ? t(MISSING[missing].en, MISSING[missing].pcm) : ''
  }

  function open(next: ReportStep, fix?: true) {
    void navigate({
      search: {
        ...(guide && { guide }),
        step: next,
        ...(fix && { change: true }),
      },
      state: { fromReportStep: true },
    })
  }

  function goBack() {
    if (at === 0 && !changing) {
      void navigate({ to: '/home' })
    } else if (router.history.location.state.fromReportStep) {
      router.history.back()
    } else {
      // Opened by a link or after a reload: there may be nothing to go back to
      void navigate({
        search: {
          ...(guide && { guide }),
          step: changing ? 'send' : order[at - 1],
        },
        replace: true,
      })
    }
  }

  function goNext() {
    const text = whatIsMissing()
    setProblem(text ? { step, text } : undefined)
    if (text) return
    if (changing && step !== 'send') goBack()
    else if (step !== 'send') open(order[at + 1])
    else if (!user) setAuthOpen(true)
    else submit.mutate()
  }

  function startAgain() {
    const { voice } = draft
    clear()
    setProblem(undefined)
    void navigate({ search: guide ? { guide } : {}, replace: true })
    toast(t('Your answers are cleared.', 'Your answers don clear.'), {
      action: {
        label: t('Undo', 'Undo'),
        onClick: () =>
          change({
            ...draft,
            voice: voice && {
              blob: voice.blob,
              url: URL.createObjectURL(voice.blob),
            },
          }),
      },
    })
  }

  if (role === 'admin') {
    return (
      <PageHeading title={t('Report a problem', 'Report wahala')}>
        {t(
          'The team does not send reports. Only voters and observers do.',
          'Team no dey send report. Na only voters and observers.'
        )}
      </PageHeading>
    )
  }

  if (guide === 'unit' && !search.step && signedInFor !== 'unit') {
    return (
      <div className='mx-auto max-w-md'>
        <DemoSignIn onDone={() => setSignedInFor('unit')} />
      </div>
    )
  }

  return (
    <section
      data-testid='report-wizard'
      data-step={at + 1}
      data-name={step}
      data-guide={guideReady}
      aria-labelledby='step-title'
      className='mx-auto max-w-2xl space-y-5'
    >
      <div>
        <div className='-mt-3 flex min-h-12 items-center justify-between gap-2'>
          <h1 className='text-sm font-semibold'>
            {t('Report a problem', 'Report wahala')}{' '}
            <span className='font-normal whitespace-nowrap text-muted-foreground'>
              {t(
                `Step ${at + 1} of ${order.length}`,
                `Step ${at + 1} of ${order.length}`
              )}
            </span>
          </h1>
          {started && !guide && !recording && !submit.isPending && (
            <button
              type='button'
              data-testid='report-start-again'
              onClick={startAgain}
              className='-me-2 inline-flex min-h-12 shrink-0 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-brand outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring'
            >
              <RotateCcw aria-hidden className='size-4' />
              {t('Start again', 'Start again')}
            </button>
          )}
        </div>
        <div aria-hidden className='grid grid-cols-4 gap-1'>
          {order.map((name, i) => (
            <span key={name} className='h-1 bg-border'>
              <span
                className='ps-grow block h-full bg-primary'
                style={{ '--grow-x': i <= at ? 1 : 0 } as React.CSSProperties}
              />
            </span>
          ))}
        </div>
        <h2
          id='step-title'
          ref={titleRef}
          tabIndex={-1}
          className='mt-5 text-2xl leading-tight font-bold outline-none'
        >
          {t(TITLES[step].en, TITLES[step].pcm)}
        </h2>
      </div>

      {category && (step === 'unit' || step === 'proof') && !guide && (
        <PinnedReport
          category={category}
          unit={step === 'proof' ? unit?.name : undefined}
        >
          {!changing && (
            <button
              type='button'
              data-testid='pinned-change'
              aria-label={t('Change the problem', 'Change the wahala')}
              onClick={() => open('picture')}
              className='-me-2 inline-flex min-h-11 shrink-0 items-center rounded-lg px-2 font-semibold text-brand underline underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring'
            >
              {t('Change', 'Change')}
            </button>
          )}
        </PinnedReport>
      )}

      <div key={step} className={moved.way}>
        {step === 'picture' && (
          <ReportProblemStep
            category={category}
            severity={severity}
            onCategory={(picked) => answer({ category: picked })}
            onSeverity={(picked) => answer({ severity: picked })}
            showNext={!guide}
          />
        )}

        {step === 'unit' && (
          <ReportUnitStep
            selected={unit}
            onSelect={(picked) => answer({ unit: picked })}
          >
            {unit && category && !guide && (
              <AlreadyReported
                unit={unit}
                category={category}
                onJoined={clear}
              />
            )}
          </ReportUnitStep>
        )}

        {step === 'proof' && (
          <ReportProofStep
            draft={draft}
            onChange={answer}
            recording={recording}
            onRecording={setRecording}
          />
        )}

        {step === 'send' && (
          <ReportCheckStep
            draft={draft}
            whatHappened={whatHappened}
            onChange={answer}
            onFix={(name) => open(name, true)}
          />
        )}
      </div>

      <ReportBar
        problem={problem?.step === step ? problem.text : ''}
        back={at === 0 && !changing ? 'close' : 'back'}
        next={
          step !== 'send'
            ? changing
              ? 'done'
              : 'next'
            : user
              ? 'send'
              : 'sign-in'
        }
        sending={submit.isPending}
        onBack={goBack}
        onNext={goNext}
      />

      <AuthDialog open={authOpen} onOpenChange={setAuthOpen} />
    </section>
  )
}
