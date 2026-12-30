import type { Item, Machine } from './machine'

// 画面が生成するのは非負の整数。キー同士の比較が必要なのは最大値の探索だけ。
function maximum(m: Machine) {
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
  for (let i = 0; i < items.length; i++) {
    const key = keyOf(items[i].value)
    counts[key]++
    tape?.buffer(
      i,
      `${place ? place + ' の位が' : '値が'} ${key} の要素を数えます。現在 ${counts[key]} 個です。`,
    )
  }
  tape?.stage(1)
  for (let i = 1; i < counts.length; i++) {
    counts[i] += counts[i - 1]
    tape?.buffer(undefined, `${i} 以下のキーは計 ${counts[i]} 個。置き場所の右端が決まります。`)
  }
  // 右から処理すると、同じキーを持つ要素は元の順序のまま並ぶ。
  for (let i = items.length - 1; i >= 0; i--) {
    const dest = --counts[keyOf(items[i].value)]
    output[dest] = items[i]
    tape?.buffer(i, `${items[i].value} を補助配列の ${dest + 1} 番目に置きます。`)
  }
  tape?.stage(2)
  for (let i = 0; i < items.length; i++) {
    m.write(i, output[i])
    if (!place) tape?.fix(i)
  }
  tape?.release(buckets + items.length)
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
