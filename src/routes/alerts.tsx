import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import {
  BellRing,
  CheckCircle2,
  Copy,
  Eye,
  Share2,
  Volume2,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  ApiError,
  DANGER_BADGE_CLASS,
  formatReportCount,
  formatWitnessLabel,
  getAlerts,
  mediaUrl,
  toggleWitness,
  type AlertLang,
  type PublicAlert,
} from '@/lib/api'
import { useAuthStore } from '@/stores/auth-store'
import { useDemoStore } from '@/stores/demo-store'
import { useLanguage } from '@/context/language-provider'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

export const Route = createFileRoute('/alerts')({
  component: AlertsScreen,
})

const ALERT_LANG_LABELS: Record<AlertLang, string> = {
  pcm: 'Pidgin (Default)',
  ha: 'Hausa',
  yo: 'Yoruba',
  ig: 'Igbo',
  en: 'English',
}

function AlertsScreen() {
  const { lang, t } = useLanguage()
  const { accessToken } = useAuthStore()
  const { enabled: demoEnabled } = useDemoStore()
  const queryClient = useQueryClient()
  const [alertLang, setAlertLang] = useState<AlertLang>('pcm')
  const [lgaFilter, setLgaFilter] = useState('all')
  const [puFilter, setPuFilter] = useState('')

  const alertsQuery = useQuery({
    queryKey: ['alerts', alertLang, lgaFilter, demoEnabled, Boolean(accessToken)],
    queryFn: () =>
      getAlerts(
        {
          lang: alertLang,
          lga: lgaFilter === 'all' ? undefined : lgaFilter,
        },
        accessToken
      ),
  })

  const witnessMutation = useMutation({
    mutationFn: (reportId: string) => toggleWitness(reportId, accessToken),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['alerts'] })
      queryClient.invalidateQueries({ queryKey: ['reports'] })
      queryClient.invalidateQueries({ queryKey: ['report', res.report_id] })
      toast.success(
        res.witnessed_by_me
          ? t(
              'Recorded: your witness was added (count only, no name shown).',
              'Don record: your witness count don add (nobody fit see your name).'
            )
          : t('Your witness was removed.', 'Your witness don comot.')
      )
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError
          ? err.message
          : t('Could not update witness count.', 'No fit update witness count.')
      )
    },
  })

  function handleWitnessTap(reportId: string) {
    if (!demoEnabled && !accessToken) {
      toast.info(
        t(
          'Sign in first to tap "I saw it too" (prevents spam; your name is never shown).',
          'Abeg login first to tap "I saw it too" (e dey stop spam; nobody go see your name).'
        )
      )
      return
    }
    witnessMutation.mutate(reportId)
  }

  const filteredAlerts = useMemo(() => {
    const q = puFilter.trim().toLowerCase()
    const items = alertsQuery.data?.items ?? []
    if (!q) return items
    return items.filter(
      (a) =>
        a.polling_unit_name.toLowerCase().includes(q) ||
        a.polling_unit_code.toLowerCase().includes(q)
    )
  }, [alertsQuery.data, puFilter])

  function playAudio(url: string) {
    const audio = new Audio(url)
    void audio.play()
  }

  async function handleShareAlert(alert: PublicAlert) {
    const isAllClear = alert.alert_type === 'all_clear'
    const prefix = isAllClear ? 'PollSentry ALL-CLEAR' : 'PollSentry Alert'
    const shareText = `${prefix} (${alert.polling_unit_name}): ${alert.text}`
    const shareUrl = window.location.href
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `PollSentry Alert — ${alert.polling_unit_name}`,
          text: shareText,
          url: shareUrl,
        })
        return
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          return
        }
      }
    }

    try {
      await navigator.clipboard.writeText(`${shareText}\n${shareUrl}`)
      toast.success(
        t('Alert copied to clipboard for sharing.', 'Alert don copy so you fit share am.')
      )
    } catch {
      toast.info(shareText)
    }
  }

  return (
    <div className='mx-auto max-w-4xl space-y-6'>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <div>
          <h1 className='text-2xl font-bold tracking-tight'>
            {t('Screen 4 — Public Voter Alerts', 'Screen 4 — Public Voter Alerts')}
          </h1>
          <p className='text-sm text-muted-foreground'>
            {t(
              'Public, no login needed. Only confirmed alerts appear here. Reporter identity is always hidden.',
              'Public screen, no login needed. Only confirmed alerts dey here. Nobody fit see reporter name.'
            )}
          </p>
        </div>
        <Badge variant='secondary'>
          {t('Confirmed Alerts Only', 'Only Confirmed Alerts')}
        </Badge>
      </div>

      {/* Filters */}
      <div className='grid gap-3 sm:grid-cols-3'>
        <Select
          value={alertLang}
          onValueChange={(v) => setAlertLang(v as AlertLang)}
        >
          <SelectTrigger aria-label='Alert language'>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {(Object.keys(ALERT_LANG_LABELS) as AlertLang[]).map((code) => (
              <SelectItem key={code} value={code}>
                {ALERT_LANG_LABELS[code]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={lgaFilter} onValueChange={setLgaFilter}>
          <SelectTrigger aria-label='Filter by LGA'>
            <SelectValue placeholder='LGA' />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value='all'>{t('All LGAs', 'All LGAs')}</SelectItem>
            <SelectItem value='AMAC'>AMAC</SelectItem>
            <SelectItem value='Bwari'>Bwari</SelectItem>
            <SelectItem value='Gwagwalada'>Gwagwalada</SelectItem>
          </SelectContent>
        </Select>

        <Input
          value={puFilter}
          onChange={(e) => setPuFilter(e.target.value)}
          placeholder={t(
            'Filter by polling unit...',
            'Search polling unit...'
          )}
        />
      </div>

      {/* Alert cards */}
      {alertsQuery.isError && (
        <Card>
          <CardContent className='py-6 text-center text-sm text-destructive'>
            {t(
              'Could not load alerts from the server right now.',
              'Server no load alerts right now.'
            )}
          </CardContent>
        </Card>
      )}
      <div className='space-y-4'>
        {filteredAlerts.map((alert) => {
          const resolvedAudio = mediaUrl(alert.audio_url)
          const isAllClear = alert.alert_type === 'all_clear'
          return (
            <Card
              key={`${alert.alert_type ?? 'alert'}-${alert.id}`}
              data-testid={isAllClear ? 'all-clear-card' : 'danger-alert-card'}
              className={
                isAllClear
                  ? 'border-emerald-600/50 bg-emerald-50/40 dark:bg-emerald-950/20'
                  : 'border-amber-500/45'
              }
            >
              <CardHeader className='pb-2'>
                <div className='flex flex-wrap items-center justify-between gap-2'>
                  <div className='flex flex-wrap items-center gap-2'>
                    {isAllClear ? (
                      <Badge className='bg-emerald-600 text-white hover:bg-emerald-600'>
                        <CheckCircle2 className='me-1 size-3' />
                        ALL-CLEAR · {ALERT_LANG_LABELS[alert.lang]}
                      </Badge>
                    ) : (
                      <Badge className='bg-amber-600 text-white hover:bg-amber-600'>
                        <BellRing className='me-1 size-3' />
                        ALERT · {ALERT_LANG_LABELS[alert.lang]}
                      </Badge>
                    )}
                    <Badge variant='outline'>{alert.severity}</Badge>
                    {(alert.report_count ?? 1) > 1 && (
                      <Badge variant='secondary' data-testid='alert-report-count'>
                        {formatReportCount(alert.report_count ?? 1, lang)}
                      </Badge>
                    )}
                    {alert.danger_level && (
                      <Badge
                        variant='outline'
                        className={DANGER_BADGE_CLASS[alert.danger_level]}
                      >
                        Danger: {alert.danger_level}
                      </Badge>
                    )}
                  </div>
                  <span className='text-xs text-muted-foreground'>
                    {new Date(alert.created_at).toLocaleString()}
                  </span>
                </div>
                <CardTitle className='text-lg'>
                  {alert.polling_unit_name}
                </CardTitle>
                <CardDescription>
                  {alert.polling_unit_code} · {alert.lga}, {alert.state}
                </CardDescription>
              </CardHeader>
              <CardContent className='space-y-4'>
                <p
                  className={
                    isAllClear
                      ? 'rounded-lg border border-emerald-600/20 bg-background/80 p-4 text-base font-medium leading-relaxed'
                      : 'rounded-lg bg-muted/50 p-4 text-base font-medium leading-relaxed'
                  }
                >
                  {alert.text}
                </p>

                <div
                  data-testid='alert-witness-count'
                  className='flex flex-wrap items-center gap-2 text-xs font-medium text-muted-foreground'
                >
                  <Eye className='size-3.5' />
                  <span>
                    {formatWitnessLabel(alert.witness_count ?? 0, lang)}
                  </span>
                </div>

                <div className='flex flex-wrap items-center gap-2'>
                  {!isAllClear && (
                    <Button
                      type='button'
                      size='lg'
                      variant={alert.witnessed_by_me ? 'default' : 'outline'}
                      aria-pressed={Boolean(alert.witnessed_by_me)}
                      data-testid='alert-witness-button'
                      disabled={witnessMutation.isPending}
                      className='h-11'
                      onClick={() => handleWitnessTap(alert.report_id)}
                    >
                      <Eye className='size-4' />
                      {alert.witnessed_by_me
                        ? t('I saw it too (Recorded)', 'I see am too (Added)')
                        : t('I saw it too', 'I see am too')}
                    </Button>
                  )}

                  {/* Speaker button hidden if human recording is missing */}
                  {resolvedAudio && (
                    <Button
                      type='button'
                      size='lg'
                      variant='outline'
                      className='h-11'
                      onClick={() => playAudio(resolvedAudio)}
                    >
                      <Volume2 className='size-4' />
                      {t('Play Human Voice Alert', 'Play Voice Alert')}
                    </Button>
                  )}

                  <Button
                    type='button'
                    size='lg'
                    variant='secondary'
                    className='h-11'
                    onClick={() => handleShareAlert(alert)}
                  >
                    {typeof navigator !== 'undefined' &&
                    typeof navigator.share === 'function' ? (
                      <Share2 className='size-4' />
                    ) : (
                      <Copy className='size-4' />
                    )}
                    {isAllClear
                      ? t('Share All-Clear', 'Share All-Clear')
                      : t('Share Alert', 'Share Alert')}
                  </Button>
                </div>
              </CardContent>
            </Card>
          )
        })}

        {filteredAlerts.length === 0 && (
          <Card>
            <CardContent className='py-8 text-center text-sm text-muted-foreground'>
              {t('No alerts match your filters.', 'No alert match wetin you search.')}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )
}
