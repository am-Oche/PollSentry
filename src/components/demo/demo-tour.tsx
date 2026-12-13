import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import {
  DEMO_UNIT,
  DEMO_WORDS,
  REPORT_STAGES,
  stepVoice,
  TOUR_STEPS,
  type ReportStage,
  type TourCue,
  type TourStepId,
} from '@/data/demo-tour'
import { ROLE_WORDS } from '@/data/labels'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  Footprints,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react'
import { useDemoStore } from '@/stores/demo-store'
import {
  confirmReport,
  createAlert,
  createReport,
  getPollingUnits,
  getReportById,
  runNoticeCheck,
  sendAllClear,
} from '@/lib/api'
import { plainError } from '@/lib/plain-error'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/context/language-provider'
import { useDemoControls } from '@/hooks/use-demo-controls'
import { Button } from '@/components/ui/button'
import {
  bringIntoView,
  cardCovers,
  DemoHand,
  findVisible,
  typeInto,
  type HandMark,
} from '@/components/demo/demo-hand'

type SampleReport = { reportId: string | null; withdrawCode: string | null }

const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms))

const TICK = 100
/** A quiet moment when the voice and the last move are both done, to look and read */
const REST_AFTER_VOICE = 3000
/** How long a step lasts when its sound does not load */
const SILENT_STEP = 11_000

async function waitFor(selector: string, ms: number, keepGoing = () => true) {
  const end = Date.now() + ms
  while (Date.now() < end && keepGoing()) {
    const el = findVisible(selector)
    if (el) return el
    await sleep(80)
  }
  return null
}

async function sendSampleReport(): Promise<SampleReport> {
  const { items } = await getPollingUnits({ q: DEMO_UNIT })
  const unit = items[0]
  if (!unit) throw new Error('Demo polling unit is missing. Reset the demo.')
  const res = await createReport({
    polling_unit_name: unit.name,
    polling_unit_code: unit.code,
    latitude: unit.latitude,
    longitude: unit.longitude,
    what_happened: DEMO_WORDS,
    category: 'vote_buying',
    severity: 'high',
  })
  return { reportId: res.report.id, withdrawCode: res.withdraw_code }
}

/** Really moves the sample report on, doing only what is still missing. */
async function reachStage(
  stage: ReportStage,
  sample: SampleReport
): Promise<SampleReport> {
  const needs = (wanted: ReportStage) =>
    REPORT_STAGES.indexOf(stage) >= REPORT_STAGES.indexOf(wanted)
  if (!needs('reported')) return sample

  let current = sample
  // Somebody else may have cleared the demo data since
  let detail = current.reportId
    ? await getReportById(current.reportId).catch((err: { code?: string }) => {
        if (err.code === 'REPORT_NOT_FOUND') return null
        throw err
      })
    : null
  if (!detail) {
    current = await sendSampleReport()
    detail = await getReportById(current.reportId!)
  }
  const id = current.reportId!
  const { report, notice_check } = detail
  if (needs('confirmed') && report.status === 'reported') {
    await confirmReport(id, undefined)
  }
  if (needs('checked') && !notice_check) await runNoticeCheck(id, undefined)
  if (needs('alerted') && report.status !== 'alerted') {
    await createAlert(id, undefined)
  }
  if (needs('all_clear') && !report.has_all_clear) await sendAllClear(id)
  return current
}

const CONTROL =
  'inline-flex h-12 min-w-0 flex-col items-center justify-center gap-0.5 rounded-2xl glass-chip text-xs font-semibold outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring disabled:opacity-50'

/** Guided demo: a voice and a card tell the story while the app moves along. */
export function DemoTour() {
  const { lang, t } = useLanguage()
  const { role, tour, setTour, setRole } = useDemoStore()
  const { reset } = useDemoControls()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const cardRef = useRef<HTMLElement | null>(null)
  const movingRef = useRef(false)
  // Which move comes next, and a number that makes an old move stop
  const cueRef = useRef(0)
  const moveRef = useRef(0)
  const handBusyRef = useRef(false)
  /** A tap that is still saving. Never leave the step before it is done. */
  const savingRef = useRef<Promise<unknown> | null>(null)
  const restRef = useRef(0)
  const silentRef = useRef(0)
  const [mark, setMark] = useState<(HandMark & { run: number }) | null>(null)
  const [busy, setBusy] = useState(false)
  const [asideAt, setAsideAt] = useState<number | null>(null)
  const [error, setError] = useState('')
  const [silentStep, setSilentStep] = useState<number | null>(null)
  // Starts by itself right after "Try the demo". After a page reload it waits for Play.
  const [playing, setPlaying] = useState(
    () =>
      tour.open && tour.step === 0 && !!navigator.userActivation?.hasBeenActive
  )

  // The phone did not let the voice start: show one big button instead of a small one
  const [needsTap, setNeedsTap] = useState(!playing)

  const index = Math.min(tour.step, TOUR_STEPS.length - 1)
  const step = TOUR_STEPS[index]
  /** The person used the app alone, so this step must open again before Play */
  const strayedRef = useRef(!playing)
  const isLast = index === TOUR_STEPS.length - 1
  const { voice, url } = stepVoice(lang, index)

  function openScreen(
    id: TourStepId,
    { reportId, withdrawCode }: SampleReport
  ) {
    switch (id) {
      case 'unit':
      case 'picture':
      case 'proof':
        return navigate({ to: '/report', search: { guide: id } })
      case 'saved':
        if (!reportId) {
          return navigate({ to: '/report', search: { guide: 'send' } })
        }
        return navigate({
          to: '/my-report/$id',
          params: { id: reportId },
          hash: withdrawCode ?? undefined,
        })
      case 'confirm':
        return navigate({ to: '/confirm', search: {} })
      case 'notice':
      case 'alert':
      case 'end':
        return navigate({ to: '/confirm', search: { report: reportId! } })
      case 'map':
        return navigate({ to: '/map' })
      default:
        return navigate({ to: '/home' })
    }
  }

  function forgetMoves() {
    moveRef.current += 1
    cueRef.current = 0
    restRef.current = 0
    silentRef.current = 0
    handBusyRef.current = false
  }

  /** The hand lets go, and the next step starts from its first move */
  function dropHand() {
    forgetMoves()
    setMark(null)
  }

  async function goTo(nextIndex: number) {
    if (movingRef.current) return
    const next = TOUR_STEPS[nextIndex]
    const run = useDemoStore.getState().tour.run
    const stillHere = () => {
      const state = useDemoStore.getState()
      return state.enabled && state.tour.run === run
    }
    movingRef.current = true
    setBusy(true)
    setError('')
    try {
      await savingRef.current
      dropHand()
      strayedRef.current = false
      // Same page again: leave it first, so it opens clean
      if (nextIndex === index) await navigate({ to: '/home' })
      const sample = await reachStage(next.stage, useDemoStore.getState().tour)
      if (!stillHere()) return
      if (audioRef.current) audioRef.current.currentTime = 0
      setSilentStep(null)
      setTour({
        step: nextIndex,
        reportId: sample.reportId,
        withdrawCode: sample.withdrawCode,
      })
      setRole(next.role)
      await openScreen(next.id, sample)
      await queryClient.invalidateQueries()
    } catch (err) {
      strayedRef.current = true
      setPlaying(false)
      setError(plainError(err, t))
    } finally {
      movingRef.current = false
      setBusy(false)
    }
  }

  async function restart() {
    if (movingRef.current) return
    movingRef.current = true
    setBusy(true)
    setError('')
    setPlaying(false)
    try {
      await savingRef.current
      dropHand()
      strayedRef.current = false
      await reset()
      if (audioRef.current) audioRef.current.currentTime = 0
      setSilentStep(null)
      setNeedsTap(false)
      setPlaying(true)
    } catch (err) {
      setError(plainError(err, t))
    } finally {
      movingRef.current = false
      setBusy(false)
    }
  }

  function togglePlay() {
    setError('')
    const audio = audioRef.current
    const again = isLast && audio?.ended
    if (!playing && (strayedRef.current || again)) {
      // Open this step again from its start, then go on
      if (audio) audio.currentTime = 0
      void goTo(index)
    }
    setNeedsTap(false)
    setPlaying(!playing)
  }

  /** One move: go there, light it up, then tap or type like a person would */
  async function move(cue: TourCue) {
    const id = moveRef.current
    const { run } = tour
    const touch = Boolean(cue.tap || cue.type)
    const mine = () => moveRef.current === id
    handBusyRef.current = true
    try {
      if (cue.asAdmin) {
        setRole('admin')
        await navigate({ to: '/admin' })
        await queryClient.invalidateQueries()
      }
      const sampleId = useDemoStore.getState().tour.reportId ?? ''
      const find = cue.find.replace('{id}', sampleId)
      const el = await waitFor(find, cue.optional ? 2000 : 8000, mine)
      if (!el || !mine()) return
      setMark({ find, touch, tapping: false, run })
      await bringIntoView(find, mine)
      if (mine() && cardCovers(find)) {
        // No room to scroll it free: the card steps aside for this step
        setAsideAt(index)
        await sleep(60)
        await bringIntoView(find, mine)
      }
      await sleep(600)
      if (!mine()) return
      // A button may still be waiting for the server's answer
      for (let n = 0; n < 30 && mine(); n++) {
        if (!cue.tap || !findVisible(find)?.matches(':disabled')) break
        await sleep(100)
      }
      const target = findVisible(find)
      if (!target || !mine()) return

      if (cue.type) {
        await typeInto(target as HTMLInputElement, cue.type, mine)
      } else if (cue.tap && !target.matches(':disabled')) {
        await sleep(250)
        if (!mine()) return
        setMark({ find, touch, tapping: true, run })
        await sleep(350)
        const button = findVisible(find)
        if (!button || !mine()) return
        button.click()
        if (cue.until) {
          savingRef.current = waitFor(cue.until, 15_000)
          await savingRef.current
          keepSampleId()
          savingRef.current = null
        }
        await sleep(150)
        if (mine()) setMark({ find, touch, tapping: false, run })
      }
      await sleep(450)
    } finally {
      if (mine()) {
        cueRef.current += 1
        handBusyRef.current = false
      }
    }
  }

  /** The demo voter really sent the report: remember which one it is */
  function keepSampleId() {
    const id = /^\/my-report\/([^/]+)/.exec(window.location.pathname)?.[1]
    if (!id || useDemoStore.getState().tour.reportId) return
    setTour({
      reportId: id,
      withdrawCode: window.location.hash.slice(1) || null,
    })
  }

  const tick = useEffectEvent(() => {
    if (movingRef.current || handBusyRef.current) return
    const audio = audioRef.current
    const silent = silentStep === index
    if (silent) silentRef.current += TICK
    const ended = silent
      ? silentRef.current >= SILENT_STEP
      : Boolean(audio?.ended)
    const heard = silent
      ? silentRef.current / SILENT_STEP
      : audio?.duration
        ? audio.currentTime / audio.duration
        : -1
    const cue = step.cues[cueRef.current]
    if (cue) {
      if (ended || heard >= cue.at) void move(cue)
      return
    }
    if (!ended) return
    restRef.current += TICK
    if (restRef.current < REST_AFTER_VOICE) return
    if (isLast) setPlaying(false)
    else void goTo(index + 1)
  })

  useEffect(() => {
    if (!playing || !tour.open) return
    const timer = setInterval(tick, TICK)
    return () => clearInterval(timer)
  }, [playing, tour.open])

  // A real tap on the app means the person wants to drive: stop and let them
  const onRealTap = useEffectEvent((e: MouseEvent) => {
    const target = e.target as Element
    if (!e.isTrusted || !playing || cardRef.current?.contains(target)) return
    if (target.closest('[data-tour-keeps-playing]')) return
    dropHand()
    strayedRef.current = true
    setPlaying(false)
  })
  useEffect(() => {
    const listen = (e: MouseEvent) => onRealTap(e)
    document.addEventListener('click', listen, true)
    return () => document.removeEventListener('click', listen, true)
  }, [])

  const onPlayRefused = useEffectEvent((err: DOMException) => {
    // AbortError: the step changed while the sound was loading
    if (err.name === 'AbortError') return
    if (err.name === 'NotAllowedError') {
      setPlaying(false)
      setNeedsTap(true)
    } else setSilentStep(index)
  })

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    if (!playing) {
      audio.pause()
    } else if (!audio.ended) {
      audio.play().catch(onPlayRefused)
    }
  }, [playing, url, tour.open])

  // "Reset" in the yellow bar starts the story again
  const onNewRun = useEffectEvent(() => {
    forgetMoves()
    if (audioRef.current) audioRef.current.currentTime = 0
  })
  useEffect(() => onNewRun(), [tour.run])
  useEffect(() => {
    const move = moveRef
    return () => {
      move.current += 1
    }
  }, [])

  const place =
    'fixed z-30 bottom-[calc(5.1rem+env(safe-area-inset-bottom))] lg:bottom-3 lg:right-3'
  const aside = 'fixed z-30 top-34 lg:top-auto lg:bottom-3 lg:left-72'

  if (!tour.open) {
    return (
      <Button
        type='button'
        data-testid='tour-open'
        onClick={() => setTour({ open: true })}
        className={`${place} right-3 text-foreground glass-sheet hover:bg-popover`}
      >
        <Footprints />
        <span className='max-sm:sr-only'>
          {t('Show demo guide', 'Show demo guide')}
        </span>
        <span aria-hidden className='sm:hidden'>
          {t('Guide', 'Guide')}
        </span>
        {index + 1}/{TOUR_STEPS.length}
      </Button>
    )
  }

  return (
    <>
      <DemoHand mark={mark?.run === tour.run ? mark : null} />
      <section
        ref={cardRef}
        aria-label={t('Demo guide', 'Demo guide')}
        data-testid='demo-tour'
        data-step={step.id}
        data-playing={playing}
        data-aside={asideAt === index}
        className={cn(
          'inset-x-4 max-h-[46svh] overflow-y-auto rounded-3xl px-3 pt-1.5 pb-2 text-popover-foreground glass-sheet lg:w-84',
          asideAt === index ? aside : cn(place, 'lg:left-auto')
        )}
      >
        {/* One player for every step: phones allow sound only on a player already started */}
        <audio
          ref={audioRef}
          src={url}
          preload='auto'
          data-testid='tour-audio'
          onError={() => setSilentStep(index)}
        />
        <div className='flex items-center justify-between gap-2'>
          <p className='text-xs font-semibold text-sun-text'>
            {t('Demo guide', 'Demo guide')} {index + 1}/{TOUR_STEPS.length} ·{' '}
            {t(ROLE_WORDS[role].en, ROLE_WORDS[role].pcm)}
          </p>
          <button
            type='button'
            data-testid='tour-close'
            onClick={() => {
              dropHand()
              strayedRef.current = true
              setPlaying(false)
              setTour({ open: false })
            }}
            className='-my-2.5 -me-2 inline-flex min-h-12 items-center gap-1 rounded-full px-3 text-xs font-semibold outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring'
          >
            {t('Hide', 'Hide')}
            <ChevronDown aria-hidden className='size-4' />
          </button>
        </div>
        <div aria-hidden className='h-1 overflow-hidden rounded-full bg-muted'>
          <div
            className='h-full rounded-full bg-sun'
            style={{ width: `${((index + 1) / TOUR_STEPS.length) * 100}%` }}
          />
        </div>

        {/* A screen reader must not talk over the voice */}
        <div aria-live={playing ? 'off' : 'polite'}>
          <div className='mt-1.5 text-sm leading-snug'>
            <h2 className='inline font-bold'>
              {t(step.title.en, step.title.pcm)}.
            </h2>{' '}
            <p data-testid='tour-script' className='inline'>
              {t(step.script.en, step.script.pcm)}
            </p>
          </div>
          {silentStep === index && (
            <p
              role='alert'
              data-testid='tour-silent'
              className='mt-1 text-xs font-semibold text-sun-text'
            >
              {t(
                'The voice did not load. Read the words here.',
                'Voice no load. Read the words here.'
              )}
            </p>
          )}
          {error && (
            <p
              role='alert'
              className='mt-1 text-xs font-semibold text-sun-text'
            >
              {error}
            </p>
          )}
        </div>
        {voice !== lang && (
          <p
            data-testid='tour-voice-note'
            className='mt-1 text-xs text-sun-text'
          >
            {t(
              'The voice is in another language.',
              'The voice na English. Pidgin voice never record.'
            )}
          </p>
        )}

        {needsTap && (
          <Button
            type='button'
            size='lg'
            data-testid='tour-play-voice'
            onClick={togglePlay}
            className='mt-2 w-full font-bold'
          >
            <Play className='size-5' />
            {t('Play Demo Voice', 'Play Demo Voice')}
          </Button>
        )}

        <div
          className={cn(
            'mt-2 grid gap-1.5',
            needsTap ? 'grid-cols-3' : 'grid-cols-4'
          )}
        >
          <button
            type='button'
            data-testid='tour-back'
            disabled={index === 0 || busy}
            onClick={() => goTo(index - 1)}
            className={CONTROL}
          >
            <ArrowLeft aria-hidden className='size-4' />
            {t('Back', 'Back')}
          </button>
          {!needsTap && (
            <button
              type='button'
              data-testid='tour-play'
              onClick={togglePlay}
              className={cn(CONTROL, '!border-primary text-brand')}
            >
              {playing ? (
                <Pause aria-hidden className='size-5' />
              ) : (
                <Play aria-hidden className='size-5' />
              )}
              {playing ? t('Pause', 'Pause') : t('Play', 'Play')}
            </button>
          )}
          <button
            type='button'
            data-testid='tour-restart'
            disabled={busy}
            onClick={restart}
            className={CONTROL}
          >
            <RotateCcw aria-hidden className='size-5' />
            {t('Restart', 'Restart')}
          </button>
          <button
            type='button'
            data-testid='tour-next'
            disabled={busy}
            onClick={() => {
              if (!isLast) {
                void goTo(index + 1)
                return
              }
              dropHand()
              strayedRef.current = true
              setPlaying(false)
              setTour({ open: false })
            }}
            className={cn(
              CONTROL,
              'border-sun !bg-sun bg-none text-black hover:bg-sun/90'
            )}
          >
            {isLast ? (
              <Check aria-hidden className='size-5' />
            ) : (
              <ArrowRight aria-hidden className='size-5' />
            )}
            {busy
              ? t('Wait...', 'Wait...')
              : isLast
                ? t('Finish', 'Finish')
                : t('Next', 'Next')}
          </button>
        </div>
      </section>
    </>
  )
}
