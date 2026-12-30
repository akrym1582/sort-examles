import type { ViewOptions } from '../stage/Stage'
import { Dialog } from './Dialog'
import { Legend } from './Exhibit'

interface SettingsProps {
  options: ViewOptions
  update: (value: ViewOptions) => void
  close: () => void
}

export function Settings({ options, update, close }: SettingsProps) {
  const fields: { key: keyof ViewOptions; label: string; note: string }[] = [
    {
      key: 'flat',
      label: '正面から見る（2D）',
      note: '奥行きと反射を抑えて、高さを読み取りやすくします。',
    },
    {
      key: 'values',
      label: '棒の上に値を表示',
      note: '間隔が狭い場合は棒に触れると値を確認できます。',
    },
    {
      key: 'motion',
      label: 'なめらかに移動',
      note: 'オフにすると各操作の結果をすぐに表示します。',
    },
  ]
  return (
    <Dialog title="表示設定" label="Display" close={close}>
      <div className="settings-list">
        {fields.map(({ key, label, note }) => (
          <button
            role="switch"
            aria-checked={options[key]}
            aria-label={label}
            key={key}
            onClick={() => update({ ...options, [key]: !options[key] })}
          >
            <span>
              {label}
              <small>{note}</small>
            </span>
            <i />
          </button>
        ))}
      </div>
    </Dialog>
  )
}

export function Guide({ close }: { close: () => void }) {
  return (
    <Dialog label="Guide" title="使い方" close={close}>
      <h3>1本の棒が、1つの数です</h3>
      <p className="body-text">
        左から小さい順に並べます。棒をポイントするかタップすると値が分かります。解説モードで名前を押すと方式を選べます。
      </p>
      <Legend />
      <p className="body-text">
        再生中の字幕はひとまとまりの処理を説明します。止めると、今の1手を詳しく読めます。右上のリンクボタンで、その場面を共有できます。
      </p>
      <h3>1万件を追いかける</h3>
      <p className="body-text">
        最初は操作中の棒を含む24本を抜き出して見せます。隣に見える棒が元の配列でも隣とは限りません。全体図では1万件をすべて点で描き、横を配列の位置、縦を値としています。小さな図を押すと表示を入れ替えられます。
      </p>
      <p className="body-text">
        「自動」は最初の10手をゆっくり見せ、加速と同時に全体図へ切り替えます。一巡するとさらに速度を上げます。途中で24本の表示に戻すと、操作位置に合わせて周囲の棒も移ります。初めの96手は1コマ1操作で、その先は複数の操作をまとめます。96本以下なら最後まで1手ずつ確認できます。
      </p>
      <h3>動きを見比べる</h3>
      <p className="body-text">
        比較モードでは2〜6種類が同じ入力を使い、同じ操作数で進みます。比較・交換・書き込み・補助配列の処理を各1手とし、最後に完了を示す1手を加えます。1倍速は毎秒4コマです。
      </p>
      <p className="body-text">
        要素数や初期配列を変えると、全方式が先頭に戻ります。計測結果からは描画を除いた実測時間や、最後までの操作数を確認できます。
      </p>
      <h3>キーボード操作</h3>
      <dl className="shortcuts">
        {[
          ['再生・一時停止', 'Space'],
          ['1コマ戻る・進む', '← / →'],
          ['最初・最後へ', 'Home / End'],
          ['全画面の切り替え', 'F'],
          ['操作音の切り替え', 'M'],
          ['画面を閉じる', 'Esc'],
        ].map(([label, key]) => (
          <div key={key}>
            <dt>{label}</dt>
            <dd>
              <kbd>{key}</kbd>
            </dd>
          </div>
        ))}
      </dl>
      <a
        className="source-link"
        href="https://github.com/akrym1582/sort-examles"
        target="_blank"
        rel="noopener noreferrer"
      >
        GitHub でソースを見る ↗
      </a>
    </Dialog>
  )
}
