import { ArrowLeftRight, Cpu, PenLine, Timer } from 'lucide-react'
import { frameAt, type Trace } from '../engine/machine'
import { fullHistoryLimit } from '../engine/history'
import { formatTime } from '../engine/measure'

interface StatsProps {
  trace: Trace
  step: number
  time?: number
}

export function Stats({ trace, step, time }: StatsProps) {
  const frame = frameAt(trace, step)
  const large = trace.size > fullHistoryLimit
  const kilo = trace.peakBytes >= 10000
  const count = (n: number) =>
    n < 10000
      ? n.toLocaleString('ja-JP')
      : (n / 10000).toFixed(n < 100000 ? 2 : n < 1000000 ? 1 : 0)
  const metrics = [
    {
      name: '比較回数',
      note: 'ここまでの値の比較は ' + frame.comparisons.toLocaleString('ja-JP') + ' 回です。',
      icon: ArrowLeftRight,
      value: count(frame.comparisons),
      unit: frame.comparisons < 10000 ? '回' : '万回',
    },
    {
      name: '書き込み',
      note:
        '元の配列に ' +
        frame.writes.toLocaleString('ja-JP') +
        ' 回書き込みました。交換は2回と数えます。',
      icon: PenLine,
      value: count(frame.writes),
      unit: frame.writes < 10000 ? '回' : '万回',
    },
    {
      name: '補助メモリ',
      note: '最後までに同時に使う作業領域の最大量。1要素8バイト換算の推定値です。',
      icon: Cpu,
      value: trace.pending
        ? '—'
        : kilo
          ? (trace.peakBytes / 1000).toFixed(1)
          : trace.peakBytes.toLocaleString('ja-JP'),
      unit: kilo ? 'kB' : 'B',
    },
    {
      name: '実測時間',
      note: 'この端末で描画を除いて最後まで並べた時間の中央値。1ms は1,000分の1秒、1μs は100万分の1秒です。',
      icon: Timer,
      value: formatTime(time, large),
      unit: large ? 'ms' : 'μs',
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
