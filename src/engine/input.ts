export const sizes = [8, 12, 16, 24, 32, 48, 64, 96, 10000] as const

export const orders = {
  random: 'ランダム',
  nearly: 'ほぼ整列',
  sorted: '昇順',
  reversed: '降順',
  few: '重複あり',
} as const

export type Order = keyof typeof orders
export interface Input {
  size: number
  order: Order
  seed: number
}

export const initialInput: Input = { size: 10000, order: 'random', seed: 10422 }

// 同じシードからは常に同じ配列を作る。比較モードで各レーンが乱数を引き直すのを防ぐ。
export function createRandom(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 2 ** 32
  }
}

export function createInput({ size, order, seed }: Input): number[] {
  const random = createRandom(seed)
  const items = Array.from({ length: size }, (_, i) => i + 1)
  const swap = (i: number, j: number) => {
    ;[items[i], items[j]] = [items[j], items[i]]
  }

  if (order === 'sorted') return items
  if (order === 'reversed') return items.reverse()
  if (order === 'nearly') {
    // ほぼ整列でも空振りしないように、互いに重ならない小区間で隣同士を入れ替える。
    for (let start = 0; start + 1 < size; start += 12) {
      const i = start + Math.floor(random() * Math.min(11, size - start - 1))
      swap(i, i + 1)
    }
    return items
  }
  if (order === 'few') {
    for (let i = 0; i < size; i++) items[i] = Math.ceil((((i % 5) + 1) * size) / 5)
  }
  // Fisher–Yates シャッフル
  for (let i = size - 1; i > 0; i--) swap(i, Math.floor(random() * (i + 1)))
  return items
}
