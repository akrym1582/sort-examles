import { History, createFrameReader, fullHistoryLimit, nextSample, type Snapshot } from './history'

/** 値が等しい要素を区別するため、入力時の位置も残す。比較には value だけを使う。 */
export interface Item {
  readonly value: number
  readonly origin: number
}

export type Operation = 'ready' | 'compare' | 'swap' | 'write' | 'buffer' | 'round' | 'done'
export type Cue = readonly [label: string, expression: string]
type CompareSource = 'array' | 'key' | 'buffer'

export interface Moment {
  /** 画面のコマ番号とは区別した、実際の操作位置。 */
  readonly step: number
  readonly landmark: boolean
  readonly op: Operation
  readonly phase: number
  readonly text: string
  readonly cue?: Cue
  readonly section?: Lesson
  readonly active: readonly number[]
  /** 注目範囲を追う位置。補助配列だけに触れる手では直前の範囲を保つ。 */
  readonly cursor?: number
  readonly pivot?: number
  readonly comparisons: number
  readonly swaps: number
  readonly writes: number
  readonly buffers: number
}

export interface Frame extends Moment {
  readonly items: readonly Item[]
  readonly fixed: ReadonlySet<number>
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
  /** 高速区間で読み切れる長さの見どころ。 */
  highlight: string
  lessons: readonly [Lesson, Lesson, Lesson]
  note: string
  run: (machine: Machine) => void
}

/** Worker から転送する部分には関数や DOM への参照を入れない。 */
export interface TraceData {
  frames: readonly Snapshot[]
  peakBytes: number
  firstPass: number
  pending: boolean
}

export interface Trace extends TraceData {
  algorithm: Algorithm
  read: (index: number) => Frame
  total: number
  size: number
  maximum: number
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

const previewReady = Symbol('previewReady')

/** 数え上げは全操作で行い、文字列や配列を生成するのは再生に使うコマだけにする。 */
class Tape {
  readonly source: Item[]
  readonly history: History
  private readonly fixed: Uint8Array
  private readonly sampled: boolean
  private readonly preview: boolean
  private landmark = false
  private seen = 0
  private next = 1
  private step = 0
  firstPass = 0
  private phase = 0
  private pivot?: number
  private section?: Lesson
  private comparisons = 0
  private swaps = 0
  private writes = 0
  private buffers = 0
  private slots = 0
  peakBytes = 0

  constructor(source: Item[], preview: boolean) {
    this.source = source
    this.history = new History(source.length)
    this.fixed = new Uint8Array(source.length)
    this.sampled = source.length > fullHistoryLimit
    this.preview = preview
  }

  private capture() {
    // ここは降順1万件のバブルソートで約1億回通る。割り当てと除算を避ける。
    this.step++
    if (!this.sampled) return true
    // 全方式共通の記録点を動かさず、各解説の最初の操作だけを追加で保存する。
    const bit = 1 << this.phase
    if (this.step < this.next && this.seen & bit) return false
    this.landmark = this.step < this.next
    this.seen |= bit
    if (!this.landmark) this.next = nextSample(this.step)
    return true
  }

  /** 1回目の分割や往復が終わった地点を、自動加速の目印に使う。 */
  round() {
    if (this.firstPass) return
    this.firstPass = this.step
    if (this.sampled && this.history.frames.at(-1)?.step !== this.step) {
      this.landmark = true
      this.save(
        'round',
        '最初の一巡が終わりました。ここから同じ手順を繰り返します。',
        [],
        ['最初の一巡', '完了'],
      )
    }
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
    this.fixed[index] = 1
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
    if (this.preview) throw previewReady
  }

  compare(i: number, j: number, left: number, right: number, source: CompareSource) {
    this.comparisons++
    if (!this.capture()) return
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
    if (this.pivot === i) this.pivot = j
    else if (this.pivot === j) this.pivot = i
    if (!this.capture()) return
    const { value: a } = this.source[j]
    const { value: b } = this.source[i]
    this.save('swap', `${a} と ${b} の位置を入れ替えます。`, [i, j], ['交換', `${a} ⇄ ${b}`])
  }

  write(index: number, value: number) {
    this.writes++
    if (!this.capture()) return
    this.save(
      'write',
      `左から ${index + 1} 番目に ${value} を書き込みます。`,
      [index],
      ['書き込み', `${value} → ${index + 1} 番目`],
    )
  }

  buffer(index: number | undefined, text: string, cue: Cue) {
    this.buffers++
    if (!this.capture()) return
    this.save('buffer', text, index === undefined ? [] : [index], cue)
  }

  finish() {
    this.pivot = undefined
    this.section = undefined
    this.fixed.fill(1)
    this.firstPass ||= this.step
    this.landmark = false
    this.step++
    const count = this.source.length.toLocaleString('ja-JP')
    const operations = (this.step - 1).toLocaleString('ja-JP')
    this.save('done', `${count} 本が小さい順に並びました。操作数は ${operations} 回です。`, [])
  }

  private save(op: Operation, text: string, active: number[], cue?: Cue) {
    const targets = active.filter((i) => i !== this.pivot)
    const cursor = targets.length ? Math.max(...targets) : this.history.frames.at(-1)?.cursor
    this.history.capture(
      {
        step: this.step,
        landmark: this.landmark,
        op,
        phase: this.phase,
        section: this.section,
        cue,
        text,
        active,
        cursor,
        pivot: this.pivot,
        comparisons: this.comparisons,
        swaps: this.swaps,
        writes: this.writes,
        buffers: this.buffers,
      },
      this.source,
      this.fixed,
    )
  }
}

/** preview では先頭だけを同期的に用意し、全履歴を Worker で作る間も入力を見せる。 */
export function recordData(
  algorithm: Algorithm,
  input: readonly number[],
  preview = false,
): TraceData {
  const machine = new Machine(input)
  const tape = new Tape(machine.items, preview)
  machine.tape = tape
  try {
    algorithm.run(machine)
    tape.finish()
  } catch (error) {
    if (error !== previewReady) throw error
  }
  return {
    frames: tape.history.frames,
    peakBytes: tape.peakBytes,
    firstPass: tape.firstPass,
    pending: preview,
  }
}

export function loadTrace(algorithm: Algorithm, input: readonly number[], data: TraceData): Trace {
  return {
    ...data,
    algorithm,
    size: input.length,
    maximum: Math.max(1, ...input),
    total: data.frames.at(-1)!.step,
    read: createFrameReader(input, data.frames),
  }
}

export function record(algorithm: Algorithm, input: readonly number[], preview = false) {
  return loadTrace(algorithm, input, recordData(algorithm, input, preview))
}

export function frameAt(trace: Trace, index: number): Frame {
  return trace.read(index)
}

const aligned = new WeakMap<Trace, Trace>()

/** 比較時には方式固有の解説コマを外し、全レーンを同じ操作数で同期する。
 * 差分は省いたコマにもあるので、復元には元の番号を渡す。
 */
export function synchronized(trace: Trace): Trace {
  if (trace.size <= fullHistoryLimit || trace.pending) return trace
  const previous = aligned.get(trace)
  if (previous) return previous
  const indices = trace.frames.flatMap((frame, i) => (frame.landmark ? [] : [i]))
  const frames = indices.map((i) => trace.frames[i])
  const result = {
    ...trace,
    frames,
    read: (index: number) => trace.read(indices[Math.max(0, Math.min(index, indices.length - 1))]),
  }
  aligned.set(trace, result)
  return result
}
