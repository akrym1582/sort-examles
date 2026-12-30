import { expect, it } from 'vite-plus/test'
import { byId } from '../engine/catalog'
import { frameAt, record } from '../engine/machine'
import { barsAt, layoutFor } from './layout'

it('表示倍率やカメラの向きによらず、高さの比と中央揃えを維持する', () => {
  const frame = frameAt(record(byId('heap'), [1, 4, 3, 2]), 0)
  for (const compact of [true, false]) {
    for (const flat of [true, false]) {
      const view = layoutFor(900, 360, frame.items.length, compact, flat)
      const bars = barsAt(frame, undefined, 1, view, 4)
      expect(bars[0].x + bars[3].x).toBeCloseTo(view.width)
      for (const bar of bars) {
        expect((bar.height * 4) / view.maxHeight).toBeCloseTo(frame.items[bar.index].value)
      }
      expect(view.depth === 0).toBe(flat)
    }
  }
})

it('連続した交換を逆向きに1手戻したときも、同じ2本が高さを保ち前後にすれ違う', () => {
  const trace = record(byId('quick'), [2, 1, 3, 4, 5, 6, 7])
  const frames = trace.frames.map((_, index) => frameAt(trace, index))
  const i = frames.findIndex((f, index) => f.op === 'swap' && frames[index - 1].op === 'swap')
  expect(i).toBeGreaterThan(0)
  const view = layoutFor(1024, 480, 7, false, false)
  const [a, b] = frames[i].active
  const forward = barsAt(frames[i], frames[i - 1], 0.5, view, 7)
  const reverse = barsAt(frames[i - 1], frames[i], 0.5, view, 7)
  for (const bars of [forward, reverse]) {
    expect(bars[a].x).toBeCloseTo(bars[b].x)
    expect(bars[a].z * bars[b].z).toBeLessThan(0)
    expect(bars.filter((bar) => Math.abs(bar.z) > 0.1)).toHaveLength(2)
  }
  expect(forward[a].height).toBeCloseTo(reverse[b].height)
  expect(forward[b].height).toBeCloseTo(reverse[a].height)
})

it('完了時はすべての棒が同じ確定色で基準線に着地する', () => {
  const trace = record(byId('bubble'), [3, 2, 4, 1])
  const frames = trace.frames.map((_, index) => frameAt(trace, index))
  const view = layoutFor(390, 250, 4, false, false)
  const bars = barsAt(frames.at(-1)!, frames.at(-2), 1, view, 4)
  for (const bar of bars) {
    expect(bar.lift).toBeCloseTo(0)
    expect(bar.z).toBeCloseTo(0)
    expect(bar.color).toEqual(bars[0].color)
  }
})
