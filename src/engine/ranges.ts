import type { Item, Machine } from './machine'

/**
 * 単独のソートと複合ソートが同じ処理を使えるよう、すべて半開区間 [lo, hi) を受け取る。
 * nested では呼び出した側が解説の章を決める。操作数・確定位置はどちらでも記録する。
 */

/** 中央の値を一度末尾に移して仕切りを作る Lomuto 法。戻り値はピボットの確定位置。 */
export function partition(m: Machine, lo: number, hi: number, nested = false) {
  const { tape } = m
  const detail = nested ? undefined : tape
  const end = hi - 1
  const pivot = Math.floor((lo + end) / 2)
  detail?.narrate(
    '大小で分割',
    `${lo + 1}〜${hi} 番目のうち、基準の ${m.items[pivot].value} より小さい値を左に集めます。`,
  )
  detail?.stage(0)
  tape?.markPivot(pivot)
  m.swap(pivot, end)
  detail?.stage(1)
  let boundary = lo
  for (let i = lo; i < end; i++) {
    // [lo, boundary) には常にピボット未満の値だけがある。
    if (m.compare(i, end) < 0) m.swap(boundary++, i)
  }
  detail?.stage(2)
  m.swap(boundary, end)
  tape?.fix(boundary)
  tape?.markPivot()
  tape?.round()
  return boundary
}

/** 左 [lo, mid) と右 [mid, hi) を安定に結合する。値が同じなら左を先に採用する。 */
export function combine(
  m: Machine,
  buffer: Item[],
  lo: number,
  mid: number,
  hi: number,
  nested = false,
) {
  const { items, tape } = m
  const detail = nested ? undefined : tape
  const final = lo === 0 && hi === items.length
  detail?.stage(0)
  for (let i = lo; i < hi; i++) {
    buffer[i] = items[i]
    tape?.buffer(i, `隣り合う列を結合するため、${items[i].value} を補助配列に写します。`, [
      '補助配列へコピー',
      String(items[i].value),
    ])
  }
  let left = lo
  let right = mid
  for (let dest = lo; dest < hi; dest++) {
    detail?.stage(1)
    const fromLeft = right >= hi || (left < mid && m.compareBuffer(buffer, left, right) <= 0)
    detail?.stage(2)
    m.write(dest, fromLeft ? buffer[left++] : buffer[right++])
    if (final) tape?.fix(dest)
  }
}

/** 根や子の位置は区間内での相対位置。比較・交換の直前に配列全体の添字に直す。 */
export function heapRange(m: Machine, lo: number, hi: number, nested = false) {
  const { tape } = m
  const detail = nested ? undefined : tape
  const length = hi - lo
  function siftDown(root: number, end: number) {
    // 大きな子を選び、ヒープ条件が満たされるまで根を下げる。再帰用領域は不要。
    while (2 * root + 1 < end) {
      let child = 2 * root + 1
      if (child + 1 < end && m.compare(lo + child, lo + child + 1) < 0) child++
      if (m.compare(lo + root, lo + child) >= 0) break
      m.swap(lo + root, lo + child)
      root = child
    }
  }
  detail?.narrate('ヒープを構築', '親と子を比べ、大きいほうを親の位置へ上げます。')
  for (let i = Math.floor(length / 2) - 1; i >= 0; i--) siftDown(i, length)
  detail?.narrate('最大値を取り出す', '先頭を右端に移し、次に大きい値を先頭まで引き上げます。')
  for (let end = length - 1; end > 0; end--) {
    detail?.stage(1)
    m.swap(lo, lo + end)
    tape?.fix(lo + end)
    detail?.stage(2)
    siftDown(0, end)
    detail?.round()
  }
  if (length) tape?.fix(lo)
}
