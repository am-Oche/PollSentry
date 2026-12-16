import { PICTOGRAM_CATEGORIES, SEVERITY_SCALE } from '@/data/pictograms'
import type { ReportStep } from '@/data/report-flow'
import type { ReportDraft } from '@/stores/report-draft-store'
import { useLanguage } from '@/context/language-provider'
import { useSession } from '@/hooks/use-session'
import { NoticeBox } from '@/components/notice-box'
import { UnitPinMap } from '@/components/report-unit-step'
import { LostFileNote } from '@/components/report/report-proof-step'

interface ReportCheckStepProps {
  draft: ReportDraft
  whatHappened: string
  onChange: (patch: Partial<ReportDraft>) => void
  /** Open one step to correct it, then come straight back here */
  onFix: (step: ReportStep) => void
}

/** Every answer on one page, each with its own Change button */
export function ReportCheckStep({
  draft,
  whatHappened,
  onChange,
  onFix,
}: ReportCheckStepProps) {
  const { lang, t } = useLanguage()
  const { demo, role } = useSession()
  const { unit, category, severity, photo, video, voice, anonymous } = draft
  if (!unit || !category || !severity) return null

  // The same words the person tapped in the first step
  const picture = PICTOGRAM_CATEGORIES.find((c) => c.category === category)
  const level = SEVERITY_SCALE.find((s) => s.severity === severity)
  const added = [
    photo && t('Photo', 'Photo'),
    video && t('Video', 'Video'),
    voice && t('Voice note', 'Voice note'),
  ].filter(Boolean)
  const rows: {
    name: string
    value: string
    detail?: string
    step: ReportStep
  }[] = [
    {
      name: t('Problem', 'Wahala'),
      value: picture?.translations[lang]?.shortLabel ?? category,
      step: 'picture',
    },
    {
      name: t('How serious', 'How e serious'),
      value: level?.translations[lang] ?? severity,
      step: 'picture',
    },
    {
      name: t('Polling unit', 'Polling unit'),
      value: unit.name,
      detail: unit.code,
      step: 'unit',
    },
    {
      name: t('What you saw', 'Wetin you see'),
      value: whatHappened,
      step: 'proof',
    },
    {
      name: t('Added', 'Wetin you add'),
      value: added.join(', ') || t('Nothing', 'Nothing'),
      step: 'proof',
    },
  ]

  return (
    <div className='space-y-4'>
      {draft.lostFile && <LostFileNote />}
      {category === 'violence_intimidation' && (
        <NoticeBox tone='danger' data-testid='stay-safe'>
          <strong>{t('Keep your distance.', 'No go near am.')}</strong>{' '}
          {t(
            'Send this only from a safe place. Do not go to another polling unit to vote.',
            'Send this one only from where safe. No go another polling unit go vote.'
          )}
        </NoticeBox>
      )}
      <dl data-testid='report-summary' className='divide-y'>
        {rows.map(({ name, value, detail, step }) => (
          <div key={name} className='flex items-center gap-2 py-2'>
            <div className='min-w-0 flex-1'>
              <dt className='text-sm text-muted-foreground'>{name}</dt>
              <dd className='font-semibold break-words'>
                {value}
                {detail && (
                  <span className='block text-sm font-normal text-muted-foreground tabular-nums'>
                    {detail}
                  </span>
                )}
              </dd>
            </div>
            <dd className='shrink-0'>
              <button
                type='button'
                data-testid={`change-${step}`}
                aria-label={t(`Change: ${name}`, `Change: ${name}`)}
                onClick={() => onFix(step)}
                className='-me-2 inline-flex min-h-12 items-center rounded-lg px-2 text-sm font-semibold text-brand underline underline-offset-4 outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring'
              >
                {t('Change', 'Change')}
              </button>
            </dd>
          </div>
        ))}
      </dl>
      <UnitPinMap unit={unit} category={category} />
      <p data-testid='gate-note' className='font-semibold'>
        {t(
          'A different accredited observer must confirm this before any alert goes out.',
          'Another accredited observer must confirm this one before any alert go out.'
        )}
      </p>

      <label
        data-testid='anonymous-toggle'
        className='flex min-h-14 cursor-pointer items-center gap-3 border-y py-3 font-semibold has-focus-visible:ring-[3px] has-focus-visible:ring-ring'
      >
        <input
          type='checkbox'
          checked={anonymous}
          onChange={(e) => onChange({ anonymous: e.target.checked })}
          className='ps-check'
        />
        {t(
          'Hide my account from observers too',
          'Hide my account from observers too'
        )}
      </label>
      {anonymous ? (
        <p data-testid='anonymous-note' className='text-sm'>
          {t(
            'Observers and the team will not see your account in the app. PollSentry still keeps a private link to it, only so that you cannot confirm your own report. Observers can still see your photo, hear your voice note and watch your video.',
            'Observers and team no go see your account for the app. PollSentry still keep am private, only so you no go confirm your own report. Observers fit still see your photo, hear your voice note and watch your video.'
          )}
        </p>
      ) : (
        <p className='text-sm text-muted-foreground'>
          {t(
            'Voters never see who reported.',
            'Voters no dey ever see who report am.'
          )}
        </p>
      )}
      {demo && role === 'observer' && (
        <p className='text-sm'>
          {t(
            'In the demo, the demo voter sends every report.',
            'For demo, na demo voter dey send every report.'
          )}
        </p>
      )}
    </div>
  )
}
