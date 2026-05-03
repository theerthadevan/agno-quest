export interface Location {
  id: string
  name: string
  description: string
  connections: string[]
  tags: string[]
}

export interface WorldState {
  locations: Record<string, Location>
  current_location_id: string
  time_of_day: string
  weather: string
  global_conditions: string[]
  active_quest_flags: Record<string, boolean>
}

export interface NPC {
  id: string
  name: string
  role: string
  location_id: string
  traits: string[]
  relationship: number
  mood: string
  memory_snippets: string[]
}

export interface Player {
  name: string
  hp: number
  max_hp: number
  gold: number
  stats: Record<string, number>
  inventory: string[]
}

export interface GameState {
  player: Player
  world: WorldState
  npcs: Record<string, NPC>
  memory_log: { turn: number; summary: string; action_type: string }[]
  last_narrative: string
  suspicion: number
}

export interface NarrativeBeat {
  situation: string
  event: string
  /** Stakes / odds / pressure — often mirrors API `events[]` */
  tension: string
  prompt: string
}

export interface StartGameResponse {
  session_id: string
  state: GameState
  turn: number
  narrative: string
  situation: string
  event: string
  prompt: string
  choices: string[]
  suspicion: number
}

export interface ActionResponse {
  session_id: string
  turn: number
  narrative: string
  situation: string
  event: string
  prompt: string
  choices: string[]
  suspicion: number
  state: GameState
  events: string[]
  trace?: Record<string, unknown>
}
