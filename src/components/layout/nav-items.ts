import {
  BellRing,
  CheckCircle2,
  CircleUser,
  FileClock,
  HelpCircle,
  Home,
  Megaphone,
  Menu,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react'
import type { Role } from '@/lib/api'

export interface NavItem {
  url:
    | '/home'
    | '/alerts'
    | '/report'
    | '/confirm'
    | '/my-report'
    | '/admin'
    | '/help'
    | '/profile'
  en: string
  pcm: string
  icon: LucideIcon
}

const HOME: NavItem = { url: '/home', en: 'Home', pcm: 'Home', icon: Home }
const ALERTS: NavItem = {
  url: '/alerts',
  en: 'Alerts',
  pcm: 'Alerts',
  icon: BellRing,
}
const CONFIRM: NavItem = {
  url: '/confirm',
  en: 'Confirm',
  pcm: 'Confirm',
  icon: CheckCircle2,
}
const MY_REPORT: NavItem = {
  url: '/my-report',
  en: 'My Report',
  pcm: 'My Report',
  icon: FileClock,
}
const ADMIN: NavItem = {
  url: '/admin',
  en: 'Team admin',
  pcm: 'Team admin',
  icon: ShieldCheck,
}
const HELP: NavItem = {
  url: '/help',
  en: 'Voter help',
  pcm: 'Voter help',
  icon: HelpCircle,
}

/** REPORT is a button, not a place: it stands in the middle of the phone bar */
export const REPORT_ITEM: NavItem = {
  url: '/report',
  en: 'Report',
  pcm: 'Report',
  icon: Megaphone,
}

/** Phone bottom bar without REPORT: two places on each side of it */
export function phoneTabs(role: Role | null): NavItem[] {
  const work =
    role === 'observer'
      ? CONFIRM
      : role === 'admin'
        ? { ...ADMIN, en: 'Team', pcm: 'Team' }
        : MY_REPORT
  return [
    HOME,
    ALERTS,
    work,
    { url: '/profile', en: 'More', pcm: 'More', icon: Menu },
  ]
}

/** Laptop side menu: everything, REPORT is a button above it */
export function sideItems(role: Role | null): NavItem[] {
  return [
    HOME,
    ALERTS,
    ...(role === 'observer' || role === 'admin' ? [CONFIRM] : []),
    ...(role === 'admin' ? [ADMIN] : [MY_REPORT]),
    HELP,
    { url: '/profile', en: 'Profile', pcm: 'Profile', icon: CircleUser },
  ]
}

/** Which phone tab is lit. Pages that live inside More keep More lit. */
export function activePhoneTab(
  pathname: string,
  role: Role | null
): NavItem['url'] {
  if (pathname.startsWith('/report')) return '/report'
  const tab = phoneTabs(role).find(({ url }) => pathname.startsWith(url))
  if (tab) return tab.url
  if (role === 'admin' && pathname.startsWith('/confirm')) return '/admin'
  return '/profile'
}
