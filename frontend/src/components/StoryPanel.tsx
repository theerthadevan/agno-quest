import { forwardRef, useEffect } from 'react'

import type { GameState, NarrativeBeat } from '../types/game'

import type { ChronicleEntry } from '../store/gameStore'

import { ChronicleStrip } from './ChronicleStrip'
import { SequentialStoryBeat } from './SequentialStoryBeat'

interface Props {
  beat: NarrativeBeat | null
  state: GameState | null
  chronicle: ChronicleEntry[]
  epoch: number
}

function keywordsFromState(state: GameState | null): string[] {
  if (!state) return []
  const locs = Object.values(state.world.locations).map((l) => l.name)
  const npcs = Object.values(state.npcs).map((n) => n.name)
  return [state.player.name, ...locs, ...npcs]
}

export const StoryPanel = forwardRef<HTMLDivElement, Props>(function StoryPanel(
  { beat, state, chronicle, epoch },
  ref,
) {
  const keys = keywordsFromState(state)

  useEffect(() => {
    const el = typeof ref === 'function' ? null : ref?.current
    el?.scrollTo?.({ top: 0, behavior: 'smooth' })
  }, [epoch, ref])

  return (
    <section className="flex min-h-0 w-full flex-col border-zinc-800 bg-gradient-to-b from-zinc-950 via-black/85 to-black lg:w-[min(100%,380px)] lg:border-r">
      <header className="shrink-0 border-b border-zinc-800/90 px-5 py-3">
        <p className="font-sans text-[10px] font-semibold uppercase tracking-[0.28em] text-amber-800/90">
          Scene
        </p>
      </header>
      <div
        ref={ref}
        className="min-h-0 flex-1 overflow-y-auto scroll-smooth px-5 py-5"
      >
        <div key={epoch} className="story-beat-enter">
          {beat ? (
            <SequentialStoryBeat beat={beat} keywords={keys} epoch={epoch} />
          ) : (
            <p className="text-sm text-zinc-600">Awaiting the first beat…</p>
          )}
        </div>
        <ChronicleStrip entries={chronicle} />
      </div>
    </section>
  )
})
