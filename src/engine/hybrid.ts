import { binaryRange, insertRange } from './insertion'
import type { Item, Machine } from './machine'
import { combine, heapRange, partition } from './ranges'

const smallRange = 16

/**
 * イントロソート。クイックソートの偏った分割が続いても、深さの上限でヒープに
 * 切り替えるため最悪 O(n log n)。短い区間では挿入ソートの定数コストが小さい。
 */
export function intro(m: Machine) {
  const { tape, items } = m
  const n = items.length
  if (n > smallRange) tape?.markPivot(Math.floor((n - 1) / 2))
  else tape?.stage(1)
  tape?.start(
    n > smallRange
      ? 'まず中央の要素を基準に、クイックソートで分けます。'
      : '16本以下なので、最初から挿入ソートで並べます。',
  )
  if (n > 1) tape?.reserve(1)

  function split(lo: number, hi: number, depth: number) {
    if (hi - lo <= smallRange) {
      if (hi <= lo) return
      tape?.stage(1)
      tape?.narrate('小区間を整列', '16本以下になった区間は、挿入ソートで仕上げます。')
      insertRange(m, lo, hi, 1, true)
      if (tape) for (let i = lo; i < hi; i++) tape.fix(i)
      return
    }
    if (depth === 0) {
      tape?.stage(2)
      tape?.narrate('ヒープへ切替', '分割が偏ったので、この区間はヒープソートで並べます。')
      heapRange(m, lo, hi, true)
      return
    }
    // 両端・分割位置・残りの深さを保存する。
    tape?.reserve(4)
    tape?.stage(0)
    tape?.narrate(
      '大小で分割',
      `中央の要素を基準に分けます。分割できる深さは残り ${depth} 段です。`,
    )
    const boundary = partition(m, lo, hi, true)
    split(lo, boundary, depth - 1)
    split(boundary + 1, hi, depth - 1)
    tape?.release(4)
  }
  split(0, n, 2 * Math.floor(Math.log2(Math.max(1, n))))
}

interface Run {
  start: number
  length: number
}

// 32本以上の入力で最短の列を16〜32本に調整する。切り捨てた下位に1があれば切り上げ。
function minRun(n: number) {
  let extra = 0
  while (n >= 32) {
    extra |= n & 1
    n >>>= 1
  }
  return n + extra
}

/** 同値の位置を逆転させないよう、降順として扱うのは「厳密な降順」だけ。 */
function scanRun(m: Machine, start: number) {
  const n = m.items.length
  if (start + 1 >= n) return n
  const reverse = m.compare(start + 1, start) < 0
  let end = start + 2
  while (end < n && m.compare(end, end - 1) < 0 === reverse) end++
  if (reverse) {
    for (let i = start, j = end - 1; i < j; i++, j--) m.swap(i, j)
  }
  return end
}

/**
 * ティムソートの学習版。自然な列の検出、二分挿入による延長、列の長さに応じた
 * 結合を実装する。連勝時のギャロッピングは省き、結合には共通の安定マージを使う。
 */
export function tim(m: Machine) {
  const { tape, items } = m
  tape?.start('左から、すでに昇順か降順で並んでいる列を探します。')
  const n = items.length
  const minimum = minRun(n)
  const runs: Run[] = []
  let buffer: Item[] | undefined
  if (n > 1) tape?.reserve(1)

  function mergePair(i: number) {
    const left = runs[i]
    const right = runs[i + 1]
    if (!buffer) {
      buffer = Array.from<Item>({ length: n })
      tape?.reserve(n)
    }
    tape?.stage(2)
    tape?.narrate(
      '列を結合',
      `${left.length} 本の列と ${right.length} 本の列を、小さい順にまとめます。`,
    )
    combine(m, buffer, left.start, right.start, right.start + right.length, true)
    left.length += right.length
    runs.splice(i + 1, 1)
    tape?.release(2)
    tape?.round()
  }

  function collapse() {
    // 末尾3列を A, B, C として A > B+C かつ B > C を保つ。
    // 結合で1段奥の条件も崩れ得るので、4列目との関係も確認する。
    while (runs.length > 1) {
      let i = runs.length - 2
      const b = runs[i].length
      const c = runs[i + 1].length
      if (
        (i > 0 && runs[i - 1].length <= b + c) ||
        (i > 1 && runs[i - 2].length <= runs[i - 1].length + b)
      ) {
        if (runs[i - 1].length < c) i--
      } else if (b > c) break
      mergePair(i)
    }
  }

  for (let lo = 0; lo < n;) {
    tape?.stage(0)
    tape?.narrate('列を検出', 'すでに並んでいる範囲を調べます。降順の列は逆にして使います。')
    const end = scanRun(m, lo)
    const hi = Math.min(n, Math.max(end, lo + minimum))
    if (hi > end) {
      tape?.stage(1)
      tape?.narrate('短い列を延長', `二分挿入ソートを使い、${hi - lo} 本の列まで伸ばします。`)
      binaryRange(m, lo, end, hi, true)
    }
    runs.push({ start: lo, length: hi - lo })
    tape?.reserve(2) // 列の開始位置と長さ
    collapse()
    lo = hi
  }
  // 未結合の列をすべてまとめる。隣り合う列だけを結合して安定性を保つ。
  while (runs.length > 1) {
    const i = runs.length - 2
    mergePair(i > 0 && runs[i - 1].length < runs[i + 1].length ? i - 1 : i)
  }
}
