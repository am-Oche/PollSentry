import { REPORT_STATUS } from '@/data/report-status'
import type { ReportStatus } from '@/lib/api'
import { useLanguage } from '@/context/language-provider'
import { Badge } from '@/components/ui/badge'

export function StatusBadge({ status }: { status: ReportStatus }) {
  const { t } = useLanguage()
  const { en, pcm, icon: Icon, bg, fg } = REPORT_STATUS[status]
  return (
    <Badge
      variant='outline'
      data-status={status}
      style={{ backgroundColor: bg, color: fg }}
    >
      <Icon />
      {t(en, pcm)}
    </Badge>
  )
}
