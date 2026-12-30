import { Check, Copy } from 'lucide-react'
import { useRef, useState } from 'react'
import { byId } from '../engine/catalog'
import { orders } from '../engine/input'
import { sceneLink, type Scene } from '../sceneLink'
import { Dialog } from './Dialog'

export function Share({ scene, close }: { scene: Scene; close: () => void }) {
  const [state, setState] = useState<'ready' | 'copied' | 'manual'>('ready')
  const field = useRef<HTMLInputElement>(null)
  const url = sceneLink(window.location.href, scene)
  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      setState('copied')
    } catch {
      // 埋め込み表示やクリップボードの利用を制限した端末でも手でコピーできる。
      field.current?.select()
      setState('manual')
    }
  }
  return (
    <Dialog label="Share" title="この場面を共有" close={close}>
      <p className="body-text">{scene.selected.map((id) => byId(id).name).join('・')}</p>
      <p className="my-3 text-sm text-accent">
        {orders[scene.input.order]}　{scene.input.size.toLocaleString('ja-JP')} 本　STEP{' '}
        {scene.step.toLocaleString('ja-JP')}　{scene.speed ? scene.speed + '×' : '自動加速'}
      </p>
      <input
        ref={field}
        type="url"
        aria-label="共有リンク"
        className="share-url"
        value={url}
        readOnly
        onClick={(e) => e.currentTarget.select()}
      />
      <button className="primary-button inline-flex items-center gap-2" onClick={() => void copy()}>
        {state === 'copied' ? <Check /> : <Copy />}
        <span aria-live="polite">{state === 'copied' ? 'コピーしました' : 'リンクをコピー'}</span>
      </button>
      {state === 'manual' && (
        <p className="body-text mt-3" role="status">
          上の欄のリンクを選択してコピーしてください。
        </p>
      )}
      <p className="footnote">同じ配列と再生位置で開きます。実測時間は開いた端末で測り直します。</p>
    </Dialog>
  )
}
