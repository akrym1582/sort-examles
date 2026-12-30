import { useEffect, useRef, useState } from 'react'
import type { Frame } from './engine/machine'

/** 操作音は値の高さを短いパルスの周波数に対応させる。初期状態は無音。 */
export function useSound(frame: Frame) {
  const context = useRef<AudioContext | undefined>(undefined)
  const last = useRef(0)
  const [enabled, setEnabled] = useState(false)
  const available = typeof window.AudioContext !== 'undefined'

  function toggle() {
    if (!enabled && available) {
      context.current ??= new AudioContext()
      void context.current.resume()
    }
    setEnabled(!enabled)
  }
  useEffect(
    () => () => {
      void context.current?.close()
    },
    [],
  )
  useEffect(() => {
    const ctx = context.current
    if (!enabled || !ctx || frame.op === 'ready') return
    const start = ctx.currentTime
    if (start - last.current < 0.043 && frame.op !== 'done') return
    last.current = start
    const value = frame.items[frame.active[0]]?.value ?? 1
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    const length = frame.op === 'done' ? 0.32 : frame.op === 'swap' ? 0.09 : 0.055
    const frequency = frame.op === 'done' ? 850 : 240 + (value / frame.items.length) * 590
    osc.frequency.setValueAtTime(frequency, start)
    osc.frequency.exponentialRampToValueAtTime(frequency * 0.82, start + length)
    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.exponentialRampToValueAtTime(0.055, start + 0.004)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length)
    osc.connect(gain).connect(ctx.destination)
    osc.start(start)
    osc.stop(start + length)
    osc.onended = () => {
      osc.disconnect()
      gain.disconnect()
    }
  }, [frame, enabled])
  return { enabled, available, toggle }
}
