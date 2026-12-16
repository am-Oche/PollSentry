import { useEffect, useRef } from 'react'

/** The first match a person could see. Phone and laptop menus hide each other. */
export function findVisible(selector: string): HTMLElement | null {
  for (const el of document.querySelectorAll<HTMLElement>(selector)) {
    const { width, height } = el.getBoundingClientRect()
    if (width && height) return el
  }
  return null
}

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches
/** Things that stand still on the screen, so they need no scrolling */
const isMenu = (el: Element) =>
  Boolean(el.closest('header, nav, aside, [data-docked]'))

/** The part of the screen between the top bar and the guide card */
function freeRoom(box: DOMRect) {
  const top =
    (document.querySelector('header')?.getBoundingClientRect().bottom ?? 0) + 14
  const card = document
    .querySelector('[data-testid=demo-tour]')
    ?.getBoundingClientRect()
  // The bar at the bottom also covers the page. On a laptop the menu has no size.
  const bar = findVisible(
    '[data-testid=bottom-nav], [data-docked]'
  )?.getBoundingClientRect()
  const end = (bar?.top ?? window.innerHeight) - 14
  const beside = !card || box.right <= card.left || box.left >= card.right
  if (beside) return { top, bottom: end }
  // The card is normally at the bottom. When it stepped aside it may be on top.
  return card.top < window.innerHeight / 3
    ? { top: card.bottom + 14, bottom: end }
    : { top, bottom: card.top - 14 }
}

/** How far to scroll so the thing sits in the middle of the free part */
function distance(el: Element) {
  const box = el.getBoundingClientRect()
  const { top, bottom } = freeRoom(box)
  const spare = bottom - top - box.height
  // Too tall to fit: a map shows its middle, everything else shows its top
  const wanted = top + (spare > 0 || el.matches('.ps-map') ? spare / 2 : 0)
  return box.top - wanted
}

const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms))

/** One scroll. Says how far the page and the cards inside it had to go. */
function scrollOnce(el: HTMLElement) {
  const behavior = still() ? 'auto' : 'smooth'
  let rest = distance(el)
  let moved = 0
  for (let box = el.parentElement; box; box = box.parentElement) {
    if (box === document.body || box.scrollHeight <= box.clientHeight + 1) {
      continue
    }
    if (!/auto|scroll/.test(getComputedStyle(box).overflowY)) continue
    // Inside a card: only as far as needed to see the thing
    const item = el.getBoundingClientRect()
    const frame = box.getBoundingClientRect()
    const below = item.bottom + 12 - frame.bottom
    const above = item.top - 12 - frame.top
    const wanted = above < 0 ? above : Math.max(0, Math.min(below, above))
    const by =
      Math.max(
        0,
        Math.min(box.scrollHeight - box.clientHeight, box.scrollTop + wanted)
      ) - box.scrollTop
    if (Math.abs(by) < 2) continue
    box.scrollBy({ top: by, behavior })
    rest -= by
    moved += Math.abs(by)
  }
  const most = document.documentElement.scrollHeight - window.innerHeight
  const by = Math.max(0, Math.min(most, window.scrollY + rest)) - window.scrollY
  if (Math.abs(by) > 8) {
    window.scrollBy({ top: by, behavior })
    moved += Math.abs(by)
  }
  return moved
}

/** Scrolls until the thing stands still in view. A page may grow while it loads. */
export async function bringIntoView(find: string, keepGoing: () => boolean) {
  for (let tries = 0; tries < 6 && keepGoing(); tries++) {
    const el = findVisible(find)
    if (!el || isMenu(el) || !scrollOnce(el)) return
    await sleep(450)
  }
}

/** True when the guide card lies on top of the thing it talks about */
export function cardCovers(find: string) {
  const card = document.querySelector('[data-testid=demo-tour]')
  const el = findVisible(find)
  // The menu lies over the card, so it can always be tapped
  if (!card || !el || isMenu(el)) return false
  const a = card.getBoundingClientRect()
  const b = el.getBoundingClientRect()
  return (
    a.left < b.right - 2 &&
    a.right > b.left + 2 &&
    a.top < b.bottom - 2 &&
    a.bottom > b.top + 2
  )
}

/** Types like a person: one letter at a time. React sees a normal change. */
export async function typeInto(
  el: HTMLInputElement | HTMLTextAreaElement,
  words: string,
  keepGoing: () => boolean
) {
  const proto =
    el instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype
  const setValue = Object.getOwnPropertyDescriptor(proto, 'value')!.set!
  const write = (text: string) => {
    setValue.call(el, text)
    el.dispatchEvent(new Event('input', { bubbles: true }))
  }
  if (!still()) {
    const pause = Math.min(70, 1000 / words.length)
    for (let n = 1; n < words.length; n++) {
      if (!keepGoing()) return
      write(words.slice(0, n))
      await sleep(pause)
    }
  }
  write(words)
}

export interface HandMark {
  find: string
  /** It will tap or type here, not only look */
  touch: boolean
  tapping: boolean
}

/**
 * The demo hand: a small ring that moves to the thing the voice talks about, and a
 * yellow line around that thing. It is only a picture: it never blocks a real tap.
 */
export function DemoHand({ mark }: { mark: HandMark | null }) {
  const lineRef = useRef<HTMLDivElement | null>(null)
  const ringRef = useRef<HTMLDivElement | null>(null)
  const find = mark?.find
  const touch = mark?.touch

  useEffect(() => {
    if (!find) return
    let frame = 0
    const follow = () => {
      frame = requestAnimationFrame(follow)
      const line = lineRef.current
      const ring = ringRef.current
      const el = findVisible(find)
      if (!line || !ring) return
      if (!el) {
        line.style.opacity = ring.style.opacity = '0'
        return
      }
      const box = el.getBoundingClientRect()
      const room = isMenu(el)
        ? { top: 0, bottom: window.innerHeight }
        : freeRoom(box)
      const top = Math.max(box.top - 5, room.top - 8)
      const bottom = Math.min(box.bottom + 5, room.bottom + 8)
      const left = Math.max(box.left - 5, 3)
      const right = Math.min(box.right + 5, window.innerWidth - 3)
      const seen = bottom - top > 16
      const radius = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 8
      Object.assign(line.style, {
        opacity: seen ? '1' : '0',
        transform: `translate(${left}px, ${top}px)`,
        width: `${right - left}px`,
        height: `${Math.max(0, bottom - top)}px`,
        borderRadius: `${Math.min(radius + 5, (bottom - top) / 2)}px`,
      })
      // Only looking: stay on the corner, off the words. A pin is tapped on its head.
      const wide = right - left > 150
      const x = !touch ? right - 8 : wide ? right - 34 : (left + right) / 2
      const y = !touch
        ? bottom - 4
        : el.matches('.ps-pin')
          ? top + 26
          : (top + bottom) / 2
      Object.assign(ring.style, {
        opacity: seen ? '1' : '0',
        transform: `translate(${x}px, ${y}px)`,
      })
    }
    follow()
    return () => cancelAnimationFrame(frame)
  }, [find, touch])

  if (!mark) return null
  return (
    <div
      aria-hidden
      data-testid='demo-hand'
      data-find={mark.find}
      data-tapping={mark.tapping}
      className='pointer-events-none fixed inset-0 z-45 overflow-hidden'
    >
      <div ref={lineRef} className='ps-hand-line' />
      <div ref={ringRef} className='ps-hand'>
        <span className='ps-hand-ring' data-tapping={mark.tapping} />
      </div>
    </div>
  )
}
