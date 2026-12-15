import { ExternalLink } from 'lucide-react'
import { type NoticeCheckResponse } from '@/lib/api'
import { fullTime } from '@/lib/time-ago'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/context/language-provider'
import { Facts } from '@/components/facts'
import { NoticeBox } from '@/components/notice-box'

/** Notice Checker result. Everything shown comes from the API; nothing is guessed. */
export function NoticeSource({ check }: { check: NoticeCheckResponse }) {
  const { t } = useLanguage()
  const matched = check.result === 'matched'
  const notRecorded = t('Source not recorded', 'Source not recorded')

  return (
    <div data-testid='notice-source' className='space-y-2'>
      <NoticeBox className={cn(matched && 'border-primary')}>
        <strong>
          {matched
            ? t('Matched.', 'Matched.')
            : t('Unverified.', 'Unverified.')}
        </strong>{' '}
        {matched
          ? t(
              'We have a saved notice on this topic. Open it and compare it with the report.',
              'We get saved notice for dis matter. Open am, compare am with the report.'
            )
          : t(
              'No saved notice matches this report. That does not mean the report is false.',
              'No saved notice match dis report. E no mean say the report na lie.'
            )}
      </NoticeBox>
      <Facts
        items={[
          {
            name: t('Notice source', 'Notice source'),
            value: check.notice_title || notRecorded,
          },
          {
            name: t('Source link', 'Source link'),
            value: check.source_url ? (
              <>
                {check.source_domain}
                <a
                  href={check.source_url}
                  target='_blank'
                  rel='noreferrer'
                  className='flex min-h-11 items-center break-all text-brand underline underline-offset-4'
                >
                  {check.source_url}
                  <ExternalLink aria-hidden className='ms-2 size-4 shrink-0' />
                </a>
              </>
            ) : (
              notRecorded
            ),
          },
          {
            name: t('Date checked', 'Day dem check am'),
            value: fullTime(check.checked_at),
          },
          !!check.audit_hash && {
            name: t('Log hash of this check', 'Log hash for dis check'),
            value: (
              <code className='text-xs break-all'>{check.audit_hash}</code>
            ),
          },
        ]}
      />
    </div>
  )
}
