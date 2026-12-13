import { useMutation } from '@tanstack/react-query'
import { Clock, Eye, XCircle } from 'lucide-react'
import { toast } from 'sonner'
import { useAuthStore } from '@/stores/auth-store'
import { getMe, requestObserverAccess } from '@/lib/api'
import { plainError } from '@/lib/plain-error'
import { useLanguage } from '@/context/language-provider'
import { useSession } from '@/hooks/use-session'
import { Button } from '@/components/ui/button'

/** A voter asks here to be an observer, then sees the team's answer. */
export function ObserverAccess() {
  const { t } = useLanguage()
  const { demo, user, role, token } = useSession()
  const { setAuth } = useAuthStore()
  const status = user?.observer_status ?? 'none'

  const ask = useMutation({
    mutationFn: () => requestObserverAccess(token),
    onSuccess: (fresh) => setAuth(fresh, token),
  })
  const check = useMutation({
    mutationFn: () => getMe(token),
    onSuccess: (fresh) => {
      setAuth(fresh, token)
      if (fresh.role === 'observer') {
        toast.success(t('You are now an observer.', 'You don turn observer.'))
      } else if (fresh.observer_status === 'pending') {
        toast.info(t('The team has not answered yet.', 'Team never answer.'))
      }
    },
  })

  if (demo || role !== 'voter') return null
  const error = ask.error ?? check.error
  const look = {
    none: {
      icon: Eye,
      title: t('Do you want to be an observer?', 'You wan be observer?'),
      text: t(
        'Use this same account. The PollSentry team must approve you first.',
        'Use this same account. PollSentry team must approve you first.'
      ),
    },
    pending: {
      icon: Clock,
      title: t('Waiting for the team', 'Dey wait for team'),
      text: t(
        'You asked to be an observer. For now you can report like any voter.',
        'You don ask to be observer. For now you fit report like any voter.'
      ),
    },
    declined: {
      icon: XCircle,
      title: t('The team did not approve you', 'Team no approve you'),
      text: t(
        'You cannot confirm reports. You can still send your own.',
        'You no fit confirm report. You still fit send your own.'
      ),
    },
    approved: null,
  }[status]
  if (!look) return null

  return (
    <section
      data-testid='observer-access'
      data-status={status}
      className='space-y-3 rounded-3xl border glass bg-card p-4'
    >
      <div className='flex gap-3'>
        <look.icon aria-hidden className='size-7 shrink-0 text-brand' />
        <div>
          <h2 className='font-bold'>{look.title}</h2>
          <p className='text-muted-foreground'>{look.text}</p>
        </div>
      </div>
      {error && (
        <p role='alert' className='font-medium text-destructive'>
          {plainError(error, t)}
        </p>
      )}
      {status === 'none' && (
        <Button
          variant='outline'
          className='w-full'
          disabled={ask.isPending}
          onClick={() => ask.mutate()}
        >
          {t('Ask to be an observer', 'Ask to be observer')}
        </Button>
      )}
      {status === 'pending' && (
        <Button
          variant='outline'
          className='w-full'
          disabled={check.isPending}
          onClick={() => check.mutate()}
        >
          {t('Check for an answer', 'Check if dem don answer')}
        </Button>
      )}
    </section>
  )
}
