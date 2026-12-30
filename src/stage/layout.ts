import type { Frame } from '../engine/machine'

export type RGB = readonly [number, number, number]

const spectrum: RGB[] = [
  [7, 223, 252],
  [11, 176, 255],
  [41, 125, 255],
  [77, 95, 255],
  [125, 85, 255],
  [179, 92, 255],
]
const gold: RGB = [255, 174, 40]
const pink: RGB = [255, 76, 140]
const green: RGB = [47, 231, 164]

export function mix(a: RGB, b: RGB, t: number): RGB {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
}

export const rgba = (color: RGB, alpha = 1) => `rgba(${color.map(Math.round).join(',')},${alpha})`

export interface Layout {
  width: number
  height: number
  baseline: number
  maxHeight: number
  start: number
  pitch: number
  unit: number
  depth: number
  thickness: number
  yaw: number
  compact: boolean
}

export function layoutFor(
  width: number,
  height: number,
  count: number,
  compact: boolean,
  flat: boolean,
): Layout {
  const span = compact
    ? width * 0.92
    : Math.min(width * (width < 560 || (width <= 760 && height > 280) ? 0.91 : 0.83), 1600)
  const unit = span / count
  const thickness = Math.min(unit * (flat ? 0.79 : 0.66), height * 0.2, compact ? 50 : 102)
  const depth = flat ? 0 : thickness * 0.82
  const baseline = height * (compact ? 0.84 : 0.78)
  const headroom = compact ? Math.min(height * 0.18, 22) : Math.min(height * 0.24, 63)
  const maxHeight = baseline - headroom - depth * 0.24
  return {
    width,
    height,
    baseline,
    maxHeight,
    unit,
    thickness,
    depth,
    compact,
    start: (width - span + unit) / 2,
    pitch: flat ? 0 : 0.32,
    yaw: flat ? 0 : -0.42,
  }
}

function colorAt(frame: Frame, i: number): RGB {
  if (frame.pivot === i) return gold
  if (frame.active.includes(i)) return pink
  if (frame.fixed.has(i)) return green
  const x = ((spectrum.length - 1) * i) / Math.max(1, frame.items.length - 1)
  const j = Math.min(spectrum.length - 2, Math.floor(x))
  return mix(spectrum[j], spectrum[j + 1], x - j)
}

export interface Bar {
  index: number
  x: number
  lift: number
  height: number
  color: RGB
  active: boolean
  z: number
  glow: number
}

/** フレーム間の運動を再構成する。交換は2本が前後にすれ違う軌道にする。 */
export function barsAt(
  frame: Frame,
  prev: Frame | undefined,
  t: number,
  view: Layout,
  max: number,
): Bar[] {
  const { unit, start, maxHeight, depth } = view
  const ease = t * t * (3 - 2 * t)
  const arc = Math.sin(ease * Math.PI)
  // 逆再生時は直前に表示していたフレームの交換を逆向きにたどる。
  // 連続で交換した場合も、累積交換数が大きい側の2本を動かす。
  const newer = prev && prev.swaps > frame.swaps ? prev : frame
  const swap = newer.op === 'swap' ? newer : undefined
  return frame.items.map((item, i) => {
    let from = i
    if (prev && swap && swap.active.includes(i)) {
      const other = swap.active[0] === i ? swap.active[1] : swap.active[0]
      if (prev.items[other]?.origin === item.origin) from = other
    }
    const moving = from !== i
    const before = prev?.items[from]?.value ?? item.value
    const value = before + (item.value - before) * ease
    const active = frame.active.includes(i) || frame.pivot === i
    const color = colorAt(frame, i)
    const z = moving ? Math.sign(i - from) * arc * depth * 1.45 : 0
    // 最後の確定色が左から右に伝わる。光の頂点でわずかに持ち上げ、同じ高さへ戻す。
    const wave =
      frame.op === 'done' && prev
        ? Math.min(1, Math.max(0, 3.3 * t - (2.3 * i) / Math.max(1, frame.items.length - 1)))
        : 1
    const glow = wave === 1 ? 0 : Math.sin(Math.PI * wave)
    const fade = prev ? mix(colorAt(prev, from), color, Math.min(1, t * 2.5, wave * 2)) : color
    return {
      index: i,
      x: start + (from + (i - from) * ease) * unit,
      lift: maxHeight * (moving ? arc * (from < i ? 0.12 : 0.035) : glow * 0.045),
      z,
      active,
      height: Math.max(1.4, (maxHeight * value) / max),
      glow,
      color: glow ? mix(fade, [194, 255, 252], glow * 0.62) : fade,
    }
  })
}
