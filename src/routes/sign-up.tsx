import { useState } from 'react'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { ArrowLeft, ShieldCheck, UserPlus } from 'lucide-react'
import { toast } from 'sonner'
import { ApiError, signup, type Role } from '@/lib/api'
import { useAuthStore } from '@/stores/auth-store'
import { useLanguage } from '@/context/language-provider'
import { PasswordInput } from '@/components/password-input'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

export const Route = createFileRoute('/sign-up')({
  component: SignUpScreen,
})

function SignUpScreen() {
  const navigate = useNavigate()
  const { setAuth } = useAuthStore()
  const { lang, setLang, t } = useLanguage()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<Role>('voter')
  const [pollingUnitCode, setPollingUnitCode] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    try {
      const res = await signup({
        email: email.trim(),
        password,
        role,
        polling_unit_code: pollingUnitCode.trim() || undefined,
      })
      setAuth(res.user, res.access_token)
      toast.success(
        t(
          `Account created (${res.user.role})`,
          `Account don ready (${res.user.role})`
        )
      )
      await navigate({ to: '/' })
    } catch (err) {
      const msg =
        err instanceof ApiError ? err.message : 'Could not reach backend API'
      toast.error(msg)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className='container grid min-h-svh max-w-none items-center justify-center px-4 py-8'>
      <div className='mx-auto flex w-full flex-col justify-center space-y-4 sm:w-[440px]'>
        <div className='flex items-center justify-between'>
          <Link
            to='/'
            className='inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground'
          >
            <ArrowLeft className='size-4' />
            {t('Back to PollSentry', 'Go back home')}
          </Link>
          <div className='inline-flex items-center rounded-md border bg-muted p-0.5'>
            <Button
              type='button'
              size='sm'
              variant={lang === 'en' ? 'default' : 'ghost'}
              className='h-7 px-2 text-xs'
              onClick={() => setLang('en')}
            >
              EN
            </Button>
            <Button
              type='button'
              size='sm'
              variant={lang === 'pcm' ? 'default' : 'ghost'}
              className='h-7 px-2 text-xs'
              onClick={() => setLang('pcm')}
            >
              Pidgin
            </Button>
          </div>
        </div>

        <div className='flex items-center justify-center gap-2'>
          <div className='flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground'>
            <ShieldCheck className='size-5' />
          </div>
          <h1 className='text-xl font-semibold tracking-tight'>PollSentry</h1>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className='text-xl tracking-tight'>
              {t('Create an account', 'Open account')}
            </CardTitle>
            <CardDescription>
              {t(
                'Choose your role. Observers confirm reports from other people before public alerts go out.',
                'Pick your role. Observer go check person report before calm alert go out.'
              )}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className='space-y-4'>
              <div className='space-y-2'>
                <Label htmlFor='signup-email'>{t('Email', 'Email')}</Label>
                <Input
                  id='signup-email'
                  type='email'
                  required
                  autoComplete='email'
                  placeholder='name@example.com'
                  className='h-11'
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              <div className='space-y-2'>
                <Label htmlFor='signup-password'>
                  {t('Password (min 8 chars)', 'Password (at least 8 letters)')}
                </Label>
                <PasswordInput
                  id='signup-password'
                  required
                  minLength={8}
                  autoComplete='new-password'
                  placeholder='At least 8 characters'
                  className='h-11'
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>

              <div className='space-y-2'>
                <Label htmlFor='signup-role'>{t('Role', 'Role')}</Label>
                <Select
                  value={role}
                  onValueChange={(v) => setRole(v as Role)}
                >
                  <SelectTrigger id='signup-role' className='h-11 w-full'>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value='voter'>
                      {t('Voter (report issues)', 'Voter (fit report wahala)')}
                    </SelectItem>
                    <SelectItem value='observer'>
                      {t(
                        'Observer (confirm reports & send alerts)',
                        'Observer (confirm report & send alert)'
                      )}
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className='space-y-2'>
                <Label htmlFor='signup-pu'>
                  {t(
                    'Polling unit code (optional)',
                    'Polling unit code (optional)'
                  )}
                </Label>
                <Input
                  id='signup-pu'
                  placeholder='e.g. FCT/AMAC/WUSE/001'
                  className='h-11'
                  value={pollingUnitCode}
                  onChange={(e) => setPollingUnitCode(e.target.value)}
                />
              </div>

              <Button
                type='submit'
                size='lg'
                className='h-12 w-full text-base font-semibold'
                disabled={loading}
              >
                <UserPlus className='size-4' />
                {loading
                  ? t('Creating account...', 'Dey open account...')
                  : t('Create Account', 'Open Account')}
              </Button>
            </form>
          </CardContent>
          <CardFooter className='text-sm text-muted-foreground'>
            {t('Already have an account?', 'You already get account?')}{' '}
            <Link
              to='/sign-in'
              className='ms-1 font-medium text-foreground underline underline-offset-4 hover:text-primary'
            >
              {t('Sign in', 'Login')}
            </Link>
          </CardFooter>
        </Card>
      </div>
    </div>
  )
}
