import type { Machine } from './machine'

/** 間隔 gap の部分列に対する挿入。gap = 1 が通常の挿入ソート。 */
function insertWithGap(m: Machine, gap: number) {
  const { items, tape } = m
  for (let i = gap; i < items.length; i++) {
    const key = items[i]
    let j = i
    while (j >= gap) {
      tape?.stage(0)
      if (m.compare(j - gap, i, items[j - gap], key) <= 0) break
      tape?.stage(1)
      m.write(j, items[j - gap])
      j -= gap
    }
    tape?.stage(2)
    if (j !== i) m.write(j, key)
  }
}

export function insertion(m: Machine) {
  m.tape?.reserve(1)
  m.tape?.start('左の整列済みの列に、次の1本を差し込みます。')
  insertWithGap(m, 1)
}

export function shell(m: Machine) {
  m.tape?.reserve(1)
  m.tape?.start('まず半分の間隔で挿入し、間隔を縮めて仕上げます。')
  for (let gap = Math.floor(m.items.length / 2); gap > 0; gap = Math.floor(gap / 2)) {
    insertWithGap(m, gap)
  }
}

export function binaryInsertion(m: Machine) {
  const { tape, items } = m
  tape?.reserve(1)
  tape?.start('整列した範囲を半分ずつ絞り、挿入先を見つけます。')
  for (let i = 1; i < items.length; i++) {
    let lo = 0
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
    if (lo !== i) m.write(lo, key)
  }
}
