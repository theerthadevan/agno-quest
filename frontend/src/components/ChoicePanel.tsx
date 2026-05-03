import { useMemo } from 'react'

import { useGameStore } from '../store/gameStore'
import { deriveFallbackChoices, joinBeatForFallback } from '../utils/fallbackChoices'

/**
 * Primary interaction: large choice cards. Fallback choices if API omits them.
 */
export function ChoicePanel() {
  const choicesRaw = useGameStore((s) => s.choices)
  const state = useGameStore((s) => s.state)
  const beat = useGameStore((s) => s.beat)
  const loading = useGameStore((s) => s.loading)
  const sendAction = useGameStore((s) => s.sendAction)

  const choices = useMemo(() => {
    if (choicesRaw.length >= 3) return choicesRaw
    const filler = deriveFallbackChoices(
      state,
      joinBeatForFallback(beat) || state?.last_narrative || '',
    )
    const merged = [...choicesRaw, ...filler]
    return [...new Set(merged)].slice(0, 5)
  }, [choicesRaw, state, beat])

  return (
    <div className="relative flex min-h-[min(52vh,28rem)] flex-1 flex-col gap-4">
      {loading ? (
        <div
          className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 rounded-2xl bg-black/65 backdrop-blur-[2px]"
          aria-busy
          aria-live="polite"
        >
          <span className="h-9 w-9 animate-spin rounded-full border-2 border-amber-900/50 border-t-amber-500/90" />
          <p className="font-sans text-sm font-medium tracking-wide text-amber-100/95">
            Thinking…
          </p>
          <p className="max-w-xs text-center font-sans text-[11px] text-zinc-500">
            The agents resolve place, folk, and fate.
          </p>
        </div>
      ) : null}

      <div className="flex flex-col gap-3">
        <h2 className="font-sans text-[10px] font-semibold uppercase tracking-[0.26em] text-zinc-500">
          Choose your path
        </h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {choices.map((c, idx) => (
            <button
              key={`${idx}-${c.slice(0, 32)}`}
              type="button"
              disabled={loading}
              onClick={() => void sendAction(c)}
              className="group relative min-h-[4.25rem] rounded-2xl border border-zinc-800/90 bg-gradient-to-br from-zinc-950 via-zinc-950 to-black px-4 py-4 text-left text-sm leading-snug text-zinc-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.04),0_8px_28px_rgba(0,0,0,0.55)] transition hover:border-amber-800/55 hover:shadow-[0_0_22px_rgba(251,146,60,0.12)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-700 disabled:pointer-events-none disabled:opacity-35"
            >
              <span className="absolute left-3 top-3 font-mono text-[10px] text-zinc-600 transition group-hover:text-amber-600">
                {idx + 1}
              </span>
              <span className="block pl-6">{c}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
