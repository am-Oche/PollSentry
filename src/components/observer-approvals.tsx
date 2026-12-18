import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, X } from 'lucide-react'
import { toast } from 'sonner'
import {
  getAdminObservers,
  setObserverAccess,
  type ObserverRequest,
  type ObserverStatus,
} from '@/lib/api'
import { plainError } from '@/lib/plain-error'
import { useLanguage } from '@/context/language-provider'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { LoadingRows, LoadProblem } from '@/components/load-problem'
import { ToneBadge } from '@/components/status-badge'

const STATUS_WORDS: Record<ObserverStatus, { en: string; pcm: string }> = {
  none: { en: 'Did not ask', pcm: 'Never ask' },
  pending: { en: 'Waiting', pcm: 'Dey wait' },
  approved: { en: 'Approved', pcm: 'Don approve' },
  declined: { en: 'Not approved', pcm: 'No approve' },
}

/** Team only: nobody becomes an observer until a person here says yes. */
export function ObserverApprovals({ token }: { token: string }) {
  const { t } = useLanguage()
  const queryClient = useQueryClient()
  const [asking, setAsking] = useState<ObserverRequest | null>(null)

  const list = useQuery({
    queryKey: ['admin', 'observers', token],
    queryFn: () => getAdminObservers(token),
  })
  const decide = useMutation({
    mutationFn: ({
      person,
      decision,
    }: {
      person: ObserverRequest
      decision: 'approve' | 'decline'
    }) => setObserverAccess(person.user_id, decision, token),
    onSuccess: (person) => {
      setAsking(null)
      toast.success(
        person.observer_status === 'approved'
          ? t('Observer approved.', 'Observer don approve.')
          : t('Not approved.', 'You no approve am.')
      )
      void queryClient.invalidateQueries({ queryKey: ['admin', 'observers'] })
    },
    onError: (err) => toast.error(plainError(err, t)),
  })

  return (
    <section data-testid='observer-approvals' className='space-y-4'>
      <div>
        <h2 className='text-lg font-bold'>
          {t('People who want to be observers', 'People wey wan be observer')}
        </h2>
        <p className='text-sm text-muted-foreground'>
          {t(
            'Approve only a person you know. One person must not have two accounts.',
            'Approve only person wey you sabi. One person no suppose get two accounts.'
          )}
        </p>
      </div>
      {list.isError && (
        <LoadProblem
          error={list.error}
          busy={list.isFetching}
          onRetry={() => void list.refetch()}
        />
      )}
      {list.isPending && <LoadingRows rows={2} />}
      {list.data?.items.length === 0 && (
        <p className='border-y py-5'>
          {t('Nobody has asked yet.', 'Nobody never ask.')}
        </p>
      )}
      <ul className='divide-y border-b'>
        {list.data?.items.map((person) => (
          <li
            key={person.user_id}
            data-testid='observer-request'
            data-status={person.observer_status}
            className='flex flex-wrap items-center justify-between gap-3 py-3'
          >
            <div className='min-w-0'>
              <p className='font-semibold break-words'>
                {person.full_name || t('No name given', 'No name')}
              </p>
              <p className='text-sm break-all text-muted-foreground'>
                {person.email}
                {person.polling_unit_code && ` · ${person.polling_unit_code}`}
              </p>
              <ToneBadge
                tone={
                  person.observer_status === 'approved'
                    ? 'good'
                    : person.observer_status === 'pending'
                      ? 'waiting'
                      : 'quiet'
                }
                className='mt-1.5'
              >
                {t(
                  STATUS_WORDS[person.observer_status].en,
                  STATUS_WORDS[person.observer_status].pcm
                )}
              </ToneBadge>
            </div>
            <div className='flex gap-2'>
              {person.observer_status !== 'approved' && (
                <Button
                  data-testid='approve-observer'
                  variant='secondary'
                  disabled={decide.isPending}
                  onClick={() => setAsking(person)}
                >
                  <Check />
                  {t('Approve', 'Approve')}
                </Button>
              )}
              {person.observer_status !== 'declined' && (
                <Button
                  data-testid='decline-observer'
                  variant='ghost'
                  disabled={decide.isPending}
                  onClick={() => decide.mutate({ person, decision: 'decline' })}
                >
                  <X />
                  {person.observer_status === 'approved'
                    ? t('Remove', 'Remove')
                    : t('Say no', 'Talk no')}
                </Button>
              )}
            </div>
          </li>
        ))}
      </ul>
      <ConfirmDialog
        open={asking !== null}
        onOpenChange={(open) => !open && setAsking(null)}
        title={t('Approve this observer?', 'Approve this observer?')}
        desc={t(
          `${asking?.full_name || asking?.email} will be able to confirm reports and send alerts.`,
          `${asking?.full_name || asking?.email} go fit confirm report and send alert.`
        )}
        confirmText={t('Yes, approve', 'Yes, approve')}
        cancelBtnText={t('Go back', 'Go back')}
        isLoading={decide.isPending}
        handleConfirm={() =>
          asking && decide.mutate({ person: asking, decision: 'approve' })
        }
      />
    </section>
  )
}
