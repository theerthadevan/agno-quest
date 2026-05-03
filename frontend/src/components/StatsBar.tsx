import type { GameState } from '../types/game'

interface Props {
  state: GameState | null
}

/** Compact player vitals — RPG stat strip */
export function StatsBar({ state }: Props) {
  if (!state) return null

  const { player } = state
  const hpPct = Math.round((player.hp / Math.max(1, player.max_hp)) * 100)

  return (
    <div className="rounded-lg border border-zinc-800/90 bg-zinc-950/90 px-3 py-2.5 shadow-inner shadow-black/50">
      <div className="flex items-center justify-between gap-2">
        <span className="truncate font-medium text-zinc-200">{player.name}</span>
        <span className="shrink-0 font-mono text-[11px] text-amber-700/95">
          {player.gold} <span className="text-zinc-600">gold</span>
        </span>
      </div>
      <div className="mt-2 flex items-center gap-2">
        <span className="text-[10px] uppercase tracking-wider text-zinc-600">Vitality</span>
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-zinc-900">
          <div
            className="h-full rounded-full bg-gradient-to-r from-red-950 via-red-900 to-amber-900 transition-[width] duration-500"
            style={{ width: `${hpPct}%` }}
          />
        </div>
        <span className="font-mono text-[10px] text-zinc-400">
          {player.hp}/{player.max_hp}
        </span>
      </div>
      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 font-mono text-[10px] text-zinc-500">
        {Object.entries(player.stats).map(([k, v]) => (
          <span key={k}>
            <span className="text-zinc-600">{k.slice(0, 3)}</span> {v}
          </span>
        ))}
      </div>
    </div>
  )
}
