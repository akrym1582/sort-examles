import { useEffect, useEffectEvent, useState } from 'react'
import { fullHistoryLimit } from './engine/history'
import type { Trace } from './engine/machine'

// 0 は停止ではなく「自動」。数値指定のときは1倍速が毎秒4コマ。
export const speeds = [0, 0.25, 0.5, 1, 2, 4, 8, 16, 32, 64]

/** 実際の操作番号に対応するコマを探す。記録点の間なら直後のコマへ進める。 */
export function indexForStep(trace: Trace, step: number) {
  let lo = 0
  let hi = trace.frames.length - 1
  while (lo < hi) {
    const middle = (lo + hi) >>> 1
    if (trace.frames[middle].step < step) lo = middle + 1
    else hi = middle
  }
  return lo
}

/** 一巡の長さが異なる場合は、全方式が基本動作を見せてから高速区間へ進む。 */
export function pacing(traces: Trace[]) {
  const longest = traces.reduce((a, b) => (a.total >= b.total ? a : b))
  const last = longest.frames.length - 1
  const firstPass = Math.max(...traces.map((trace) => trace.firstPass))
  const slow = Math.min(last, 10)
  const turn = Math.max(slow, indexForStep(longest, firstPass))
  return { longest, last, slow, turn }
}

export function frameDuration(index: number, speed: number, slow: number, turn: number) {
  if (speed) return 250 / speed
  if (index < slow) return 550
  // 長い1巡目は徐々にテンポを上げる。以降は1コマあたりの実操作数も増える。
  if (index < turn) {
    const cruise = Math.min(140, Math.max(26, 9800 / (turn - slow)))
    return cruise + (260 - cruise) * Math.exp(-(index - slow) / 6)
  }
  if (index === turn) return 1250
  return 22
}

export function usePlayback(traces: Trace[], initialStep = 0, initialSpeed = 0) {
  const { longest, last, slow, turn } = pacing(traces)
  const pending = traces.some((trace) => trace.pending)
  const [position, setPosition] = useState(initialStep)
  const [running, setRunning] = useState(false)
  const [speed, setSpeed] = useState(initialSpeed)
  const step = indexForStep(longest, position)
  const done = step === last && !pending
  const playing = running && !done
  const duration = frameDuration(step, speed, slow, turn)
  const currentIndex = useEffectEvent(() => step)

  useEffect(() => {
    if (!playing || pending) return
    let id = 0
    let previous = performance.now()
    let remainder = 0
    let cursor = currentIndex()
    const advance = (now: number) => {
      // 表示が重くても経過時間を繰り越す。タブ復帰時には一気に末尾へ飛ばないよう制限。
      remainder += Math.min(200, Math.max(0, now - previous))
      previous = now
      const start = cursor
      while (cursor < last) {
        const interval = frameDuration(cursor, speed, slow, turn)
        if (remainder < interval) break
        remainder -= interval
        cursor++
      }
      if (cursor !== start) setPosition(longest.frames[cursor].step)
      if (cursor < last) id = requestAnimationFrame(advance)
    }
    id = requestAnimationFrame(advance)
    return () => cancelAnimationFrame(id)
  }, [playing, pending, speed, last, slow, turn, longest])

  useEffect(() => {
    const pauseOnHide = () => {
      if (document.hidden) setRunning(false)
    }
    document.addEventListener('visibilitychange', pauseOnHide)
    return () => document.removeEventListener('visibilitychange', pauseOnHide)
  }, [])

  function seek(to: number) {
    setRunning(false)
    setPosition(longest.frames[Math.max(0, Math.min(last, to))].step)
  }
  function toggle() {
    if (done) setPosition(0)
    setRunning(!playing)
  }

  const rateLabel = speed
    ? speed + '×'
    : !playing
      ? '自動'
      : step < slow
        ? '低速'
        : step < turn
          ? '加速中'
          : '高速'
  return {
    step,
    last,
    position: longest.frames[step].step,
    total: longest.total,
    sampled: longest.size > fullHistoryLimit,
    pending,
    done,
    playing,
    speed,
    rateLabel,
    overview: step > turn && !done,
    turn,
    duration,
    seek,
    toggle,
    setSpeed,
    pause: () => setRunning(false),
  }
}

export type Player = ReturnType<typeof usePlayback>
