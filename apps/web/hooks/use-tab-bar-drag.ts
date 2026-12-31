import { useState, type PointerEvent } from 'react'

type TabBarDrag = { index: number; x: number; startX: number; isMoving: boolean }

const MOVE_THRESHOLD_PX = 4

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

function readPointer(event: PointerEvent<HTMLElement>, count: number, padding: number) {
  const bar = event.currentTarget
  const rect = bar.getBoundingClientRect()
  // The bar grows slightly while held, so the pointer is mapped back to its unscaled width.
  const scale = rect.width / bar.offsetWidth
  const inner = bar.offsetWidth - padding * 2
  const tabWidth = inner / count
  const offset = (event.clientX - rect.left) / scale - padding
  return {
    x: clamp(offset - tabWidth / 2, 0, inner - tabWidth),
    index: clamp(Math.floor((offset / inner) * count), 0, count - 1)
  }
}

// Press a tab, or press and slide along the bar: the highlight follows the finger and the tab
// under it on release is selected.
export function useTabBarDrag(count: number, padding: number, onSelect: (index: number) => void) {
  const [drag, setDrag] = useState<TabBarDrag | null>(null)

  return {
    drag,
    handlers: {
      onPointerDown: (event: PointerEvent<HTMLElement>) => {
        if (event.pointerType === 'mouse' && event.button !== 0) return
        event.preventDefault()
        event.currentTarget.setPointerCapture(event.pointerId)
        setDrag({ ...readPointer(event, count, padding), startX: event.clientX, isMoving: false })
      },
      onPointerMove: (event: PointerEvent<HTMLElement>) => {
        if (!drag) return
        const isMoving = drag.isMoving || Math.abs(event.clientX - drag.startX) > MOVE_THRESHOLD_PX
        setDrag({ ...readPointer(event, count, padding), startX: drag.startX, isMoving })
      },
      onPointerUp: (event: PointerEvent<HTMLElement>) => {
        if (!drag) return
        setDrag(null)
        onSelect(readPointer(event, count, padding).index)
      },
      onPointerCancel: () => setDrag(null)
    }
  }
}
