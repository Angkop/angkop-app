'use client'

import type { ReactNode } from 'react'
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react'
import type { SortDirection } from '@angkop/shared'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { cn } from '@/lib/utils'

const DEFAULT_LOADING_ROWS = 5

export type DataTableColumn<T> = {
  key: string
  header: string
  cell: (row: T) => ReactNode
  className?: string
  // A sortable column has a header button. The first click uses defaultDirection.
  sortable?: boolean
  defaultDirection?: SortDirection
}

export type DataTableSort = {
  key: string
  direction: SortDirection
}

// A table from `md` up, and a stacked list of rows below it, so the page never scrolls sideways.
// Rows come one page at a time from the server: sorting asks the caller to refetch, nothing is
// sorted or sliced here. Loading shows skeleton rows, and an empty table shows `emptyState`, which
// must say why it is empty and what to do next.
export function DataTable<T>({
  caption,
  columns,
  rows,
  getRowKey,
  renderStackedRow,
  emptyState,
  isLoading = false,
  loadingRows = DEFAULT_LOADING_ROWS,
  sort,
  onSortChange
}: {
  // Read by screen readers only; says what the table lists.
  caption: string
  columns: DataTableColumn<T>[]
  rows: T[]
  getRowKey: (row: T) => string | number
  renderStackedRow: (row: T) => ReactNode
  emptyState: ReactNode
  isLoading?: boolean
  loadingRows?: number
  sort?: DataTableSort
  onSortChange?: (sort: DataTableSort) => void
}) {
  if (isLoading) {
    return (
      <>
        <div className='hidden md:block' aria-hidden>
          <Table>
            <TableBody>
              {Array.from({ length: loadingRows }, (_, rowIndex) => (
                <TableRow key={rowIndex}>
                  {columns.map((column) => (
                    <TableCell key={column.key}>
                      <Skeleton className='h-4 w-full' />
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        <div className='flex flex-col gap-3 md:hidden' aria-hidden>
          {Array.from({ length: loadingRows }, (_, rowIndex) => (
            <Skeleton key={rowIndex} className='h-32 w-full' />
          ))}
        </div>
      </>
    )
  }

  if (rows.length === 0) return <>{emptyState}</>

  function handleSort(column: DataTableColumn<T>) {
    if (!onSortChange) return
    const isActive = sort?.key === column.key
    const direction: SortDirection = isActive
      ? sort.direction === 'ASC'
        ? 'DESC'
        : 'ASC'
      : (column.defaultDirection ?? 'DESC')
    onSortChange({ key: column.key, direction })
  }

  return (
    <>
      <div className='hidden md:block'>
        <Table>
          <caption className='sr-only'>{caption}</caption>
          <TableHeader>
            <TableRow className='hover:bg-transparent'>
              {columns.map((column) => {
                const isActive = sort?.key === column.key
                const SortIcon = !isActive ? ArrowUpDown : sort.direction === 'ASC' ? ArrowUp : ArrowDown
                return (
                  <TableHead
                    key={column.key}
                    className={column.className}
                    aria-sort={
                      column.sortable
                        ? isActive
                          ? sort.direction === 'ASC'
                            ? 'ascending'
                            : 'descending'
                          : 'none'
                        : undefined
                    }
                  >
                    {column.sortable && onSortChange ? (
                      <button
                        type='button'
                        onClick={() => handleSort(column)}
                        className={cn(
                          '-mx-1 inline-flex cursor-pointer items-center gap-1 rounded-sm px-1 outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring',
                          isActive && 'text-foreground'
                        )}
                      >
                        {column.header}
                        <SortIcon className='size-3.5' aria-hidden />
                      </button>
                    ) : (
                      column.header
                    )}
                  </TableHead>
                )
              })}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={getRowKey(row)}>
                {columns.map((column) => (
                  <TableCell key={column.key} className={column.className}>
                    {column.cell(row)}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <ul aria-label={caption} className='flex flex-col gap-3 md:hidden'>
        {rows.map((row) => (
          <li key={getRowKey(row)}>{renderStackedRow(row)}</li>
        ))}
      </ul>
    </>
  )
}
