import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  SlidersHorizontal,
} from 'lucide-react'
import { frameAt, type Trace } from '../engine/machine'
import type { Timings } from '../engine/useTimings'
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

export function Solo({ player, trace, choose, lesson, cycle, timings, view }: SoloProps) {
  const { algorithm: a } = trace
  const frame = frameAt(trace, player.step)
  const title = frame.op === 'done' ? '整列完了' : a.lessons[frame.phase][0]
  const [heading, explanation] =
    player.playing && frame.section ? frame.section : [title, frame.text]
  return (
    <section className="exhibit solo" aria-label="ソートの解説">
      <div className="scene-head">
        <div>
          <div className="eyebrow" lang="en">
            {a.english}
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
        <Stats trace={trace} step={player.step} time={timings[a.id]} />
      </div>

      <div className="theater">
        <Stage trace={trace} step={player.step} view={view} duration={player.duration} />
        {frame.cue && (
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
        <Legend pivot={a.id === 'quick'} />
      </div>
    </section>
  )
}

interface CompareProps extends ExhibitProps {
  traces: Trace[]
  focus: (id: string) => void
}

export function Compare({ traces, player, choose, timings, focus, view }: CompareProps) {
  return (
    <section className="exhibit compare" aria-label="ソートの並列比較">
      <div className="compare-head flex items-center">
        <h1>並列比較</h1>
        <button className="inline-button choose-lineup" onClick={choose} aria-haspopup="dialog">
          <SlidersHorizontal />
          比較するソートを選択
        </button>
        <Legend pivot={traces.some(({ algorithm }) => algorithm.id === 'quick')} />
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
                    {step.toLocaleString('ja-JP')} /{' '}
                    {(trace.frames.length - 1).toLocaleString('ja-JP')}
                  </strong>
                </span>
              </div>
              <div className="theater">
                <Stage trace={trace} step={step} view={view} duration={player.duration} compact />
              </div>
              <Stats trace={trace} step={step} time={timings[a.id]} />
              <div
                className="lane-progress"
                style={{ width: (step * 100) / (trace.frames.length - 1) + '%' }}
              />
            </article>
          )
        })}
      </div>
    </section>
  )
}
