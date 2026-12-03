import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { Download, ShieldAlert } from 'lucide-react'
import { toast } from 'sonner'
import {
  getReportById,
  getReports,
  type ReportStatus,
  type Severity,
} from '@/mocks/api'
import { useAuthStore } from '@/stores/auth-store'
import { useLanguage } from '@/context/language-provider'
import { AuthDialog } from '@/components/auth-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

export const Route = createFileRoute('/admin')({
  component: AdminScreen,
})

function AdminScreen() {
  const { t } = useLanguage()
  const { user } = useAuthStore()
  const [authOpen, setAuthOpen] = useState(false)
  const [statusFilter, setStatusFilter] = useState<'all' | ReportStatus>('all')
  const [severityFilter, setSeverityFilter] = useState<'all' | Severity>('all')
  const [lgaFilter, setLgaFilter] = useState('all')

  const isAdmin = user?.role === 'admin'

  const reportsQuery = useQuery({
    queryKey: ['reports', 'admin', statusFilter, severityFilter, lgaFilter],
    queryFn: () =>
      getReports({
        status: statusFilter === 'all' ? undefined : statusFilter,
        severity: severityFilter === 'all' ? undefined : severityFilter,
        lga: lgaFilter === 'all' ? undefined : lgaFilter,
      }),
    enabled: isAdmin,
  })

  async function handleExportEvidencePack(reportId: string) {
    try {
      const detail = await getReportById(reportId)
      const blob = new Blob([JSON.stringify(detail, null, 2)], {
        type: 'application/json',
      })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `pollsentry-evidence-${reportId}.json`
      a.click()
      URL.revokeObjectURL(url)
      toast.success(t('Evidence pack exported.', 'Evidence pack don download.'))
    } catch {
      toast.error('Export failed')
    }
  }

  if (!isAdmin) {
    return (
      <div className='mx-auto max-w-xl py-8'>
        <Card>
          <CardHeader>
            <CardTitle className='flex items-center gap-2'>
              <ShieldAlert className='size-5' />
              {t('Admin View (PollSentry Team Only)', 'Admin View (PollSentry Team Only)')}
            </CardTitle>
            <CardDescription>
              {t(
                'Sign in with an admin account (e.g. admin@pollsentry.ng) to filter all reports and export evidence packs.',
                'Login with admin account (admin@pollsentry.ng) to see all reports and export evidence pack.'
              )}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button type='button' onClick={() => setAuthOpen(true)}>
              {t('Sign in as Admin', 'Login as Admin')}
            </Button>
          </CardContent>
        </Card>
        <AuthDialog open={authOpen} onOpenChange={setAuthOpen} />
      </div>
    )
  }

  const reports = reportsQuery.data?.items ?? []

  return (
    <div className='mx-auto max-w-5xl space-y-6'>
      <div>
        <h1 className='text-2xl font-bold tracking-tight'>
          {t('Admin Dashboard & Evidence Pack', 'Admin Dashboard & Evidence Pack')}
        </h1>
        <p className='text-sm text-muted-foreground'>
          {t(
            'PollSentry team only. Export report + SHA-256 photo hash + confirmations + notice check + hash-chained audit log.',
            'PollSentry team only. Export report + SHA-256 hash + confirms + notice check + audit log.'
          )}
        </p>
      </div>

      <div className='flex flex-wrap gap-3'>
        <Select
          value={statusFilter}
          onValueChange={(v) => setStatusFilter(v as 'all' | ReportStatus)}
        >
          <SelectTrigger className='w-40'>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value='all'>All statuses</SelectItem>
            <SelectItem value='reported'>Reported</SelectItem>
            <SelectItem value='confirmed'>Confirmed</SelectItem>
            <SelectItem value='alerted'>Alerted</SelectItem>
          </SelectContent>
        </Select>

        <Select
          value={severityFilter}
          onValueChange={(v) => setSeverityFilter(v as 'all' | Severity)}
        >
          <SelectTrigger className='w-36'>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value='all'>All severity</SelectItem>
            <SelectItem value='low'>Low</SelectItem>
            <SelectItem value='medium'>Medium</SelectItem>
            <SelectItem value='high'>High</SelectItem>
            <SelectItem value='critical'>Critical</SelectItem>
          </SelectContent>
        </Select>

        <Select value={lgaFilter} onValueChange={setLgaFilter}>
          <SelectTrigger className='w-40'>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value='all'>All LGAs</SelectItem>
            <SelectItem value='AMAC'>AMAC</SelectItem>
            <SelectItem value='Bwari'>Bwari</SelectItem>
            <SelectItem value='Gwagwalada'>Gwagwalada</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className='space-y-3'>
        {reports.map((rep) => (
          <Card key={rep.id}>
            <CardContent className='flex flex-wrap items-center justify-between gap-4 pt-6'>
              <div className='space-y-1'>
                <div className='flex flex-wrap items-center gap-2'>
                  <span className='font-semibold'>{rep.polling_unit_name}</span>
                  <Badge>{rep.status}</Badge>
                  <Badge variant='outline'>{rep.severity}</Badge>
                </div>
                <p className='text-sm text-muted-foreground'>
                  {rep.what_happened}
                </p>
                <p className='text-xs text-muted-foreground'>
                  {rep.polling_unit_code} · {rep.lga} · SHA-256:{' '}
                  {rep.photo_sha256 ? rep.photo_sha256.slice(0, 16) + '...' : 'none'}
                </p>
              </div>

              <Button
                type='button'
                variant='outline'
                onClick={() => handleExportEvidencePack(rep.id)}
              >
                <Download className='size-4' />
                {t('Export Evidence Pack', 'Export Evidence Pack')}
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
