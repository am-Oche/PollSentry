import { useEffect, useRef, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { ArrowLeft } from 'lucide-react'
import { useLanguage } from '@/context/language-provider'
import { Button } from '@/components/ui/button'
import {
  AccountForm,
  ConfirmEmail,
  RoleChoice,
  type NewRole,
  type OpenedAccount,
} from '@/components/auth-forms'
import { ChooseUnit } from '@/components/choose-unit'
import { ConfirmGate } from '@/components/confirm-gate'
import { LangSwitch } from '@/components/layout/lang-switch'
import { StepBar } from '@/components/step-bar'

const STEPS = ['role', 'account', 'code', 'unit', 'how'] as const
type Step = (typeof STEPS)[number]

/**
 * Opening an account, one question at a time: who you are, your email, the code, your
 * polling unit, and how one report becomes an alert. Then the map, with the unit on it.
 */
export function SignUpFlow({ children }: { children?: React.ReactNode }) {
  const { t } = useLanguage()
  const navigate = useNavigate()
  const [step, setStep] = useState<Step>('role')
  const [role, setRole] = useState<NewRole>('voter')
  const [account, setAccount] = useState<OpenedAccount>()
  const [unitCode, setUnitCode] = useState<string>()
  const titleRef = useRef<HTMLHeadingElement | null>(null)
  const at = STEPS.indexOf(step)

  // A new question starts at the top, and a screen reader hears it
  const shown = useRef(step)
  useEffect(() => {
    if (shown.current === step) return
    shown.current = step
    window.scrollTo({ top: 0 })
    titleRef.current?.focus({ preventScroll: true })
  }, [step])

  const titles: Record<Step, string> = {
    role: t(
      'One person reports. Another person confirms.',
      'One person report. Another person confirm.'
    ),
    account: t('Your email and password', 'Your email and password'),
    code: t('Enter your code', 'Put your code'),
    unit: t('Which is your polling unit?', 'Which one be your polling unit?'),
    how: t('How a report becomes an alert', 'How report take turn alert'),
  }

  function finish() {
    if (role === 'observer') void navigate({ to: '/confirm' })
    else {
      void navigate({
        to: '/home',
        search: unitCode ? { unit: unitCode } : {},
      })
    }
  }

  return (
    <section
      data-testid='sign-up-flow'
      data-step={step}
      aria-labelledby='sign-up-title'
      className='mx-auto w-full max-w-md py-6 sm:py-10'
    >
      <p className='mb-2 text-sm text-muted-foreground'>
        {t(
          `Create account. Step ${at + 1} of ${STEPS.length}`,
          `Open account. Step ${at + 1} of ${STEPS.length}`
        )}
      </p>
      <StepBar at={at} total={STEPS.length} />
      <h1
        id='sign-up-title'
        ref={titleRef}
        tabIndex={-1}
        className='mt-6 text-[1.75rem] text-display font-bold text-balance outline-none'
      >
        {titles[step]}
      </h1>

      <div key={step} className='ps-forward mt-5 space-y-5'>
        {step === 'role' && (
          <>
            <p>
              {t(
                'Voters hear about a problem only after a different accredited observer has checked it. You need an account only to report or to confirm.',
                'Voters go hear about wahala only after another accredited observer don check am. You need account only to report or confirm.'
              )}
            </p>
            <RoleChoice role={role} onRole={setRole} />
            <div>
              <p className='mb-2 font-semibold'>
                {t('App language', 'App language')}
              </p>
              <LangSwitch />
            </div>
            <Button
              type='button'
              size='lg'
              className='w-full'
              data-testid='signup-next'
              onClick={() => setStep('account')}
            >
              {t('Next', 'Next')}
            </Button>
            {children}
          </>
        )}

        {step === 'account' && (
          <>
            <AccountForm
              role={role}
              onOpened={(opened) => {
                setAccount(opened)
                setStep('code')
              }}
            />
            <Button
              type='button'
              variant='ghost'
              className='-ms-3 px-3'
              onClick={() => setStep('role')}
            >
              <ArrowLeft />
              {t('Back', 'Back')}
            </Button>
          </>
        )}

        {step === 'code' && account && (
          <ConfirmEmail
            account={account}
            onChangeEmail={() => setStep('account')}
            onDone={() => setStep('unit')}
          />
        )}

        {step === 'unit' && (
          <ChooseUnit
            onDone={(unit) => {
              setUnitCode(unit?.code)
              setStep('how')
            }}
          />
        )}

        {step === 'how' && (
          <>
            <ConfirmGate />
            {role === 'observer' && (
              <p
                data-testid='observer-pending'
                className='rounded-lg bg-plum-soft p-3 text-plum-text'
              >
                {t(
                  'The team has your request. You can confirm reports only after they approve you.',
                  'Team don get your request. You fit confirm report only after dem approve you.'
                )}
              </p>
            )}
            <Button
              type='button'
              size='lg'
              className='w-full'
              data-testid='signup-finish'
              onClick={finish}
            >
              {role === 'observer'
                ? t('See my request', 'See my request')
                : unitCode
                  ? t('Show my polling unit', 'Show my polling unit')
                  : t('Open the map', 'Open the map')}
            </Button>
          </>
        )}
      </div>
    </section>
  )
}
