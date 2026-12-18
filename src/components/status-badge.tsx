import { REPORT_STATUS, type StatusTone } from '@/data/report-status'
import { CheckCircle2 } from 'lucide-react'
import type { IncidentSummary, ReportStatus } from '@/lib/api'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/context/language-provider'
import { Badge } from '@/components/ui/badge'
import { DangerBadge } from '@/components/danger-badge'

const TONES: Record<StatusTone, string> = {
  quiet: 'border-transparent bg-slate-soft text-slate-text',
  good: 'border-transparent bg-secondary text-secondary-foreground',
  waiting: 'border-transparent bg-amber-soft text-amber-text',
  info: 'border-transparent bg-river-soft text-river-text',
  team: 'border-transparent bg-plum-soft text-plum-text',
}

export function StatusBadge({ status }: { status: ReportStatus }) {
  const { t } = useLanguage()
  const { en, pcm, icon: Icon, tone } = REPORT_STATUS[status]
  return (
    <Badge variant='outline' data-status={status} className={TONES[tone]}>
      <Icon aria-hidden />
      {t(en, pcm)}
    </Badge>
  )
}

export function AllClearBadge() {
  return (
    <Badge variant='outline' className={TONES.good}>
      <CheckCircle2 aria-hidden />
      All-Clear
    </Badge>
  )
}

/**
 * The one tag a row may have. Danger word once the problem is confirmed, otherwise
 * where the report stands. The row says the rest in plain words.
 */
export function IncidentTag({ incident }: { incident: IncidentSummary }) {
  if (incident.has_all_clear) return <AllClearBadge />
  const live = incident.status === 'confirmed' || incident.status === 'alerted'
  return live && incident.danger_level !== 'Unconfirmed' ? (
    <DangerBadge level={incident.danger_level} />
  ) : (
    <StatusBadge status={incident.status} />
  )
}

/** The same quiet tone for any other yes/no word, for example an approval */
export function ToneBadge({
  tone,
  className,
  children,
}: {
  tone: StatusTone
  className?: string
  children: React.ReactNode
}) {
  return (
    <Badge variant='outline' className={cn(TONES[tone], className)}>
      {children}
    </Badge>
  )
}
