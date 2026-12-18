import { ArrowLeft, ArrowRight, Check, Send, X } from 'lucide-react'
import { useLanguage } from '@/context/language-provider'
import { Button } from '@/components/ui/button'

interface ReportBarProps {
  /** What is missing, in plain words */
  problem: string
  /** `close`: the first step has no step before it */
  back: 'close' | 'back'
  next: 'next' | 'done' | 'send' | 'sign-in'
  sending: boolean
  onBack: () => void
  onNext: () => void
}

/** Back and Next. Always on the screen, so nobody must scroll to find them. */
export function ReportBar({
  problem,
  back,
  next,
  sending,
  onBack,
  onNext,
}: ReportBarProps) {
  const { t } = useLanguage()
  const NextIcon = { next: ArrowRight, done: Check, send: Send }[
    next === 'sign-in' ? 'send' : next
  ]
  const nextWords = {
    next: t('Next', 'Next'),
    done: t('Done', 'Done'),
    send: t('Send report', 'Send report'),
    'sign-in': t('Sign in and send', 'Login and send'),
  }[next]
  return (
    <div
      data-docked
      data-testid='report-bar'
      className='fixed inset-x-0 bottom-0 z-40 space-y-2 border-t bg-popover px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] lg:sticky lg:-mx-4'
    >
      {problem && (
        <p
          role='alert'
          data-testid='report-problem'
          className='ps-fade border-s-4 border-destructive ps-3 font-semibold text-destructive'
        >
          {problem}
        </p>
      )}
      <div className='flex gap-3'>
        <Button
          type='button'
          size='lg'
          variant='outline'
          data-testid={back === 'back' ? 'report-back' : 'report-close'}
          disabled={sending}
          onClick={onBack}
        >
          {back === 'back' ? <ArrowLeft /> : <X />}
          {back === 'back' ? t('Back', 'Back') : t('Close', 'Close')}
        </Button>
        <Button
          type='button'
          size='lg'
          className='flex-1'
          data-testid='report-next'
          busy={sending}
          onClick={onNext}
        >
          {sending ? t('Sending report...', 'Report dey go...') : nextWords}
          <NextIcon />
        </Button>
      </div>
    </div>
  )
}
