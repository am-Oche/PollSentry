import { useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { PIN_LEGEND } from '@/data/danger'
import { CHECKLIST_ITEMS } from '@/data/election-checklist'
import { EXAMPLE_ALL_CLEAR, EXAMPLE_PINS } from '@/data/landing-examples'
import { VOTER_HELP_ITEMS } from '@/data/voter-help'
import {
  ArrowRight,
  BellRing,
  Check,
  CheckCircle2,
  ChevronRight,
  CircleUser,
  Eye,
  FlaskConical,
  Megaphone,
  ShieldCheck,
} from 'lucide-react'
import type { AlertLang } from '@/lib/api'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/context/language-provider'
import { useDemoControls } from '@/hooks/use-demo-controls'
import { useSession } from '@/hooks/use-session'
import { Button } from '@/components/ui/button'
import { LeafletMap } from '@/components/leaflet-map'
import { PillPicker } from '@/components/pill-picker'

export const Route = createFileRoute('/')({
  component: LandingScreen,
})

function Section({
  id,
  title,
  text,
  className,
  children,
}: {
  id: string
  title: string
  text?: string
  className?: string
  children: React.ReactNode
}) {
  return (
    <section aria-labelledby={id} className={cn('py-10 sm:py-14', className)}>
      <h2
        id={id}
        className='max-w-[22ch] text-3xl text-display font-bold sm:text-4xl'
      >
        {title}
      </h2>
      {text && (
        <p className='mt-2 max-w-[58ch] text-lg text-muted-foreground'>
          {text}
        </p>
      )}
      <div className='mt-6'>{children}</div>
    </section>
  )
}

/** Demo, sign up, sign in: the choices at the end of the page */
function StartButtons() {
  const { t } = useLanguage()
  const { user, demo } = useSession()
  const { start } = useDemoControls()
  const wide = 'h-14 w-full px-7 text-base font-bold sm:w-auto'

  if (user) {
    return (
      <Button
        asChild
        size='lg'
        className={cn(wide, 'bg-sun text-black hover:bg-sun/90')}
      >
        <Link to='/home'>
          {demo
            ? t('Go back to the demo', 'Go back to demo')
            : t('Open app', 'Open app')}
          <ArrowRight />
        </Link>
      </Button>
    )
  }
  return (
    <div className='flex flex-col gap-3 sm:flex-row'>
      <Button
        type='button'
        size='lg'
        onClick={start}
        className={cn(wide, 'bg-sun text-black hover:bg-sun/90')}
      >
        <FlaskConical />
        {t('Try the demo', 'Try demo')}
      </Button>
      <div className='grid grid-cols-2 gap-3 sm:flex'>
        <Button
          asChild
          size='lg'
          className={cn(wide, 'bg-white text-[#084730] hover:bg-white/90')}
        >
          <Link to='/sign-up'>{t('Sign up', 'Register')}</Link>
        </Button>
        <Button
          asChild
          size='lg'
          className={cn(
            wide,
            'border border-white/50 bg-white/10 text-white hover:bg-white/20'
          )}
        >
          <Link to='/sign-in'>{t('Sign in', 'Login')}</Link>
        </Button>
      </div>
    </div>
  )
}

/** First screen: try it, or report now. Sign in and sign up stay one tap away. */
function HeroActions() {
  const { t } = useLanguage()
  const { user, demo } = useSession()
  const { start } = useDemoControls()
  const wide = 'h-14 w-full px-7 text-base font-bold sm:w-auto'
  return (
    <div className='mt-6'>
      <div className='flex flex-col gap-3 sm:flex-row'>
        {demo ? (
          <Button
            asChild
            size='lg'
            className={cn(wide, 'bg-sun text-black hover:bg-sun/90')}
          >
            <Link to='/home'>
              {t('Go back to the demo', 'Go back to demo')}
              <ArrowRight />
            </Link>
          </Button>
        ) : (
          <Button
            type='button'
            size='lg'
            data-testid='landing-demo-button'
            onClick={start}
            className={cn(wide, 'bg-sun text-black hover:bg-sun/90')}
          >
            <FlaskConical />
            {t('Try the demo', 'Try demo')}
          </Button>
        )}
        <Button asChild size='lg' className={wide}>
          <Link to='/report'>
            <Megaphone />
            {t('Report a problem', 'Report wahala')}
          </Link>
        </Button>
      </div>
      <p className='mt-3 text-sm text-muted-foreground'>
        {t(
          'The demo is free and needs no account. It uses sample data only.',
          'Demo free, no need account. Na sample data only.'
        )}
      </p>
      {!user && (
        <div className='mt-1 -ml-4 flex flex-wrap items-center'>
          <Button asChild variant='ghost' className='px-4'>
            <Link to='/sign-in'>{t('Sign in', 'Login')}</Link>
          </Button>
          <Button asChild variant='ghost' className='px-4'>
            <Link to='/sign-up'>{t('Sign up', 'Register')}</Link>
          </Button>
        </div>
      )}
    </div>
  )
}

function Hero() {
  const { t } = useLanguage()
  const trail = [
    {
      icon: Megaphone,
      text: t(
        'Ada reports that voting has not started.',
        'Ada report say voting never start.'
      ),
    },
    {
      icon: CheckCircle2,
      text: t(
        'Musa, an observer, sees it too and confirms.',
        'Musa, one observer, see am too and confirm.'
      ),
    },
    {
      icon: BellRing,
      text: t(
        'Voters get one calm alert. No names.',
        'Voters get one calm alert. No name.'
      ),
    },
  ]
  const roles = [
    {
      icon: CircleUser,
      name: t('Voter', 'Voter'),
      text: t('reports a problem', 'report wahala'),
    },
    {
      icon: Eye,
      name: t('Observer', 'Observer'),
      text: t('checks and confirms', 'check am and confirm'),
    },
    {
      icon: ShieldCheck,
      name: t('Admin', 'Admin'),
      text: t('approves observers', 'approve observers'),
    },
  ]
  return (
    <section className='my-4 rounded-4xl border glass bg-card p-5 sm:my-6 sm:p-9 lg:p-12'>
      <div className='grid items-center gap-8 lg:grid-cols-[1.15fr_1fr] lg:gap-12'>
        <div>
          <h1 className='text-[2.15rem] text-display font-bold text-balance sm:text-5xl xl:text-6xl'>
            {t(
              'One person reports. Another person confirms. Voters know.',
              'One person report. Another person confirm. Voters sabi.'
            )}
          </h1>
          <p className='mt-3 max-w-[46ch] text-lg text-muted-foreground'>
            {t(
              'PollSentry helps people report problems at a polling unit in Nigeria, and warns voters only after an observer has checked.',
              'PollSentry dey help people report wahala for polling unit for Nigeria. E dey warn voters only after observer don check am.'
            )}
          </p>
          <HeroActions />
        </div>

        <figure className='rounded-4xl p-5 wallet sm:p-6'>
          <figcaption className='flex items-center justify-between gap-3 font-semibold'>
            {t('An example', 'One example')}
            <ShieldCheck aria-hidden className='size-7 text-sun' />
          </figcaption>
          <ol className='mt-4 space-y-3'>
            {trail.map(({ icon: Icon, text }) => (
              <li
                key={text}
                className='flex items-center gap-3 rounded-3xl border border-white/25 bg-white/12 p-3.5 leading-snug font-semibold shadow-[inset_0_1px_0_rgb(255_255_255/25%)]'
              >
                <span className='flex size-11 shrink-0 items-center justify-center rounded-full bg-sun text-black'>
                  <Icon aria-hidden className='size-5' />
                </span>
                {text}
              </li>
            ))}
          </ol>
        </figure>
      </div>

      <ul className='mt-8 grid gap-x-6 gap-y-4 border-t pt-6 sm:grid-cols-3'>
        {roles.map(({ icon: Icon, name, text }) => (
          <li key={name} className='flex items-center gap-3'>
            <span className='flex size-12 shrink-0 items-center justify-center rounded-full text-brand glass-chip'>
              <Icon aria-hidden className='size-5' />
            </span>
            <span className='leading-snug'>
              <strong className='block'>{name}</strong>
              <span className='text-muted-foreground'>{text}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}

function HowItWorks() {
  const { t } = useLanguage()
  const steps = [
    {
      title: t('Report', 'Report'),
      text: t(
        'Choose the polling unit you are in. Tap a picture. Write, take a photo or record your voice.',
        'Choose the polling unit wey you dey. Tap one picture. Write, snap photo or record your voice.'
      ),
    },
    {
      title: t('Confirm', 'Confirm'),
      text: t(
        'A different person, an observer, looks at it. They also check it against saved official notices.',
        'Another person, one observer, go check am. Dem go also check am with official notice wey we save.'
      ),
    },
    {
      title: t('Alert', 'Alert'),
      text: t(
        'Voters see a short, calm message. When the problem is finished, they see an All-Clear.',
        'Voters go see short calm message. When wahala finish, dem go see All-Clear.'
      ),
    },
  ]
  return (
    <Section
      id='how'
      title={t('How it works', 'How e dey work')}
      text={t(
        'One person alone can never send an alert.',
        'One person alone no fit ever send alert.'
      )}
    >
      <ol className='grid gap-4 md:grid-cols-3'>
        {steps.map(({ title, text }, i) => (
          <li key={title} className='rounded-3xl border glass bg-card p-5'>
            <span className='flex size-11 items-center justify-center rounded-full bg-primary text-xl font-bold text-primary-foreground'>
              {i + 1}
            </span>
            <h3 className='mt-4 text-2xl font-bold'>{title}</h3>
            <p className='mt-1 text-muted-foreground'>{text}</p>
          </li>
        ))}
      </ol>
    </Section>
  )
}

function MapPreview() {
  const { t } = useLanguage()
  return (
    <Section
      id='map-preview'
      title={t('See it on the map', 'See am for map')}
      text={t(
        'Every pin has a colour and a word. These three pins are examples, not real reports.',
        'Every pin get colour and word. These three pins na example, no be real report.'
      )}
    >
      <div className='rounded-4xl border glass bg-card p-2.5 sm:p-3'>
        <LeafletMap
          pins={EXAMPLE_PINS}
          className='h-80 overflow-hidden rounded-[1.4rem] sm:h-96'
        />
        <ul className='flex flex-wrap gap-x-5 gap-y-2 px-2 pt-3.5 pb-1.5 text-sm'>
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
      </div>
      <Button asChild variant='outline' className='mt-5 max-sm:w-full'>
        <Link to='/map'>
          {t('Open the real map', 'Open the real map')}
          <ArrowRight />
        </Link>
      </Button>
    </Section>
  )
}

function WhoUsesIt() {
  const { t } = useLanguage()
  const people = [
    {
      icon: CircleUser,
      name: t('You are a voter', 'You be voter'),
      points: [
        t(
          'Report a problem at your polling unit',
          'Report wahala for your polling unit'
        ),
        t('Follow your own report', 'Follow your own report'),
        t(
          'Say “All good here” and how long the queue is',
          'Talk “All good here” and how queue long reach'
        ),
      ],
      note: t(
        'Reading alerts and the map needs no account.',
        'To read alerts and map no need account.'
      ),
    },
    {
      icon: Eye,
      name: t('You are an observer', 'You be observer'),
      points: [
        t('Check in at your polling unit', 'Check in for your polling unit'),
        t(
          'Confirm or reject reports from other people',
          'Confirm or reject report from other people'
        ),
        t('Send the alert, then the All-Clear', 'Send alert, then All-Clear'),
      ],
      note: t(
        'The team must approve you first. You can never confirm your own report.',
        'Team must approve you first. You no fit ever confirm your own report.'
      ),
    },
    {
      icon: ShieldCheck,
      name: t('PollSentry team', 'PollSentry team'),
      points: [
        t('See every report and its status', 'See every report and the status'),
        t('Approve who can be an observer', 'Approve who fit be observer'),
        t('See which observers checked in', 'See which observer check in'),
        t(
          'Save the proof of a report as a file',
          'Save the proof of one report as file'
        ),
      ],
      note: t(
        'Nobody can sign up as team. We add team accounts ourselves.',
        'Nobody fit register as team. Na we dey add team account.'
      ),
    },
  ]
  return (
    <Section
      id='who'
      title={t('Who uses PollSentry', 'Who dey use PollSentry')}
    >
      <ul className='grid gap-4 md:grid-cols-3'>
        {people.map(({ icon: Icon, name, points, note }) => (
          <li
            key={name}
            className='flex flex-col rounded-3xl border glass bg-card p-5'
          >
            <span className='flex size-14 items-center justify-center rounded-full text-brand glass-chip'>
              <Icon aria-hidden className='size-6' />
            </span>
            <h3 className='mt-4 text-xl font-bold'>{name}</h3>
            <ul className='mt-3 mb-4 space-y-2.5'>
              {points.map((point) => (
                <li key={point} className='flex gap-2.5'>
                  <Check
                    aria-hidden
                    className='mt-0.5 size-5 shrink-0 text-brand'
                  />
                  {point}
                </li>
              ))}
            </ul>
            <p className='mt-auto border-t pt-3 text-sm text-muted-foreground'>
              {note}
            </p>
          </li>
        ))}
      </ul>
    </Section>
  )
}

function HelpPreview() {
  const { lang, t } = useLanguage()
  return (
    <Section
      id='help-preview'
      title={t('Help for voting day', 'Help for voting day')}
    >
      <div className='grid gap-4 md:grid-cols-2'>
        <div className='rounded-3xl border glass bg-card p-5'>
          <h3 className='text-xl font-bold'>
            {t('Before you leave home', 'Before you comot from house')}
          </h3>
          <ul className='mt-3 space-y-3'>
            {CHECKLIST_ITEMS.voter.before.map((item) => (
              <li key={item.id} className='flex items-center gap-3'>
                <span
                  aria-hidden
                  className='size-6 shrink-0 rounded-[0.4rem] border-2 border-input'
                />
                {item.text[lang]}
              </li>
            ))}
          </ul>
          <Button asChild variant='outline' className='mt-5 w-full'>
            <Link to='/help' hash='checklist'>
              {t('Open my checklist', 'Open my checklist')}
            </Link>
          </Button>
        </div>
        <div className='rounded-3xl border glass bg-card p-5'>
          <h3 className='text-xl font-bold'>
            {t('Questions people ask', 'Question wey people dey ask')}
          </h3>
          <ul className='mt-2 divide-y'>
            {VOTER_HELP_ITEMS.slice(0, 4).map((item) => (
              <li key={item.id}>
                <Link
                  to='/help'
                  hash='questions'
                  className='flex min-h-13 items-center justify-between gap-3 rounded-xl py-2 font-medium outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring'
                >
                  {item.translations[lang]?.question.replace(/^\d+\.\s*/, '')}
                  <ChevronRight aria-hidden className='size-5 shrink-0' />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Section>
  )
}

function Languages() {
  const { t } = useLanguage()
  const [code, setCode] = useState<AlertLang>('pcm')
  const example = EXAMPLE_ALL_CLEAR[code]
  return (
    <Section
      id='languages'
      title={t('Alerts in five languages', 'Alert for five languages')}
      text={t(
        'Tap a language to see an example message.',
        'Tap any language to see example message.'
      )}
    >
      <PillPicker
        label={t('Example language', 'Example language')}
        testId='landing-lang'
        value={code}
        onChange={setCode}
        options={(Object.keys(EXAMPLE_ALL_CLEAR) as AlertLang[]).map((c) => ({
          value: c,
          label: EXAMPLE_ALL_CLEAR[c].name,
        }))}
      />
      <blockquote
        lang={code}
        aria-live='polite'
        className='mt-4 min-h-40 rounded-3xl border glass bg-card p-5 text-xl leading-relaxed font-medium sm:min-h-0 sm:p-7'
      >
        {example.text}
      </blockquote>
      <p className='mt-3 text-sm text-muted-foreground'>
        {t(
          'Draft translations. Native speakers have not checked them yet.',
          'Na draft translation. People wey sabi the language well never check am.'
        )}
      </p>
    </Section>
  )
}

function Safety() {
  const { t } = useLanguage()
  const promises = [
    {
      name: t('Your name stays private', 'Your name dey private'),
      text: t(
        'Voters never see who reported. You can also hide your account from observers.',
        'Voters no dey see who report. You fit hide your account from observers too.'
      ),
    },
    {
      name: t('Two people, always', 'Two people, always'),
      text: t(
        'The person who reports cannot confirm it. To check this, the app gives your phone a random number. It is not your phone number.',
        'Person wey report no fit confirm am. To check this one, app dey give your phone one random number. No be your phone number.'
      ),
    },
    {
      name: t('You can take it back', 'You fit take am back'),
      text: t(
        'You get a private code. Use it to withdraw your report before an observer confirms.',
        'You go get private code. Use am withdraw your report before observer confirm.'
      ),
    },
    {
      name: t('We do not guess', 'We no dey guess'),
      text: t(
        'If no official notice matches a report, the app says “unverified”.',
        'If no official notice match the report, the app go talk “unverified”.'
      ),
    },
  ]
  return (
    <Section id='safety' title={t('Safe and private', 'Safe and private')}>
      <ul className='grid gap-4 sm:grid-cols-2'>
        {promises.map(({ name, text }) => (
          <li key={name} className='rounded-3xl border glass bg-card p-5'>
            <h3 className='text-lg font-bold'>{name}</h3>
            <p className='mt-1 text-muted-foreground'>{text}</p>
          </li>
        ))}
      </ul>
      <p className='mt-4 rounded-3xl border border-sun bg-sun/15 p-5 font-medium'>
        {t(
          'In danger now? Move to a safe place first. PollSentry is not an emergency service.',
          'You dey danger now? First go where safe. PollSentry no be emergency service.'
        )}
      </p>
    </Section>
  )
}

function LandingScreen() {
  const { t } = useLanguage()
  return (
    <div className='mx-auto max-w-6xl'>
      <Hero />
      <HowItWorks />
      <MapPreview />
      <WhoUsesIt />
      <HelpPreview />
      <Languages />
      <Safety />
      <section className='mt-6 rounded-4xl p-6 wallet sm:p-10'>
        <h2 className='text-3xl text-display font-bold'>
          {t('See how it works yourself', 'See how e dey work yourself')}
        </h2>
        <p className='mt-2 mb-6 max-w-[52ch] text-lg text-white/90'>
          {t(
            'The demo takes you through every step: voter, observer, then the team.',
            'Demo go carry you through every step: voter, observer, then team.'
          )}
        </p>
        <StartButtons />
      </section>
    </div>
  )
}
