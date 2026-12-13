import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, createFileRoute } from '@tanstack/react-router'
import {
  type ColumnDef,
  type SortingState,
  type VisibilityState,
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from '@tanstack/react-table'
import { CATEGORY_WORDS, SEVERITY_WORDS } from '@/data/labels'
import { REPORT_STATUS } from '@/data/report-status'
import { Download, ShieldAlert } from 'lucide-react'
import { toast } from 'sonner'
import {
  exportEvidencePack,
  formatWitnessLabel,
  getAdminObserverCheckins,
  getAdminReports,
  type ReportStatus,
  type ReportSummary,
  type Severity,
} from '@/lib/api'
import { plainError } from '@/lib/plain-error'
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  DataTableColumnHeader,
  DataTablePagination,
} from '@/components/data-table'
import { DataTableViewOptions } from '@/components/data-table/view-options'
import { ObserverApprovals } from '@/components/observer-approvals'
import { PageHeading } from '@/components/page-heading'
import { StatTile } from '@/components/stat-tile'
import { StatusBadge } from '@/components/status-badge'

export const Route = createFileRoute('/admin')({
  component: AdminScreen,
})

function AdminScreen() {
  const { lang, t } = useLanguage()
  const { demo, role, token } = useSession()

  const [statusFilter, setStatusFilter] = useState<'all' | ReportStatus>('all')
  const [severityFilter, setSeverityFilter] = useState<'all' | Severity>('all')
  const [lgaFilter, setLgaFilter] = useState('all')
  const [sorting, setSorting] = useState<SortingState>([])
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({})
  const [exportingId, setExportingId] = useState<string | null>(null)

  const isAdmin = role === 'admin'

  const reportsQuery = useQuery({
    queryKey: [
      'admin',
      'reports',
      statusFilter,
      severityFilter,
      lgaFilter,
      demo,
      token,
    ],
    queryFn: () =>
      getAdminReports(
        {
          status: statusFilter === 'all' ? undefined : statusFilter,
          severity: severityFilter === 'all' ? undefined : severityFilter,
          lga: lgaFilter === 'all' ? undefined : lgaFilter,
        },
        token
      ),
    enabled: isAdmin,
  })

  const checkinsQuery = useQuery({
    queryKey: ['admin', 'observer-checkins', token],
    queryFn: () => getAdminObserverCheckins(token),
    // The demo has no list of who checked in
    enabled: isAdmin && !demo,
  })

  async function handleExportEvidencePack(reportId: string) {
    setExportingId(reportId)
    try {
      const pack = await exportEvidencePack(reportId, token)
      const blob = new Blob([JSON.stringify(pack, null, 2)], {
        type: 'application/json',
      })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `pollsentry-evidence-${reportId}.json`
      a.click()
      URL.revokeObjectURL(url)
      toast.success(t('Proof file saved.', 'Proof file don save.'))
    } catch (err) {
      toast.error(plainError(err, t))
    } finally {
      setExportingId(null)
    }
  }

  const reports = reportsQuery.data?.items ?? []
  const statusCounts = reportsQuery.data?.status_counts ?? {}

  const columns = useMemo<ColumnDef<ReportSummary>[]>(
    () => [
      {
        accessorKey: 'polling_unit_name',
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            title={t('Polling Unit', 'Polling Unit')}
          />
        ),
        cell: ({ row }) => (
          <div className='max-w-52 truncate font-medium'>
            <div>{row.original.polling_unit_name}</div>
            <div className='text-xs text-muted-foreground'>
              {row.original.polling_unit_code} · {row.original.lga}
            </div>
          </div>
        ),
      },
      {
        accessorKey: 'category',
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            title={t('Problem', 'Wahala')}
          />
        ),
        cell: ({ row }) => (
          <span>
            {t(
              CATEGORY_WORDS[row.original.category].en,
              CATEGORY_WORDS[row.original.category].pcm
            )}
          </span>
        ),
      },
      {
        accessorKey: 'status',
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title='Status' />
        ),
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        accessorKey: 'severity',
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            title={t('How serious', 'How e serious')}
          />
        ),
        cell: ({ row }) => (
          <Badge variant='outline'>
            {t(
              SEVERITY_WORDS[row.original.severity].en,
              SEVERITY_WORDS[row.original.severity].pcm
            )}
          </Badge>
        ),
      },
      {
        accessorKey: 'witness_count',
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            title={t('Saw it too', 'See am too')}
          />
        ),
        cell: ({ row }) => (
          <span className='text-xs font-medium text-muted-foreground'>
            {formatWitnessLabel(row.original.witness_count ?? 0, lang)}
          </span>
        ),
      },
      {
        accessorKey: 'photo_sha256',
        header: t('Photo fingerprint', 'Photo fingerprint'),
        cell: ({ row }) => (
          <code className='text-xs text-muted-foreground'>
            {row.original.photo_sha256
              ? `${row.original.photo_sha256.slice(0, 12)}...`
              : 'none'}
          </code>
        ),
      },
      {
        id: 'actions',
        header: t('Proof file', 'Proof file'),
        cell: ({ row }) => (
          <Button
            type='button'
            size='sm'
            variant='outline'
            disabled={demo || exportingId === row.original.id}
            onClick={() => handleExportEvidencePack(row.original.id)}
          >
            <Download className='size-4' />
            {t('Save proof file', 'Save proof file')}
          </Button>
        ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [exportingId, t, demo, token]
  )

  const table = useReactTable({
    data: reports,
    columns,
    state: {
      sorting,
      columnVisibility,
    },
    onSortingChange: setSorting,
    onColumnVisibilityChange: setColumnVisibility,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  })

  if (!isAdmin) {
    return (
      <div
        data-testid='team-only'
        className='mx-auto max-w-xl rounded-4xl border glass bg-card p-6 text-center'
      >
        <ShieldAlert aria-hidden className='mx-auto size-12 text-sun-text' />
        <h1 className='mt-3 text-2xl font-bold'>
          {t(
            'This page is for the PollSentry team',
            'This page na for PollSentry team'
          )}
        </h1>
        <Button asChild size='lg' className='mt-5'>
          {role ? (
            <Link to='/home'>{t('Go to Home', 'Go Home')}</Link>
          ) : (
            <Link to='/sign-in'>{t('Sign in', 'Login')}</Link>
          )}
        </Button>
      </div>
    )
  }

  return (
    <div className='mx-auto max-w-6xl space-y-6'>
      <PageHeading title={t('Team admin', 'Team admin')}>
        {demo
          ? t(
              'Demo reports only. Proof files and observer check-in names are only in the real app.',
              'Na demo report only. Proof file and observer check-in names dey only for the real app.'
            )
          : t(
              'Every report, its status, and who checked in.',
              'Every report, the status, and who check in.'
            )}
      </PageHeading>

      {/* Live status counts from GET /admin/reports */}
      <div
        data-testid='admin-totals'
        className='grid grid-cols-2 gap-3 md:grid-cols-5'
      >
        <StatTile
          label={t('All reports', 'All reports')}
          value={reportsQuery.data?.total}
          className='max-md:col-span-2'
        />
        {(['reported', 'confirmed', 'alerted', 'rejected'] as const).map(
          (st) => (
            <StatTile
              key={st}
              label={t(REPORT_STATUS[st].en, REPORT_STATUS[st].pcm)}
              value={reportsQuery.data && (statusCounts[st] ?? 0)}
            />
          )
        )}
      </div>

      {!demo && <ObserverApprovals token={token} />}

      {reportsQuery.isError && (
        <p role='alert' className='rounded-3xl border border-destructive p-4'>
          {plainError(reportsQuery.error, t)}
        </p>
      )}

      {/* Filters + Column visibility toolbar */}
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <div className='flex flex-wrap gap-3 max-sm:w-full'>
          <Select
            value={statusFilter}
            onValueChange={(v) => setStatusFilter(v as 'all' | ReportStatus)}
          >
            <SelectTrigger
              aria-label={t('Filter by status', 'Filter by status')}
              className='w-full sm:w-44'
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value='all'>
                {t('Every status', 'Every status')}
              </SelectItem>
              {(Object.keys(REPORT_STATUS) as ReportStatus[]).map((st) => (
                <SelectItem key={st} value={st}>
                  {t(REPORT_STATUS[st].en, REPORT_STATUS[st].pcm)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={severityFilter}
            onValueChange={(v) => setSeverityFilter(v as 'all' | Severity)}
          >
            <SelectTrigger
              aria-label={t('Filter by severity', 'Filter by severity')}
              className='w-full sm:w-44'
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value='all'>{t('Any level', 'Any level')}</SelectItem>
              {(Object.keys(SEVERITY_WORDS) as Severity[]).map((level) => (
                <SelectItem key={level} value={level}>
                  {t(SEVERITY_WORDS[level].en, SEVERITY_WORDS[level].pcm)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={lgaFilter} onValueChange={setLgaFilter}>
            <SelectTrigger
              aria-label={t('Filter by LGA', 'Filter by LGA')}
              className='w-full sm:w-44'
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value='all'>
                {t('Every area', 'Every area')}
              </SelectItem>
              <SelectItem value='AMAC'>AMAC</SelectItem>
              <SelectItem value='Bwari'>Bwari</SelectItem>
              <SelectItem value='Gwagwalada'>Gwagwalada</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <DataTableViewOptions table={table} />
      </div>

      {/* shadcn-admin Data Table */}
      <div className='space-y-4'>
        <div className='overflow-hidden rounded-2xl border'>
          <Table>
            <TableHeader>
              {table.getHeaderGroups().map((headerGroup) => (
                <TableRow key={headerGroup.id}>
                  {headerGroup.headers.map((header) => (
                    <TableHead key={header.id}>
                      {header.isPlaceholder
                        ? null
                        : flexRender(
                            header.column.columnDef.header,
                            header.getContext()
                          )}
                    </TableHead>
                  ))}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {table.getRowModel().rows.length ? (
                table.getRowModel().rows.map((row) => (
                  <TableRow key={row.id}>
                    {row.getVisibleCells().map((cell) => (
                      <TableCell key={cell.id}>
                        {flexRender(
                          cell.column.columnDef.cell,
                          cell.getContext()
                        )}
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell
                    colSpan={columns.length}
                    className='h-24 text-center text-muted-foreground'
                  >
                    {reportsQuery.isLoading
                      ? t('Loading reports...', 'Loading reports...')
                      : t('No matching reports.', 'No matching reports.')}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>

        <DataTablePagination table={table} />
      </div>

      {/* Who checked in: team only, never in the demo */}
      {!demo && (
        <Card>
          <CardHeader>
            <CardTitle className='text-lg'>
              {t('Observer check-ins', 'Observer check-ins')}
            </CardTitle>
            <CardDescription>
              {t(
                'Only the team sees who checked in. Voters never do.',
                'Na only team dey see who check in. Voters no fit see am.'
              )}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className='overflow-hidden rounded-2xl border'>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t('Observer', 'Observer')}</TableHead>
                    <TableHead>{t('Polling Unit', 'Polling Unit')}</TableHead>
                    <TableHead>{t('Checked In', 'Checked In')}</TableHead>
                    <TableHead>{t('Status / Out', 'Status / Out')}</TableHead>
                    <TableHead>GPS</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {checkinsQuery.data?.items.length ? (
                    checkinsQuery.data.items.map((ci) => (
                      <TableRow key={ci.id}>
                        <TableCell className='font-medium'>
                          {ci.observer_email}
                        </TableCell>
                        <TableCell>
                          <div>{ci.polling_unit_name}</div>
                          <div className='text-xs text-muted-foreground'>
                            {ci.polling_unit_code}
                          </div>
                        </TableCell>
                        <TableCell className='text-xs'>
                          {new Date(ci.checked_in_at).toLocaleString()}
                        </TableCell>
                        <TableCell>
                          {ci.is_active ? (
                            <Badge className='bg-primary text-primary-foreground'>
                              Active
                            </Badge>
                          ) : (
                            <span className='text-xs text-muted-foreground'>
                              Out:{' '}
                              {ci.checked_out_at
                                ? new Date(ci.checked_out_at).toLocaleString()
                                : '—'}
                            </span>
                          )}
                        </TableCell>
                        <TableCell className='text-xs text-muted-foreground'>
                          {ci.latitude !== null && ci.longitude !== null
                            ? `${ci.latitude}, ${ci.longitude}`
                            : 'None'}
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell
                        colSpan={5}
                        className='h-16 text-center text-muted-foreground'
                      >
                        {t(
                          'No observer check-ins yet.',
                          'No observer check-ins yet.'
                        )}
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
