import type { Item, Machine } from './machine'
import { combine, heapRange, partition } from './ranges'

/** 中央の要素をピボットとして再帰的に左右へ分割する。 */
export function quick(m: Machine) {
  const { items, tape } = m
  const center = Math.floor((items.length - 1) / 2)
  if (items.length) tape?.markPivot(center)
  tape?.start(
    items.length
      ? `中央の ${items[center].value} をピボットに選び、大小で分けます。`
      : '空の配列です。',
  )

  function split(lo: number, hi: number) {
    if (hi - lo <= 1) {
      if (hi > lo) tape?.fix(lo)
      return
    }
    // 左右の境界と分割位置を再帰中に保持。交換用スロットは全体で共有する。
    tape?.reserve(3)
    const boundary = partition(m, lo, hi)
    split(lo, boundary)
    split(boundary + 1, hi)
    tape?.release(3)
  }
  if (items.length > 1) tape?.reserve(1)
  split(0, items.length)
}

/** 1本ずつの列から始め、結合する列の幅を毎回倍にするボトムアップ方式。 */
export function merge(m: Machine) {
  const { items, tape } = m
  const n = items.length
  const buffer = Array.from<Item>({ length: n })
  tape?.reserve(n)
  tape?.start('1本ずつの列から始め、隣り合う列を順にまとめます。')

  for (let width = 1; width < n; width *= 2) {
    tape?.narrate('2列を結合', `幅 ${width} の列を組にし、先頭の小さいほうから取り出します。`)
    for (let lo = 0; lo + width < n; lo += width * 2) {
      combine(m, buffer, lo, lo + width, Math.min(lo + width * 2, n))
    }
    tape?.round()
  }
}

export function heap(m: Machine) {
  m.tape?.reserve(1)
  m.tape?.start('親が子より小さくならないように、下の段からヒープを作ります。')
  heapRange(m, 0, m.items.length)
}
