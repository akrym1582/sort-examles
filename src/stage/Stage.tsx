import { useLayoutEffect, useRef } from 'react'
import type { Frame, Trace } from '../engine/machine'
import { frameAt } from '../engine/machine'
import { focusFrame } from './focus'
import { barsAt, layoutFor, type Bar, type Layout } from './layout'
import { drawLights, drawPrisms, drawSet } from './light'
import type { createScene } from './webgl'

export interface ViewOptions {
  flat: boolean
  values: boolean
  motion: boolean
}

interface StageProps {
  trace: Trace
  step: number
  duration: number
  view: ViewOptions
  compact?: boolean
}

function resizeCanvas(canvas: HTMLCanvasElement, view: Layout, ratio: number) {
  canvas.width = Math.floor(view.width * ratio)
  canvas.height = Math.floor(view.height * ratio)
  const ctx = canvas.getContext('2d')!
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
  return ctx
}

/**
 * キャンバスと GPU オブジェクトは各ステージにつき1組。React の再レンダーとは独立して
 * 隣接する2手の間だけ補間する。一時停止中は静止画のために描画ループを回さない。
 */
function mountStage(root: HTMLDivElement, compact: boolean) {
  const [set, light, gl, overlay] = root.querySelectorAll('canvas')
  const marker = root.querySelector<HTMLDivElement>('.pivot-marker')!
  const markerLabel = marker.querySelector('b')!
  let gpu: ReturnType<typeof createScene> | undefined
  let fx: CanvasRenderingContext2D
  let labels: CanvasRenderingContext2D
  let props: StageProps | undefined
  let frame: Frame
  let positions: number[]
  let view: Layout
  let ratio: number
  let animation = 0
  let disposed = false
  let hover = -1
  let maximum = 1
  let bars: Bar[] = []

  function drawText() {
    const { width, height, unit, depth, pitch, baseline } = view
    labels.clearRect(0, 0, width, height)
    const showAll = props?.view.values && unit >= (maximum > 999 ? 38 : compact ? 15 : 18)
    marker.hidden = compact || frame.pivot === undefined
    for (const bar of bars) {
      const i = bar.index
      const y = baseline - bar.lift - bar.height + Math.sin(pitch) * bar.z - depth * 0.23
      const pivot = i === frame.pivot
      const hovered = hover === i
      if (pivot && !compact) {
        // 狭い場面と値表示時はピボットの値をマーカー内に収め、下部の操作式と重ねない。
        const numeric = hovered || showAll || unit < 28
        const label = numeric ? String(frame.items[i].value) : 'PIVOT'
        if (markerLabel.textContent !== label) markerLabel.textContent = label
        const margin = numeric ? Math.max(14, label.length * 4 + 3) : 34
        const x = Math.min(width - margin, Math.max(bar.x, margin))
        marker.style.left = x + 'px'
        marker.style.top = Math.max(y - 7, 30) + 'px'
        marker.style.setProperty('--tip-offset', bar.x - x + 'px')
        continue
      }
      if (!hovered && !showAll && (!bar.active || (unit < 33 && maximum > 999))) continue
      if (compact && !hovered && (!showAll || unit < 14)) continue
      const value =
        hovered && maximum > 999
          ? (positions[i] + 1).toLocaleString('ja-JP') + ' 番　' + frame.items[i].value
          : String(frame.items[i].value)
      const margin = Math.max(12, value.length * 4.1 + 5)
      const textX = Math.max(margin, Math.min(width - margin, bar.x))
      const textY = Math.max(11, y - 12)
      const focus = hovered || bar.active
      labels.textAlign = 'center'
      labels.textBaseline = 'middle'
      labels.font = `bold ${compact ? 10 : focus ? 14 : 12}px "Space Grotesk Variable", sans-serif`
      labels.lineJoin = 'round'
      labels.lineWidth = 4
      labels.strokeStyle = 'rgba(4,7,22,0.9)'
      labels.strokeText(value, textX, textY)
      labels.fillStyle = hovered ? 'white' : pivot ? '#ffcc65' : bar.active ? '#ff8ebd' : '#e3eeff'
      labels.fillText(value, textX, textY)
    }
  }

  function draw(prev?: Frame, t = 1) {
    if (!props || view.width <= 0 || view.height <= 0) return
    bars = barsAt(frame, prev, t, view, maximum)
    drawLights(fx, view, bars)
    if (gpu) gpu.draw(view, bars, ratio)
    else drawPrisms(fx, view, bars)
    drawText()
  }

  function resize() {
    if (!props) return
    const { clientWidth: w, clientHeight: h } = root
    ratio = Math.min(window.devicePixelRatio || 1, compact ? 1.5 : 2)
    view = layoutFor(w, h, frame.items.length, compact, props.view.flat)
    fx = resizeCanvas(light, view, ratio)
    labels = resizeCanvas(overlay, view, ratio)
    const background = resizeCanvas(set, view, ratio)
    if (w > 0 && h > 0) drawSet(background, view)
    root.dataset.dense = String(view.unit < 28)
    draw()
  }

  function move(e: PointerEvent) {
    if (!props) return
    const rect = root.getBoundingClientRect()
    const i = Math.round((e.clientX - rect.left - view.start) / view.unit)
    const next = i >= 0 && i < bars.length ? i : -1
    if (hover !== next) {
      hover = next
      drawText()
    }
  }
  function leave(e: PointerEvent) {
    // タップ直後の pointerleave で注釈が一瞬で消えないようにする。
    if (e.pointerType === 'touch') return
    hover = -1
    if (props) drawText()
  }

  function fallback(event: Event) {
    event.preventDefault()
    gpu?.dispose()
    gpu = undefined
    gl.hidden = true
    draw()
  }

  function transition(previous: Frame, duration: number) {
    const start = performance.now()
    const tick = (now: number) => {
      const t = Math.max(0, Math.min(1, (now - start) / duration))
      draw(previous, t)
      if (t < 1) animation = requestAnimationFrame(tick)
    }
    animation = requestAnimationFrame(tick)
  }

  const observer = new ResizeObserver(resize)
  observer.observe(root)
  root.addEventListener('pointermove', move)
  root.addEventListener('pointerdown', move)
  root.addEventListener('pointerleave', leave)
  gl.addEventListener('webglcontextlost', fallback)
  // 低速回線でも最初のフレームは即座に描き、Three.js が届いてから高精細表示へ切り替える。
  if (!compact && window.WebGL2RenderingContext) {
    void import('./webgl')
      .then(({ createScene }) => {
        if (disposed) return
        const context = gl.getContext('webgl2', {
          alpha: true,
          antialias: true,
          powerPreference: 'high-performance',
        })
        if (!context || context.isContextLost()) return
        gpu = createScene(gl, context)
        gl.hidden = false
        draw()
      })
      .catch(() => {
        gl.hidden = true
      })
  }

  return {
    update(next: StageProps) {
      const old = props
      const previous = frame
      const previousPositions = positions
      props = next
      const focus = focusFrame(frameAt(next.trace, next.step))
      frame = focus.frame
      positions = focus.positions
      if (next.trace !== old?.trace || next.view.flat !== old.view.flat) {
        maximum = next.trace.maximum
        hover = -1
        cancelAnimationFrame(animation)
        resize()
        if (!old && frame.op === 'done' && next.view.motion) transition(frame, 850)
        return
      }
      if (previous === frame) {
        drawText()
        return
      }
      cancelAnimationFrame(animation)
      // 表示位置が切り替わった棒や、複数手をまとめたコマを単一の交換として動かさない。
      const animate =
        next.view.motion &&
        next.duration > 40 &&
        Math.abs(previous.step - frame.step) === 1 &&
        positions.every((pos, i) => pos === previousPositions[i])
      if (!animate) {
        draw()
        if (frame.op === 'done' && next.view.motion) transition(frame, 850)
        return
      }
      const duration = frame.op === 'done' ? 850 : Math.min(next.duration * 0.92, 340)
      transition(previous, duration)
    },
    dispose() {
      disposed = true
      observer.disconnect()
      root.removeEventListener('pointermove', move)
      root.removeEventListener('pointerdown', move)
      root.removeEventListener('pointerleave', leave)
      gl.removeEventListener('webglcontextlost', fallback)
      cancelAnimationFrame(animation)
      gpu?.dispose()
    },
  }
}

export function Stage(props: StageProps) {
  const root = useRef<HTMLDivElement>(null)
  const stage = useRef<ReturnType<typeof mountStage> | null>(null)
  const { trace, step, compact } = props
  const { frame } = focusFrame(frameAt(trace, step))

  useLayoutEffect(() => {
    const handle = mountStage(root.current!, !!compact)
    stage.current = handle
    return () => handle.dispose()
  }, [compact])
  useLayoutEffect(() => {
    stage.current?.update(props)
  })

  return (
    <div
      className="stage"
      ref={root}
      role="img"
      data-size={trace.size}
      data-displayed={frame.items.length}
      aria-label={`${trace.algorithm.name} の配列　${trace.size === frame.items.length ? '' : '全' + trace.size.toLocaleString('ja-JP') + '本の注目部分　'}${frame.items.map((v) => v.value).join('、')}`}
    >
      <canvas aria-hidden="true" />
      <canvas aria-hidden="true" />
      <canvas aria-hidden="true" />
      <canvas aria-hidden="true" />
      <div className="pivot-marker" hidden>
        <b>PIVOT</b>
        <span />
      </div>
    </div>
  )
}
