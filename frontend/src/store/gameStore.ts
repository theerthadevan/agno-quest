import { create } from 'zustand'

import type { GameState, NarrativeBeat } from '../types/game'
import type { TurnFeedback } from '../utils/parseTrace'
import { extractFeedback } from '../utils/parseTrace'

const apiBase = import.meta.env.VITE_API_BASE ?? ''

export interface ChronicleEntry {
  turn: number
  text: string
}

interface GameStore {
  sessionId: string | null
  playerName: string
  state: GameState | null
  beat: NarrativeBeat | null
  choices: string[]
  lastChoices: string[]
  turn: number
  suspicion: number
  chronicle: ChronicleEntry[]
  loading: boolean
  error: string | null
  beatEpoch: number
  /** Rules-engine snapshot from last action (when trace present) */
  lastFeedback: TurnFeedback | null

  setPlayerName: (name: string) => void
  startGame: () => Promise<void>
  sendAction: (action: string) => Promise<void>
  reset: () => void
}

const INTRO_TENSION = 'Stakes are still unwritten — the path chooses you next.'

export const useGameStore = create<GameStore>((set, get) => ({
  sessionId: null,
  playerName: 'Wanderer',
  state: null,
  beat: null,
  choices: [],
  lastChoices: [],
  turn: 1,
  suspicion: 15,
  chronicle: [],
  loading: false,
  error: null,
  beatEpoch: 0,
  lastFeedback: null,

  setPlayerName: (name) => set({ playerName: name.trim() || 'Wanderer' }),

  reset: () =>
    set({
      sessionId: null,
      state: null,
      beat: null,
      choices: [],
      lastChoices: [],
      turn: 1,
      suspicion: 15,
      chronicle: [],
      error: null,
      loading: false,
      beatEpoch: 0,
      lastFeedback: null,
    }),

  startGame: async () => {
    const name = get().playerName
    set({
      loading: true,
      error: null,
      chronicle: [],
      sessionId: null,
      state: null,
      beat: null,
      beatEpoch: 0,
      lastFeedback: null,
    })
    try {
      const res = await fetch(`${apiBase}/start-game`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ player_name: name }),
      })
      if (!res.ok) throw new Error(await res.text())
      const data = (await res.json()) as import('../types/game').StartGameResponse
      set((s) => ({
        sessionId: data.session_id,
        state: data.state,
        beat: {
          situation: data.situation,
          event: data.event,
          tension: INTRO_TENSION,
          prompt: data.prompt,
        },
        choices: data.choices ?? [],
        lastChoices: [],
        turn: data.turn,
        suspicion: data.suspicion,
        loading: false,
        beatEpoch: s.beatEpoch + 1,
      }))
    } catch (e) {
      set({
        loading: false,
        error: e instanceof Error ? e.message : 'Failed to start game',
      })
    }
  },

  sendAction: async (action: string) => {
    const sessionId = get().sessionId
    if (!sessionId) return
    const trimmed = action.trim()
    if (!trimmed) return

    const prevChoices = get().choices
    set({ loading: true, error: null, lastChoices: prevChoices })

    try {
      const res = await fetch(`${apiBase}/action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ session_id: sessionId, action: trimmed }),
      })
      if (!res.ok) throw new Error(await res.text())
      const data = (await res.json()) as import('../types/game').ActionResponse

      const summary =
        data.events?.length > 0
          ? data.events.join(' · ')
          : data.event.slice(0, 120)

      const tension =
        data.events?.length > 0
          ? data.events.join(' · ')
          : 'The moment holds — consequence lingers at the edge of sight.'

      const trace =
        data.trace && typeof data.trace === 'object'
          ? (data.trace as Record<string, unknown>)
          : undefined

      set((s) => ({
        state: data.state,
        beat: {
          situation: data.situation,
          event: data.event,
          tension,
          prompt: data.prompt,
        },
        choices: data.choices ?? [],
        turn: data.turn,
        suspicion: data.suspicion,
        loading: false,
        beatEpoch: s.beatEpoch + 1,
        chronicle: [...s.chronicle, { turn: data.turn, text: summary || trimmed }].slice(
          -12,
        ),
        lastFeedback: extractFeedback(trace),
      }))
    } catch (e) {
      set({
        loading: false,
        error: e instanceof Error ? e.message : 'Action failed',
      })
    }
  },
}))
