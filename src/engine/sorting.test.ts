import { describe, expect, it } from 'vite-plus/test'
import { algorithms, byId } from './catalog'
import { createInput, initialInput, orders, sizes, type Order } from './input'
import { frameAt, Machine, record, slotBytes } from './machine'

const orderIds = Object.keys(orders) as Order[]
const edgeCases = [[], [1], [2, 1], [0, 0], [9, 1, 7, 1, 1, 3, 0], [5, 5, 5, 5]]

it('登録 ID は一意で、一覧から本体と3段階の解説を取得できる', () => {
  expect(new Set(algorithms.map((a) => a.id)).size).toBe(algorithms.length)
  for (const a of algorithms) {
    expect(byId(a.id)).toBe(a)
    expect(a.lessons).toHaveLength(3)
  }
})

it('入力を再現でき、ランダム配列には全要素が1つずつある', () => {
  const first = createInput(initialInput)
  expect(createInput(initialInput)).toEqual(first)
  expect(createInput({ ...initialInput, seed: initialInput.seed + 1 })).not.toEqual(first)
  expect(first.toSorted((a, b) => a - b)).toEqual(createInput({ ...initialInput, order: 'sorted' }))
})

describe.each(algorithms)('$name', (algorithm) => {
  it('全サイズ・全初期配列と境界例を正しく並べ、安定な方式は同値の順序を維持する', () => {
    const inputs = [
      ...edgeCases,
      ...sizes.flatMap((size) => orderIds.map((order) => createInput({ size, order, seed: 73 }))),
    ]
    for (const input of inputs) {
      const machine = new Machine(input)
      const expected = machine.items.toSorted((a, b) => a.value - b.value)
      algorithm.run(machine)
      expect(machine.items.map((it) => it.value)).toEqual(expected.map((it) => it.value))
      expect(new Set(machine.items.map((it) => it.origin)).size).toBe(input.length)
      if (algorithm.stable) expect(machine.items).toEqual(expected)
    }
  })

  it('履歴の先頭・末尾、途中の確定位置、各手の計数が整合する', () => {
    for (const order of orderIds) {
      const input = createInput({ size: 12, order, seed: 1337 })
      const original = input.slice()
      const trace = record(algorithm, input)
      const start = frameAt(trace, -1)
      const end = frameAt(trace, Infinity)
      expect(input).toEqual(original)
      expect(start.op).toBe('ready')
      expect(start.items.map((v) => v.value)).toEqual(original)
      expect(end.op).toBe('done')
      expect(end.fixed.size).toBe(input.length)
      expect(end.items.map((v) => v.value)).toEqual(original.toSorted((a, b) => a - b))
      expect(trace.peakBytes).toBeGreaterThan(0)
      let comparisons = 0,
        writes = 0,
        swaps = 0,
        buffers = 0
      for (const i of trace.frames.keys()) {
        const frame = frameAt(trace, i)
        if (frame.op !== 'ready' && frame.op !== 'done') {
          expect(frame.cue?.[1]).toBeTruthy()
          expect(frame.section?.[1]).toBeTruthy()
        }
        if (frame.op === 'compare') comparisons++
        if (frame.op === 'swap') swaps++
        if (frame.op === 'write') writes++
        if (frame.op === 'buffer') buffers++
        expect([frame.comparisons, frame.swaps, frame.writes, frame.buffers]).toEqual([
          comparisons,
          swaps,
          writes + swaps * 2,
          buffers,
        ])
        for (const i of frame.fixed) expect(frame.items[i]).toEqual(end.items[i])
        for (const i of frame.active) expect(frame.items[i]).toBeDefined()
        if (frame.pivot !== undefined) expect(frame.items[frame.pivot]).toBeDefined()
      }
    }
  })
})

it('バブルソートは整列済みなら1周で終了し、降順なら全組を交換する', () => {
  const bubble = byId('bubble')
  const sorted = record(bubble, [1, 2, 3, 4])
  const reversed = record(bubble, [4, 3, 2, 1])
  expect(frameAt(sorted, Infinity)).toMatchObject({ comparisons: 3, swaps: 0, writes: 0 })
  expect(frameAt(reversed, Infinity)).toMatchObject({ comparisons: 6, swaps: 6, writes: 12 })
})

it('補助記憶は作業領域の最大同時使用数で数える', () => {
  const input = [4, 2, 3, 1]
  expect(record(byId('merge'), input).peakBytes).toBe(4 * slotBytes)
  expect(record(byId('heap'), input).peakBytes).toBe(slotBytes)
  expect(record(byId('counting'), input).peakBytes).toBe((4 + 5) * slotBytes)
  expect(record(byId('radix'), [40, 20, 30, 10]).peakBytes).toBe((4 + 10) * slotBytes)
  expect(record(byId('quick'), [1, 1, 1, 1]).peakBytes).toBe((3 * 3 + 1) * slotBytes)
})

it('退避した挿入キーや補助配列の比較では、上書き済みの棒を比較対象にしない', () => {
  const insert = record(byId('insertion'), [3, 2, 1])
  const held = frameAt(
    insert,
    insert.frames.findIndex((frame) => frame.cue?.[1] === '2 > 1'),
  )
  expect(held?.active).toEqual([0])
  expect(held?.items.map((item) => item.value)).toEqual([2, 3, 3])
  const merge = record(byId('merge'), [4, 2, 3, 1])
  const compared = merge.frames.filter((frame) => frame.op === 'compare')
  expect(compared.length).toBeGreaterThan(0)
  for (const frame of compared) {
    expect(frame.cue?.[0]).toBe('補助配列')
    expect(frame.active).toEqual([])
  }
})
