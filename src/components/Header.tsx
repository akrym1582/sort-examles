import { Box, CircleHelp, Link2, PanelsTopLeft, Volume2, VolumeX } from 'lucide-react'
import type { useSound } from '../useSound'

interface HeaderProps {
  compare: boolean
  changeMode: (compare: boolean) => void
  guide: () => void
  share: () => void
  sound: ReturnType<typeof useSound>
}

export function Header({ compare, changeMode, guide, share, sound }: HeaderProps) {
  return (
    <header className="topbar">
      <div className="wordmark flex items-center gap-2.5" lang="en">
        <img src={import.meta.env.BASE_URL + 'mark.svg'} alt="" width="39" height="32" />
        <span>
          SORT<span>VISION</span>
        </span>
      </div>
      <nav aria-label="表示モード" className="mode-switch flex h-full items-stretch">
        <button aria-pressed={!compare} onClick={() => changeMode(false)}>
          <Box />
          解説モード
        </button>
        <button aria-pressed={compare} onClick={() => changeMode(true)}>
          <PanelsTopLeft />
          比較モード
        </button>
      </nav>
      <div className="top-actions flex items-center justify-self-end">
        <button
          className="icon-button"
          title="この場面を共有"
          aria-label="この場面を共有"
          aria-haspopup="dialog"
          onClick={share}
        >
          <Link2 />
        </button>
        <button
          className="icon-button"
          aria-pressed={sound.enabled}
          aria-label="操作音"
          title={
            sound.available
              ? sound.enabled
                ? '消音する'
                : '操作音をオンにする'
              : '操作音に非対応のブラウザです'
          }
          disabled={!sound.available}
          onClick={sound.toggle}
        >
          {sound.enabled ? <Volume2 /> : <VolumeX />}
        </button>
        <span className="top-divider" />
        <button className="inline-button" onClick={guide} aria-label="使い方">
          <CircleHelp />
          <span className="hidden sm:inline">使い方</span>
        </button>
      </div>
    </header>
  )
}
