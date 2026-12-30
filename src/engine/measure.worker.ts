import { byId } from './catalog'
import { recordData, type TraceData } from './machine'
import { measure } from './measure'

export type Task = { id: string; input: number[]; kind: 'trace' | 'time' }
export type Reply = { id: string; data: TraceData } | { id: string; micros: number }

/**
 * 同時に複数方式を測ると実測値に干渉する。計測と履歴作成は1件ずつ行い、
 * メインスレッドが次の方式を決めることで、途中で選ばれた方式を優先できるようにする。
 */
self.onmessage = ({ data: { id, input, kind } }: MessageEvent<Task>) => {
  const algorithm = byId(id)
  if (kind === 'time') {
    self.postMessage(measure(algorithm, input))
  } else {
    const data = recordData(algorithm, input)
    // 配列の所有権を渡し、数 MB の履歴が一時的に2倍になるのを避ける。
    self.postMessage({ id, data }, { transfer: data.frames.map((frame) => frame.changes.buffer) })
  }
}
