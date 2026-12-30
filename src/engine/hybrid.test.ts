import { expect, it } from 'vite-plus/test'
import { byId } from './catalog'
import { createInput, createRandom } from './input'
import { frameAt, Machine, record } from './machine'

it('イントロソートが小さな入力を挿入ソートで処理し、偏った分割ではヒープへ切り替える', () => {
  const intro = byId('intro')
  const small = record(intro, [4, 3, 2, 1])
  expect(small.frames[0].pivot).toBeUndefined()
  expect(small.frames.every((f) => f.phase === 1)).toBe(true)

  // 等値を多数含むと、ピボット未満だけを左に集める分割は偏る。
  const input = createInput({ order: 'few', size: 10000, seed: 10422 })
  const hybrid = record(intro, input)
  const quick = record(byId('quick'), input)
  expect(hybrid.frames.some((f) => f.phase === 2)).toBe(true)
  expect(hybrid.total).toBeLessThan(quick.total)
  expect(hybrid.peakBytes).toBeLessThan(quick.peakBytes)
  expect(frameAt(hybrid, Infinity).items.map((x) => x.value)).toEqual(
    input.toSorted((a, b) => a - b),
  )
})

it('ティムソートは昇順の列を1回の走査で検出し、逆順の列は反転して使う', () => {
  const tim = byId('tim')
  const ascending = Array.from({ length: 10000 }, (_, i) => i + 1)
  const ordered = record(tim, ascending)
  expect(frameAt(ordered, Infinity)).toMatchObject({ comparisons: 9999, writes: 0, buffers: 0 })
  const reverse = record(tim, ascending.toReversed())
  expect(frameAt(reverse, Infinity)).toMatchObject({ comparisons: 9999, swaps: 5000, buffers: 0 })
})

it('端数のある区間や同値を含む列を二分挿入で伸ばしても、結合で元の順序を失わない', () => {
  const random = createRandom(917)
  for (const size of [17, 31, 32, 33, 63, 64, 65, 127, 223, 516, 2053]) {
    const input = Array.from({ length: size }, () => Math.floor(random() * 17))
    for (const id of ['tim', 'bucket']) {
      const machine = new Machine(input)
      const original = machine.items.slice()
      byId(id).run(machine)
      expect(machine.items).toEqual(original.toSorted((a, b) => a.value - b.value))
    }
  }
})
