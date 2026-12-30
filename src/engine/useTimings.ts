import { useEffect, useState } from 'react'
import type { Timing } from './measure'

export type Timings = Record<string, number>

interface Results {
  input: number[]
  generation: number
  timings: Timings
  failed: boolean
}

export function useTimings(input: number[]) {
  const [generation, refresh] = useState(0)
  const [results, setResults] = useState<Results>()
  useEffect(() => {
    let worker: Worker | undefined
    const timings: Timings = {}
    const update = (failed: boolean) =>
      setResults({ input, generation, timings: { ...timings }, failed })

    try {
      worker = new Worker(new URL('./measure.worker.ts', import.meta.url), { type: 'module' })
      worker.onmessage = ({ data }: MessageEvent<Timing>) => {
        timings[data.id] = data.micros
        update(false)
      }
      worker.onerror = () => update(true)
      worker.postMessage(input)
    } catch {
      update(true)
    }
    return () => worker?.terminate()
  }, [input, generation])

  // 配列が変わった直後に古い結果を1フレームでも見せない。
  const current =
    results?.input === input && results.generation === generation ? results : undefined
  return {
    timings: current?.timings ?? {},
    failed: current?.failed ?? false,
    remeasure: () => refresh((n) => n + 1),
  }
}

export function formatTime(micros: number | undefined) {
  if (micros === undefined || !Number.isFinite(micros) || micros <= 0) return '—'
  if (micros < 0.01) return '<0.01'
  return micros.toFixed(micros >= 100 ? 1 : 2)
}
