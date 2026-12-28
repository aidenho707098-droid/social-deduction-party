import { useLayoutEffect, useRef } from 'react'
import { prefersReducedMotion, useTheme } from './themeContext'

const SLIDE_MS = 300
export const ENTRY_DELAY_MS = 450 // let the board land (and the phase sheet pass) first
export const AFTER_REVEAL_MS = 1300 // the same, on a screen that opens with a reveal card

// Leaderboard rows slide past each other when the ranking changes. Put the
// returned ref on the list; each row needs data-rank-id. `order` is the ids
// top to bottom. `from` (optional) is the ranking to start from when the
// board first appears, e.g. the standings before this round.
//
// Rows are already in their final place in the page; only a transform is
// animated, starting from wherever each row is on screen right now. So a
// change mid-slide carries on smoothly, and stopping early still leaves
// every row where it belongs. Classic: no animation.
export function useRankSlide(order, from = null, entryDelay = ENTRY_DELAY_MS) {
  const { isPaper } = useTheme()
  const ref = useRef(null)
  const tops = useRef(null)
  const running = useRef(new Map())
  const key = order.join('|')

  useLayoutEffect(() => {
    const list = ref.current
    if (!list) return
    const rows = [...list.querySelectorAll('[data-rank-id]')]
    const next = new Map(rows.map((el) => [el.dataset.rankId, el.offsetTop]))
    let prev = tops.current
    const entering = !prev && !!from
    if (entering) {
      const slots = rows.map((el) => el.offsetTop)
      prev = new Map(from.map((id, i) => [String(id), slots[i]]))
    }
    tops.current = next
    if (!isPaper || !prev || prefersReducedMotion()) return

    for (const el of rows) {
      const id = el.dataset.rankId
      const was = prev.get(id)
      if (was === undefined) continue
      const old = running.current.get(id)
      const inFlight = old?.playState === 'running' ? new DOMMatrix(getComputedStyle(el).transform).m42 : 0
      old?.cancel()
      const dy = was + inFlight - next.get(id)
      if (Math.abs(dy) < 1) continue
      running.current.set(
        id,
        el.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], {
          duration: SLIDE_MS,
          delay: entering ? entryDelay : 0,
          fill: 'backwards',
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        })
      )
    }
    // `from` only matters the first time.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, isPaper])

  return ref
}
