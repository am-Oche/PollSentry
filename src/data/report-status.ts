import {
  BellRing,
  CheckCircle2,
  CircleDashed,
  CircleHelp,
  CircleX,
  type LucideIcon,
} from 'lucide-react'
import type { ReportStatus } from '@/lib/api'

/** Words, icon and colours for a report status: badges and lists. */
export const REPORT_STATUS: Record<
  ReportStatus,
  { en: string; pcm: string; icon: LucideIcon; bg: string; fg: string }
> = {
  reported: {
    en: 'Not confirmed yet',
    pcm: 'Never confirm',
    icon: CircleHelp,
    bg: '#f1f2ee',
    fg: '#14201a',
  },
  confirmed: {
    en: 'Confirmed',
    pcm: 'Don confirm',
    icon: CheckCircle2,
    bg: '#fff1bf',
    fg: '#3d2c00',
  },
  alerted: {
    en: 'Alert sent',
    pcm: 'Alert don go',
    icon: BellRing,
    bg: '#0b5a3a',
    fg: '#ffffff',
  },
  rejection_pending_review: {
    en: 'Waiting for 2nd review',
    pcm: 'Dey wait 2nd review',
    icon: CircleDashed,
    bg: '#f1f2ee',
    fg: '#14201a',
  },
  rejected: {
    en: 'Rejected',
    pcm: 'Dem reject am',
    icon: CircleX,
    bg: '#e5e7eb',
    fg: '#374151',
  },
}
