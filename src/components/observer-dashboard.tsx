import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import {
  type ColumnDef,
  type SortingState,
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
} from '@tanstack/react-table'
import { CATEGORY_WORDS } from '@/data/labels'
import { ArrowRight } from 'lucide-react'
import {
  formatReportCount,
  formatWitnessLabel,
  getIncidents,
  getPollingUnits,
  type IncidentSummary,
} from '@/lib/api'
import { plainError } from '@/lib/plain-error'
import { useLanguage } from '@/context/language-provider'
import { useSession } from '@/hooks/use-session'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { AllGoodList } from '@/components/all-good'
import { DangerBadge } from '@/components/danger-badge'
import { DataTableColumnHeader } from '@/components/data-table'

function OpenReport({ incident }: { incident: IncidentSummary }) {
  const { t } = useLanguage()
  return (
    <Button asChild variant='outline' className='max-md:w-full'>
      <Link to='/confirm' search={{ report: incident.primary_report_id }}>
        {t('Open report', 'Open report')}
        <ArrowRight />
      </Link>
    </Button>
  )
}

/** Same problem, same place, close in time: one row. The API does the grouping. */
export function ObserverDashboard() {
  const { lang, t } = useLanguage()
  const { demo, token } = useSession()
  const [sorting, setSorting] = useState<SortingState>([
    { id: 'confirmed_count', desc: true },
  ])

  const incidentsQuery = useQuery({
    queryKey: ['incidents', 'dashboard', demo, Boolean(token)],
    queryFn: () => getIncidents(undefined, token),
  })
  const unitsQuery = useQuery({
    queryKey: ['polling-units-map-presence', demo],
    queryFn: () => getPollingUnits(),
  })
  const incidents = useMemo(
    () => incidentsQuery.data?.items ?? [],
    [incidentsQuery.data]
  )

  const columns = useMemo<ColumnDef<IncidentSummary>[]>(() => {
    const header =
      (title: string): ColumnDef<IncidentSummary>['header'] =>
      ({ column }) => <DataTableColumnHeader column={column} title={title} />
    return [
      {
        accessorKey: 'polling_unit_name',
        header: header(t('Polling unit', 'Polling unit')),
        cell: ({ row }) => (
          <span className='font-semibold'>
            {row.original.polling_unit_name}
          </span>
        ),
      },
      {
        accessorKey: 'category',
        header: header(t('Problem', 'Wahala')),
        cell: ({ row }) => {
          const words = CATEGORY_WORDS[row.original.category]
          return t(words.en, words.pcm)
        },
      },
      {
        accessorKey: 'danger_level',
        header: header(t('Danger', 'Danger')),
        cell: ({ row }) => (
          <DangerBadge
            level={row.original.danger_level}
            data-testid='dashboard-danger-level'
          />
        ),
      },
      {
        accessorKey: 'report_count',
        header: header(t('Reports', 'Reports')),
        cell: ({ row }) => (
          <Badge variant='secondary' data-testid='dashboard-report-count'>
            {formatReportCount(row.original.report_count, lang)}
          </Badge>
        ),
      },
      {
        accessorKey: 'confirmed_count',
        header: header(t('Confirmed', 'Don confirm')),
      },
      {
        accessorKey: 'witness_count',
        header: header(t('Saw it too', 'See am too')),
      },
      {
        id: 'open',
        cell: ({ row }) => <OpenReport incident={row.original} />,
      },
    ]
  }, [lang, t])

  const table = useReactTable({
    data: incidents,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  })
  const rows = table.getRowModel().rows

  return (
    <div className='space-y-4' data-testid='observer-dashboard'>
      <p className='text-muted-foreground'>
        {t(
          'Reports about the same problem at the same polling unit are counted together.',
          'Report wey talk the same wahala for the same polling unit, we count am together.'
        )}
      </p>
      {incidentsQuery.isError && (
        <p role='alert' className='rounded-3xl border border-destructive p-4'>
          {plainError(incidentsQuery.error, t)}
        </p>
      )}
      {incidentsQuery.isSuccess && !rows.length && (
        <p>{t('No reports yet.', 'No report yet.')}</p>
      )}

      {rows.length > 0 && (
        <>
          {/* Phone: cards */}
          <ul className='space-y-3 md:hidden'>
            {rows.map(({ original: inc }) => (
              <li
                key={inc.incident_key}
                className='space-y-3 rounded-3xl border glass bg-card p-4'
              >
                <div>
                  <p className='text-lg leading-snug font-bold'>
                    {inc.polling_unit_name}
                  </p>
                  <p className='text-muted-foreground'>
                    {t(
                      CATEGORY_WORDS[inc.category].en,
                      CATEGORY_WORDS[inc.category].pcm
                    )}
                  </p>
                </div>
                <div className='flex flex-wrap gap-2'>
                  <DangerBadge
                    level={inc.danger_level}
                    data-testid='dashboard-danger-level'
                  />
                  <Badge
                    variant='secondary'
                    data-testid='dashboard-report-count'
                  >
                    {formatReportCount(inc.report_count, lang)}
                  </Badge>
                </div>
                <p className='text-sm text-muted-foreground'>
                  {t('Confirmed', 'Don confirm')}: {inc.confirmed_count} ·{' '}
                  {formatWitnessLabel(inc.witness_count, lang)}
                </p>
                <OpenReport incident={inc} />
              </li>
            ))}
          </ul>

          {/* Laptop: table */}
          <div className='hidden overflow-hidden rounded-3xl border glass bg-card md:block'>
            <Table>
              <TableHeader>
                {table.getHeaderGroups().map((group) => (
                  <TableRow key={group.id}>
                    {group.headers.map((h) => (
                      <TableHead key={h.id}>
                        {flexRender(h.column.columnDef.header, h.getContext())}
                      </TableHead>
                    ))}
                  </TableRow>
                ))}
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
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
                ))}
              </TableBody>
            </Table>
          </div>
        </>
      )}

      <AllGoodList units={unitsQuery.data?.items ?? []} />
    </div>
  )
}
