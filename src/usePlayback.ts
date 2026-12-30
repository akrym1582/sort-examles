import { useEffect, useState } from 'react'

const baseDuration = 250
export const speeds = [0.25, 0.5, 1, 2, 4, 8, 16, 32, 64]

/** 全レーンが同じステップ番号を参照する。先に完了した方式は末尾の手で待機する。 */
export function usePlayback(last: number, initialStep = 0, initialSpeed = 1) {
  const [index, setIndex] = useState(Math.min(initialStep, last))
  const [running, setRunning] = useState(false)
  const [speed, setSpeed] = useState(initialSpeed)
  const step = Math.min(index, last)
  const done = step === last
  const playing = running && !done
  const duration = baseDuration / speed

  useEffect(() => {
    if (!playing) return
    let id = 0
    let previous = performance.now()
    let remainder = 0
    const advance = (now: number) => {
      // タブ復帰で一気に末尾へ飛ばないようにする。高速再生では複数手をまとめて送る。
      remainder += Math.min(200, Math.max(0, now - previous))
      previous = now
      const count = Math.floor(remainder / duration)
      if (count) {
        setIndex((i) => Math.min(last, i + count))
        remainder -= count * duration
      }
      id = requestAnimationFrame(advance)
    }
    id = requestAnimationFrame(advance)
    return () => cancelAnimationFrame(id)
  }, [playing, duration, last])

  useEffect(() => {
    const pauseOnHide = () => {
      if (document.hidden) setRunning(false)
    }
    document.addEventListener('visibilitychange', pauseOnHide)
    return () => document.removeEventListener('visibilitychange', pauseOnHide)
  }, [])

  function seek(to: number) {
    setRunning(false)
    setIndex(Math.max(0, Math.min(last, to)))
  }
  function toggle() {
    if (done) setIndex(0)
    setRunning(!playing)
  }

  return {
    step,
    last,
    done,
    playing,
    speed,
    duration,
    seek,
    toggle,
    setSpeed,
    pause: () => setRunning(false),
  }
}

export type Player = ReturnType<typeof usePlayback>
