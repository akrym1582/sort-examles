import type { Frame, Item, Moment } from './machine'

/**
 * 10,000 要素でも 1 スロットを 16 bit に収められる。
 * 下位 15 bit は元配列での位置、上位 1 bit は整列確定フラグ。
 * 値そのものではなく位置を記録するので、同じ値の安定性も確認できる。
 */
const fixedBit = 0x8000
const keyInterval = 24
export const fullHistoryLimit = 96
/** 自動再生で立体表示を見せる冒頭の手数。 */
export const introSteps = 10

export interface Snapshot extends Moment {
  readonly full: boolean
  readonly changes: Uint16Array
}

/**
 * 大きい配列だけ記録間隔を段階的に拡げる。先頭96手は毎回記録。
 * 次の記録位置を操作数のみで決定し、異なる方式でも同じ手で止まるようにする。
 */
export function nextSample(step: number) {
  // 1万手を超えたら記録間隔の伸びを緩め、全体図が整列に近づく場面を長めに残す。
  const stride = step <= 10000 ? step / 48 : (step + 10000) / 96
  return step + Math.max(1, Math.floor(stride))
}

export class History {
  private readonly states: Uint16Array
  private readonly changes: Uint16Array
  readonly frames: Snapshot[] = []

  constructor(size: number) {
    if (size > fixedBit) throw new RangeError('履歴の要素数の上限を超えています')
    this.states = new Uint16Array(size)
    this.changes = new Uint16Array(size * 2)
  }

  capture(moment: Moment, items: Item[], fixed: Uint8Array) {
    // 記録するコマだけを走査する。大量の交換を行う内側のループに履歴処理を入れない。
    let used = 0
    for (let i = 0; i < items.length; i++) {
      const state = items[i].origin | (fixed[i] ? fixedBit : 0)
      if (this.states[i] !== state) {
        this.states[i] = state
        this.changes[used++] = i
        this.changes[used++] = state
      }
    }
    // 定期的に完全な状態を保存し、途中へジャンプした場合の復元を最大23差分に制限。
    const full =
      this.frames.length % keyInterval === 0 || used >= items.length || moment.op === 'done'
    this.frames.push({
      ...moment,
      full,
      changes: full ? this.states.slice() : this.changes.slice(0, used),
    })
  }
}

/** 前の1コマだけをキャッシュし、字幕、カウンター、描画で共有する。 */
export function createFrameReader(input: readonly number[], frames: readonly Snapshot[]) {
  const original = input.map((value, origin) => ({ value, origin }))
  const states = new Uint16Array(input.length)
  let current = -1
  let cached: Frame

  return (index: number) => {
    const next = Math.min(frames.length - 1, Math.max(0, index))
    if (current === next) return cached

    let first = next
    while (first > 0 && !frames[first].full && first !== current + 1) first--
    for (let j = first; j <= next; j++) {
      const { full, changes } = frames[j]
      if (full) states.set(changes)
      else for (let i = 0; i < changes.length; i += 2) states[changes[i]] = changes[i + 1]
    }

    const items = original.slice()
    const fixed = new Set<number>()
    for (let i = 0; i < states.length; i++) {
      const state = states[i]
      items[i] = original[state & (fixedBit - 1)]
      if (state & fixedBit) fixed.add(i)
    }
    current = next
    cached = { ...frames[next], items, fixed }
    return cached
  }
}
