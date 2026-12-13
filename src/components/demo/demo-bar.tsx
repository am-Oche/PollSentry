import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { ROLE_WORDS } from '@/data/labels'
import { FlaskConical, RotateCcw, X } from 'lucide-react'
import { toast } from 'sonner'
import { useDemoStore } from '@/stores/demo-store'
import type { Role } from '@/lib/api'
import { plainError } from '@/lib/plain-error'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/context/language-provider'
import { useDemoControls } from '@/hooks/use-demo-controls'

const ROLE_HOME = {
  voter: '/home',
  observer: '/confirm',
  admin: '/admin',
} as const

const SMALL_BUTTON =
  'inline-flex min-h-12 min-w-12 items-center justify-center gap-1.5 rounded-full px-2 text-sm font-semibold outline-none hover:bg-black/10 focus-visible:ring-[3px] focus-visible:ring-black disabled:opacity-60'

/** Always says "sample data" and which person you are pretending to be */
export function DemoBar() {
  const { t } = useLanguage()
  const { role, setRole, tour } = useDemoStore()
  const { reset, leave } = useDemoControls()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [resetting, setResetting] = useState(false)

  async function handleReset() {
    setResetting(true)
    try {
      await reset()
      toast.success(t('Demo is clean again.', 'Demo don clean again.'))
    } catch (err) {
      toast.error(plainError(err, t))
    } finally {
      setResetting(false)
    }
  }

  function become(next: Role) {
    setRole(next)
    void queryClient.invalidateQueries()
    void navigate({ to: ROLE_HOME[next] })
  }

  return (
    <div
      data-testid='demo-mode-banner'
      className='rounded-3xl border border-white/60 bg-sun text-black shadow-lg'
    >
      <div className='flex flex-wrap items-center justify-between gap-x-2 px-4'>
        <p
          role='status'
          className='flex items-center gap-1.5 text-sm font-medium whitespace-nowrap'
        >
          <FlaskConical
            aria-hidden
            className={cn('size-5 shrink-0', tour.open && 'max-sm:hidden')}
          />
          <span>
            <strong>DEMO</strong> · {t('Sample data', 'Sample data')}
          </span>
        </p>
        {tour.open && (
          <span
            data-testid='demo-role-now'
            className='rounded-full bg-black px-3 py-1 text-sm font-semibold whitespace-nowrap text-white sm:hidden'
          >
            {role === 'admin'
              ? 'Admin'
              : t(ROLE_WORDS[role].en, ROLE_WORDS[role].pcm)}
          </span>
        )}
        <div className='flex items-center'>
          <button
            type='button'
            data-testid='reset-demo-button'
            disabled={resetting}
            onClick={handleReset}
            className={cn(SMALL_BUTTON, tour.open && 'max-sm:hidden')}
          >
            <RotateCcw aria-hidden className='size-4' />
            {t('Reset', 'Reset')}
          </button>
          <button
            type='button'
            data-testid='demo-mode-toggle'
            onClick={leave}
            className={SMALL_BUTTON}
          >
            <X aria-hidden className='size-4' />
            {t('Leave', 'Comot')}
          </button>
        </div>
        <div
          role='group'
          aria-label={t('You are now', 'Who you be now')}
          className={cn(
            'flex w-full items-center gap-1 pb-2 sm:w-auto sm:pb-0',
            // The guide needs the room on a phone. Hide it to change person.
            tour.open && 'max-sm:hidden'
          )}
        >
          <span className='me-1 text-sm font-semibold'>
            {t('You are:', 'You be:')}
          </span>
          {(['voter', 'observer', 'admin'] as const).map((item) => (
            <button
              key={item}
              type='button'
              data-testid={`demo-role-${item}`}
              aria-pressed={role === item}
              onClick={() => become(item)}
              className={cn(
                'min-h-12 flex-1 rounded-full px-3 text-sm font-semibold whitespace-nowrap outline-none focus-visible:ring-[3px] focus-visible:ring-black',
                role === item ? 'bg-black text-white' : 'hover:bg-black/10'
              )}
            >
              {item === 'admin'
                ? 'Admin'
                : t(ROLE_WORDS[item].en, ROLE_WORDS[item].pcm)}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
