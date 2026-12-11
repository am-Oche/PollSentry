import { useQuery } from '@tanstack/react-query'
import { Link, useLocation } from '@tanstack/react-router'
import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  HelpCircle,
  Home,
  LogIn,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  UserPlus,
} from 'lucide-react'
import { healthCheck } from '@/lib/api'
import { useAuthStore } from '@/stores/auth-store'
import { useDemoStore } from '@/stores/demo-store'
import { useLanguage } from '@/context/language-provider'
import { useLayout } from '@/context/layout-provider'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from '@/components/ui/sidebar'

export function AppSidebar() {
  const { collapsible, variant } = useLayout()
  const { setOpenMobile } = useSidebar()
  const { pathname } = useLocation()
  const { t } = useLanguage()
  const { user } = useAuthStore()
  const { enabled: demoEnabled } = useDemoStore()
  const healthQuery = useQuery({
    queryKey: ['health'],
    queryFn: healthCheck,
    retry: 1,
    staleTime: 30_000,
  })

  const primaryScreens = [
    {
      title: t('0. Landing', '0. Home'),
      url: '/',
      icon: Home,
    },
    {
      title: t('1. Report Problem', '1. Report Problem'),
      url: '/report',
      icon: AlertTriangle,
    },
    {
      title: t('2. Threat Map', '2. Map'),
      url: '/map',
      icon: MapPin,
    },
    {
      title: t('3. Confirm & Check', '3. Confirm & Check'),
      url: '/confirm',
      icon: CheckCircle2,
    },
    {
      title: t('4. Public Alerts', '4. Public Alerts'),
      url: '/alerts',
      icon: BellRing,
    },
  ]

  return (
    <Sidebar collapsible={collapsible} variant={variant}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size='lg' asChild>
              <Link to='/' onClick={() => setOpenMobile(false)}>
                <div className='flex aspect-square size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground'>
                  <ShieldCheck className='size-4' />
                </div>
                <div className='grid flex-1 text-start text-sm leading-tight'>
                  <span className='truncate font-bold'>PollSentry</span>
                  <span className='truncate text-xs text-muted-foreground'>
                    {t('Report · Confirm · Alert', 'Report · Confirm · Alert')}
                  </span>
                </div>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>
            {t('PollSentry Screens', 'PollSentry Screens')}
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {primaryScreens.map((item) => (
                <SidebarMenuItem key={item.url}>
                  <SidebarMenuButton
                    asChild
                    isActive={pathname === item.url}
                    tooltip={item.title}
                  >
                    <Link to={item.url} onClick={() => setOpenMobile(false)}>
                      <item.icon />
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel>
            {t('Voter Help', 'Voter Help')}
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton
                  asChild
                  isActive={pathname === '/help'}
                  tooltip={t('Voter Help (Q&A)', 'Voter Help (Q&A)')}
                >
                  <Link
                    to='/help'
                    data-testid='nav-help-link'
                    onClick={() => setOpenMobile(false)}
                  >
                    <HelpCircle />
                    <span>{t('Help (5 Languages)', 'Help (5 Languages)')}</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel>{t('Team Admin', 'Team Admin')}</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton
                  asChild
                  isActive={pathname === '/admin'}
                  tooltip={t('Admin & Evidence Pack', 'Admin & Evidence Pack')}
                >
                  <Link to='/admin' onClick={() => setOpenMobile(false)}>
                    <ShieldAlert />
                    <span>{t('Admin View', 'Admin View')}</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {!user && !demoEnabled && (
          <SidebarGroup>
            <SidebarGroupLabel>{t('Account', 'Account')}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    asChild
                    isActive={pathname === '/sign-in'}
                    tooltip={t('Sign in', 'Login')}
                  >
                    <Link to='/sign-in' onClick={() => setOpenMobile(false)}>
                      <LogIn />
                      <span>{t('Sign in', 'Login')}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    asChild
                    isActive={pathname === '/sign-up'}
                    tooltip={t('Create account', 'Open account')}
                  >
                    <Link to='/sign-up' onClick={() => setOpenMobile(false)}>
                      <UserPlus />
                      <span>{t('Sign up', 'Register')}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}
      </SidebarContent>

      <SidebarFooter>
        <div className='flex items-center gap-2 px-2 py-1 text-xs text-muted-foreground'>
          <span
            className={
              demoEnabled
                ? 'size-2 rounded-full bg-amber-500'
                : healthQuery.data?.ok
                  ? 'size-2 rounded-full bg-emerald-600'
                  : 'size-2 rounded-full bg-amber-500'
            }
          />
          <span>
            {demoEnabled
              ? t('Demo Mode (Seeded Data)', 'Demo Mode (Seeded Data)')
              : healthQuery.data?.ok
                ? t('Live API connected', 'Live API dey online')
                : healthQuery.isLoading
                  ? t('Checking API...', 'Dey check API...')
                  : t('API unreachable', 'API no reach')}
          </span>
        </div>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
