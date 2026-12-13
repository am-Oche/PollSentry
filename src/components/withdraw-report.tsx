import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Copy, KeyRound, Link2, Undo2 } from 'lucide-react'
import { toast } from 'sonner'
import { ApiError, withdrawReport, type FollowStatus } from '@/lib/api'
import { useLanguage } from '@/context/language-provider'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ConfirmDialog } from '@/components/confirm-dialog'

type WithdrawReportProps = {
  /** From the private link (#CODE). Never sent to the server as part of a URL. */
  linkCode?: string
  /** Known only when the reporter is signed in and following this report. */
  status?: FollowStatus
}

export function WithdrawReport({ linkCode = '', status }: WithdrawReportProps) {
  const { t } = useLanguage()
  const queryClient = useQueryClient()
  const [typedCode, setTypedCode] = useState('')
  const [askOpen, setAskOpen] = useState(false)
  const code = linkCode || typedCode.trim()

  function errorText(err: unknown): string {
    const errCode = (err as { code?: string } | null)?.code
    switch (errCode) {
      case 'WITHDRAW_CODE_INVALID':
        return t('This code is not correct.', 'Dis code no correct.')
      case 'ALREADY_WITHDRAWN':
        return t(
          'This report is already withdrawn.',
          'You don withdraw dis report before.'
        )
      case 'WITHDRAW_AFTER_CONFIRM':
        return t(
          'An observer has already confirmed this report, so it cannot be withdrawn.',
          'Observer don confirm dis report, so you no fit withdraw am again.'
        )
      case 'WITHDRAW_AFTER_ALERT':
        return t(
          'An alert has already been sent, so this report cannot be withdrawn. When the problem ends, a different observer must send an All-Clear.',
          'Alert don comot, so you no fit withdraw dis report. When the wahala finish, another observer must send All-Clear.'
        )
      default:
        return err instanceof ApiError
          ? err.message
          : t('Could not withdraw. Try again.', 'E no work. Try again.')
    }
  }

  const mutation = useMutation({
    mutationFn: () => withdrawReport(code),
    onSettled: () => setAskOpen(false),
    onSuccess: () => {
      setTypedCode('')
      // Skip queries that never loaded: refetching one (e.g. status when signed out)
      // would show the page loader and drop the 'Withdrawn' message.
      queryClient.invalidateQueries({
        predicate: (query) => query.state.data !== undefined,
      })
    },
  })

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text)
      toast.success(
        t('Copied. Keep it private.', 'E don copy. Keep am secret.')
      )
    } catch {
      toast.info(text)
    }
  }

  const withdrawn = mutation.isSuccess || status === 'withdrawn'
  const locked =
    status === 'confirmed'
      ? 'WITHDRAW_AFTER_CONFIRM'
      : status === 'alert_sent' || status === 'all_clear'
        ? 'WITHDRAW_AFTER_ALERT'
        : null

  return (
    <Card data-testid='withdraw-card'>
      <CardHeader className='pb-2'>
        <CardTitle className='flex items-center gap-2 text-xl'>
          <KeyRound aria-hidden className='size-5 text-brand' />
          {t('Withdraw a report', 'Withdraw report')}
        </CardTitle>
        {!withdrawn && !locked && (
          <CardDescription>
            {t(
              'You can withdraw only before an observer confirms. The report is then hidden from everyone.',
              'You fit withdraw only before observer confirm am. After dat, nobody go see the report again.'
            )}
          </CardDescription>
        )}
      </CardHeader>
      <CardContent className='space-y-3' aria-live='polite'>
        {withdrawn ? (
          <p data-testid='withdraw-done' className='text-sm font-medium'>
            {t(
              'Withdrawn. Nobody can see this report any more.',
              'You don withdraw am. Nobody fit see dis report again.'
            )}
          </p>
        ) : locked ? (
          <p data-testid='withdraw-locked' className='text-sm font-medium'>
            {errorText({ code: locked })}
          </p>
        ) : (
          <>
            {linkCode ? (
              <>
                <p className='text-sm font-medium'>
                  {t('Your private withdraw code', 'Your secret withdraw code')}
                </p>
                <p
                  data-testid='withdraw-code'
                  className='rounded-2xl border-2 border-dashed border-sun bg-card p-3 text-center font-mono text-lg font-bold tracking-wide'
                >
                  {linkCode}
                </p>
                <p className='text-sm'>
                  {t(
                    'Save it now. We cannot show it again. Anyone who has it can withdraw this report.',
                    'Save am now. We no fit show am again. Anybody wey get am fit withdraw dis report.'
                  )}
                </p>
                <div className='grid grid-cols-2 gap-2'>
                  <Button
                    type='button'
                    variant='outline'
                    className='h-12'
                    data-testid='withdraw-copy-code'
                    onClick={() => copy(linkCode)}
                  >
                    <Copy className='size-4' />
                    {t('Copy code', 'Copy code')}
                  </Button>
                  <Button
                    type='button'
                    variant='outline'
                    className='h-12'
                    data-testid='withdraw-copy-link'
                    onClick={() => copy(window.location.href)}
                  >
                    <Link2 className='size-4' />
                    {t('Copy link', 'Copy link')}
                  </Button>
                </div>
              </>
            ) : (
              <div className='space-y-2'>
                <Label htmlFor='withdraw-code-input'>
                  {t('Your private withdraw code', 'Your secret withdraw code')}
                </Label>
                <Input
                  id='withdraw-code-input'
                  data-testid='withdraw-input'
                  value={typedCode}
                  onChange={(e) => setTypedCode(e.target.value)}
                  placeholder='XXXX-XXXX-XXXX-XXXX'
                  autoComplete='off'
                  autoCapitalize='characters'
                  spellCheck={false}
                  maxLength={64}
                  className='h-12 font-mono'
                />
              </div>
            )}
            {mutation.isError && (
              <p
                data-testid='withdraw-error'
                role='alert'
                className='text-sm font-medium text-destructive'
              >
                {errorText(mutation.error)}
              </p>
            )}
            <Button
              type='button'
              variant='outline'
              className='h-12 w-full'
              data-testid='withdraw-button'
              disabled={!code || mutation.isPending}
              onClick={() => setAskOpen(true)}
            >
              <Undo2 className='size-4' />
              {t('Withdraw this report', 'Withdraw dis report')}
            </Button>
            <ConfirmDialog
              open={askOpen}
              onOpenChange={setAskOpen}
              destructive
              className='[&_button]:h-12'
              title={t('Withdraw this report?', 'You wan withdraw dis report?')}
              desc={t(
                'You cannot undo this. If the problem is real, leave the report so an observer can check it.',
                'You no fit undo am. If the wahala na true, leave the report make observer check am.'
              )}
              cancelBtnText={t('Keep report', 'Keep report')}
              confirmText={t('Withdraw', 'Withdraw')}
              isLoading={mutation.isPending}
              handleConfirm={() => mutation.mutate()}
            />
          </>
        )}
      </CardContent>
    </Card>
  )
}
