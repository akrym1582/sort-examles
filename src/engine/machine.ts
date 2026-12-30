/** 値が等しい要素を区別するため、入力時の位置も残す。比較には value だけを使う。 */
export interface Item {
  readonly value: number
  readonly origin: number
}

export type Operation = 'ready' | 'compare' | 'swap' | 'write' | 'buffer' | 'done'
export type Cue = readonly [label: string, expression: string]
type CompareSource = 'array' | 'key' | 'buffer'

export interface Frame {
  readonly items: readonly Item[]
  readonly op: Operation
  readonly phase: number
  readonly text: string
  readonly cue?: Cue
  readonly section?: Lesson
  readonly active: readonly number[]
  readonly pivot?: number
  readonly fixed: ReadonlySet<number>
  readonly comparisons: number
  readonly swaps: number
  readonly writes: number
  readonly buffers: number
}

export type Lesson = readonly [title: string, explanation: string]

export interface Algorithm {
  id: string
  name: string
  english: string
  best: string
  average: string
  worst: string
  space: string
  stable: boolean
  intro: string
  lessons: readonly [Lesson, Lesson, Lesson]
  note: string
  run: (machine: Machine) => void
}

export interface Trace {
  algorithm: Algorithm
  frames: readonly Frame[]
  peakBytes: number
}

/** 論理メモリの共通単位。入力と描画用履歴は含めず、要素・添字を各 8 B とする。 */
export const slotBytes = 8

/**
 * ソート本体と記録処理を分離する。ベンチマークでは tape を付けずに同じ本体を実行する。
 * 再生中の 1 手は比較、交換、配列への書き込み、補助領域への書き込みのいずれか。
 */
export class Machine {
  readonly items: Item[]
  tape?: Tape

  constructor(input: readonly number[]) {
    this.items = input.map((value, origin) => ({ value, origin }))
  }

  compare(i: number, j: number) {
    const left = this.items[i].value
    const right = this.items[j].value
    this.tape?.compare(i, j, left, right, 'array')
    return left - right
  }

  // 退避した値の元の位置には別の値が書き込まれていることがある。
  // 比較対象が手元のキーか補助配列かを明示し、無関係な棒を点灯させない。
  compareKey(i: number, key: Item) {
    const left = this.items[i].value
    this.tape?.compare(i, -1, left, key.value, 'key')
    return left - key.value
  }

  compareBuffer(buffer: Item[], i: number, j: number) {
    const left = buffer[i].value
    const right = buffer[j].value
    this.tape?.compare(i, j, left, right, 'buffer')
    return left - right
  }

  swap(i: number, j: number) {
    if (i === j) return
    const temp = this.items[i]
    this.items[i] = this.items[j]
    this.items[j] = temp
    this.tape?.swap(i, j)
  }

  write(index: number, item: Item) {
    this.items[index] = item
    this.tape?.write(index, item.value)
  }
}

/**
 * 比較のたびに配列を複製しない。変更した手だけ新しいスナップショットを作り、
 * 前の手と共有する確定済み集合もコピーオンライトで更新する。
 */
class Tape {
  readonly frames: Frame[] = []
  readonly source: Item[]
  private snapshot: readonly Item[]
  private fixed = new Set<number>()
  private phase = 0
  private pivot?: number
  private section?: Lesson
  private comparisons = 0
  private swaps = 0
  private writes = 0
  private buffers = 0
  private slots = 0
  peakBytes = 0

  constructor(source: Item[]) {
    this.source = source
    this.snapshot = source.slice()
  }

  stage(phase: 0 | 1 | 2) {
    this.phase = phase
  }

  // 通常再生中は一連の操作をまとめて説明し、停止したときだけ1手の詳細を読む。
  narrate(title: string, explanation: string) {
    this.section = [title, explanation]
  }

  markPivot(index?: number) {
    this.pivot = index
  }

  fix(index: number) {
    if (this.fixed.has(index)) return
    this.fixed = new Set(this.fixed).add(index)
  }

  // 再帰の深さで変わる作業領域は、呼び出し時に確保して復帰時に戻す。
  reserve(slots: number) {
    this.slots += slots
    this.peakBytes = Math.max(this.peakBytes, this.slots * slotBytes)
  }

  release(slots: number) {
    this.slots -= slots
  }

  start(text: string) {
    this.save('ready', text, [])
  }

  compare(i: number, j: number, left: number, right: number, source: CompareSource) {
    this.comparisons++
    const sign = left === right ? '=' : left < right ? '<' : '>'
    const formula = `${left} ${sign} ${right}`
    if (source === 'buffer') {
      this.save(
        'compare',
        `補助配列の ${left} と ${right} を比べ、${Math.min(left, right)} を先に戻します。`,
        [],
        ['補助配列', formula],
      )
      return
    }
    if (source === 'key') {
      this.save(
        'compare',
        `${left} と、取り出しておいた ${right} を比べます。`,
        [i],
        ['挿入キーと比較', formula],
      )
      return
    }
    const result =
      left === right ? '同じ値です。' : `${Math.min(left, right)} のほうが小さい値です。`
    const against = j === this.pivot ? 'ピボットの ' : ' '
    this.save(
      'compare',
      `${left} と${against}${right} を比較。${result}`,
      [i, j],
      ['比較', formula],
    )
  }

  swap(i: number, j: number) {
    this.swaps++
    this.writes += 2
    const { value: a } = this.source[j]
    const { value: b } = this.source[i]
    if (this.pivot === i) this.pivot = j
    else if (this.pivot === j) this.pivot = i
    this.snapshot = this.source.slice()
    this.save('swap', `${a} と ${b} の位置を入れ替えます。`, [i, j], ['交換', `${a} ⇄ ${b}`])
  }

  write(index: number, value: number) {
    this.writes++
    this.snapshot = this.source.slice()
    this.save(
      'write',
      `左から ${index + 1} 番目に ${value} を書き込みます。`,
      [index],
      ['書き込み', `${value} → ${index + 1} 番目`],
    )
  }

  buffer(index: number | undefined, text: string, cue: Cue) {
    this.buffers++
    this.save('buffer', text, index === undefined ? [] : [index], cue)
  }

  finish() {
    this.pivot = undefined
    this.section = undefined
    this.fixed = new Set(this.source.keys())
    this.save('done', 'すべての要素が小さい順に並びました。', [])
  }

  private save(op: Operation, text: string, active: number[], cue?: Cue) {
    this.frames.push({
      items: this.snapshot,
      op,
      phase: this.phase,
      section: this.section,
      cue,
      text,
      active,
      pivot: this.pivot,
      fixed: this.fixed,
      comparisons: this.comparisons,
      swaps: this.swaps,
      writes: this.writes,
      buffers: this.buffers,
    })
  }
}

export function record(algorithm: Algorithm, input: readonly number[]): Trace {
  const machine = new Machine(input)
  const tape = new Tape(machine.items)
  machine.tape = tape
  algorithm.run(machine)
  tape.finish()
  return { algorithm, frames: tape.frames, peakBytes: tape.peakBytes }
}

export function frameAt(trace: Trace, step: number): Frame {
  return trace.frames[Math.max(0, Math.min(trace.frames.length - 1, step))]
}
