import type { GameState } from '../types/game'

interface Props {
  turn: number
  suspicion: number
  state: GameState | null
  onMapToggle?: () => void
  mapActive?: boolean
}

export function GameTopBar({
  turn,
  suspicion,
  state,
  onMapToggle,
  mapActive,
}: Props) {
  const pct = Math.min(100, Math.max(0, suspicion))
  const time = state?.world.time_of_day ?? '—'
  const sky = state?.world.weather ?? '—'

  return (
    <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-zinc-800/95 bg-black/70 px-4 py-3 backdrop-blur-md">
      <div className="flex items-center gap-3">
        <span className="font-serif text-sm font-medium tracking-wide text-amber-700/95">
          Ironbloom
        </span>
        <span className="hidden h-4 w-px bg-zinc-800 sm:inline" aria-hidden />
        <span className="font-mono text-[11px] text-zinc-500">
          <span className="text-zinc-400">Turn</span>{' '}
          <span className="text-lg text-amber-600/95">{turn}</span>
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-3 font-sans text-[11px] text-zinc-400">
        <span className="rounded-md bg-zinc-900/80 px-2 py-1 ring-1 ring-zinc-800">
          🕐 {time}
        </span>
        <span className="rounded-md bg-zinc-900/80 px-2 py-1 ring-1 ring-zinc-800">
          🌧 {sky}
        </span>
      </div>

      <div className="flex items-center gap-3">
        <div className="hidden w-28 sm:block">
          <div className="mb-0.5 flex justify-between text-[9px] uppercase tracking-wider text-zinc-600">
            <span>Risk</span>
            <span>{pct}%</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-zinc-900 ring-1 ring-zinc-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-950 via-amber-800 to-red-950 transition-[width] duration-500"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
        <button
          type="button"
          onClick={() => onMapToggle?.()}
          className={`rounded-lg border px-3 py-1.5 font-sans text-[11px] transition ${
            mapActive
              ? 'border-amber-700/60 bg-amber-950/40 text-amber-100'
              : 'border-zinc-700 bg-zinc-950 text-zinc-400 hover:border-amber-900/50 hover:text-zinc-200'
          }`}
          title="Focus ways & connections"
        >
          🗺 Map
        </button>
      </div>
    </header>
  )
}
