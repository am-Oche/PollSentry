import type { Role } from '@/lib/api'

type Words = { en: string; pcm: string }
export type TourStepId =
  | 'start'
  | 'unit'
  | 'picture'
  | 'proof'
  | 'saved'
  | 'confirm'
  | 'notice'
  | 'alert'
  | 'map'
  | 'end'

/** How far the sample report must be, in order. The guide does what is missing. */
export const REPORT_STAGES = [
  'none',
  'reported',
  'confirmed',
  'checked',
  'alerted',
  'all_clear',
] as const
export type ReportStage = (typeof REPORT_STAGES)[number]

export interface TourStep {
  id: TourStepId
  /** Who is holding the phone in this step */
  role: Role
  title: Words
  /** `en` is word for word what the recording says */
  script: Words
  /** The sample report reaches this stage before the step is shown */
  stage: ReportStage
  /** What the demo hand does while the voice speaks */
  cues: TourCue[]
}

/** One move of the demo hand: go to a thing, light it up, maybe tap or type. */
export interface TourCue {
  /** When: 0 is the start of the voice, 1 is the end */
  at: number
  /** What. `{id}` becomes the id of the sample report. */
  find: string
  tap?: boolean
  /** Safe sample words only */
  type?: string
  /** The tap is finished when this is on the screen */
  until?: string
  /** Already done after going Back, so it may be missing */
  optional?: boolean
  /** Change to the sample admin first */
  asAdmin?: boolean
}

/** The polling unit used in the guided demo */
export const DEMO_UNIT = 'FCT/AMAC/05/003'
/** Safe sample words typed in the guided demo */
export const DEMO_WORDS = 'Two people dey share money for voters near the gate.'
const DEMO_EMAIL = 'demo-voter@pollsentry.ng'

// `pcm` is a DRAFT: a Pidgin speaker has not checked it yet.
export const TOUR_STEPS: TourStep[] = [
  {
    id: 'start',
    role: 'voter',
    stage: 'none',
    title: { en: 'Welcome', pcm: 'Welcome' },
    script: {
      en: 'Welcome to PollSentry. Tap Try Demo, and watch how a voter reports a problem, a different observer confirms it, and a calm alert reaches the public.',
      pcm: 'Welcome to PollSentry. Tap Try Demo, then watch how voter dey report wahala, how different observer dey confirm am, and how calm alert dey reach everybody.',
    },
    cues: [
      { at: 0.3, find: '[data-testid=home-report]' },
      { at: 0.78, find: '[data-testid=home-alert]', optional: true },
    ],
  },
  {
    id: 'unit',
    role: 'voter',
    stage: 'none',
    title: { en: 'Choose the polling unit', pcm: 'Choose polling unit' },
    script: {
      en: 'First, the voter signs in and chooses their polling unit. PollSentry asks for the unit, so the report goes to the right place.',
      pcm: 'First, voter go login and choose their polling unit. PollSentry dey ask for the unit, so the report go reach the right place.',
    },
    cues: [
      { at: 0.02, find: '#demo-email', type: DEMO_EMAIL },
      { at: 0.1, find: '[data-testid=demo-sign-in-button]', tap: true },
      { at: 0.35, find: '#unit-search', type: 'Nyanya' },
      {
        at: 0.55,
        find: `[data-testid=unit-option][data-code="${DEMO_UNIT}"]`,
        tap: true,
      },
      { at: 0.75, find: '[data-testid=chosen-unit]' },
    ],
  },
  {
    id: 'picture',
    role: 'voter',
    stage: 'none',
    title: { en: 'Pick a picture', pcm: 'Pick picture' },
    script: {
      en: 'Next, the voter picks the problem using a simple picture. The picture makes reporting clear, even without long typing.',
      pcm: 'Next, voter go pick the wahala with simple picture. The picture make report clear, even without plenty typing.',
    },
    cues: [
      {
        at: 0.3,
        find: '[data-guide=picture] [data-testid=pictogram-vote_buying]',
        tap: true,
      },
      {
        at: 0.75,
        find: '[data-guide=picture] [data-testid=severity-high]',
        tap: true,
      },
    ],
  },
  {
    id: 'proof',
    role: 'voter',
    stage: 'none',
    title: {
      en: 'The pin goes there by itself',
      pcm: 'Pin go enter by itself',
    },
    script: {
      en: 'The voter can add a photo, video, or voice note. PollSentry places the pin automatically at the chosen polling unit.',
      pcm: 'Voter fit add photo, video, or voice note. PollSentry go put the pin by itself for the polling unit wey dem choose.',
    },
    cues: [
      { at: 0, find: '[data-guide=proof] #what-happened', type: DEMO_WORDS },
      { at: 0.16, find: 'label[for=photo-upload]' },
      { at: 0.26, find: 'label[for=video-upload]' },
      { at: 0.36, find: '[data-testid=voice-note-button]' },
      { at: 0.48, find: '[data-testid=report-next]', tap: true },
      { at: 0.6, find: '[data-testid=auto-pin] .ps-map' },
    ],
  },
  {
    id: 'saved',
    role: 'voter',
    stage: 'none',
    title: {
      en: 'Saved, waiting for another person',
      pcm: 'E don save, dey wait for another person',
    },
    script: {
      en: 'The report is saved, but one person alone cannot trigger an alert. It now waits for a different observer.',
      pcm: 'The report don save, but one person alone no fit make alert go. E dey wait now for different observer.',
    },
    cues: [
      {
        at: 0,
        find: '[data-guide=send] [data-testid=report-next]',
        tap: true,
        until: '[data-testid=my-report-status]',
        optional: true,
      },
      { at: 0.3, find: '[data-testid=my-report-status]' },
      { at: 0.68, find: '[data-testid=my-report-step-waiting_confirmation]' },
    ],
  },
  {
    id: 'confirm',
    role: 'observer',
    stage: 'reported',
    title: {
      en: 'A different person checks',
      pcm: 'Another person go check am',
    },
    script: {
      en: 'An accredited observer opens the report, checks the place and evidence, and confirms only what they can verify.',
      pcm: 'Accredited observer go open the report, check the place and the proof, then confirm only wetin dem fit verify.',
    },
    cues: [
      {
        at: 0.08,
        find: '[data-testid=report-row][data-report="{id}"]',
        tap: true,
      },
      { at: 0.35, find: '[data-testid=review-place]' },
      { at: 0.5, find: '[data-testid=review-words]' },
      {
        at: 0.72,
        find: '[data-testid=confirm-button]',
        tap: true,
        until: '[data-testid=review-step-1][data-state=done]',
        optional: true,
      },
    ],
  },
  {
    id: 'notice',
    role: 'observer',
    stage: 'confirmed',
    title: { en: 'Check the official notice', pcm: 'Check official notice' },
    script: {
      en: 'The observer also runs the Notice Checker, so a fake notice is not treated as an official message.',
      pcm: 'Observer go also run Notice Checker, so nobody go take fake notice as official message.',
    },
    cues: [
      {
        at: 0.15,
        find: '[data-testid=notice-button]',
        tap: true,
        until: '[data-testid=notice-source]',
        optional: true,
      },
      { at: 0.5, find: '[data-testid=notice-source]' },
    ],
  },
  {
    id: 'alert',
    role: 'observer',
    stage: 'checked',
    title: { en: 'A calm alert goes out', pcm: 'Calm alert don go' },
    script: {
      en: 'After confirmation, PollSentry sends a calm alert in clear language, so people stay safe and do not panic.',
      pcm: 'After dem confirm am, PollSentry go send calm alert with clear words, so people go dey safe and nobody go panic.',
    },
    cues: [
      {
        at: 0.1,
        find: '[data-testid=alert-button]',
        tap: true,
        until: '[data-testid=review-step-3][data-state=done]',
        optional: true,
      },
      { at: 0.4, find: 'nav a[href="/alerts"]', tap: true },
      { at: 0.55, find: '[data-testid=danger-alert-card][data-report="{id}"]' },
    ],
  },
  {
    id: 'map',
    role: 'observer',
    stage: 'alerted',
    title: { en: 'See it on the map', pcm: 'See am for map' },
    script: {
      en: 'On the map, the problem picture, coloured pin, and danger word show where help is needed. Voters are never redirected away from their assigned polling unit.',
      pcm: 'For map, the wahala picture, coloured pin, and danger word dey show where help dey needed. We no dey ever send voters go another polling unit.',
    },
    cues: [
      {
        at: 0.03,
        find: `.ps-pin[data-unit="${DEMO_UNIT}"][data-category=vote_buying]`,
        tap: true,
      },
      { at: 0.14, find: '[data-testid=map-sheet-problem]' },
      { at: 0.3, find: '[data-testid=map-sheet-danger]' },
      { at: 0.46, find: '[data-testid=map-sheet-status]' },
      { at: 0.66, find: '[data-testid=open-confirm]' },
    ],
  },
  {
    id: 'end',
    role: 'observer',
    stage: 'alerted',
    title: {
      en: 'All clear, and the full record',
      pcm: 'All clear, and the full record',
    },
    script: {
      en: 'When the problem ends, a different observer sends the All Clear. The admin sees the full record. Report, confirm, alert. That is PollSentry.',
      pcm: 'When wahala finish, different observer go send All Clear. Admin go see the full record. Report, confirm, alert. Na PollSentry be that.',
    },
    cues: [
      {
        at: 0.06,
        find: '[data-testid=send-all-clear-button]',
        tap: true,
        until: '[data-testid=review-step-4][data-state=done]',
        optional: true,
      },
      { at: 0.4, find: '[data-testid=admin-totals]', asAdmin: true },
      { at: 0.66, find: 'main [data-testid=admin-row]' },
    ],
  },
]

type VoiceLang = 'en' | 'pcm'

/**
 * Languages with all 10 sound files: public/audio/demo/<lang>-1.mp3 to <lang>-10.mp3.
 * Pidgin must be a real person's voice, never a computer voice. Add 'pcm' when recorded.
 */
export const VOICE_LANGS: readonly VoiceLang[] = ['en']

/** The voice for a step. With no Pidgin voice the card says the voice is English. */
export function stepVoice(lang: VoiceLang, index: number) {
  const voice: VoiceLang = VOICE_LANGS.includes(lang) ? lang : 'en'
  return { voice, url: `/audio/demo/${voice}-${index + 1}.mp3` }
}
