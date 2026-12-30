import { ArrowLeftRight, Cpu, PenLine, Timer } from 'lucide-react'
import { frameAt, type Trace } from '../engine/machine'
import { formatTime } from '../engine/useTimings'

interface StatsProps {
  trace: Trace
  step: number
  time?: number
}

export function Stats({ trace, step, time }: StatsProps) {
  const frame = frameAt(trace, step)
  const metrics = [
    {
      name: '比較回数',
      icon: ArrowLeftRight,
      value: frame.comparisons.toLocaleString('ja-JP'),
      unit: '回',
    },
    { name: '書き込み', icon: PenLine, value: frame.writes.toLocaleString('ja-JP'), unit: '回' },
    { name: '補助メモリ', icon: Cpu, value: trace.peakBytes.toLocaleString('ja-JP'), unit: 'B' },
    { name: '実測時間', icon: Timer, value: formatTime(time), unit: 'μs' },
  ]
  return (
    <dl className="stats">
      {metrics.map(({ icon: Icon, name, value, unit }) => (
        <div key={name}>
          <dt>
            <Icon />
            {name}
          </dt>
          <dd>
            {value}
            <span>{unit}</span>
          </dd>
        </div>
      ))}
    </dl>
  )
}
