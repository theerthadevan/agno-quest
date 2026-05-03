import type { ChronicleEntry } from '../store/gameStore'

interface Props {
  entries: ChronicleEntry[]
}

/** Collapsible prior beats — timeline, not chat. */
export function ChronicleStrip({ entries }: Props) {
  if (!entries.length) return null

  return (
    <details className="mt-6 rounded-lg border border-zinc-800/80 bg-black/30 px-3 py-2">
      <summary className="cursor-pointer font-sans text-[10px] font-semibold uppercase tracking-[0.2em] text-zinc-600 marker:text-zinc-600">
        Prior beats ({entries.length})
      </summary>
      <ul className="mt-3 max-h-32 space-y-2 overflow-y-auto text-xs text-zinc-500">
        {[...entries].reverse().map((e, i) => (
          <li key={`${e.turn}-${i}`} className="leading-snug">
            <span className="font-mono text-zinc-600">T{e.turn}</span>{' '}
            <span className="text-zinc-400">{e.text}</span>
          </li>
        ))}
      </ul>
    </details>
  )
}
