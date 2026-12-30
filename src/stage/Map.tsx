import { useLayoutEffect, useRef } from 'react'
import { frameAt, type Frame, type Trace } from '../engine/machine'
import { focusFrame } from './focus'
import { mix, rgba } from './layout'

type Context = CanvasRenderingContext2D
interface Props {
  trace: Trace
  step: number
  mini?: boolean
  bars?: boolean
}

/** 1要素を1点とし、横を添字、縦を値に対応づける。左右のデータを間引かない。 */
function drawPoints(ctx: Context, frame: Frame, max: number, mini: boolean) {
  const { width, height } = ctx.canvas
  const n = frame.items.length
  // 各点を個別に描画命令として発行せず、全レーンの1万点を画素バッファで合成する。
  const image = ctx.createImageData(width, height)
  const pixels = image.data
  const size = !mini && width >= 780 && height >= 160 ? 1 : 0
  const xScale = (width - 1) / (n - 1)
  const yScale = (height - 1) / max
  const base = Math.min(215, Math.max(27, Math.sqrt((width * height) / n) * 65))
  function point(index: number, r: number, g: number, b: number, alpha: number) {
    const offset = index * 4
    pixels[offset] = r
    pixels[offset + 1] = g
    pixels[offset + 2] = b
    pixels[offset + 3] += alpha
  }
  for (let i = 0; i < n; i++) {
    const x = Math.round(i * xScale)
    const y = height - 1 - Math.round(frame.items[i].value * yScale)
    const pos = y * width + x
    const fixed = frame.fixed.has(i)
    const k = i / (n - 1)
    const r = fixed ? 55 : 26 + 169 * k
    const g = fixed ? 245 : 231 - 121 * k
    const b = fixed ? 184 : 255
    point(pos, r, g, b, base)
    if (size && x > 0 && y > 0 && x + 1 < width && y + 1 < height) {
      const edge = base * 0.43
      point(pos - 1, r, g, b, edge)
      point(pos + 1, r, g, b, edge)
      point(pos - width, r, g, b, edge)
      point(pos + width, r, g, b, edge)
    }
  }
  ctx.putImageData(image, 0, 0)

  // 強調は最後に重ねる。密集した散布図でも、対象の位置と高さを見失わない。
  const positions = new Set(frame.active)
  if (frame.pivot !== undefined) positions.add(frame.pivot)
  for (const i of positions) {
    const x = Math.round(i * xScale)
    const y = height - 1 - Math.round(frame.items[i].value * yScale)
    const color = i === frame.pivot ? '#ffc153' : '#ff609d'
    ctx.fillStyle = color
    ctx.globalAlpha = mini ? 0.65 : 0.45
    ctx.fillRect(x, 0, mini ? 1 : 2, height)
    ctx.globalAlpha = 1
    ctx.shadowColor = color
    ctx.shadowBlur = mini ? 3 : 12
    ctx.beginPath()
    ctx.arc(x, y, mini ? 2 : 5, 0, Math.PI * 2)
    ctx.fill()
    ctx.shadowBlur = 0
  }
}

/** 全体を拡大したときの切り替えボタンに、元の立体表示と同じ24本のシルエットを描く。 */
function drawMiniBars(ctx: Context, frame: Frame, max: number) {
  const { width, height } = ctx.canvas
  const items = focusFrame(frame).frame.items
  const unit = width / items.length
  ctx.clearRect(0, 0, width, height)
  items.forEach((item, i) => {
    ctx.fillStyle = rgba(mix([34, 221, 250], [174, 114, 255], i / items.length))
    ctx.fillRect(i * unit, height, unit * 0.75, (-item.value / max) * height)
  })
}

export function ArrayMap({ trace, step, mini = false, bars = false }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const frame = frameAt(trace, step)
  const render = useRef<() => void>(() => {})
  useLayoutEffect(() => {
    const el = canvas.current!
    const ctx = el.getContext('2d')!
    render.current = () => {
      if (!el.width || !el.height) return
      if (bars) drawMiniBars(ctx, frame, trace.maximum)
      else drawPoints(ctx, frame, trace.maximum, mini)
    }
    render.current()
  }, [frame, trace, mini, bars])
  useLayoutEffect(() => {
    const el = canvas.current!
    function resize() {
      el.width = el.clientWidth
      el.height = el.clientHeight
      render.current()
    }
    const observer = new ResizeObserver(resize)
    observer.observe(el)
    resize()
    return () => observer.disconnect()
  }, [])
  return (
    <canvas
      ref={canvas}
      className={mini ? 'mini-map' : 'full-map'}
      data-points={bars ? undefined : frame.items.length}
      aria-hidden={mini || undefined}
      role={mini ? undefined : 'img'}
      aria-label={
        mini
          ? undefined
          : trace.algorithm.name +
            ' の配列　全' +
            trace.size.toLocaleString('ja-JP') +
            '件。横は位置、縦は値。'
      }
    />
  )
}
