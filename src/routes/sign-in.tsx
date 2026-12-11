import { useState } from 'react'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { ArrowLeft, LogIn, ShieldCheck } from 'lucide-react'
import { toast } from 'sonner'
import { ApiError, login } from '@/lib/api'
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

export const Route = createFileRoute('/sign-in')({
  component: SignInScreen,
})

function SignInScreen() {
  const navigate = useNavigate()
  const { setAuth } = useAuthStore()
  const { lang, setLang, t } = useLanguage()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    try {
      const res = await login({ email: email.trim(), password })
      setAuth(res.user, res.access_token)
      toast.success(
        t(
          `Signed in as ${res.user.email} (${res.user.role})`,
          `You don login as ${res.user.email} (${res.user.role})`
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
              {t('Sign in', 'Login')}
            </CardTitle>
            <CardDescription>
              {t(
                'Enter your email and password to report or confirm polling unit issues.',
                'Put your email and password so you fit report or confirm polling unit wahala.'
              )}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className='space-y-4'>
              <div className='space-y-2'>
                <Label htmlFor='signin-email'>{t('Email', 'Email')}</Label>
                <Input
                  id='signin-email'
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
                <Label htmlFor='signin-password'>
                  {t('Password', 'Password')}
                </Label>
                <PasswordInput
                  id='signin-password'
                  required
                  autoComplete='current-password'
                  placeholder='********'
                  className='h-11'
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>

              <Button
                type='submit'
                size='lg'
                className='h-12 w-full text-base font-semibold'
                disabled={loading}
              >
                <LogIn className='size-4' />
                {loading
                  ? t('Signing in...', 'Dey login...')
                  : t('Sign in', 'Login')}
              </Button>
            </form>
          </CardContent>
          <CardFooter className='flex flex-col items-start gap-2 text-sm text-muted-foreground'>
            <p>
              {t("Don't have an account?", 'You never get account?')}{' '}
              <Link
                to='/sign-up'
                className='font-medium text-foreground underline underline-offset-4 hover:text-primary'
              >
                {t('Create an account', 'Open account')}
              </Link>
            </p>
            <p className='text-xs'>
              {t(
                'Public Threat Map and Alerts can be viewed without signing in.',
                'Anybody fit check Threat Map and Public Alerts without login.'
              )}
            </p>
          </CardFooter>
        </Card>
      </div>
    </div>
  )
}
