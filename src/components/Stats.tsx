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
      note: 'ここまでに2つの値を比べた回数',
      icon: ArrowLeftRight,
      value: frame.comparisons.toLocaleString('ja-JP'),
      unit: '回',
    },
    {
      name: '書き込み',
      note: 'ここまでに元の配列に書き込んだ回数。交換は2回と数えます。',
      icon: PenLine,
      value: frame.writes.toLocaleString('ja-JP'),
      unit: '回',
    },
    {
      name: '補助メモリ',
      note: '最後までに同時に使う作業領域の最大量。1要素8バイト換算の推定値です。',
      icon: Cpu,
      value: trace.peakBytes.toLocaleString('ja-JP'),
      unit: 'B',
    },
    {
      name: '実測時間',
      note: 'この端末で描画を除いて最後まで並べた時間の中央値。1μs は100万分の1秒です。',
      icon: Timer,
      value: formatTime(time),
      unit: 'μs',
    },
  ]
  return (
    <dl className="stats">
      {metrics.map(({ icon: Icon, name, value, unit, note }) => (
        <div key={name} title={note}>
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
