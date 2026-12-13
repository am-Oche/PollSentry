import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ThumbsUp } from 'lucide-react'
import { toast } from 'sonner'
import {
  ApiError,
  tapAllGood,
  type AllGoodRequest,
  type AllGoodSummary,
  type PollingUnit,
  type QueueLevel,
} from '@/lib/api'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/context/language-provider'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

const QUEUE_LEVELS: QueueLevel[] = ['short', 'medium', 'long']

/** Grouped count for one polling unit. Renders nothing when nobody tapped. */
export function AllGoodCount({ summary }: { summary?: AllGoodSummary }) {
  const { t } = useLanguage()
  if (!summary?.total || !summary.latest_at) return null
  const queues = QUEUE_LEVELS.filter((level) => summary[level] > 0)
    .map((level) => `${level} ${summary[level]}`)
    .join(', ')
  const time = new Date(summary.latest_at).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  })
  return (
    <p data-testid='all-good-count' className='mt-1 text-xs'>
      <span className='font-semibold'>All good here: {summary.total}</span>
      {' · '}
      {t('Queue', 'Queue')}: {queues}
      {' · '}
      {t('Last tap', 'Last tap')} {time}
    </p>
  )
}

/** Dashboard list of units with taps in the last hour. */
export function AllGoodList({ units }: { units: PollingUnit[] }) {
  const { t } = useLanguage()
  const active = units.filter((unit) => unit.all_good?.total)
  return (
    <div data-testid='all-good-dashboard' className='mt-4 border-t pt-4'>
      <h3 className='text-sm font-semibold'>
        {t('All good here (last hour)', 'All good here (last one hour)')}
      </h3>
      <p className='text-xs text-muted-foreground'>
        {t(
          'Count only. Not confirmed, and it does not change any report or alert.',
          'Na count only. Nobody confirm am, and e no dey change any report or alert.'
        )}
      </p>
      {active.length ? (
        <ul className='mt-2 space-y-2'>
          {active.map((unit) => (
            <li key={unit.id} className='rounded-lg border p-3'>
              <div className='text-sm font-medium'>{unit.name}</div>
              <AllGoodCount summary={unit.all_good} />
            </li>
          ))}
        </ul>
      ) : (
        <p className='mt-2 text-sm'>
          {t('No taps in the last hour.', 'Nobody tap for the last one hour.')}
        </p>
      )}
    </div>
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

  const queueLabel: Record<QueueLevel, string> = {
    short: t('Short', 'Short'),
    medium: t('Medium', 'Medium'),
    long: t('Long', 'Long'),
  }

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
      if (err instanceof ApiError && err.code === 'ALL_GOOD_LIMIT') {
        const minutes = err.details?.retry_after_minutes
        toast.error(
          t(
            `You already tapped for this polling unit. Try again in ${minutes} min.`,
            `You don tap for dis polling unit before. Try again after ${minutes} min.`
          )
        )
        return
      }
      toast.error(
        err instanceof ApiError
          ? err.message
          : t('Could not save. Try again.', 'E no save. Try again.')
      )
    },
  })

  function handleTap() {
    if (!demo && !token) {
      toast.info(
        t(
          'Sign in first (prevents spam; your name is never shown).',
          'Abeg login first (nobody go see your name).'
        )
      )
      return
    }
    if (unitCode && queue) {
      mutation.mutate({ polling_unit_code: unitCode, queue })
    }
  }

  return (
    <Card data-testid='all-good-card'>
      <CardHeader>
        <CardTitle className='flex items-center gap-2 text-base'>
          <ThumbsUp className='size-4' />
          {t('Is voting going fine?', 'Voting dey go well?')}
        </CardTitle>
        <CardDescription>
          {t(
            'For people at the polling unit now. It is a count only. It never sends or cancels an alert. If you see a problem, report it.',
            'For people wey dey the polling unit now. Na count only. E no dey send or cancel alert. If you see wahala, report am.'
          )}
        </CardDescription>
      </CardHeader>
      <CardContent className='space-y-4'>
        <Select value={unitCode} onValueChange={setUnitCode}>
          <SelectTrigger
            data-testid='all-good-unit'
            aria-label={t(
              'Polling unit where you are',
              'Polling unit wey you dey'
            )}
            className='w-full min-w-0 data-[size=default]:h-12 [&>span]:truncate'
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

        <fieldset>
          <legend className='mb-2 text-sm font-medium'>
            {t('How long is the queue?', 'How the queue long reach?')}
          </legend>
          <div className='grid grid-cols-3 gap-2'>
            {QUEUE_LEVELS.map((level) => (
              <button
                key={level}
                type='button'
                data-testid={`queue-${level}`}
                aria-pressed={queue === level}
                onClick={() => setQueue(level)}
                className={cn(
                  'min-h-12 cursor-pointer rounded-lg border-2 px-2 text-sm font-bold focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                  queue === level
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-slate-400 bg-background hover:bg-muted dark:border-slate-600'
                )}
              >
                {queueLabel[level]}
              </button>
            ))}
          </div>
        </fieldset>

        <Button
          type='button'
          size='lg'
          data-testid='all-good-button'
          className='h-12 w-full text-base'
          disabled={!unitCode || !queue || mutation.isPending}
          onClick={handleTap}
        >
          <ThumbsUp className='size-5' />
          {mutation.isPending
            ? t('Saving...', 'Dey save...')
            : t('All good here', 'All good here')}
        </Button>
        <p className='text-xs text-muted-foreground'>
          {t(
            'One tap per person for each polling unit every hour.',
            'One person fit tap one time every hour for each polling unit.'
          )}
        </p>
      </CardContent>
    </Card>
  )
}
