import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  SlidersHorizontal,
} from 'lucide-react'
import { useState, type PointerEvent } from 'react'
import { focusCount } from '../stage/focus'
import { ArrayMap } from '../stage/Map'
import { frameAt, type Trace } from '../engine/machine'
import type { Timings } from '../engine/useExperiment'
import { Stage, type ViewOptions } from '../stage/Stage'
import type { Player } from '../usePlayback'
import { Stats } from './Stats'

interface ExhibitProps {
  player: Player
  timings: Timings
  choose: () => void
  view: ViewOptions
}

interface SoloProps extends ExhibitProps {
  trace: Trace
  lesson: () => void
  cycle: (direction: number) => void
}

export function Legend({ pivot = true }: { pivot?: boolean }) {
  return (
    <ul className="legend" aria-label="色の凡例">
      <li className="active">操作中</li>
      {pivot && <li className="pivot">ピボット</li>}
      <li className="settled">確定済み</li>
    </ul>
  )
}

// 冒頭の低速区間だけを拡大する。手動で選んだ画角を優先する。
function useOverview(player: Player) {
  const [choice, change] = useState<boolean | null>(null)
  const wide = player.sampled && (choice ?? player.overview)
  return { wide, toggle: () => change(wide === player.overview ? !wide : null) }
}

function Overview({ trace, step }: { trace: Trace; step: number }) {
  const [index, setIndex] = useState<number>()
  const frame = frameAt(trace, step)
  function inspect(e: PointerEvent<HTMLDivElement>) {
    const bounds = e.currentTarget.getBoundingClientRect()
    const fraction = Math.min(1, Math.max(0, (e.clientX - bounds.left) / bounds.width))
    setIndex(Math.round(fraction * (trace.size - 1)))
  }
  return (
    <div
      className="map-stage"
      onPointerMove={inspect}
      onPointerDown={inspect}
      onPointerLeave={(e) => {
        if (e.pointerType !== 'touch') setIndex(undefined)
      }}
    >
      <ArrayMap trace={trace} step={step} />
      {index !== undefined && (
        <div className="map-guide" style={{ left: (index / (trace.size - 1)) * 100 + '%' }}>
          <i style={{ bottom: (frame.items[index].value / trace.maximum) * 100 + '%' }} />
          <span className={index < trace.size / 2 ? 'start' : 'end'}>
            {(index + 1).toLocaleString('ja-JP')} 番目　値{' '}
            {frame.items[index].value.toLocaleString('ja-JP')}
          </span>
        </div>
      )}
    </div>
  )
}

export function Solo({ player, trace, choose, lesson, cycle, timings, view }: SoloProps) {
  const { wide, toggle } = useOverview(player)
  const { algorithm: a } = trace
  const frame = frameAt(trace, player.step)
  const title = frame.op === 'done' ? '整列完了' : a.lessons[frame.phase][0]
  // 高速区間では毎秒数十回変化する操作式の代わりに、見どころと進捗を固定位置で示す。
  const accelerating =
    player.playing && !player.speed && player.step === player.turn && player.last > player.turn + 1
  const firstPass = frame.step <= trace.firstPass
  const showProgress =
    player.sampled && player.playing && (player.speed ? player.duration < 120 : player.overview)
  const [heading, explanation] =
    showProgress && player.step >= player.turn
      ? [accelerating ? '一巡完了' : '高速再生', a.highlight]
      : player.playing && frame.section
        ? frame.section
        : [title, frame.text]
  const percent = ((100 * frame.step) / Math.max(1, trace.total - 1)).toFixed(1)
  const progress = firstPass
    ? `${frame.step.toLocaleString('ja-JP')} / ${trace.firstPass.toLocaleString('ja-JP')} 手`
    : percent + '%'
  return (
    <section className="exhibit solo" aria-label="ソートの解説">
      <div className="scene-head">
        <div>
          <div className="eyebrow" lang="en">
            {a.english}
            {player.sampled && (
              <span className="camera-label" lang="ja">
                {wide ? '全体図' : '注目' + focusCount + '本'}
              </span>
            )}
          </div>
          <h1>
            <button
              className="algorithm-name"
              aria-haspopup="dialog"
              aria-label={a.name + '・アルゴリズムを選択'}
              onClick={choose}
            >
              {a.name}
              <ChevronDown />
            </button>
          </h1>
          <div className="details flex items-center">
            <span>平均計算量</span>
            <strong>{a.average}</strong>
            <i />
            <button className="inline-button" onClick={lesson}>
              <BookOpen />
              詳しい解説
            </button>
          </div>
        </div>
        {player.sampled && (
          <button
            className="scale-preview"
            aria-label={wide ? '注目する棒を拡大' : '全体図を拡大'}
            onClick={toggle}
          >
            <span>
              {wide
                ? '注目 ' + focusCount + ' 本'
                : '全体 ' + trace.size.toLocaleString('ja-JP') + ' 件'}
              <Maximize2 />
            </span>
            <ArrayMap trace={trace} step={player.step} mini bars={wide} />
          </button>
        )}
        <Stats trace={trace} step={player.step} time={timings[a.id]} />
      </div>

      <div className="theater">
        {wide ? (
          <Overview trace={trace} step={player.step} />
        ) : (
          <Stage trace={trace} step={player.step} view={view} duration={player.duration} />
        )}
        {showProgress && (
          <div className="operation-cue" data-op="progress">
            <span>{firstPass ? '一巡目' : '全操作の進捗'}</span>
            <strong>{progress}</strong>
          </div>
        )}
        {!showProgress && frame.cue && (
          <div className="operation-cue" data-op={frame.op}>
            <span>{frame.cue[0]}</span>
            <strong>{frame.cue[1]}</strong>
          </div>
        )}
      </div>
      <button
        className="scene-arrow left"
        onClick={() => cycle(-1)}
        title="前のアルゴリズム"
        aria-label="前のアルゴリズム"
      >
        <ChevronLeft />
      </button>
      <button
        className="scene-arrow right"
        onClick={() => cycle(1)}
        title="次のアルゴリズム"
        aria-label="次のアルゴリズム"
      >
        <ChevronRight />
      </button>
      <div className="lower-third">
        <div className={'caption ' + (frame.op === 'done' ? 'complete' : '')}>
          <h2>{heading}</h2>
          <p aria-live={player.playing ? 'off' : 'polite'}>{explanation}</p>
        </div>
        <Legend pivot={trace.frames[0].pivot !== undefined} />
      </div>
    </section>
  )
}

interface CompareProps extends ExhibitProps {
  traces: Trace[]
  focus: (id: string) => void
}

export function Compare({ traces, player, choose, timings, focus, view }: CompareProps) {
  const { wide, toggle } = useOverview(player)
  return (
    <section className="exhibit compare" aria-label="ソートの並列比較">
      <div className="compare-head flex items-center">
        <h1>並列比較</h1>
        <button className="inline-button choose-lineup" onClick={choose} aria-haspopup="dialog">
          <SlidersHorizontal />
          比較するソートを選択
        </button>
        {player.sampled && (
          <button className="inline-button zoom-button" onClick={toggle}>
            <Maximize2 />
            {wide ? '注目24本へ' : '全体図へ'}
          </button>
        )}
        <Legend pivot={traces.some((trace) => trace.frames[0].pivot !== undefined)} />
      </div>
      <div className={'lanes count-' + traces.length}>
        {traces.map((trace) => {
          const { algorithm: a } = trace
          const step = Math.min(player.step, trace.frames.length - 1)
          const frame = frameAt(trace, step)
          const done = frame.op === 'done'
          return (
            <article key={a.id} className={'lane ' + (done ? 'finished' : '')}>
              <div className="lane-head flex items-center justify-between">
                <button
                  className="inline-button"
                  onClick={() => focus(a.id)}
                  title="解説モードで見る"
                >
                  {a.name}
                  <Maximize2 />
                </button>
                <span className="count">
                  {done ? (
                    <>
                      <Check />
                      完了
                    </>
                  ) : (
                    a.lessons[frame.phase][0]
                  )}
                  <strong>
                    {frame.step.toLocaleString('ja-JP')} /{' '}
                    {trace.pending ? '準備中' : trace.total.toLocaleString('ja-JP')}
                  </strong>
                </span>
              </div>
              <div className="theater">
                {wide ? (
                  <Overview trace={trace} step={step} />
                ) : (
                  <Stage trace={trace} step={step} view={view} duration={player.duration} compact />
                )}
              </div>
              <Stats trace={trace} step={step} time={timings[a.id]} />
              <div
                className="lane-progress"
                style={{ width: (frame.step * 100) / Math.max(trace.total, 1) + '%' }}
              />
            </article>
          )
        })}
      </div>
    </section>
  )
}
