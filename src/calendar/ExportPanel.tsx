import { useEffect, useRef, useState } from 'react'
import { UNSUPPORTED } from './export/posterPdf.ts'

export type ExportKind = 'png' | 'pdf'

export type ExportOutput = {
  kind: ExportKind
  fileName: string
  /** Size as told to the user, e.g. pixels or millimetres. */
  size: string
  make: (poster: SVGSVGElement) => Promise<Blob>
}

type Props = {
  /** The preview's SVG element. */
  poster: () => SVGSVGElement | null
  /** The file types the previewed format offers. */
  outputs: ExportOutput[]
  /** Why this poster can not be exported right now, if it can't. */
  blocked: string | null
  /** Changes whenever the poster does; a file made before then is no longer offered. */
  version: readonly unknown[]
}

type Result = { output: ExportOutput; url: string; file: File; version: readonly unknown[] }
type Failure = { kind: ExportKind; unsupported: boolean; version: readonly unknown[] }

const NAME: Record<ExportKind, string> = { png: 'PNG', pdf: 'PDF' }
const TYPE: Record<ExportKind, string> = { png: 'image/png', pdf: 'application/pdf' }

const same = (a: readonly unknown[], b: readonly unknown[]) => a.length === b.length && a.every((v, i) => v === b[i])

function download(url: string, name: string) {
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
}

const megabytes = (bytes: number) => (bytes < 1_000_000 ? `${Math.max(1, Math.round(bytes / 1000))} KB` : `${(bytes / 1_000_000).toFixed(1)} MB`)

function explain(failure: Failure) {
  if (failure.unsupported) return '這個瀏覽器版本無法產生 PDF。請更新瀏覽器，或改用「下載 PNG」。'
  const what = failure.kind === 'pdf' ? ' PDF' : '圖片'
  return `無法產生${what}，裝置記憶體可能不足。請關閉其他分頁後再試一次。`
}

/** Makes one file of the previewed format at a time. */
export function ExportPanel({ poster, outputs, blocked, version }: Props) {
  const [busy, setBusy] = useState<ExportKind | null>(null)
  const [failed, setFailed] = useState<Failure | null>(null)
  const [made, setMade] = useState<Result | null>(null)
  const [shareProblem, setShareProblem] = useState(false)
  const alive = useRef(true)
  // State alone is not enough: a quick second click can arrive before `busy` is seen.
  const running = useRef(false)

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])
  const url = made?.url
  useEffect(() => {
    if (url) return () => URL.revokeObjectURL(url)
  }, [url])

  const result = made && same(made.version, version) ? made : null
  const failure = failed && same(failed.version, version) ? failed : null
  // Phones often offer sharing (to 相片, 檔案, LINE…) where a download goes nowhere.
  const canShare = result !== null && (navigator.canShare?.({ files: [result.file] }) ?? false)

  const run = async (output: ExportOutput) => {
    const svg = poster()
    if (running.current || blocked || !svg) return
    running.current = true
    setBusy(output.kind)
    setFailed(null)
    setMade(null)
    setShareProblem(false)
    try {
      const blob = await output.make(svg)
      if (!alive.current) return
      const file = new File([blob], output.fileName, { type: TYPE[output.kind] })
      const next = URL.createObjectURL(file)
      setMade({ output, url: next, file, version })
      download(next, file.name)
    } catch (e) {
      console.error(e)
      if (alive.current) setFailed({ kind: output.kind, unsupported: (e as Error).name === UNSUPPORTED, version })
    } finally {
      running.current = false
      if (alive.current) setBusy(null)
    }
  }

  const share = async () => {
    try {
      await navigator.share({ files: [result!.file] })
    } catch (e) {
      // Closing the share sheet is not a problem.
      if ((e as Error).name !== 'AbortError') setShareProblem(true)
    }
  }

  const status =
    blocked ??
    (busy
      ? `正在產生 ${NAME[busy]}，請稍候…`
      : failure
        ? explain(failure)
        : result
          ? `已產生 ${result.file.name}（${result.output.size}・${megabytes(result.file.size)}）。`
          : outputs.length > 1
            ? '每次匯出一個檔案。要列印請選 PDF。'
            : '每次匯出目前選擇的一種版面。')

  return (
    <div className="cal-export">
      <div className="cal-export__buttons">
        {outputs.map((o) => (
          <button
            key={o.kind}
            type="button"
            className="btn btn-primary cal-export__go"
            data-kind={o.kind}
            aria-disabled={busy !== null || blocked !== null || undefined}
            aria-describedby="cal-export-status"
            onClick={() => run(o)}
          >
            {busy === o.kind ? '正在產生…' : `下載 ${NAME[o.kind]}`}
          </button>
        ))}
      </div>
      <p id="cal-export-status" className={blocked || (failure && !busy) ? 'cal-preview__warning' : 'cal-tools__hint'} role="status">
        {status}
      </p>
      {result && (
        <div className="cal-export__result">
          {result.output.kind === 'png' && <img className="cal-export__image" src={result.url} alt="匯出的月曆圖片" />}
          <div className="cal-export__actions">
            <a className="btn btn-secondary" href={result.url} download={result.file.name}>
              再次下載
            </a>
            {result.output.kind === 'pdf' && (
              <a className="btn btn-secondary" href={result.url} target="_blank" rel="noopener">
                開啟 PDF
              </a>
            )}
            {canShare && (
              <button type="button" className="btn btn-secondary" onClick={share}>
                {result.output.kind === 'pdf' ? '分享檔案' : '分享圖片'}
              </button>
            )}
          </div>
          <p className="cal-tools__hint">
            {result.output.kind === 'pdf'
              ? '列印時請選擇「實際大小」或 100%。如果沒有自動下載，請改用「開啟 PDF」。'
              : '如果沒有自動下載（例如在 LINE 內建瀏覽器中），請長按上方圖片儲存。'}
          </p>
          {shareProblem && (
            <p className="cal-preview__warning" role="alert">
              無法開啟分享選單，請改用下載{result.output.kind === 'png' ? '或長按圖片儲存' : ''}。
            </p>
          )}
        </div>
      )}
    </div>
  )
}
