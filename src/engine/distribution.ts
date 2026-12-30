import { insertRange } from './insertion'
import type { Item, Machine } from './machine'

// 画面が生成するのは非負の整数。キー同士の比較が必要なのは最大値の探索だけ。
function maximum(m: Machine) {
  m.tape?.narrate('最大値を探す', '左から順に、これまでで最も大きな値と比較します。')
  let max = 0
  for (let i = 1; i < m.items.length; i++) {
    if (m.compare(i, max) > 0) max = i
  }
  return m.items[max]?.value ?? 0
}

/** 累積度数を「そのキーを書き込む範囲の右端」として使う安定な分配。 */
function distribute(m: Machine, buckets: number, place?: number) {
  const { items, tape } = m
  const keyOf = (value: number) => (place ? Math.floor(value / place) % 10 : value)
  const counts = new Float64Array(buckets)
  const output = Array.from<Item>({ length: items.length })
  tape?.reserve(buckets + items.length)
  tape?.stage(0)
  tape?.narrate(
    '個数を数える',
    place
      ? `各要素の ${place} の位に注目し、0〜9 の数字ごとに分類します。`
      : '同じ値が何本ずつあるかを度数表に記録します。',
  )
  for (let i = 0; i < items.length; i++) {
    const key = keyOf(items[i].value)
    counts[key]++
    tape?.buffer(
      i,
      `${place ? place + ' の位が' : '値が'} ${key} の要素を数えます。現在 ${counts[key]} 個です。`,
      ['度数表', `${key} → ${counts[key]} 個`],
    )
  }
  if (!place) tape?.round()
  tape?.stage(1)
  tape?.narrate('置き場所を計算', '個数を順に足して、各グループの右端を決めます。')
  for (let i = 1; i < counts.length; i++) {
    counts[i] += counts[i - 1]
    tape?.buffer(undefined, `${i} 以下のキーは計 ${counts[i]} 個。置き場所の右端が決まります。`, [
      '累積度数',
      `${i} 以下 → ${counts[i]} 個`,
    ])
  }
  // 右から処理すると、同じキーを持つ要素は元の順序のまま並ぶ。
  tape?.narrate('補助配列へ分配', '元の順番を保つため、列の右端から順に配置します。')
  for (let i = items.length - 1; i >= 0; i--) {
    const dest = --counts[keyOf(items[i].value)]
    output[dest] = items[i]
    tape?.buffer(i, `${items[i].value} を補助配列の ${dest + 1} 番目に置きます。`, [
      '補助配列',
      `${items[i].value} → ${dest + 1} 番目`,
    ])
  }
  tape?.stage(2)
  tape?.narrate(
    '書き戻し',
    place
      ? `${place} の位の順に、補助配列から元の列に書き戻します。`
      : '個数を使って並べた結果を、元の列に書き戻します。',
  )
  for (let i = 0; i < items.length; i++) {
    m.write(i, output[i])
    if (!place) tape?.fix(i)
  }
  tape?.release(buckets + items.length)
  tape?.round()
}

export function counting(m: Machine) {
  m.tape?.start('最大値を探し、値ごとの個数から置き場所を求めます。')
  distribute(m, maximum(m) + 1)
}

export function radix(m: Machine) {
  m.tape?.start('最大値を調べ、1の位から順番に数字ごとに振り分けます。')
  const max = maximum(m)
  for (let place = 1; place <= max; place *= 10) distribute(m, 10, place)
}

/** 値の範囲に比例してバケットを選ぶ。均等な分布なら1つの箱に平均4個程度入る。 */
export function bucket(m: Machine) {
  const { items, tape } = m
  tape?.start('値の範囲を等分し、小さい値から順に別々の箱へ入れます。')
  const range = maximum(m) + 1
  const count = Math.max(1, Math.ceil(items.length / 4))
  const buckets = Array.from({ length: count }, (): Item[] => [])
  tape?.reserve(count + items.length)
  tape?.narrate('箱に分配', `値の範囲を ${count} 個に分け、対応する箱へ左から順に入れます。`)
  for (let i = 0; i < items.length; i++) {
    const item = items[i]
    const index = Math.floor((item.value * count) / range)
    buckets[index].push(item)
    tape?.buffer(i, `${item.value} を ${index + 1} 番目の箱に入れます。`, [
      '分配',
      `${item.value} → 箱 ${index + 1}`,
    ])
  }
  tape?.round()

  // 全要素がバケット内に退避されているため、元の配列を左から使い直せる。
  let dest = 0
  for (const bucket of buckets) {
    if (!bucket.length) continue
    const first = dest
    tape?.stage(1)
    tape?.narrate('箱ごとに戻す', '小さい範囲の箱から順に、中身を配列に書き戻します。')
    for (const item of bucket) m.write(dest++, item)
    if (bucket.length > 1) {
      tape?.stage(2)
      tape?.narrate('箱の中を整列', '同じ箱から戻した短い列を、挿入ソートで整えます。')
      tape?.reserve(1)
      insertRange(m, first, dest, 1, true)
      tape?.release(1)
    }
    if (tape) for (let i = first; i < dest; i++) tape.fix(i)
  }
  tape?.release(count + items.length)
}
