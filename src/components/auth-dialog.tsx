import { useState } from 'react'
import { toast } from 'sonner'
import { ApiError, login, signup, type Role } from '@/mocks/api'
import { useAuthStore } from '@/stores/auth-store'
import { useLanguage } from '@/context/language-provider'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'

interface AuthDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

const DEMO_ACCOUNTS = [
  {
    label: 'Voter (Wuse II)',
    email: 'voter@pollsentry.ng',
    role: 'voter',
  },
  {
    label: 'Observer 1',
    email: 'observer1@pollsentry.ng',
    role: 'observer',
  },
  {
    label: 'Observer 2',
    email: 'observer2@pollsentry.ng',
    role: 'observer',
  },
  {
    label: 'Admin (PollSentry)',
    email: 'admin@pollsentry.ng',
    role: 'admin',
  },
]

export function AuthDialog({ open, onOpenChange }: AuthDialogProps) {
  const { setAuth } = useAuthStore()
  const { t } = useLanguage()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<Role>('voter')
  const [loading, setLoading] = useState(false)

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    try {
      const res = await login({ email, password })
      setAuth(res.user, res.access_token)
      toast.success(
        t(`Signed in as ${res.user.email} (${res.user.role})`, `You don enter as ${res.user.email} (${res.user.role})`)
      )
      onOpenChange(false)
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Login failed'
      toast.error(msg)
    } finally {
      setLoading(false)
    }
  }

  async function handleSignup(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    try {
      const res = await signup({ email, password, role })
      setAuth(res.user, res.access_token)
      toast.success(
        t(`Account created (${res.user.role})`, `Account don ready (${res.user.role})`)
      )
      onOpenChange(false)
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Signup failed'
      toast.error(msg)
    } finally {
      setLoading(false)
    }
  }

  async function quickDemoLogin(demoEmail: string) {
    setLoading(true)
    try {
      const res = await login({ email: demoEmail, password: 'Password123!' })
      setAuth(res.user, res.access_token)
      toast.success(
        t(`Demo login: ${res.user.email} (${res.user.role})`, `Demo login: ${res.user.email} (${res.user.role})`)
      )
      onOpenChange(false)
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Demo login failed'
      toast.error(msg)
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='sm:max-w-md'>
        <DialogHeader>
          <DialogTitle>
            {t('Sign in to PollSentry', 'Enter PollSentry')}
          </DialogTitle>
          <DialogDescription>
            {t(
              'Voters and observers can report. Only a different observer can confirm.',
              'Voters and observers fit report. Only another observer fit confirm.'
            )}
          </DialogDescription>
        </DialogHeader>

        <div className='space-y-2 rounded-lg border bg-muted/40 p-3'>
          <p className='text-xs font-medium text-muted-foreground'>
            {t('Quick demo accounts (mock API):', 'Quick demo accounts (mock API):')}
          </p>
          <div className='grid grid-cols-2 gap-2'>
            {DEMO_ACCOUNTS.map((acc) => (
              <Button
                key={acc.email}
                type='button'
                variant='outline'
                size='sm'
                disabled={loading}
                onClick={() => quickDemoLogin(acc.email)}
                className='justify-start text-xs'
              >
                {acc.label}
              </Button>
            ))}
          </div>
        </div>

        <Tabs defaultValue='login'>
          <TabsList className='grid w-full grid-cols-2'>
            <TabsTrigger value='login'>{t('Login', 'Login')}</TabsTrigger>
            <TabsTrigger value='signup'>{t('Sign Up', 'Register')}</TabsTrigger>
          </TabsList>

          <TabsContent value='login'>
            <form onSubmit={handleLogin} className='space-y-3 pt-2'>
              <div className='space-y-1'>
                <Label htmlFor='login-email'>Email</Label>
                <Input
                  id='login-email'
                  type='email'
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder='observer1@pollsentry.ng'
                />
              </div>
              <div className='space-y-1'>
                <Label htmlFor='login-password'>Password</Label>
                <Input
                  id='login-password'
                  type='password'
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder='Password123!'
                />
              </div>
              <Button type='submit' className='w-full' disabled={loading}>
                {t('Sign in', 'Enter')}
              </Button>
            </form>
          </TabsContent>

          <TabsContent value='signup'>
            <form onSubmit={handleSignup} className='space-y-3 pt-2'>
              <div className='space-y-1'>
                <Label htmlFor='signup-email'>Email</Label>
                <Input
                  id='signup-email'
                  type='email'
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder='you@example.com'
                />
              </div>
              <div className='space-y-1'>
                <Label htmlFor='signup-password'>Password (min 8 chars)</Label>
                <Input
                  id='signup-password'
                  type='password'
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
              <div className='space-y-1'>
                <Label htmlFor='signup-role'>Role</Label>
                <Select
                  value={role}
                  onValueChange={(v) => setRole(v as Role)}
                >
                  <SelectTrigger id='signup-role'>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value='voter'>Voter</SelectItem>
                    <SelectItem value='observer'>Observer</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Button type='submit' className='w-full' disabled={loading}>
                {t('Create Account', 'Create Account')}
              </Button>
            </form>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  )
}
