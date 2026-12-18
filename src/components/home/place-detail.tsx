import { Link } from '@tanstack/react-router'
import { CATEGORY_WORDS } from '@/data/labels'
import { isUnsafe } from '@/data/map-filters'
import { REPORT_STATUS } from '@/data/report-status'
import { Eye, Share2, X } from 'lucide-react'
import {
  formatReportCount,
  formatWitnessLabel,
  mediaUrl,
  type IncidentSummary,
  type PollingUnit,
  type PublicAlert,
} from '@/lib/api'
import { shareAlert } from '@/lib/share-alert'
import { clock, timeAgo } from '@/lib/time-ago'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/context/language-provider'
import { useAllGoodWords } from '@/hooks/use-all-good-words'
import { useMyUnit } from '@/hooks/use-my-unit'
import { useSession } from '@/hooks/use-session'
import { useWitness } from '@/hooks/use-witness'
import { Button } from '@/components/ui/button'
import { CategoryIcon } from '@/components/category-icon'
import { DangerBadge } from '@/components/danger-badge'
import { Facts } from '@/components/facts'
import { IncidentRow } from '@/components/home/incident-row'
import {
  KeepAway,
  MyUnitCard,
  OtherUnitCard,
  WhoseUnit,
  type Guide,
} from '@/components/home/unit-card'
import { Lifecycle, NotConfirmed } from '@/components/lifecycle'
import { WitnessNote } from '@/components/witness-note'

interface PlaceDetailProps {
  incident?: IncidentSummary
  unit?: PollingUnit
  alert?: PublicAlert
  allClear?: PublicAlert
  /** Every problem at this polling unit, when no single one is open */
  happening: IncidentSummary[]
  guide: Guide
  updatedAt: number
  /** A serious confirmed problem is still on at this polling unit */
  unsafe: boolean
  onOpen: (id: string) => void
  onClose: () => void
  headingRef: React.Ref<HTMLHeadingElement>
}

/** One pin, opened: what happened there, and what this person can do */
export function PlaceDetail({
  incident,
  unit,
  alert,
  allClear,
  happening,
  guide,
  updatedAt,
  unsafe,
  onOpen,
  onClose,
  headingRef,
}: PlaceDetailProps) {
  const { lang, t } = useLanguage()
  const { role } = useSession()
  const witness = useWitness()
  const allGood = useAllGoodWords()(unit?.all_good)
  const mine = useMyUnit()?.code === unit?.code
  const code = incident?.polling_unit_code ?? unit?.code
  const canWitness =
    incident &&
    incident.status !== 'rejected' &&
    incident.status !== 'rejection_pending_review'
  const photo = mediaUrl(incident?.photo_url)
  const voice = mediaUrl(incident?.voice_url)

  return (
    <div data-testid='map-sheet'>
      {code && <WhoseUnit code={code} />}
      <div className='flex items-start gap-3'>
        <div
          data-testid='map-sheet-problem'
          className='flex min-w-0 flex-1 items-start gap-3'
        >
          {incident && (
            <CategoryIcon
              category={incident.category}
              className='mt-0.5 size-6 shrink-0 text-muted-foreground'
            />
          )}
          <div className='min-w-0'>
            <h2
              ref={headingRef}
              tabIndex={-1}
              className='text-xl leading-tight font-bold outline-none'
            >
              {incident?.polling_unit_name ?? unit?.name}
            </h2>
            <p
              data-testid='map-sheet-category'
              className='text-sm text-muted-foreground'
            >
              {incident
                ? `${t(CATEGORY_WORDS[incident.category].en, CATEGORY_WORDS[incident.category].pcm)} · ${timeAgo(incident.last_reported_at, t)}`
                : `${unit?.lga}, ${unit?.state}`}
            </p>
            <p className='mt-0.5 unit-code'>{code}</p>
          </div>
        </div>
        <Button
          type='button'
          size='icon'
          variant='ghost'
          data-testid='map-sheet-close'
          aria-label={t('Close', 'Close')}
          className='-me-3 -mt-2'
          onClick={onClose}
        >
          <X className='size-5' />
        </Button>
      </div>

      {incident && (
        <>
          <div className='mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm'>
            {!incident.has_all_clear &&
              incident.danger_level !== 'Unconfirmed' && (
                <DangerBadge
                  level={incident.danger_level}
                  data-testid='map-sheet-danger'
                />
              )}
            <span data-testid='map-sheet-status' className='font-semibold'>
              {incident.has_all_clear
                ? 'All-Clear'
                : t(
                    REPORT_STATUS[incident.status].en,
                    REPORT_STATUS[incident.status].pcm
                  )}
            </span>
          </div>
          <p className='mt-3'>{incident.what_happened}</p>
          {canWitness && (
            <Lifecycle
              say
              className='mt-4'
              reported={incident.first_reported_at}
              confirmed={{
                done: incident.confirmed_count > 0,
                at: incident.confirmed_at,
              }}
              alerted={{
                done: incident.status === 'alerted',
                at: alert?.created_at,
              }}
              allClear={{
                done: incident.has_all_clear,
                at: allClear?.created_at,
              }}
            />
          )}
          <NotConfirmed status={incident.status} className='mt-4' />
          {isUnsafe(incident) && <KeepAway />}

          <div className='mt-4 flex flex-wrap gap-2'>
            {role === 'observer' && (
              <Button asChild className='w-full'>
                <Link
                  to='/confirm'
                  search={{ report: incident.primary_report_id }}
                  data-testid='open-confirm'
                >
                  {t('Open Confirm', 'Open Confirm')}
                </Link>
              </Button>
            )}
            {canWitness && (
              <Button
                type='button'
                variant={incident.witnessed_by_me ? 'secondary' : 'outline'}
                aria-pressed={incident.witnessed_by_me}
                data-testid='map-witness-button'
                disabled={witness.pending}
                className='min-w-0 flex-1 px-3'
                onClick={() => witness.tap(incident.primary_report_id)}
              >
                <Eye />
                {incident.witnessed_by_me
                  ? t('I saw it too (added)', 'I see am too (don add)')
                  : t('I saw it too', 'I see am too')}
              </Button>
            )}
            {alert && (
              <Button
                type='button'
                variant='outline'
                className='min-w-0 flex-1 px-3'
                onClick={() => void shareAlert(allClear ?? alert, t)}
              >
                <Share2 />
                {allClear
                  ? t('Share All-Clear', 'Share All-Clear')
                  : t('Share alert', 'Share alert')}
              </Button>
            )}
          </div>
          {canWitness && <WitnessNote className='mt-2' />}
          {photo && (
            <img
              src={photo}
              alt={t('Photo from the report', 'Photo wey come with the report')}
              className='mt-4 max-h-48 w-full rounded-lg border object-cover'
            />
          )}
          {voice && <audio controls src={voice} className='mt-4 w-full' />}
        </>
      )}

      {unit && !incident && (
        <>
          {unsafe ? (
            <KeepAway />
          ) : (
            mine && <MyUnitCard unit={unit} guide={guide} />
          )}
          <section data-testid='unit-happening' className='mt-5'>
            <h3 className='font-bold'>
              {t('What is happening here', 'Wetin dey happen here')}
            </h3>
            {happening.length ? (
              <ul className='mt-2 divide-y border-y'>
                {happening.map((inc) => (
                  <IncidentRow
                    key={inc.incident_key}
                    atUnit
                    incident={inc}
                    onOpen={() => onOpen(inc.incident_key)}
                  />
                ))}
              </ul>
            ) : (
              <p className='mt-1 text-sm text-muted-foreground'>
                {t(
                  'No report here now. That does not mean the place is safe.',
                  'No report here now. E no mean say the place safe.'
                )}
              </p>
            )}
          </section>
          {!mine && <OtherUnitCard key={unit.code} unit={unit} />}
        </>
      )}

      <section
        className={cn('mt-5', incident && 'rounded-xl bg-river-soft px-4 pt-4')}
      >
        {incident && (
          <h3 className='font-semibold text-river-text'>
            {t('How we know this', 'How we take know')}
          </h3>
        )}
        <Facts
          items={[
            incident && {
              name: t('Reports', 'Reports'),
              value: formatReportCount(incident.report_count, lang),
              testId: 'map-incident-report-count',
            },
            incident && {
              name: t('Confirmations', 'Who confirm am'),
              value: t(
                `${incident.confirmed_count}, only from observers who did not report it`,
                `${incident.confirmed_count}, only from observers wey no report am`
              ),
            },
            incident && {
              name: t('Official notice', 'Official notice'),
              value:
                incident.notice_check_status === 'matched'
                  ? t('Matched', 'E match')
                  : incident.notice_check_status === 'unverified'
                    ? t('Unverified', 'Unverified')
                    : t('Not checked yet', 'Never check'),
            },
            incident && {
              name: t('Saw it too', 'See am too'),
              value: formatWitnessLabel(incident.witness_count, lang),
            },
            {
              name: t('Observer', 'Observer'),
              value: unit?.observer_present
                ? t('An observer is here now', 'Observer dey here now')
                : t('No observer here yet', 'Observer never reach here'),
            },
            !!allGood && {
              name: t('All good here', 'All good here'),
              value: allGood,
              testId: 'all-good-count',
            },
          ]}
        />
      </section>
      {updatedAt > 0 && (
        <p
          data-testid='place-updated'
          className='mt-4 text-sm text-muted-foreground tabular-nums'
        >
          {t(
            `Updated ${clock(updatedAt)}. We look again every 30 seconds.`,
            `Updated ${clock(updatedAt)}. We dey check again every 30 seconds.`
          )}
        </p>
      )}
    </div>
  )
}
