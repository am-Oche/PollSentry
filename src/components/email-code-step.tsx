import { useEffect, useState } from 'react'
import { REGEXP_ONLY_DIGITS } from 'input-otp'
import { isOutage, plainError } from '@/lib/plain-error'
import { useLanguage } from '@/context/language-provider'
import { Button } from '@/components/ui/button'
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from '@/components/ui/input-otp'
import { Label } from '@/components/ui/label'
import { StageMark } from '@/components/stage-mark'

const LENGTH = 6
const WAIT_SECONDS = 60

interface EmailCodeStepProps {
  email: string
  /** Must ask the server. A rejected promise shows its reason under the boxes. */
  onVerify: (code: string) => Promise<unknown>
  onResend: () => Promise<unknown>
  onChangeEmail: () => void
  /** After the tick is drawn: go on */
  onDone: () => void
  /** Why the first email did not go out. Then there are no boxes to fill yet. */
  notSent?: unknown
  /** Go on with an unconfirmed email. Offered only when the server cannot send. */
  onLater?: () => void
}

/** Long enough to see the tick being drawn and read two words */
const TICK_MS = 900

/** A mark that fills in front of the person, once */
function DrawnTick() {
  const [done, setDone] = useState(false)
  useEffect(() => {
    const frame = requestAnimationFrame(() => setDone(true))
    return () => cancelAnimationFrame(frame)
  }, [])
  return <StageMark size={64} state={done ? 'done' : 'now'} />
}

/** "Enter your code": the email is real only when the server accepts the 6 numbers. */
export function EmailCodeStep({
  email,
  onVerify,
  onResend,
  onChangeEmail,
  onDone,
  notSent,
  onLater,
}: EmailCodeStepProps) {
  const { t } = useLanguage()
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState<'verify' | 'resend'>()
  const [done, setDone] = useState(false)
  const [unsent, setUnsent] = useState(notSent)
  const [wait, setWait] = useState(notSent ? 0 : WAIT_SECONDS)

  useEffect(() => {
    if (!wait) return
    const timer = setTimeout(() => setWait(wait - 1), 1000)
    return () => clearTimeout(timer)
  }, [wait])

  useEffect(() => {
    if (!done) return
    const timer = setTimeout(onDone, TICK_MS)
    return () => clearTimeout(timer)
    // The tick is shown once. A new function from the parent must not start it again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done])

  async function verify(value: string) {
    if (busy || value.length < LENGTH) return
    setBusy('verify')
    setError('')
    try {
      await onVerify(value)
      setDone(true)
    } catch (err) {
      setError(plainError(err, t))
      setCode('')
    } finally {
      setBusy(undefined)
    }
  }

  async function resend() {
    setBusy('resend')
    setError('')
    try {
      await onResend()
      setCode('')
      setUnsent(undefined)
      setWait(WAIT_SECONDS)
    } catch (err) {
      if (unsent) setUnsent(err)
      else setError(plainError(err, t))
    } finally {
      setBusy(undefined)
    }
  }

  if (done) {
    return (
      <div
        data-testid='code-done'
        role='status'
        className='flex flex-col items-center gap-4 py-10 text-xl font-bold'
      >
        <DrawnTick />
        {t('Email confirmed', 'Email don confirm')}
      </div>
    )
  }

  if (unsent) {
    return (
      <div data-testid='code-unsent' className='space-y-4'>
        <div role='alert' className='border-s-4 border-destructive ps-3'>
          <p className='font-semibold text-destructive'>
            {t('We could not send your code', 'We no fit send your code')}
          </p>
          <p className='mt-1'>
            {isOutage(unsent)
              ? t(
                  `Your account is open, but the server could not email ${email}.`,
                  `Your account don open, but server no fit send email go ${email}.`
                )
              : plainError(unsent, t)}
          </p>
        </div>
        <Button
          type='button'
          size='lg'
          className='w-full'
          busy={busy === 'resend'}
          onClick={() => void resend()}
        >
          {busy === 'resend'
            ? t('Sending...', 'Dey send...')
            : t('Try again', 'Try again')}
        </Button>
        {onLater && isOutage(unsent) && (
          <>
            <Button
              type='button'
              size='lg'
              variant='outline'
              className='w-full'
              data-testid='code-later'
              onClick={onLater}
            >
              {t('Go on, confirm email later', 'Go on, confirm email later')}
            </Button>
            <p className='text-sm text-muted-foreground'>
              {t(
                'Your email stays unconfirmed. We ask for the code the next time you sign in.',
                'Your email never confirm. We go ask for the code next time you login.'
              )}
            </p>
          </>
        )}
        <Button
          type='button'
          variant='ghost'
          className='w-full'
          onClick={onChangeEmail}
        >
          {t('Use another email', 'Use another email')}
        </Button>
      </div>
    )
  }

  return (
    <form
      data-testid='code-step'
      className='space-y-4'
      onSubmit={(e) => {
        e.preventDefault()
        void verify(code)
      }}
    >
      <p>
        {t('We sent 6 numbers to', 'We send 6 numbers go')}{' '}
        <strong className='break-all'>{email}</strong>.{' '}
        {t('No email? Look in Spam.', 'You no see am? Check Spam.')}
      </p>
      <div className='space-y-2'>
        <Label htmlFor='email-code'>
          {t('Code from the email', 'Code from the email')}
        </Label>
        <InputOTP
          id='email-code'
          maxLength={LENGTH}
          pattern={REGEXP_ONLY_DIGITS}
          inputMode='numeric'
          autoComplete='one-time-code'
          value={code}
          onChange={setCode}
          onComplete={(value: string) => void verify(value)}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? 'email-code-error' : undefined}
        >
          <InputOTPGroup className='gap-2'>
            {Array.from({ length: LENGTH }, (_, n) => (
              <InputOTPSlot
                key={n}
                index={n}
                aria-invalid={Boolean(error)}
                className='h-14 w-12 rounded-lg border border-input bg-card font-inter text-2xl font-bold tabular-nums first:rounded-l-lg last:rounded-r-lg max-[359px]:w-10'
              />
            ))}
          </InputOTPGroup>
        </InputOTP>
        {error && (
          <p
            id='email-code-error'
            role='alert'
            className='text-sm font-semibold text-destructive'
          >
            {error}
          </p>
        )}
      </div>
      <Button
        type='submit'
        size='lg'
        className='w-full'
        disabled={code.length < LENGTH}
        busy={busy === 'verify'}
      >
        {busy === 'verify'
          ? t('Checking...', 'Dey check...')
          : t('Confirm email', 'Confirm email')}
      </Button>
      <div className='flex flex-wrap gap-2'>
        <Button
          type='button'
          variant='outline'
          className='flex-1 px-3'
          disabled={wait > 0}
          busy={busy === 'resend'}
          onClick={() => void resend()}
        >
          {wait > 0
            ? t(`New code in ${wait}s`, `New code for ${wait}s`)
            : t('Send a new code', 'Send new code')}
        </Button>
        <Button
          type='button'
          variant='ghost'
          className='flex-1 px-3'
          onClick={onChangeEmail}
        >
          {t('Use another email', 'Use another email')}
        </Button>
      </div>
    </form>
  )
}
