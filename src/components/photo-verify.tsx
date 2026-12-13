import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { CATEGORY_WORDS } from '@/data/labels'
import { ShieldCheck } from 'lucide-react'
import { getPhotoVerify, type PhotoVerify } from '@/lib/api'
import { useLanguage } from '@/context/language-provider'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'

type Props = {
  reportId: string
  token: string | null
  demo: boolean
}

export function PhotoVerifyButton({ reportId, token, demo }: Props) {
  const { t } = useLanguage()
  const [open, setOpen] = useState(false)
  const { data, isError, isFetching, refetch } = useQuery({
    queryKey: ['photo-verify', reportId, demo, Boolean(token)],
    queryFn: () => getPhotoVerify(reportId, token),
    enabled: open,
    retry: false,
  })

  const blurText: Record<PhotoVerify['blur_status'], string> = {
    faces_blurred: t(
      `Public copy is blurred. Faces hidden: ${data?.faces_blurred_count}`,
      `Public copy dey blurred. Faces wey dem hide: ${data?.faces_blurred_count}`
    ),
    one_face_unblurred: t(
      'One face unblurred by an observer. Any other face found stays blurred.',
      'Observer don unblur one face. Any other face wey dem find still dey blurred.'
    ),
    no_face_blurred: t(
      'Not blurred. No face was found. Please check the photo yourself.',
      'Not blurred. No face dey wey system see. Abeg check the photo yourself.'
    ),
    not_processed: t(
      'Not blurred. This photo could not be processed, so the public cannot see it.',
      'Not blurred. System no fit process dis photo, so public no fit see am.'
    ),
  }

  const rows: [string, string][] = data
    ? [
        [t('Face blur', 'Face blur'), blurText[data.blur_status]],
        [
          t('GPS removed', 'GPS don comot'),
          data.gps_stripped
            ? t('Yes, from the public copy', 'Yes, for public copy')
            : t('No', 'No'),
        ],
        [
          t('Uploaded', 'Time dem upload am'),
          new Date(data.uploaded_at).toLocaleString(),
        ],
        [t('Polling unit', 'Polling unit'), data.polling_unit_name],
        [
          t('Problem type', 'Problem type'),
          t(
            CATEGORY_WORDS[data.category].en,
            CATEGORY_WORDS[data.category].pcm
          ),
        ],
      ]
    : []

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          type='button'
          variant='outline'
          data-testid='photo-verify-button'
          className='w-full'
        >
          <ShieldCheck className='size-4' />
          {t('Verify photo', 'Verify photo')}
        </Button>
      </DialogTrigger>
      <DialogContent
        data-testid='photo-verify-detail'
        className='max-h-[90svh] overflow-y-auto'
      >
        <DialogHeader>
          <DialogTitle>{t('Photo details', 'Photo details')}</DialogTitle>
          <DialogDescription>
            {t(
              'What was saved when this photo was uploaded. It does not prove the report is true.',
              'Wetin dem save when dem upload dis photo. E no mean say the report na true.'
            )}
          </DialogDescription>
        </DialogHeader>

        {data ? (
          <dl className='space-y-3 text-sm'>
            <div>
              <dt className='text-xs font-semibold text-muted-foreground'>
                {t(
                  'Photo fingerprint (SHA-256)',
                  'Photo fingerprint (SHA-256)'
                )}
              </dt>
              <dd>
                <code className='text-xs break-all'>{data.photo_sha256}</code>
              </dd>
            </div>
            {rows.map(([label, value]) => (
              <div key={label}>
                <dt className='text-xs font-semibold text-muted-foreground'>
                  {label}
                </dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        ) : isError && !isFetching ? (
          <div className='space-y-3 text-sm' role='alert'>
            <p>
              {t(
                'Could not load photo details.',
                'Photo details no gree load.'
              )}
            </p>
            <Button type='button' variant='outline' onClick={() => refetch()}>
              {t('Try again', 'Try again')}
            </Button>
          </div>
        ) : (
          <p className='text-sm' role='status'>
            {t('Loading...', 'Dey load...')}
          </p>
        )}
      </DialogContent>
    </Dialog>
  )
}
