'use client'

import { useState } from 'react'
import { APPLICATION_STATUS_LABELS } from '@angkop/shared'
import { DataTable, type DataTableColumn, type DataTableSort } from '@/components/common/data-table'
import { EmptyState } from '@/components/common/empty-state'
import { PaginationControls } from '@/components/pagination-controls'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { SAMPLE_APPLICATION_ROWS } from '../constants/sample-data'
import { PlaygroundSection, Variant } from './playground-section'

const COLUMN_COUNT = 3
const LOADING_ROWS = 3
const SAMPLE_PAGE_COUNT = 5

type SampleRow = (typeof SAMPLE_APPLICATION_ROWS)[number]

const SAMPLE_COLUMNS: DataTableColumn<SampleRow>[] = [
  { key: 'title', header: 'Job', sortable: true, defaultDirection: 'ASC', cell: (row) => row.title },
  { key: 'company', header: 'Company', cell: (row) => row.company },
  {
    key: 'status',
    header: 'Status',
    cell: (row) => <Badge variant='outline'>{APPLICATION_STATUS_LABELS[row.status]}</Badge>
  }
]

const SAMPLE_EMPTY = (
  <EmptyState
    title='No applications yet'
    description='Save a job and set its status to Applied to track it here.'
    className='p-5'
  />
)

function renderSampleStackedRow(row: SampleRow) {
  return (
    <div className='rounded-lg border border-border p-4'>
      <p className='text-sm font-medium text-foreground'>{row.title}</p>
      <p className='text-xs text-muted-foreground'>{row.company}</p>
      <Badge variant='outline' className='mt-2'>
        {APPLICATION_STATUS_LABELS[row.status]}
      </Badge>
    </div>
  )
}

export function TablesListsSection() {
  const [page, setPage] = useState(2)
  // The playground has no server, so it sorts the three sample rows here; real tables refetch.
  const [sort, setSort] = useState<DataTableSort>({ key: 'title', direction: 'ASC' })
  const sortedRows = [...SAMPLE_APPLICATION_ROWS].sort((a, b) =>
    sort.direction === 'ASC' ? a.title.localeCompare(b.title) : b.title.localeCompare(a.title)
  )

  return (
    <PlaygroundSection
      id='tables-lists'
      title='Tables and Lists'
      description='Tables scroll sideways inside their own box on a phone, so the page itself never does. Sorting goes through column headers, and paging is server-side.'
    >
      <Variant
        label='Data table: sortable, stacked rows below md'
        usage='<DataTable caption columns rows getRowKey renderStackedRow emptyState sort onSortChange />'
        wide
      >
        <DataTable
          caption='Sample applications'
          columns={SAMPLE_COLUMNS}
          rows={sortedRows}
          getRowKey={(row) => row.id}
          renderStackedRow={renderSampleStackedRow}
          emptyState={SAMPLE_EMPTY}
          sort={sort}
          onSortChange={setSort}
        />
      </Variant>
      <Variant label='Data table, loading' usage='isLoading' wide>
        <DataTable
          caption='Sample applications'
          columns={SAMPLE_COLUMNS}
          rows={[]}
          getRowKey={(row) => row.id}
          renderStackedRow={renderSampleStackedRow}
          emptyState={SAMPLE_EMPTY}
          isLoading
          loadingRows={3}
        />
      </Variant>
      <Variant label='Data table, empty' usage='rows={[]} emptyState={<EmptyState />}' wide>
        <DataTable
          caption='Sample applications'
          columns={SAMPLE_COLUMNS}
          rows={[]}
          getRowKey={(row) => row.id}
          renderStackedRow={renderSampleStackedRow}
          emptyState={SAMPLE_EMPTY}
        />
      </Variant>
      <Variant label='Table primitive with rows' usage='<Table><TableHeader /><TableBody /></Table>' wide>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Job</TableHead>
              <TableHead>Company</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {SAMPLE_APPLICATION_ROWS.map((row) => (
              <TableRow key={row.id}>
                <TableCell className='font-medium'>{row.title}</TableCell>
                <TableCell className='text-muted-foreground'>{row.company}</TableCell>
                <TableCell>
                  <Badge variant='outline'>{APPLICATION_STATUS_LABELS[row.status]}</Badge>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Variant>
      <Variant label='Table, loading' usage='Skeleton cells in each row'>
        <Table>
          <TableBody>
            {Array.from({ length: LOADING_ROWS }, (_, rowIndex) => (
              <TableRow key={rowIndex}>
                {Array.from({ length: COLUMN_COUNT }, (_, cellIndex) => (
                  <TableCell key={cellIndex}>
                    <Skeleton className='h-4 w-full' />
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Variant>
      <Variant label='Table, empty' usage='EmptyState in place of the body'>
        <EmptyState
          title='No applications yet'
          description='Save a job and set its status to Applied to track it here.'
          className='p-5'
        />
      </Variant>
      <Variant label='Tabs' usage='<Tabs><TabsList /><TabsContent /></Tabs>'>
        <Tabs defaultValue='saved'>
          <TabsList>
            <TabsTrigger value='saved'>Saved</TabsTrigger>
            <TabsTrigger value='applied'>Applied</TabsTrigger>
            <TabsTrigger value='closed' disabled>
              Closed
            </TabsTrigger>
          </TabsList>
          <TabsContent value='saved'>
            <p className='text-sm text-muted-foreground'>Jobs you bookmarked.</p>
          </TabsContent>
          <TabsContent value='applied'>
            <p className='text-sm text-muted-foreground'>Jobs you applied to.</p>
          </TabsContent>
        </Tabs>
      </Variant>
      <Variant label='Pagination' usage='<PaginationControls page pageCount onChange />'>
        <PaginationControls page={page} pageCount={SAMPLE_PAGE_COUNT} onChange={setPage} />
      </Variant>
    </PlaygroundSection>
  )
}
