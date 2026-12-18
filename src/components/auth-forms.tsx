import { useState } from 'react'
import { Check, Eye, LogIn, Vote } from 'lucide-react'
import { toast } from 'sonner'
import { useAuthStore } from '@/stores/auth-store'
import { useDemoStore } from '@/stores/demo-store'
import { useMyUnitStore } from '@/stores/my-unit-store'
import {
  login,
  sendEmailCode,
  signup,
  verifyEmailCode,
  type AuthResponse,
} from '@/lib/api'
import { pendingEmail } from '@/lib/pending-email'
import { plainError } from '@/lib/plain-error'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/context/language-provider'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { EmailCodeStep } from '@/components/email-code-step'
import { PasswordInput } from '@/components/password-input'

/** An account the server made or opened, and whether the code email went out */
export interface OpenedAccount {
  email: string
  session: AuthResponse
  notSent?: unknown
}

function enter({ user, access_token }: AuthResponse) {
  // A real login always leaves sample data behind
  useDemoStore.getState().setEnabled(false)
  useAuthStore.getState().setAuth(user, access_token)
  // The account knows its polling unit, so an older one on this phone is not used
  if (user.polling_unit_code) useMyUnitStore.getState().choose(false, null)
}

async function withCode(
  email: string,
  session: AuthResponse
): Promise<OpenedAccount> {
  pendingEmail.set(email)
  try {
    await sendEmailCode(email)
    return { email, session }
  } catch (notSent) {
    return { email, session, notSent }
  }
}

/** The 6 numbers. The person is signed in only after the server accepts them. */
export function ConfirmEmail({
  account: { email, session, notSent },
  onDone,
  onChangeEmail,
}: {
  account: OpenedAccount
  onDone: () => void
  onChangeEmail: () => void
}) {
  const [confirmed, setConfirmed] = useState<AuthResponse>()
  return (
    <EmailCodeStep
      email={email}
      notSent={notSent}
      onVerify={async (code) => {
        setConfirmed(await verifyEmailCode(email, code))
        pendingEmail.clear()
      }}
      onResend={() => sendEmailCode(email)}
      onChangeEmail={onChangeEmail}
      onLater={() => {
        enter(session)
        onDone()
      }}
      onDone={() => {
        enter(confirmed ?? session)
        onDone()
      }}
    />
  )
}

function FormError({ children }: { children: string }) {
  if (!children) return null
  return (
    <p
      role='alert'
      data-testid='auth-error'
      className='border-s-4 border-destructive ps-3 text-sm font-semibold text-destructive'
    >
      {children}
    </p>
  )
}

export function SignInForm({ onDone }: { onDone: () => void }) {
  const { t } = useLanguage()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [unconfirmed, setUnconfirmed] = useState<OpenedAccount>()

  async function submit() {
    setBusy(true)
    setError('')
    try {
      const session = await login({ email: email.trim(), password })
      if (pendingEmail.is(email)) {
        setUnconfirmed(await withCode(email.trim(), session))
        return
      }
      enter(session)
      const name = session.user.full_name || session.user.email
      toast.success(t(`Welcome, ${name}.`, `Welcome, ${name}.`))
      onDone()
    } catch (err) {
      setError(plainError(err, t))
    } finally {
      setBusy(false)
    }
  }

  if (unconfirmed) {
    return (
      <div className='ps-forward space-y-4'>
        <p
          role='status'
          data-testid='email-unconfirmed'
          className='rounded-lg bg-amber-soft p-3 font-semibold'
        >
          {t(
            'Your email is not confirmed yet. Enter the code to finish.',
            'Your email never confirm. Put the code to finish.'
          )}
        </p>
        <ConfirmEmail
          account={unconfirmed}
          onDone={onDone}
          onChangeEmail={() => setUnconfirmed(undefined)}
        />
      </div>
    )
  }

  return (
    <form
      className='space-y-4'
      onSubmit={(e) => {
        e.preventDefault()
        void submit()
      }}
    >
      <div className='space-y-2'>
        <Label htmlFor='signin-email'>{t('Email', 'Email')}</Label>
        <Input
          id='signin-email'
          type='email'
          required
          autoComplete='email'
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </div>
      <div className='space-y-2'>
        <Label htmlFor='signin-password'>{t('Password', 'Password')}</Label>
        <PasswordInput
          id='signin-password'
          required
          autoComplete='current-password'
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </div>
      <FormError>{error}</FormError>
      <Button type='submit' size='lg' className='w-full' busy={busy}>
        <LogIn />
        {busy ? t('Signing in...', 'Dey login...') : t('Sign in', 'Login')}
      </Button>
    </form>
  )
}

export type NewRole = 'voter' | 'observer'

/** Voter or observer. Nobody can choose to be on the team. */
export function RoleChoice({
  role,
  onRole,
}: {
  role: NewRole
  onRole: (role: NewRole) => void
}) {
  const { t } = useLanguage()
  const roles = [
    {
      value: 'voter' as const,
      icon: Vote,
      title: t('Voter', 'Voter'),
      text: t('I report what I see', 'I go report wetin I see'),
    },
    {
      value: 'observer' as const,
      icon: Eye,
      title: t('Observer', 'Observer'),
      text: t(
        'My organisation accredited me. I check reports from other people.',
        'My organisation don accredit me. I go check report from other people.'
      ),
    },
  ]
  return (
    <fieldset>
      <legend className='mb-2 font-semibold'>
        {t('Who are you?', 'Who you be?')}
      </legend>
      <div className='divide-y rounded-xl border bg-card'>
        {roles.map((item) => (
          <label
            key={item.value}
            data-testid={`signup-role-${item.value}`}
            className='flex cursor-pointer items-start gap-3 p-4 transition-colors first:rounded-t-xl last:rounded-b-xl has-checked:bg-secondary has-focus-visible:ring-[3px] has-focus-visible:ring-ring'
          >
            <item.icon
              aria-hidden
              className={cn(
                'mt-0.5 size-6 shrink-0',
                item.value === 'observer' ? 'text-plum-text' : 'text-brand'
              )}
            />
            <span className='min-w-0 flex-1'>
              <span className='block font-semibold'>{item.title}</span>
              <span className='block text-sm text-muted-foreground'>
                {item.text}
              </span>
            </span>
            <input
              type='radio'
              name='signup-role'
              value={item.value}
              checked={role === item.value}
              onChange={() => onRole(item.value)}
              className='mt-0.5 size-5 accent-primary outline-none'
            />
          </label>
        ))}
      </div>
      {role === 'observer' && (
        <p
          data-testid='observer-approval-note'
          className='ps-fade mt-2 rounded-lg bg-plum-soft p-3 text-sm text-plum-text'
        >
          {t(
            'The PollSentry team must approve you first. Until then you can report like a voter. Use one account only.',
            'PollSentry team must approve you first. Before then you fit report like voter. Use only one account.'
          )}
        </p>
      )}
    </fieldset>
  )
}

/** Same rule as the server */
const MIN_PASSWORD = 8

/** Email and password. The code email goes out in the same tap. */
export function AccountForm({
  role,
  onOpened,
}: {
  role: NewRole
  onOpened: (account: OpenedAccount) => void
}) {
  const { t } = useLanguage()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit() {
    setBusy(true)
    setError('')
    try {
      const address = email.trim()
      const session = await signup({
        email: address,
        password,
        role,
        // Asked right after the code, with a clear yes or no
        polling_unit_code: null,
      })
      onOpened(await withCode(address, session))
    } catch (err) {
      setError(plainError(err, t))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form
      className='space-y-4'
      onSubmit={(e) => {
        e.preventDefault()
        void submit()
      }}
    >
      <div className='space-y-2'>
        <Label htmlFor='signup-email'>{t('Email', 'Email')}</Label>
        <Input
          id='signup-email'
          type='email'
          required
          autoComplete='email'
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </div>
      <div className='space-y-2'>
        <Label htmlFor='signup-password'>{t('Password', 'Password')}</Label>
        <PasswordInput
          id='signup-password'
          required
          minLength={MIN_PASSWORD}
          autoComplete='new-password'
          aria-describedby='signup-password-note'
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <p
          id='signup-password-note'
          data-testid='password-note'
          data-ok={password.length >= MIN_PASSWORD}
          className={cn(
            'flex items-center gap-1.5 text-sm',
            password.length >= MIN_PASSWORD
              ? 'font-semibold text-brand'
              : 'text-muted-foreground'
          )}
        >
          {password.length >= MIN_PASSWORD && (
            <Check aria-hidden className='size-4' />
          )}
          {password.length >= MIN_PASSWORD
            ? t('Long enough', 'E long reach')
            : password
              ? t(
                  `${MIN_PASSWORD - password.length} more to go`,
                  `E remain ${MIN_PASSWORD - password.length}`
                )
              : t(
                  '8 or more letters or numbers',
                  '8 or more letters or numbers'
                )}
        </p>
      </div>
      <p className='text-sm text-muted-foreground'>
        {t(
          'We send 6 numbers to your email. Voters never see your email.',
          'We go send 6 numbers to your email. Voters no dey ever see your email.'
        )}
      </p>
      <FormError>{error}</FormError>
      <Button type='submit' size='lg' className='w-full' busy={busy}>
        {busy
          ? t('Creating account...', 'Dey open account...')
          : t('Create account', 'Open account')}
      </Button>
    </form>
  )
}
