import {
  BellRing,
  CheckCircle2,
  CircleUser,
  HelpCircle,
  Home,
  MapPin,
  Megaphone,
  ShieldCheck,
} from 'lucide-react'

/** Phone bottom bar: never more than five */
export const TABS = [
  { url: '/home', en: 'Home', pcm: 'Home', icon: Home },
  { url: '/report', en: 'Report', pcm: 'Report', icon: Megaphone },
  { url: '/map', en: 'Map', pcm: 'Map', icon: MapPin },
  { url: '/alerts', en: 'Alerts', pcm: 'Alerts', icon: BellRing },
  { url: '/profile', en: 'Profile', pcm: 'Profile', icon: CircleUser },
] as const

export const CONFIRM_ITEM = {
  url: '/confirm',
  en: 'Confirm',
  pcm: 'Confirm',
  icon: CheckCircle2,
} as const

export const ADMIN_ITEM = {
  url: '/admin',
  en: 'Team admin',
  pcm: 'Team admin',
  icon: ShieldCheck,
} as const

export const HELP_ITEM = {
  url: '/help',
  en: 'Voter help',
  pcm: 'Voter help',
  icon: HelpCircle,
} as const
