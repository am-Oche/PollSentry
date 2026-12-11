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
import { Download, ShieldAlert } from 'lucide-react'
import { toast } from 'sonner'
import {
  ApiError,
  exportEvidencePack,
  formatWitnessLabel,
  getAdminObserverCheckins,
  getAdminReports,
  type ReportStatus,
  type ReportSummary,
  type Severity,
} from '@/lib/api'
import { useAuthStore } from '@/stores/auth-store'
import { useDemoStore } from '@/stores/demo-store'
import { useLanguage } from '@/context/language-provider'
import { DataTableColumnHeader, DataTablePagination } from '@/components/data-table'
import { DataTableViewOptions } from '@/components/data-table/view-options'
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

export const Route = createFileRoute('/admin')({
  component: AdminScreen,
})

function AdminScreen() {
  const { lang, t } = useLanguage()
  const { user, accessToken } = useAuthStore()
  const { enabled: demoEnabled } = useDemoStore()

  const [statusFilter, setStatusFilter] = useState<'all' | ReportStatus>('all')
  const [severityFilter, setSeverityFilter] = useState<'all' | Severity>('all')
  const [lgaFilter, setLgaFilter] = useState('all')
  const [sorting, setSorting] = useState<SortingState>([])
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({})
  const [exportingId, setExportingId] = useState<string | null>(null)

  const isAdmin = Boolean(!demoEnabled && user?.role === 'admin' && accessToken)

  const reportsQuery = useQuery({
    queryKey: ['admin', 'reports', statusFilter, severityFilter, lgaFilter],
    queryFn: () =>
      getAdminReports(
        {
          status: statusFilter === 'all' ? undefined : statusFilter,
          severity: severityFilter === 'all' ? undefined : severityFilter,
          lga: lgaFilter === 'all' ? undefined : lgaFilter,
        },
        accessToken ?? ''
      ),
    enabled: isAdmin,
  })

  const checkinsQuery = useQuery({
    queryKey: ['admin', 'observer-checkins'],
    queryFn: () => getAdminObserverCheckins(accessToken ?? ''),
    enabled: isAdmin,
  })

  async function handleExportEvidencePack(reportId: string) {
    if (!accessToken) return
    setExportingId(reportId)
    try {
      const pack = await exportEvidencePack(reportId, accessToken)
      const blob = new Blob([JSON.stringify(pack, null, 2)], {
        type: 'application/json',
      })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `pollsentry-evidence-${reportId}.json`
      a.click()
      URL.revokeObjectURL(url)
      toast.success(t('Evidence pack exported.', 'Evidence pack don download.'))
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Export failed')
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
            title={t('Category', 'Category')}
          />
        ),
        cell: ({ row }) => (
          <span className='capitalize'>
            {row.original.category.replace(/_/g, ' ')}
          </span>
        ),
      },
      {
        accessorKey: 'status',
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title='Status' />
        ),
        cell: ({ row }) => (
          <Badge
            variant={
              row.original.status === 'rejected' ? 'destructive' : 'secondary'
            }
          >
            {row.original.status}
          </Badge>
        ),
      },
      {
        accessorKey: 'severity',
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title='Severity' />
        ),
        cell: ({ row }) => (
          <Badge variant='outline'>{row.original.severity}</Badge>
        ),
      },
      {
        accessorKey: 'witness_count',
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            title={t('Witnesses', 'Witnesses')}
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
        header: 'Photo SHA-256',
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
        header: t('Evidence Pack', 'Evidence Pack'),
        cell: ({ row }) => (
          <Button
            type='button'
            size='sm'
            variant='outline'
            disabled={exportingId === row.original.id}
            onClick={() => handleExportEvidencePack(row.original.id)}
          >
            <Download className='size-4' />
            {t('Export JSON', 'Export JSON')}
          </Button>
        ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [exportingId, t]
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

  if (demoEnabled) {
    return (
      <div className='mx-auto max-w-xl py-8'>
        <Card>
          <CardHeader>
            <CardTitle className='flex items-center gap-2'>
              <ShieldAlert className='size-5' />
              {t(
                'Admin View Disabled in Demo Mode',
                'Admin View No Dey Work for Demo Mode'
              )}
            </CardTitle>
            <CardDescription>
              {t(
                'Demo data never mixes with real Admin data. Exit Demo Mode and sign in as an admin to view real team reports and export evidence packs.',
                'Demo data no dey mix with real Admin data. Comot Demo Mode and login as admin to see real reports.'
              )}
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    )
  }

  if (!isAdmin) {
    return (
      <div className='mx-auto max-w-xl py-8'>
        <Card>
          <CardHeader>
            <CardTitle className='flex items-center gap-2'>
              <ShieldAlert className='size-5' />
              {t(
                'Admin View (PollSentry Team Only)',
                'Admin View (PollSentry Team Only)'
              )}
            </CardTitle>
            <CardDescription>
              {t(
                'Sign in with an admin account to filter all reports and export evidence packs.',
                'Login with admin account to filter all reports and export evidence pack.'
              )}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild size='lg' className='h-11'>
              <Link to='/sign-in'>
                {t('Sign in as Admin', 'Login as Admin')}
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className='mx-auto max-w-6xl space-y-6'>
      <div>
        <h1 className='text-2xl font-bold tracking-tight'>
          {t(
            'Admin Dashboard & Evidence Pack',
            'Admin Dashboard & Evidence Pack'
          )}
        </h1>
        <p className='text-sm text-muted-foreground'>
          {t(
            'PollSentry team only. Export report + SHA-256 photo hash + confirmations + notice check + hash-chained audit log.',
            'PollSentry team only. Export report + SHA-256 hash + confirms + notice check + audit log.'
          )}
        </p>
      </div>

      {/* Live status counts from GET /admin/reports */}
      <div className='flex flex-wrap gap-2'>
        {(['reported', 'confirmed', 'alerted', 'rejected'] as ReportStatus[]).map(
          (st) => (
            <Badge key={st} variant='outline' className='px-3 py-1 text-xs'>
              {st}: {statusCounts[st] ?? 0}
            </Badge>
          )
        )}
        <Badge variant='secondary' className='px-3 py-1 text-xs'>
          total: {reportsQuery.data?.total ?? 0}
        </Badge>
      </div>

      {/* Filters + Column visibility toolbar */}
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <div className='flex flex-wrap gap-3'>
          <Select
            value={statusFilter}
            onValueChange={(v) => setStatusFilter(v as 'all' | ReportStatus)}
          >
            <SelectTrigger className='h-10 w-40'>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value='all'>All statuses</SelectItem>
              <SelectItem value='reported'>Reported</SelectItem>
              <SelectItem value='confirmed'>Confirmed</SelectItem>
              <SelectItem value='alerted'>Alerted</SelectItem>
              <SelectItem value='rejected'>Rejected</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={severityFilter}
            onValueChange={(v) => setSeverityFilter(v as 'all' | Severity)}
          >
            <SelectTrigger className='h-10 w-36'>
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
            <SelectTrigger className='h-10 w-40'>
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

        <DataTableViewOptions table={table} />
      </div>

      {/* shadcn-admin Data Table */}
      <div className='space-y-4'>
        <div className='rounded-md border'>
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

      {/* Admin-only Observer Check-In History (shows which observer checked in) */}
      <Card>
        <CardHeader>
          <CardTitle className='text-lg'>
            {t('Observer Check-Ins (Admin Only)', 'Observer Check-Ins (Admin Only)')}
          </CardTitle>
          <CardDescription>
            {t(
              'Full observer check-in and check-out history (never exposed to voters).',
              'Full observer check-in and check-out history (voters no fit see am).'
            )}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className='rounded-md border'>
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
                          <Badge className='bg-emerald-600 text-white'>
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
                      {t('No observer check-ins yet.', 'No observer check-ins yet.')}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
