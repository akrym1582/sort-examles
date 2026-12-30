import type { Machine } from './machine'

/** 間隔 gap の部分列に対する挿入。gap = 1 が通常の挿入ソート。 */
export function insertRange(m: Machine, lo: number, hi: number, gap = 1, nested = false) {
  const { items } = m
  const tape = nested ? undefined : m.tape
  for (let i = lo + gap; i < hi; i++) {
    const key = items[i]
    let j = i
    while (j >= lo + gap) {
      tape?.stage(0)
      if (m.compareKey(j - gap, key) <= 0) break
      tape?.stage(1)
      m.write(j, items[j - gap])
      j -= gap
    }
    tape?.stage(2)
    if (j !== i) {
      m.write(j, key)
      if (gap === 1) tape?.round()
    }
  }
}

export function insertion(m: Machine) {
  m.tape?.reserve(1)
  m.tape?.start('左の整列済みの列に、次の1本を差し込みます。')
  m.tape?.narrate('順番に挿入', '取り出した値より大きい要素を右へずらし、空きに差し込みます。')
  insertRange(m, 0, m.items.length)
}

export function shell(m: Machine) {
  m.tape?.reserve(1)
  m.tape?.start('まず半分の間隔で挿入し、間隔を縮めて仕上げます。')
  for (let gap = Math.floor(m.items.length / 2); gap > 0; gap = Math.floor(gap / 2)) {
    m.tape?.narrate(
      `間隔 ${gap} で挿入`,
      gap === 1
        ? '最後は隣り合う値を比べ、順番を仕上げます。'
        : `${gap} 本おきの要素を1つの列とみなし、挿入ソートをかけます。`,
    )
    insertRange(m, 0, m.items.length, gap)
    m.tape?.round()
  }
}

export function binaryInsertion(m: Machine) {
  const { tape } = m
  tape?.reserve(1)
  tape?.start('整列した範囲を半分ずつ絞り、挿入先を見つけます。')
  tape?.narrate('二分探索で挿入', '左の列を半分ずつ絞って挿入先を探し、1本分の空きを作ります。')
  binaryRange(m, 0, 1, m.items.length)
}

/** [start, sorted) はすでに整列済み。ティムソートでは発見した自然な列の直後から挿入する。 */
export function binaryRange(
  m: Machine,
  start: number,
  sorted: number,
  end: number,
  nested = false,
) {
  const tape = nested ? undefined : m.tape
  const { items } = m
  for (let i = sorted; i < end; i++) {
    let lo = start
    let hi = i
    const key = items[i]
    tape?.stage(0)
    // 等しい値の直後を挿入位置にして、同じ値の順序を維持する。
    while (lo < hi) {
      const mid = Math.floor((lo + hi) / 2)
      if (m.compare(mid, i) <= 0) lo = mid + 1
      else hi = mid
    }
    tape?.stage(1)
    for (let j = i; j > lo; j--) m.write(j, items[j - 1])
    tape?.stage(2)
    if (lo !== i) {
      m.write(lo, key)
      tape?.round()
    }
  }
}
