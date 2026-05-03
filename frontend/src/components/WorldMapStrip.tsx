import type { GameState } from '../types/game'

import { useGameStore } from '../store/gameStore'

interface Props {
  state: GameState | null
}

/**
 * Simple node strip: current place + connections; click sends a travel action.
 */
export function WorldMapStrip({ state }: Props) {
  const sendAction = useGameStore((s) => s.sendAction)
  const loading = useGameStore((s) => s.loading)

  if (!state) return null

  const cur = state.world.locations[state.world.current_location_id]
  const neighbors = cur.connections
    .map((id) => state.world.locations[id])
    .filter(Boolean)

  return (
    <section className="rounded-lg border border-amber-950/40 bg-black/40 p-3">
      <h3 className="font-sans text-[10px] font-semibold uppercase tracking-[0.2em] text-amber-800/80">
        Ways
      </h3>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="rounded-md bg-amber-950/50 px-2 py-1 font-sans text-[11px] font-medium text-amber-100 ring-1 ring-amber-900/60">
          📍 {cur.name}
        </span>
        {neighbors.map((loc) => (
          <button
            key={loc.id}
            type="button"
            disabled={loading}
            onClick={() => void sendAction(`Go toward ${loc.name}.`)}
            className="rounded-md border border-zinc-700 bg-zinc-950/80 px-2 py-1 text-left font-sans text-[11px] text-zinc-300 transition hover:border-amber-800/60 hover:text-amber-100 disabled:opacity-40"
          >
            → {loc.name}
          </button>
        ))}
      </div>
    </section>
  )
}
