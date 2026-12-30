import { Check } from 'lucide-react'
import { useState } from 'react'
import { algorithms } from '../engine/catalog'
import { Dialog } from './Dialog'

interface PickerProps {
  selected: string[]
  compare: boolean
  apply: (ids: string[]) => void
  close: () => void
}

export function Picker({ selected, compare, apply, close }: PickerProps) {
  const [draft, setDraft] = useState(selected)
  function select(id: string) {
    if (!compare) {
      apply([id])
      return
    }
    setDraft(draft.includes(id) ? draft.filter((v) => v !== id) : [...draft, id])
  }

  return (
    <Dialog
      label="Algorithms"
      title={compare ? '比較するソートを選択' : 'アルゴリズムを選択'}
      close={close}
      size="large"
    >
      {compare && <p className="body-text">同じ配列で比べる方式を2〜6種類選んでください。</p>}
      <div className="algorithm-list">
        {algorithms.map((a, index) => {
          const checked = draft.includes(a.id)
          return (
            <button
              key={a.id}
              aria-pressed={checked}
              onClick={() => select(a.id)}
              disabled={compare && draft.length >= 6 && !checked}
            >
              <small>{String(index + 1).padStart(2, '0')}</small>
              <span>
                {a.name}
                <strong lang="en">{a.english}</strong>
              </span>
              {checked && <Check />}
            </button>
          )
        })}
      </div>
      {compare && (
        <footer className="dialog-foot flex items-center justify-between gap-3">
          <span>{draft.length} / 6 種類を選択</span>
          <button
            className="primary-button"
            onClick={() => apply(draft)}
            disabled={draft.length < 2}
          >
            この組み合わせで比較
          </button>
        </footer>
      )}
    </Dialog>
  )
}
