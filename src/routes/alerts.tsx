import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { DANGER_TINT } from '@/data/danger'
import { CATEGORY_WORDS } from '@/data/labels'
import { ArrowLeft, BellRing, CheckCircle2, Search } from 'lucide-react'
import { useAlertReadStore } from '@/stores/alert-read-store'
import {
  getAlerts,
  getIncidents,
  type AlertLang,
  type PublicAlert,
} from '@/lib/api'
import { clock, timeAgo } from '@/lib/time-ago'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/context/language-provider'
import { useIsPhone } from '@/hooks/use-is-phone'
import { alertKey } from '@/hooks/use-nav-counts'
import { REFRESH_MS, useNow } from '@/hooks/use-now'
import { useSession } from '@/hooks/use-session'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { AlertDetail } from '@/components/alert-detail'
import { DangerBadge } from '@/components/danger-badge'
import { FilterPanel } from '@/components/filter-panel'
import { LanguageSelect } from '@/components/language-select'
import { LoadingRows, LoadProblem, StaleNote } from '@/components/load-problem'
import { NoticeBox } from '@/components/notice-box'
import { PageHeading } from '@/components/page-heading'
import { Segmented } from '@/components/segmented'

export const Route = createFileRoute('/alerts')({
  validateSearch: (search: Record<string, unknown>): { alert?: string } =>
    typeof search.alert === 'string' ? { alert: search.alert } : {},
  component: AlertsScreen,
})

const ALERT_LANGS: { value: AlertLang; label: string }[] = [
  { value: 'pcm', label: 'Pidgin' },
  { value: 'ha', label: 'Hausa' },
  { value: 'yo', label: 'Yoruba' },
  { value: 'ig', label: 'Igbo' },
  { value: 'en', label: 'English' },
]
const AREAS = ['AMAC', 'Bwari', 'Gwagwalada']

function AlertsScreen() {
  const { lang, t } = useLanguage()
  const { demo, token } = useSession()
  const isPhone = useIsPhone()
  useNow()
  const { alert: openKey } = Route.useSearch()
  // Follows the app language until the person picks another one
  const [chosenLang, setAlertLang] = useState<AlertLang | null>(null)
  const alertLang = chosenLang ?? lang
  const [area, setArea] = useState('all')
  const [words, setWords] = useState('')
  const [show, setShow] = useState<'all' | 'unread'>('all')
  const [filterOpen, setFilterOpen] = useState(false)

  const alertsQuery = useQuery({
    queryKey: ['alerts', alertLang, area, demo, Boolean(token)],
    queryFn: () =>
      getAlerts(
        { lang: alertLang, lga: area === 'all' ? undefined : area },
        token
      ),
    refetchInterval: REFRESH_MS,
  })
  // The map's own list: only for "First reported". The page works without it.
  const incidentsQuery = useQuery({
    queryKey: ['incidents', 'all', 'all', demo, Boolean(token)],
    queryFn: () => getIncidents(undefined, token),
  })

  const { read, markRead } = useAlertReadStore()
  const items = useMemo(() => alertsQuery.data?.items ?? [], [alertsQuery.data])
  const unread = items.filter((a) => !read.includes(alertKey(a)))

  const opened = items.find((a) => alertKey(a) === openKey)
  // An alert is read when the person opens it, not when the list loads
  const readKey = opened && alertKey(opened)
  useEffect(() => {
    if (!readKey) return
    markRead([readKey])
    window.scrollTo(0, 0)
  }, [readKey, markRead])

  const q = words.trim().toLowerCase()
  const shown = (show === 'unread' ? unread : items).filter(
    (a) =>
      !q ||
      a.polling_unit_name.toLowerCase().includes(q) ||
      a.polling_unit_code.toLowerCase().includes(q)
  )
  const filterCount = Number(area !== 'all') + Number(alertLang !== lang)

  const detail = (alert: PublicAlert) => (
    <AlertDetail
      key={alertKey(alert)}
      alert={alert}
      allClear={
        alert.alert_type === 'all_clear'
          ? undefined
          : items.find(
              (a) =>
                a.alert_type === 'all_clear' && a.report_id === alert.report_id
            )
      }
      first={
        alert.alert_type === 'all_clear'
          ? items.find(
              (a) =>
                a.alert_type !== 'all_clear' && a.report_id === alert.report_id
            )
          : undefined
      }
      incident={incidentsQuery.data?.items.find((i) =>
        i.report_ids.includes(alert.report_id)
      )}
    />
  )

  if (isPhone && opened) {
    return (
      <div className='space-y-4'>
        <Button asChild variant='ghost' className='-ms-3 -mt-3 px-3'>
          <Link to='/alerts' data-testid='alert-back'>
            <ArrowLeft />
            {t('All alerts', 'All alerts')}
          </Link>
        </Button>
        {detail(opened)}
      </div>
    )
  }

  const inPane = opened ?? shown[0]

  return (
    <div className='space-y-5'>
      <PageHeading
        title={t('Alerts', 'Alerts')}
        aside={
          <div className='flex w-full gap-2 sm:w-auto'>
            <div className='relative min-w-0 flex-1 sm:w-72'>
              <Search
                aria-hidden
                className='absolute top-3.5 left-3 size-5 text-muted-foreground'
              />
              <Input
                type='search'
                className='ps-10'
                value={words}
                onChange={(e) => setWords(e.target.value)}
                placeholder={t('Polling unit', 'Polling unit')}
                aria-label={t('Search polling unit', 'Search polling unit')}
              />
            </div>
            <FilterPanel
              open={filterOpen}
              onOpenChange={setFilterOpen}
              title={t('Filter alerts', 'Filter alerts')}
              label={
                filterCount
                  ? `${t('Filter', 'Filter')} (${filterCount})`
                  : t('Filter', 'Filter')
              }
              active={filterCount > 0}
            >
              <div data-tour-keeps-playing className='space-y-4'>
                <div className='space-y-2'>
                  <Label>{t('Alert language', 'Alert language')}</Label>
                  <LanguageSelect
                    label={t('Alert language', 'Alert language')}
                    testId='alert-lang'
                    value={alertLang}
                    onChange={setAlertLang}
                    options={ALERT_LANGS}
                  />
                </div>
                <div className='space-y-2'>
                  <Label>{t('Area (LGA)', 'Area (LGA)')}</Label>
                  <Select value={area} onValueChange={setArea}>
                    <SelectTrigger
                      aria-label={t('Choose area (LGA)', 'Choose area (LGA)')}
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value='all'>
                        {t('Every area', 'Every area')}
                      </SelectItem>
                      {AREAS.map((name) => (
                        <SelectItem key={name} value={name}>
                          {name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                {filterCount > 0 && (
                  <Button
                    type='button'
                    variant='ghost'
                    className='-ms-3 px-3'
                    onClick={() => {
                      setArea('all')
                      setAlertLang(null)
                    }}
                  >
                    {t('Clear filter', 'Clear filter')}
                  </Button>
                )}
              </div>
            </FilterPanel>
          </div>
        }
      >
        {t(
          'Only problems an observer confirmed. Nobody can see who reported.',
          'Only wahala wey observer don confirm. Nobody fit see who report am.'
        )}
      </PageHeading>

      {openKey && alertsQuery.isSuccess && !opened && (
        <NoticeBox>
          {t(
            'That alert is not in this list. Clear the filter, or pick another one.',
            'That alert no dey this list. Clear the filter, or pick another one.'
          )}
        </NoticeBox>
      )}

      <div className='lg:grid lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:items-start lg:gap-10'>
        <div>
          <div className='flex min-h-12 flex-wrap items-center justify-between gap-2'>
            <Segmented
              className='w-56'
              label={t('Which alerts', 'Which alerts')}
              testId='alerts-show'
              value={show}
              onChange={setShow}
              options={[
                { value: 'all', label: t('All', 'All') },
                {
                  value: 'unread',
                  label: `${t('Unread', 'Unread')} (${unread.length})`,
                },
              ]}
            />
            {unread.length > 0 && (
              <Button
                type='button'
                variant='ghost'
                className='-me-3 px-3'
                data-testid='alerts-read-all'
                onClick={() => markRead(unread.map(alertKey))}
              >
                {t('Mark all read', 'Mark all read')}
              </Button>
            )}
          </div>

          <div className='mt-4'>
            {alertsQuery.isPending && <LoadingRows />}
            {alertsQuery.isError && alertsQuery.data && (
              <div className='mb-4'>
                <StaleNote
                  error={alertsQuery.error}
                  at={alertsQuery.dataUpdatedAt}
                  busy={alertsQuery.isFetching}
                  onRetry={() => void alertsQuery.refetch()}
                />
              </div>
            )}
            {alertsQuery.isError && !alertsQuery.data && (
              <LoadProblem
                error={alertsQuery.error}
                busy={alertsQuery.isFetching}
                onRetry={() => void alertsQuery.refetch()}
              />
            )}
            {alertsQuery.data && !shown.length && (
              <p data-testid='alerts-empty' className='border-y py-5'>
                {q
                  ? t(
                      `No alert for “${words.trim()}”. Check the spelling.`,
                      `No alert for “${words.trim()}”. Check the spelling.`
                    )
                  : show === 'unread' && items.length
                    ? t(
                        'You have read every alert.',
                        'You don read every alert.'
                      )
                    : area !== 'all'
                      ? t(
                          `No alert in ${area} now. Other areas may have one.`,
                          `No alert for ${area} now. Other area fit get.`
                        )
                      : t(
                          'No alert here now. That does not mean every place is safe.',
                          'No alert here now. E no mean say everywhere safe.'
                        )}
              </p>
            )}
            {shown.length > 0 && (
              <ul className='divide-y border-y'>
                {shown.map((alert) => (
                  <AlertRow
                    key={alertKey(alert)}
                    alert={alert}
                    over={items.some(
                      (a) =>
                        a.alert_type === 'all_clear' &&
                        a.report_id === alert.report_id
                    )}
                    isNew={!read.includes(alertKey(alert))}
                    chosen={!isPhone && inPane === alert}
                  />
                ))}
              </ul>
            )}
            {alertsQuery.isSuccess && (
              <p
                data-testid='alerts-updated'
                className='mt-3 text-sm text-muted-foreground'
              >
                {demo && t('Sample data. ', 'Sample data. ')}
                {t(
                  `Last checked ${clock(alertsQuery.dataUpdatedAt)}`,
                  `Last check ${clock(alertsQuery.dataUpdatedAt)}`
                )}
              </p>
            )}
          </div>
        </div>

        {!isPhone && inPane && (
          <div className='sticky top-28 max-h-[calc(100svh-8rem)] overflow-y-auto rounded-xl border bg-card p-6'>
            {detail(inPane)}
          </div>
        )}
      </div>
    </div>
  )
}

function AlertRow({
  alert,
  over,
  isNew,
  chosen,
}: {
  alert: PublicAlert
  /** An All-Clear was sent for the same report */
  over: boolean
  isNew: boolean
  chosen: boolean
}) {
  const { t } = useLanguage()
  const isAllClear = alert.alert_type === 'all_clear'
  const Icon = isAllClear ? CheckCircle2 : BellRing
  return (
    <li
      data-testid={isAllClear ? 'all-clear-card' : 'danger-alert-card'}
      data-report={alert.report_id}
    >
      <Link
        to='/alerts'
        search={{ alert: alertKey(alert) }}
        aria-current={chosen || undefined}
        className={cn(
          'flex press-row items-start gap-3 border-s-4 border-transparent py-4 ps-3 pe-2 outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-inset max-lg:border-0 max-lg:px-0',
          chosen && 'border-primary bg-accent'
        )}
      >
        <Icon
          aria-hidden
          className='mt-0.5 size-5 shrink-0 text-brand'
          style={
            isAllClear || over
              ? undefined
              : { color: DANGER_TINT[alert.danger_level ?? 'Unconfirmed'].fg }
          }
        />
        <span className='min-w-0 flex-1'>
          <span className='flex items-baseline justify-between gap-3'>
            <span
              className={cn(
                'min-w-0 break-words',
                isNew ? 'font-bold' : 'font-semibold'
              )}
            >
              {alert.polling_unit_name}
            </span>
            {isNew && (
              <span
                data-testid='alert-new'
                className='flex shrink-0 items-center gap-1.5 text-sm font-semibold text-brand'
              >
                <span aria-hidden className='size-2 rounded-full bg-primary' />
                {t('New', 'New')}
              </span>
            )}
          </span>
          <span className='block text-sm text-muted-foreground'>
            {isAllClear
              ? 'All-Clear'
              : t(
                  CATEGORY_WORDS[alert.category].en,
                  CATEGORY_WORDS[alert.category].pcm
                )}{' '}
            · {alert.lga} · {timeAgo(alert.created_at, t)}
          </span>
          <span lang={alert.lang} className='mt-1.5 line-clamp-3'>
            {alert.text}
          </span>
          {!isAllClear && over && (
            <span className='mt-2 block text-sm font-semibold text-brand'>
              {t('Over: All-Clear sent', 'E don finish: All-Clear don go')}
            </span>
          )}
          {!over &&
            alert.danger_level &&
            alert.danger_level !== 'Unconfirmed' && (
              <span className='mt-2 block'>
                <DangerBadge level={alert.danger_level} />
              </span>
            )}
        </span>
      </Link>
    </li>
  )
}
