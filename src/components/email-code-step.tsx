import { useEffect, useState } from 'react'
import { REGEXP_ONLY_DIGITS } from 'input-otp'
import { plainError } from '@/lib/plain-error'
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
  /** After the tick: go on to the polling unit */
  onDone: () => void
}

/**
 * "Enter your code" after signing up. NOT USED YET: the server makes an account
 * without a code today, and has no address to check or resend one. See QUESTIONS.md.
 */
export function EmailCodeStep({
  email,
  onVerify,
  onResend,
  onChangeEmail,
  onDone,
}: EmailCodeStepProps) {
  const { t } = useLanguage()
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState<'verify' | 'resend'>()
  const [done, setDone] = useState(false)
  const [wait, setWait] = useState(WAIT_SECONDS)

  useEffect(() => {
    if (!wait) return
    const timer = setTimeout(() => setWait(wait - 1), 1000)
    return () => clearTimeout(timer)
  }, [wait])

  function explain(err: unknown) {
    const { code: reason } = (err ?? {}) as { code?: string }
    if (reason === 'INVALID_CODE') {
      return t(
        'That code is wrong. Check it and try again.',
        'That code no correct. Check am, try again.'
      )
    }
    if (reason === 'CODE_EXPIRED') {
      return t(
        'That code is too old. Ask for a new one.',
        'That code don old. Ask for new one.'
      )
    }
    return plainError(err, t)
  }

  async function verify(value: string) {
    if (busy || value.length < LENGTH) return
    setBusy('verify')
    setError('')
    try {
      await onVerify(value)
      setDone(true)
    } catch (err) {
      setError(explain(err))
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
      setWait(WAIT_SECONDS)
    } catch (err) {
      setError(explain(err))
    } finally {
      setBusy(undefined)
    }
  }

  if (done) {
    return (
      <div data-testid='code-done' className='ps-page space-y-4'>
        <p role='status' className='flex items-center gap-3 text-lg font-bold'>
          <StageMark state='done' />
          {t('Email confirmed', 'Email don confirm')}
        </p>
        <Button type='button' size='lg' className='w-full' onClick={onDone}>
          {t('Choose my polling unit', 'Choose my polling unit')}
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
      <div>
        <h2 className='text-lg font-bold'>
          {t('Enter your code', 'Put your code')}
        </h2>
        <p className='mt-1'>
          {t('We sent 6 numbers to', 'We send 6 numbers go')}{' '}
          <strong className='break-all'>{email}</strong>
        </p>
      </div>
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
                className='h-13 w-11 rounded-lg border bg-card text-lg font-semibold tabular-nums first:rounded-l-lg last:rounded-r-lg max-[359px]:w-10'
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
