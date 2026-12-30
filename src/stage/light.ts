import { createRandom } from '../engine/input'
import { mix, rgba, type Bar, type Layout, type RGB } from './layout'

type Canvas = CanvasRenderingContext2D
type Fill = string | CanvasGradient
type Point = readonly [number, number]

const blue: RGB = [22, 141, 255]
const purple: RGB = [117, 72, 255]

function path(ctx: Canvas, points: Point[]) {
  ctx.beginPath()
  ctx.moveTo(...points[0])
  for (let i = 1; i < points.length; i++) ctx.lineTo(...points[i])
}

function polygon(ctx: Canvas, points: Point[], fill: Fill, edge: Fill) {
  path(ctx, points)
  ctx.closePath()
  ctx.fillStyle = fill
  ctx.fill()
  ctx.strokeStyle = edge
  ctx.stroke()
}

function glow(ctx: Canvas, x: number, y: number, w: number, h: number, color: RGB, alpha: number) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(w, h)
  const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
  grad.addColorStop(0, rgba(color, alpha))
  grad.addColorStop(0.42, rgba(color, alpha * 0.38))
  grad.addColorStop(1, rgba(color, 0))
  ctx.fillStyle = grad
  ctx.fillRect(-1, -1, 2, 2)
  ctx.restore()
}

/** 背景は大きさ・視点が変わった時だけ描き直す。画像の読み込みを待たずに表示できる。 */
export function drawSet(ctx: Canvas, view: Layout) {
  const { width: w, height: h, baseline: y, compact } = view
  ctx.clearRect(0, 0, w, h)
  const horizon = y - h * (compact ? 0.14 : 0.18)
  const left = w * 0.28,
    right = w * 0.72
  glow(ctx, left, horizon, w * 0.5, h * 0.7, blue, 0.19)
  glow(ctx, right, horizon, w * 0.46, h * 0.68, purple, 0.21)
  glow(ctx, w / 2, horizon, w * 0.63, h * 0.2, [53, 98, 255], 0.14)

  if (view.depth) {
    // 舞台の奥行きを示す消失点と遠近グリッド。水平線の間隔は手前ほど広い。
    const fog = ctx.createLinearGradient(0, horizon, 0, h)
    fog.addColorStop(0, 'rgba(45,96,243,0)')
    fog.addColorStop(0.26, 'rgba(55,117,255,0.26)')
    fog.addColorStop(0.68, 'rgba(56,100,213,0.26)')
    fog.addColorStop(1, 'rgba(63,105,233,0)')
    ctx.strokeStyle = fog
    ctx.lineWidth = compact ? 0.45 : 0.8
    ctx.beginPath()
    for (let i = -35; i <= 35; i++) {
      ctx.moveTo(w * 0.5 + (w * i) / 52, horizon)
      ctx.lineTo(w * 0.5 + (w * i) / 11, h)
    }
    for (let i = 0; i <= 13; i++) {
      const depth = horizon + (h - horizon) * Math.pow(i / 13, 2.35)
      ctx.moveTo(0, depth)
      ctx.lineTo(w, depth)
    }
    ctx.stroke()
    for (const pos of [0.07, 0.23, 0.79, 0.92]) {
      const c = mix(blue, purple, pos)
      const cy = horizon + h * (pos === 0.23 || pos === 0.79 ? 0.025 : 0.07)
      glow(ctx, w * pos, cy, w * 0.21, 2, c, 0.46)
      glow(ctx, w * pos, cy, w * 0.14, h * 0.055, c, 0.15)
    }
  }

  // 同じ乱数列で照明中の微粒子を生成。シークやステップ移動で位置が飛ばないようにする。
  const random = createRandom(127)
  ctx.globalCompositeOperation = 'lighter'
  const density = Math.round((w * h) / (compact ? 2600 : 1100))
  for (let i = 0; i < density; i++) {
    const x = w * random()
    const cy = (horizon + h * 0.12) * Math.sqrt(random())
    const size = (random() ** 4 * 1.25 + 0.3) * (compact ? 0.58 : 1)
    const c = mix([70, 193, 255], [154, 115, 255], x / w)
    const alpha = (random() * 0.75 + 0.2) * Math.min(1, cy / (0.35 * h))
    if (size > 1.14) {
      glow(ctx, x, cy, size * 4, size * 4, c, alpha * 0.58)
      if (i % 7 === 0) glow(ctx, x, cy, size * 10, size * 0.8, c, alpha * 0.45)
    }
    ctx.fillStyle = rgba(c, alpha)
    ctx.fillRect(x - size / 2, cy - size / 2, size, size)
  }
  ctx.globalCompositeOperation = 'source-over'
}

/** 足元の鏡面反射とエッジの光。静的なグリッドとは別のレイヤーで合成する。 */
export function drawLights(ctx: Canvas, view: Layout, bars: Bar[]) {
  const { width: w, height: h, baseline, compact, unit, thickness: t } = view
  ctx.clearRect(0, 0, w, h)
  ctx.globalCompositeOperation = 'lighter'
  const colors = ctx.createLinearGradient(0, 0, w, 0)
  colors.addColorStop(0, 'rgba(27,198,255,0)')
  colors.addColorStop(0.11, 'rgba(29,192,255,0.78)')
  colors.addColorStop(0.5, 'rgba(94,149,255,0.55)')
  colors.addColorStop(0.89, 'rgba(143,91,255,0.78)')
  colors.addColorStop(1, 'rgba(138,99,255,0)')
  const offset = view.depth * 0.29
  const bottom = baseline + offset + 2
  ctx.fillStyle = colors
  ctx.fillRect(0, bottom, w, compact ? 0.55 : 1.1)
  for (const bar of bars) {
    const { x, height, color, active, lift } = bar
    const cy = baseline + Math.sin(view.pitch) * bar.z - lift
    const y = cy - height
    const strength = active ? 1.5 : 1
    // 光源を柱の縁と床の接点に置き、背景を透かす。
    if (!compact || active) {
      glow(
        ctx,
        x,
        cy - height / 2,
        t * (active ? 2.15 : 1.3),
        height * 0.79 + 8,
        color,
        0.12 * strength,
      )
      glow(ctx, x, y, t * 1.3, t * 0.82, color, 0.27 * strength)
    }
    glow(ctx, x, cy, t * 1.83, Math.min(h * 0.23, unit * 1.36), color, 0.27 * strength)
    if (bar.glow > 0.01) {
      glow(ctx, x, y, t * 3, Math.max(3, t * 0.3), [117, 255, 233], bar.glow * 0.72)
      glow(ctx, x, y, t * 1.2, t * 1.4, [93, 255, 196], bar.glow * 0.45)
    }
    if (!view.depth) continue
    const length = Math.min(h - baseline, height + offset + 2)
    const start = baseline + offset * 0.4 + lift
    const reflection = ctx.createLinearGradient(0, start, 0, start + length)
    reflection.addColorStop(0, rgba(color, 0.32 * strength))
    reflection.addColorStop(0.38, rgba(color, 0.12 * strength))
    reflection.addColorStop(1, rgba(color, 0))
    const dx = (x / w - 0.5) * length * 0.21
    const half = t * 0.6
    path(ctx, [
      [x - half, start],
      [x + half, start],
      [x + half + dx, start + length],
      [x - half + dx, start + length],
    ])
    ctx.fillStyle = reflection
    ctx.fill()
    if (!compact) {
      glow(ctx, x, bottom, t * 1.15, 2, color, 0.52)
      glow(ctx, x, bottom, 2, t * 0.85, color, 0.2)
    }
  }
  ctx.globalCompositeOperation = 'source-over'
}

/**
 * WebGL 2 が無効な環境でも、同じ寸法・角度の3面を Canvas へ投影する。
 * 比較画面で多数の GPU コンテキストを同時に確保する必要もなくなる。
 */
export function drawPrisms(ctx: Canvas, view: Layout, bars: Bar[]) {
  const { yaw, pitch, thickness, depth, baseline } = view
  const cos = Math.cos(yaw),
    sin = Math.sin(yaw)
  const a = (cos * thickness) / 2,
    b = (sin * depth) / 2
  const c = ((-sin * thickness) / 2) * Math.sin(pitch),
    d = ((cos * depth) / 2) * Math.sin(pitch)
  ctx.lineWidth = Math.min(1, thickness * 0.15)
  for (const bar of bars.toSorted((one, two) => one.z - two.z)) {
    const { x, height: h, color } = bar
    const y = baseline - bar.lift + Math.sin(pitch) * bar.z
    const top = y - h
    const pale = mix(color, [255, 255, 255], 0.44)
    const bottom = mix(color, [3, 10, 45], 0.43)
    const light = rgba(pale, 0.87)
    const face = ctx.createLinearGradient(0, top, 0, y)
    face.addColorStop(0, rgba(mix(color, pale, 0.57)))
    face.addColorStop(0.27, rgba(color))
    face.addColorStop(0.95, rgba(bottom))
    face.addColorStop(1, rgba(mix(bottom, color, 0.28)))
    polygon(
      ctx,
      [
        [x - a + b, top - c + d],
        [x + a + b, top + c + d],
        [x + a + b, y + c + d],
        [x - a + b, y - c + d],
      ],
      face,
      light,
    )
    if (!depth) continue
    const side = ctx.createLinearGradient(0, top, 0, y)
    side.addColorStop(0, rgba(mix(color, [0, 0, 0], 0.29)))
    side.addColorStop(1, rgba(mix(color, [5, 6, 40], 0.7)))
    polygon(
      ctx,
      [
        [x + a + b, top + c + d],
        [x + a - b, top + c - d],
        [x + a - b, y + c - d],
        [x + a + b, y + c + d],
      ],
      side,
      light,
    )
    polygon(
      ctx,
      [
        [x - a + b, top - c + d],
        [x + a + b, top + c + d],
        [x + a - b, top + c - d],
        [x - a - b, top - c - d],
      ],
      rgba(pale),
      rgba([255, 255, 255], 0.7),
    )
  }
}
