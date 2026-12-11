import { useState } from 'react'
import { toast } from 'sonner'
import { ApiError, login, signup, type Role } from '@/lib/api'
import { useAuthStore } from '@/stores/auth-store'
import { useLanguage } from '@/context/language-provider'
import { PasswordInput } from '@/components/password-input'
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

export function AuthDialog({ open, onOpenChange }: AuthDialogProps) {
  const { setAuth } = useAuthStore()
  const { t } = useLanguage()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<Role>('voter')
  const [pollingUnitCode, setPollingUnitCode] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    try {
      const res = await login({ email, password })
      setAuth(res.user, res.access_token)
      toast.success(
        t(
          `Signed in as ${res.user.email} (${res.user.role})`,
          `You don enter as ${res.user.email} (${res.user.role})`
        )
      )
      onOpenChange(false)
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Could not reach backend API'
      toast.error(msg)
    } finally {
      setLoading(false)
    }
  }

  async function handleSignup(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    try {
      const res = await signup({
        email,
        password,
        role,
        polling_unit_code: pollingUnitCode.trim() || null,
      })
      setAuth(res.user, res.access_token)
      toast.success(
        t(
          `Account created (${res.user.role})`,
          `Account don ready (${res.user.role})`
        )
      )
      onOpenChange(false)
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Could not reach backend API'
      toast.error(msg)
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='sm:max-w-md'>
        <DialogHeader>
          <DialogTitle>{t('Sign in to PollSentry', 'Enter PollSentry')}</DialogTitle>
          <DialogDescription>
            {t(
              'Voters and observers can report. Only a different observer can confirm or reject.',
              'Voters and observers fit report. Only another observer fit confirm or reject.'
            )}
          </DialogDescription>
        </DialogHeader>

        <Tabs defaultValue='login'>
          <TabsList className='grid w-full grid-cols-2'>
            <TabsTrigger value='login'>{t('Sign in', 'Login')}</TabsTrigger>
            <TabsTrigger value='signup'>{t('Sign up', 'Register')}</TabsTrigger>
          </TabsList>

          <TabsContent value='login'>
            <form onSubmit={handleLogin} className='space-y-4 pt-2'>
              <div className='space-y-1.5'>
                <Label htmlFor='dialog-login-email'>Email</Label>
                <Input
                  id='dialog-login-email'
                  type='email'
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder='you@example.com'
                  className='h-11'
                />
              </div>
              <div className='space-y-1.5'>
                <Label htmlFor='dialog-login-password'>Password</Label>
                <PasswordInput
                  id='dialog-login-password'
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className='h-11'
                />
              </div>
              <Button type='submit' size='lg' className='h-12 w-full' disabled={loading}>
                {loading ? t('Signing in...', 'Dey enter...') : t('Sign in', 'Enter')}
              </Button>
            </form>
          </TabsContent>

          <TabsContent value='signup'>
            <form onSubmit={handleSignup} className='space-y-4 pt-2'>
              <div className='space-y-1.5'>
                <Label htmlFor='dialog-signup-email'>Email</Label>
                <Input
                  id='dialog-signup-email'
                  type='email'
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder='you@example.com'
                  className='h-11'
                />
              </div>
              <div className='space-y-1.5'>
                <Label htmlFor='dialog-signup-password'>
                  Password (at least 8 characters)
                </Label>
                <PasswordInput
                  id='dialog-signup-password'
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className='h-11'
                />
              </div>
              <div className='space-y-1.5'>
                <Label htmlFor='dialog-signup-role'>Role</Label>
                <Select value={role} onValueChange={(v) => setRole(v as Role)}>
                  <SelectTrigger id='dialog-signup-role' className='h-11'>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value='voter'>Voter</SelectItem>
                    <SelectItem value='observer'>Observer</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className='space-y-1.5'>
                <Label htmlFor='dialog-signup-pu'>
                  Polling Unit Code (optional)
                </Label>
                <Input
                  id='dialog-signup-pu'
                  value={pollingUnitCode}
                  onChange={(e) => setPollingUnitCode(e.target.value)}
                  placeholder='FCT/AMAC/01/001'
                  className='h-11'
                />
              </div>
              <Button type='submit' size='lg' className='h-12 w-full' disabled={loading}>
                {loading
                  ? t('Creating account...', 'Dey create...')
                  : t('Create Account', 'Create Account')}
              </Button>
            </form>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  )
}
