import type { GameState } from '../types/game'

import { NPCList } from './NPCList'
import { StatsBar } from './StatsBar'
import { WorldMapStrip } from './WorldMapStrip'

interface Props {
  state: GameState | null
  /** Highlight navigation when player opens map from top bar */
  waysEmphasis?: boolean
}

/**
 * Right-column RPG HUD: vitals, place, ways, inventory, figures.
 */
export function HUDPanel({ state, waysEmphasis }: Props) {
  if (!state) {
    return (
      <aside className="flex border-zinc-800 bg-black/40 lg:border-l lg:w-[min(100%,300px)]">
        <p className="p-6 text-sm text-zinc-600">Character sheet loads with play…</p>
      </aside>
    )
  }

  const loc = state.world.locations[state.world.current_location_id]

  return (
    <aside className="flex w-full flex-col gap-5 overflow-y-auto border-zinc-800 bg-gradient-to-b from-black/80 to-zinc-950/90 p-5 lg:w-[min(100%,300px)] lg:min-w-[280px] lg:border-l">
      <StatsBar state={state} />

      <section className="rounded-xl border border-zinc-800/90 bg-black/35 p-4 shadow-inner shadow-black/40">
        <h2 className="font-sans text-[10px] font-semibold uppercase tracking-[0.22em] text-amber-800/90">
          Location
        </h2>
        <p className="mt-2 font-medium leading-snug text-zinc-100">{loc.name}</p>
        <p className="mt-2 text-xs leading-relaxed text-zinc-500">{loc.description}</p>
      </section>

      <div className={waysEmphasis ? 'rounded-xl ring-2 ring-amber-800/50 ring-offset-2 ring-offset-black transition' : ''}>
        <WorldMapStrip state={state} />
      </div>

      <section>
        <h2 className="font-sans text-[10px] font-semibold uppercase tracking-[0.22em] text-amber-800/90">
          Pack
        </h2>
        <ul className="mt-3 space-y-2 text-sm text-zinc-300">
          {state.player.inventory.length ? (
            state.player.inventory.map((item) => (
              <li
                key={item}
                className="flex items-center gap-2 border-b border-zinc-900/90 pb-2 text-xs"
              >
                <span className="h-1 w-1 shrink-0 rounded-full bg-amber-700/80" />
                {item}
              </li>
            ))
          ) : (
            <li className="text-xs text-zinc-600">Empty hands.</li>
          )}
        </ul>
      </section>

      <NPCList state={state} />
    </aside>
  )
}
