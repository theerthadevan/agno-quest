import { useState } from 'react'

import { useGameStore } from '../store/gameStore'

/** Secondary: custom deed — intentionally subdued vs choice cards */
export function CustomActionField() {
  const [open, setOpen] = useState(false)
  const [value, setValue] = useState('')
  const loading = useGameStore((s) => s.loading)
  const sessionId = useGameStore((s) => s.sessionId)
  const sendAction = useGameStore((s) => s.sendAction)

  const disabled = !sessionId || loading

  async function submit() {
    const t = value.trim()
    if (!t || disabled) return
    await sendAction(t)
    setValue('')
    setOpen(false)
  }

  return (
    <div className="shrink-0 border-t border-zinc-800/70 pt-4">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        className="font-sans text-[11px] uppercase tracking-wider text-zinc-600 underline-offset-4 hover:text-zinc-400 hover:underline disabled:opacity-40"
      >
        {open ? 'Hide custom deed' : '+ Custom deed'}
      </button>
      {open ? (
        <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-end">
          <textarea
            rows={2}
            disabled={disabled}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="Describe a specific deed…"
            className="min-h-[2.75rem] flex-1 resize-none rounded-lg border border-zinc-800/90 bg-black/50 px-3 py-2 text-xs text-zinc-300 placeholder:text-zinc-700 focus:border-zinc-700 focus:outline-none"
          />
          <button
            type="button"
            disabled={disabled || !value.trim()}
            onClick={() => void submit()}
            className="h-9 shrink-0 rounded-lg border border-zinc-800 bg-zinc-950 px-4 text-xs text-zinc-400 hover:border-zinc-700 hover:text-zinc-200 disabled:opacity-40"
          >
            Commit
          </button>
        </div>
      ) : null}
    </div>
  )
}
