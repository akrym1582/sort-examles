import { ArrowDown, ArrowUp, RefreshCw } from 'lucide-react'
import { useMemo, useState } from 'react'
import { algorithms } from '../engine/catalog'
import { record } from '../engine/machine'
import { formatTime, type useTimings } from '../engine/useTimings'
import { Dialog } from './Dialog'

interface ResultsProps {
  input: number[]
  stats: ReturnType<typeof useTimings>
  focus: (id: string) => void
  close: () => void
}

const columns = [
  ['operations', '操作数'],
  ['comparisons', '比較'],
  ['swaps', '交換'],
  ['writes', '書き込み'],
  ['buffers', '補助操作'],
  ['bytes', '補助 (B)'],
  ['micros', '実測 (μs)'],
] as const
type Metric = (typeof columns)[number][0]

export function Results({ input, stats, focus, close }: ResultsProps) {
  const [sort, setSort] = useState<Metric>('operations')
  const [ascending, setAscending] = useState(true)
  const totals = useMemo(
    () =>
      algorithms.map((a) => {
        // 集計後は全12種のフレームを保持せず、最終カウンタだけを残す。
        const { frames, peakBytes } = record(a, input)
        const { comparisons, writes, swaps, buffers } = frames[frames.length - 1]
        return {
          id: a.id,
          name: a.name,
          comparisons,
          writes,
          swaps,
          buffers,
          operations: frames.length - 2,
          bytes: peakBytes,
        }
      }),
    [input],
  )
  const rows = totals.map((r) => ({ ...r, micros: stats.timings[r.id] }))
  rows.sort((a, b) => {
    if (a[sort] === undefined) return b[sort] === undefined ? 0 : 1
    if (b[sort] === undefined) return -1
    return (a[sort] - b[sort]) * (ascending ? 1 : -1)
  })
  const measuring = !stats.failed && rows.some((r) => r.micros === undefined)
  return (
    <Dialog title="計測結果" label="Performance" close={close} size="wide">
      <div className="results-head flex items-center justify-between gap-2">
        <p>同じ {input.length} 本を最後まで並べた結果</p>
        <button className="inline-button" disabled={measuring} onClick={stats.remeasure}>
          <RefreshCw className={measuring ? 'animate-spin' : ''} />
          {measuring ? '計測中' : '再計測'}
        </button>
      </div>
      {stats.failed && (
        <p role="status" className="footnote">
          実測時間を取得できませんでした。再計測をお試しください。
        </p>
      )}
      <div className="table-scroll">
        <table className="results-table">
          <thead>
            <tr>
              <th scope="col">アルゴリズム</th>
              {columns.map(([key, label]) => (
                <th
                  key={key}
                  scope="col"
                  aria-sort={sort === key ? (ascending ? 'ascending' : 'descending') : 'none'}
                >
                  <button
                    onClick={() => {
                      setSort(key)
                      setAscending(sort !== key || !ascending)
                    }}
                  >
                    {sort === key && (ascending ? <ArrowUp /> : <ArrowDown />)} {label}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <th scope="row">
                  <button onClick={() => focus(row.id)}>{row.name}</button>
                </th>
                {columns.map(([key]) => (
                  <td key={key} className={key === sort ? 'sorted' : ''}>
                    {key === 'micros' ? formatTime(row[key]) : row[key].toLocaleString('ja-JP')}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="footnote">
        <span className="table-hint">表は左右にスクロールできます。</span>
        列の見出しで並べ替え、方式名で解説モードに移動できます。
      </p>
      <details className="definitions">
        <summary>数え方・計測条件</summary>
        <p>
          <b>操作数</b>
          　値の比較・交換・単独の書き込み・補助配列の処理を各1回とします。交換は1操作で、元の配列には2回書き込みます。表の「書き込み」はこの2回も含みます。補助操作はコピーや度数更新、分配などの単位です。各操作の実行コストは異なります。
        </p>
        <p>
          <b>補助メモリ</b>　退避した要素、補助配列、選択位置や再帰で保持する添字を1個8
          Bとして数えた最大同時使用量の目安です。入力配列、ループ変数、描画用の履歴、JavaScriptエンジンの管理領域は除きます。
        </p>
        <p>
          <b>実測時間</b>　この端末の Web Worker
          で、入力の準備・履歴の記録・描画を除き、同じ処理を繰り返します。予熱後に128回単位で計7組を測り、1回あたりの時間の中央値を表示します。1
          μs は100万分の1秒です。端末の負荷や計時精度で結果は変動します。
        </p>
      </details>
    </Dialog>
  )
}
