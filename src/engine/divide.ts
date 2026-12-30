import type { Item, Machine } from './machine'

/** 中央の要素を選び、いったん右端へ退避する Lomuto 法。 */
export function quick(m: Machine) {
  const { items, tape } = m
  const middle = (lo: number, hi: number) => Math.floor((lo + hi) / 2)
  const center = middle(0, items.length - 1)
  if (items.length) tape?.markPivot(center)
  tape?.start(
    items.length
      ? `中央の ${items[center].value} をピボットに選び、大小で分けます。`
      : '空の配列です。',
  )

  function split(lo: number, hi: number) {
    if (lo >= hi) {
      if (lo === hi) tape?.fix(lo)
      return
    }
    // 左右の境界と分割位置を再帰中に保持。交換用スロットは全体で共有する。
    tape?.reserve(3)
    const pivot = middle(lo, hi)
    tape?.narrate(
      '大小で分割',
      `${lo + 1}〜${hi + 1} 番目のうち、基準の ${items[pivot].value} より小さい値を左に集めます。`,
    )
    tape?.stage(0)
    tape?.markPivot(pivot)
    m.swap(pivot, hi)
    tape?.stage(1)
    let boundary = lo
    for (let i = lo; i < hi; i++) {
      // [lo, boundary) には常にピボット未満の値だけがある。
      if (m.compare(i, hi) < 0) m.swap(boundary++, i)
    }

    tape?.stage(2)
    m.swap(boundary, hi)
    tape?.fix(boundary)
    tape?.markPivot()
    tape?.round()
    split(lo, boundary - 1)
    split(boundary + 1, hi)
    tape?.release(3)
  }

  if (items.length > 1) tape?.reserve(1)
  split(0, items.length - 1)
}

/** ボトムアップのマージ。左右で値が同じなら常に左を採用し、安定性を保つ。 */
export function merge(m: Machine) {
  const { items, tape } = m
  const n = items.length
  const buffer = Array.from<Item>({ length: n })
  tape?.reserve(n)
  tape?.start('1本ずつの列から始め、隣り合う列を順にまとめます。')

  for (let width = 1; width < n; width *= 2) {
    tape?.narrate('2列を結合', `幅 ${width} の列を組にし、先頭の小さいほうから取り出します。`)
    for (let lo = 0; lo + width < n; lo += width * 2) {
      const mid = lo + width
      const hi = Math.min(lo + width * 2, n)
      tape?.stage(0)
      for (let i = lo; i < hi; i++) {
        buffer[i] = items[i]
        tape?.buffer(
          i,
          `幅 ${width} の列を結合するため、${items[i].value} を補助配列に写します。`,
          ['補助配列へコピー', String(items[i].value)],
        )
      }

      let left = lo
      let right = mid
      for (let dest = lo; dest < hi; dest++) {
        tape?.stage(1)
        const fromLeft = right >= hi || (left < mid && m.compareBuffer(buffer, left, right) <= 0)
        tape?.stage(2)
        m.write(dest, fromLeft ? buffer[left++] : buffer[right++])
        if (width * 2 >= n) tape?.fix(dest)
      }
    }
    tape?.round()
  }
}

/** ヒープを配列上に構築する。根からの移動をループにし、再帰用領域を使わない。 */
export function heap(m: Machine) {
  const { items, tape } = m
  tape?.reserve(1)
  tape?.start('親が子より小さくならないように、下の段からヒープを作ります。')

  function siftDown(root: number, end: number) {
    while (2 * root + 1 < end) {
      let child = 2 * root + 1
      if (child + 1 < end && m.compare(child, child + 1) < 0) child++
      if (m.compare(root, child) >= 0) break
      m.swap(root, child)
      root = child
    }
  }

  tape?.narrate('ヒープを構築', '親と子を比べ、大きいほうを親の位置へ上げます。')
  for (let i = Math.floor(items.length / 2) - 1; i >= 0; i--) siftDown(i, items.length)
  tape?.narrate('最大値を取り出す', '先頭を右端に移し、次に大きい値を先頭まで引き上げます。')
  for (let end = items.length - 1; end > 0; end--) {
    tape?.stage(1)
    m.swap(0, end)
    tape?.fix(end)
    tape?.stage(2)
    siftDown(0, end)
    tape?.round()
  }
}
