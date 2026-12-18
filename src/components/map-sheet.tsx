import { useEffect, useRef, useState } from 'react'
import { nextStop, stopAfterDrag, type SheetStop } from '@/data/sheet-stops'
import {
  animate,
  motion,
  useDragControls,
  useMotionValue,
  useReducedMotion,
} from 'motion/react'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/context/language-provider'

const HANDLE = 28
const SETTLE = { duration: 0.3, ease: [0.23, 1, 0.32, 1] as const }

interface MapSheetProps {
  label: string
  stop: SheetStop
  heights: Record<SheetStop, number>
  /** The menu floats over the end of the sheet. This much lies under it. */
  foot: number
  onStop: (stop: SheetStop) => void
  /** Changes when the sheet shows something else: it starts at the top again */
  contentKey: string
  children: React.ReactNode
}

/** Phone only: a sheet over the map that rests at three heights. Drag it or tap the handle. */
export function MapSheet({
  label,
  stop,
  heights,
  foot,
  onStop,
  contentKey,
  children,
}: MapSheetProps) {
  const { t } = useLanguage()
  const still = useReducedMotion()
  const controls = useDragControls()
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const draggedRef = useRef(false)
  const [dragging, setDragging] = useState(false)
  // How far the full-size sheet is pushed down
  const y = useMotionValue(heights.full - heights[stop])
  const target = heights.full - heights[stop]

  function settle(to: number) {
    animate(y, to, still ? { duration: 0 } : SETTLE)
  }

  useEffect(() => {
    const run = animate(y, target, still ? { duration: 0 } : SETTLE)
    return () => run.stop()
  }, [y, target, still])

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 })
  }, [contentKey, stop === 'peek'])

  const startDrag = (e: React.PointerEvent) => {
    draggedRef.current = false
    controls.start(e)
  }

  return (
    <motion.section
      aria-label={label}
      data-testid='home-sheet'
      data-stop={stop}
      drag='y'
      dragControls={controls}
      dragListener={false}
      dragConstraints={{ top: 0, bottom: heights.full - heights.peek }}
      dragElastic={0.04}
      dragMomentum={false}
      style={{ y, height: heights.full + foot }}
      onDragStart={() => {
        draggedRef.current = true
        setDragging(true)
      }}
      onDragEnd={(_, info) => {
        setDragging(false)
        // Only the click of this same finger is swallowed
        setTimeout(() => {
          draggedRef.current = false
        })
        const height = heights.full - y.get()
        const next = stopAfterDrag(heights, height, info.velocity.y)
        if (next === stop) settle(target)
        else onStop(next)
      }}
      // A drag that ends on a card must not also open the card
      onClickCapture={(e) => {
        if (!draggedRef.current) return
        draggedRef.current = false
        e.preventDefault()
        e.stopPropagation()
      }}
      className='absolute inset-x-0 bottom-0 z-20 flex flex-col rounded-t-2xl border-b-0 floating'
    >
      <button
        type='button'
        data-testid='sheet-handle'
        aria-expanded={stop !== 'peek'}
        aria-label={
          stop === 'full'
            ? t('Make the list small', 'Make the list small')
            : t('Make the list bigger', 'Make the list big')
        }
        onPointerDown={startDrag}
        onClick={() => onStop(nextStop(stop))}
        style={{ height: HANDLE }}
        // The finger area is bigger than the bar a person sees
        className='relative flex w-full shrink-0 cursor-grab touch-none items-center justify-center rounded-t-2xl outline-none before:absolute before:inset-x-0 before:-top-3 before:h-12 focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-inset active:cursor-grabbing'
      >
        <span className='h-1 w-10 rounded-full bg-input' />
      </button>
      <div
        ref={scrollRef}
        onPointerDown={stop === 'peek' ? startDrag : undefined}
        // Only as tall as the part on the screen, so the last card can be reached
        style={{
          height: (dragging ? heights.full : heights[stop]) - HANDLE + foot,
          paddingBottom: foot + 16,
        }}
        className={cn(
          'min-h-0 overscroll-contain px-4',
          stop === 'peek' ? 'touch-none overflow-hidden' : 'overflow-y-auto'
        )}
      >
        {children}
      </div>
    </motion.section>
  )
}
