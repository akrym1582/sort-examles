import { useEffect, useMemo, useRef, useState } from 'react'
import { algorithms, byId } from './catalog'
import { loadTrace, record, synchronized, type Trace } from './machine'
import type { Reply, Task } from './measure.worker'

export type Timings = Partial<Record<string, number>>
type Recordings = Partial<Record<string, Trace>>
interface Results {
  input: number[]
  attempt: number
  recordings: Recordings
  timings: Timings
  failed: boolean
}

interface Scheduler {
  request: (ids: string[]) => void
  remeasure: () => void
}

/**
 * 入力を変えるまでは結果を共有し、アルゴリズムを切り替えただけでは再計測しない。
 * 1万件の二乗時間の処理は負荷が大きいので、未表示の方式は一覧を開いてから実行する。
 */
export function useExperiment(input: number[], selected: string[], showAll: boolean) {
  const [results, setResults] = useState<Results>()
  const [attempt, setAttempt] = useState(0)
  const scheduler = useRef<Scheduler | null>(null)

  useEffect(() => {
    let worker: Worker
    const recordings: Recordings = {}
    let timings: Timings = {}
    let wanted: string[] = []
    let busy = false
    let disposed = false
    function publish(failed = false) {
      if (disposed) return
      setResults({ input, attempt, recordings: { ...recordings }, timings: { ...timings }, failed })
    }
    function pump() {
      if (busy || disposed) return
      // 履歴が揃えば、実測時間を待たずに全レーンを再生できる。
      const missing = wanted.find((id) => !recordings[id])
      const id = missing ?? wanted.find((id) => timings[id] === undefined)
      if (!id) return
      busy = true
      worker.postMessage({ id, input, kind: missing ? 'trace' : 'time' } satisfies Task)
    }
    try {
      worker = new Worker(new URL('./measure.worker.ts', import.meta.url), { type: 'module' })
    } catch {
      publish(true)
      return
    }
    worker.onmessage = ({ data }: MessageEvent<Reply>) => {
      if (disposed) return
      if ('micros' in data) timings[data.id] = data.micros
      else recordings[data.id] = loadTrace(byId(data.id), input, data.data)
      busy = false
      publish()
      pump()
    }
    worker.onerror = () => publish(true)
    scheduler.current = {
      request(ids) {
        wanted = ids
        pump()
      },
      remeasure() {
        timings = {}
        publish()
        pump()
      },
    }
    return () => {
      disposed = true
      scheduler.current = null
      worker.terminate()
    }
  }, [input, attempt])

  useEffect(() => {
    const ids = showAll ? [...new Set([...selected, ...algorithms.map((a) => a.id)])] : selected
    scheduler.current?.request(ids)
  }, [input, selected, showAll, attempt])

  // 読み込み前の最初の1コマは画面側で作れる。以前の配列の数値は一瞬でも表示しない。
  const current = results?.input === input && results.attempt === attempt ? results : undefined
  const previews = useMemo(
    () => selected.map((id) => record(byId(id), input, true)),
    [input, selected],
  )
  const recordings = current?.recordings ?? {}
  const traces = previews.map((preview) => recordings[preview.algorithm.id] ?? preview)
  return {
    recordings,
    traces: traces.length > 1 ? traces.map(synchronized) : traces,
    timings: current?.timings ?? {},
    failed: current?.failed ?? false,
    remeasure: () => {
      // 読み込み失敗後はキューごと作り直す。正常時は既存の履歴を保持する。
      if (current?.failed) setAttempt((n) => n + 1)
      else scheduler.current?.remeasure()
    },
  }
}
