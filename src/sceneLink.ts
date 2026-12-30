import { algorithms } from './engine/catalog'
import { initialInput, orders, sizes, type Input, type Order } from './engine/input'
import { speeds } from './usePlayback'

export interface Scene {
  selected: string[]
  input: Input
  step: number
  speed: number
}

export const initialLineup = ['quick', 'bubble', 'merge', 'heap']

/** URL に配列や操作履歴を含めず、同じ乱数シードから再生成する。 */
export function sceneLink(base: string, { selected, input, step, speed }: Scene) {
  const url = new URL(base)
  // 自分で管理する設定だけを引き継ぎ、参照元のクエリやフラグメントは共有しない。
  url.hash = ''
  url.search = new URLSearchParams({
    sort: selected.join(','),
    size: String(input.size),
    order: input.order,
    seed: String(input.seed),
    step: String(step),
    speed: speed ? String(speed) : 'auto',
  })
    .toString()
    .replaceAll('%2C', ',')
  return url.href
}

function unsigned(raw: string | null, fallback: number) {
  if (!raw || !/^\d{1,10}$/.test(raw)) return fallback
  const n = Number(raw)
  return n <= 0xffffffff ? n : fallback
}

/** 読み込み時は UI と同じ候補に制限。未登録の ID や桁外れの配列長を受け入れない。 */
export function readScene(search: string): Scene {
  const params = new URLSearchParams(search)
  const ids = params.get('sort')?.slice(0, 512).split(',') ?? []
  const selected = [...new Set(ids)].filter((id) => algorithms.some((a) => a.id === id)).slice(0, 6)
  const order = params.get('order')
  const input: Input = {
    size: sizes.find((size) => String(size) === params.get('size')) ?? initialInput.size,
    order: order && Object.hasOwn(orders, order) ? (order as Order) : initialInput.order,
    seed: unsigned(params.get('seed'), initialInput.seed),
  }
  return {
    input,
    selected: selected.length ? selected : [initialLineup[0]],
    step: unsigned(params.get('step'), 0),
    speed: speeds.find((speed) => String(speed) === params.get('speed')) ?? 0,
  }
}
