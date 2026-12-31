'use client'

import { useState } from 'react'
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type DragStartEvent
} from '@dnd-kit/core'
import { APPLICATION_STATUS_LABELS, type ApplicationStatus, type SavedJob } from '@angkop/shared'
import { BOARD_COLUMNS, type BoardColumn as BoardColumnConfig } from '../../constants'
import type { ApplicationRowPending } from '../../types'
import { BoardCardContent } from './board-card'
import { BoardColumn } from './board-column'
import { OutcomeDialog } from './outcome-dialog'

const COLUMNS_BY_ID = new Map<string | number, BoardColumnConfig>(BOARD_COLUMNS.map((column) => [column.id, column]))

// BoardCard puts the card's SavedJob in its draggable data; dnd-kit types that data loosely.
type CardDragData = { savedJob: SavedJob }

function isCardDragData(data: unknown): data is CardDragData {
  return typeof data === 'object' && data !== null && 'savedJob' in data
}

function savedJobFrom(data: unknown): SavedJob | null {
  return isCardDragData(data) ? data.savedJob : null
}

function columnFor(id: string | number | undefined): BoardColumnConfig | undefined {
  return id === undefined ? undefined : COLUMNS_BY_ID.get(id)
}

// Read aloud to screen readers while a card is moved with the keyboard.
const ANNOUNCEMENTS: Announcements = {
  onDragStart: ({ active }) => {
    const savedJob = savedJobFrom(active.data.current)
    return savedJob ? `Picked up ${savedJob.job.title}. Use the arrow keys to choose a stage.` : 'Picked up a card.'
  },
  onDragOver: ({ over }) => {
    const column = columnFor(over?.id)
    return column ? `Over ${column.label}.` : 'Not over a stage.'
  },
  onDragEnd: ({ over }) => {
    const column = columnFor(over?.id)
    return column ? `Dropped in ${column.label}.` : 'Dropped outside the board. Nothing changed.'
  },
  onDragCancel: () => 'Move cancelled. Nothing changed.'
}

// The pipeline: four stages, each its own server-paginated column. Dragging a card into another
// column sets the status that column stands for (dropStatus); the sheet sets any detailed status.
export function ApplicationsBoard({
  search,
  getPending,
  onOpen,
  onStatusChange
}: {
  search: string
  getPending: (jobId: string) => ApplicationRowPending
  onOpen: (jobId: string) => void
  onStatusChange: (jobId: string, status: ApplicationStatus) => void
}) {
  const [dragged, setDragged] = useState<SavedJob | null>(null)
  const [awaitingOutcome, setAwaitingOutcome] = useState<SavedJob | null>(null)

  // The whole card is draggable, so a click must move a little and a touch must hold before a drag
  // starts. Mouse and touch are separate sensors: PointerSensor would also catch touches and turn a
  // swipe meant to scroll the page into a drag.
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 6 } }),
    useSensor(KeyboardSensor)
  )

  function handleDragStart(event: DragStartEvent) {
    setDragged(savedJobFrom(event.active.data.current))
  }

  function handleDragEnd(event: DragEndEvent) {
    setDragged(null)
    const savedJob = savedJobFrom(event.active.data.current)
    const column = columnFor(event.over?.id)
    if (!savedJob || !column) return
    // Already in this stage: keep its detailed status (Ongoing interview stays Ongoing).
    if (column.statuses.includes(savedJob.status)) return
    if (column.dropStatus) onStatusChange(savedJob.job.id, column.dropStatus)
    else setAwaitingOutcome(savedJob)
  }

  const draggedColumnId = dragged ? BOARD_COLUMNS.find((column) => column.statuses.includes(dragged.status))?.id : null

  return (
    <DndContext
      sensors={sensors}
      accessibility={{
        announcements: ANNOUNCEMENTS,
        screenReaderInstructions: {
          draggable:
            'To move this application to another stage, press Space, use the arrow keys to choose a stage, then press Space again. Press Escape to cancel.'
        }
      }}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={() => setDragged(null)}
    >
      <div className='grid grid-cols-1 items-start gap-3 sm:grid-cols-2 xl:grid-cols-4'>
        {BOARD_COLUMNS.map((column) => (
          <BoardColumn
            key={column.id}
            column={column}
            search={search}
            isDropTarget={Boolean(dragged) && draggedColumnId !== column.id}
            getPending={getPending}
            onOpen={onOpen}
          />
        ))}
      </div>

      <DragOverlay dropAnimation={null}>
        {dragged ? (
          <div className='w-72 rounded-lg border border-primary bg-card p-3 shadow-lg'>
            <BoardCardContent savedJob={dragged} showStatus={false} />
            <p className='sr-only'>{APPLICATION_STATUS_LABELS[dragged.status]}</p>
          </div>
        ) : null}
      </DragOverlay>

      <OutcomeDialog
        savedJob={awaitingOutcome}
        onChoose={(status) => {
          if (awaitingOutcome) onStatusChange(awaitingOutcome.job.id, status)
          setAwaitingOutcome(null)
        }}
        onCancel={() => setAwaitingOutcome(null)}
      />
    </DndContext>
  )
}
