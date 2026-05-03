import type { TurnFeedback } from '../utils/parseTrace'

interface Props {
  feedback: TurnFeedback | null
}

/** Fate readout: outcome + probability when trace includes rules */
export function TurnOutcomeCard({ feedback }: Props) {
  if (!feedback) return null

  const pct =
    feedback.probability !== null
      ? `${Math.round(feedback.probability * 100)}%`
      : null

  return (
    <div className="rounded-xl border border-zinc-700/80 bg-zinc-950/95 px-4 py-3 shadow-[0_0_24px_rgba(251,191,36,0.07)] ring-1 ring-amber-950/40 transition-opacity duration-300">
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <span className="font-sans text-[10px] uppercase tracking-widest text-zinc-600">
          Fate
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-md bg-zinc-900 px-2 py-0.5 font-mono text-xs text-amber-500/95">
          🎲 <span className="capitalize">{feedback.outcome}</span>
        </span>
        {pct ? (
          <span className="font-mono text-xs text-zinc-400">
            <span className="text-zinc-600">p≈</span>
            {pct}
          </span>
        ) : null}
      </div>
      <p className="mt-1 font-sans text-[11px] leading-snug text-zinc-500">{feedback.summary}</p>
    </div>
  )
}
