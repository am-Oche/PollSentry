import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { TOUR_STEPS } from '@/data/demo-tour'
import { ROLE_WORDS } from '@/data/labels'
import { Check, ChevronDown, Footprints, RotateCcw, X } from 'lucide-react'
import { toast } from 'sonner'
import { useDemoStore } from '@/stores/demo-store'
import type { Role } from '@/lib/api'
import { plainError } from '@/lib/plain-error'
import { useLanguage } from '@/context/language-provider'
import { useDemoControls } from '@/hooks/use-demo-controls'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

const ROLE_HOME = {
  voter: '/home',
  observer: '/confirm',
  admin: '/admin',
} as const

const SMALL_BUTTON =
  'inline-flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-lg px-2 text-sm font-semibold whitespace-nowrap outline-none hover:bg-foreground/10 focus-visible:ring-[3px] focus-visible:ring-ring disabled:opacity-60'

/** Always says "sample data" and which person you are pretending to be */
export function DemoBar() {
  const { t } = useLanguage()
  const { role, setRole, tour, setTour } = useDemoStore()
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

  const roleWord = (item: Role) =>
    item === 'admin' ? 'Admin' : t(ROLE_WORDS[item].en, ROLE_WORDS[item].pcm)

  return (
    <div
      data-testid='demo-mode-banner'
      className='border-t bg-sun-soft text-foreground'
    >
      <div className='mx-auto flex h-11 items-center justify-between gap-2 ps-4 pe-2 lg:px-8'>
        <p role='status' className='truncate text-sm'>
          <span className='font-semibold'>Demo</span>
          <span className='max-[359px]:sr-only'>
            {' · '}
            {t('Sample data', 'Sample data')}
          </span>
        </p>
        <div className='flex shrink-0 items-center'>
          <DropdownMenu modal={false}>
            <DropdownMenuTrigger
              data-testid='demo-role-now'
              aria-label={t(
                `You are: ${roleWord(role)}. Change person`,
                `You be: ${roleWord(role)}. Change person`
              )}
              className={SMALL_BUTTON}
            >
              {roleWord(role)}
              <ChevronDown aria-hidden className='size-4' />
            </DropdownMenuTrigger>
            <DropdownMenuContent align='end' className='min-w-52'>
              {(['voter', 'observer', 'admin'] as const).map((item) => (
                <DropdownMenuItem
                  key={item}
                  data-testid={`demo-role-${item}`}
                  onSelect={() => become(item)}
                  className='min-h-12 text-base'
                >
                  {roleWord(item)}
                  {role === item && (
                    <Check
                      aria-label={t('You are this now', 'Na you be this now')}
                      className='ms-auto'
                    />
                  )}
                </DropdownMenuItem>
              ))}
              <DropdownMenuSeparator />
              <DropdownMenuItem
                data-testid='reset-demo-button'
                disabled={resetting}
                onSelect={() => void handleReset()}
                className='min-h-12 text-base'
              >
                <RotateCcw aria-hidden />
                {t('Reset demo data', 'Reset demo data')}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          {!tour.open && (
            <button
              type='button'
              data-testid='tour-open'
              aria-label={t('Show demo guide', 'Show demo guide')}
              onClick={() => setTour({ open: true })}
              className={SMALL_BUTTON}
            >
              <Footprints aria-hidden className='size-4' />
              {Math.min(tour.step, TOUR_STEPS.length - 1) + 1}/
              {TOUR_STEPS.length}
            </button>
          )}
          <button
            type='button'
            data-testid='demo-mode-toggle'
            aria-label={t('Leave the demo', 'Comot from demo')}
            onClick={leave}
            className={SMALL_BUTTON}
          >
            <X aria-hidden className='size-5' />
            <span className='max-sm:hidden'>{t('Leave', 'Comot')}</span>
          </button>
        </div>
      </div>
    </div>
  )
}
