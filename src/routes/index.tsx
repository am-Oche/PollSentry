import { useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { CHECKLIST_ITEMS } from '@/data/election-checklist'
import { EXAMPLE_ALL_CLEAR, EXAMPLE_PINS } from '@/data/landing-examples'
import { VOTER_HELP_ITEMS } from '@/data/voter-help'
import { ArrowRight, ChevronRight } from 'lucide-react'
import type { AlertLang } from '@/lib/api'
import { useLanguage } from '@/context/language-provider'
import { useDemoControls } from '@/hooks/use-demo-controls'
import { useSession } from '@/hooks/use-session'
import { Button } from '@/components/ui/button'
import { LandingStory } from '@/components/landing-story'
import { LanguageSelect } from '@/components/language-select'
import { LeafletMap } from '@/components/leaflet-map'
import { NoticeBox } from '@/components/notice-box'

export const Route = createFileRoute('/')({
  component: LandingScreen,
})

function Section({
  id,
  title,
  text,
  children,
}: {
  id: string
  title: string
  text?: string
  children: React.ReactNode
}) {
  return (
    <section aria-labelledby={id} className='border-t py-10 lg:py-12'>
      <h2 id={id} className='text-2xl text-display font-bold'>
        {title}
      </h2>
      {text && (
        <p className='mt-1 max-w-[58ch] text-muted-foreground'>{text}</p>
      )}
      <div className='mt-6'>{children}</div>
    </section>
  )
}

/** Try the demo first, then the ways in. One filled button only. */
function StartButtons({ testId }: { testId?: string }) {
  const { t } = useLanguage()
  const { user, demo } = useSession()
  const { start } = useDemoControls()
  return (
    <div className='flex flex-col gap-3 sm:flex-row sm:flex-wrap'>
      {demo ? (
        <Button asChild size='lg'>
          <Link to='/home'>
            {t('Go back to the demo', 'Go back to demo')}
            <ArrowRight />
          </Link>
        </Button>
      ) : (
        <Button type='button' size='lg' data-testid={testId} onClick={start}>
          {t('Try the demo', 'Try demo')}
        </Button>
      )}
      <Button asChild size='lg' variant='outline'>
        <Link to={user && !demo ? '/home' : '/report'}>
          {user && !demo
            ? t('Open app', 'Open app')
            : t('Report a problem', 'Report wahala')}
        </Link>
      </Button>
    </div>
  )
}

function Hero() {
  const { t } = useLanguage()
  const { user } = useSession()
  return (
    <section className='grid gap-8 py-8 lg:grid-cols-2 lg:items-center lg:gap-12 lg:py-14'>
      <div>
        <h1 className='text-[1.75rem] text-display leading-tight font-bold text-balance lg:text-[2.5rem]'>
          {t(
            'A report is not an alert until a different observer confirms it.',
            'Report no be alert until another observer confirm am.'
          )}
        </h1>
        <p className='mt-4 max-w-[48ch] text-muted-foreground'>
          {t(
            'PollSentry helps people report problems at a polling unit in Nigeria, and warns voters only after an observer has checked.',
            'PollSentry dey help people report wahala for polling unit for Nigeria. E dey warn voters only after observer don check am.'
          )}
        </p>
        <div className='mt-6'>
          <StartButtons testId='landing-demo-button' />
        </div>
        <p className='mt-3 text-sm text-muted-foreground'>
          {t(
            'The demo takes about 2 minutes, with voice. Free, no account, sample data only.',
            'Demo go take like 2 minutes, with voice. Free, no account, na sample data only.'
          )}
        </p>
        <p
          data-testid='independence'
          className='mt-5 border-t pt-4 text-sm font-semibold'
        >
          {t(
            'Independent. Not INEC. Not a political party.',
            'We dey on our own. We no be INEC. We no be political party.'
          )}
        </p>
        {!user && (
          <div className='-ms-3 mt-1 flex sm:hidden'>
            <Button asChild variant='ghost' className='px-3'>
              <Link to='/sign-in'>{t('Sign in', 'Login')}</Link>
            </Button>
            <Button asChild variant='ghost' className='px-3'>
              <Link to='/sign-up'>{t('Sign up', 'Register')}</Link>
            </Button>
          </div>
        )}
      </div>

      <LandingStory />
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
      <ol className='grid gap-6 md:grid-cols-3 md:gap-0 md:divide-x'>
        {steps.map(({ title, text }, i) => (
          <li key={title} className='md:px-6 md:first:ps-0 md:last:pe-0'>
            <h3 className='text-lg font-bold'>
              <span className='text-brand tabular-nums'>{i + 1}.</span> {title}
            </h3>
            <p className='mt-1'>{text}</p>
          </li>
        ))}
      </ol>
      <figure className='mt-8'>
        <LeafletMap
          showWords
          pins={EXAMPLE_PINS}
          className='h-72 overflow-hidden rounded-xl border lg:h-96'
        />
        <figcaption className='mt-2 flex flex-wrap items-center justify-between gap-x-4 text-sm text-muted-foreground'>
          {t(
            'These three pins are examples, not real reports.',
            'These three pins na example, no be real report.'
          )}
          <Link
            to='/home'
            className='inline-flex min-h-11 items-center gap-1 rounded-lg font-semibold text-brand underline-offset-4 outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring'
          >
            {t('Open the real map', 'Open the real map')}
            <ArrowRight aria-hidden className='size-4' />
          </Link>
        </figcaption>
      </figure>
    </Section>
  )
}

function WhoUsesIt() {
  const { t } = useLanguage()
  const people = [
    {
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
      <ul className='divide-y border-y'>
        {people.map(({ name, points, note }) => (
          <li
            key={name}
            className='grid gap-3 py-6 md:grid-cols-[14rem_minmax(0,1fr)_16rem] md:gap-8'
          >
            <h3 className='text-lg font-bold'>{name}</h3>
            <ul className='list-disc space-y-1 ps-5 marker:text-muted-foreground'>
              {points.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
            <p className='text-sm text-muted-foreground'>{note}</p>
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
      <div className='grid gap-10 md:grid-cols-2'>
        <div>
          <h3 className='text-lg font-bold'>
            {t('Before you leave home', 'Before you comot from house')}
          </h3>
          <ul className='mt-2 divide-y border-y'>
            {CHECKLIST_ITEMS.voter.before.map((item) => (
              <li key={item.id} className='py-3'>
                {item.text[lang]}
              </li>
            ))}
          </ul>
          <Button asChild variant='outline' className='mt-4'>
            <Link to='/help' hash='checklist'>
              {t('Open my checklist', 'Open my checklist')}
            </Link>
          </Button>
        </div>
        <div>
          <h3 className='text-lg font-bold'>
            {t('Questions people ask', 'Question wey people dey ask')}
          </h3>
          <ul className='mt-2 divide-y border-y'>
            {VOTER_HELP_ITEMS.slice(0, 4).map((item) => (
              <li key={item.id}>
                <Link
                  to='/help'
                  hash='questions'
                  className='flex min-h-12 items-center justify-between gap-3 py-3 outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-inset'
                >
                  {item.translations[lang]?.question.replace(/^\d+\.\s*/, '')}
                  <ChevronRight
                    aria-hidden
                    className='size-5 shrink-0 text-muted-foreground'
                  />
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
        'Choose a language to see an example message.',
        'Choose any language to see example message.'
      )}
    >
      <div className='max-w-xs'>
        <LanguageSelect
          label={t('Example language', 'Example language')}
          testId='landing-lang'
          value={code}
          onChange={setCode}
          options={(Object.keys(EXAMPLE_ALL_CLEAR) as AlertLang[]).map((c) => ({
            value: c,
            label: EXAMPLE_ALL_CLEAR[c].name,
          }))}
        />
      </div>
      <blockquote
        lang={code}
        aria-live='polite'
        className='mt-4 min-h-36 max-w-[60ch] border-s-4 border-primary ps-4 text-lg leading-relaxed sm:min-h-20'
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
    {
      name: t('You keep your polling unit', 'You keep your polling unit'),
      text: t(
        'We never send a voter to another polling unit. You vote where you are registered.',
        'We no dey ever send voter go another polling unit. You go vote where you register.'
      ),
    },
    {
      name: t('No election results', 'No election result'),
      text: t(
        'PollSentry does not count votes or show results. It only warns about problems.',
        'PollSentry no dey count vote or show result. E dey only warn about wahala.'
      ),
    },
  ]
  return (
    <Section id='safety' title={t('Safe and private', 'Safe and private')}>
      <ul className='grid gap-x-10 gap-y-6 sm:grid-cols-2'>
        {promises.map(({ name, text }) => (
          <li key={name}>
            <h3 className='font-semibold'>{name}</h3>
            <p className='mt-1 text-muted-foreground'>{text}</p>
          </li>
        ))}
      </ul>
      <NoticeBox tone='careful' className='mt-8'>
        {t(
          'In danger now? Move to a safe place first. PollSentry is not an emergency service.',
          'You dey danger now? First go where safe. PollSentry no be emergency service.'
        )}
      </NoticeBox>
    </Section>
  )
}

function LandingScreen() {
  const { t } = useLanguage()
  return (
    <div>
      <Hero />
      <HowItWorks />
      <WhoUsesIt />
      <HelpPreview />
      <Languages />
      <Safety />
      <section className='border-t py-10 lg:py-12'>
        <h2 className='text-2xl text-display font-bold'>
          {t('See how it works yourself', 'See how e dey work yourself')}
        </h2>
        <p className='mt-1 mb-6 max-w-[58ch] text-muted-foreground'>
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
