import { useCallback, useRef, useState } from 'react'

import { ChoicePanel } from '../components/ChoicePanel'
import { CustomActionField } from '../components/CustomActionField'
import { GameTopBar } from '../components/GameTopBar'
import { HUDPanel } from '../components/HUDPanel'
import { StoryPanel } from '../components/StoryPanel'
import { TurnOutcomeCard } from '../components/TurnOutcomeCard'
import { useGameStore } from '../store/gameStore'

export function GamePage() {
  const storyRef = useRef<HTMLDivElement>(null)
  const [waysGlow, setWaysGlow] = useState(false)

  const sessionId = useGameStore((s) => s.sessionId)
  const playerName = useGameStore((s) => s.playerName)
  const setPlayerName = useGameStore((s) => s.setPlayerName)
  const startGame = useGameStore((s) => s.startGame)
  const loading = useGameStore((s) => s.loading)
  const error = useGameStore((s) => s.error)
  const state = useGameStore((s) => s.state)
  const beat = useGameStore((s) => s.beat)
  const chronicle = useGameStore((s) => s.chronicle)
  const beatEpoch = useGameStore((s) => s.beatEpoch)
  const turn = useGameStore((s) => s.turn)
  const suspicion = useGameStore((s) => s.suspicion)
  const lastFeedback = useGameStore((s) => s.lastFeedback)

  const focusWays = useCallback(() => {
    setWaysGlow(true)
    window.setTimeout(() => setWaysGlow(false), 2800)
  }, [])

  return (
    <div className="flex min-h-screen flex-col bg-black">
      {!sessionId ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-8 px-6 py-20">
          <div className="max-w-md text-center">
            <p className="font-sans text-[10px] uppercase tracking-[0.35em] text-amber-900">
              AI Dungeon Master
            </p>
            <h1 className="mt-4 font-serif text-3xl text-zinc-100 md:text-4xl">
              Ironbloom
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-zinc-500">
              Choose paths — specialist agents weave memory, place, folk, and fate.
            </p>
          </div>
          <div className="flex w-full max-w-sm flex-col gap-3">
            <label className="text-left font-sans text-[10px] uppercase tracking-wider text-zinc-600">
              Hero
            </label>
            <input
              className="rounded-lg border border-zinc-800 bg-zinc-950 px-4 py-3 text-zinc-100 focus:border-amber-900/60 focus:outline-none"
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value)}
              disabled={loading}
            />
            <button
              type="button"
              disabled={loading}
              onClick={() => void startGame()}
              className="mt-2 rounded-lg bg-amber-950/40 py-3 font-medium text-amber-100 ring-1 ring-amber-950 transition hover:bg-amber-950/70 hover:ring-amber-900 disabled:opacity-50"
            >
              {loading ? 'Opening…' : 'Enter the tale'}
            </button>
            {error ? <p className="text-center text-sm text-red-500/90">{error}</p> : null}
          </div>
        </div>
      ) : (
        <>
          <GameTopBar
            turn={turn}
            suspicion={suspicion}
            state={state}
            mapActive={waysGlow}
            onMapToggle={focusWays}
          />
          <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
            <StoryPanel
              ref={storyRef}
              beat={beat}
              state={state}
              chronicle={chronicle}
              epoch={beatEpoch}
            />
            <main className="flex min-h-0 flex-1 flex-col gap-5 px-5 py-6">
              <TurnOutcomeCard feedback={lastFeedback} />
              <ChoicePanel />
              {error ? (
                <p className="text-center text-sm text-red-500/90">{error}</p>
              ) : null}
              <CustomActionField />
            </main>
            <HUDPanel state={state} waysEmphasis={waysGlow} />
          </div>
        </>
      )}
    </div>
  )
}
