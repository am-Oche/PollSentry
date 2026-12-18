import { useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { DANGER_TINT } from '@/data/danger'
import { CATEGORY_WORDS } from '@/data/labels'
import {
  EXAMPLE_ALL_CLEAR,
  EXAMPLE_TIME,
  EXAMPLE_UNIT_PIN,
  EXAMPLE_WAY,
} from '@/data/landing-examples'
import { ArrowRight, MapPin, Play } from 'lucide-react'
import type { AlertLang, ProblemCategory } from '@/lib/api'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/context/language-provider'
import { useDemoControls } from '@/hooks/use-demo-controls'
import { useSession } from '@/hooks/use-session'
import { Button } from '@/components/ui/button'
import { CATEGORY_TINT, CategoryIcon } from '@/components/category-icon'
import { ConfirmGate } from '@/components/confirm-gate'
import { DangerBadge } from '@/components/danger-badge'
import { LandingStory } from '@/components/landing-story'
import { LanguageSelect } from '@/components/language-select'
import { REPORT_ITEM } from '@/components/layout/nav-items'
import { LazyMap } from '@/components/lazy-map'
import { Lifecycle, NotConfirmed } from '@/components/lifecycle'
import { NoticeBox } from '@/components/notice-box'

export const Route = createFileRoute('/')({
  component: LandingScreen,
})

function Section({
  id,
  title,
  text,
  tint = false,
  children,
}: {
  id: string
  title: string
  text?: string
  /** A quiet ground from side to side, in place of a line */
  tint?: boolean
  children: React.ReactNode
}) {
  return (
    <section
      aria-labelledby={id}
      className={cn('py-12 lg:py-20', tint && 'band')}
    >
      <h2
        id={id}
        className='text-[1.75rem] text-display font-bold text-balance lg:text-[2.75rem]'
      >
        {title}
      </h2>
      {text && (
        <p className='mt-3 max-w-[58ch] text-lg text-muted-foreground'>
          {text}
        </p>
      )}
      <div className='mt-6 lg:mt-8'>{children}</div>
    </section>
  )
}

/** Report first, in the one colour it has everywhere. Then the demo. */
function StartButtons({
  testId,
  big = false,
}: {
  testId?: string
  big?: boolean
}) {
  const { t } = useLanguage()
  const { user, demo } = useSession()
  const { start } = useDemoControls()
  const size = big ? 'h-14 text-base sm:px-7' : 'h-14'
  return (
    <div className='flex flex-col gap-3 sm:flex-row sm:flex-wrap'>
      <Button
        asChild
        size='lg'
        variant='report'
        className='h-14 text-lg font-bold tracking-wide uppercase sm:px-8'
      >
        <Link to='/report' data-testid='landing-report'>
          <REPORT_ITEM.icon className='size-5' />
          {t('Report an incident', 'Report wahala')}
        </Link>
      </Button>
      {demo ? (
        <Button asChild size='lg' variant='outline' className={size}>
          <Link to='/home'>
            {t('Go back to the demo', 'Go back to demo')}
            <ArrowRight />
          </Link>
        </Button>
      ) : (
        <Button
          type='button'
          size='lg'
          variant='outline'
          className={cn('text-foreground', size)}
          data-testid={testId}
          onClick={start}
        >
          <Play />
          {t('Try the demo', 'Try demo')}
        </Button>
      )}
      {user && !demo && (
        <Button
          asChild
          size='lg'
          variant='outline'
          className={cn('text-foreground', size)}
        >
          <Link to='/home'>{t('Open app', 'Open app')}</Link>
        </Button>
      )}
    </div>
  )
}

/** The headline, then the rest, within 400ms. Buttons work from the first moment. */
const enter = (nth: number) =>
  ({
    className: 'ps-page',
    style: { animationDelay: `${nth * 60}ms`, animationFillMode: 'backwards' },
  }) as const

function Hero() {
  const { t } = useLanguage()
  const { user } = useSession()
  return (
    <section className='grid gap-10 py-8 lg:grid-cols-[7fr_5fr] lg:items-center lg:gap-14 lg:py-16'>
      <div>
        <h1 className='text-[2.375rem] text-display font-bold text-pretty sm:text-[3rem] lg:text-[3.75rem]'>
          {t(
            'A report is not an alert until a different observer confirms it.',
            'Report no be alert until another observer confirm am.'
          )}
        </h1>
        <div {...enter(1)}>
          <p className='mt-5 max-w-[46ch] text-lg text-muted-foreground'>
            {t(
              'See trouble at your polling unit? Report it. A different accredited observer checks it there. Then voters get one calm alert, in five languages.',
              'You see wahala for your polling unit? Report am. Another accredited observer go check am there. Then voters get one calm alert, for five languages.'
            )}
          </p>
        </div>
        <div {...enter(2)}>
          <div className='mt-6'>
            <StartButtons big testId='landing-demo-button' />
          </div>
          <p className='mt-3 text-sm text-muted-foreground'>
            {t(
              'The demo takes about 2 minutes, with voice. No account, sample data only.',
              'Demo go take like 2 minutes, with voice. No account, na sample data only.'
            )}
          </p>
          <p data-testid='independence' className='mt-5 font-semibold'>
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
      </div>

      <div {...enter(3)}>
        <LandingStory />
      </div>
    </section>
  )
}

/** Small pieces of the real screens. Pictures only: nothing here can be tapped. */
function StepPicture({ step }: { step: 'report' | 'confirm' | 'alert' }) {
  const { t } = useLanguage()
  if (step === 'report') {
    const shown = ['violence_intimidation', 'missing_materials', 'vote_buying']
    return (
      <ul className='grid grid-cols-3 gap-2 text-sm'>
        {(shown as ProblemCategory[]).map((category) => {
          const chosen = category === 'missing_materials'
          return (
            <li key={category} className='space-y-1.5'>
              <span
                className={cn(
                  'flex h-14 items-center justify-center rounded-lg',
                  chosen
                    ? 'bg-primary text-primary-foreground'
                    : CATEGORY_TINT[category]
                )}
              >
                <CategoryIcon category={category} className='size-7' />
              </span>
              <span
                className={cn('block leading-snug', chosen && 'font-semibold')}
              >
                {t(CATEGORY_WORDS[category].en, CATEGORY_WORDS[category].pcm)}
              </span>
            </li>
          )
        })}
      </ul>
    )
  }
  if (step === 'confirm') {
    return (
      <div className='rounded-lg bg-plum-soft p-4 text-sm'>
        <p className='font-semibold text-plum-text'>
          {t('Observer', 'Observer')}
        </p>
        <p className='mt-1 text-base font-semibold'>
          {t('Is it true?', 'E true?')}
        </p>
        <p className='mt-1'>
          {t(
            'Somebody else sent this report, so you can confirm it.',
            'Na another person send this report, so you fit confirm am.'
          )}
        </p>
      </div>
    )
  }
  return (
    <div
      className='space-y-2 rounded-lg border-s-4 p-4 text-sm'
      style={{
        background: DANGER_TINT.Low.bg,
        borderColor: DANGER_TINT.Low.bar,
      }}
    >
      <p>
        {t(
          '“Voting materials are missing. Stay calm and avoid conflict.”',
          '“Voting materials never complete. No fear, no fight.”'
        )}
      </p>
      <DangerBadge level='Low' />
    </div>
  )
}

function HowItWorks() {
  const { t } = useLanguage()
  const steps = [
    {
      id: 'report' as const,
      title: t('You report', 'You report'),
      text: t(
        'Tap a picture, choose the polling unit, then write, take a photo or record your voice.',
        'Tap one picture, choose the polling unit, then write, snap photo or record your voice.'
      ),
    },
    {
      id: 'confirm' as const,
      title: t('A different observer checks', 'Another observer check am'),
      text: t(
        'They look themselves. They also compare it with saved official notices.',
        'Dem go look am by themselves. Dem go also compare am with official notice wey we save.'
      ),
    },
    {
      id: 'alert' as const,
      title: t('Voters get one calm alert', 'Voters get one calm alert'),
      text: t(
        'Short and plain. When the problem ends, everybody sees the All-Clear.',
        'Short and clear. When wahala finish, everybody go see All-Clear.'
      ),
    },
  ]
  return (
    <Section id='how' tint title={t('How it works', 'How e dey work')}>
      <ol className='grid gap-10 md:grid-cols-3 md:gap-8'>
        {steps.map(({ id, title, text }, i) => (
          <li key={id} className='flex flex-col gap-4'>
            <div>
              <h3 className='text-lg font-bold'>
                <span className='text-brand tabular-nums'>{i + 1}.</span>{' '}
                {title}
              </h3>
              <p className='mt-1'>{text}</p>
            </div>
            <div className='md:mt-auto'>
              <StepPicture step={id} />
            </div>
          </li>
        ))}
      </ol>
    </Section>
  )
}

/** What happens when nobody says yes. This is the reason to trust the rest. */
function Gate() {
  const { t } = useLanguage()
  return (
    <Section
      id='gate'
      title={t(
        'One person alone can never send an alert',
        'One person alone no fit ever send alert'
      )}
      text={t(
        'Not even an observer. Try it: push the gate alone, then send a different person.',
        'Even observer no fit. Try am: push the gate alone, then send another person.'
      )}
    >
      <div className='grid gap-8 lg:grid-cols-[7fr_5fr] lg:items-start lg:gap-12'>
        <ConfirmGate />
        <div className='space-y-8'>
          <div>
            <h3 className='mb-4 text-lg font-bold'>
              {t('If nobody has checked it', 'If nobody never check am')}
            </h3>
            <Lifecycle
              say
              reported={EXAMPLE_TIME}
              confirmed={{ done: false }}
              alerted={{ done: false }}
              allClear={{ done: false }}
            />
          </div>
          <div>
            <h3 className='mb-3 text-lg font-bold'>
              {t('If an observer says no', 'If observer talk no')}
            </h3>
            <NotConfirmed status='rejected' />
          </div>
          <p className='text-sm text-muted-foreground'>
            {t('Examples, not real reports.', 'Na example, no be real report.')}
          </p>
        </div>
      </div>
    </Section>
  )
}

function FindUnit() {
  const { t } = useLanguage()
  return (
    <Section
      id='find'
      tint
      title={t('Find your own polling unit', 'Find your own polling unit')}
      text={t(
        'Say yes to your unit once. Then the map shows a guide line to it, and opens the way in Google Maps. We never send you to another unit.',
        'Talk yes to your unit one time. Then map go show guide line reach there, and open the road for Google Maps. We no go ever send you go another unit.'
      )}
    >
      <div className='grid gap-6 lg:grid-cols-[5fr_7fr] lg:items-center lg:gap-12'>
        <div className='space-y-4'>
          <Button asChild size='lg' variant='outline'>
            <Link to='/home' search={{ find: true }}>
              <MapPin />
              {t('Find my polling unit', 'Find my polling unit')}
            </Link>
          </Button>
          <p className='max-w-[48ch] text-sm text-muted-foreground'>
            {t(
              'This is the PollSentry list, not the INEC register. We never ask for your voter card number.',
              'Na PollSentry list be this, no be INEC register. We no dey ever ask for your voter card number.'
            )}
          </p>
        </div>
        <figure>
          <LazyMap
            showWords
            pins={EXAMPLE_UNIT_PIN}
            here={EXAMPLE_WAY.here}
            guideTo={EXAMPLE_WAY.unit}
            className='h-56 overflow-hidden rounded-xl border lg:h-72'
          />
          <figcaption className='mt-2 text-sm text-muted-foreground'>
            {t(
              'Sample. The line is a guide, not a road.',
              'Sample. The line na guide, no be road.'
            )}
          </figcaption>
        </figure>
      </div>
    </Section>
  )
}

function WhoConfirms() {
  const { t } = useLanguage()
  const people = [
    {
      name: t('Voter', 'Voter'),
      look: 'bg-secondary text-secondary-foreground',
      text: t(
        'Reports a problem and follows it. Voters never see who reported. A private code lets you take a report back before anybody confirms it.',
        'Dey report wahala and follow am. Voters no dey ever see who report. Private code fit help you take report back before anybody confirm am.'
      ),
    },
    {
      name: t('Observer', 'Observer'),
      look: 'bg-plum-soft text-plum-text',
      text: t(
        'Already accredited by their own organisation. We do not train or appoint them. The team approves each account, and nobody can confirm their own report.',
        'Their own organisation don accredit them already. We no dey train or appoint them. Team dey approve each account, and nobody fit confirm their own report.'
      ),
    },
    {
      name: t('PollSentry team', 'PollSentry team'),
      look: 'bg-slate-soft text-slate-text',
      text: t(
        'Approves observers and sees the full record. The team cannot confirm a report or send an alert.',
        'Dey approve observers and see the full record. Team no fit confirm report or send alert.'
      ),
    },
  ]
  return (
    <Section id='who' title={t('Who does what', 'Who dey do wetin')}>
      <ul className='grid gap-8 md:grid-cols-3'>
        {people.map(({ name, look, text }) => (
          <li key={name}>
            <h3
              className={cn(
                'inline-block rounded-lg px-3 py-1 text-lg font-bold',
                look
              )}
            >
              {name}
            </h3>
            <p className='mt-3'>{text}</p>
          </li>
        ))}
      </ul>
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
          'Draft translations. Native speakers have not checked them yet. Voice alerts are recorded by people, never by a computer voice. No recording, no speaker button: the text always works.',
          'Na draft translation. People wey sabi the language well never check am. Voice alert na people record am, no be computer voice. If no recording, no speaker button: the text dey always work.'
        )}
      </p>
    </Section>
  )
}

/** Two doors, and what is really behind each of them */
function DemoOrLive() {
  const { t } = useLanguage()
  const { demo } = useSession()
  const { start } = useDemoControls()
  return (
    <Section
      id='try'
      tint
      title={t('See it before you need it', 'See am before you need am')}
    >
      <div className='grid gap-10 md:grid-cols-2 md:gap-12'>
        <div>
          <h3 className='text-xl font-bold'>
            {t('The demo', 'The demo')}{' '}
            <span className='text-base font-normal text-muted-foreground'>
              {t('Sample data', 'Sample data')}
            </span>
          </h3>
          <p className='mt-2'>
            {t(
              'About 2 minutes, with a voice. One report goes all the way: a different observer confirms, voters get the alert, then the All-Clear.',
              'Like 2 minutes, with voice. One report go reach the end: another observer confirm, voters get the alert, then All-Clear.'
            )}
          </p>
          {!demo && (
            <Button
              type='button'
              variant='outline'
              className='mt-4'
              onClick={start}
            >
              <Play />
              {t('Try the demo', 'Try demo')}
            </Button>
          )}
        </div>
        <div>
          <h3 className='text-xl font-bold'>
            {t('The real map', 'The real map')}
          </h3>
          <p className='mt-2'>
            {t(
              'Alerts and the map need no account. You need one only to report or to confirm. An empty map does not mean every place is safe.',
              'Alert and map no need account. You need am only to report or confirm. Empty map no mean say everywhere safe.'
            )}
          </p>
          <Button asChild variant='outline' className='mt-4'>
            <Link to='/home'>
              <MapPin />
              {t('Open the map', 'Open the map')}
            </Link>
          </Button>
        </div>
      </div>
      <NoticeBox tone='careful' className='mt-10'>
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
    // The last band touches the footer
    <div className='-mb-12'>
      <Hero />
      <HowItWorks />
      <Gate />
      <FindUnit />
      <Languages />
      <WhoConfirms />
      <DemoOrLive />
      <section
        aria-labelledby='start'
        className='bg-deep py-14 text-white band-deep lg:py-24'
      >
        <h2
          id='start'
          className='max-w-[24ch] text-[2rem] text-display font-bold text-balance lg:text-[3.25rem]'
        >
          {t(
            'Report it. A different person checks. Then voters know.',
            'Report am. Another person check am. Then voters go know.'
          )}
        </h2>
        <div className='mt-6'>
          <StartButtons />
        </div>
        <p className='mt-5 font-semibold'>
          {t(
            'Independent. Not INEC. Not a political party.',
            'We dey on our own. We no be INEC. We no be political party.'
          )}
        </p>
      </section>
    </div>
  )
}
