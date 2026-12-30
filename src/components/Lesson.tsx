import { StepForward } from 'lucide-react'
import { frameAt, type Trace } from '../engine/machine'
import { Dialog } from './Dialog'

interface LessonProps {
  trace: Trace
  step: number
  jump: (step: number) => void
  close: () => void
}

export function Lesson({ trace, step, jump, close }: LessonProps) {
  const { algorithm: a, frames } = trace
  const current = frameAt(trace, step)
  return (
    <Dialog label={a.english} title={a.name} close={close} size="large">
      <p className="body-text">{a.intro}</p>
      <dl className="complexities">
        <div>
          <dt>最良</dt>
          <dd>{a.best}</dd>
        </div>
        <div>
          <dt>平均</dt>
          <dd>{a.average}</dd>
        </div>
        <div>
          <dt>最悪</dt>
          <dd>{a.worst}</dd>
        </div>
        <div>
          <dt>補助空間</dt>
          <dd>{a.space}</dd>
        </div>
        <div>
          <dt>安定性</dt>
          <dd>{a.stable ? '安定' : '不安定'}</dd>
        </div>
      </dl>
      <h3>並べ替えの手順</h3>
      <ol className="lessons">
        {a.lessons.map(([title, body], phase) => {
          const start = frames.findIndex((f) => f.phase === phase && f.op !== 'done')
          const active = phase === current.phase && current.op !== 'done'
          return (
            <li key={title} className={active ? 'current' : ''}>
              <span>0{phase + 1}</span>
              <div>
                <h4>{title}</h4>
                <p>{body}</p>
              </div>
              {start < 0 && !trace.pending && (
                <small className="shrink-0 text-xs text-slate-400">今回は省略</small>
              )}
              {start >= 0 && (
                <button
                  className="icon-button"
                  title="この手順の最初へ移動"
                  aria-label={title + 'の最初へ移動'}
                  onClick={() => jump(start)}
                >
                  <StepForward />
                </button>
              )}
            </li>
          )
        })}
      </ol>
      <p className="insight">{a.note}</p>
      <p className="footnote">n は要素数です。安定なソートは、値が同じ要素の元の順序を保ちます。</p>
    </Dialog>
  )
}
