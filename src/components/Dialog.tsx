import { X } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'

interface DialogProps {
  title: string
  label: string
  children: ReactNode
  close: () => void
  size?: 'medium' | 'large' | 'wide'
}

/** ネイティブの dialog にフォーカスの閉じ込めと、閉じたときの復帰を任せる。 */
export function Dialog({ title, label, children, close, size = 'medium' }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className={'dialog ' + size}
      aria-labelledby="dialog-title"
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div className="dialog-inner">
        <header className="dialog-head flex items-center justify-between">
          <div>
            <div className="eyebrow" lang="en">
              {label}
            </div>
            <h2 id="dialog-title">{title}</h2>
          </div>
          <button className="icon-button dialog-close" aria-label="閉じる" onClick={close}>
            <X />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  )
}
