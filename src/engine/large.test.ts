import { expect, it } from 'vite-plus/test'
import { focusFrame } from '../stage/focus'
import { frameDuration, indexForStep, pacing } from '../usePlayback'
import { byId } from './catalog'
import { createInput, initialInput } from './input'
import { frameAt, record, synchronized } from './machine'

it('初回は1万件を使用し、先頭96手と解説の節目を保存している', () => {
  expect(initialInput.size).toBe(10000)
  const input = createInput(initialInput)
  const trace = record(byId('quick'), input)
  expect(trace.size).toBe(10000)
  expect(trace.frames.slice(0, 97).every((f, index) => f.step === index)).toBe(true)
  const split = indexForStep(trace, trace.firstPass)
  expect(trace.frames[split].step).toBe(trace.firstPass)
  expect(trace.frames[split].phase).toBe(2)
  const { last, turn, slow } = pacing([trace])
  expect(turn).toBe(split)
  expect(frameDuration(0, 0, slow, turn)).toBeGreaterThan(500)
  expect(frameDuration(turn + 1, 0, slow, turn)).toBeLessThan(
    frameDuration(turn - 1, 0, slow, turn),
  )
  expect(frameDuration(0, 4, slow, turn)).toBe(frameDuration(last - 1, 4, slow, turn))
  for (const i of [0, 1, 2, 50, split, last - 2, 3, last, 189, 120]) {
    const frame = frameAt(trace, i)
    const view = focusFrame(frame)
    expect(new Set(view.positions).size).toBe(24)
    expect(view.positions).toEqual(view.positions.toSorted((a, b) => a - b))
    for (const index of frame.active) expect(view.positions).toContain(index)
    if (frame.pivot !== undefined) expect(view.positions).toContain(frame.pivot)
    for (const [slot, position] of view.positions.entries()) {
      expect(view.frame.items[slot]).toEqual(frame.items[position])
    }
  }
  expect(frameAt(trace, last).items.map((item) => item.value)).toEqual(
    input.toSorted((a, b) => a - b),
  )
})

it('降順1万件の約1億操作を計数し、追跡するデータ量を抑える', { timeout: 30000 }, () => {
  const input = createInput({ ...initialInput, order: 'reversed' })
  const trace = record(byId('bubble'), input)
  const end = frameAt(trace, Infinity)
  expect(end).toMatchObject({
    comparisons: 49995000,
    swaps: 49995000,
    writes: 99990000,
    step: 99990001,
  })
  expect(trace.firstPass).toBe(19998)
  expect(trace.frames.length).toBeLessThan(1500)
  expect(trace.frames.reduce((sum, f) => sum + f.changes.byteLength, 0)).toBeLessThan(
    16 * 1024 * 1024,
  )
  expect(end.items.every((item, i) => item.value === i + 1)).toBe(true)
  // 差分列を逆に戻っても同じ状態を得る。最初の交換後は最大値が2番目にある。
  expect(frameAt(trace, 2).items[1].value).toBe(10000)
  expect(frameAt(trace, 0).items.map((item) => item.value)).toEqual(input)
  expect(frameAt(trace, indexForStep(trace, trace.firstPass)).items.at(-1)?.value).toBe(10000)
})

it('各方式の解説用に追加したコマは、比較モードの同期位置をずらさない', () => {
  const input = createInput({ ...initialInput, size: 400 })
  const solo = ['quick', 'bubble', 'merge', 'heap', 'selection', 'radix'].map((id) =>
    record(byId(id), input),
  )
  const traces = solo.map(synchronized)
  const { longest, turn, last } = pacing(traces)
  expect(longest.frames[turn].step).toBeGreaterThanOrEqual(
    Math.max(...traces.map((t) => t.firstPass)),
  )
  for (const trace of traces) {
    expect(trace.frames.every((f, i) => f.op === 'done' || f.step === longest.frames[i].step)).toBe(
      true,
    )
    for (let i = last; i >= 0; i -= 13) {
      const frame = frameAt(trace, i)
      expect(frame.step).toBe(Math.min(trace.total, longest.frames[i].step))
      expect(frame.comparisons + frame.writes - frame.swaps + frame.buffers).toBe(
        frame.step - (frame.op === 'done' ? 1 : 0),
      )
    }
  }
})
