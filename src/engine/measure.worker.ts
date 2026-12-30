import { algorithms } from './catalog'
import { measure } from './measure'

// 描画スレッドと切り離し、同時に複数方式を測って互いの処理時間に影響するのを防ぐ。
self.onmessage = ({ data }: MessageEvent<number[]>) => {
  for (const algorithm of algorithms) self.postMessage(measure(algorithm, data))
  self.close()
}
