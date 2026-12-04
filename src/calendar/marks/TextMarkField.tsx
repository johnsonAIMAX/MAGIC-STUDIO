import { useId, useState, type FormEvent } from 'react'

/** Asks for the words of a new text mark. */
export function TextMarkField({ onAdd, onCancel }: { onAdd: (text: string) => void; onCancel: () => void }) {
  const [text, setText] = useState('')
  const id = useId()
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (text.trim()) onAdd(text)
  }
  return (
    <form className="dm-group dm-newtext" onSubmit={submit}>
      <label htmlFor={id}>標記文字</label>
      <input id={id} className="lib-input" type="text" value={text} autoFocus placeholder="例如：新品上架" onChange={(e) => setText(e.target.value)} />
      <div className="dm-actions">
        <button type="submit" className="btn btn-primary" disabled={!text.trim()}>
          加入
        </button>
        <button type="button" className="btn btn-secondary" onClick={onCancel}>
          取消
        </button>
      </div>
    </form>
  )
}
