import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { QUEUE_WORDS } from '@/data/labels'
import { ThumbsUp } from 'lucide-react'
import { toast } from 'sonner'
import {
  tapAllGood,
  type AllGoodRequest,
  type ApiError,
  type PollingUnit,
  type QueueLevel,
} from '@/lib/api'
import { plainError } from '@/lib/plain-error'
import { useLanguage } from '@/context/language-provider'
import { QUEUE_LEVELS, useAllGoodWords } from '@/hooks/use-all-good-words'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Segmented } from '@/components/segmented'

/** Dashboard list of units with taps in the last hour. */
export function AllGoodList({ units }: { units: PollingUnit[] }) {
  const { t } = useLanguage()
  const words = useAllGoodWords()
  const active = units.filter((unit) => unit.all_good?.total)
  return (
    <section data-testid='all-good-dashboard'>
      <h2 className='text-lg font-bold'>
        {t('All good here (last hour)', 'All good here (last one hour)')}
      </h2>
      <p className='text-sm text-muted-foreground'>
        {t(
          'Count only. Not confirmed, and it does not change any report or alert.',
          'Na count only. Nobody confirm am, and e no dey change any report or alert.'
        )}
      </p>
      {active.length ? (
        <ul className='mt-3 divide-y border-y'>
          {active.map((unit) => (
            <li key={unit.id} className='py-3'>
              <p className='font-semibold'>{unit.name}</p>
              <p
                data-testid='all-good-count'
                className='text-sm text-muted-foreground'
              >
                {words(unit.all_good)}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <p className='mt-3'>
          {t('No taps in the last hour.', 'Nobody tap for the last one hour.')}
        </p>
      )}
    </section>
  )
}

type CardProps = {
  units: PollingUnit[]
  token: string | null
  demo: boolean
}

export function AllGoodCard({ units, token, demo }: CardProps) {
  const { t } = useLanguage()
  const queryClient = useQueryClient()
  const [unitCode, setUnitCode] = useState('')
  const [queue, setQueue] = useState<QueueLevel | null>(null)

  const mutation = useMutation({
    mutationFn: (body: AllGoodRequest) => tapAllGood(body, token),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['polling-units'] })
      queryClient.invalidateQueries({
        queryKey: ['polling-units-map-presence'],
      })
      setQueue(null)
      toast.success(
        t(
          `Saved for ${res.polling_unit_name}. Your name is not shown.`,
          `E don save for ${res.polling_unit_name}. Nobody go see your name.`
        )
      )
    },
    onError: (err) => {
      const { code, details } = err as Partial<ApiError>
      if (code === 'ALL_GOOD_LIMIT') {
        const minutes = details?.retry_after_minutes
        toast.error(
          t(
            `You already tapped for this polling unit. Try again in ${minutes} min.`,
            `You don tap for dis polling unit before. Try again after ${minutes} min.`
          )
        )
        return
      }
      toast.error(plainError(err, t))
    },
  })

  function handleTap() {
    if (!demo && !token) {
      toast.info(
        t(
          'Sign in first. Your name is never shown.',
          'Abeg login first. Nobody go see your name.'
        )
      )
      return
    }
    if (unitCode && queue) {
      mutation.mutate({ polling_unit_code: unitCode, queue })
    }
  }

  return (
    <section data-testid='all-good-card' className='space-y-4 border-t pt-6'>
      <div>
        <h2 className='text-lg font-bold'>
          {t('Is voting going fine?', 'Voting dey go well?')}
        </h2>
        <p className='text-sm text-muted-foreground'>
          {t(
            'For people at the polling unit now. It is a count only. It never sends or cancels an alert. If you see a problem, report it.',
            'For people wey dey the polling unit now. Na count only. E no dey send or cancel alert. If you see wahala, report am.'
          )}
        </p>
      </div>
      <Select value={unitCode} onValueChange={setUnitCode}>
        <SelectTrigger
          data-testid='all-good-unit'
          aria-label={t(
            'Polling unit where you are',
            'Polling unit wey you dey'
          )}
          className='w-full min-w-0 [&>span]:truncate'
        >
          <SelectValue
            placeholder={t(
              'Choose the polling unit where you are',
              'Choose the polling unit wey you dey'
            )}
          />
        </SelectTrigger>
        <SelectContent>
          {units.map((unit) => (
            <SelectItem key={unit.id} value={unit.code} className='min-h-12'>
              {unit.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <div className='space-y-2'>
        <p aria-hidden className='text-sm font-semibold'>
          {t('How long is the queue?', 'How the queue long reach?')}
        </p>
        <Segmented
          label={t('How long is the queue?', 'How the queue long reach?')}
          testId='queue'
          value={queue}
          onChange={setQueue}
          options={QUEUE_LEVELS.map((level) => ({
            value: level,
            label: t(QUEUE_WORDS[level].en, QUEUE_WORDS[level].pcm),
          }))}
        />
      </div>

      <Button
        type='button'
        variant='outline'
        data-testid='all-good-button'
        className='w-full'
        disabled={!unitCode || !queue}
        busy={mutation.isPending}
        onClick={handleTap}
      >
        <ThumbsUp className='size-5' />
        {mutation.isPending
          ? t('Saving...', 'Dey save...')
          : t('All good here', 'All good here')}
      </Button>
      <p className='text-sm text-muted-foreground'>
        {t(
          'One tap per person for each polling unit every hour.',
          'One person fit tap one time every hour for each polling unit.'
        )}
      </p>
    </section>
  )
}
