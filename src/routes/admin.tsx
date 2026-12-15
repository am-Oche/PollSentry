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
import { Download } from 'lucide-react'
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
import { fullTime, timeAgo } from '@/lib/time-ago'
import { useLanguage } from '@/context/language-provider'
import { PHONE, useMediaQuery } from '@/hooks/use-is-phone'
import { useSession } from '@/hooks/use-session'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from '@/components/ui/sheet'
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
import { Facts } from '@/components/facts'
import { FilterPanel } from '@/components/filter-panel'
import { LoadingRows, LoadProblem } from '@/components/load-problem'
import { ObserverApprovals } from '@/components/observer-approvals'
import { PageHeading } from '@/components/page-heading'
import { StatusBadge } from '@/components/status-badge'

export const Route = createFileRoute('/admin')({
  component: AdminScreen,
})

function AdminScreen() {
  const { t } = useLanguage()
  const { demo, role, token } = useSession()

  const [statusFilter, setStatusFilter] = useState<'all' | ReportStatus>('all')
  const [severityFilter, setSeverityFilter] = useState<'all' | Severity>('all')
  const [lgaFilter, setLgaFilter] = useState('all')
  const [sorting, setSorting] = useState<SortingState>([])
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({})
  const [filterOpen, setFilterOpen] = useState(false)
  const [openId, setOpenId] = useState<string | null>(null)
  const isPhone = useMediaQuery(PHONE)
  // The detail pane needs this much room beside the table and the side menu
  const isWide = useMediaQuery('(min-width: 1280px)')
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

  const columns = useMemo<ColumnDef<ReportSummary>[]>(() => {
    const header =
      (title: string): ColumnDef<ReportSummary>['header'] =>
      ({ column }) => <DataTableColumnHeader column={column} title={title} />
    return [
      {
        accessorKey: 'polling_unit_name',
        header: header(t('Polling unit', 'Polling unit')),
        enableHiding: false,
        cell: ({ row }) => (
          <button
            type='button'
            aria-pressed={row.original.id === openId}
            onClick={() => setOpenId(row.original.id)}
            className='min-h-11 w-full text-start outline-none focus-visible:ring-[3px] focus-visible:ring-ring'
          >
            <span className='block font-semibold'>
              {row.original.polling_unit_name}
            </span>
            <span className='block text-muted-foreground'>
              {row.original.lga}
            </span>
          </button>
        ),
      },
      {
        accessorKey: 'category',
        header: header(t('Problem', 'Wahala')),
        cell: ({ row }) =>
          t(
            CATEGORY_WORDS[row.original.category].en,
            CATEGORY_WORDS[row.original.category].pcm
          ),
      },
      {
        accessorKey: 'status',
        header: header('Status'),
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        accessorKey: 'created_at',
        header: header(t('Reported', 'Time')),
        cell: ({ row }) => (
          <span className='whitespace-nowrap text-muted-foreground'>
            {timeAgo(row.original.created_at, t)}
          </span>
        ),
      },
    ]
  }, [t, openId])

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
      <div data-testid='team-only' className='max-w-xl'>
        <PageHeading
          title={t(
            'This page is for the PollSentry team',
            'This page na for PollSentry team'
          )}
        />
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

  const opened = reports.find((r) => r.id === openId)
  const rows = table.getRowModel().rows
  const filterCount = [statusFilter, severityFilter, lgaFilter].filter(
    (value) => value !== 'all'
  ).length
  const detail = opened && (
    <AdminReport
      report={opened}
      // Proof files come from the real server only
      canExport={!demo}
      exporting={exportingId === opened.id}
      onExport={() => void handleExportEvidencePack(opened.id)}
    />
  )

  return (
    <div className='space-y-8'>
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
      <dl
        data-testid='admin-totals'
        className='grid grid-cols-2 gap-x-6 gap-y-3 border-y py-4 sm:grid-cols-5'
      >
        {[
          {
            name: t('All reports', 'All reports'),
            value: reportsQuery.data?.total,
          },
          ...(['reported', 'confirmed', 'alerted', 'rejected'] as const).map(
            (st) => ({
              name: t(REPORT_STATUS[st].en, REPORT_STATUS[st].pcm),
              value: reportsQuery.data && (statusCounts[st] ?? 0),
            })
          ),
        ].map(({ name, value }) => (
          <div key={name}>
            <dt className='text-sm text-muted-foreground'>{name}</dt>
            <dd className='text-lg font-bold tabular-nums'>{value ?? '—'}</dd>
          </div>
        ))}
      </dl>

      {!demo && <ObserverApprovals token={token} />}

      <section aria-labelledby='reports-title'>
        <div className='flex flex-wrap items-center justify-between gap-3'>
          <h2 id='reports-title' className='text-lg font-bold'>
            {t('Reports', 'Reports')}
          </h2>
          <div className='flex gap-2'>
            <FilterPanel
              open={filterOpen}
              onOpenChange={setFilterOpen}
              title={t('Filter reports', 'Filter reports')}
              label={
                filterCount
                  ? `${t('Filter', 'Filter')} (${filterCount})`
                  : t('Filter', 'Filter')
              }
              active={filterCount > 0}
            >
              <div className='space-y-4'>
                <PickOne
                  label='Status'
                  value={statusFilter}
                  onChange={(v) => setStatusFilter(v as 'all' | ReportStatus)}
                  options={[
                    ['all', t('Every status', 'Every status')],
                    ...(Object.keys(REPORT_STATUS) as ReportStatus[]).map(
                      (st): [string, string] => [
                        st,
                        t(REPORT_STATUS[st].en, REPORT_STATUS[st].pcm),
                      ]
                    ),
                  ]}
                />
                <PickOne
                  label={t('The reporter said', 'The person wey report talk')}
                  value={severityFilter}
                  onChange={(v) => setSeverityFilter(v as 'all' | Severity)}
                  options={[
                    ['all', t('Any level', 'Any level')],
                    ...(Object.keys(SEVERITY_WORDS) as Severity[]).map(
                      (level): [string, string] => [
                        level,
                        t(SEVERITY_WORDS[level].en, SEVERITY_WORDS[level].pcm),
                      ]
                    ),
                  ]}
                />
                <PickOne
                  label={t('Area (LGA)', 'Area (LGA)')}
                  value={lgaFilter}
                  onChange={setLgaFilter}
                  options={[
                    ['all', t('Every area', 'Every area')],
                    ['AMAC', 'AMAC'],
                    ['Bwari', 'Bwari'],
                    ['Gwagwalada', 'Gwagwalada'],
                  ]}
                />
                {filterCount > 0 && (
                  <Button
                    type='button'
                    variant='ghost'
                    className='-ms-3 px-3'
                    onClick={() => {
                      setStatusFilter('all')
                      setSeverityFilter('all')
                      setLgaFilter('all')
                    }}
                  >
                    {t('Clear filter', 'Clear filter')}
                  </Button>
                )}
              </div>
            </FilterPanel>
            {!isPhone && <DataTableViewOptions table={table} />}
          </div>
        </div>

        <div className='mt-4'>
          {reportsQuery.isPending && <LoadingRows rows={5} />}
          {reportsQuery.isError && (
            <LoadProblem
              error={reportsQuery.error}
              busy={reportsQuery.isFetching}
              onRetry={() => void reportsQuery.refetch()}
            />
          )}
          {reportsQuery.isSuccess && !rows.length && (
            <p className='border-y py-5'>
              {filterCount
                ? t('No matching reports.', 'No matching reports.')
                : t('No reports yet.', 'No report yet.')}
            </p>
          )}

          {rows.length > 0 && (
            <div className='xl:grid xl:grid-cols-[minmax(0,1fr)_22rem] xl:items-start xl:gap-8'>
              <div className='space-y-4'>
                {isPhone ? (
                  <ul className='divide-y border-y'>
                    {rows.map(({ id, original: r }) => (
                      <li key={id}>
                        <button
                          type='button'
                          data-testid='admin-row'
                          onClick={() => setOpenId(r.id)}
                          className='flex w-full items-start gap-3 py-3 text-start outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-inset'
                        >
                          <span className='min-w-0 flex-1'>
                            <span className='block font-semibold break-words'>
                              {r.polling_unit_name}
                            </span>
                            <span className='block text-sm text-muted-foreground'>
                              {t(
                                CATEGORY_WORDS[r.category].en,
                                CATEGORY_WORDS[r.category].pcm
                              )}{' '}
                              · {timeAgo(r.created_at, t)}
                            </span>
                            <span className='mt-1.5 block'>
                              <StatusBadge status={r.status} />
                            </span>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className='overflow-x-auto rounded-xl border bg-card'>
                    <Table>
                      <TableHeader>
                        {table.getHeaderGroups().map((headerGroup) => (
                          <TableRow key={headerGroup.id}>
                            {headerGroup.headers.map((header) => (
                              <TableHead key={header.id}>
                                {flexRender(
                                  header.column.columnDef.header,
                                  header.getContext()
                                )}
                              </TableHead>
                            ))}
                          </TableRow>
                        ))}
                      </TableHeader>
                      <TableBody>
                        {rows.map((row) => (
                          <TableRow
                            key={row.id}
                            data-testid='admin-row'
                            data-state={
                              row.original.id === openId
                                ? 'selected'
                                : undefined
                            }
                            className='cursor-pointer'
                            onClick={() => setOpenId(row.original.id)}
                          >
                            {row.getVisibleCells().map((cell) => (
                              <TableCell key={cell.id}>
                                {flexRender(
                                  cell.column.columnDef.cell,
                                  cell.getContext()
                                )}
                              </TableCell>
                            ))}
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
                {reports.length > 10 && <DataTablePagination table={table} />}
              </div>

              {isWide && (
                <aside className='sticky top-24 rounded-xl border bg-card p-5'>
                  {detail || (
                    <p className='text-muted-foreground'>
                      {t(
                        'Choose a report to see its details.',
                        'Choose one report make you see the details.'
                      )}
                    </p>
                  )}
                </aside>
              )}
            </div>
          )}
        </div>
      </section>

      {!isWide && (
        <Sheet
          open={Boolean(opened)}
          onOpenChange={(open) => !open && setOpenId(null)}
        >
          <SheetContent
            side={isPhone ? 'bottom' : 'right'}
            className='max-h-svh overflow-y-auto p-4 pb-6'
          >
            <SheetTitle className='min-h-10 pe-12 text-sm text-muted-foreground'>
              {t('Report', 'Report')}
            </SheetTitle>
            <SheetDescription className='sr-only'>
              {t('Details of one report', 'Details for one report')}
            </SheetDescription>
            {detail}
          </SheetContent>
        </Sheet>
      )}

      {/* Who checked in: team only, never in the demo */}
      {!demo && (
        <section aria-labelledby='checkins-title'>
          <h2 id='checkins-title' className='text-lg font-bold'>
            {t('Observer check-ins', 'Observer check-ins')}
          </h2>
          <p className='text-sm text-muted-foreground'>
            {t(
              'Only the team sees who checked in. Voters never do.',
              'Na only team dey see who check in. Voters no fit see am.'
            )}
          </p>
          <div className='mt-4'>
            {checkinsQuery.isPending && <LoadingRows rows={2} />}
            {checkinsQuery.isError && (
              <LoadProblem
                error={checkinsQuery.error}
                busy={checkinsQuery.isFetching}
                onRetry={() => void checkinsQuery.refetch()}
              />
            )}
            {checkinsQuery.data?.items.length === 0 && (
              <p className='border-y py-5'>
                {t('No observer check-ins yet.', 'No observer check-ins yet.')}
              </p>
            )}
            {Boolean(checkinsQuery.data?.items.length) && (
              <ul className='divide-y border-y text-sm'>
                {checkinsQuery.data?.items.map((ci) => (
                  <li
                    key={ci.id}
                    className='grid gap-x-6 gap-y-0.5 py-3 md:grid-cols-[1.2fr_1.4fr_1fr_1fr]'
                  >
                    <span className='font-semibold break-all'>
                      {ci.observer_email}
                    </span>
                    <span className='break-words'>{ci.polling_unit_name}</span>
                    <span className='text-muted-foreground'>
                      {t('In', 'In')} {fullTime(ci.checked_in_at)}
                      <span className='block'>
                        {ci.latitude !== null && ci.longitude !== null
                          ? `GPS ${ci.latitude}, ${ci.longitude}`
                          : t('No GPS', 'No GPS')}
                      </span>
                    </span>
                    <span
                      className={
                        ci.is_active
                          ? 'font-semibold text-brand'
                          : 'text-muted-foreground'
                      }
                    >
                      {ci.is_active
                        ? t('There now', 'Dey there now')
                        : `${t('Out', 'Out')} ${ci.checked_out_at ? fullTime(ci.checked_out_at) : '—'}`}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      )}
    </div>
  )
}

function PickOne({
  label,
  value,
  onChange,
  options,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  options: [value: string, label: string][]
}) {
  return (
    <div className='space-y-2'>
      <Label>{label}</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger aria-label={label}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map(([key, name]) => (
            <SelectItem key={key} value={key}>
              {name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}

/** One report for the team: the facts, its fingerprint, and the proof file */
function AdminReport({
  report,
  canExport,
  exporting,
  onExport,
}: {
  report: ReportSummary
  canExport: boolean
  exporting: boolean
  onExport: () => void
}) {
  const { lang, t } = useLanguage()
  return (
    <div data-testid='admin-detail'>
      <h3 className='text-lg leading-snug font-bold break-words'>
        {report.polling_unit_name}
      </h3>
      <p className='mt-2'>
        <StatusBadge status={report.status} />
      </p>
      <p className='mt-3 text-sm'>{report.what_happened}</p>
      <Facts
        className='mt-4 border-y'
        items={[
          {
            name: t('Code', 'Code'),
            value: `${report.polling_unit_code} · ${report.lga}`,
          },
          {
            name: t('Problem', 'Wahala'),
            value: t(
              CATEGORY_WORDS[report.category].en,
              CATEGORY_WORDS[report.category].pcm
            ),
          },
          {
            name: t('The reporter said', 'The person wey report talk'),
            value: t(
              SEVERITY_WORDS[report.severity].en,
              SEVERITY_WORDS[report.severity].pcm
            ),
          },
          {
            name: t('Reported', 'Time'),
            value: fullTime(report.created_at),
          },
          {
            name: t('Saw it too', 'See am too'),
            value: formatWitnessLabel(report.witness_count ?? 0, lang),
          },
          {
            name: t('Photo fingerprint', 'Photo fingerprint'),
            value: report.photo_sha256 ? (
              <code className='text-xs break-all'>{report.photo_sha256}</code>
            ) : (
              t('No photo', 'No photo')
            ),
          },
        ]}
      />
      <div className='mt-4 grid gap-2'>
        <Button asChild>
          <Link to='/confirm' search={{ report: report.id }}>
            {t('Open report', 'Open report')}
          </Link>
        </Button>
        <Button
          type='button'
          variant='outline'
          disabled={!canExport || exporting}
          onClick={onExport}
        >
          <Download />
          {t('Save proof file', 'Save proof file')}
        </Button>
        {!canExport && (
          <p className='text-sm text-muted-foreground'>
            {t(
              'Proof files are only in the real app.',
              'Proof file dey only for the real app.'
            )}
          </p>
        )}
      </div>
    </div>
  )
}
