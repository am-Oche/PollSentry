import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Check, Eye, LogIn, UserPlus, Vote } from 'lucide-react'
import { toast } from 'sonner'
import { useAuthStore } from '@/stores/auth-store'
import { getPollingUnits, login, signup, type AuthResponse } from '@/lib/api'
import { plainError } from '@/lib/plain-error'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/context/language-provider'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { PasswordInput } from '@/components/password-input'

interface FormProps {
  onDone: () => void
}

/** Runs a real login or sign up. Success only ever comes from the server. */
function useAuthSubmit(onDone: () => void) {
  const { setAuth } = useAuthStore()
  const { t } = useLanguage()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function run(call: () => Promise<AuthResponse>) {
    setLoading(true)
    setError('')
    try {
      const { user, access_token } = await call()
      setAuth(user, access_token)
      const name = user.full_name || user.email
      toast.success(t(`Welcome, ${name}.`, `Welcome, ${name}.`))
      if (user.observer_status === 'pending') {
        toast.info(
          t(
            'We told the team you want to be an observer. You can report now.',
            'We don tell team say you wan be observer. You fit report now.'
          )
        )
      }
      onDone()
    } catch (err) {
      setError(plainError(err, t))
    } finally {
      setLoading(false)
    }
  }
  return { loading, error, run }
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

export function SignInForm({ onDone }: FormProps) {
  const { t } = useLanguage()
  const { loading, error, run } = useAuthSubmit(onDone)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  return (
    <form
      className='space-y-4'
      onSubmit={(e) => {
        e.preventDefault()
        void run(() => login({ email: email.trim(), password }))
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
      <Button type='submit' size='lg' className='w-full' busy={loading}>
        <LogIn />
        {loading ? t('Signing in...', 'Dey login...') : t('Sign in', 'Login')}
      </Button>
    </form>
  )
}

const NO_UNIT = 'none'
/** Same rule as the server */
const MIN_PASSWORD = 8

export function SignUpForm({ onDone }: FormProps) {
  const { t } = useLanguage()
  const { loading, error, run } = useAuthSubmit(onDone)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<'voter' | 'observer'>('voter')
  const [unit, setUnit] = useState(NO_UNIT)

  const unitsQuery = useQuery({
    queryKey: ['polling-units', 'signup'],
    queryFn: () => getPollingUnits({ limit: 50 }),
  })
  const units = unitsQuery.data?.items ?? []
  const chosenUnit = units.find((pu) => pu.code === unit)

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
        'I check reports from other people',
        'I go check report from other people'
      ),
    },
  ]

  return (
    <form
      className='space-y-4'
      onSubmit={(e) => {
        e.preventDefault()
        void run(() =>
          signup({
            full_name: name.trim(),
            email: email.trim(),
            password,
            role,
            polling_unit_code: unit === NO_UNIT ? null : unit,
          })
        )
      }}
    >
      <fieldset>
        <legend className='mb-2 text-sm font-semibold'>
          {t('Who are you?', 'Who you be?')}
        </legend>
        <div className='grid grid-cols-2 gap-2'>
          {roles.map((item) => (
            <label
              key={item.value}
              data-testid={`signup-role-${item.value}`}
              className={cn(
                'flex cursor-pointer flex-col gap-1 rounded-lg border p-3 has-focus-visible:ring-[3px] has-focus-visible:ring-ring',
                role === item.value
                  ? 'border-primary bg-secondary shadow-[inset_0_0_0_1px_var(--primary)]'
                  : 'border-input hover:bg-accent'
              )}
            >
              <span className='flex items-center justify-between'>
                <item.icon aria-hidden className='size-5 text-brand' />
                <input
                  type='radio'
                  name='signup-role'
                  value={item.value}
                  checked={role === item.value}
                  onChange={() => setRole(item.value)}
                  className='size-5 accent-primary outline-none'
                />
              </span>
              <span className='font-semibold'>{item.title}</span>
              <span className='text-sm text-muted-foreground'>{item.text}</span>
            </label>
          ))}
        </div>
        {role === 'observer' && (
          <p
            data-testid='observer-approval-note'
            className='mt-2 rounded-lg bg-plum-soft p-3 text-sm text-plum-text'
          >
            {t(
              'The PollSentry team must approve you first. Until then you can report like a voter. Use one account only.',
              'PollSentry team must approve you first. Before then you fit report like voter. Use only one account.'
            )}
          </p>
        )}
      </fieldset>

      <div className='space-y-2'>
        <Label htmlFor='signup-name'>{t('Your name', 'Your name')}</Label>
        <Input
          id='signup-name'
          required
          minLength={2}
          maxLength={80}
          autoComplete='name'
          aria-describedby='signup-name-note'
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <p id='signup-name-note' className='text-sm text-muted-foreground'>
          {t(
            'Only you see it. It is never on a report.',
            'Na only you go see am. E no dey ever show for report.'
          )}
        </p>
      </div>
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
      {units.length > 0 && (
        <div className='space-y-2'>
          <Label htmlFor='signup-unit'>
            {t(
              'Your polling unit (you can skip this)',
              'Your polling unit (you fit skip this one)'
            )}
          </Label>
          <Select value={unit} onValueChange={setUnit}>
            <SelectTrigger id='signup-unit' className='w-full min-w-0'>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NO_UNIT}>
                {t('Skip for now', 'Skip for now')}
              </SelectItem>
              {units.map((pu) => (
                <SelectItem key={pu.id} value={pu.code}>
                  {pu.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {chosenUnit && (
            <div
              data-testid='signup-unit-card'
              className='ps-fade rounded-lg bg-secondary p-3 text-sm'
            >
              <p className='font-semibold'>
                {t('Is this your polling unit?', 'This na your polling unit?')}
              </p>
              <p>
                {chosenUnit.name}, {chosenUnit.lga}, {chosenUnit.state}
              </p>
              <p className='tabular-nums'>{chosenUnit.code}</p>
              <p className='mt-1'>
                {t(
                  'You can only vote at your assigned unit. PollSentry will never send you to another one.',
                  'Na only your assigned unit you fit vote. PollSentry no go ever send you go another one.'
                )}
              </p>
            </div>
          )}
        </div>
      )}
      <FormError>{error}</FormError>
      <Button type='submit' size='lg' className='w-full' busy={loading}>
        <UserPlus />
        {loading
          ? t('Creating account...', 'Dey open account...')
          : t('Create account', 'Open account')}
      </Button>
    </form>
  )
}
