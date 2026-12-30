import type { Machine } from './machine'

/** 1 周で交換がなければ、その時点で残りの区間も整列済み。 */
export function bubble(m: Machine) {
  const { tape } = m
  tape?.reserve(1)
  tape?.start('左から隣り合う2本を比べ、大きい値を右へ送ります。')
  for (let end = m.items.length - 1; end > 0; end--) {
    tape?.narrate(
      `${m.items.length - end} 周目`,
      `隣同士を比べながら、区間の最大値を ${end + 1} 番目まで送ります。`,
    )
    let moved = false
    for (let i = 0; i < end; i++) {
      tape?.stage(i === end - 1 ? 2 : 0)
      if (m.compare(i, i + 1) > 0) {
        tape?.stage(i === end - 1 ? 2 : 1)
        m.swap(i, i + 1)
        moved = true
      }
    }
    tape?.fix(end)
    tape?.round()
    if (!moved) break
  }
}

export function selection(m: Machine) {
  const { tape } = m
  tape?.reserve(2) // 最小位置と交換時の一時退避
  tape?.start('未整列の区間で最も小さい値を探し、左端に置きます。')
  for (let i = 0; i < m.items.length - 1; i++) {
    tape?.narrate(
      '最小値を選択',
      `残り ${m.items.length - i} 本の最小値を見つけて、左から ${i + 1} 番目に置きます。`,
    )
    let min = i
    for (let j = i + 1; j < m.items.length; j++) {
      tape?.stage(j === i + 1 ? 0 : 1)
      if (m.compare(j, min) < 0) min = j
    }
    tape?.stage(2)
    m.swap(i, min)
    tape?.fix(i)
    tape?.round()
  }
}

/** バブルソートの走査方向を交互に変え、両端から確定させる。 */
export function cocktail(m: Machine) {
  const { tape } = m
  let lo = 0
  let hi = m.items.length - 1
  tape?.reserve(1)
  tape?.start('右へ、次は左へ。隣同士を比べながら両端を確定します。')
  while (lo < hi) {
    let moved = false
    tape?.narrate('右へ進む', `右へ向かって大きい値を送り、${hi + 1} 番目を確定します。`)
    tape?.stage(0)
    for (let i = lo; i < hi; i++) {
      if (m.compare(i, i + 1) > 0) {
        m.swap(i, i + 1)
        moved = true
      }
    }
    if (!moved) break
    tape?.fix(hi--)
    moved = false
    tape?.narrate('左へ戻る', `左へ向かって小さい値を送り、${lo + 1} 番目を確定します。`)
    for (let i = hi; i > lo; i--) {
      tape?.stage(i === lo + 1 ? 2 : 1)
      if (m.compare(i - 1, i) > 0) {
        m.swap(i - 1, i)
        moved = true
      }
    }
    if (!moved) break
    tape?.fix(lo++)
    tape?.round()
  }
}

/** 間隔が 1 になった後も、交換がなくなるまで反復する。 */
export function comb(m: Machine) {
  const { tape, items } = m
  let gap = items.length
  let moved = true
  tape?.reserve(1)
  tape?.start('離れた2本を比べて、位置が大きくずれた値を先に動かします。')
  while (gap > 1 || moved) {
    gap = Math.max(1, Math.floor(gap / 1.3))
    tape?.narrate(
      `間隔 ${gap} で比較`,
      gap === 1
        ? '交換のない1周が現れるまで、隣同士を比べます。'
        : `${gap} 本先と比べながら右へ進み、逆順なら交換します。`,
    )
    moved = false
    for (let i = 0; i + gap < items.length; i++) {
      tape?.stage(gap === 1 ? 2 : i === 0 ? 0 : 1)
      if (m.compare(i, i + gap) > 0) {
        m.swap(i, i + gap)
        moved = true
      }
    }
    tape?.round()
  }
}
