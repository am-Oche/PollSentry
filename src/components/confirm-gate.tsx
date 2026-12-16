import { useState } from 'react'
import { BellRing, Lock, UserCheck, UserRound } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/context/language-provider'
import { Button } from '@/components/ui/button'
import { StageMark } from '@/components/stage-mark'

/**
 * The one rule, as a thing to try: one person pushes and the gate stays shut, a
 * different observer comes and it opens. A sample, and it says so.
 */
export function ConfirmGate() {
  const { t } = useLanguage()
  const [tried, setTried] = useState(false)
  const [open, setOpen] = useState(false)

  const words = open
    ? t(
        'Open. A different accredited observer saw it too, so voters can get the alert.',
        'E don open. Another accredited observer see am too, so voters fit get the alert.'
      )
    : tried
      ? t(
          'Still shut. You sent this report, so you cannot confirm it. Nobody can confirm their own.',
          'E still lock. Na you send this report, so you no fit confirm am. Nobody fit confirm their own.'
        )
      : t(
          'Shut. One report is waiting. Voters have not been told anything.',
          'E lock. One report dey wait. Nobody never tell voters anything.'
        )

  return (
    <div
      data-testid='confirm-gate'
      data-open={open}
      className='overflow-hidden panel'
    >
      <div className='grid grid-cols-[1fr_auto_1fr] items-center gap-2 p-4 sm:p-6'>
        <div className='flex flex-col items-center gap-2 text-center text-sm'>
          <span className='flex -space-x-2'>
            <span className='grid size-12 place-items-center rounded-full border-2 border-card bg-secondary text-secondary-foreground'>
              <UserRound aria-hidden className='size-6' />
            </span>
            <span
              className={cn(
                'grid size-12 place-items-center rounded-full border-2 border-card bg-plum-soft text-plum-text transition-[opacity,translate] duration-(--t-standard)',
                !open && '-translate-x-3 opacity-0'
              )}
            >
              <UserCheck aria-hidden className='size-6' />
            </span>
          </span>
          <span className='font-semibold'>
            {open
              ? t(
                  'Reporter and a different observer',
                  'Reporter and another observer'
                )
              : t('One reporter', 'One reporter')}
          </span>
        </div>

        {/* A barrier like the one at a gate: a post and an arm that lifts */}
        <svg
          viewBox='0 0 96 88'
          aria-hidden
          className='w-24 overflow-visible sm:w-36'
        >
          <g
            className='ps-gate-bar'
            style={{ transformBox: 'view-box', transformOrigin: '12px 52px' }}
          >
            <rect
              x='8'
              y='47'
              width='84'
              height='10'
              rx='2'
              fill='var(--sun)'
              stroke='var(--foreground)'
              strokeWidth='1.5'
            />
            {[26, 48, 70].map((x) => (
              <path
                key={x}
                d={`M${x} 47h8l-5 10h-8z`}
                fill='var(--foreground)'
              />
            ))}
          </g>
          <rect
            x='5'
            y='40'
            width='14'
            height='46'
            rx='2'
            fill='var(--slate-text)'
          />
          <path d='M0 87h96' stroke='var(--input)' strokeWidth='1.5' />
        </svg>

        <div className='flex flex-col items-center gap-2 text-center text-sm'>
          <span
            className={cn(
              'grid size-12 place-items-center rounded-full transition-colors duration-(--t-standard)',
              open
                ? 'bg-primary text-primary-foreground'
                : 'border-2 border-dashed border-input text-muted-foreground'
            )}
          >
            {open ? (
              <BellRing aria-hidden className='ps-ring size-6' />
            ) : (
              <Lock aria-hidden className='size-5' />
            )}
          </span>
          <span
            className={cn('font-semibold', !open && 'text-muted-foreground')}
          >
            {open
              ? t('Alert can go out', 'Alert fit go out')
              : t('No alert', 'No alert')}
          </span>
        </div>
      </div>
      <div className='border-t bg-surface-muted p-4 sm:px-6'>
        <p
          role='status'
          className='flex min-h-18 items-start gap-3 font-semibold sm:min-h-12'
        >
          <StageMark size={24} state={open ? 'done' : 'now'} />
          <span>{words}</span>
        </p>
        <div className='mt-3 grid gap-2 sm:flex'>
          {open ? (
            <Button
              type='button'
              variant='outline'
              onClick={() => {
                setOpen(false)
                setTried(false)
              }}
            >
              {t('Start again', 'Start again')}
            </Button>
          ) : (
            <>
              <Button
                type='button'
                variant='outline'
                data-testid='gate-alone'
                onClick={() => setTried(true)}
              >
                {t('Confirm my own report', 'Confirm my own report')}
              </Button>
              <Button
                type='button'
                variant='outline'
                data-testid='gate-observer'
                onClick={() => setOpen(true)}
              >
                <UserCheck className='text-plum-text' />
                {t('Send a different observer', 'Send another observer')}
              </Button>
            </>
          )}
        </div>
        <p className='mt-3 text-sm text-muted-foreground'>
          {t('Sample. Nothing is sent.', 'Sample. Nothing dey go out.')}
        </p>
      </div>
    </div>
  )
}
