import { useState } from 'react'
import { Link, useLocation } from '@tanstack/react-router'
import { DANGER_TINT } from '@/data/danger'
import { CATEGORY_WORDS } from '@/data/labels'
import { BellRing, CheckCircle2 } from 'lucide-react'
import { useAlertReadStore } from '@/stores/alert-read-store'
import { useDemoStore } from '@/stores/demo-store'
import { clock } from '@/lib/time-ago'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/context/language-provider'
import { alertKey, usePublicAlerts } from '@/hooks/use-nav-counts'
import { useSession } from '@/hooks/use-session'
import { Button } from '@/components/ui/button'

/**
 * An alert or All-Clear that arrives while the app is open: one calm line under the
 * top bar, never over the page and never with sound. Several become one. Closing it
 * deletes nothing: the alert stays new in Alerts and stays on the map.
 */
export function AlertArrival() {
  const { t } = useLanguage()
  const { demo, role } = useSession()
  const { pathname } = useLocation()
  const guided = useDemoStore((s) => s.enabled && s.tour.open)
  const { data } = usePublicAlerts()
  const read = useAlertReadStore((s) => s.read)
  // What was there before, for sample data and real data apart
  const [known, setKnown] = useState<{ demo: boolean; keys: string[] }>()

  if (data && known?.demo !== demo) {
    setKnown({ demo, keys: data.items.map(alertKey) })
  }
  // Observers have their own list to work from, and they sent it themselves
  if (guided || role === 'observer' || role === 'admin') return null
  if (!data || known?.demo !== demo || pathname === '/alerts') return null
  const fresh = data.items.filter(
    (a) => !known.keys.includes(alertKey(a)) && !read.includes(alertKey(a))
  )
  if (!fresh.length) return <div role='status' />

  const [alert] = [...fresh].sort((a, b) =>
    b.created_at.localeCompare(a.created_at)
  )
  const isAllClear = alert.alert_type === 'all_clear'
  const Icon = isAllClear ? CheckCircle2 : BellRing
  const danger = alert.danger_level ?? 'Unconfirmed'
  const look = isAllClear
    ? { background: 'var(--secondary)' }
    : {
        background: DANGER_TINT[danger].bg,
        borderColor: DANGER_TINT[danger].bar,
      }
  const more = fresh.length - 1
  return (
    <div role='status'>
      <section
        key={alertKey(alert)}
        data-testid='alert-arrival'
        data-type={isAllClear ? 'all_clear' : 'alert'}
        style={look}
        className='ps-page border-s-4 border-primary'
      >
        <div
          className={cn(
            'mx-auto flex flex-wrap items-center gap-x-3 px-4 pt-2 sm:pb-2',
            pathname === '/home' ? 'lg:px-8' : 'max-w-[70rem]'
          )}
        >
          <Icon
            aria-hidden
            className='size-5 shrink-0 self-start text-brand'
            style={isAllClear ? undefined : { color: DANGER_TINT[danger].fg }}
          />
          <p className='min-w-0 flex-1 basis-60 text-sm'>
            <span className='font-bold'>
              {isAllClear
                ? 'All-Clear'
                : danger !== 'Unconfirmed'
                  ? `${t('Alert', 'Alert')}: ${danger}`
                  : t('Alert', 'Alert')}
            </span>{' '}
            · <span className='font-semibold'>{alert.polling_unit_name}</span>
            <span className='block'>
              {t(
                CATEGORY_WORDS[alert.category].en,
                CATEGORY_WORDS[alert.category].pcm
              )}{' '}
              · {clock(alert.created_at)}
              {more > 0 && ` · ${t(`${more} more new`, `${more} more new`)}`}
            </span>
          </p>
          <div className='-mx-3 flex max-sm:w-full max-sm:ps-8'>
            <Button asChild variant='ghost' className='px-3'>
              <Link to='/alerts' search={{ alert: alertKey(alert) }}>
                {t('Read it', 'Read am')}
              </Link>
            </Button>
            <Button asChild variant='ghost' className='px-3'>
              <Link to='/home' search={{ report: alert.report_id }}>
                {t('See on map', 'See am for map')}
              </Link>
            </Button>
            <Button
              type='button'
              variant='ghost'
              className='px-3'
              data-testid='alert-arrival-close'
              onClick={() => setKnown({ demo, keys: data.items.map(alertKey) })}
            >
              {t('Close', 'Close')}
            </Button>
          </div>
        </div>
      </section>
    </div>
  )
}
