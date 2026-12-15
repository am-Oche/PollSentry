import {
  BellRing,
  CheckCircle2,
  CircleDashed,
  CircleHelp,
  CircleX,
  type LucideIcon,
} from 'lucide-react'
import type { ReportStatus } from '@/lib/api'

export type StatusTone = 'quiet' | 'good' | 'alert'

/** Words, icon and tone for a report status: tags and lists. */
export const REPORT_STATUS: Record<
  ReportStatus,
  { en: string; pcm: string; icon: LucideIcon; tone: StatusTone }
> = {
  reported: {
    en: 'Not confirmed yet',
    pcm: 'Never confirm',
    icon: CircleHelp,
    tone: 'quiet',
  },
  confirmed: {
    en: 'Confirmed',
    pcm: 'Don confirm',
    icon: CheckCircle2,
    tone: 'good',
  },
  alerted: {
    en: 'Alert sent',
    pcm: 'Alert don go',
    icon: BellRing,
    tone: 'alert',
  },
  rejection_pending_review: {
    en: 'Waiting for 2nd review',
    pcm: 'Dey wait 2nd review',
    icon: CircleDashed,
    tone: 'quiet',
  },
  rejected: {
    en: 'Rejected',
    pcm: 'Dem reject am',
    icon: CircleX,
    tone: 'quiet',
  },
}
