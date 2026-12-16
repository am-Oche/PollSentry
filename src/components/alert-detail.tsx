import { Link } from '@tanstack/react-router'
import { DANGER_TINT } from '@/data/danger'
import { CATEGORY_WORDS } from '@/data/labels'
import { BellRing, CheckCircle2, Eye, Map, Share2, Volume2 } from 'lucide-react'
import { toast } from 'sonner'
import {
  formatReportCount,
  formatWitnessLabel,
  mediaUrl,
  type IncidentSummary,
  type PublicAlert,
} from '@/lib/api'
import { shareAlert } from '@/lib/share-alert'
import { fullTime } from '@/lib/time-ago'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/context/language-provider'
import { useWitness } from '@/hooks/use-witness'
import { Button } from '@/components/ui/button'
import { DangerBadge } from '@/components/danger-badge'
import { Facts } from '@/components/facts'
import { Lifecycle } from '@/components/lifecycle'
import { NoticeBox } from '@/components/notice-box'
import { WitnessNote } from '@/components/witness-note'

interface AlertDetailProps {
  alert: PublicAlert
  /** The All-Clear for the same report, when this is the first alert */
  allClear?: PublicAlert
  /** The first alert, when this is the All-Clear */
  first?: PublicAlert
  /** The problem on the map, for when it was first reported */
  incident?: IncidentSummary
}

/** One alert or All-Clear, opened. Never a name, phone number or original photo. */
export function AlertDetail({
  alert,
  allClear,
  first,
  incident,
}: AlertDetailProps) {
  const { lang, t } = useLanguage()
  const witness = useWitness()
  const isAllClear = alert.alert_type === 'all_clear'
  const audio = mediaUrl(alert.audio_url)
  const Icon = isAllClear ? CheckCircle2 : BellRing
  const look =
    isAllClear || allClear
      ? undefined
      : DANGER_TINT[alert.danger_level ?? 'Unconfirmed']

  return (
    <article data-testid='alert-detail'>
      <header
        style={look && { borderColor: look.bar }}
        className='border-s-4 border-primary py-1 ps-4'
      >
        <p
          className={cn(
            'flex items-center gap-2 text-sm font-semibold',
            !look && 'text-brand'
          )}
          style={look && { color: look.fg }}
        >
          <Icon aria-hidden className='size-4' />
          {isAllClear ? 'All-Clear' : t('Alert', 'Alert')}
        </p>
        <h2 className='mt-1 text-2xl leading-tight font-bold break-words'>
          {alert.polling_unit_name}
        </h2>
        <p className='mt-1 text-muted-foreground'>
          {t(
            CATEGORY_WORDS[alert.category].en,
            CATEGORY_WORDS[alert.category].pcm
          )}{' '}
          · {alert.lga}, {alert.state}
        </p>
        <p className='mt-0.5 unit-code'>{alert.polling_unit_code}</p>
      </header>

      {!isAllClear &&
        !allClear &&
        alert.danger_level &&
        alert.danger_level !== 'Unconfirmed' && (
          <div className='mt-4'>
            <DangerBadge level={alert.danger_level} />
          </div>
        )}
      {!isAllClear && allClear && (
        <NoticeBox className='mt-4'>
          {t(
            `This problem is over. All-Clear sent ${fullTime(allClear.created_at)}.`,
            `This wahala don finish. All-Clear go out ${fullTime(allClear.created_at)}.`
          )}
        </NoticeBox>
      )}

      <p
        lang={alert.lang}
        className='mt-4 max-w-[60ch] text-lg leading-relaxed'
      >
        {alert.text}
      </p>

      <div className='mt-6 flex flex-wrap gap-2 max-sm:[&>*]:flex-1'>
        {!isAllClear && (
          <Button
            type='button'
            variant={alert.witnessed_by_me ? 'secondary' : 'outline'}
            aria-pressed={Boolean(alert.witnessed_by_me)}
            data-testid='alert-witness-button'
            disabled={witness.pending}
            onClick={() => witness.tap(alert.report_id)}
          >
            <Eye />
            {alert.witnessed_by_me
              ? t('I saw it too (added)', 'I see am too (don add)')
              : t('I saw it too', 'I see am too')}
          </Button>
        )}
        {/* No button when there is no human recording */}
        {audio && (
          <Button
            type='button'
            variant='outline'
            onClick={() => {
              new Audio(audio)
                .play()
                .catch(() =>
                  toast.error(
                    t(
                      'The voice did not play. Read the alert above.',
                      'The voice no play. Abeg read the alert for up.'
                    )
                  )
                )
            }}
          >
            <Volume2 />
            {t('Hear this alert', 'Hear this alert')}
          </Button>
        )}
        {incident && (
          <Button asChild variant='outline'>
            <Link to='/home' search={{ report: alert.report_id }}>
              <Map />
              {t('See on map', 'See am for map')}
            </Link>
          </Button>
        )}
        <Button
          type='button'
          variant='outline'
          onClick={() => void shareAlert(alert, t)}
        >
          <Share2 />
          {isAllClear
            ? t('Share All-Clear', 'Share All-Clear')
            : t('Share alert', 'Share alert')}
        </Button>
      </div>

      {!isAllClear && <WitnessNote className='mt-2' />}

      {incident && (
        <Lifecycle
          say
          className='mt-8'
          reported={incident.first_reported_at}
          confirmed={{
            done: true,
            at: alert.confirmed_at ?? incident.confirmed_at,
          }}
          alerted={{
            done: true,
            at: isAllClear ? first?.created_at : alert.created_at,
          }}
          allClear={{
            done: isAllClear || Boolean(allClear),
            at: isAllClear ? alert.created_at : allClear?.created_at,
          }}
        />
      )}

      <section className='mt-8 rounded-xl bg-river-soft px-4 pt-4 pb-1'>
        <h3 className='text-lg font-bold text-river-text'>
          {t('How we know this', 'How we take know')}
        </h3>
        <Facts
          className='mt-1'
          items={[
            {
              name: t('Reports', 'Reports'),
              value: formatReportCount(alert.report_count ?? 1, lang),
              testId: 'alert-report-count',
            },
            alert.confirmed_count !== undefined && {
              name: t('Confirmations', 'Who confirm am'),
              value: t(
                `${alert.confirmed_count}, only from observers who did not report it`,
                `${alert.confirmed_count}, only from observers wey no report am`
              ),
            },
            {
              name: isAllClear
                ? t('All-Clear sent', 'All-Clear don go')
                : t('Alert sent', 'Alert don go'),
              value: fullTime(alert.created_at),
            },
            {
              name: t('Saw it too', 'See am too'),
              value: formatWitnessLabel(alert.witness_count ?? 0, lang),
              testId: 'alert-witness-count',
            },
          ]}
        />
      </section>
      <p className='mt-4 text-sm text-muted-foreground'>
        {t(
          'We never show who reported or who confirmed.',
          'We no dey ever show who report or who confirm.'
        )}
      </p>
    </article>
  )
}
