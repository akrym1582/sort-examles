import { Machine, type Algorithm } from './machine'

export interface Timing {
  id: string
  micros: number
}

/**
 * 小さな配列の1回分は時計の分解能より短いため、まとめて測り1回あたりに換算する。
 * 入力生成とリセットは時間に含めない。計測単位は ms、返り値の単位は µs。
 */
export function measure(algorithm: Algorithm, input: readonly number[]): Timing {
  const source = new Machine(input).items
  const machines = Array.from({ length: 128 }, () => new Machine(input))
  const batch = () => {
    for (const machine of machines) {
      for (let i = 0; i < source.length; i++) machine.items[i] = source[i]
    }
    const start = performance.now()
    for (const machine of machines) algorithm.run(machine)
    return performance.now() - start
  }

  for (let i = 0; i < 4; i++) batch()
  const samples: number[] = []
  for (let round = 0; round < 7; round++) {
    let elapsed = 0
    let runs = 0
    // タイマーの精度が制限された環境でも必ず抜ける。
    while (elapsed < 2 && runs < 256) {
      elapsed += batch()
      runs++
    }
    samples.push((1000 * elapsed) / (runs * machines.length))
  }
  samples.sort((a, b) => a - b)
  return { id: algorithm.id, micros: samples[3] }
}
