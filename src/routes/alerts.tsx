import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { CATEGORY_WORDS, SEVERITY_WORDS } from '@/data/labels'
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
  formatReportCount,
  formatWitnessLabel,
  getAlerts,
  mediaUrl,
  toggleWitness,
  type AlertLang,
  type PublicAlert,
} from '@/lib/api'
import { plainError } from '@/lib/plain-error'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/context/language-provider'
import { useSession } from '@/hooks/use-session'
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
import { CategoryChip } from '@/components/category-icon'
import { DangerBadge } from '@/components/danger-badge'
import { PageHeading } from '@/components/page-heading'
import { PillPicker } from '@/components/pill-picker'

export const Route = createFileRoute('/alerts')({
  component: AlertsScreen,
})

const ALERT_LANG_LABELS: Record<AlertLang, string> = {
  pcm: 'Pidgin',
  ha: 'Hausa',
  yo: 'Yoruba',
  ig: 'Igbo',
  en: 'English',
}

function AlertsScreen() {
  const { lang, t } = useLanguage()
  const { demo, token } = useSession()
  const queryClient = useQueryClient()
  // Follows the app language until the person taps another one
  const [chosenLang, setAlertLang] = useState<AlertLang | null>(null)
  const alertLang = chosenLang ?? lang
  const [lgaFilter, setLgaFilter] = useState('all')
  const [puFilter, setPuFilter] = useState('')

  const alertsQuery = useQuery({
    queryKey: ['alerts', alertLang, lgaFilter, demo, Boolean(token)],
    queryFn: () =>
      getAlerts(
        {
          lang: alertLang,
          lga: lgaFilter === 'all' ? undefined : lgaFilter,
        },
        token
      ),
  })

  const witnessMutation = useMutation({
    mutationFn: (reportId: string) => toggleWitness(reportId, token),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['alerts'] })
      queryClient.invalidateQueries({ queryKey: ['reports'] })
      queryClient.invalidateQueries({ queryKey: ['report', res.report_id] })
      toast.success(
        res.witnessed_by_me
          ? t(
              'Added. Your name is not shown.',
              'E don add. Nobody see your name.'
            )
          : t('Removed.', 'E don comot.')
      )
    },
    onError: (err) => {
      toast.error(plainError(err, t))
    },
  })

  function handleWitnessTap(reportId: string) {
    if (!demo && !token) {
      toast.info(
        t(
          'Sign in first. Your name is never shown.',
          'Abeg login first. Nobody go see your name.'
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
    if (
      typeof navigator !== 'undefined' &&
      typeof navigator.share === 'function'
    ) {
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
        t(
          'Alert copied to clipboard for sharing.',
          'Alert don copy so you fit share am.'
        )
      )
    } catch {
      toast.info(shareText)
    }
  }

  return (
    <div className='mx-auto max-w-4xl space-y-6'>
      <PageHeading title={t('Alerts', 'Alerts')}>
        {t(
          'Only confirmed alerts appear here. Nobody can see who reported.',
          'Only confirmed alerts dey here. Nobody fit see who report am.'
        )}
      </PageHeading>

      {/* Filters */}
      <PillPicker
        label={t('Alert language', 'Alert language')}
        testId='alert-lang'
        value={alertLang}
        onChange={setAlertLang}
        options={(Object.keys(ALERT_LANG_LABELS) as AlertLang[]).map(
          (code) => ({ value: code, label: ALERT_LANG_LABELS[code] })
        )}
      />
      <div className='grid gap-3 sm:grid-cols-2'>
        <Select value={lgaFilter} onValueChange={setLgaFilter}>
          <SelectTrigger
            aria-label={t('Choose area (LGA)', 'Choose area (LGA)')}
            className='w-full'
          >
            <SelectValue placeholder='LGA' />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value='all'>{t('Every area', 'Every area')}</SelectItem>
            <SelectItem value='AMAC'>AMAC</SelectItem>
            <SelectItem value='Bwari'>Bwari</SelectItem>
            <SelectItem value='Gwagwalada'>Gwagwalada</SelectItem>
          </SelectContent>
        </Select>

        <Input
          value={puFilter}
          onChange={(e) => setPuFilter(e.target.value)}
          placeholder={t('Search polling unit', 'Search polling unit')}
          aria-label={t('Search polling unit', 'Search polling unit')}
        />
      </div>

      {/* Alert cards */}
      {alertsQuery.isError && (
        <p role='alert' className='rounded-3xl border border-destructive p-4'>
          {plainError(alertsQuery.error, t)}
        </p>
      )}
      <div className='space-y-4'>
        {filteredAlerts.map((alert) => {
          const resolvedAudio = mediaUrl(alert.audio_url)
          const isAllClear = alert.alert_type === 'all_clear'
          return (
            <Card
              key={`${alert.alert_type ?? 'alert'}-${alert.id}`}
              data-testid={isAllClear ? 'all-clear-card' : 'danger-alert-card'}
              data-report={alert.report_id}
            >
              <CardHeader className='gap-3'>
                <div className='flex flex-wrap items-center justify-between gap-2'>
                  <span
                    className={cn(
                      'inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-bold',
                      isAllClear
                        ? 'bg-emerald-700 text-white'
                        : 'bg-sun text-black'
                    )}
                  >
                    {isAllClear ? (
                      <CheckCircle2 aria-hidden className='size-4' />
                    ) : (
                      <BellRing aria-hidden className='size-4' />
                    )}
                    {isAllClear ? 'ALL-CLEAR' : 'ALERT'}
                  </span>
                  <time
                    dateTime={alert.created_at}
                    className='text-sm text-muted-foreground'
                  >
                    {new Date(alert.created_at).toLocaleString([], {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}
                  </time>
                </div>
                <div className='flex items-center gap-3'>
                  <CategoryChip category={alert.category} />
                  <div>
                    <CardTitle className='text-2xl'>
                      {alert.polling_unit_name}
                    </CardTitle>
                    <CardDescription>
                      {t(
                        CATEGORY_WORDS[alert.category].en,
                        CATEGORY_WORDS[alert.category].pcm
                      )}{' '}
                      · {alert.lga}, {alert.state}
                    </CardDescription>
                  </div>
                </div>
                {/* Finished problems show no danger word */}
                {!isAllClear && (
                  <div className='flex flex-wrap items-center gap-2'>
                    {alert.danger_level && (
                      <DangerBadge level={alert.danger_level} />
                    )}
                    <Badge variant='outline'>
                      {t('How serious', 'How e serious')}:{' '}
                      {t(
                        SEVERITY_WORDS[alert.severity].en,
                        SEVERITY_WORDS[alert.severity].pcm
                      )}
                    </Badge>
                    {(alert.report_count ?? 1) > 1 && (
                      <Badge
                        variant='secondary'
                        data-testid='alert-report-count'
                      >
                        {formatReportCount(alert.report_count ?? 1, lang)}
                      </Badge>
                    )}
                  </div>
                )}
              </CardHeader>
              <CardContent className='space-y-4'>
                <p
                  lang={alert.lang}
                  className='text-xl leading-relaxed font-medium'
                >
                  {alert.text}
                </p>

                <p
                  data-testid='alert-witness-count'
                  className='flex items-center gap-2 text-sm text-muted-foreground'
                >
                  <Eye aria-hidden className='size-4' />
                  {formatWitnessLabel(alert.witness_count ?? 0, lang)}
                </p>

                <div className='flex flex-wrap items-center gap-2 max-sm:[&>button]:flex-1'>
                  {!isAllClear && (
                    <Button
                      type='button'
                      variant={alert.witnessed_by_me ? 'default' : 'outline'}
                      aria-pressed={Boolean(alert.witnessed_by_me)}
                      data-testid='alert-witness-button'
                      disabled={witnessMutation.isPending}
                      onClick={() => handleWitnessTap(alert.report_id)}
                    >
                      <Eye className='size-4' />
                      {alert.witnessed_by_me
                        ? t('I saw it too (added)', 'I see am too (don add)')
                        : t('I saw it too', 'I see am too')}
                    </Button>
                  )}

                  {/* Speaker button hidden if human recording is missing */}
                  {resolvedAudio && (
                    <Button
                      type='button'
                      variant='outline'
                      onClick={() => playAudio(resolvedAudio)}
                    >
                      <Volume2 className='size-4' />
                      {t('Hear this alert', 'Hear this alert')}
                    </Button>
                  )}

                  <Button
                    type='button'
                    variant='secondary'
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

        {alertsQuery.isSuccess && filteredAlerts.length === 0 && (
          <Card>
            <CardContent className='py-8 text-center text-sm text-muted-foreground'>
              {t('No alert here now.', 'No alert here now.')}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )
}
