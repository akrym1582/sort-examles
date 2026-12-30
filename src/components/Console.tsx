import {
  ChartNoAxesColumn,
  ChevronDown,
  ChevronsRight,
  Expand,
  Gauge,
  Layers,
  Minimize,
  Pause,
  Play,
  RotateCcw,
  Settings2,
  Shuffle,
  StepBack,
  StepForward,
  RefreshCw,
} from 'lucide-react'
import type { ReactNode } from 'react'
import { orders, sizes, type Input, type Order } from '../engine/input'
import { speeds, type Player } from '../usePlayback'

interface ConsoleProps {
  player: Player
  input: Input
  updateInput: (input: Input) => void
  results: () => void
  settings: () => void
  fullscreen: boolean
  expand: () => void
}

interface SelectProps {
  label: string
  children: ReactNode
  display: ReactNode
  value: string | number
  change: (value: string) => void
  className?: string
}

function Select({ label, display, children, value, change, className = '' }: SelectProps) {
  return (
    <label className={`control-select ${className}`}>
      {display}
      <ChevronDown className="down" />
      <select aria-label={label} value={value} onChange={(e) => change(e.target.value)}>
        {children}
      </select>
    </label>
  )
}

export function Console({
  player: p,
  input,
  updateInput,
  results,
  settings,
  expand,
  fullscreen,
}: ConsoleProps) {
  const randomizable = input.order !== 'sorted' && input.order !== 'reversed'
  return (
    <footer className="console" aria-label="再生コントロール">
      <div className="timeline flex items-center">
        <span className="step-label" lang="en">
          STEP <strong>{p.position.toLocaleString('ja-JP')}</strong>
          <span>/</span>
          {p.pending ? '準備中' : p.total.toLocaleString('ja-JP')}
        </span>
        <input
          type="range"
          aria-label="再生位置"
          min={0}
          max={Math.max(1, p.last)}
          disabled={p.pending}
          aria-valuetext={p.position.toLocaleString('ja-JP') + ' 手目'}
          value={p.step}
          style={
            { '--position': `${(100 * p.step) / Math.max(1, p.last)}%` } as React.CSSProperties
          }
          onChange={(e) => p.seek(Number(e.target.value))}
        />
        <button
          className="icon-button jump-end"
          title="最後の手へ"
          aria-label="最後の手へ"
          disabled={p.done || p.pending}
          onClick={() => p.seek(p.last)}
        >
          <ChevronsRight />
        </button>
      </div>
      <div className="controls">
        <div className="data-settings">
          <Select
            label="要素数"
            value={input.size}
            change={(size) => updateInput({ ...input, size: Number(size) })}
            display={
              <>
                <Layers />
                <span>要素数</span>
                <strong>{input.size.toLocaleString('ja-JP')}</strong>
              </>
            }
          >
            {sizes.map((n) => (
              <option key={n} value={n}>
                {n.toLocaleString('ja-JP')} 本
              </option>
            ))}
          </Select>
          <Select
            label="初期配列"
            value={input.order}
            change={(order) => updateInput({ ...input, order: order as Order })}
            display={
              <>
                <Shuffle />
                {orders[input.order]}
              </>
            }
          >
            {Object.entries(orders).map(([key, name]) => (
              <option key={key} value={key}>
                {name}
              </option>
            ))}
          </Select>
          <button
            aria-label="配列を作り直す"
            title={randomizable ? '配列を作り直す' : '昇順・降順では配列は一定です'}
            className="icon-button refresh"
            disabled={!randomizable}
            onClick={() => updateInput({ ...input, seed: (input.seed + 2654435761) >>> 0 })}
          >
            <RefreshCw />
          </button>
        </div>
        <div className="transport">
          <button
            className="icon-button restart"
            title="最初に戻る (Home)"
            aria-label="最初に戻る"
            onClick={() => p.seek(0)}
          >
            <RotateCcw />
          </button>
          <button
            className="icon-button"
            disabled={p.step === 0}
            title={p.sampled ? '1コマ戻る (←)' : '1手戻る (←)'}
            aria-label={p.sampled ? '1コマ戻る' : '1手戻る'}
            onClick={() => p.seek(p.step - 1)}
          >
            <StepBack fill="currentColor" />
          </button>
          <button
            className="play"
            title="再生 / 一時停止 (Space)"
            aria-label={p.playing ? '一時停止' : p.done ? 'もう一度再生' : '再生'}
            onClick={p.toggle}
          >
            {p.playing ? (
              <Pause fill="currentColor" />
            ) : p.done ? (
              <RotateCcw />
            ) : (
              <Play className="ml-1" fill="currentColor" />
            )}
          </button>
          <button
            className="icon-button"
            disabled={p.done || p.pending}
            title={p.sampled ? '1コマ進む (→)' : '1手進む (→)'}
            aria-label={p.sampled ? '1コマ進む' : '1手進む'}
            onClick={() => p.seek(p.step + 1)}
          >
            <StepForward fill="currentColor" />
          </button>
          <Select
            className="speed"
            value={p.speed}
            change={(v) => p.setSpeed(Number(v))}
            label="再生速度"
            display={
              <>
                <Gauge />
                <strong>{p.rateLabel}</strong>
              </>
            }
          >
            {speeds.map((n) => (
              <option value={n} key={n}>
                {n ? n + '×' : '自動加速'}
              </option>
            ))}
          </Select>
        </div>
        <div className="view-settings">
          <button className="inline-button result-link" onClick={results} aria-label="計測結果">
            <ChartNoAxesColumn />
            <span>計測結果</span>
          </button>
          <span className="top-divider" />
          {!p.sampled && (
            <button
              className="icon-button"
              title="表示設定"
              aria-label="表示設定"
              onClick={settings}
            >
              <Settings2 />
            </button>
          )}
          <button
            className="icon-button"
            title="全画面表示 (F)"
            aria-label={fullscreen ? '全画面を終了' : '全画面表示'}
            onClick={expand}
          >
            {fullscreen ? <Minimize /> : <Expand />}
          </button>
        </div>
      </div>
    </footer>
  )
}
