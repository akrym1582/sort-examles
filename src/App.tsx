import { useEffect, useMemo, useState } from 'react'
import { Console } from './components/Console'
import { Compare, Solo } from './components/Exhibit'
import { Header } from './components/Header'
import { Guide, Settings } from './components/Help'
import { Lesson } from './components/Lesson'
import { Picker } from './components/Picker'
import { Results } from './components/Results'
import { Share } from './components/Share'
import { algorithms } from './engine/catalog'
import { createInput, type Input } from './engine/input'
import { frameAt } from './engine/machine'
import { useExperiment } from './engine/useExperiment'
import { initialLineup, readScene } from './sceneLink'
import type { ViewOptions } from './stage/Stage'
import { usePlayback } from './usePlayback'
import { useSound } from './useSound'

type Overlay = 'guide' | 'picker' | 'lesson' | 'results' | 'settings' | 'share'

export function App() {
  const [entry] = useState(() => readScene(window.location.search))
  const [input, setInput] = useState(entry.input)
  const [single, setSingle] = useState(entry.selected[0])
  const [compare, setCompare] = useState(entry.selected.length > 1)
  const [lineup, setLineup] = useState(compare ? entry.selected : initialLineup)
  const [overlay, setOverlay] = useState<Overlay | null>(null)
  const [fullscreen, setFullscreen] = useState(false)
  const [view, setView] = useState<ViewOptions>(() => ({
    flat: false,
    values: false,
    motion: !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  }))

  // 入力は全方式で共通。操作履歴は表示中の方式だけを生成し、再生位置には依存させない。
  const values = useMemo(() => createInput(input), [input])
  const selected = useMemo(() => (compare ? lineup : [single]), [compare, lineup, single])
  const stats = useExperiment(values, selected, overlay === 'results')
  const { traces } = stats
  const player = usePlayback(traces, entry.step, entry.speed)
  const sound = useSound(frameAt(traces[0], player.step))
  const close = () => setOverlay(null)
  function open(target: Overlay) {
    player.pause()
    setOverlay(target)
  }

  function changeMode(next: boolean) {
    if (compare === next) return
    if (next && !lineup.includes(single)) setLineup([single, ...lineup.slice(1)])
    setCompare(next)
    player.seek(0)
  }

  function apply(ids: string[]) {
    if (ids.join(',') !== selected.join(',')) {
      if (compare) setLineup(ids)
      else setSingle(ids[0])
      player.seek(0)
    }
    close()
  }

  function cycle(delta: number) {
    const index = algorithms.findIndex((a) => a.id === single)
    apply([algorithms[(index + delta + algorithms.length) % algorithms.length].id])
  }

  function focus(id: string) {
    const trace = traces.find((t) => t.algorithm.id === id)
    player.seek(trace ? Math.min(player.step, trace.frames.length - 1) : 0)
    setCompare(false)
    setSingle(id)
    close()
  }

  function updateInput(next: Input) {
    player.seek(0)
    setInput(next)
  }

  async function expand() {
    if (document.fullscreenElement) await document.exitFullscreen()
    else if (fullscreen) setFullscreen(false)
    else {
      try {
        await document.documentElement.requestFullscreen()
      } catch {
        // Fullscreen API 非対応の iOS や埋め込み画面では、ヘッダーを隠すシアター表示にする。
        setFullscreen(true)
      }
    }
  }
  useEffect(() => {
    const change = () => setFullscreen(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', change)
    return () => document.removeEventListener('fullscreenchange', change)
  }, [])

  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (overlay || e.altKey || e.ctrlKey || e.metaKey || e.isComposing) return
      if (e.target instanceof HTMLSelectElement) return
      // スライダーにフォーカスがある間はブラウザの矢印操作を保ち、Space でも再生できる。
      if (
        e.target instanceof HTMLInputElement &&
        (e.target.type !== 'range' || ![' ', 'm', 'f'].includes(e.key.toLowerCase()))
      )
        return
      if (
        e.key === ' ' &&
        e.target instanceof HTMLButtonElement &&
        e.target.matches(':focus-visible')
      )
        return
      switch (e.key.toLowerCase()) {
        case ' ':
          if (!e.repeat) player.toggle()
          break
        case 'arrowleft':
          player.seek(player.step - 1)
          break
        case 'arrowright':
          player.seek(player.step + 1)
          break
        case 'home':
          player.seek(0)
          break
        case 'end':
          player.seek(player.last)
          break
        case 'm':
          if (sound.available && !e.repeat) sound.toggle()
          break
        case 'f':
          if (!e.repeat) void expand()
          break
        case 'escape':
          if (!document.fullscreenElement) setFullscreen(false)
          break
        default:
          return
      }
      e.preventDefault()
    }
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  })

  const common = { player, view, timings: stats.timings, choose: () => open('picker') }
  return (
    <div className={'app ' + (fullscreen ? 'fullscreen' : '')}>
      <Header
        compare={compare}
        changeMode={changeMode}
        guide={() => open('guide')}
        share={() => open('share')}
        sound={sound}
      />
      <main>
        {stats.failed && (
          <p className="worker-warning" role="alert">
            計測の準備に失敗しました。
            <button className="underline" onClick={stats.remeasure}>
              もう一度試す
            </button>
          </p>
        )}
        {compare ? (
          <Compare traces={traces} focus={focus} {...common} />
        ) : (
          <Solo trace={traces[0]} cycle={cycle} lesson={() => open('lesson')} {...common} />
        )}
      </main>
      <Console
        player={player}
        input={input}
        updateInput={updateInput}
        results={() => open('results')}
        settings={() => open('settings')}
        expand={() => void expand()}
        fullscreen={fullscreen}
      />
      {overlay === 'guide' && <Guide close={close} />}
      {overlay === 'share' && (
        <Share
          close={close}
          scene={{ selected, input, step: player.position, speed: player.speed }}
        />
      )}
      {overlay === 'settings' && <Settings options={view} update={setView} close={close} />}
      {overlay === 'lesson' && (
        <Lesson
          close={close}
          trace={traces[0]}
          step={player.step}
          jump={(step) => {
            player.seek(step)
            close()
          }}
        />
      )}
      {overlay === 'picker' && (
        <Picker selected={selected} compare={compare} apply={apply} close={close} />
      )}
      {overlay === 'results' && (
        <Results input={values} stats={stats} close={close} focus={focus} />
      )}
    </div>
  )
}
