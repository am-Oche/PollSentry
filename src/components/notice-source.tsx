import { ExternalLink } from 'lucide-react'
import { type NoticeCheckResponse } from '@/lib/api'
import { useLanguage } from '@/context/language-provider'

/** Notice Checker result. Everything shown comes from the API; nothing is guessed. */
export function NoticeSource({ check }: { check: NoticeCheckResponse }) {
  const { t } = useLanguage()
  const matched = check.result === 'matched'
  const notRecorded = t('Source not recorded', 'Source not recorded')
  const label = 'text-xs font-semibold text-muted-foreground'

  return (
    <div
      data-testid='notice-source'
      className={`space-y-3 rounded-lg border p-3 text-sm ${
        matched ? 'border-green-600/30 bg-green-500/10' : 'bg-muted'
      }`}
    >
      <p className='font-semibold'>
        {matched
          ? t(
              'Matched: we have a saved notice on this topic. Open it and compare it with the report.',
              'Matched: we get saved notice for dis matter. Open am, compare am with the report.'
            )
          : t(
              'Unverified: no saved notice matches this report. That does not mean the report is false.',
              'Unverified: no saved notice match dis report. E no mean say the report na lie.'
            )}
      </p>
      <dl className='space-y-2'>
        <div>
          <dt className={label}>{t('Notice source', 'Notice source')}</dt>
          <dd>{check.notice_title || notRecorded}</dd>
        </div>
        <div>
          <dt className={label}>{t('Source link', 'Source link')}</dt>
          <dd>
            {check.source_url ? (
              <>
                {check.source_domain && <span>{check.source_domain}</span>}
                <a
                  href={check.source_url}
                  target='_blank'
                  rel='noreferrer'
                  className='block text-xs break-all underline'
                >
                  {check.source_url}
                  <ExternalLink className='ms-1 inline size-3' />
                </a>
              </>
            ) : (
              notRecorded
            )}
          </dd>
        </div>
        <div>
          <dt className={label}>{t('Date checked', 'Day dem check am')}</dt>
          <dd>{new Date(check.checked_at).toLocaleString()}</dd>
        </div>
        {check.audit_hash && (
          <div>
            <dt className={label}>
              {t(
                'Log hash of this check (not of the notice)',
                'Log hash for dis check (no be for the notice)'
              )}
            </dt>
            <dd>
              <code className='text-xs break-all'>{check.audit_hash}</code>
            </dd>
          </div>
        )}
      </dl>
    </div>
  )
}
