import { fullHistoryLimit } from '../engine/history'
import type { Frame } from '../engine/machine'

export const focusCount = 24
export interface Focus {
  frame: Frame
  positions: number[]
}
const memo = new WeakMap<Frame, Focus>()

/**
 * 1万本を1画素以下に潰す代わりに、操作中の棒を必ず含む24本を拡大。
 * 先頭の数手と中央のピボット、末尾の交換を同じ視野で追えるようにする。
 * 各棒は元の配列にある実物。値の平均化や高さによる選別はしない。
 */
export function focusFrame(frame: Frame): Focus {
  const cached = memo.get(frame)
  if (cached) return cached
  const n = frame.items.length
  if (n <= fullHistoryLimit) {
    const focus = { frame, positions: frame.items.map((_, i) => i) }
    memo.set(frame, focus)
    return focus
  }
  const spread = frame.step >= 96 || frame.op === 'done'
  const positions = spread
    ? Array.from({ length: focusCount }, (_, i) => Math.round(((i + 1) * n) / focusCount) - 1)
    : [
        0,
        1,
        2,
        3,
        4,
        5,
        6,
        ...Array.from({ length: 13 }, (_, i) => Math.floor(((i + 1) * (n - 1)) / 14)),
        n - 4,
        n - 3,
        n - 2,
        n - 1,
      ]
  const required = new Set(frame.active)
  if (frame.pivot !== undefined) required.add(frame.pivot)
  for (const index of required) {
    if (positions.includes(index)) continue
    let replace = 0
    let nearest = Infinity
    for (const [slot, value] of positions.entries()) {
      if (!required.has(value) && Math.abs(index - value) < nearest) {
        nearest = Math.abs(index - value)
        replace = slot
      }
    }
    positions[replace] = index
  }
  positions.sort((a, b) => a - b)
  const focused: Frame = {
    ...frame,
    items: positions.map((i) => frame.items[i]),
    fixed: new Set(positions.flatMap((index, slot) => (frame.fixed.has(index) ? [slot] : []))),
    pivot: frame.pivot === undefined ? undefined : positions.indexOf(frame.pivot),
    active: frame.active.map((i) => positions.indexOf(i)),
  }
  const result = { frame: focused, positions }
  memo.set(frame, result)
  return result
}
