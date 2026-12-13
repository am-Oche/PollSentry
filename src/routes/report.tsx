import { useEffect, useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { DEMO_UNIT, DEMO_WORDS } from '@/data/demo-tour'
import { CATEGORY_WORDS, SEVERITY_WORDS } from '@/data/labels'
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  Mic,
  Send,
  Square,
  Video,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  createReport,
  getPollingUnits,
  type PollingUnit,
  type ProblemCategory,
  type Severity,
} from '@/lib/api'
import { plainError } from '@/lib/plain-error'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/context/language-provider'
import { useSession } from '@/hooks/use-session'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { AuthDialog } from '@/components/auth-dialog'
import { DemoSignIn } from '@/components/demo/demo-sign-in'
import { PageHeading } from '@/components/page-heading'
import { ReportProblemStep } from '@/components/report-problem-step'
import { ReportUnitStep, UnitPinMap } from '@/components/report-unit-step'
import { WithdrawReport } from '@/components/withdraw-report'

const GUIDE_STEPS = ['unit', 'picture', 'proof', 'send'] as const
type GuideStep = (typeof GUIDE_STEPS)[number]

export const Route = createFileRoute('/report')({
  // Only the guided demo uses this, to open one step with sample data in it
  validateSearch: (search: Record<string, unknown>): { guide?: GuideStep } => {
    const guide = GUIDE_STEPS.find((name) => name === search.guide)
    return guide ? { guide } : {}
  },
  component: ReportScreen,
})

const STEPS = [
  { en: 'Where are you?', pcm: 'Where you dey?' },
  { en: 'What did you see?', pcm: 'Wetin you see?' },
  { en: 'Tell us more', pcm: 'Tell us more' },
  { en: 'Check and send', pcm: 'Check am, send am' },
]
const LAST = STEPS.length - 1
// Same rule as the server
const MIN_LETTERS = 5

interface FilePickProps {
  id: string
  icon: typeof Camera
  label: string
  accept: string
  file: File | null
  onChange: (file: File | null) => void
}

function FilePick({
  id,
  icon: Icon,
  label,
  accept,
  file,
  onChange,
}: FilePickProps) {
  return (
    <label
      htmlFor={id}
      className={cn(
        'relative flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl border border-input bg-card px-4 py-3 font-semibold has-focus-visible:ring-[3px] has-focus-visible:ring-ring',
        file && 'border-primary bg-secondary text-secondary-foreground'
      )}
    >
      <Icon aria-hidden className='size-6 shrink-0 text-brand' />
      <span className='min-w-0'>
        {label}
        {file && (
          <span className='block truncate text-sm font-normal'>
            {file.name}
          </span>
        )}
      </span>
      {file && <Check aria-hidden className='ms-auto size-5 shrink-0' />}
      <input
        id={id}
        type='file'
        accept={accept}
        className='sr-only'
        onChange={(e) => onChange(e.target.files?.[0] ?? null)}
      />
    </label>
  )
}

function ReportScreen() {
  const { t } = useLanguage()
  const { demo, role, user, token } = useSession()
  const { guide } = Route.useSearch()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const [step, setStep] = useState(0)
  const [problem, setProblem] = useState('')
  const [guideReady, setGuideReady] = useState<GuideStep>()
  const [signingIn, setSigningIn] = useState(guide === 'unit')
  const [authOpen, setAuthOpen] = useState(false)
  const [unit, setUnit] = useState<PollingUnit | null>(null)
  const [category, setCategory] = useState<ProblemCategory | null>(null)
  const [severity, setSeverity] = useState<Severity | null>(null)
  const [words, setWords] = useState('')
  const [photo, setPhoto] = useState<File | null>(null)
  const [video, setVideo] = useState<File | null>(null)
  const [voice, setVoice] = useState<{ blob: Blob; url: string } | null>(null)
  const [recording, setRecording] = useState(false)
  const [anonymous, setAnonymous] = useState(false)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const titleRef = useRef<HTMLHeadingElement | null>(null)

  useEffect(() => {
    return () => {
      if (voice) URL.revokeObjectURL(voice.url)
    }
  }, [voice])

  useEffect(() => {
    if (!demo || !guide) return
    let current = true
    getPollingUnits({ q: DEMO_UNIT })
      .then(({ items }) => {
        if (!current || !items[0]) return
        const at = GUIDE_STEPS.indexOf(guide)
        setProblem('')
        setUnit(at > 0 ? items[0] : null)
        setCategory(at > 1 ? 'vote_buying' : null)
        setSeverity(at > 1 ? 'high' : null)
        setWords(at > 2 ? DEMO_WORDS : '')
        setSigningIn(guide === 'unit')
        setStep(at)
        setGuideReady(guide)
      })
      .catch(() => undefined) // The empty form is still a fair picture of this step
    return () => {
      current = false
    }
  }, [demo, guide])

  // Leaving the page turns the microphone off
  useEffect(() => {
    return () => {
      const recorder = recorderRef.current
      if (recorder?.state === 'recording') recorder.stop()
    }
  }, [])

  async function toggleVoice() {
    if (recording) {
      recorderRef.current?.stop()
      setRecording(false)
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const recorder = new MediaRecorder(stream)
      const chunks: Blob[] = []
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data)
      }
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: 'audio/webm' })
        setVoice({ blob, url: URL.createObjectURL(blob) })
        stream.getTracks().forEach((track) => track.stop())
      }
      recorder.start()
      recorderRef.current = recorder
      setProblem('')
      setRecording(true)
    } catch {
      toast.error(
        t(
          'The microphone is not available. You can still write or add a photo.',
          'Mic no gree work. You still fit write or add photo.'
        )
      )
    }
  }

  // Somebody who does not write can send a photo, video or voice note instead
  const typed = words.trim()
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
          photo,
          video,
          voice: voice?.blob,
          is_anonymous: anonymous,
        },
        token
      )
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['reports'] })
      queryClient.invalidateQueries({ queryKey: ['incidents'] })
      toast.success(
        t(
          'Report sent. A different person must confirm it now.',
          'Report don go. Another person must confirm am now.'
        )
      )
      // The private code travels after '#', which browsers never send to a server
      navigate({
        to: '/my-report/$id',
        params: { id: res.report.id },
        hash: res.withdraw_code,
      })
    },
    onError: (err) => setProblem(plainError(err, t)),
  })

  function whatIsMissing(): string {
    if (step === 0 && !unit) {
      return t(
        'Choose your polling unit first.',
        'Choose your polling unit first.'
      )
    }
    if (step === 1 && !category) {
      return t('Choose one picture first.', 'Choose one picture first.')
    }
    if (step === 1 && !severity) {
      return t('Choose how serious it is.', 'Choose how e serious reach.')
    }
    if (step === 2 && recording) {
      return t('Stop the recording first.', 'Stop the recording first.')
    }
    const hasProof = photo || video || voice
    if (step === 2 && typed.length < MIN_LETTERS && !hasProof) {
      return t(
        'Write a few words, or add a photo, video or voice note.',
        'Write small thing, or add photo, video or voice note.'
      )
    }
    return ''
  }

  function goTo(index: number) {
    setProblem('')
    setStep(index)
    window.scrollTo({ top: 0 })
    requestAnimationFrame(() =>
      titleRef.current?.focus({ preventScroll: true })
    )
  }

  function next() {
    const missing = whatIsMissing()
    setProblem(missing)
    if (missing) return
    if (step < LAST) goTo(step + 1)
    else if (!user) setAuthOpen(true)
    else submit.mutate()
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

  if (demo && guide === 'unit' && signingIn) {
    return (
      <div className='mx-auto max-w-md'>
        <DemoSignIn onDone={() => setSigningIn(false)} />
      </div>
    )
  }

  return (
    <div className='mx-auto max-w-2xl space-y-6'>
      <PageHeading title={t('Report a problem', 'Report wahala')} />

      <section
        data-testid='report-wizard'
        data-step={step + 1}
        data-guide={guideReady}
        aria-labelledby='step-title'
        className='space-y-5'
      >
        <div className='space-y-2'>
          <div aria-hidden className='grid grid-cols-4 gap-1.5'>
            {STEPS.map(({ en }, i) => (
              <span
                key={en}
                className={cn(
                  'h-2 rounded-full',
                  i <= step ? 'bg-primary' : 'bg-border'
                )}
              />
            ))}
          </div>
          <p className='text-sm font-semibold text-muted-foreground'>
            {t(
              `Step ${step + 1} of ${STEPS.length}`,
              `Step ${step + 1} of ${STEPS.length}`
            )}
          </p>
          <h2
            id='step-title'
            ref={titleRef}
            tabIndex={-1}
            className='text-2xl font-bold outline-none'
          >
            {t(STEPS[step].en, STEPS[step].pcm)}
          </h2>
        </div>

        {step === 0 && (
          <ReportUnitStep
            selected={unit}
            onSelect={(picked) => {
              setProblem('')
              setUnit(picked)
            }}
          />
        )}

        {step === 1 && (
          <ReportProblemStep
            category={category}
            severity={severity}
            onCategory={(picked) => {
              setProblem('')
              setCategory(picked)
            }}
            onSeverity={(picked) => {
              setProblem('')
              setSeverity(picked)
            }}
          />
        )}

        {step === 2 && (
          <div className='space-y-4'>
            <div className='space-y-2'>
              <Label htmlFor='what-happened'>
                {t('Write what you saw', 'Write wetin you see')}
              </Label>
              <Textarea
                id='what-happened'
                rows={4}
                value={words}
                onChange={(e) => {
                  setProblem('')
                  setWords(e.target.value)
                }}
                placeholder={t(
                  'Example: Voting has not started. People are waiting.',
                  'Example: Voting never start. People dey wait.'
                )}
              />
              <p className='text-sm text-muted-foreground'>
                {t(
                  'Do not write your name or phone number.',
                  'No write your name or phone number.'
                )}
              </p>
            </div>

            <p className='font-semibold'>
              {t(
                'Prefer not to write? Add one of these.',
                'You no wan write? Add one of these.'
              )}
            </p>
            <FilePick
              id='photo-upload'
              icon={Camera}
              label={t('Add a photo', 'Add photo')}
              accept='image/*'
              file={photo}
              onChange={setPhoto}
            />
            <FilePick
              id='video-upload'
              icon={Video}
              label={t('Add a video', 'Add video')}
              accept='video/*'
              file={video}
              onChange={setVideo}
            />
            <Button
              type='button'
              variant={recording ? 'destructive' : 'outline'}
              onClick={toggleVoice}
              data-testid='voice-note-button'
              className='h-14 w-full justify-start gap-3 rounded-2xl px-4 text-base'
            >
              {recording ? (
                <Square className='size-6' />
              ) : (
                <Mic className='size-6 text-brand' />
              )}
              {recording
                ? t('Stop recording', 'Stop recording')
                : voice
                  ? t('Record again', 'Record again')
                  : t('Record your voice', 'Record your voice')}
            </Button>
            {voice && <audio controls src={voice.url} className='w-full' />}
            <p className='text-sm text-muted-foreground'>
              {t(
                'We try to hide faces in your photo before the public sees it.',
                'We dey try hide face for your photo before public see am.'
              )}
            </p>
          </div>
        )}

        {step === LAST && unit && category && severity && (
          <div className='space-y-4'>
            <dl
              data-testid='report-summary'
              className='divide-y rounded-3xl border glass bg-card px-4'
            >
              {[
                [t('Polling unit', 'Polling unit'), unit.name],
                [
                  t('Problem', 'Wahala'),
                  t(CATEGORY_WORDS[category].en, CATEGORY_WORDS[category].pcm),
                ],
                [
                  t('How serious', 'How e serious'),
                  t(SEVERITY_WORDS[severity].en, SEVERITY_WORDS[severity].pcm),
                ],
                [t('What you saw', 'Wetin you see'), whatHappened],
                [
                  t('Added', 'Wetin you add'),
                  [
                    photo && t('Photo', 'Photo'),
                    video && t('Video', 'Video'),
                    voice && t('Voice note', 'Voice note'),
                  ]
                    .filter(Boolean)
                    .join(', ') || t('Nothing', 'Nothing'),
                ],
              ].map(([name, value]) => (
                <div key={name} className='py-3'>
                  <dt className='text-sm text-muted-foreground'>{name}</dt>
                  <dd className='font-semibold break-words'>{value}</dd>
                </div>
              ))}
            </dl>
            <UnitPinMap unit={unit} category={category} />

            <label
              data-testid='anonymous-toggle'
              className='flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl border border-input bg-card px-4 py-3 font-semibold has-checked:border-primary has-checked:bg-secondary has-checked:text-secondary-foreground has-focus-visible:ring-[3px] has-focus-visible:ring-ring'
            >
              <input
                type='checkbox'
                checked={anonymous}
                onChange={(e) => setAnonymous(e.target.checked)}
                className='ps-check'
              />
              {t(
                'Hide my account from observers too',
                'Hide my account from observers too'
              )}
            </label>
            {anonymous ? (
              <p data-testid='anonymous-note' className='text-sm'>
                {t(
                  'Observers and the team will not see your account in the app. PollSentry still keeps a private link to it, only so that you cannot confirm your own report. Observers can still see your photo, hear your voice note and watch your video.',
                  'Observers and team no go see your account for the app. PollSentry still keep am private, only so you no go confirm your own report. Observers fit still see your photo, hear your voice note and watch your video.'
                )}
              </p>
            ) : (
              <p className='text-sm text-muted-foreground'>
                {t(
                  'Voters never see who reported.',
                  'Voters no dey ever see who report am.'
                )}
              </p>
            )}
            {demo && role === 'observer' && (
              <p className='text-sm font-medium'>
                {t(
                  'In the demo, the demo voter sends every report.',
                  'For demo, na demo voter dey send every report.'
                )}
              </p>
            )}
          </div>
        )}

        {problem && (
          <p
            role='alert'
            data-testid='report-problem'
            className='rounded-2xl border border-destructive p-3 font-medium text-destructive'
          >
            {problem}
          </p>
        )}

        <div className='flex gap-3'>
          {step > 0 && (
            <Button
              type='button'
              size='lg'
              variant='outline'
              data-testid='report-back'
              onClick={() => goTo(step - 1)}
            >
              <ArrowLeft />
              {t('Back', 'Back')}
            </Button>
          )}
          <Button
            type='button'
            size='lg'
            className='flex-1'
            data-testid='report-next'
            disabled={submit.isPending}
            onClick={next}
          >
            {step < LAST
              ? t('Next', 'Next')
              : submit.isPending
                ? t('Sending...', 'Dey send...')
                : user
                  ? t('Send report', 'Send report')
                  : t('Sign in and send', 'Login and send')}
            {step < LAST ? <ArrowRight /> : <Send />}
          </Button>
        </div>
      </section>

      {step === 0 && <WithdrawReport />}

      <AuthDialog open={authOpen} onOpenChange={setAuthOpen} />
    </div>
  )
}
